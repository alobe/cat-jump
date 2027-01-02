"""Create portable games or assemble commit-pinned, static GitHub Pages entry points."""
import argparse
import base64
import hashlib
import io
import json
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
GAMES = {"cat-jump": "", "cat-ski": "ski/"}
MANIFEST = re.compile(r'(<script type="application/json" id="game-files">)(.*?)(</script>)', re.S)


def read_game(name):
    folder = GAMES[name]
    base = ROOT / folder
    html = (base / "index.html").read_text(encoding="utf-8")
    config = json.loads(MANIFEST.search(html)[2])
    images = ["art/" + key + ".webp" for key in config["home"] + config["play"]]
    paths = ["style.css", *config["scripts"], *images]
    if config["folder"] != folder or len(paths) != len(set(paths)):
        raise ValueError(f"Check folder and duplicate assets in {folder}index.html")
    if set(images) != {p.relative_to(base).as_posix() for p in (base / "art").glob("*.webp")}:
        raise ValueError(f"Update image list in {folder}index.html")
    if any(not re.fullmatch(r"(?:art/)?[\w.-]+", p) for p in paths):
        raise ValueError("Expected relative resource paths")
    return html, config, {p: (base / p).read_bytes() for p in paths}


def b64(payload):
    return base64.b64encode(payload).decode("ascii")


def script_json(value):
    # Never let a string in a game script terminate its HTML container.
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def stream(config, files):
    order = list(files)
    # Deliver both possible lobby landscapes before any action sprites.
    if config.get("scenes"):
        boundary = 1 + len(config["scripts"]) + len(config["home"])
        for scene in dict.fromkeys(config["scenes"]):
            if scene not in config["home"]:
                alt = "art/" + scene + ".webp"
                order.remove(alt)
                order.insert(boundary, alt)
                boundary += 1
    parts = []
    config["sizes"] = {}
    for path in order:
        data = files[path]
        image = path.endswith(".webp")
        content = "data:image/webp;base64," + b64(data) if image else data.decode("utf-8")
        config["sizes"][path] = len(content.encode("utf-8"))
        # Keep progress moving within large images. The offline Mac launcher
        # indexes whole base64 strings, so leave offline images contiguous.
        step = 96 * 1024 if image and not config.get("offline") else len(content)
        for start in range(0, len(content), step):
            piece = script_json(content[start:start + step])
            more = ",true" if start + step < len(content) else ""
            parts.append(f"<script>GameAssets.receive({script_json(path)},{piece}{more})</script>\n")
    return "".join(parts)


def render(name, revision=None, *, cdn=False):
    html, config, files = read_game(name)
    style = (ROOT / "boot.css").read_text(encoding="utf-8")
    transport = "cdn.js" if cdn else "stream.js"
    loader = (ROOT / "scripts" / transport).read_text(encoding="utf-8") + "\n"
    loader += (ROOT / "boot.js").read_text(encoding="utf-8")
    if revision is not None:
        if not re.fullmatch("[0-9a-f]{40}", revision):
            raise ValueError("Expected a full source commit SHA")
        config["version"] = revision
        config["alternative"] = "./" if cdn else "cdn.html"
    else:
        if cdn:
            raise ValueError("CDN edition requires a public revision")
        config["offline"] = True
    if cdn:
        config["integrity"] = {p: "sha384-" + b64(hashlib.sha384(data).digest()) for p, data in files.items()}
        connect = '<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>\n'
        packets = ""
    else:
        connect = ""
        packets = stream(config, files)
    relative = "../" if config["folder"] else ""
    css_tag = f'<link rel="stylesheet" href="{relative}boot.css">'
    script_tag = f'<script src="{relative}boot.js"></script>'
    if css_tag not in html or script_tag not in html or "</script" in loader or "</style" in style:
        raise ValueError("Check bootstrap tags")
    payload = script_json(config)
    html = html.replace(css_tag, f"{connect}<style>\n{style}\n</style>")
    html = html.replace(script_tag, f"<script>\n{loader}\n</script>\n{packets}")
    return MANIFEST.sub(lambda m: m[1] + payload + m[3], html).encode("utf-8")


def archive(name, html):
    buf = io.BytesIO()
    info = ZipInfo(name + ".html", date_time=(2026, 12, 29, 0, 0, 0))
    with ZipFile(buf, "w") as output:
        output.writestr(info, html, compress_type=ZIP_DEFLATED)
    with ZipFile(buf) as check:
        if check.read(info.filename) != html:
            raise ValueError("Invalid offline bundle")
    return buf.getvalue()


def pack(name, standalone=None):
    html = render(name)
    if standalone is not None:
        standalone.write_bytes(html)
    target = ROOT / GAMES[name] / (name + ".zip")
    target.write_bytes(archive(name, html))
    print(f"Checked {target.name} ({target.stat().st_size:,} bytes)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--html-dir", type=Path, help="Also write standalone HTML copies here")
    options = parser.parse_args()
    if options.html_dir:
        options.html_dir.mkdir(parents=True, exist_ok=True)
    for game in GAMES:
        pack(game, options.html_dir / (game + ".html") if options.html_dir else None)
