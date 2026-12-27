"""Build and validate a local snapshot. No remote or publishing operations."""
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = '0.6.0'
PACKAGE = 'SemaTrail.Contracts'
PREVIEW = '0.6.0-preview.1'
NUPKG = f'{PACKAGE}.{PREVIEW}.nupkg'
STEM = f'sematrail-{VERSION}'
INDEX = 'release/review.json'
OUT = ROOT / 'artifacts/review' / VERSION
DATE = '2026-12-27T00:00:00Z'


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def digest(data):
    return sha256(data).hexdigest()


def encode(obj):
    return (json.dumps(obj, sort_keys=True, indent=2) + '\n').encode()


def run(cwd, *args, capture=False, **variables):
    env = {k: os.environ[k] for k in ('HOME', 'PATH', 'TMPDIR', 'NUGET_PACKAGES', 'DOTNET_ROOT') if k in os.environ}
    env.update(GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM='1', LANG='en_US.UTF-8',
               DOTNET_CLI_TELEMETRY_OPTOUT='1', DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE='true')
    result = subprocess.run(args, cwd=cwd, env={**env, **variables}, check=True,
                            stdout=subprocess.PIPE if capture else None)
    if capture:
        return result.stdout.decode().strip()


def reviewed():
    inventory = json.loads((ROOT / INDEX).read_text())
    require(INDEX not in inventory and encode(inventory) == (ROOT / INDEX).read_bytes(), 'Invalid review inventory')
    files = {INDEX: encode(inventory)}
    for name, expected in inventory.items():
        path = ROOT / name
        require(re.fullmatch(r'[A-Za-z0-9._/-]+', name) and not name.startswith('/') and
                all(part not in ('', '.', '..', '.git', 'artifacts', 'node_modules', 'bin', 'obj')
                    for part in name.split('/')), f'Unsafe path: {name}')
        require(path.resolve() == path and path.is_file(), f'Unexpected file or link: {name}')
        data = path.read_bytes()
        require(digest(data) == expected, f'Unreviewed change: {name}')
        text = data.decode('utf-8')
        require(not re.search(r'-----BEGIN (?:\w+ )?PRIVATE KEY-----|(?:gh[pousr]_|sk-proj-)[\w-]{20,}|'
                              r'(?i:bearer)\s+[A-Za-z0-9._-]{20,}|(?:/Users/|/home/|/private/)[\w.-]+/', text),
                f'Review possible private data in {name}')
        if name.endswith('.md'):
            for target in re.findall(r'\]\(([^)#]+)', text):
                if target.startswith('https://'):
                    continue
                link = (path.parent / target).resolve().relative_to(ROOT).as_posix()
                require(link in inventory or link == INDEX or any(x.startswith(link + '/') for x in inventory),
                        f'Broken local link in {name}: {target}')
        files[name] = data
    for name in ('LICENSE.txt', 'LICENSES/CC-BY-4.0.txt', 'LICENSING.md', 'SECURITY.md', 'GOVERNANCE.md'):
        require(name in files, f'Missing policy: {name}')
    require(json.loads(files['package.json'])['private'] is True, 'Development project must stay private')
    return files


