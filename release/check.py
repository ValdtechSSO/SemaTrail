"""Validate the public checkout and optionally package only the reviewed sources."""
import argparse
import json
import os
import subprocess
from xml.etree import ElementTree

from build import ROOT, VERSION, PACKAGE, PREVIEW, STEM, reviewed, require, write_zip, digest


def check():
    files = reviewed()
    tracked = set(subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode().split('\0')[:-1])
    # The website is versioned here but never bundled in the protocol archives.
    site = {name for name in tracked if name.startswith('website/')}
    expected = set(files)
    if site:
        index = 'release/website.json'
        inventory = json.loads((ROOT / index).read_text())
        require(set(inventory) == site, f'Website inventory differs from Git: {sorted(set(inventory) ^ site)}')
        for name in site:
            path = ROOT / name
            require(path.resolve() == path and path.is_file(), f'Unexpected website file or link: {name}')
            require(digest(path.read_bytes()) == inventory[name], f'Unreviewed website change: {name}')
        expected.update(site)
        expected.add(index)
        print(f'Checked {len(site)} website files separately')
    require(expected == tracked, f'Inventory differs from Git: {sorted(expected ^ tracked)}')
    for name in ['package.json', 'package-lock.json']:
        data = json.loads(files[name])
        require(data['version'] == VERSION, f'Unexpected draft version: {name}')
    project = ElementTree.fromstring(files[f'bindings/dotnet/{PACKAGE}/{PACKAGE}.csproj'])
    require(project.findtext('.//Version') == PREVIEW and
            project.findtext('.//PackageLicenseExpression') == 'Apache-2.0', 'Unexpected package metadata')
    schemas = {n: b for n, b in files.items() if n.startswith(f'schemas/{VERSION}/')}
    require(len(schemas) == 7, 'Expected seven schemas')
    for path, data in schemas.items():
        expected = f'https://raw.githubusercontent.com/ValdtechSSO/SemaTrail/{VERSION}/{path}'
        require(json.loads(data)['$id'] == expected, f'Unexpected schema identifier: {path}')
    if os.getenv('GITHUB_REF_TYPE') == 'tag':
        require(os.environ['GITHUB_REF_NAME'] == VERSION, 'Tag differs from draft')
    print(f'Checked {len(files)} files and {len(schemas)} schema identifiers for {VERSION}')
    return files, schemas


def archives(files, schemas):
    output = ROOT / 'artifacts/public'
    output.mkdir(exist_ok=True, parents=True)
    sources = output / f'{STEM}-source.zip'
    definitions = output / f'{STEM}-schemas.zip'
    write_zip(sources, files)
    write_zip(definitions, {**schemas, 'LICENSE.txt': files['LICENSE.txt']})
    sums = ''.join(f'{digest(p.read_bytes())}  {p.name}\n' for p in (sources, definitions))
    (output / 'SHA256SUMS').write_text(sums)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archives', action='store_true')
    args = parser.parse_args()
    source, definitions = check()
    if args.archives:
        archives(source, definitions)
