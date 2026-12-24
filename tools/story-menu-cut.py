#!/usr/bin/env python3
"""Cuts the Story Mode menu's two films from the shots tools/story-menu-capture.cjs took.

    python3 tools/story-menu-cut.py <shots folder> [kindling|blaze ...] [--still out.jpg]

Every shot gets the same night grade (indigo shadows, ember light), runs into the next, and a character's face comes up out
of the dark across each cut and goes again. The last shot runs into the first, so the film loops without a seam. Writes
public/menu/story-<part>.mp4 and its first frame as a .webp, and for Ash, which has no film yet, one cold picture. --still writes a contact sheet instead, to judge the look.
"""
import glob, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
W, H, FPS, OVER = 1280, 720, 24, 22  # OVER: frames two shots share at a cut
FACE = 66  # frames a face takes to come and go
EYE = 0.41  # how far down the picture a face's middle is: clear of the lanterns
# shot, how much of its light is kept, how far it is pushed to night,
# and the face over the cut after it: picture, the head's middle and height (x, y, height in its own pixels), how light its
# lightest part may be (so nobody's skin comes out lighter than it is), and how wide (and tall) the light on it falls.
FILMS = {
    "kindling": [("dock", 0.8, 0.8, ("gt-2-lumi-dark", 560, 372, 600, 0.62, 0.31, 0.36)), ("village", 0.95, 0.8, ("gt-6-hesta", 905, 480, 1000, 0.8, 0.46)),
                 ("brazier", 0.85, 0.5, ("gt-5-rook-proud", 960, 470, 1000, 0.5, 0.46)), ("shipwide", 1.0, 0.15, None)],
    "blaze": [("wreck", 1.35, 0.1, ("dw-sign-face", 705, 262, 540, 0.52, 0.66)), ("gate", 1.1, 0.1, ("p2-arrival-a-v1", 985, 230, 520, 0.68, 0.46)),
              ("road", 0.9, 0.7, ("dw-sign-boy", 660, 235, 520, 0.66, 0.46)), ("street", 1.3, 0.05, None)],
}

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


