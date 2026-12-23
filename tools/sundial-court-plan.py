# Sundial Court, drawn tile by tile: a sunken dial court with a raised rim, on a hillside.
#
# Two guilds: the west half is drawn and turned half round for the east. Four guilds: one quarter's shapes
# are turned to make all four. Three guilds: the four-guild island with its south terrace gone. Checks every
# board on foot, then writes src/engine/sundialCourtPlan.ts. Run from the repository's root:
# python3 tools/sundial-court-plan.py [-v]
import collections, json, math, sys

R = 28
# Each angle spot (a wisp's hiding place) and the walls that shut it in, for one side; turned round for the rest.
ALCOVE2, WALLS2 = (-14, -11), [(-14, -12), (-13, -11), (-13, -10)]
ALCOVE4, WALLS4 = (-19, 9), [(-18, 8), (-18, 10)]
AROUND = [(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)]
quarter = lambda p: (-p[1], p[0])
half = lambda p: (-p[0], -p[1])


def turns(p, by, n):
    out = [p]
    for _ in range(n - 1):
        out.append(by(out[-1]))
    return out


walkable = lambda g, p: g.get(p, "X") in ".USV"


def can_step(g, p, q):
    if not walkable(g, q) or ("U" in (g[p], g[q]) and g[p] != g[q] and "S" not in (g[p], g[q])):
        return False  # the rim is climbed by its stairs; the dial (V) is one shallow step down all round
    return p[0] == q[0] or p[1] == q[1] or (walkable(g, (q[0], p[1])) and walkable(g, (p[0], q[1])))


def walk(g, start):
    seen, todo = {start: 0}, collections.deque([start])
    while todo:
        p = todo.popleft()
        for i, j in AROUND:
            q = (p[0] + i, p[1] + j)
            if q not in seen and can_step(g, p, q):
                seen[q] = seen[p] + 1
                todo.append(q)
    return seen


def paint(ground):
    return {(x, y): "B" if max(abs(x), abs(y)) <= 1 else ground(x, y) for y in range(-R, R + 1) for x in range(-R, R + 1)}


# ---- two guilds: a terrace west and east, and a look-out balcony at the dial's own level north and south
COURT = 11.6
DIAL = 6.6  # the sunken dial round the fire, one step below the court


def two_ground(x, y):
    r, a = math.hypot(x, y), math.atan2(y, x)
    # The terraces lean: Dawn's runs further round to the north-west, Dusk's to the south-east.
    if r > 20.6 + 1.9 * math.cos(2 * a - 0.5) + 0.8 * math.sin(4 * a + 0.6) + 0.5 * math.sin(6 * a + 1.1) or abs(y) > 18:
        return "X"
    if r <= DIAL:
        return "V"
    if r <= COURT and not (abs(x) > 11):
        return "."
    if abs(x) <= 5 and r > COURT - 1:
        return "."
    return "U"


def two():
    g = paint(two_ground)

    def put(p, c, over=".US"):
        for q in turns(p, half, 2):
            assert g[q] in over, (c, q, g[q])
            g[q] = c

    for y in range(-7, 8):  # the ledge's front is cut straight where the stairs are let in
        for x in (-13, -12, -11, -10):
            put((x, y), "." if x > -12 else "S" if 3 <= abs(y) <= 5 else "U")
    for y in (-15, -14, -13):  # and a stair down to each side of the balcony
        for x in (-7, -6):
            put((x, y), "S")
        put((-5, y), ".")
    for y in (13, 14, 15):
        for x in (-7, -6):
            put((x, y), "S")
        put((-5, y), ".")
    # Low benches curve round the dial, clear of the eight hour lines; planters and columns stand on the terraces.
    for p in [(-8, -4), (-8, -3), (-4, -8), (-3, -8), (-8, 4), (-3, 8), (0, -17), (-18, 5), (-15, 9), (-9, 14)]:
        put(p, "o")
    for x in (-18, -17, -16):  # the watch-house
        for y in (-10, -9, -8):
            put((x, y), "#")
    for p in WALLS2:
        put(p, "#")
    return g


