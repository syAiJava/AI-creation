"""Build the offline game and an optional, self-contained Node server package."""
from argparse import ArgumentParser
from base64 import b64encode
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
    for name in ("arena-core.js", "save-format.js", "loot.js", "raid-rules.js",
                 "server/arena.mjs", "server/raid.mjs", "server/raid-saves.mjs", "server/main.mjs",
                 "server/schema.sql", "server/README.md"):
        files[name] = (ROOT / name).read_bytes()
    with ZipFile(destination, "w") as archive:
        for name, content in files.items():
            info = ZipInfo(name)
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content, compress_type=ZIP_DEFLATED)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("html", nargs="?", default=GAME, type=Path)
    parser.add_argument("--server-zip", type=Path)
    args = parser.parse_args()
    if args.server_zip and args.server_zip.resolve() == args.html.resolve():
        parser.error("HTML and ZIP paths must differ")
    output = build()
    args.html.write_bytes(output)
    if args.server_zip:
        package(args.server_zip, output)
