# The new Crystal Spire (a split-open geode) for two, three and four guilds, drawn tile by tile.
#
# One side's shapes are turned to make the rest, so no guild has the better side. The three-guild board is the
# four-guild one with its south point broken away. Checks every board on foot, then writes
# src/engine/crystalSpirePlan.ts. Run from the repository's root: python3 tools/crystal-spire-plan.py
import collections, json, math

AROUND = [(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j]
FLIP = {"/": "\\", "\\": "/"}
# Two mirrors on the south-east side, turned four ways (a quarter turn swaps which way a mirror leans): x, y, lean.
MIRRORS = [(4, -1, "/"), (5, 2, "/")]
turn = lambda p: (-p[1], p[0])
angle = lambda x, y: math.degrees(math.atan2(y, x)) % 360
apart = lambda a, b: abs((a - b + 180) % 360 - 180)


def turns(p):
    out = [p]
    for _ in range(3):
        out.append(turn(out[-1]))
    return out


class Geode:
    def __init__(self, guilds):
        self.guilds, two = guilds, guilds == 2
        self.half = 25 if two else 27  # the board's half size
        self.starts = [(-17, 0), (17, 0)] if two else [(-19, 0), (0, -19), (19, 0), (0, 19)][:guilds]
        self.shelves, self.edge = ([60, 240], 14.6) if two else ([45, 135, 225, 315], 16.6)
        self.screens = [(9, -6), (10, -6), (11, -6), (11, -7)] if two else [(13, -5), (12, -5), (13, -6), (11, -5)]
        self.boulders = [(13, -3), (3, 11), (-9, 8), (6, -12)] if two else [(15, 4), (11, -7)]
        self.alcoves = {2: [(11, -8), (-11, 8)], 3: [(12, -7), (-12, 7), (-7, -12)], 4: [(12, -7), (7, 12), (-12, 7), (-7, -12)]}[guilds]

    def coast(self, a):
        """How far the ground runs out at this angle: a star of six points for two guilds, of eight for more."""
        two = self.guilds == 2
        points = 6 if two else 8
        k = round(a / (360 / points)) % points
        d = apart(a, k * 360 / points) / (180 / points)  # 0 at a point, 1 at the notch beside it
        tip, notch = ([22.5, 21.5, 21][k % 3], 13.2) if two else ([23.5, 22.8][k % 2], 16.6)
        r = notch + ((14.2 if self.guilds == 3 and k == 2 else tip) - notch) * (1 - d**1.25)
        if self.guilds == 3 and apart(a, 90) < 22.5:
            r = 14.2 + max(0, apart(a, 90) - 14) * 0.28
        return r + 0.35 * math.sin(math.radians(a * 12 + 40))

    def slope(self, p):
        """How high the slope up to the first ledge is at a tile, 0 to 1. (The same sum as slopeAt in geodeView.ts.)"""
        ease = lambda t: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, t)))
        a = math.radians(self.shelves[0])
        out, side = p[0] * math.cos(a) + p[1] * math.sin(a), p[1] * math.cos(a) - p[0] * math.sin(a)
        rise = max(0, min(1, (out - self.edge + 3.5) / 3))
        return (rise + ease(rise)) / 2 * (1 - ease((abs(side) - 1.5) / 1.4))

    def same(self, p):
        """Where a tile comes again as the board is turned: half way round for two guilds, each quarter for more."""
        return turns(p)[:: 2 if self.guilds == 2 else 1]

    def plan(self):
        n = self.half
        g = {(x, y): "." if math.hypot(x, y) <= self.coast(angle(x, y)) else "X" for y in range(-n, n + 1) for x in range(-n, n + 1)}
        # The raised ledges, each across a point of the star.
        for (x, y), t in list(g.items()):
            for s in self.shelves:
                off = apart(angle(x, y), s)
                if t == "." and off < 30 and math.hypot(x, y) * math.cos(math.radians(off)) >= self.edge:
                    g[x, y] = "U"
        # A slope of rock runs up to the middle of each ledge. Where it stands well clear of the floor it is a stair tile.
        slope = [p for p, t in g.items() if t == "." and self.slope(p) >= 0.2]
        for p in (q for s in slope for q in self.same(s)):
            g[p] = "S"
        for p in AROUND + [(0, 0)]:
            g[p] = "B"
        for x, y, lean in MIRRORS:
            for i, p in enumerate(turns((x, y))):
                g[p] = FLIP[lean] if i % 2 else lean
        for spots, tile in ((self.screens, "#"), (self.boulders, "o")):
            for p in (q for s in spots for q in self.same(s)):
                if g[p] != "X":
                    assert g[p] != "S", p
                    g[p] = tile
        for i, p in enumerate(self.starts):
            g[p] = str(i + 1)
        if self.guilds == 3:
            for p, t in g.items():
                if t == "#" and p[1] > 0 and apart(angle(*p), 90) < 20:
                    g[p] = "X"
        seen = self.reach(g, self.starts[0])
        for p, t in g.items():
            if t in ".US" and p not in seen:
                g[p] = "X"
        ground = {p for p in g if self.walkable(g, p)}
        for s in self.starts:
            assert self.reach(g, s) == ground, (self.guilds, s)
        assert all(g[p] == "." for p in self.alcoves)
        print(self.guilds, "guilds:", len(ground), "tiles to walk on")
        return dict(rows=["".join(g[x, y] for x in range(-n, n + 1)) for y in range(-n, n + 1)], alcoves=self.alcoves)

    @staticmethod
    def walkable(g, p):
        return g.get(p, "X") in ".US1234"

    def reach(self, g, start):
        seen, queue = {start}, collections.deque([start])
        while queue:
            p = queue.popleft()
            for i, j in AROUND:
                q = (p[0] + i, p[1] + j)
                if q in seen or not self.walkable(g, q):
                    continue
                if (g[p] == "U") != (g[q] == "U") and "S" not in (g[p], g[q]):
                    continue
                if i and j and not (self.walkable(g, (q[0], p[1])) and self.walkable(g, (p[0], q[1]))):
                    continue
                seen.add(q)
                queue.append(q)
        return seen


def ts(name, note, plan):
    rows = "\n".join(f"    {json.dumps(r)}," for r in plan["rows"])
    return f"/** {note} */\nexport const {name}: BoardPlan = {{\n  rows: [\n{rows}\n  ],\n  alcoves: {json.dumps(plan['alcoves'])},\n}};\n"


if __name__ == "__main__":
    boards = [
        ts("GEODE_TWO", "Two guilds: Dawn in the west, Dusk in the east.", Geode(2).plan()),
        ts("GEODE_FOUR", "Four guilds: the same from all four sides.", Geode(4).plan()),
        ts("GEODE_THREE", "Three guilds: the south point has broken away.", Geode(3).plan()),
    ]
    with open("src/engine/crystalSpirePlan.ts", "w") as f:
        f.write("// Made by tools/crystal-spire-plan.py. Change the plan there and run it again; do not edit this file by hand.\n")
        f.write('import type { BoardPlan } from "./maps.js";\n\n' + "\n".join(boards))