def finish(g, starts, alcoves, guilds):
    reached = walk(g, starts[0])
    for p in g:
        if walkable(g, p) and p not in reached:
            g[p] = "X"
    for p in list(starts) + list(alcoves):
        assert p in reached, p
    near = [min(d for q, d in walk(g, s).items() if max(abs(q[0]), abs(q[1])) <= 4) for s in starts]
    land = sum(v in ".USV" for v in g.values())
    for k, p in enumerate(starts):
        g[p] = str(k + 1)
    rows = ["".join(g[x, y] for x in range(-R, R + 1)) for y in range(-R, R + 1)]
    print(guilds, "guilds: land", land, "steps to the fire", near)
    return dict(rows=rows, alcoves=[list(p) for p in alcoves])


# ---- three and four guilds: a terrace on each side, and a bastion between each pair
def four_ground(x, y):
    r, a = math.hypot(x, y), math.atan2(y, x)
    if r > 24.2 + 1.0 * math.cos(4 * a) + 0.8 * math.sin(4 * a + 0.9) + 0.7 * math.sin(8 * a + 0.4):
        return "X"
    along, across = (abs(x) + abs(y)) / 2**0.5, abs(abs(x) - abs(y)) / 2**0.5
    if r <= 7.6:
        return "V"
    if r <= 13.4 or (across <= 3.6 and along <= 19.5):  # the court, and an open look-out on each diagonal
        return "."
    if along > 14.4 and across <= 5.6:  # sky between a look-out's end and the terraces beside it
        return "X"
    return "U"


def four():
    g = paint(four_ground)

    def put(p, c, over=".USX"):
        for q in turns(p, quarter, 4):
            assert g[q] in over, (c, q, g[q])
            g[q] = c

    for y in range(-8, 9):
        for x in (-15, -14, -13, -12):
            put((x, y), "." if x > -14 else "S" if 3 <= abs(y) <= 5 else "U")
        put((-16, y), "U")
    for p in [(-9, -4), (-9, -3), (-9, 4), (-9, 3), (-19, 6), (-22, 3), (-13, -13)]:
        put(p, "o")
    for x in (-21, -20, -19):
        for y in (-8, -7, -6):
            put((x, y), "#")
    for p in WALLS4:
        put(p, "#")
    return g


def write(boards):
    """Each board as a BoardPlan. About one wisp in seven starts up on the terraces, 11 to 16 tiles out (17 on the wider hill)."""
    with open("src/engine/sundialCourtPlan.ts", "w") as f:
        f.write("// Made by tools/sundial-court-plan.py. Change the plan there and run it again; do not edit this file by hand.\n")
        f.write('import type { BoardPlan } from "./maps.js";\n')
        for name, about, d, far in boards:
            rows = "".join(f"    {json.dumps(r)},\n" for r in d["rows"])
            spots = ", ".join(f"[{x}, {y}]" for x, y in d["alcoves"])
            f.write(f"\n/** {about} */\nexport const {name}: BoardPlan = {{\n  rows: [\n{rows}  ],\n  alcoves: [{spots}],\n")
            f.write(f"  farSpawns: {{ band: [11, {far}], share: 0.15 }},\n}};\n")


if __name__ == "__main__":
    b2 = finish(two(), turns((-17, 0), half, 2), turns(ALCOVE2, half, 2) if ALCOVE2 else [], 2)
    b4 = finish(four(), turns((-19, 0), quarter, 4), turns(ALCOVE4, quarter, 4) if ALCOVE4 else [], 4)
    g = four()
    for (x, y) in list(g):
        if y > 13 and abs(x) < y + 4:
            g[x, y] = "X"
        elif g[x, y] == "S" and y > 13 and abs(x) < 9:
            g[x, y] = "X"
    b3 = finish(g, turns((-19, 0), quarter, 3), turns(ALCOVE4, quarter, 3) if ALCOVE4 else [], 3)
    write([
        ("SUNDIAL_COURT_TWO", "Two guilds: a terrace west and east, and a look-out north and south.", b2, 16),
        ("SUNDIAL_COURT_THREE", "Three guilds: the four-guild hill without its south terrace.", b3, 17),
        ("SUNDIAL_COURT_FOUR", "Four guilds: a terrace on each side, and a look-out between each pair.", b4, 17),
    ])
    if "-v" in sys.argv:
        for b in (b2, b3, b4):
            print("\n".join(r.replace("X", " ") for r in b["rows"] if r.strip("X")))
