"""Face panels for story talk (public/faces/panel/, used by src/client/face-panels.ts).

Each speaker's face, cut from the flat beige ground it was drawn on, over a rayed comic ground in their colour, in a slanted
panel with an ink line and a cream edge. No new art: the faces are the ones the small portraits are made from.

  python3 tools/face-panels.py <production folder>     e.g. /mnt/project-files/sogni/lanternfall/production
"""
import math
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / "public/faces/panel"
W, H, SLANT, EDGE, S = 460, 418, 22, 14, 2
# Who: the folder of 768 px faces, the file name, the ground's light and dark, the face's size against the panel, and its top.
WHO = {
    "outrider": ("crew/face-sources", "outrider-{}-768.png", ((196, 92, 30), (120, 44, 22)), 1.12, -0.08, ("neutral", "talking", "grinning", "shouting")),
    "cook": ("crew/face-sources", "cook-{}-768.png", ((124, 70, 110), (62, 32, 60)), 1.02, -0.03, ("neutral", "talking", "scared")),
    "gateone": ("crew/face-sources", "gateone-{}-768.png", ((58, 84, 72), (24, 38, 38)), 1.02, -0.03, ("neutral", "talking", "scared")),
    "lamphand": ("crew/face-sources", "lamphand-{}-768.png", ((170, 124, 44), (92, 58, 26)), 1.02, -0.03, ("neutral", "talking", "scared")),
    "lanternman": ("crew/face-sources", "lanternman-{}-768.png", ((52, 116, 122), (22, 54, 66)), 1.02, -0.03, ("neutral", "talking", "scared")),
    "rook": ("rook/face-sources", "face-{}-768.png", ((40, 66, 116), (18, 26, 58)), 1.02, -0.04, ("neutral", "warm", "proud", "baffled")),
}