def load_face(name, cx, cy, size, top, wide, tall=0.5):
    im = Image.open(os.path.join(HERE, "public/story", name + ".webp")).convert("RGB")
    s = H * 0.9 / size
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    # Room for the slow push in, the head's middle at the canvas's.
    out = Image.new("RGB", (W, H), (0, 0, 0))
    out.paste(im, (round(W * 0.5 - cx * s), round(H * EYE - cy * s)))
    a = np.asarray(out, "f4") / 255
    y = a @ np.array([0.3, 0.59, 0.11], "f4")
    y = np.clip((y - 0.04) / max(0.3, np.percentile(y[H // 5: -H // 5, W // 3: -W // 3], 97) - 0.04), 0, 1) ** 1.2 * top
    ramp = np.array([[0.015, 0.01, 0.04], [0.2, 0.075, 0.08], [0.72, 0.33, 0.14], [1.0, 0.8, 0.52]], "f4")
    duo = np.stack([np.interp(y, [0, 0.3, 0.68, 1], ramp[:, c]) for c in range(3)], -1)
    # Lit from one side, gone to nothing well inside the picture's own edges.
    r = np.hypot((xx - W * 0.5) / (H * wide), (yy - H * EYE) / (H * tall))
    m = np.clip(1.12 - r, 0, 0.55) / 0.55
    m = m * m * (3 - 2 * m)
    side = np.clip(0.42 + (xx - W * 0.36) / (H * 0.62), 0.3, 1)
    rgb = (duo * 0.7 + a * 0.3 * top) * side[..., None]
    return Image.fromarray((np.clip(rgb * 1.08, 0, 1) * 255).astype("u1")), Image.fromarray((m * 255).astype("u1"))


def put_face(base, face, t):
    """t: 0 to 1 through its time on screen."""
    e = min(1, t / 0.36, (1 - t) / 0.42)
    e = e * e * (3 - 2 * e)
    z = 1.1 - 0.07 * t
    dx = W * 0.17
    box = (W / 2 - (W / 2 + dx) / z, H / 2 - H / 2 / z, W / 2 + (W / 2 - dx) / z, H / 2 + H / 2 / z)
    rgb, m = (np.asarray(i.transform((W, H), Image.EXTENT, box, Image.BILINEAR), "f4") / 255 for i in face)
    m = (m * e)[..., None]
    return base * (1 - m * 0.86) + rgb * m * 0.95


def film(part, src, still):
    shots = FILMS[part]
    files = [sorted(glob.glob(os.path.join(src, f"{s[0]}-[0-9][0-9][0-9][0-9].jpg"))) for s in shots]
    faces = [s[3] and load_face(*s[3]) for s in shots]
    n = [len(f) for f in files]
    starts = [sum(n[:i]) - OVER * i for i in range(len(n))]
    total = sum(n) - OVER * len(n)
    read = lambda i, f: grade(Image.open(files[i][f]).convert("RGB"), shots[i][1], shots[i][2])

    def frame(t):
        i = max(k for k in range(len(n)) if starts[k] <= t)
        a = read(i, t - starts[i])
        prev = (i - 1) % len(n)
        if t - starts[i] < OVER:  # still coming out of the shot before (for the first shot: the last)
            k = (t - starts[i] + 1) / (OVER + 1)
            a = read(prev, n[prev] - OVER + t - starts[i]) * (1 - k) + a * k
        for j, face in enumerate(faces):
            mid = starts[j] + n[j] - OVER / 2
            u = (t - (mid - FACE / 2)) / FACE
            if face and 0 < u < 1:
                a = put_face(a, face, u)
        return Image.fromarray((np.clip(a, 0, 1) * 255).astype("u1"))

    if still:
        return [frame(t) for i in range(len(n)) for t in (starts[i] + n[i] // 2 - 8, min(total - 1, starts[i] + n[i] - OVER // 2 - 4))]
    out = os.path.join(HERE, "public/menu", f"story-{part}")
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", "noise=alls=5:allf=t",
                           "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", out + ".mp4"], stdin=subprocess.PIPE)
    # Starts clear of a cut, so the poster is a whole shot; the loop is the same wherever it starts.
    first = OVER + 6
    for t in range(total):
        im = frame((t + first) % total)
        if t == 0:
            im.save(out + ".webp", quality=80, method=6)
        ff.stdin.write(im.tobytes())
    ff.stdin.close()
    if ff.wait():
        sys.exit("ffmpeg failed")
    if part == "blaze":  # Ash: the road, with the fire gone out of it
        a = grade(Image.open(files[2][60]).convert("RGB"), 0.9, 0.2)
        a = (a @ np.array([0.3, 0.59, 0.11], "f4"))[..., None] * np.array([0.47, 0.47, 0.56], "f4") + a * 0.12
        Image.fromarray((np.clip(a, 0, 1) * 255).astype("u1")).save(os.path.join(HERE, "public/menu/story-ash.webp"), quality=80, method=6)
    print(part, f"{total / FPS:.1f} s", os.path.getsize(out + ".mp4") // 1024, "KB")


if __name__ == "__main__":
    args = sys.argv[1:]
    sheet = args.pop(args.index("--still") + 1) if "--still" in args else None
    args = [a for a in args if a != "--still"]
    for part in args[1:] or FILMS:
        ims = film(part, args[0], sheet)
        if sheet:
            c = Image.new("RGB", (640 * 2, 360 * (len(ims) // 2)))
            for k, i in enumerate(ims):
                c.paste(i.resize((636, 357)), (k % 2 * 640, k // 2 * 360))
            c.save(sheet.replace(".jpg", f"-{part}.jpg"), quality=88)
