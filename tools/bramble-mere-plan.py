#!/usr/bin/env python3
"""Draws Bramble Mere's boards for three and for four guilds (src/engine/brambleMerePlan.ts). Run it from the repo's root.

Both are the two-guild board's idea turned round the brazier: a start to each guild, a ring of brambles with a gap and a
lake with a dry way in for each, and fire and ice stones in two sets that wake by turns.
  four:  starts in the corners and a fire and an ice stone on each side. East and west wake together, then north and south,
         so every guild always has one element close by and the other a little farther, and they swap each turn.
  three: a fire and an ice stone either side of each start, which wake together, and then a pair midway between the starts.
A square grid can't be turned a third of the way round, so for three the starts, gaps and ways in are moved a little
(NUDGE, found by --search SEED) until every guild's walks come out as near the same as they can.
Run it with no arguments to write the file; --show prints the boards and each guild's walks.
"""
import math, random, sys
from collections import deque

def deg(a): return math.radians(a)
def wrap(a): return (a + 180) % 360 - 180

class Plan:
    def __init__(s, n, R, lake, ring, starts, gaps, ways, near, mid=None, rocks=(), traps=(), gap=2.3, way=1.5):
        s.n, s.R, s.N, s.C = n, R, 2 * R + 5, R + 2
        s.starts = starts
        s.gaps, s.ways = gaps, ways
        N, C = s.N, s.C
        g = s.g = [["X"] * N for _ in range(N)]
        for y in range(N):
            for x in range(N):
                dx, dy = x - C, y - C
                # Four guilds: one quarter, turned, so that all four are the same to the tile.
                while n == 4 and (dx or dy) and not (dx < 0 and dy <= 0): dx, dy = -dy, dx
                r, a = math.hypot(dx, dy), math.degrees(math.atan2(dy, dx))
                def off(t):
                    k = wrap(a - t)
                    return abs(math.sin(deg(k))) * r if abs(k) < 90 else 99
                if r <= R + 0.4: g[y][x] = "."
                # (The shore swells in and out a little, the same for each guild.)
                lo = lake[0] + 0.35 * math.sin(deg(2 * n * a)); hi = lake[1] + 0.6 * math.sin(deg(n * a * 2 + 40)) + 0.3 * math.sin(deg(n * a * 3))
                if lo < r <= hi and min(map(off, ways)) > way: g[y][x] = "~"
                if ring < r <= ring + 1.5 and min(map(off, gaps)) > gap: g[y][x] = "m"
                if max(abs(dx), abs(dy)) <= 1: g[y][x] = "B"
        s.stones = near + (mid or [])
        s.traps = list(traps)
        for x, y in [(a, b) for a, b, _, _ in s.stones] + list(rocks):
            if g[y + C][x + C] == ".": g[y + C][x + C] = "o"
        for k, (x, y) in enumerate(starts):
            for p in ((0, 0), (1, 0), (0, 1), (0, -1)):
                dx, dy = quarter(p, k) if n == 4 else p if x < -5 else (-p[0], p[1]) if x > 5 else (p[1], p[0])
                g[y + C + dy][x + C + dx] = str(k + 1)

    def steps(s, start, hedge=False, wet=False, goal=None):
        """Steps from a start to the brazier's side, or to beside `goal`."""
        N, C, g = s.N, s.C, s.g
        def ok(a, b):
            t = g[b][a]
            return t in ".1234" or (t == "m" and hedge) or (t == "~" and wet)
        st = (start[0] + C, start[1] + C); D = {st: 0}; Q = deque([st])
        while Q:
            x, y = Q.popleft()
            far = max(abs(x - C), abs(y - C)) - 1 if goal is None else max(abs(x - goal[0] - C), abs(y - goal[1] - C))
            if far <= 1: return D[(x, y)]
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                p = (x + dx, y + dy)
                if p not in D and ok(*p) and ok(x + dx, y) and ok(x, y + dy): D[p] = D[(x, y)] + 1; Q.append(p)
        return 999

    def walks(s, h):
        stone = lambda kind, pair: min(s.steps(h, goal=(x, y)) for x, y, k, p in s.stones if k == kind and p == pair)
        return [s.steps(h, a, b) for a, b in ((0, 0), (0, 1), (1, 0), (1, 1))] + [stone(k, p) for p in (0, 1) for k in ("fire", "ice")]

def polar(r, a): return (round(r * math.cos(deg(a))), round(r * math.sin(deg(a))))
def quarter(p, k):
    for _ in range(k): p = (-p[1], p[0])
    return p

def four():
    near, rocks, traps = [], [], []
    for k in range(4):
        near += [(*quarter((-20, -3), k), "fire", k % 2), (*quarter((-20, 3), k), "ice", k % 2)]
        rocks += [quarter(p, k) for p in ((-19, -11), (-17, -18), (-10, -22), (-4, -24), (-24, -6), (-22, 7))]
        traps += [(*quarter((-4, -7), k), "block"), (*quarter((-18, -7), k), "tangle")]
    return Plan(4, 25, (5, 10.4), 14, [quarter((-15, -15), k) for k in range(4)], [-165 + 90 * k for k in range(4)], [-197 + 90 * k for k in range(4)], near, rocks=rocks, traps=traps)

