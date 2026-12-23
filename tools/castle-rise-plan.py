# The new Castle Rise for two, three and four guilds, drawn tile by tile.
#
# A walled castle: an outer yard, a wall you can walk along (high ground, three tiles wide) with a gate in
# the middle of each side, and an inner yard round the fire. One side is turned to make all four. The
# three-guild board is the four-guild one with its south wall standing on the cliff. Checks each board on
# foot, then writes src/engine/castleRisePlan.ts. Run from the repository's root: python3 tools/castle-rise-plan.py
import collections, json, math

AROUND = [(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)]


def turns(p):
    """The tile and its three quarter turns, clockwise on screen: west, north, east, south."""
    out = [p]
    for _ in range(3):
        out.append((-out[-1][1], out[-1][0]))
    return out


class Castle:
    def __init__(self, guilds):
        self.guilds = guilds
        two = guilds == 2
        self.inner = 6 if two else 7  # half the inner yard's width
        self.walk = (self.inner + 1, self.inner + 2, self.inner + 3)  # the wall walk's three rows
        self.bastion = 14 if two else 17  # how far out the corner walls stand
        self.size = 23 if two else 26
        self.starts = [(-14, 0), (14, 0)] if two else turns((-17, 0))[:guilds]
        self.alcoves = turns((-18, -13)) if two else turns((-21, -17))[: 4 if guilds == 4 else 2]
        n = self.size
        self.g = {(x, y): "." if self.coast(x, y) else "X" for y in range(-n, n + 1) for x in range(-n, n + 1)}
        self.build()

    def coast(self, x, y):
        """A square with its corners pulled out."""
        two, outer = self.guilds == 2, self.walk[2]
        if self.guilds == 3 and y > (outer if abs(x) <= outer + 2 else outer + 3 - max(0, abs(x) - outer - 7) * 0.8 + 0.5 * math.sin(x * 1.3)):
            return False
        a, d = math.atan2(y, x), (abs(x) ** 7 + abs(y) ** 7) ** (1 / 7)
        r = (17.6 if two else 21) * (1 - 0.13 * math.cos(4 * a))
        r += 0.45 * math.sin((6 if two else 8) * a + 0.8) + 0.35 * math.sin((10 if two else 12) * a + 2)
        return d <= r

    def put(self, tiles, c, anywhere=True):
        """Lay the tiles on all four sides; `anywhere` builds over open sky too."""
        for p in tiles:
            for q in turns(p):
                if self.guilds == 3 and q[1] > self.walk[2] and not anywhere:
                    continue
                if anywhere or self.g.get(q, "X") != "X":
                    self.g[q] = c

    def build(self):
        g, (a, b, c), far = self.g, self.walk, self.bastion
        self.put([(-u, t) for u in (a, b, c) for t in range(-c, c + 1)], "U")
        # A tower outside each corner, so the walk runs on round behind it.
        self.put([(-u, -v) for u in (c, c + 1, c + 2) for v in (c, c + 1, c + 2)], "#")
        # The gatehouses: a passage three wide between stone jambs, and the gate halfway through.
        self.put([(-u, t) for u in (a, b, c) for t in (-1, 0, 1)], ".")
        self.put([(-u, t) for u in (a, b, c) for t in (-2, 2)], "#")
        self.put([(-b, t) for t in (-1, 0, 1)], "=")
        # Stairs, three wide and two deep: into the inner yard at one end of a side, the outer yard at the other.
        self.put([(-u, t) for u in (a - 1, a) for t in (4, 5, 6)], "S")
        self.put([(-u, t) for u in (c, c + 1) for t in (-6, -5, -4)], "S", False)
        # The corner walls, each with a gap one tile wide.
        self.put([(-far, -t) for t in range(far - 5, far + 1)] + [(-t, -far) for t in range(far - 5, far + 1)], "#", False)
        self.put([(-far, 3 - far)], ".", False)
        if self.guilds == 3:
            # The south wall stands on the cliff: no gate, and no stairs down the outside.
            for x in range(-2, 3):
                for y in self.walk:
                    g[x, y] = "U"
            for x in range(-6, 7):
                if g[x, c] == "S":
                    g[x, c], g[x, c + 1] = "U", "X"
        for i, j in AROUND:
            g[i, j] = "B"
        for p in [(-4, -5), (-c - 3, 3), (-c - 4, -8 if self.guilds == 2 else -9), (-4, -c - 4)]:
            for q in turns(p) if self.guilds > 2 else (p, (-p[0], -p[1])):
                if g.get(q) == ".":
                    g[q] = "o"

    def walkable(self, p, shut=()):
        return self.g.get(p, "X") in ".US=1234" and p not in shut

    def can_step(self, p, q, shut):
        g = self.g
        if not self.walkable(q, shut) or ((g[p] == "U") != (g[q] == "U") and "S" not in (g[p], g[q])):
            return False
        return p[0] == q[0] or p[1] == q[1] or all(self.walkable(r, shut) and self.can_step(p, r, shut) for r in ((q[0], p[1]), (p[0], q[1])))

    def reach(self, start, shut=()):
        seen, todo = {start: 0}, collections.deque([start])
        while todo:
            p = todo.popleft()
            for i, j in AROUND:
                q = (p[0] + i, p[1] + j)
                if q not in seen and self.can_step(p, q, shut):
                    seen[q] = seen[p] + 1
                    todo.append(q)
        return seen

    def plan(self):
        g, n = self.g, self.size
        seen = self.reach(self.starts[0])
        for p, t in list(g.items()):
            if (t == "." and p not in seen) or (t == "o" and not any((p[0] + i, p[1] + j) in seen for i, j in AROUND)):
                g[p] = "X"
        gates = {p for p, t in g.items() if t == "="}
        sides = [{p for p in gates if (abs(p[0]) > abs(p[1])) == ew} for ew in (True, False)]
        open_ground = {p for p in g if self.walkable(p)}
        for shut in (sides[0], sides[1], gates):  # whichever gates are shut, everyone can walk everywhere
            for s in self.starts:
                assert set(self.reach(s, shut)) == open_ground - shut, (self.guilds, s)
        for p in self.alcoves:
            assert g[p] == ".", p
        for k, p in enumerate(self.starts):
            g[p] = str(k + 1)
        print(self.guilds, "guilds:", len(open_ground), "tiles to walk on")
        return dict(rows=["".join(g[x, y] for x in range(-n, n + 1)) for y in range(-n, n + 1)], alcoves=[list(p) for p in self.alcoves])


def ts(name, note, plan, extra=""):
    rows = "\n".join(f"    {json.dumps(r)}," for r in plan["rows"])
    return f"/** {note} */\nexport const {name}: BoardPlan = {{\n  rows: [\n{rows}\n  ],\n  alcoves: {json.dumps(plan['alcoves'])},\n{extra}}};\n"


FAR = "  farSpawns: { band: [11, 17], share: 0.15 },\n"
with open("src/engine/castleRisePlan.ts", "w") as f:
    f.write("// Made by tools/castle-rise-plan.py. Change the plan there and run it again; do not edit this file by hand.\n")
    f.write('import type { BoardPlan } from "./maps.js";\n\n')
    f.write(ts("CASTLE_TWO", "Two guilds: Dawn in the west, Dusk in the east.", Castle(2).plan()) + "\n")
    f.write(ts("CASTLE_FOUR", "Four guilds: the same from all four sides.", Castle(4).plan(), FAR) + "\n")
    f.write(ts("CASTLE_THREE", "Three guilds: the south wall stands on the cliff.", Castle(3).plan(), FAR))
