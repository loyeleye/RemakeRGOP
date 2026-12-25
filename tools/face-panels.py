"""Face panels for story talk (public/faces/panel/, used by src/client/face-panels.ts).

Each speaker's face, cut from the flat beige ground it was drawn on, over a rayed comic ground in their colour, in a slanted
panel with an ink line and a cream edge. No new art: the faces are the ones the small portraits are made from.

  python3 tools/face-panels.py <production folder>     e.g. /mnt/project-files/sogni/lanternfall/production
"""
import math
import sys
from pathlib import Path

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
    return im, mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))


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


# A gap between the locks of hair that the ground does not reach from outside.
GROUND = {"rook-warm": [(430, 440)]}

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for who, (folder, name, colours, size, top, moods) in WHO.items():
        for mood in moods:
            panel(SRC / folder / name.format(mood), colours, size, top, GROUND.get(f"{who}-{mood}", ())).save(OUT / f"{who}-{mood}.webp", quality=84, method=6)
