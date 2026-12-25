"""Talking face panels (public/faces/talk/, played by src/client/talking-face.ts).

One drawing holds still and only the mouth and jaw move. The closed mouth of a face panel (tools/face-panels.py) is parted along
its own lip line: the lower lip and the jaw drop, the upper lip lifts a little, and the gap is filled in ink with teeth. That is
drawn at LEVELS openings and WIDTHS widths, and only the patch round the mouth is kept, so nothing else in the picture can jump.
Each line's mouth track (how open and how wide, FPS times a second) comes from its own voice clip.

  python3 tools/talking-faces.py <production folder>     e.g. /mnt/project-files/sogni/lanternfall/production
"""
import base64
import importlib.util
import json
import subprocess
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("panels", HERE / "face-panels.py")
P = importlib.util.module_from_spec(spec)
spec.loader.exec_module(P)
SRC = Path(sys.argv[1])
PUBLIC = HERE.parent / "public"
OUT = PUBLIC / "faces/talk"
LEVELS, WIDTHS, FPS = 10, (0.84, 1.0, 1.07), 30
# The mouth in the 768 px drawing: the lip line through its corners and middle, how far it opens, the nose's foot, the chin and
# the foot of the shadow under it, and how far the corners lift.
FACES = {
    "outrider-neutral": {"who": "outrider", "line": [(316, 484), (389, 487), (464, 483)], "open": 27, "nose": 447, "chin": 589, "neck": 622, "smile": 3.5},
    "rook-warm": {"who": "rook", "line": [(251, 398), (330, 405), (397, 392)], "open": 17, "nose": 366, "chin": 500, "neck": 532, "smile": 0, "ground": [(430, 440)]},
}
# Each line that talks: its face, its words as the game has them, and its voice clip (or a pack and the clip's name in it).
LINES = [
    ("outrider-neutral", "Outrider|Come in, friend, come on in. It isn't much of a camp, I'll tell you that now, but the fire's real and the cook's better than we deserve. Go and get a bowl from her.", ("music/p2-outrider-voice.pack.json", "outrider-come-in-friend-come-on")),
    ("rook-warm", "Rook|Thank you. I wouldn't have made it till morning.", "voice/p2/night1/rook-thank-you-i-wouldnt-have.mp3"),
]
INK, TOOTH, TONGUE = np.array([20, 11, 13.0]), np.array([238, 231, 219.0]), np.array([134, 58, 56.0])
Z = 2  # the mouth is worked at twice the drawing's size


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def sample(a, x, y):
    x, y = np.clip(x, 0, a.shape[1] - 1.001), np.clip(y, 0, a.shape[0] - 1.001)
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    return (a[y0, x0] * (1 - fx) + a[y0, x0 + 1] * fx) * (1 - fy) + (a[y0 + 1, x0] * (1 - fx) + a[y0 + 1, x0 + 1] * fx) * fy


