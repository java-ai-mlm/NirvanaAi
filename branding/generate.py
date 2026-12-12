#!/usr/bin/env python3
"""Generate all NirvanaIDE icon assets from branding/logo.svg.

Needs: rsvg-convert (librsvg) and Pillow.
Writes into branding/out/. scripts/prepare.sh copies them into the Code - OSS tree.
"""
import os
import re
import subprocess
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
LOGO = HERE / "logo.svg"


def png(size: int, dest: Path, src: Path = LOGO) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["rsvg-convert", "-w", str(size), "-h", str(size), "-o", str(dest), str(src)], check=True)
    return dest


def lotus_paths() -> str:
    svg = (HERE / "letterpress.svg").read_text()
    return "\n".join(re.findall(r'<path d="[^"]+"/>', svg))


def letterpress() -> None:
    # Same variants and opacities as upstream's letterpress files.
    variants = {
        "dark": ('', '0.3'),
        "light": ('', '0.1'),
        "hcDark": (' fill="#3C3C3C"', '1'),
        "hcLight": (' fill="#D9D9D9"', '1'),
    }
    paths = lotus_paths()
    for name, (fill, opacity) in variants.items():
        body = f'<svg width="260" height="260" viewBox="160 160 704 704" opacity="{opacity}" xmlns="http://www.w3.org/2000/svg"><g{fill}>\n{paths}\n</g></svg>\n'
        (OUT / f"letterpress-{name}.svg").write_text(body)


def main() -> None:
    OUT.mkdir(exist_ok=True)
    sizes = [16, 24, 32, 48, 64, 128, 256, 512, 1024]
    pngs = {s: png(s, OUT / "png" / f"nirvana-{s}.png") for s in sizes}

    # Linux
    Image.open(pngs[512]).save(OUT / "code.png")
    # Windows
    Image.open(pngs[256]).save(OUT / "code.ico", sizes=[(s, s) for s in [16, 24, 32, 48, 64, 128, 256]])
    Image.open(pngs[256]).resize((150, 150), Image.LANCZOS).save(OUT / "code_150x150.png")
    Image.open(pngs[128]).resize((70, 70), Image.LANCZOS).save(OUT / "code_70x70.png")
    # macOS
    Image.open(pngs[1024]).save(OUT / "code.icns")
    # Workbench
    (OUT / "code-icon.svg").write_text(LOGO.read_text())
    letterpress()
    print("generated:", sorted(p.name for p in OUT.iterdir()))


if __name__ == "__main__":
    os.chdir(HERE)
    main()