# For three guilds: each start's angle, how far out it is, how far round from that third's middle its gap and its way in are.
THIRDS = (150, 270, 30)
NUDGE = [(154, 21, -35, -60), (270, 19, -56, -68), (28, 21, -41, -60)]
def three(nudge=None, sr=18.5):
    near, mid, starts, gaps, ways, rocks, traps = [], [], [], [], [], [], []
    for a, (sa, r, gp, wy) in zip(THIRDS, nudge or NUDGE):
        starts.append(polar(r, sa)); gaps.append(a + gp); ways.append(a + wy)
        near += [(*polar(sr, a - 24), "fire", 0), (*polar(sr, a + 24), "ice", 0)]
        mid += [(*polar(sr, a + 49), "ice", 1), (*polar(sr, a + 71), "fire", 1)]
        rocks += [polar(rr, a + d) for rr, d in ((21.5, 14), (22.3, -12), (22, 36), (22.3, 62), (21.8, 84))]
        traps += [(*polar(7.3, a + wy + 60), "block"), (*polar(17, a + 60), "tangle")]
    return Plan(3, 23, (4.9, 9.8), 13, starts, gaps, ways, near, mid, rocks, traps)

def show(p):
    print("\n".join("".join(r) for r in p.g))
    for h in p.starts: print(h, "open/ice/fire/both", p.walks(h)[:4], "stones fire,ice turn 1; fire,ice turn 2", p.walks(h)[4:])

def uneven(nudge):
    """How far apart the three guilds' walks are. The way that's always open, and the nearest stones, count most."""
    p = three(nudge)
    w = [p.walks(h) for h in p.starts]
    tot = sum((max(c) - min(c)) ** 2 * k for c, k in zip(zip(*w), (3, 2, 2, 2, 3, 3, 1, 1)))
    # A long way round on foot, or there is no point in the stones.
    return tot + 4 * sum(max(0, 24 - x[0]) + max(0, x[1] - x[0] + 3) + max(0, x[2] - x[0] + 3) for x in w), w

def search(seed):
    rnd = random.Random(seed); best = [tuple(x) for x in NUDGE]; score, w = uneven(best)
    for step in range(1300):
        t = [list(x) for x in best]
        for _ in range(rnd.choice((1, 1, 2, 3))):
            k = rnd.randrange(3); f = rnd.randrange(4)
            t[k][f] += rnd.choice(((-4, -2, 2, 4), (-1, -0.5, 0.5, 1), (-6, -3, 3, 6), (-8, -4, 4, 8))[f])
            t[k][1] = min(21, max(18, t[k][1]))
            if abs(t[k][0] - THIRDS[k]) > 6 or not -56 <= t[k][2] <= -28 or not -90 <= t[k][3] <= -50: break
        else:
            n, v = uneven(t)
            if n <= score: score, best, w = n, [tuple(x) for x in t], v
    print(round(score, 1), best, *w, sep="\n  ")

def write(path="src/engine/brambleMerePlan.ts"):
    def board(name, note, p, band, far, trapped):
        stones = "\n".join(f'      {{ at: [{x}, {y}], kind: "{k}", pair: {q} }},' for x, y, k, q in p.stones)
        traps = "\n".join(f'      {{ at: [{x}, {y}], kind: "{k}" }},' for x, y, k in p.traps)
        rows = "\n".join(f'    "{"".join(r)}",' for r in p.g)
        for x, y, k in p.traps: assert p.g[y + p.C][x + p.C] == ("~" if k == "block" else "."), (name, x, y, k)
        for x, y, _, _ in p.stones: assert p.g[y + p.C][x + p.C] == "o", (name, x, y)
        return f"""/** {note} */
export const {name}: BoardPlan = {{
  spawnBand: [{band[0]}, {band[1]}],
  farSpawns: {{ band: [{far[0]}, {far[1]}], share: 0.5 }},
  frostfire: {{
    stones: [
{stones}
    ],
    traps: [
{traps}
    ],
    trapped: {trapped},
  }},
  rows: [
{rows}
  ],
}};
"""
    open(path, "w").write("// Made by tools/bramble-mere-plan.py. Change the plan there and run it again; do not edit this file by hand.\n"
        'import type { BoardPlan } from "./maps.js";\n\n'
        + board("BRAMBLE_FOUR", "Four guilds: the same from all four sides, with the starts in the corners between the stones.", four(), (16, 22), (11.2, 13.6), 3) + "\n"
        + board("BRAMBLE_THREE", "Three guilds, a third of the way round from each other, and as even as a square grid allows.", three(), (15, 20), (10.4, 12.6), 3))

if __name__ == "__main__":
    if "--search" in sys.argv: search(int(sys.argv[-1]))
    elif "--show" in sys.argv: show(four()); show(three())
    else: write()
