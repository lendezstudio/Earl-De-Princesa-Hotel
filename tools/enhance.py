"""Enhance originals into web-ready AVIF + WebP + JPEG (fallback) images.

Usage: python -I tools/enhance.py
Reads  assets/originals/{client,social,stock}
Writes assets/img/<name>-{800,1600}.{avif,webp} and <name>-1600.jpg

Pipeline (photos from WhatsApp / Facebook are JPEG-compressed):
  1. light JPEG-artifact clean-up and denoise (non-local means)
  2. partial grey-world white balance (removes blue/green casts, keeps warmth)
  3. tone: lift shadows a touch, roll off highlights
  4. brand grade: slight warmth, calmer saturation, plastic-turf greens toned down
  5. Lanczos upscale (if needed) to 1600px + gentle unsharp mask
No geometry is changed, so rooms keep their true size and shape.
"""
import os
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "originals")
OUT = os.path.join(ROOT, "assets", "img")
os.makedirs(OUT, exist_ok=True)

# name -> (source path, crop box as fractions (l, t, r, b) or None, is_stock)
JOBS = {
    # client (WhatsApp)
    "room-deluxe-double": ("client/room-double-a.jpg", None, False),
    "room-standard-double": ("client/room-double-b.jpg", None, False),
    "room-triple": ("client/room-triple.jpg", None, False),
    "room-quad": ("client/room-quad.jpg", None, False),
    "room-family": ("client/room-family.jpg", None, False),
    "garden-entrance": ("client/garden-entrance.jpg", None, False),
    "cafe-bar": ("client/cafe-bar.jpg", None, False),
    "porch-water-feature": ("client/porch-water-feature.jpg", None, False),
    "porch-garden": ("client/porch-garden.jpg", None, False),
    "courtyard-lounge": ("client/courtyard-lounge.jpg", None, False),
    "lobby": ("client/lobby.jpg", None, False),
    "courtyard": ("client/courtyard.jpg", None, False),
    # facebook
    "front-gate": ("social/fb-album-03.jpg", None, False),
    # stock (Unsplash licence)
    "explore-underground-river": ("stock/unsplash-x9NyLLQc69g.jpg", None, True),
    "explore-underground-river-boat": ("stock/unsplash-YsNgfJwUpxQ.jpg", None, True),
    "explore-cottages": ("stock/unsplash-3qhvbUj47mQ.jpg", None, True),
    "explore-cathedral": ("stock/unsplash-JlXJZyo5xWI.jpg", None, True),
    "explore-beach": ("stock/unsplash-xg91M8seHT4.jpg", None, True),
    "explore-cove": ("stock/unsplash-6AwGgbfg-Wk.jpg", None, True),
    "explore-butterfly": ("stock/unsplash-uQMlC7bUDp8.jpg", None, True),
    "explore-boat": ("stock/unsplash-_Mxb45J-dGo.jpg", None, True),
    "explore-reef": ("stock/unsplash-m0s1Nt188GY.jpg", None, True),
    "explore-el-nido-boats": ("stock/unsplash-TpLA7gYjZSk.jpg", None, True),
    "explore-el-nido-lagoon": ("stock/unsplash-ClGltvcB2NI.jpg", None, True),
    "explore-sunset-beach": ("stock/unsplash-n3wmKsPaThk.jpg", None, True),
    "explore-sunset-mountain": ("stock/unsplash-_62p5cInXlo.jpg", None, True),
}


def grey_world(img, amount):
    means = img.reshape(-1, 3).mean(0)
    gain = means.mean() / np.maximum(means, 1e-3)
    gain = 1 + (gain - 1) * amount
    return img * gain


def tone(img):
    # img float 0..1 ; gentle S-curve with lifted shadows and soft highlights
    x = img
    x = x + 0.04 * (1 - x) * (1 - x) * x * 4  # shadow lift
    x = 1 - (1 - x) ** 1.06                    # slight highlight roll-off
    return np.clip(x, 0, 1)


def grade(img_bgr, stock):
    img = img_bgr.astype(np.float32) / 255.0
    img = grey_world(img, 0.25 if stock else 0.45)
    img = np.clip(img, 0, 1)
    img = tone(img)
    hsv = cv2.cvtColor((img * 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
    h, s, v = cv2.split(hsv)
    sat = 0.92 if not stock else 0.95
    # OpenCV hue 0..180; saturated greens (turf) ~ 45..85
    green = ((h > 40) & (h < 90)).astype(np.float32)
    green = cv2.GaussianBlur(green, (0, 0), 3)
    strong = np.clip((s - 110) / 120.0, 0, 1)  # only vivid greens (the turf)
    s = s * (sat - green * (0.10 + 0.30 * strong))
    hsv = cv2.merge([h, np.clip(s, 0, 255), v]).astype(np.uint8)
    out = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR).astype(np.float32) / 255.0
    # warmth: nudge red up, blue down a hair
    out[..., 2] *= 1.025
    out[..., 0] *= 0.975
    return np.clip(out, 0, 1)


def process(name, rel, crop, stock):
    src = cv2.imread(os.path.join(SRC, rel), cv2.IMREAD_COLOR)
    if crop:
        H, W = src.shape[:2]
        l, t, r, b = crop
        src = src[int(t * H):int(b * H), int(l * W):int(r * W)]
    if not stock:
        # WhatsApp/FB compression: clean blocks and noise, keep edges
        src = cv2.fastNlMeansDenoisingColored(src, None, 4, 4, 7, 21)
    img = grade(src, stock)
    img8 = (img * 255).astype(np.uint8)
    H, W = img8.shape[:2]
    for width in (1600, 800):
        if W != width:
            interp = cv2.INTER_LANCZOS4 if width > W else cv2.INTER_AREA
            res = cv2.resize(img8, (width, round(H * width / W)), interpolation=interp)
        else:
            res = img8
        blur = cv2.GaussianBlur(res, (0, 0), 1.1 if width == 1600 else 0.8)
        res = cv2.addWeighted(res, 1.35, blur, -0.35, 0)  # unsharp mask
        pil = Image.fromarray(cv2.cvtColor(res, cv2.COLOR_BGR2RGB))
        base = os.path.join(OUT, f"{name}-{width}")
        pil.save(base + ".webp", "WEBP", quality=78, method=6)
        pil.save(base + ".avif", "AVIF", quality=55)
        if width == 1600:
            pil.save(base + ".jpg", "JPEG", quality=80, optimize=True, progressive=True)
    return W, H


if __name__ == "__main__":
    for n, (rel, crop, stock) in JOBS.items():
        w, h = process(n, rel, crop, stock)
        print(f"{n}: source {w}x{h}")