def lip(a, f):
    """The lip line's height for each column: the darkest row near the line given, smoothed."""
    xs, ys = zip(*f["line"])
    X = np.arange(a.shape[1], dtype=float)
    guess = np.polyval(np.polyfit(np.array(xs) * Z, np.array(ys) * Z, 2), X)
    lum, out = a.mean(2), guess.copy()
    r = np.arange(-6 * Z, 6 * Z + 1)
    for x in range(xs[0] * Z, xs[-1] * Z + 1):
        v = lum[(guess[x] + r).astype(int), x]
        w = np.clip(np.percentile(v, 35) - v, 0, None) * np.exp(-((r / (4.0 * Z)) ** 2))
        if w.sum() > 1:
            out[x] = guess[x] + (w * r).sum() / w.sum()
    k = np.hanning(11 * Z)
    return np.convolve(np.pad(out, len(k) // 2, "edge"), k / k.sum(), "valid")[: len(X)]


def mouth(a, f, line, o, width):
    """The drawing with its mouth open by o (0 to 1) and this wide."""
    x0, x1 = f["line"][0][0] * Z, f["line"][-1][0] * Z
    cx, hw = (x0 + x1) / 2, (x1 - x0) / 2
    nose, chin, neck = f["nose"] * Z, f["chin"] * Z, f["neck"] * Z
    # Only the part of the drawing that can move is worked.
    part = np.s_[nose - 4 : neck + 4, int(cx - 2.4 * hw) : int(cx + 2.4 * hw)]
    y, x = (g[part] for g in np.mgrid[0 : a.shape[0], 0 : a.shape[1]].astype("f4"))
    # Narrower or wider: the columns drawn in to the middle, less and less away from the mouth.
    near = smooth((2.0 - abs(x - cx) / hw) / 1.0) * smooth((y - nose) / (12 * Z)) * smooth((chin - y) / (40 * Z))
    sx = cx + (x - cx) * (1 + (1 / width - 1) * near)
    u = (sx - cx) / hw
    c = np.clip(1 - u * u, 0, 1) ** 0.85
    L = np.interp(sx, np.arange(a.shape[1]), line)
    lift = f["smile"] * Z * smooth(abs(u)) * smooth((1.7 - abs(u)) / 0.6)
    gap = o * f["open"] * Z * c
    top, foot = L - lift - 0.2 * gap, L - lift + 0.8 * gap
    jaw = 0.34 * o * f["open"] * Z * smooth((2.3 - abs(u)) / 1.6)
    # Where each row comes from: above the lips, below them down to the chin, and the shadow under it.
    up = y + (L - top) * np.clip((y - nose) / np.maximum(top - nose, 1), 0, 1)
    t = np.clip((y - foot) / np.maximum(chin + jaw - foot, 1), 0, 1)
    down = y - ((foot - L) * (1 - smooth(t)) + jaw * smooth(t))
    down = np.where(y > chin + jaw, y - jaw * np.clip((neck - y) / np.maximum(neck - chin - jaw, 1), 0, 1), down)
    sy = np.where(y <= (top + foot) / 2, up, down)
    out = sample(a, sx, np.where(y < nose, y, sy))
    # Inside the mouth.
    size = foot - top
    inside = np.clip(np.minimum(y - top, foot - y) + 0.5, 0, 1) * (size > 0.6)
    fill = np.broadcast_to(INK, out.shape).copy()
    tongue = np.clip((y - (foot - 0.36 * size)) / Z, 0, 1) * np.clip((foot - 1.6 * Z - y) / Z, 0, 1) * smooth((0.55 - abs(u)) / 0.15) * smooth((size - 9 * Z) / (4 * Z))
    fill += (TONGUE - fill) * tongue[..., None]
    band = np.minimum(0.42 * size, 6.5 * Z)
    tooth = np.clip((y - top - 1.3 * Z) / Z, 0, 1) * np.clip((top + band - y) / Z + 0.5, 0, 1) * smooth((0.72 - abs(u)) / 0.12) * smooth((size - 3.5 * Z) / (3 * Z))
    fill += (TOOTH - fill) * tooth[..., None]
    whole = a.copy()
    whole[part] = out + (fill - out) * inside[..., None]
    return whole


def pcm(src):
    data = base64.b64decode(json.loads((PUBLIC / src[0]).read_text())[src[1]]) if isinstance(src, tuple) else (PUBLIC / src).read_bytes()
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", "-", "-f", "s16le", "-ac", "1", "-ar", "16000", "-"], input=data, capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<i2").astype(float) / 32768


def track(src):
    """Two digits a frame: how open (0 to 9) and how wide (0 to 8, 4 as drawn)."""
    a = pcm(src)
    step, n = 16000 / FPS, int(len(a) / 16000 * FPS) + 1
    win = np.hanning(800)
    loud, wide = np.zeros(n), np.ones(n)
    fq = np.fft.rfftfreq(800, 1 / 16000)
    for i in range(n):
        s = int(i * step)
        b = np.pad(a, 400)[s : s + 800]
        e = abs(np.fft.rfft(b * win)) ** 2
        voice = e[(fq > 120) & (fq < 3400)].sum()
        loud[i] = np.sqrt(voice)
        lo, hi = e[(fq > 250) & (fq < 900)].sum(), e[(fq > 1500) & (fq < 3200)].sum()
        wide[i] = np.clip(1.15 + 0.42 * np.log10((hi + 1e-9) / (lo + 1e-9) * 8 + 1e-9), 0, 2)
    ref = np.percentile(loud[loud > loud.max() * 0.05], 88)
    o = np.clip((loud / ref - 0.07) / 0.93, 0, 1.1) ** 0.8
    # Never closes or opens in one frame, and never flickers: a syllable is about five frames.
    o[:1] = o[-3:] = 0
    k = np.array([0.22, 0.56, 0.22])
    o = np.convolve(np.pad(o, 1, "edge"), k, "valid")
    for i in range(1, n):
        o[i] = max(o[i], o[i - 1] - 0.24)
    # A mouth starts to open a little before its sound.
    for i in range(n - 2, -1, -1):
        o[i] = max(o[i], o[i + 1] - 0.3)
    k = np.hanning(9)[1:-1]
    wide = np.convolve(np.pad(np.where(o > 0.12, wide, 1), 3, "edge"), k / k.sum(), "valid")
    # A click or breath well apart from the words is not speech.
    edges = np.flatnonzero(np.diff(np.concatenate([[0], o > 0.05, [0]])))
    for s, e in zip(edges[::2], edges[1::2]):
        if e - s < 7 and not (o[max(0, s - 10) : s] > 0.05).any() and not (o[e : e + 10] > 0.05).any():
            o[s:e] = 0
    return "".join(f"{round(float(min(v, 1)) * 9)}{round(float(q) * 4)}" for v, q in zip(o, wide))


def face(name):
    f = FACES[name]
    folder, file, colours, size, top, _ = P.WHO[f["who"]]
    path = SRC / folder / file.format(name.split("-")[1])
    flat = Image.open(path).convert("RGB")
    a = np.asarray(flat.resize((flat.width * Z, flat.height * Z), Image.LANCZOS), "f4")
    line = lip(a, f)
    mask = P.cut(path, f.get("ground", ()))[1]

    def drawn(o, width):
        im = Image.fromarray(np.clip(mouth(a, f, line, o, width), 0, 255).astype("u1")).resize(flat.size, Image.LANCZOS)
        return P.framed(im, mask, colours, size, top)

    base = drawn(0, 1)
    shots = [[drawn(i / (LEVELS - 1), w) for w in WIDTHS] for i in range(LEVELS)]
    # The patch: every pixel that any mouth changes.
    diff = np.max([abs(np.asarray(s, int) - np.asarray(base, int)).max(2) for r in shots for s in r], 0) > 3
    ys, xs = np.where(diff)
    box = (int(xs.min()) - 2, int(ys.min()) - 2, int(xs.max()) + 3, int(ys.max()) + 3)
    bw, bh = box[2] - box[0], box[3] - box[1]
    sheet = Image.new("RGBA", (bw * len(WIDTHS), bh * LEVELS))
    for i, r in enumerate(shots):
        for j, s in enumerate(r):
            sheet.paste(s.crop(box), (j * bw, i * bh))
    base.save(OUT / f"{name}.webp", quality=90, method=4)
    sheet.save(OUT / f"{name}-mouth.webp", quality=88, method=4)
    print(name, base.size, box, sheet.size, [(OUT / f"{name}{s}.webp").stat().st_size // 1024 for s in ("", "-mouth")], "KB")
    return {"w": base.width, "h": base.height, "x": box[0], "y": box[1], "bw": bw, "bh": bh}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with Pool(len(FACES)) as pool:
        meta = dict(zip(FACES, pool.map(face, FACES)))
    tracks = {key: {"face": name, "track": track(src)} for name, key, src in LINES}
    (OUT / "talk.json").write_text(json.dumps({"fps": FPS, "levels": LEVELS, "widths": len(WIDTHS), "faces": meta, "lines": tracks}, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
