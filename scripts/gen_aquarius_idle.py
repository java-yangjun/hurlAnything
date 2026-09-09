#!/usr/bin/env python3
"""Generate aquarius idle1/idle2 breathing frames via SiliconFlow image edit."""
import base64
import json
import os
import time
import urllib.request

from process_assets_v2 import (
    align_frame,
    binarize_alpha,
    remove_bg_rgba,
    CENTER_X,
    FOOT_Y,
)

ENV_FILE = os.path.expanduser("~/.hermes/.env")
API_URL = "https://api.siliconflow.cn/v1/images/generations"
MODEL = "Qwen/Qwen-Image-Edit-2509"
BASE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "miniprogram/pkg-zodiac/images/characters/zodiac/female",
)
SOURCE = os.path.join(BASE, "aquarius.png")

PROMPTS = {
    "idle1": (
        "将角色改为轻微待机呼吸姿态：胸腔微微鼓起，肩膀略抬，表情保持开心微笑。"
        "双脚位置不变，身体重心不变，幅度很小（约3%）。"
        "保持所有服装、发型、配色、道具完全不变。透明或纯白背景。"
    ),
    "idle2": (
        "将角色改为轻微待机呼气姿态：胸腔微微回落，肩膀略沉，表情保持开心微笑。"
        "双脚位置不变，身体重心不变，幅度很小（约3%）。"
        "保持所有服装、发型、配色、道具完全不变。透明或纯白背景。"
    ),
}


def load_api_key():
    with open(ENV_FILE) as f:
        for line in f:
            if line.startswith("SILICONFLOW_API_KEY="):
                return line.strip().split("=", 1)[1]
    raise RuntimeError("SILICONFLOW_API_KEY not found")


def generate(api_key, source_path, output_path, prompt):
    with open(source_path, "rb") as f:
        img_b64 = base64.b64encode(f.read()).decode()
    data = json.dumps(
        {
            "model": MODEL,
            "prompt": prompt,
            "image": f"data:image/png;base64,{img_b64}",
        }
    ).encode()
    req = urllib.request.Request(
        API_URL,
        data=data,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
    )
    resp = urllib.request.urlopen(req, timeout=180)
    result = json.loads(resp.read())
    if "data" in result and len(result["data"]) > 0:
        url = result["data"][0].get("url", "")
        if url:
            urllib.request.urlretrieve(url, output_path)
            return True
    print("  API response:", result)
    return False


def postprocess(path):
    img = remove_bg_rgba(__import__("PIL").Image.open(path), fuzz=40, soft_edge=8, ramp=1.55)
    img = binarize_alpha(img)
    img = align_frame(img, CENTER_X, FOOT_Y)
    img.save(path, "PNG", optimize=True)


def main():
    api_key = load_api_key()
    for pose, prompt in PROMPTS.items():
        out = os.path.join(BASE, f"aquarius_{pose}.png")
        print(f"Generating {pose}...")
        ok = generate(api_key, SOURCE, out, prompt)
        if not ok:
            print(f"  FAIL {pose}")
            continue
        time.sleep(2)
        postprocess(out)
        print(f"  OK {out}")
    print("Done.")


if __name__ == "__main__":
    main()
