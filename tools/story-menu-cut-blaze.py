#!/usr/bin/env python3
"""Cuts the Story Mode menu's Blaze film: Rook's body in each place, with his face coming up over the first two cuts.
The last place, where the nightshades close in on him, has none: more than two close-ups looks like a trick (Ladi, 24 Dec).

    python3 tools/story-menu-cut-blaze.py <takes folder> [--still out.jpg]

The takes folder holds numbered .jpg frames: rise/, wreck/ and gate/ (the HD film shots, 24 a second) and
gatehd-0001.jpg... and streethd-0001.jpg... (tools/story-menu-capture.cjs with --rook, the HD model in the game's own maps).
Writes public/menu/story-blaze.mp4 and its first frame as a .webp. --still writes a contact sheet instead, to judge the look.
"""
import glob, os, subprocess, sys
from importlib import util

import numpy as np
from PIL import Image, ImageChops, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
spec = util.spec_from_file_location("cut", os.path.join(HERE, "story-menu-cut.py"))
C = util.module_from_spec(spec)
spec.loader.exec_module(C)
W, H, FPS = C.W, C.H, C.FPS

TOTAL = 19.6  # seconds; the film loops, so times before 0 and after TOTAL wrap round
START = 2.0  # where the loop begins, so the poster is Rook getting up with no face over him
PLACES = [("rise/*", 1.12, -0.6, 5.6), ("gatehd-[0-9]*", 0.95, 5.2, 12.3), ("streethd-[0-9]*", 1.05, 11.9, 19.7)]  # frames, light, from, to
FACES = [("wreck/*", 4.6, 8.4), ("gate/*", 10.8, 14.4)]
SLIDE = 230  # his face sits left of the menu's middle in the takes

r = np.hypot((C.xx - W * 0.66) / (W * 0.42), (C.yy - H * 0.46) / (H * 0.86))
MASK = np.clip(1.15 - r, 0, 0.7) / 0.7
MASK = (MASK * MASK * (3 - 2 * MASK))[..., None]


def frames(src, pattern):
    f = sorted(glob.glob(os.path.join(src, pattern + ".jpg")))
    return f or sys.exit(f"no frames for {pattern}")


def load(path):
    return Image.open(path).convert("RGB").resize((W, H), Image.BILINEAR)


def soft(v, a, b):
    k = np.clip((v - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


# The rise tilts up to a moon and stars, but Rook is under the cloud: the open sky stays the cloud it was at the start.
SKY = np.maximum((1 - soft(C.xx / W, 0.32, 0.47)) * (1 - soft(C.yy / H, 0.36, 0.5)), (1 - soft(C.xx / W, 0.5, 0.62)) * (1 - soft(C.yy / H, 0.08, 0.19)))


def cloud(im, i, first):
    m = Image.fromarray((SKY * soft(i, 60, 92) * 255).astype("u1"))
    fog = first.crop((0, 0, int(W * 0.3), int(H * 0.24))).resize((W, H), Image.BICUBIC)
    im = Image.composite(fog, im, m)
    # Stars: specks brighter than everything around them, high in the picture and clear of his face.
    clean = im.filter(ImageFilter.MinFilter(7)).filter(ImageFilter.MaxFilter(7))
    speck = ImageChops.subtract(im, clean).convert("L").point(lambda v: 255 if v > 14 else 0).filter(ImageFilter.MaxFilter(3))
    return Image.composite(clean, im, ImageChops.multiply(speck, Image.fromarray(((C.yy < H * 0.3) * (C.xx > W * 0.63) * 255).astype("u1"))))


# The street, moved up clear of the menu's rope and lanterns and opened up, so the nightshades' outlines read against it.
UP = 92
OPEN = [round(255 * min(1, (v / 255) ** 0.72 * 1.12)) for v in range(256)] * 3
FOOT = Image.fromarray((np.clip((H - UP - C.yy) / 90, 0, 1) * 255).astype("u1"))


def street(im):
    im = im.transform((W, H), Image.AFFINE, (1, 0, 0, 0, 1, UP), Image.BILINEAR).point(OPEN)
    return Image.composite(im, Image.new("RGB", (W, H)), FOOT)


def at(t, a, b):
    """t as a time between a and b on the loop, or None."""
    return next((u for u in (t, t + TOTAL, t - TOTAL) if a <= u < b), None)


def ramp(t, a, b, fade):
    e = max(0, min((t - a) / fade, (b - t) / fade, 1))
    return e * e * (3 - 2 * e)


def frame(t, places, faces):
    out = np.zeros((H, W, 3), "f4")
    for f, (name, light, a, b) in zip(places, PLACES):
        u = at(t, a, b)
        if u is not None:
            i = min(len(f) - 1, int((u - a) / (b - a) * len(f)))
            im = load(f[i])
            if name == "rise/*":
                im = cloud(im, i, load(f[0]))
            if name.startswith("street"):
                im = street(im)
            out += C.grade(im, light, 0.08) * ramp(u, a, b, 0.4)
    for f, (_, a, b) in zip(faces, FACES):
        u = at(t, a, b)
        if u is None:
            continue
        e = ramp(u, a, b, 0.9)
        m = MASK * e
        im = load(f[min(len(f) - 1, int((u - a) * FPS))]).transform((W, H), Image.AFFINE, (1, 0, -SLIDE, 0, 1, 0), Image.BILINEAR)
        out = out * (1 - m * 0.97) * (1 - 0.35 * e) + np.asarray(im, "f4") / 255 * 1.12 * m * np.maximum(C.SHADE, 0.55)
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype("u1"))


if __name__ == "__main__":
    src = sys.argv[1]
    takes = [frames(src, p[0]) for p in PLACES], [frames(src, f[0]) for f in FACES]
    if "--still" in sys.argv:
        c = Image.new("RGB", (1920, 1080))
        for k in range(9):
            c.paste(frame(k * TOTAL / 9, *takes).resize((636, 357)), (k % 3 * 640, k // 3 * 360))
        c.save(sys.argv[sys.argv.index("--still") + 1], quality=88)
        sys.exit()
    out = os.path.join(HERE, "../public/menu/story-blaze")
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", "noise=alls=4:allf=t",
                           "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", out + ".mp4"], stdin=subprocess.PIPE)
    for i in range(int(TOTAL * FPS)):
        im = frame((START + i / FPS) % TOTAL, *takes)
        if i == 0:
            im.save(out + ".webp", quality=80, method=6)
        ff.stdin.write(im.tobytes())
    ff.stdin.close()
    if ff.wait():
        sys.exit("ffmpeg failed")
    print(f"blaze {TOTAL} s", os.path.getsize(out + ".mp4") // 1024, "KB")
