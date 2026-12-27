"""Draws the Lanternfall title logo as SVG, from Marcellus outlines (SIL OFL) and Lumi's lantern.

  python3 tools/title-logo.py Marcellus-Regular.ttf outdir      (pip install fonttools)

The lantern keeps the proportions of the approved reference (character dictionary, lumi-lantern-reference.jpg):
hook 16% of its height, cap and knob 9%, a round body 60%, foot 15%; an open hook ending in a black iron nail;
in the middle row an empty pane left of centre and a deep blue one right of it.

Every letter is its own path with --d, its distance from the flame (0 to 1), so the game can light them outwards.
"""
import math
import sys
from pathlib import Path

from fontTools.misc.transform import Transform
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

INK = "#170e22"
font = TTFont(sys.argv[1])
out = Path(sys.argv[2])
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
box = BoundsPen(glyphs)
glyphs[cmap[ord("L")]].draw(box)
CAP = box.bounds[3]
f = lambda v: f"{v:.1f}".rstrip("0").rstrip(".")


def bounds(ch):
    p = BoundsPen(glyphs)
    glyphs[cmap[ord(ch)]].draw(p)
    return p.bounds


def letter(ch, x, base, cap, turn=0.0):
    """The letter's ink starting at x, standing on base, cap high, turned about its middle (degrees). Path and right edge."""
    k, b = cap / CAP, bounds(ch)
    w = (b[2] - b[0]) * k
    cx, cy = x + w / 2, base - cap / 2
    t = Transform().translate(cx, cy).rotate(math.radians(turn)).translate(-cx, -cy).translate(x - b[0] * k, base).scale(k, -k)
    pen = SVGPathPen(glyphs, ntos=f)
    glyphs[cmap[ord(ch)]].draw(TransformPen(pen, t))
    return pen.getCommands(), x + w


# Space between inks, as a share of the cap height: tighter where the shapes leave a hole.
GAP = {"LA": 0.02, "AN": 0.17, "NT": 0.17, "TE": 0.17, "ER": 0.24, "RN": 0.17, "NF": 0.27, "FA": 0.0, "AL": 0.18, "LL": 0.2}


def word(text, x, base, cap, track=0.0, drop=lambda i: (0, 0)):
    res = []
    for i, ch in enumerate(text):
        dy, turn = drop(i)
        d, x1 = letter(ch, x, base + dy, cap, turn)
        res.append({"ch": ch, "d": d, "x0": x, "x1": x1, "cx": (x + x1) / 2, "cy": base + dy - cap / 2})
        x = x1 + (GAP.get(text[i : i + 2], 0.2) + track) * cap
    return res


