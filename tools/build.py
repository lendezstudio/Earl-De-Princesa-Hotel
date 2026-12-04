"""Expand image macros in src/*.html into responsive <picture> markup.

Macro:  {{pic:NAME|ALT TEXT|SIZES|OPTIONS}}
  NAME    base name in assets/img (NAME-800/-1600 .avif/.webp, NAME-1600.jpg)
  SIZES   the sizes attribute (default 100vw)
  OPTIONS comma list: eager (no lazy-load, high priority), defer (JS loads it after page load), class=xyz
Usage: python -I tools/build.py
"""
import os
import re
import html
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, "assets", "img")
SRC = os.path.join(ROOT, "src")
import hashlib
VER = hashlib.md5(b"".join(open(os.path.join(ROOT, f), "rb").read() for f in ("css/style.css", "js/main.js"))).hexdigest()[:8]


def pic(m):
    parts = m.group(1).split("|")
    name = parts[0].strip()
    alt = parts[1].strip() if len(parts) > 1 else ""
    sizes = parts[2].strip() if len(parts) > 2 and parts[2].strip() else "100vw"
    opts = parts[3].strip() if len(parts) > 3 else ""
    eager = "eager" in opts
    defer = "defer" in opts  # sources set by JS after page load (hidden hero slides)
    cls = ""
    cm = re.search(r"class=([\w -]+)", opts)
    if cm:
        cls = f' class="{cm.group(1).strip()}"'
    jpg = os.path.join(IMG, f"{name}-1600.jpg")
    if not os.path.exists(jpg):
        raise SystemExit(f"missing image: {name}")
    w, h = Image.open(jpg).size
    p = f"assets/img/{name}"
    load = 'fetchpriority="high" decoding="async"' if eager else 'loading="lazy" decoding="async"'
    ss = "data-srcset" if defer else "srcset"
    sr = "data-src" if defer else "src"
    if defer:
        load = 'decoding="async"'
        cls = cls[:-1] + ' is-deferred"' if cls else ' data-defer'
    return (
        f'<picture{cls}>'
        f'<source type="image/avif" {ss}="{p}-800.avif 800w, {p}-1600.avif 1600w" sizes="{sizes}">'
        f'<source type="image/webp" {ss}="{p}-800.webp 800w, {p}-1600.webp 1600w" sizes="{sizes}">'
        f'<img {sr}="{p}-1600.jpg" width="{w}" height="{h}" alt="{html.escape(alt, quote=True)}" {load}>'
        f'</picture>'
    )


for fn in os.listdir(SRC):
    if fn.endswith(".html"):
        s = open(os.path.join(SRC, fn), encoding="utf-8").read()
        out = re.sub(r"\{\{pic:(.+?)\}\}", pic, s)
        out = out.replace("css/style.css\"", f"css/style.css?v={VER}\"").replace("js/main.js\"", f"js/main.js?v={VER}\"")
        open(os.path.join(ROOT, fn), "w", encoding="utf-8", newline="\n").write(out)
        print("built", fn, len(out), "bytes")
