"""Build the offline game and an optional, self-contained Node server package."""
from argparse import ArgumentParser
from base64 import b64encode, encodebytes
from hashlib import sha256
from pathlib import Path
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
GAME = "Frostfire-Save.html"
ASSETS = re.compile(r'<link rel="stylesheet" href="([^"]+)"\s*/?>|<script src="([^"]+)"></script>')


def embed_art(match):
    image = (ROOT / match[1]).read_bytes()
    return "url(data:image/webp;base64," + b64encode(image).decode("ascii") + ")"


def inline(match):
    file = match.group(1) or match.group(2)
    tag = "style" if file.endswith(".css") else "script"
    code = (ROOT / file).read_text(encoding="utf-8")
    if tag == "style":
        code = re.sub(r'url\("(assets/[a-z]+\.webp)"\)', embed_art, code)
    return f"<{tag}>{code}</{tag}>"


def build():
    page = (ROOT / "index.html").read_text(encoding="utf-8")
    return ASSETS.sub(inline, page).encode("utf-8")


def package(destination, html):
    # Explicit allowlist, constant ZIP metadata. Never walk the working tree
    # or copy local saves, tests, environment files or browser profiles.
    files = {GAME: html}
    for name in (".dockerignore", "compose.yaml", "compose.https.yaml", "server/Dockerfile",
                 "arena-core.js", "save-format.js", "loot.js", "raid-rules.js",
                 "server/arena.mjs", "server/raid.mjs", "server/raid-saves.mjs", "server/main.mjs",
                 "server/schema.sql", "server/README.md", "server/frostfire.socket",
                 "server/frostfire.service", "server/frostfire.nginx.conf.example"):
        files[name] = (ROOT / name).read_bytes()
    with ZipFile(destination, "w") as archive:
        for name, content in files.items():
            info = ZipInfo(name)
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content, compress_type=ZIP_DEFLATED)


def installer(destination, package_path):
    """Wrap the same ZIP for a first-time VPS install without a second download."""
    payload = package_path.read_bytes()
    template = (ROOT / "server/vps-install.sh.in").read_text(encoding="utf-8")
    script = template.replace("@SERVER_SHA256@", sha256(payload).hexdigest())
    script = script.replace("@SERVER_ARCHIVE@", encodebytes(payload).decode("ascii").rstrip())
    destination.write_bytes(script.encode("utf-8"))


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("html", nargs="?", default=GAME, type=Path)
    parser.add_argument("--server-zip", type=Path)
    parser.add_argument("--vps-installer", type=Path, help="Linux first-install script with the ZIP embedded")
    args = parser.parse_args()
    if args.vps_installer and not args.server_zip:
        parser.error("--vps-installer requires --server-zip")
    paths = [p.resolve() for p in (args.html, args.server_zip, args.vps_installer) if p]
    if len(set(paths)) != len(paths):
        parser.error("HTML, ZIP and installer paths must differ")
    output = build()
    args.html.write_bytes(output)
    if args.server_zip:
        package(args.server_zip, output)
    if args.vps_installer:
        installer(args.vps_installer, args.server_zip)