def ground(w, h, light, dark):
    im = Image.new("RGB", (w, h), dark)
    d = ImageDraw.Draw(im)
    cx, cy, r = w / 2, h * 0.45, w * 2
    ray = tuple((a + b) // 2 for a, b in zip(light, dark))
    for deg in range(0, 360, 9):
        a, b = math.radians(deg), math.radians(deg + 4)
        d.polygon([(cx, cy), (cx + r * math.cos(a), cy + r * math.sin(a)), (cx + r * math.cos(b), cy + r * math.sin(b))], fill=ray)
    glow = Image.new("L", (w // 4, h // 4), 0)
    ImageDraw.Draw(glow).ellipse([w * 0.02, 0, w * 0.23, h * 0.22], fill=210)
    glow = glow.filter(ImageFilter.GaussianBlur(w // 24)).resize((w, h))
    return Image.composite(Image.new("RGB", (w, h), light), im, glow)


def cut(path, more=()):
    """The face and its mask: the ground flooded in from the edges (and from `more`), and its islands between the locks of hair."""
    im = Image.open(path).convert("RGB")
    n = im.width
    key = (255, 0, 255)
    flood = im.copy()
    for xy in [(3, 3), (n - 4, 3), (3, 200), (n - 4, 200), *more]:
        ImageDraw.floodfill(flood, xy, key, thresh=46)
    mask = ImageChops.difference(flood, Image.new("RGB", im.size, key)).convert("L").point(lambda v: 255 if v > 2 else 0)
    r, g, b = ImageChops.difference(im, Image.new("RGB", im.size, im.getpixel((5, 5)))).split()
    far = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 0 if v < 30 else 255)
    ImageDraw.Draw(far).rectangle([205, 0, 563, n], fill=255)  # the face itself stays whole
    mask = ImageChops.darker(mask, far)
    # Only for these two: on the others it takes tan cloth, a pale ear and grey hair for the ground.
    if path.name.startswith(("outrider-", "face-")):
        im, mask = fringe(im, mask)
    return im, mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))


def fringe(im, mask, reach=9):
    """The pale rim the ground leaves in the nooks between ink lines (Ladi, 25 Dec): from the ground inward, each pixel that is
    only the ground's own colour darkened by ink is made ink, and let through by as much as it was pale."""
    a, m = np.asarray(im, "f4").copy(), np.asarray(mask).copy()
    g = a[5, 5]
    k = (a @ g) / (g @ g)
    pale = (np.abs(a - k[..., None] * g).max(2) < 16) & (k > 0.22)
    open_ = m < 128
    for _ in range(reach):
        near = open_.copy()
        near[1:] |= open_[:-1]
        near[:-1] |= open_[1:]
        near[:, 1:] |= open_[:, :-1]
        near[:, :-1] |= open_[:, 1:]
        new = near & ~open_ & pale
        if not new.any():
            break
        a[new] = (12, 8, 10)
        m[new] = np.clip(255 * (1 - k[new] * 1.15), 0, 255)
        open_ |= new
    return Image.fromarray(a.astype("u1")), Image.fromarray(m)


def panel(path, colours, size, top, more=()):
    return framed(*cut(path, more), colours, size, top)


def framed(face, mask, colours, size, top):
    w, h, e, s = W * S, H * S, EDGE * S, SLANT * S
    art = ground(w, h, *colours)
    n = int(w * size)
    face, mask = face.resize((n, n), Image.LANCZOS), mask.resize((n, n), Image.LANCZOS)
    art.paste(face, ((w - n) // 2, int(h * top)), mask)
    full = Image.new("RGBA", (w + 2 * e, h + 2 * e), (0, 0, 0, 0))
    full.paste(art, (e, e))
    shape = Image.new("L", full.size, 0)
    edge = [(e, e + s), (e + w, e), (e + w, e + h - s), (e, e + h)]
    ImageDraw.Draw(shape).polygon(edge, fill=255)
    out = Image.new("RGBA", full.size, (0, 0, 0, 0))
    out.paste(full, (0, 0), shape)
    d = ImageDraw.Draw(out)
    d.line(edge + edge[:2], fill=(244, 234, 212, 255), width=9 * S, joint="curve")
    i = 7 * S
    ink = [(e + i, e + s + i), (e + w - i, e + i), (e + w - i, e + h - s - i), (e + i, e + h - i)]
    d.line(ink + ink[:2], fill=(14, 10, 12, 255), width=5 * S, joint="curve")
    return out.resize((W + 2 * EDGE, H + 2 * EDGE), Image.LANCZOS)


# Gaps between locks of hair that the ground does not reach from outside: a point in each.
GROUND = {
    "outrider-neutral": [(439, 68), (365, 77), (483, 91)],
    "outrider-talking": [(438, 67), (363, 79), (483, 87)],
    "outrider-grinning": [(439, 68), (363, 75), (484, 86), (370, 82)],
    "outrider-shouting": [(442, 66), (365, 78), (483, 92)],
    "cook-neutral": [(488, 487), (252, 483)],
    "cook-talking": [(244, 490)],
    "cook-scared": [(256, 479)],
    "lamphand-neutral": [(452, 50), (266, 67), (257, 75), (528, 96)],
    "lamphand-talking": [(535, 102), (522, 93)],
    "lamphand-scared": [(258, 74), (259, 72), (535, 107)],
    "rook-neutral": [(430, 440), (450, 412), (447, 406)],
    "rook-warm": [(430, 440)],
    "rook-proud": [(431, 439), (449, 411)],
    "rook-baffled": [(430, 445), (450, 411)],
}

def made(job):
    who, mood = job
    folder, name, colours, size, top, _ = WHO[who]
    panel(SRC / folder / name.format(mood), colours, size, top, GROUND.get(f"{who}-{mood}", ())).save(OUT / f"{who}-{mood}.webp", quality=84, method=6)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with Pool() as pool:
        pool.map(made, [(who, mood) for who, w in WHO.items() for mood in w[5]])
