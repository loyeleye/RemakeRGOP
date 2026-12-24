#!/usr/bin/env python3
"""The Blaze film's city street (tools/story-menu-cut-blaze.py cuts it in): the lamp dies, and they were there all along.

    python3 tools/story-menu-street.py <folder> <out folder> [--still out.jpg]

The folder holds one street from one locked camera: walk/*.jpg (Rook walking away, the near lamp lit throughout), lit.png and
dark.png (the empty street with that lamp burning and dead), crowd.png (dark.png with the nightshades standing in it) and
near.png (one nightshade from behind on nothing, for the last beat). Beats, by Ladi's notes and the story thread's (24 Dec):
the lamp fails and is completely dark before anything is there; then the eye gets used to the dark, slowly, and finds them
standing where he stood; they are never seen to move; last, one is right in front of us. He never knows.
"""
import glob, os, sys
from functools import partial
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageFilter

W, H, FPS = 1280, 720, 24
FAIL, OUT, SEEN, NEAR = 2.9, 4.3, 5.4, 7.9  # the lamp starts to fail, is dead; the eye has begun to adjust; one stands before us
LENGTH = 10.0


def soft(v, a, b):
    k = np.clip((v - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def pic(path, blur=0):
    im = Image.open(path).convert("RGB").resize((W, H), Image.LANCZOS)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)) if blur else im, "f4") / 255


def lamp(t):
    """How strongly the near lamp burns."""
    if t < FAIL:
        return 1 - 0.05 * (np.sin(t * 21) * np.sin(t * 6.7) + 0.5)
    if t >= OUT:
        return 0.0
    # It sinks, catches, sinks lower, catches weakly, and goes down to nothing.
    return float(np.interp((t - FAIL) / (OUT - FAIL), [0, 0.1, 0.16, 0.34, 0.42, 0.5, 0.62, 0.7, 0.78, 1], [0.9, 0.35, 0.95, 0.85, 0.12, 0.6, 0.5, 0.1, 0.24, 0]))


def plates(src):
    p = lambda n, b=0: pic(os.path.join(src, n), b)
    lit, dark = p("lit.png", 9), p("dark.png", 9)
    crowd = os.path.join(src, "crowd.png")
    # Where the nightshades are: how much darker they make the dark street. Cleaned of the paint's own small differences.
    there = np.zeros((H, W, 1), "f4")
    if os.path.exists(crowd):
        a, b = p("dark.png", 2).mean(-1), p("crowd.png", 2).mean(-1)
        there = soft((a - b) / (a + 0.012), 0.22, 0.6)[..., None]
    # The light he is walking to is not on this lamp's oil: it never dims (Ladi, 24 Dec).
    far = Image.new("L", (W, H), 0)
    far.paste(255, (1042, 190, 1112, 415))
    far = np.asarray(far.filter(ImageFilter.GaussianBlur(9)), "f4")[..., None] / 255
    # A loose crate the map leaves on the roof line catches the eye: put it in shadow.
    box = Image.new("L", (W, H), 0)
    box.paste(255, (822, 148, 872, 194))
    box = 1 - 0.85 * np.asarray(box.filter(ImageFilter.GaussianBlur(4)), "f4")[..., None] / 255
    near = Image.open(os.path.join(src, "near.png")).convert("RGBA").split()[3]
    return {"lit": p("lit.png"), "turn": np.clip((dark + 0.004) / (lit + 0.012), 0, 1.1), "there": there, "near": near, "far": far, "box": box}


def frame(i, walk, pl):
    t = i / FPS
    im = pic(walk[min(len(walk) - 1, round(i * (len(walk) - 1) / (LENGTH * FPS - 1)))]) * pl["box"]
    on = lamp(t)
    # What is left when the lamp is gone, and the eye getting used to it.
    eye = 0.42 + 1.75 * float(soft(np.float32(t), OUT + 0.5, SEEN + 2.4))
    dark = im * pl["turn"] * eye
    dark = dark * (1 - pl["far"]) + im * np.maximum(pl["turn"] * 1.67, 0.9) * pl["far"]
    # His own small lantern is not the street's: it keeps its light, and lends a little to what is round it.
    flame = np.clip((im - pl["lit"]).max(-1) * 2.2 - 0.55, 0, 1) * (im[..., 0] > 0.62) * (im[..., 0] > im[..., 2] * 1.25)
    f = Image.fromarray((flame * 255).astype("u1"))
    halo = sum(np.asarray(f.filter(ImageFilter.GaussianBlur(b)), "f4") / 255 * k for b, k in ((3, 1), (16, 5), (45, 11)))[..., None]
    dark = np.maximum(dark, im * np.clip(halo, 0, 1) * np.array([1, 0.9, 0.75], "f4"))
    there = pl["there"] * float(soft(np.float32(t), OUT + 0.2, OUT + 0.6))
    dark = dark * (1 - 0.93 * there)
    out = im * on + dark * (1 - on)
    if t >= NEAR:
        # Not there, then there. Out of focus: it is that close.
        h = round(H * 1.55)
        n = pl["near"].resize((round(h * 0.7), h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(7))
        m = Image.new("L", (W, H), 0)
        m.paste(n, (round(W * 0.475 - n.width / 2), round(H * 0.13)))
        out = out * (1 - 0.985 * np.asarray(m, "f4")[..., None] / 255)
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype("u1"))


if __name__ == "__main__":
    src, to = sys.argv[1:3]
    walk, pl = sorted(glob.glob(os.path.join(src, "walk/*.jpg"))), plates(src)
    if "--still" in sys.argv:
        c = Image.new("RGB", (1920, 1080))
        for k, t in enumerate([1, 3.6, 4.4, 5.2, 6, 6.8, 7.7, 8, 9.6]):
            c.paste(frame(round(t * FPS), walk, pl).resize((636, 357)), (k % 3 * 640, k // 3 * 360))
        c.save(sys.argv[sys.argv.index("--still") + 1], quality=90)
        sys.exit()
    os.makedirs(to, exist_ok=True)
    with Pool() as pool:
        for i, im in enumerate(pool.imap(partial(frame, walk=walk, pl=pl), range(int(LENGTH * FPS)))):
            im.save(os.path.join(to, f"{i:04d}.jpg"), quality=95)