def lantern(cx, top, h, tilt=0.0):
    """Lumi's lantern, lit. cx is the middle of its body, top the top of its hook."""
    s = h / 1000
    # In a box 1000 high whose middle is x = 0.
    bar = lambda d, w=17: f'<path d="{d}" stroke="{INK}" stroke-width="{w + 15}"/>', lambda d, w=17: f'<path d="{d}" stroke="url(#lf-brass)" stroke-width="{w}"/>'
    ink, brass = bar
    ring = "M0 250A300 300 0 0 1 0 850A300 300 0 0 1 0 250Z"
    ribs = ["M-85 262C-205 420 -205 680 -85 838", "M85 262C205 420 205 680 85 838", "M0 252V850"]
    hoops = ["M-288 457H288", "M-291 642H291"]
    hook = "M34 196C120 200 146 130 138 88C126 18 58 -8 6 24"
    foot = "M-146 836H146L140 874C132 884 128 890 130 906L184 988L188 1000H-188L-184 988L-130 906C-128 890 -132 884 -140 874Z"
    cap = "M-140 284C-100 254 -52 244 -36 242L-32 222H32L36 242C52 244 100 254 140 284Z"
    flame = "M4 478C64 566 104 628 84 686C70 726 34 742 0 742C-34 742 -70 726 -84 686C-104 622 -48 588 4 478Z"
    heart = "M4 584C40 634 54 666 44 694C36 718 18 728 0 728C-18 728 -36 718 -44 694C-52 660 -22 640 4 584Z"
    p = []
    p.append(f'<path d="{ring}" fill="url(#lf-glass)"/>')
    p.append('<path d="M9 466H176C186 520 186 580 178 634H9Z" fill="#2050d8"/><path d="M9 466H60V500C60 520 36 530 9 530Z" fill="#a9c4ff" opacity=".8"/>')
    p.append('<path d="M-9 466H-176C-186 520 -186 580 -178 634H-9Z" fill="#fff0b4"/>')
    p.append(f'<g class="lf-flame"><rect x="-26" y="730" width="52" height="108" fill="#fff3d6" stroke="{INK}" stroke-width="8"/><path d="{flame}" fill="#ff9a2e" stroke="#b8480c" stroke-width="8"/><path d="{heart}" fill="#fff6cf"/></g>')
    p.append('<g fill="none" stroke-linecap="round">' + "".join(ink(d, 20 if d in (ring, *hoops) else 17) for d in (ring, *ribs, *hoops)) + "".join(brass(d, 20 if d in (ring, *hoops) else 17) for d in (ring, *ribs, *hoops)) + "</g>")
    p.append(f'<g fill="none" stroke-linecap="butt">{ink(hook, 24)}{brass(hook, 24)}</g>')
    p.append(f'<path d="M14 2C-44 24 -92 74 -112 132C-60 92 -18 66 28 52Z" fill="#0c0a10" stroke="{INK}" stroke-width="10" stroke-linejoin="round"/><path d="M-4 24C-44 46 -70 74 -88 102" fill="none" stroke="#6a6478" stroke-width="7" stroke-linecap="round"/>')
    p.append(f'<g stroke="{INK}" stroke-width="13" stroke-linejoin="round" fill="url(#lf-brass2)"><path d="{cap}"/><circle cx="0" cy="196" r="42"/><path d="{foot}"/></g>')
    p.append('<g fill="none" stroke="#fff0b8" stroke-linecap="round" opacity=".9"><path d="M-18 180Q-10 170 2 170" stroke-width="10"/><path d="M-60 908C-66 940 -86 966 -100 980" stroke-width="16"/><path d="M-96 268Q-60 254 -30 252" stroke-width="8"/><path d="M-262 460A282 282 0 0 1 -168 322" stroke-width="7"/></g>')
    p.append(f'<path d="M-140 874H140" stroke="{INK}" stroke-width="8"/>')
    turn = f" rotate({f(tilt)} 0 88)" if tilt else ""
    return f'<g transform="translate({f(cx)} {f(top + 8 * s)}) scale({s:.4f}){turn}"><g class="lf-lantern">' + "".join(p) + "</g></g>", (cx - 552 * s * math.sin(math.radians(tilt)), top + (88 + 552 * math.cos(math.radians(tilt))) * s)


def defs(fx, fy, reach):
    return f"""<defs>
<radialGradient id="lf-face" gradientUnits="userSpaceOnUse" cx="{f(fx)}" cy="{f(fy)}" r="{f(reach)}"><stop offset="0" stop-color="#fffbe6"/><stop offset=".22" stop-color="#ffeab0"/><stop offset=".5" stop-color="#ffc963"/><stop offset=".78" stop-color="#ee9a4e"/><stop offset="1" stop-color="#cf97c4"/></radialGradient>
<radialGradient id="lf-halo"><stop offset="0" stop-color="#ffd27a" stop-opacity=".85"/><stop offset=".25" stop-color="#ff9d3c" stop-opacity=".42"/><stop offset=".6" stop-color="#ff7a2a" stop-opacity=".12"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient>
<radialGradient id="lf-glass" gradientUnits="userSpaceOnUse" cx="0" cy="650" r="330"><stop offset="0" stop-color="#fff2b8"/><stop offset=".4" stop-color="#ffc659"/><stop offset="1" stop-color="#e9802a"/></radialGradient>
<linearGradient id="lf-brass" gradientUnits="userSpaceOnUse" x1="-300" y1="0" x2="300" y2="1000"><stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#d99a35"/><stop offset="1" stop-color="#9a5a1c"/></linearGradient>
<linearGradient id="lf-brass2" gradientUnits="userSpaceOnUse" x1="-190" y1="0" x2="190" y2="0"><stop offset="0" stop-color="#a8651f"/><stop offset=".35" stop-color="#ffd670"/><stop offset=".6" stop-color="#d9962f"/><stop offset="1" stop-color="#7d4616"/></linearGradient>
</defs>"""


