#!/usr/bin/env python3
"""Generate prepare pose for aquarius."""
import base64, json, os, urllib.request, math
from PIL import Image

ENV_FILE = os.path.expanduser("~/.hermes/.env")
API_URL = "https://api.siliconflow.cn/v1/images/generations"
MODEL = "Qwen/Qwen-Image-Edit-2509"

api_key = None
with open(ENV_FILE) as f:
    for line in f:
        if line.startswith("SILICONFLOW_API_KEY="):
            api_key = line.strip().split("=", 1)[1]

src = "/Users/apple/IdeaProjects/hurlAnything/miniprogram/images/characters/zodiac/female/aquarius.png"
out = "/Users/apple/IdeaProjects/hurlAnything/miniprogram/images/characters/zodiac/female/aquarius_prepare.png"

print("Generating prepare pose for aquarius...")
with open(src, "rb") as f:
    img_b64 = base64.b64encode(f.read()).decode()

prompt = (
    "将角色改为准备投掷的蓄力姿态：微蹲蓄力准备投掷，手中的水瓶微微后倾蓄势。"
    "表情专注盯住前方。保持所有服装、发型、配色完全不变。保持角色整体外观一致。"
)

data = json.dumps({
    "model": MODEL,
    "prompt": prompt,
    "image": f"data:image/png;base64,{img_b64}"
}).encode()

req = urllib.request.Request(API_URL, data=data,
    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"})
resp = urllib.request.urlopen(req, timeout=120)
result = json.loads(resp.read())
url = result["data"][0]["url"]
urllib.request.urlretrieve(url, out)
print(f"Downloaded to {out}")

# Remove background
FUZZ = 50; SOFT_EDGE = 25
img = Image.open(out).convert("RGBA")
w, h = img.size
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
        if dist <= FUZZ: new_a = 0
        elif dist <= FUZZ + SOFT_EDGE: new_a = int(255 * (dist - FUZZ) / SOFT_EDGE)
        else: new_a = 255
        px[x, y] = (r, g, b, min(a, new_a))

# Resize to match idle size
ref = Image.open(src)
img.thumbnail(ref.size, Image.LANCZOS)
new_img = Image.new("RGBA", ref.size, (0,0,0,0))
ox = (ref.size[0] - img.width)//2
oy = (ref.size[1] - img.height)//2
new_img.paste(img, (ox, oy))
new_img.save(out, "PNG")
print(f"Saved: {out} ({new_img.size})")
