#!/usr/bin/env python3
"""Compress miniprogram images for WeChat code-quality gates (<200KB/file, smaller main pkg)."""
from __future__ import annotations

import os
import shutil
import subprocess
from io import BytesIO

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MP = os.path.join(ROOT, "miniprogram")
BATTLE_JPG = os.path.join(MP, "images/battle/battle_background.jpg")
MAX_SINGLE = 200 * 1024  # 200 KB
TARGET_JPG = 185 * 1024


def compress_png(path: str, max_side: int = 256) -> int:
    before = os.path.getsize(path)
    img = Image.open(path).convert("RGBA")
    w, h = img.size
    if max(w, h) > max_side:
        img.thumbnail((max_side, max_side), Image.LANCZOS)

    # Quantize colors while keeping alpha
    alpha = img.split()[3]
    rgb = Image.merge("RGB", img.split()[:3])
    try:
        q = rgb.quantize(colors=128, method=Image.Quantize.MEDIANCUT)
        rgb = q.convert("RGB")
    except Exception:
        pass
    out = Image.merge("RGBA", (*rgb.split(), alpha))

    buf = BytesIO()
    out.save(buf, format="PNG", optimize=True, compress_level=9)
    data = buf.getvalue()

    # If still huge, drop to 192px
    if len(data) > MAX_SINGLE and max_side > 192:
        return compress_png(path, max_side=192)

    with open(path, "wb") as f:
        f.write(data)
    after = len(data)
    return before, after


def compress_jpg(path: str) -> tuple[int, int]:
    before = os.path.getsize(path)
    img = Image.open(path).convert("RGB")
    w, h = img.size
    # Slight downscale if very large
    if w > 1920:
        img.thumbnail((1920, int(h * 1920 / w)), Image.LANCZOS)

    for quality in (72, 65, 58, 50, 42):
        buf = BytesIO()
        img.save(buf, format="JPEG", quality=quality, optimize=True, progressive=True)
        if buf.tell() <= TARGET_JPG:
            with open(path, "wb") as f:
                f.write(buf.getvalue())
            return before, buf.tell()

    with open(path, "wb") as f:
        img.save(f, format="JPEG", quality=40, optimize=True)
    return before, os.path.getsize(path)


def main():
    # 1. Battle background JPG
    if os.path.isfile(BATTLE_JPG):
        b, a = compress_jpg(BATTLE_JPG)
        print(f"JPG {os.path.basename(BATTLE_JPG)}: {b//1024}KB -> {a//1024}KB")

    # 2. All PNGs under miniprogram/images
    total_before = total_after = 0
    over = []
    img_root = os.path.join(MP, "images")
    for dirpath, _, files in os.walk(img_root):
        if "_backup" in dirpath:
            continue
        for fn in files:
            if not fn.lower().endswith(".png"):
                continue
            path = os.path.join(dirpath, fn)
            b, a = compress_png(path)
            total_before += b
            total_after += a
            if a > MAX_SINGLE:
                over.append((path, a))

    print(f"PNG total: {total_before//1024}KB -> {total_after//1024}KB")
    if over:
        print("Still >200KB:")
        for p, sz in over:
            print(f"  {p}: {sz//1024}KB")
    else:
        print("All PNGs <= 200KB")

    total_mp = subprocess.check_output(["du", "-sk", MP], text=True).split()[0]
    print(f"miniprogram total: {int(total_mp)}KB ({int(total_mp)/1024:.2f}MB)")


if __name__ == "__main__":
    main()
