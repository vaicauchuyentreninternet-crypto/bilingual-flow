"""Build a small unpacked-Chrome ZIP; never package tests, credentials or docs by accident."""

import json
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
version = manifest["version"]

runtime = [
    "manifest.json",
    "background.js",
    "content.js",
    "translator.js",
    "offscreen.html",
    "offscreen.js",
    "popup.html",
    "popup.css",
    "popup.js",
    "setup.html",
    "setup.css",
    "setup.js",
    "annotations.css",
    "content.css",
    "icons/mark.svg",
    "icons/icon16.png",
    "icons/icon48.png",
    "icons/icon128.png",
]

for rel in runtime:
    item = root / rel
    if not item.is_file():
        raise SystemExit(f"Missing extension asset: {rel}")

dist = root / "dist"
dist.mkdir(exist_ok=True)
archive = dist / f"Bilingual_Flow_v{version}_Chrome.zip"
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as output:
    for rel in runtime:
        output.write(root / rel, f"bilingual-flow/{rel}")

with zipfile.ZipFile(archive) as check:
    names = set(check.namelist())
    expected = {f"bilingual-flow/{rel}" for rel in runtime}
    assert names == expected, "Unexpected content in distributable"
    assert check.testzip() is None, "Corrupt release archive"

print(f"PASS: {archive} ({len(runtime)} runtime files)")
