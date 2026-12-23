"""Draws the new Glacier (`glacier-floe`) for two, three and four guilds, checks it, and writes src/engine/glacierPlan.ts.

    python3 tools/glacier-plan.py

Places are counted from the fire: x runs east, y south. Each guild's side is drawn once, as the west one, and copied.
"""
import json
import math
from collections import deque

SIDES = ((1, 0), (-1, 0), (0, 1), (0, -1))
AROUND = [(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j]
POOL = 3.7  # the round sheet of ice under the fire
CHUTE = (-4, -3, -2)  # the rows an ice slide and its stream take, set to one side of the straight way in


def half_turn(p):
    return [p, (-p[0], -p[1])]


def fold(p):
    """The four sides of the bigger floe. Mirrored, not turned, so the streams meet in pairs and never make a pinwheel."""
    x, y = p
    return [(x, y), (y, x), (-x, -y), (-y, -x)]


def block(xs, ys):
    return [(x, y) for x in xs for y in ys]


def spots(text):
    return [tuple(map(int, p.split(","))) for p in text.split()]


TWO = dict(
    radius=19, ledge=10, start=14, size=23,
    ice=spots("-5,-11 -4,-11 -3,-11 -6,-10 -5,-10 -4,-10 -3,-10 -2,-10 -5,-9 -4,-9  1,-15 2,-15 0,-14 1,-14 2,-14 1,-13  9,-8 8,-7 9,-7 8,-6 9,-6 7,-6"),
    low=[(-7, -6), (5, -14), (-16, -5), (-13, 6), (-1, -7)],
    horns=[(4, -7), (-10, -13)],
    stacks=[(0, -10), (-1, -10)], alcoves=[(0, -11)],
)
FOUR = dict(
    radius=22.8, ledge=12, start=17, size=26,
    ice=spots("-14,-14 -13,-14 -15,-13 -14,-13 -13,-13 -12,-13 -14,-12 -13,-12  -10,-6 -9,-6 -9,-5 -8,-5 -8,-6 -9,-7  -7,-12 -6,-12 -6,-11 -7,-11 -6,-10"),
    low=[(-6, 6), (-19, -5), (-16, 6), (-15, -10)],
    horns=[(-10, -14), (-6, -7)],
    stacks=[(-9, 7), (-9, 8)], alcoves=[(-10, 8)],
)


def draw(guilds):
    cfg = TWO if guilds == 2 else FOUR
    n, ledge, copies = cfg["size"], cfg["ledge"], half_turn if guilds == 2 else fold
    g = {}

    def land(x, y):
        if guilds > 2:  # every quarter has the west one's coast
            x, y = next(p for p in fold((x, y)) if abs(p[1]) <= -p[0])
        a = math.atan2(y, x)
        waves = (10, 14, 0.06 * math.cos(2 * a)) if guilds == 2 else (12, 20, 0.03 * math.cos(4 * a))
        return math.hypot(x, y) <= cfg["radius"] * (1 + 0.095 * math.cos(waves[0] * a + 0.4) + 0.06 * math.cos(waves[1] * a + 1) + waves[2])

    for x, y in block(range(-n, n + 1), range(-n, n + 1)):
        g[x, y] = "." if land(x, y) else "X"

    def put(places, tile, only=None):
        for p in places:
            for q in copies(p):
                if g.get(q, "X") != "X" and (only is None or g[q] in only):
                    g[q] = tile

    # Home: the high shelf west of the ledge, its two ends worn back unevenly.
    for x in range(-n, -ledge + 1):
        straight = x >= -ledge - 1
        top = -9 + (1 if straight else round(1.4 + 1.6 * math.sin(x * 0.85 + 1)))
        foot = 9 - (1 if straight else round(1.2 + 1.7 * math.sin(x * 0.7 + 2.6)))
        put([(x, y) for y in range(top, foot + 1) if guilds == 2 or abs(y) <= -x - 3], "U")
    # The ice slide, two tiles down the ledge, and the frozen stream that runs on from it into the pool.
    for x, y in block((-ledge, -ledge + 1), CHUTE):
        for q, way in zip(copies((x, y)), "EQ" if guilds == 2 else "EZQY"):
            g[q] = way
    put(block(range(-ledge + 2, -2), CHUTE), "*")
    # Two flights of steps back up.
    put(block((-ledge, -ledge + 1), (4, 5, 6, -8, -7, -6)), "S")
    for x, y in block(range(-6, 7), range(-6, 7)):
        if math.hypot(x, y) <= POOL:
            g[x, y] = "*"
    for p in block((-1, 0, 1), (-1, 0, 1)):
        g[p] = "B"
    put(cfg["ice"], "*", ".U")
    put(cfg["low"], "o", ".U")
    put(cfg["horns"] + cfg["stacks"], "#", ".U")
    if guilds == 3:  # the south side has broken off
        for x, y in list(g):
            if y > 8.6 + 1.1 * math.sin(x * 0.62 + 0.6) and not (abs(x) >= ledge - 1 and y < 10):
                g[x, y] = "X"
    starts = copies((-cfg["start"], 0))[:guilds]
    for k, p in enumerate(starts):
        g[p] = str(k + 1)
    tidy(g, starts[0])
    alcoves = [q for p in cfg["alcoves"] for q in copies(p) if g[q] in ".U"]
    print(guilds, "guilds:", sum(t in ".U*SEQZY1234" for t in g.values()), "tiles to walk on")
    return dict(rows=["".join(g[x, y] for x in range(-n, n + 1)) for y in range(-n, n + 1)], alcoves=[list(p) for p in alcoves])


def tidy(g, start):
    """Any scrap of ground nobody could walk to joins the ground beside it, at that ground's height, or falls away."""
    level = lambda t: 1 if t in "U1234" else 2 if t in "SEQZY" else 0  # 2: joins both
    seen = set()
    for _ in range(3):
        todo, seen = deque([start]), {start}
        while todo:
            p = todo.popleft()
            for i, j in SIDES:
                q = (p[0] + i, p[1] + j)
                if q in seen or g.get(q, "X") in "X#Bo":
                    continue
                a, b = level(g[p]), level(g[q])
                if a == b or 2 in (a, b):
                    seen.add(q)
                    todo.append(q)
        for p, t in list(g.items()):
            if t not in ".U*" or p in seen:
                continue
            beside = [g[p[0] + i, p[1] + j] for i, j in SIDES if (p[0] + i, p[1] + j) in seen]
            if t != "U" and any(c in "U1234" for c in beside):
                g[p] = "U"
            elif t == "U" and any(c in ".*" for c in beside):
                g[p] = "."
            else:
                g[p] = "X"
    for p, t in list(g.items()):
        if t in "#o" and not any((p[0] + i, p[1] + j) in seen for i, j in AROUND):
            g[p] = "X"


def ts(name, note, plan):
    rows = "\n".join(f"    {json.dumps(r)}," for r in plan["rows"])
    return f"/** {note} */\nexport const {name}: BoardPlan = {{\n  rows: [\n{rows}\n  ],\n  alcoves: {json.dumps(plan['alcoves'])},\n}};\n"


if __name__ == "__main__":
    with open("src/engine/glacierPlan.ts", "w") as f:
        f.write("// Made by tools/glacier-plan.py. Change the plan there and run it again; do not edit this file by hand.\n")
        f.write('import type { BoardPlan } from "./maps.js";\n\n')
        f.write(ts("GLACIER_TWO", "Two guilds: Dawn in the west, Dusk in the east.", draw(2)) + "\n")
        f.write(ts("GLACIER_THREE", "Three guilds: the south side has broken off.", draw(3)) + "\n")
        f.write(ts("GLACIER_FOUR", "Four guilds: a shelf and an ice slide on every side.", draw(4)))
