#!/usr/bin/env python3
"""Remove backgrounds from zodiac character images using PIL color-key + soft alpha."""
from PIL import Image
import os, math, glob

ZODIAC_DIR = "/Users/apple/IdeaProjects/hurlAnything/miniprogram/images/characters/zodiac"
OUTPUT_DIR = ZODIAC_DIR  # overwrite in place (backup first)

# Defaults: narrower soft band + steeper ramp → fewer “ghost body” semi-transparent pixels
# when clothing/skin is close to sampled bg color.
DEFAULT_FUZZ = 44
DEFAULT_SOFT_EDGE = 10
DEFAULT_RAMP_STEEP = 1.45  # >1 → reaches opaque faster within the soft band

# Per-character tuning (stem key from filename, e.g. aquarius_attack.png → aquarius)
CHAR_PARAMS = {
    "aquarius": {"fuzz": 42, "soft_edge": 8, "ramp_steep": 1.55},
}


def detect_bg_color(img):
    """Detect background color by sampling all 4 corners and edges."""
    w, h = img.size
    samples = []
    # Four corners (5x5 block average)
    for x0, y0 in [(0, 0), (w-5, 0), (0, h-5), (w-5, h-5)]:
        r_sum = g_sum = b_sum = count = 0
        for dy in range(5):
            for dx in range(5):
                x, y = x0 + dx, y0 + dy
                if 0 <= x < w and 0 <= y < h:
                    px = img.getpixel((x, y))
                    if len(px) >= 3:
                        r_sum += px[0]; g_sum += px[1]; b_sum += px[2]
                        count += 1
        if count > 0:
            samples.append((r_sum//count, g_sum//count, b_sum//count))
    # Average corner colors
    if samples:
        r = sum(s[0] for s in samples) / len(samples)
        g = sum(s[1] for s in samples) / len(samples)
        b = sum(s[2] for s in samples) / len(samples)
        return (int(r), int(g), int(b))
    return (255, 255, 255)  # fallback white


def color_dist(c1, c2):
    """Euclidean color distance."""
    return math.sqrt(sum((a-b)**2 for a, b in zip(c1, c2)))


def _params_for_stem(stem_key):
    o = CHAR_PARAMS.get(stem_key) or {}
    return (
        int(o.get("fuzz", DEFAULT_FUZZ)),
        int(o.get("soft_edge", DEFAULT_SOFT_EDGE)),
        float(o.get("ramp_steep", DEFAULT_RAMP_STEEP)),
    )


def _alpha_from_dist(dist, fuzz, soft_edge, ramp_steep):
    """Map color distance from bg → alpha. Steeper ramp reduces mid-alpha ‘grey body’."""
    if dist <= fuzz:
        return 0
    if dist >= fuzz + soft_edge:
        return 255
    t = (dist - fuzz) / float(soft_edge)
    t = min(1.0, max(0.0, t) * ramp_steep)
    return int(round(255 * min(1.0, t)))


def remove_bg(img_path, bg_color=None, stem_key=None):
    """Remove background: create alpha channel based on distance from bg color."""
    img = Image.open(img_path).convert("RGBA")
    w, h = img.size

    if bg_color is None:
        bg_color = detect_bg_color(img)

    if stem_key is None:
        stem_key = os.path.basename(img_path).split("_")[0].split(".")[0]

    fuzz, soft_edge, ramp_steep = _params_for_stem(stem_key)

    pixels = img.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = pixels[x, y]
            dist = color_dist((r, g, b), bg_color)
            new_alpha = _alpha_from_dist(dist, fuzz, soft_edge, ramp_steep)
            pixels[x, y] = (r, g, b, min(a, new_alpha))

    return img, bg_color


def main():
    total = 0
    female_dir = os.path.join(ZODIAC_DIR, "female")
    male_dir = os.path.join(ZODIAC_DIR, "male")

    for gender, base_dir in [("female", female_dir), ("male", male_dir)]:
        if not os.path.exists(base_dir):
            print(f"  SKIP: {base_dir} not found")
            continue

        idle_files = sorted(glob.glob(os.path.join(base_dir, "*.png")))
        bg_cache = {}

        for fpath in idle_files:
            fname = os.path.basename(fpath)
            key = fname.split("_")[0].split(".")[0]

            print(f"  Processing {gender}/{fname} ... ", end="", flush=True)
            try:
                img, bg = remove_bg(fpath, bg_color=bg_cache.get(key), stem_key=key)
                bg_cache[key] = bg
                img.save(fpath, "PNG")
                print(f"OK (bg={bg}, fuzz/soft/steep={_params_for_stem(key)})")
                total += 1
            except Exception as e:
                print(f"FAIL: {e}")

    print(f"\nDone. Processed {total} images.")


if __name__ == "__main__":
    main()
