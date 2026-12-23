# Cascade Falls for three and four guilds, drawn tile by tile.
#
# One quarter's river, gate, mill and high ground are drawn at the north and turned to make all four, so no guild has
# the better side; the guilds live in the corners between the rivers. The three-guild board is the same island with the
# south-west corner broken away. Writes src/engine/cascadeFallsPlan.ts. Run from the repository's root:
# python3 tools/cascade-falls-plan.py   (tests/sluice.test.ts checks both boards on foot, with the water every way it can lie)
import json, math

R = 29
turn = lambda p: (-p[1], p[0])  # a quarter clockwise on screen: north to east to south to west


def turns(p):
    out = [p]
    for _ in range(3):
        out.append(turn(out[-1]))
    return out


WHEEL = (0, -20)
# The north river's two channels, row by row from below the footbridge: the first and last tile of the west one, then the east.
CHANNELS = {
    -19: (-4, -1, 0, 4),
    -18: (-6, -2, 2, 6),
    -17: (-7, -4, 4, 7),
    -16: (-8, -6, 5, 7),
    -15: (-8, -6, 6, 8),
    -14: (-8, -6, 6, 8),
    -13: (-8, -6, 6, 8),
    -12: (-7, -5, 6, 8),
    -11: (-7, -5, 5, 7),
    -10: (-6, -4, 5, 7),
    -9: (-6, -4, 4, 6),
    -8: (-5, -3, 3, 5),
    -7: (-5, -3, 3, 5),
    -6: (-4, -2, 2, 4),
    -5: (-3, -2, 2, 3),
    -4: (-2, -1, 1, 2),
    -3: (-2, -1, 1, 2),
}
HOMES = turns((-13, -14))  # Dawn north-west, Dusk north-east, Tide south-east, Grove south-west
# Below each mill's stairs a fold of four stones hides a wisp from everywhere but the tiles straight down the line, by the fire.
NOOKS = turns((0, -11))
FOLD = [(-2, -10), (2, -10), (-1, -9), (1, -9)]
BOULDERS = [(-10, -20), (5, -22), (-9, -11), (-18, -14), (3, -14), (10, -8)]
near = lambda p, q, d=1: max(abs(p[0] - q[0]), abs(p[1] - q[1])) <= d


def coast(x, y):
    a = math.atan2(y, x)
    return math.hypot(x, y) <= 26.3 + 0.9 * math.cos(4 * a) + 0.7 * math.sin(4 * a + 0.5) + 0.6 * math.sin(8 * a + 0.6) + 0.4 * math.sin(12 * a + 2)


def side(x, y):
    """The channel of the north river on this tile: w, e or None."""
    if y not in CHANNELS:
        return None
    a, b, c, d = CHANNELS[y]
    return "w" if a <= x <= b else "e" if c <= x <= d else None


def island():
    g = {(x, y): "." if coast(x, y) else " " for y in range(-R, R + 1) for x in range(-R, R + 1)}

    def lay(p, c, on="."):
        for q in turns(p):
            assert g[q] != " " or on == "any", (c, q)
            if g[q] != " ":
                g[q] = c

    for y in range(-R, -11):
        for x in range(-12, 13):
            # The high ground's edges are dead straight, to take the stairs: across the front of the mill's yard, and down each flank.
            inside = y in CHANNELS and CHANNELS[y][1] < x < CHANNELS[y][2]
            if y <= -14 or inside:
                lay((x, y), "U", "any")
    # Stairs, two by two, let into those edges.
    for x, y in [(-1, -12), (0, -12), (-1, -13), (0, -13)] + [(s * x, y) for s in (-1, 1) for x in (11, 12) for y in (-18, -17)]:
        lay((x, y), "S")
    for y in range(-R, WHEEL[1]):
        for x in (-1, 0, 1):
            lay((x, y), "~", "any")
    for y in CHANNELS:
        for x in range(-9, 10):
            if side(x, y):
                lay((x, y), "~")
    for p in [(-1, -16), (0, -16)] + FOLD:  # the mill, and the fold's stones
        lay(p, "#")
    for p in BOULDERS:
        lay(p, "o")
    for x in range(-2, 3):
        for y in range(-2, 3):
            g[x, y] = "B" if near((x, y), (0, 0)) else "~"
    return g


def broken(g):
    """The island with the south-west corner gone: a meadow by the pool is left, with stairs up to both footbridges."""
    for (x, y), t in list(g.items()):
        u, v = -x, y  # both grow toward the corner
        kept = max(u, v) <= 18 and min(u, v) <= 12  # the ends of the high ground that the stairs below are let into
        if t in ".o#US" and min(u, v) > 8 and not (t == "U" and kept) and (t == "U" or u + v > 26.2 + 0.9 * math.sin((u - v) * 0.9)):
            g[x, y] = " "
    # The flank stairs went with the corner, so these two take their place, square in the fronts of the high ground.
    for x, y in [(-11, 14), (-10, 14), (-11, 15), (-10, 15)]:
        for q in ((x, y), (-y, -x)):
            assert g[q] == "U", q
            g[q] = "S"
    return g


def finish(g, guilds):
    for k, p in enumerate(HOMES[:guilds]):
        assert g[p] == ".", p
        g[p] = str(k + 1)
    return dict(rows=["".join(g[x, y] for x in range(-R, R + 1)) for y in range(-R, R + 1)], nooks=[list(p) for p in NOOKS])


def ts(name, about, d):
    body = "".join(f"    {json.dumps(r)},\n" for r in d["rows"])
    nooks = ", ".join(f"[{x}, {y}]" for x, y in d["nooks"])
    return f"/** {about} */\nexport const {name}: BoardPlan = {{\n  rows: [\n{body}  ],\n  nooks: [{nooks}],\n  sluice: GATES,\n}};\n"


if __name__ == "__main__":
    four, three = finish(island(), 4), finish(broken(island()), 3)
    drawn = "".join(f"    {json.dumps(''.join(side(x, y) or ' ' for x in range(-R, R + 1)))},\n" for y in sorted(CHANNELS))
    with open("src/engine/cascadeFallsPlan.ts", "w") as f:
        f.write("// Made by tools/cascade-falls-plan.py. Change the plan there and run it again; do not edit this file by hand.\n")
        f.write('import type { BoardPlan } from "./maps.js";\n\n')
        f.write("/** The north river's gate and channels; the other three are these turned a quarter each. */\n")
        f.write(f"const GATES: BoardPlan[\"sluice\"] = {{\n  ends: 4,\n  wheel: [{WHEEL[0]}, {WHEEL[1]}],\n  top: {min(CHANNELS)},\n  channels: [\n{drawn}  ],\n}};\n\n")
        f.write(ts("CASCADE_FALLS_FOUR", "Four guilds: the same from all four corners.", four) + "\n")
        f.write(ts("CASCADE_FALLS_THREE", "Three guilds: the south-west corner has broken away.", three))
    for d in (four, three):
        print("\n".join(d["rows"]), sum(c in ".US1234" for r in d["rows"] for c in r))
