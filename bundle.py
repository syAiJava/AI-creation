"""Build an offline, single-file edition using only Python's standard library."""
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parent

def inline(match):
    file = match.group(1) or match.group(2)
    tag = 'style' if file.endswith('.css') else 'script'
    return f'<{tag}>{(root / file).read_text(encoding="utf-8")}</{tag}>'

if __name__ == '__main__':
    html = (root / 'index.html').read_text(encoding='utf-8')
    result = re.sub(r'<link rel="stylesheet" href="([^"]+)"\s*/?>|<script src="([^"]+)"></script>', inline, html)
    Path(sys.argv[1] if len(sys.argv)>1 else 'Frostfire-Expedition.html').write_text(result, encoding='utf-8')
