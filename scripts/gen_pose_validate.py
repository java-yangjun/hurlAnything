#!/usr/bin/env python3
"""Generate character animation frames via SiliconFlow Qwen-Image-Edit.
Incremental validation: generate one character's poses first, verify, then batch.
"""
import base64, json, os, sys, time, urllib.request

# ── Config ──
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
if not api_key:
    print("ERROR: SILICONFLOW_API_KEY not found")
    sys.exit(1)

def generate_pose(source_path, output_path, pose_prompt):
    """Generate a pose variant using Qwen-Image-Edit."""
    with open(source_path, "rb") as f:
        img_b64 = base64.b64encode(f.read()).decode()
    
    data = json.dumps({
        "model": MODEL,
        "prompt": pose_prompt,
        "image": f"data:image/png;base64,{img_b64}"
    }).encode()
    
    req = urllib.request.Request(
        API_URL,
        data=data,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        }
    )
    
    try:
        resp = urllib.request.urlopen(req, timeout=120)
        result = json.loads(resp.read())
        
        if "data" in result and len(result["data"]) > 0:
            img_url = result["data"][0].get("url", "")
            if img_url:
                urllib.request.urlretrieve(img_url, output_path)
                return True
        print(f"  Unexpected response: {json.dumps(result, ensure_ascii=False)[:300]}")
        return False
    except Exception as e:
        print(f"  API error: {e}")
        return False

# ── Validate with ONE character: female/leo ──
CHAR = "leo"
GENDER = "female"
src = os.path.join(BASE_DIR, GENDER, f"{CHAR}.png")

print(f"Validating with {GENDER}/{CHAR}...")
print(f"  Source: {src}")

# Attack pose
print("  Generating attack pose...")
attack_path = os.path.join(BASE_DIR, GENDER, f"{CHAR}_attack.png")
attack_prompt = (
    "将角色姿势改为攻击姿态：身体前倾，右臂向前掷出。表情专注有杀气。"
    "保持所有服装、发型、配色完全不变。保持角色整体外观一致。不要更改背景和身高比例。"
)
ok = generate_pose(src, attack_path, attack_prompt)
print(f"  Attack: {'OK' if ok else 'FAILED'} -> {attack_path}")

if ok:
    time.sleep(2)  # Rate limit buffer
    
    # Hit pose
    print("  Generating hit pose...")
    hit_path = os.path.join(BASE_DIR, GENDER, f"{CHAR}_hit.png")
    hit_prompt = (
        "将角色姿势改为受击姿态：身体向后倾斜，表情痛苦皱眉。双臂微微张开失去平衡。"
        "保持所有服装、发型、配色完全不变。保持角色整体外观一致。不要更改背景和身高比例。"
    )
    ok = generate_pose(src, hit_path, hit_prompt)
    print(f"  Hit: {'OK' if ok else 'FAILED'} -> {hit_path}")

print("\nDone. Verify the generated images before batch processing.")
