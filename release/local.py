"""Create both local preview packages and consume them outside the source tree."""
from base64 import b64encode
from hashlib import sha512
import json
from pathlib import Path
import shutil
import tarfile
import tempfile

from build import (ROOT, VERSION, PACKAGE, NUPKG, PREVIEW, reviewed, materialize,
                   run, package, verify_installed, dependencies, digest, encode, require, write_zip)

JS = 'bindings/typescript'
OUT = ROOT / 'artifacts' / 'sui-16'


def pack_node(work, root, dist):
    stage = work / 'npm'
    source = root / JS
    spec = json.loads((source / 'package.json').read_text())
    require(spec['private'] is True and spec['name'] == '@sematrail/core' and
            spec['license'] == 'Apache-2.0', 'Unexpected package identity')
    lock = json.loads((root / 'package-lock.json').read_text())['packages']
    for name in ('ajv', 'jsonc-parser', 'ws'):
        require(spec['dependencies'][name] == lock['node_modules/' + name]['version'], name)
    stage.mkdir()
    run(root, 'node_modules/.bin/tsc', '--target', 'es2024', '--module', 'nodenext',
        '--strict', '--allowJs', '--noUncheckedIndexedAccess', '--declaration',
        '--rootDir', '.', '--outDir', str(work / 'compiled'), JS + '/guide.ts')
    run(root, 'node', JS + '/declarations.mjs', str(stage / 'index.d.mts'))
    for name in ('index.mjs', 'validate.mjs', 'package.json', 'README.md'):
        shutil.copy(source / name, stage / name)
    shutil.copy(root / 'LICENSE.txt', stage)
    (stage / JS).mkdir(parents=True)
    for name in ('guide.js', 'guide.d.ts'):
        shutil.copy(work / 'compiled' / JS / name, stage / JS)
    (stage / 'transport-bindings').mkdir()
    for name in ('validate.mjs', 'transcript.mjs'):
        shutil.copy(root / 'transport-bindings' / name, stage / 'transport-bindings' / name)
    shutil.copytree(root / 'schemas' / VERSION, stage / 'schemas' / VERSION)
    tarball = dist / ('sematrail-core-' + spec['version'] + '.tgz')
    run(stage, 'npm', 'pack', '--offline', '--ignore-scripts', '--silent', '--pack-destination', str(dist))
    expected = {'package/' + f.relative_to(stage).as_posix(): f.read_bytes()
                for f in stage.rglob('*') if f.is_file()}
    with tarfile.open(tarball) as archive:
        require(len(expected) == len(archive.getmembers()) == 17, 'Unexpected npm inventory')
        for member in archive:
            require(member.isfile() and member.name in expected and
                    archive.extractfile(member).read() == expected.pop(member.name), 'Unexpected npm file')
            if member.name == 'package/validate.mjs':
                require(member.mode & 0o111, 'CLI is not executable')
    return tarball, spec['version']


def test_node(work, root, tarball):
    probe = work / 'node-consumer'
    (probe / 'examples').mkdir(parents=True)
    for file in (root / 'examples').glob('*.jsonl'):
        shutil.copy(file, probe / 'examples')
    shutil.copy(root / 'conformance/invalid.jsonl', probe)
    shutil.copy(root / 'conformance/surface.jsonl', probe)
    for name in ('consumer.ts', 'probe.ts', 'installed.test.mjs'):
        shutil.copy(root / JS / name, probe)
    # Reuse the exact transitive resolutions from the reviewed lock. An empty
    # consumer must not need cached registry metadata to install a local tarball.
    lock = json.loads((root / 'package-lock.json').read_text())
    packages = lock['packages']
    spec = json.loads((root / JS / 'package.json').read_text())
    shutil.copy(tarball, probe)
    reference = 'file:' + tarball.name
    project = {'private': True, 'type': 'module', 'dependencies': {spec['name']: reference}}
    (probe / 'package.json').write_bytes(encode(project))
    installed = {'': project, 'node_modules/' + spec['name']: {
        **spec, 'resolved': reference, 'integrity': 'sha512-' + b64encode(sha512(tarball.read_bytes()).digest()).decode()}}
    pending = list(spec['dependencies'])
    while pending:
        location = 'node_modules/' + pending.pop()
        if location not in installed:
            installed[location] = {k: v for k, v in packages[location].items() if k != 'dev'}
            pending.extend(installed[location].get('dependencies', {}))
    (probe / 'package-lock.json').write_bytes(encode({'lockfileVersion': 3, 'packages': installed}))
    run(probe, 'npm', 'ci', '--offline', '--ignore-scripts', '--no-audit', '--no-fund')
    require((probe / 'node_modules/@sematrail/core/package.json').is_file(), 'Package not installed')
    run(probe, str(root / 'node_modules/.bin/tsc'), '--target', 'es2024', '--module', 'nodenext',
        '--strict', '--noEmit', '--typeRoots', str(root / 'node_modules/@types'), 'consumer.ts', 'probe.ts')
    run(probe, 'node', 'probe.ts')
    run(probe, 'node', '--test', 'installed.test.mjs')
    run(root, 'node', 'conformance/cross.mjs', 'node', str(probe / 'consumer.ts'))


def build_local(work, dist):
    files = reviewed()
    root = work / 'source'
    materialize(root, files)
    (work / 'NuGet.Config').write_text('<configuration><packageSources><clear/></packageSources></configuration>')
    run(root, 'npm', 'ci', '--offline', '--ignore-scripts', '--no-audit', '--no-fund')
    dependencies(root)
    tarball, version = pack_node(work, root, dist)
    test_node(work, root, tarball)
    run(root, 'dotnet', 'pack', 'bindings/dotnet/' + PACKAGE, '-c', 'Release', '-o', 'feed', '-v', 'quiet')
    write_zip(dist / NUPKG, package(root / 'feed' / NUPKG, root))
    verify_installed(work, root, dist)
    info = dict(protocol=VERSION, packagePublicationApproved=False,
                packages={PACKAGE: PREVIEW, '@sematrail/core': version},
                schemas={name: digest(raw) for name, raw in files.items() if name.startswith('schemas/')})
    (dist / 'manifest.json').write_bytes(encode(info))
    (dist / 'SHA256SUMS').write_text(''.join(f'{digest(f.read_bytes())}  {f.name}\n'
                                             for f in sorted(dist.iterdir())))


if __name__ == '__main__':
    OUT.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp, tempfile.TemporaryDirectory(dir=OUT.parent) as stage:
        dist = Path(stage).resolve()
        build_local(Path(tmp).resolve(), dist)
        if OUT.exists():
            require({p.name: p.read_bytes() for p in OUT.iterdir()} ==
                    {p.name: p.read_bytes() for p in dist.iterdir()},
                    'Previous candidate differs. Preserve its directory before rebuilding.')
        else:
            dist.rename(OUT)
    print(f'Local installation checks passed: {OUT}')
