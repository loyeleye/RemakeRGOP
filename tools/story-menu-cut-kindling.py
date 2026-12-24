#!/usr/bin/env python3
"""Cuts the Story Mode menu's Kindling film: Rook at the Kindling, Lumi's lesson, Hesta's terrace, and father and daughter
at the brazier, with Lumi's and Rook's faces coming up over two of the cuts. A new player sees it before anything else, so it
shows nothing of how the night ends, what Lumi's light does or what Hesta wants; Hesta is only ever seen from afar.

    python3 tools/story-menu-cut-kindling.py <takes folder> [--still out.jpg]

The takes folder holds numbered .jpg frames, 24 a second: pull/, lesson/, terrace/, wisp/, lumi/ and rook/.
Writes public/menu/story-kindling.mp4 and its first frame as a .webp. --still writes a contact sheet instead.
"""
import os, subprocess, sys
from functools import partial
from importlib import util
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
spec = util.spec_from_file_location("blaze", os.path.join(HERE, "story-menu-cut-blaze.py"))
B = util.module_from_spec(spec)
spec.loader.exec_module(B)
W, H, FPS, C = B.W, B.H, B.FPS, B.C

B.TOTAL = TOTAL = 26.0  # seconds; the film loops
START = 1.0  # where the loop begins: Rook at the brazier, no face over him
# frames, light, from, to, first frame used, and how far it is moved right and up to stand clear of the words and the rope
PLACES = [("pull/*", 1.1, -0.6, 6.4, 0, 60, 40), ("lesson/*", 1.12, 5.8, 12.6, 28, 210, 0),
          ("terrace/*", 1.25, 12.0, 19.0, 20, 40, 40), ("wisp/*", 1.12, 18.4, 25.8, 0, 90, 0)]
FACES = [("lumi/*", 10.6, 14.2, 26, 0), ("rook/*", 17.0, 20.2, 0, 70)]  # frames, from, to, first frame used, moved right


def move(im, right, up):
    """Moved right and up. The strip that opens on the left, under the menu's words, is the picture mirrored on and soft."""
    out = Image.new("RGB", (W, H))
    if right:
        out.paste(im.crop((0, 0, right + 40, H)).transpose(Image.FLIP_LEFT_RIGHT).filter(ImageFilter.GaussianBlur(6)), (0, -up))
    seam = Image.fromarray(np.repeat((B.soft(np.arange(W, dtype="f4"), 0, 40) * 255).astype("u1")[None], H, 0)) if right else None
    out.paste(im, (right, -up), seam)
    if up:
        foot = Image.fromarray((np.clip((H - up - C.yy) / 90, 0, 1) * 255).astype("u1"))
        out = Image.composite(out, Image.new("RGB", (W, H)), foot)
    return out


def frame(t, places, faces):
    out = np.zeros((H, W, 3), "f4")
    for f, (_, light, a, b, first, right, up) in zip(places, PLACES):
        u = B.at(t, a, b)
        if u is not None:
            im = B.load(f[min(len(f) - 1, first + int((u - a) * FPS))])
            out += C.grade(move(im, right, up), light, 0.08) * B.ramp(u, a, b, 0.6)
    for f, (name, a, b, first, right) in zip(faces, FACES):
        u = B.at(t, a, b)
        if u is None:
            continue
        e = B.ramp(u, a, b, 0.9)
        m = B.MASK * e
        i = first + int((u - a) * FPS)
        im = B.load(f[min(len(f) - 1, i)]).transform((W, H), Image.AFFINE, (1, 0, -right, 0, 1, 0), Image.BILINEAR)
        light = 0.95
        if name == "lumi/*":
            # The gold light on her face must not turn her skin pale and yellow: held down as it brightens, and less green.
            light = (0.9 - 0.2 * float(B.soft(np.float32(i), 40, 85))) * np.array([1, 0.84, 0.92], "f4")
        out = out * (1 - m * 0.97) * (1 - 0.35 * e) + np.asarray(im, "f4") / 255 * light * m * np.maximum(C.SHADE, 0.55)
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype("u1"))


if __name__ == "__main__":
    src = sys.argv[1]
    takes = [B.frames(src, p[0]) for p in PLACES], [B.frames(src, f[0]) for f in FACES]
    if "--still" in sys.argv:
        c = Image.new("RGB", (1920, 1080))
        for k, t in enumerate([1, 5.4, 8, 11.8, 13.4, 16, 18.6, 21.5, 24.8]):
            c.paste(frame(t, *takes).resize((636, 357)), (k % 3 * 640, k // 3 * 360))
        c.save(sys.argv[sys.argv.index("--still") + 1], quality=88)
        sys.exit()
    out = os.path.join(HERE, "../public/menu/story-kindling")
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", "noise=alls=4:allf=t",
                           "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", out + ".mp4"], stdin=subprocess.PIPE)
    with Pool() as pool:
        for i, im in enumerate(pool.imap(partial(frame, places=takes[0], faces=takes[1]), [(START + i / FPS) % TOTAL for i in range(int(TOTAL * FPS))])):
            if i == 0:
                im.save(out + ".webp", quality=80, method=6)
            ff.stdin.write(im.tobytes())
    ff.stdin.close()
    if ff.wait():
        sys.exit("ffmpeg failed")
    print(f"kindling {TOTAL} s", os.path.getsize(out + ".mp4") // 1024, "KB")