def letters(ls, flame, side):
    """Ink behind, a dark side below for depth, then the lit faces."""
    far = max(math.hypot(l["cx"] - flame[0], l["cy"] - flame[1]) for l in ls)
    r = []
    for l in ls:
        d = math.hypot(l["cx"] - flame[0], l["cy"] - flame[1]) / far
        w = side * 1.5
        r.append(f'<g class="lf-letter" style="--d:{d:.2f}"><path d="{l["d"]}" transform="translate(0 {f(side)})" fill="{INK}" stroke="{INK}" stroke-width="{f(w)}" stroke-linejoin="round"/><path d="{l["d"]}" transform="translate(0 {f(side * .55)})" fill="#8a3f1e" stroke="{INK}" stroke-width="{f(w)}" stroke-linejoin="round" paint-order="stroke"/><path class="lf-face" d="{l["d"]}" fill="url(#lf-face)"/>{l.get("extra", "")}</g>')
    return "".join(r)


def svg(name, body, x0, y0, x1, y1):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{f(x0)} {f(y0)} {f(x1 - x0)} {f(y1 - y0)}" role="img" aria-label="Lanternfall">{body}</svg>\n'
    (out / f"{name}.svg").write_text(s)
    print(name, f"{(x1 - x0) / (y1 - y0):.2f}:1", len(s) // 1024, "KB")


def halo(c, r):
    return f'<circle class="lf-halo" cx="{f(c[0])}" cy="{f(c[1])}" r="{f(r)}" fill="url(#lf-halo)"/>'


def spark(c):
    """The spark that falls in and lights the lantern: only the game's title card shows it."""
    return f'<g class="lf-spark" opacity="0"><path d="M{f(c[0] - 7)} {f(c[1])}L{f(c[0])} {f(c[1] - 190)}L{f(c[0] + 7)} {f(c[1])}Z" fill="#ffb24a" opacity=".6"/><circle cx="{f(c[0])}" cy="{f(c[1])}" r="13" fill="#fff6cf"/></g>'


def chain(x, y0, y1, r):
    """Links from an eye down to the lantern's hook, face on and side on in turn."""
    n = max(1, round((y1 - y0) / (r * 1.9)))
    step = (y1 - y0) / n
    link = lambda y, i, c, w: f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(r * .62 if i % 2 else r * .12)}" ry="{f(step * .66)}" fill="none" stroke="{c}" stroke-width="{f(w)}"/>'
    return "".join(link(y0 + step * (i + .5), i, c, w) for c, w in ((INK, r * 1.25), ("#d99a35", r * .5)) for i in range(n))


def centre(name):
    """LANTERN over FALL: the T is the middle letter, and the lantern drops from it on a chain, through FALL and past it.
    It hangs lower than the letters so that it is never read as an O among them."""
    top = word("LANTERN", 0, 200, 200, 0.06)
    t = top[3]["cx"]
    left, right = t - top[0]["x0"], top[-1]["x1"] - t
    cap, base, room = 345, 602, 150
    k = cap / CAP
    ink = lambda ch: (bounds(ch)[2] - bounds(ch)[0]) * k
    # FALL is about as wide as LANTERN: what its letters leave over goes between them (a little less between the Ls, which are open).
    fa = word("F", t - left, base, cap) + word("A", t - room - ink("A"), base, cap)
    ll = word("L", t + room, base, cap) + word("L", t + right - ink("L") - 34, base, cap)
    lan, flame = lantern(t, 362, 490)
    ls = top + fa + ll
    m = 60
    svg(name, defs(*flame, max(left, right) * 1.2) + halo(flame, 330) + letters(ls, flame, 13) + '<g class="lf-hang">' + chain(t + 22, 206, 374, 17) + lan + "</g>" + spark(flame), t - left - m, -40, t + right + m, 1010)


out.mkdir(parents=True, exist_ok=True)
centre("title")
