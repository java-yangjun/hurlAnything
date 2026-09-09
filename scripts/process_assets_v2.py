#!/usr/bin/env python3
"""Align aquarius battle frames + process weapon PNGs for v2 polish demo."""
from __future__ import annotations

import glob
import math
import os
import shutil
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZODIAC_F = os.path.join(ROOT, "miniprogram/pkg-zodiac/images/characters/zodiac/female")
WEAPONS = os.path.join(ROOT, "miniprogram/images/weapons")
CANVAS = 256
FOOT_Y = 248  # feet anchor row (bottom padding ~8px)
CENTER_X = 128


def color_dist(c1, c2):
    return math.sqrt(sum((a - b) ** 2 for a, b in zip(c1, c2)))


def remove_bg_rgba(img: Image.Image, bg_color=None, fuzz=42, soft_edge=10, ramp=1.5) -> Image.Image:
    img = img.convert("RGBA")
    w, h = img.size
    if bg_color is None:
        samples = []
        for x0, y0 in [(0, 0), (w - 5, 0), (0, h - 5), (w - 5, h - 5)]:
            rs = gs = bs = c = 0
            for dy in range(5):
                for dx in range(5):
                    x, y = x0 + dx, y0 + dy
                    if 0 <= x < w and 0 <= y < h:
                        r, g, b, _ = img.getpixel((x, y))
                        rs += r
                        gs += g
                        bs += b
                        c += 1
            if c:
                samples.append((rs // c, gs // c, bs // c))
        bg_color = tuple(sum(s[i] for s in samples) // len(samples) for i in range(3))

    px = img.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            dist = color_dist((r, g, b), bg_color)
            if dist <= fuzz:
                na = 0
            elif dist >= fuzz + soft_edge:
                na = 255
            else:
                t = min(1.0, max(0.0, (dist - fuzz) / float(soft_edge)) * ramp)
                na = int(round(255 * t))
            px[x, y] = (r, g, b, min(a, na))
    return img


def content_bbox(img: Image.Image):
    return img.split()[3].getbbox()


def foot_center(img: Image.Image):
    """Bottom-center of opaque pixels."""
    a = img.split()[3]
    w, h = img.size
    bottom_row = h - 1
    xs = [x for x in range(w) if a.getpixel((x, bottom_row)) > 128]
    if not xs:
        bbox = a.getbbox()
        if not bbox:
            return w // 2, h - 1
        return (bbox[0] + bbox[2]) // 2, bbox[3] - 1
    return (min(xs) + max(xs)) // 2, bottom_row


def align_frame(img: Image.Image, foot_x: int, foot_y: int) -> Image.Image:
    """Place character so foot sits at (foot_x, foot_y) on CANVAS×CANVAS."""
    bbox = content_bbox(img)
    if not bbox:
        return Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    fx, fy = foot_center(img)
    ox = foot_x - fx
    oy = foot_y - fy
    out = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    out.paste(img, (ox, oy), img)
    return out


def add_outline(img: Image.Image, color=(32, 24, 20, 255), radius=2) -> Image.Image:
    """Cartoon outline via dilated alpha minus original."""
    alpha = img.split()[3]
    dilated = alpha.filter(ImageFilter.MaxFilter(radius * 2 + 1))
    edge = ImageChops.subtract(dilated, alpha)
    outline_layer = Image.new("RGBA", img.size, color)
    outline_layer.putalpha(edge)
    base = Image.new("RGBA", img.size, (0, 0, 0, 0))
    base.paste(outline_layer, (0, 0), outline_layer)
    base.paste(img, (0, 0), img)
    return base


def binarize_alpha(img: Image.Image, threshold=200) -> Image.Image:
    """Remove semi-transparent fringe on character edges."""
    r, g, b, a = img.split()
    a = a.point(lambda p: 255 if p >= threshold else (0 if p < 80 else int(255 * (p - 80) / (threshold - 80))))
    return Image.merge("RGBA", (r, g, b, a))


def process_weapon(src_path: str, dst_path: str, size=128):
    img = Image.open(src_path).convert("RGBA")
    img = remove_bg_rgba(img, fuzz=36, soft_edge=12)
    bbox = content_bbox(img)
    if bbox:
        img = img.crop(bbox)
    img = add_outline(img, radius=2)
    margin = 14
    inner = size - 2 * margin
    img.thumbnail((inner, inner), Image.LANCZOS)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ox = (size - img.width) // 2
    oy = (size - img.height) // 2
    out.paste(img, (ox, oy), img)
    out.save(dst_path, "PNG", optimize=True)
    print(f"  weapon OK: {os.path.basename(dst_path)} {out.size}")


def process_aquarius_frames():
    backup = os.path.join(ZODIAC_F, "_backup_v1")
    os.makedirs(backup, exist_ok=True)

    patterns = ["aquarius.png", "aquarius_*.png"]
    files = []
    for p in patterns:
        files.extend(glob.glob(os.path.join(ZODIAC_F, p)))
    files = sorted(set(files))

    # Reference foot from base idle
    base_path = os.path.join(ZODIAC_F, "aquarius.png")
    base = remove_bg_rgba(Image.open(base_path), fuzz=40, soft_edge=8, ramp=1.55)
    base = binarize_alpha(base)
    ref_foot_x, ref_foot_y = foot_center(base)
    print(f"  reference foot: ({ref_foot_x}, {ref_foot_y}) -> anchor ({CENTER_X}, {FOOT_Y})")

    for fpath in files:
        fname = os.path.basename(fpath)
        bak = os.path.join(backup, fname)
        if not os.path.exists(bak):
            shutil.copy2(fpath, bak)

        img = Image.open(fpath).convert("RGBA")
        img = remove_bg_rgba(img, fuzz=40, soft_edge=8, ramp=1.55)
        img = binarize_alpha(img)
        aligned = align_frame(img, CENTER_X, FOOT_Y)
        aligned.save(fpath, "PNG", optimize=True)
        bbox = content_bbox(aligned)
        print(f"  aligned {fname} bbox={bbox}")


def main():
    print("=== Aquarius frame alignment ===")
    process_aquarius_frames()

    print("\n=== Weapon brick (pilot) ===")
    gen = "/Users/apple/.cursor/projects/Users-apple-IdeaProjects-hurlAnything/assets/weapon_brick_v2.png"
    dst = os.path.join(WEAPONS, "weapon_brick.png")
    if os.path.exists(gen):
        process_weapon(gen, dst)
    else:
        print("  SKIP: generated weapon not found")

    print("\nDone.")


if __name__ == "__main__":
    main()
