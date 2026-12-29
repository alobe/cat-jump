"""Build a portable HTML file from the ski game without fetching external files."""
from base64 import b64encode
from pathlib import Path
import re
import sys
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1] / "ski"


def inline_script(match):
    source = (ROOT / match[1]).read_text(encoding="utf-8")
    if match[1] == "art.js":
        for path in (ROOT / "art").glob("*.webp"):
            uri = "data:image/webp;base64," + b64encode(path.read_bytes()).decode()
            source = source.replace(f"'art/{path.name}'", f"'{uri}'")
    if match[1] == "game.js":
        source = source.replace("location.protocol==='file:'", "true")
    assert "</script>" not in source
    return "<script>\n" + source + "\n</script>"


def build():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "style.css").read_text(encoding="utf-8")
    html = re.sub(r'<link rel="stylesheet" href="style\.css(?:\?[^"]*)?">', lambda _: f"<style>\n{css}\n</style>", html)
    html = re.sub(r'<script src="([^"?]+\.js)(?:\?[^"]*)?"></script>', inline_script, html)
    assert not re.search(r"<script src=|'art/.*?\.webp'|<link rel=\"stylesheet\"", html)
    payload = html.encode("utf-8")
    if len(sys.argv) > 1:
        Path(sys.argv[1]).write_bytes(payload)
    target = ROOT / "cat-ski.zip"
    with ZipFile(target, "w") as out:
        entry = ZipInfo("cat-ski.html", date_time=(2026, 12, 29, 0, 0, 0))
        out.writestr(entry, payload, compress_type=ZIP_DEFLATED)
    with ZipFile(target) as archive:
        assert archive.read("cat-ski.html") == payload
    print("Checked", target, target.stat().st_size, "bytes")


if __name__ == "__main__":
    build()
