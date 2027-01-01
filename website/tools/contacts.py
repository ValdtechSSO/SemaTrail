"""Package the reviewable, standalone source tree. Never walk build outputs."""
import hashlib
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

web = Path(__file__).resolve().parents[1]
src = web / "contacts"
out = web / "out/site/wwwroot/downloads"
out.mkdir(parents=True, exist_ok=True)
archive = out / "SemaTrail.Contacts.zip"
files = {}
for name in (web / "tools/contacts.txt").read_text().splitlines():
    path = src / name
    if path.resolve() != path or src not in path.parents or name in files:
        raise ValueError(name)
    files[name] = path.read_bytes()
files["SHA256SUMS"] = "".join(
    f"{hashlib.sha256(data).hexdigest()}  {name}\n" for name, data in files.items()
).encode()
with ZipFile(archive, "w") as bundle:
    for name, data in files.items():
        item = ZipInfo(name)
        item.create_system = 3
        item.external_attr = 0o100644 << 16
        bundle.writestr(item, data, compress_type=ZIP_DEFLATED)
(out / (archive.name + ".sha256")).write_text(
    f"{hashlib.sha256(archive.read_bytes()).hexdigest()}  {archive.name}\n")
(out / "contacts.json").write_bytes(files["StudioBridge/projects/contacts.json"])
