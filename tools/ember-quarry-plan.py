# Ember Quarry for three and four guilds, drawn tile by tile.
#
# One quarter's shapes are turned to make all four, so no guild has the better side. The three-guild
# board is the same island with the south ledge broken away. Checks both on foot, then writes
# src/engine/emberQuarryPlan.ts. Run from the repository's root: python3 tools/ember-quarry-plan.py
import collections, json, math

R = 25
AROUND = [(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)]
turn = lambda p: (-p[1], p[0])  # a quarter clockwise on screen: west to north to east to south


def turns(p):
    out = [p]
    for _ in range(3):
        out.append(turn(out[-1]))
    return out


# West's vents, where each throws to and its phase, turned round for the rest.
VENTS = [(v, to, phase) for v0, to0, phase in [((-17, -7), (7, 3), 0), ((-17, 6), (7, -3), 5)] for v, to in zip(turns(v0), turns(to0))]
STARTS = turns((-16, 0))  # Dawn, Dusk, Tide, Grove
ALCOVES = turns((-15, -14))
near = lambda p, q, d=1: max(abs(p[0] - q[0]), abs(p[1] - q[1])) <= d


def coast(x, y):
    a = math.atan2(y, x)
    return math.hypot(x, y) <= 22.6 + 1.1 * math.cos(4 * a) + 0.95 * math.sin(4 * a + 0.5) + 0.7 * math.sin(8 * a + 0.6) + 0.4 * math.sin(12 * a + 2)


def chasm(x, y):
    """The hole round the fire's pillar, and a lopsided one between each pair of neighbours."""
    if math.hypot(x, y) <= 3.2:
        return True
    for _ in range(4):
        u, v = x + 11.6, y + 11.6
        p, q = (u + v) / 2**0.5, (v - u) / 2**0.5
        if abs(q) <= 4.4 and abs(p - 0.6 * math.sin(q * 0.65 + 0.5)) <= 3 - 0.07 * q * q:
            return True
        x, y = -y, x
    return False


def high(p):
    """True on the outer ledge, one step above the pit."""
    a = math.atan2(p[1], p[0])
    return any(near(p, v) for v, _, _ in VENTS) or math.hypot(*p) >= 13.3 + 0.9 * math.sin(4 * a + 1.2) + 0.6 * math.sin(8 * a)


walkable = lambda g, p: g.get(p, "X") in ".US"


def can_step(g, p, q):
    if not walkable(g, q):
        return False
    if high(p) != high(q) and "S" not in (g[p], g[q]):
        return False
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


def island():
    g = {}
    for y in range(-R - 1, R + 2):
        for x in range(-R - 1, R + 2):
            g[x, y] = "B" if near((x, y), (0, 0)) else "X" if not coast(x, y) else ":" if chasm(x, y) else "U" if high((x, y)) else "."

    def put(p, c):
        for q in turns(p):
            assert g[q] in ".U", (c, q, g[q])
            g[q] = c

    # Two stairs down from each ledge.
    for y in (-4, -3, 3, 4):
        x = -6
        while not high((x, y)):
            x -= 1
        put((x, y), "S")
        put((x + 1, y), "S")
    for p in [(-21, -4), (-19, -10), (-11, 6)]:
        put(p, "o")
    # The last four wall in an alcove at the corner chasm's far rim.
    for p in [(-21, 3), (-21, 4), (-14, -13), (-14, -14), (-14, -15), (-16, -13)]:
        put(p, "#")
    return g


def finish(g, guilds):
    """Ground nobody can reach becomes open sky, then the board is checked and written out."""
    reached = walk(g, STARTS[0])
    for p in g:
        if walkable(g, p) and p not in reached:
            g[p] = "X" if p[1] > 5 and guilds == 3 else ":"
    vents = [v for v in VENTS if guilds == 4 or not near(v[0], STARTS[3], 8)]
    for v, to, _ in vents:
        for i, j in AROUND:
            for c in (v, to):
                assert walkable(g, (c[0] + i, c[1] + j)), (c, i, j)
    for p in ALCOVES[:guilds]:
        assert p in reached and g[p] == "U", p
    for k, p in enumerate(STARTS[:guilds]):
        g[p] = str(k + 1)
    rows = ["".join(g[x, y] for x in range(-R - 1, R + 2)) for y in range(-R - 1, R + 2)]
    return dict(rows=rows, blowholes=[[*v, *to, phase] for v, to, phase in vents], alcoves=[list(p) for p in ALCOVES[:guilds]])


def broken():
    """The island with its south ledge gone: past the pit's edge, only the ends of the west and east ledges are left."""
    g = island()
    for (x, y), t in list(g.items()):
        if y > 11 + 0.9 * math.sin(x * 0.7 + 0.4) and abs(x) < y - 1.4 + 0.7 * math.sin(y * 1.9):
            g[x, y] = "X"
        elif t == "S" and y > 10 and abs(x) < 11:
            g[x, y] = "X"
        elif t == "#" and y > 11 and x < 0:
            g[x, y] = "X"  # Grove's alcove goes with it, and the end of Tide's wall
    return g


def ts(name, about, d):
    row = lambda v: "[" + ", ".join(map(str, v)) + "]"
    body = "".join(f"    {json.dumps(r)},\n" for r in d["rows"])
    return (
        f"/** {about} */\nexport const {name}: BoardPlan = {{\n  rows: [\n{body}  ],\n"
        f"  blowholes: [{', '.join(map(row, d['blowholes']))}],\n  alcoves: [{', '.join(map(row, d['alcoves']))}],\n}};\n"
    )


four, three = finish(island(), 4), finish(broken(), 3)
with open("src/engine/emberQuarryPlan.ts", "w") as f:
    f.write("// Made by tools/ember-quarry-plan.py. Change the plan there and run it again; do not edit this file by hand.\n")
    f.write('import type { BoardPlan } from "./maps.js";\n\n')
    f.write(ts("EMBER_QUARRY_FOUR", "Four guilds: the same from all four sides.", four) + "\n")
    f.write(ts("EMBER_QUARRY_THREE", "Three guilds: the south ledge has broken away.", three))
for d in (four, three):
    print("\n".join(d["rows"]))
