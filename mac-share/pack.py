"""Build a Finder-friendly Mac share folder with pinned, offline dependencies."""
import argparse
import base64
from hashlib import sha256, sha512
import io
from pathlib import Path
import sys
import tarfile
from urllib.request import urlopen
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "scripts"))
from build import render

VERSION = "2026.12.2"
CLOUDFLARED = {
    "arm64": (
        "9a01239dc2fbdb1af4b7ea7230db612069ae2e6a2ca4466ee70e18b04b7156e3",
        "fc141a98e7ea45a691b9c5b72fde614b1e5f17bf4ae3e499084a8da6d6595082",
    ),
    "amd64": (
        "f64432dc7b116f78f70853900cc2bb2fd8bc2d9b38acd704b23dcdce2cacfa97",
        "9baf2bba0c2d8e7cf4e78e7a452cd69a045d4c02d4b46e2267d2bb8e5230bbe7",
    ),
}
ASSETS = {"bay": "art/bay", "roof": "art/roof", "cats": "art/cats", "jump": "art/title",
          "alps": "ski/art/alps", "ski-cats": "ski/art/hero", "ski": "ski/art/logo"}


def fetch(cache, name, url, digest, algorithm=sha256):
    path = cache / name
    if path.is_file() and algorithm(path.read_bytes()).hexdigest() == digest:
        return path.read_bytes()
    print("Fetching", name, flush=True)
    with urlopen(url, timeout=100) as response:
        data = response.read()
    if algorithm(data).hexdigest() != digest:
        raise ValueError(f"Checksum mismatch for {name}")
    path.write_bytes(data)
    return data


def unpack(data, path):
    with tarfile.open(mode="r:gz", fileobj=io.BytesIO(data)) as archive:
        member = archive.getmember(path)
        if not member.isfile():
            raise ValueError(path)
        return archive.extractfile(member).read()


def package(cache, target):
    cache.mkdir(parents=True, exist_ok=True)
    target.parent.mkdir(parents=True, exist_ok=True)
    checks = {}
    with ZipFile(target, "w", compression=ZIP_DEFLATED) as output:
        def add(name, content, executable=False):
            path = "猫咪游乐场/" + name
            info = ZipInfo(path, (2027, 1, 2, 0, 0, 0))
            info.create_system = 3
            info.external_attr = (0o100755 if executable else 0o100644) << 16
            output.writestr(info, content, compress_type=ZIP_DEFLATED, compresslevel=6)
            checks[path] = sha256(content).digest(), info.external_attr

        add("开始分享.command", (HERE / "Start.command").read_bytes(), True)
        add("使用说明.txt", (HERE / "使用说明.txt").read_bytes())
        for name in ("share.pl", "control.html", "control.js"):
            add("Resources/" + name, (HERE / name).read_bytes())
        add("Resources/web/index.html", (HERE / "index.html").read_bytes())
        games = {name: render("cat-" + name) for name in ("jump", "ski")}
        for name, html in games.items():
            add("Resources/web/" + name + ".html", html)
        index = []
        for name, path in ASSETS.items():
            game = "ski" if path.startswith("ski/") else "jump"
            image = base64.b64encode((ROOT / (path + ".webp")).read_bytes())
            offset = games[game].index(image)
            index.append(f"{name} {game} {offset} {len(image)}")
        add("Resources/web/artwork.txt", "\n".join(index).encode("ascii"))
        for arch, (archive_digest, binary_digest) in CLOUDFLARED.items():
            name = f"cloudflared-darwin-{arch}.tgz"
            url = f"https://github.com/cloudflare/cloudflared/releases/download/{VERSION}/{name}"
            binary = unpack(fetch(cache, name, url, archive_digest), "cloudflared")
            if sha256(binary).hexdigest() != binary_digest or binary_digest not in (HERE / "share.pl").read_text():
                raise ValueError(f"Unexpected cloudflared binary for {arch}")
            add("Resources/tools/cloudflared-" + ("x86_64" if arch == "amd64" else arch), binary, True)
        license_url = f"https://raw.githubusercontent.com/cloudflare/cloudflared/{VERSION}/LICENSE"
        license_sha = "58d1e17ffe5109a7ae296caafcadfdbe6a7d176f0bc4ab01e12a689b0499d8bd"
        add("Resources/licenses/cloudflared.txt", fetch(cache, "cloudflared-LICENSE.txt", license_url, license_sha))
        qrurl = "https://registry.npmjs.org/qrcode-generator/-/qrcode-generator-2.0.4.tgz"
        qrhash = "mZSiP6RnbHl4xL2Ap5HfkjLnmxfKcPWpWe/c+5XxCuetEenqmNFf1FH/ftXPCtFG5/TDobjsjz6sSNL0Sr8Z9g=="
        qr = fetch(cache, "qrcode.tgz", qrurl, base64.b64decode(qrhash).hex(), sha512)
        add("Resources/qrcode.js", unpack(qr, "package/dist/qrcode.js"))
        add("Resources/licenses/credits.txt", (HERE / "licenses.txt").read_bytes())
    with ZipFile(target) as archive:
        assert len(archive.namelist()) == len(checks)
        for path, (digest, attr) in checks.items():
            assert archive.getinfo(path).external_attr == attr
            assert sha256(archive.read(path)).digest() == digest
    print(f"Verified {len(checks)} files in {target} ({target.stat().st_size:,} bytes)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--cache", type=Path, default=Path.home() / ".cache" / "cat-mac-share")
    args = parser.parse_args()
    package(args.cache, args.output)
