#!/usr/bin/env python3
"""The night grade the Story Mode menu's films share, and Ash's one cold picture (it has no film yet).

    python3 tools/story-menu-cut.py <shots folder>        writes public/menu/story-ash.webp

The folder holds the "road" shot from tools/story-menu-capture.cjs. tools/story-menu-cut-kindling.py and
tools/story-menu-cut-blaze.py cut the two films with grade() and SHADE.
"""
import os, sys
import numpy as np
from PIL import Image

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
W, H, FPS = 1280, 720, 24

yy, xx = np.mgrid[0:H, 0:W].astype("f4")
# Darker to the left, where the words are, and at the edges.
SHADE = (0.34 + 0.66 * np.clip((xx / W - 0.06) / 0.5, 0, 1) ** 1.2) * (1 - 0.55 * np.clip(np.hypot((xx / W - 0.6) / 0.75, (yy / H - 0.48) / 0.72) - 0.35, 0, 1) ** 1.4)
SHADE = SHADE[..., None]


def grade(im, light, night):
    a = np.asarray(im, "f4") / 255 * light
    y = a @ np.array([0.3, 0.59, 0.11], "f4")
    # Daylight goes down to a violet dusk with its colour kept; fire and lamplight stay as they are.
    warm = np.clip((a[..., 0] - a[..., 2]) * 1.8, 0, 1) * np.clip((y - 0.62) * 4, 0, 1)
    k = (night * (1 - warm))[..., None]
    dusk = np.clip(y[..., None] + (a - y[..., None]) * 1.25, 0, None) ** 1.75 * np.array([0.74, 0.5, 0.78], "f4")
    a = np.clip(a, 0, None) ** 1.12 * (1 - k) + dusk * k
    return a * SHADE + np.array([0.02, 0.014, 0.045], "f4") * (1 - np.clip(y, 0, 1))[..., None]


def ash(src):
    """The road, with the fire gone out of it."""
    a = grade(Image.open(os.path.join(src, "road-0060.jpg")).convert("RGB"), 0.9, 0.2)
    a = (a @ np.array([0.3, 0.59, 0.11], "f4"))[..., None] * np.array([0.47, 0.47, 0.56], "f4") + a * 0.12
    Image.fromarray((np.clip(a, 0, 1) * 255).astype("u1")).save(os.path.join(HERE, "public/menu/story-ash.webp"), quality=80, method=6)


if __name__ == "__main__":
    ash(sys.argv[1])
