#!/usr/bin/env python3
"""Puts a flame in the lanterns tools/story-menu-lamps.cjs pictured, and saves them for the menu. Run by that tool."""
import sys
import numpy as np
from PIL import Image, ImageChops, ImageFilter

SRC, OUT = sys.argv[1:3]
W, H = 480, 640


def flame(cx, cy, fw, fh):
    y, x = np.mgrid[0:H, 0:W].astype("f4")
    u, v = (x - cx) / fw, (cy - y) / fh  # v: 0 at the flame's foot, 1 at its tip
    wide = np.clip(np.sqrt(np.clip(v + 0.12, 0, None)) * (1 - v) * 1.55, 0, None)
    d = np.where((v > -0.12) & (v < 1), np.clip(1 - np.abs(u + 0.1 * np.sin(v * 5)) / np.maximum(wide, 1e-3), 0, 1), 0)
    core = np.clip(d * 2.2, 0, 1)
    glow = np.exp(-(((x - cx) / (fw * 2.6)) ** 2 + ((y - cy + fh * 0.35) / (fh * 1.15)) ** 2))
    a = np.stack([core * 255 + glow * 200, core**1.5 * 215 + glow * 105, core**3 * 150 + glow * 28], -1)
    return Image.fromarray(np.clip(a, 0, 255).astype("u1")).filter(ImageFilter.GaussianBlur(2.2))


def burn(im, fire):
    out, alpha = ImageChops.screen(im.convert("RGB"), fire), im.getchannel("A")
    light = fire.convert("L").point(lambda v: min(255, int(v * 1.05)))
    out.putalpha(ImageChops.lighter(alpha, ImageChops.multiply(light, alpha.filter(ImageFilter.GaussianBlur(9)))))
    return out


for part, model, fire in (("kindling", "lantern-lumi", (238, 425, 22, 120)), ("blaze", "ship-lamp", (238, 430, 44, 190)), ("ash", "lantern-shut", None)):
    for look, end in (("cold", ""), ("lit", "-lit")):
        im = Image.open(f"{SRC}/{model}-{look}.png").convert("RGBA")
        if fire and look == "lit":
            im = burn(im, flame(*fire))
        im.crop((60, 20, 420, 620)).resize((288, 480), Image.LANCZOS).save(f"{OUT}/lamp-{part}{end}.webp", quality=86, method=6)