def write_zip(path, files):
    with zipfile.ZipFile(path, 'w') as archive:
        for name, data in sorted(files.items()):
            entry = zipfile.ZipInfo(name, (2026, 12, 27, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = (0o100755 if name.endswith('.sh') else 0o100644) << 16
            archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(path) as archive:
        require(archive.testzip() is None and {n: archive.read(n) for n in archive.namelist()} == files,
                f'Archive mismatch: {path.name}')


def materialize(directory, files):
    for name, data in files.items():
        target = directory / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        target.chmod(0o755 if name.endswith('.sh') else 0o644)


def bundle(work, dist, files):
    repo = work / 'snapshot'
    materialize(repo, files)
    run(repo, 'git', 'init', '-q', '--template=', '-b', 'review')
    run(repo, 'git', '-c', 'core.autocrlf=false', 'add', '-f', '--', *sorted(files))
    identity = {f'GIT_{role}_{key}': value for role in ('AUTHOR', 'COMMITTER')
                for key, value in [('NAME', 'Local review build'), ('EMAIL', 'build@sematrail.invalid'), ('DATE', DATE)]}
    run(repo, 'git', 'commit', '-q', '-m', f'Source review snapshot {VERSION}', **identity)
    run(repo, 'git', 'tag', VERSION)
    snapshot = run(repo, 'git', 'rev-parse', 'HEAD', capture=True)
    artifact = dist / (STEM + '.bundle')
    run(repo, 'git', '-c', 'pack.threads=1', 'bundle', 'create', str(artifact), 'refs/tags/' + VERSION)
    restored = work / 'restored'
    run(work, 'git', 'init', '-q', '--template=', '-b', 'review', str(restored))
    run(restored, 'git', 'bundle', 'verify', str(artifact))
    run(restored, 'git', 'fetch', '-q', str(artifact), 'refs/tags/' + VERSION + ':refs/tags/' + VERSION)
    run(restored, 'git', 'checkout', '-q', '--detach', VERSION)
    require(run(restored, 'git', 'rev-parse', 'HEAD', capture=True) == snapshot, 'Wrong tag')
    names = run(restored, 'git', 'ls-files', capture=True).splitlines()
    require({n: (restored/n).read_bytes() for n in names} == files, 'Snapshot differs from reviewed sources')
    return snapshot


def dependencies(root):
    lock = json.loads((root / 'package-lock.json').read_text())['packages']
    rows = (root / 'THIRD_PARTY.md').read_text().splitlines()
    for location, entry in lock.items():
        if not location:
            continue
        require(entry['resolved'].startswith('https://registry.npmjs.org/') and entry['integrity'].startswith('sha512-'),
                'Unexpected package source')
        folder = root / location
        installed = json.loads((folder / 'package.json').read_text())
        require(entry['version'] == installed['version'] and entry['license'] == installed['license']
                and any(f.name.lower().startswith('license') and f.stat().st_size for f in folder.iterdir())
                and '| {name} | {version} | {license} |'.format(**installed) in rows,
                f'Dependency review required: {location}')


def package(path, root):
    dll = f'lib/net10.0/{PACKAGE}.dll'
    with zipfile.ZipFile(path) as package_file:
        entries = package_file.namelist()
        require(len(entries) == 7 and set(entries) == {'LICENSE.txt', '_rels/.rels', PACKAGE + '.nuspec', 'README.md', dll,
                '[Content_Types].xml', 'package/services/metadata/core-properties/nuget.psmdcp'}, 'Unexpected NuGet files')
        data = {n: package_file.read(n) for n in entries}
    metadata = ET.fromstring(data[PACKAGE + '.nuspec']).find('{*}metadata')
    require(metadata.findtext('{*}id') == PACKAGE and metadata.findtext('{*}version') == PREVIEW
            and not metadata.findall('.//{*}dependency') and metadata.findtext('{*}license') == 'Apache-2.0'
            and metadata.find('{*}license').get('type') == 'expression'
            and metadata.findtext('{*}authors') == 'Valdtech'
            and data['LICENSE.txt'] == (root / 'LICENSE.txt').read_bytes()
            and data['README.md'] == (root / 'bindings/dotnet/README.md').read_bytes(), 'NuGet metadata mismatch')
    return data


def verify_installed(work, root, dist):
    probe = work / 'consumer'
    probe.mkdir()
    tests = root / 'bindings/dotnet/ContractTests'
    project = (tests / 'ContractTests.csproj').read_text()
    project = re.sub(r'<ProjectReference [^>]+/>', f'<PackageReference Include="{PACKAGE}" Version="[{PREVIEW}]" />', project)
    require('ProjectReference' not in project, 'Source dependency in probe')
    (probe/'Probe.csproj').write_text(project)
    program = (tests/'Program.cs').read_text()
    checks = """var library = typeof(SemaTrailJson).Assembly;
var paths = Directory.GetFiles("schemas/0.6.0", "*.schema.json");
if (paths.Length != 7 || library.GetManifestResourceNames().Length != 7) throw new Exception("Schema count");
foreach (var path in paths)
{
    using var resource = library.GetManifestResourceStream(Path.GetFileName(path))!;
    using var bytes = new MemoryStream();
    resource.CopyTo(bytes);
    if (!bytes.ToArray().SequenceEqual(File.ReadAllBytes(path))) throw new Exception("Schema drift");
}
"""
    (probe/'Program.cs').write_text(program.replace('var types =', checks + 'var types ='))
    for folder in ('schemas', 'examples', 'transport-bindings', 'conformance'):
        shutil.copytree(root / folder, probe / folder, ignore=shutil.ignore_patterns('bin', 'obj', 'Runner'))
    # SDK 11 can resolve the net10.0 targeting and host packs from NuGet.
    # Expose only those packs from the prepared cache, never a cached contracts package.
    framework = work / 'framework'
    framework.mkdir()
    cache = Path(os.environ.get('NUGET_PACKAGES', Path.home()/'.nuget/packages')).resolve()
    for name in ('microsoft.netcore.app.ref', 'microsoft.aspnetcore.app.ref', 'microsoft.netcore.app.host.*'):
        for file in cache.glob(name + '/10.*/*.nupkg'):
            (framework/file.name).symlink_to(file)
    run(probe, 'dotnet', 'restore', '--source', str(dist), '--source', str(framework),
        '--packages', str(work/'fresh-cache'), '-v', 'quiet')
    run(probe, 'dotnet', 'run', '--no-restore', '-c', 'Release')


def build(work, dist, files):
    # No NuGet network sources. Native and trimming packs must be in the local cache.
    (work / 'NuGet.Config').write_text('<configuration><packageSources><clear/></packageSources></configuration>')
    root = work / 'source'
    materialize(root, files)
    run(root, 'npm', 'ci', '--offline', '--ignore-scripts', '--no-audit', '--no-fund')
    dependencies(root)
    run(root, 'npm', 'test')
    run(root, 'npm', 'run', 'cross')
    run(root, 'node', 'conformance/cross.mjs', 'node', 'examples/minimal-consumer-ts/client.ts')
    run(root, 'bash', 'bindings/dotnet/verify.sh')
    first = package(root / 'artifacts/feed' / NUPKG, root)
    repeat = work / 'repeat'
    materialize(repeat, files)
    run(repeat, 'dotnet', 'pack', 'bindings/dotnet/' + PACKAGE, '-c', 'Release', '-o', 'feed', '-v', 'quiet')
    require(first == package(repeat / 'feed' / NUPKG, repeat), 'Non-reproducible NuGet contents')
    # Preserve every byte of the unsigned entries. Normalize only the ZIP container.
    write_zip(dist / NUPKG, first)
    verify_installed(work, root, dist)
    snapshot = bundle(work, dist, files)
    schemas = {name: data for name, data in files.items() if name.startswith(f'schemas/{VERSION}/')}
    require(len(schemas) == 7, 'Wrong schema set')
    write_zip(dist / (STEM + '-schemas.zip'), {**schemas, 'LICENSE.txt': files['LICENSE.txt']})
    write_zip(dist / (STEM + '-source.zip'), files)
    (dist / 'manifest.json').write_bytes(encode(dict(protocol=VERSION, tag=VERSION, snapshot=snapshot,
        binding='sematrail.consumer.v1', package=PACKAGE, packageVersion=PREVIEW, sourcePublicationApproved=False,
        unifiedCandidate=VERSION, runtimeReviewPending=True, packagePublicationApproved=False, licenseApproved=True, sourceCount=len(files), reviewedIndexSha256=digest(files[INDEX]),
        schemas={name: digest(data) for name, data in schemas.items()})))
    sums = ''.join(f'{digest(path.read_bytes())}  {path.name}\n' for path in sorted(dist.iterdir()))
    (dist / 'SHA256SUMS').write_text(sums)


if __name__ == '__main__':
    source = reviewed()
    OUT.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory() as tmp, tempfile.TemporaryDirectory(dir=OUT.parent) as stage:
        build(Path(tmp).resolve(), Path(stage).resolve(), source)
        if OUT.exists():
            expected = {p.name: p.read_bytes() for p in Path(stage).iterdir()}
            require({p.name: p.read_bytes() for p in OUT.iterdir()} == expected,
                    'Review output exists with different bytes. Preserve it and build in a fresh checkout.')
        else:
            shutil.copytree(stage, OUT)
    print(f'Local review verified: {OUT}')
