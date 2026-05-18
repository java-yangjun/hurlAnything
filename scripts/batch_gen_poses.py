#!/usr/bin/env python3
"""Batch generate attack/hit poses for all zodiac characters via SiliconFlow."""
import base64, json, os, sys, time, urllib.request
from PIL import Image
import math

ENV_FILE = os.path.expanduser("~/.hermes/.env")
API_URL = "https://api.siliconflow.cn/v1/images/generations"
MODEL = "Qwen/Qwen-Image-Edit-2509"
BASE_DIR = "/Users/apple/IdeaProjects/hurlAnything/miniprogram/images/characters/zodiac"

# Read API key
api_key = None
with open(ENV_FILE) as f:
    for line in f:
        if line.startswith("SILICONFLOW_API_KEY="):
            api_key = line.strip().split("=", 1)[1]
            break

FUZZ = 50
SOFT_EDGE = 25

def remove_bg(path):
    img = Image.open(path).convert('RGBA')
    w, h = img.size
    # Detect bg from 4 corners
    samples = []
    for x0, y0 in [(0,0), (w-5,0), (0,h-5), (w-5,h-5)]:
        r_sum = g_sum = b_sum = count = 0
        for dy in range(5):
            for dx in range(5):
                x, y = x0+dx, y0+dy
                if 0 <= x < w and 0 <= y < h:
                    px = img.getpixel((x,y))
                    r_sum += px[0]; g_sum += px[1]; b_sum += px[2]
                    count += 1
        if count > 0:
            samples.append((r_sum//count, g_sum//count, b_sum//count))
    bg = (sum(s[0] for s in samples)//len(samples),
          sum(s[1] for s in samples)//len(samples),
          sum(s[2] for s in samples)//len(samples))
    
    px = img.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            dist = math.sqrt((r-bg[0])**2 + (g-bg[1])**2 + (b-bg[2])**2)
            if dist <= FUZZ:
                new_a = 0
            elif dist <= FUZZ + SOFT_EDGE:
                new_a = int(255 * (dist - FUZZ) / SOFT_EDGE)
            else:
                new_a = 255
            px[x, y] = (r, g, b, min(a, new_a))
    img.save(path, 'PNG')

def resize_to(target, path):
    img = Image.open(path)
    target_w, target_h = target
    img.thumbnail((target_w, target_h), Image.LANCZOS)
    new_img = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))
    ox = (target_w - img.width) // 2
    oy = (target_h - img.height) // 2
    new_img.paste(img, (ox, oy))
    new_img.save(path, 'PNG')

def generate(source_path, output_path, prompt):
    with open(source_path, "rb") as f:
        img_b64 = base64.b64encode(f.read()).decode()
    data = json.dumps({
        "model": MODEL,
        "prompt": prompt,
        "image": f"data:image/png;base64,{img_b64}"
    }).encode()
    req = urllib.request.Request(API_URL, data=data,
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"})
    resp = urllib.request.urlopen(req, timeout=120)
    result = json.loads(resp.read())
    if "data" in result and len(result["data"]) > 0:
        url = result["data"][0].get("url", "")
        if url:
            urllib.request.urlretrieve(url, output_path)
            return True
    return False

PROMPTS = {
    'attack': (
        "将角色改为攻击姿态：身体前倾，右臂向前掷出投掷动作。表情专注有杀气。"
        "保持所有服装、发型、配色完全不变。保持角色整体外观一致。"
    ),
    'hit': (
        "将角色改为受击姿态：身体向后倾斜失去平衡，表情痛苦皱眉。双臂张开防御。"
        "保持所有服装、发型、配色完全不变。保持角色整体外观一致。"
    ),
}

# Characters that already have poses
HAS_POSES = {
    'female': {'aquarius': ['attack', 'hit', 'win'], 'leo': ['attack', 'hit']},
    'male': {}
}

ALL_CHARS = {
    'female': ['aquarius','aries','cancer','capricorn','gemini','leo','libra','pisces','sagittarius','scorpio','taurus','virgo'],
    'male': ['aquarius','aries','cancer','capricorn','gemini','leo','libra','pisces','sagittarius','scorpio','taurus','virgo'],
}

total = 0
skipped = 0
failed = 0

for gender in ['female', 'male']:
    for char in ALL_CHARS[gender]:
        src = os.path.join(BASE_DIR, gender, f"{char}.png")
        if not os.path.exists(src):
            print(f"SKIP {gender}/{char}: no idle image")
            skipped += 1
            continue
        
        existing = HAS_POSES.get(gender, {}).get(char, [])
        
        for pose in ['attack', 'hit']:
            if pose in existing:
                continue
            
            out_path = os.path.join(BASE_DIR, gender, f"{char}_{pose}.png")
            print(f"GEN {gender}/{char}/{pose} ... ", end="", flush=True)
            
            try:
                ok = generate(src, out_path, PROMPTS[pose])
                if ok:
                    remove_bg(out_path)
                    # Determine target size from existing aquarius pose images
                    ref = os.path.join(BASE_DIR, 'female', f'aquarius_{pose}.png')
                    ref_img = Image.open(ref)
                    resize_to(ref_img.size, out_path)
                    print(f"OK ({ref_img.size[0]}x{ref_img.size[1]})")
                    total += 1
                else:
                    print("FAIL (no URL)")
                    failed += 1
            except Exception as e:
                print(f"FAIL: {e}")
                failed += 1
            
            time.sleep(3)  # Rate limit

print(f"\n=== DONE ===")
print(f"Generated: {total}, Skipped: {skipped}, Failed: {failed}")
