# python3 wayside.py : the wayside fire (run 5, then camp 1) -> wayside-fire.json. Maps thread, 1 Dec 2026. DRAFT, 0 Spark.
import json, math, random
from p2lib import Grid
X0, X1, Y0, Y1 = -20, 18, -16, 16
cl = lambda y: -6 + 1.8 * math.sin((y + 16) / 32 * math.pi * 1.2)      # the road's centre line: a slow bend, north to south
HALF = 2.5
G = Grid(X0, X1, Y0, Y1, ',')
for y in range(Y0, Y1 + 1):
    for x in range(X0, X1 + 1):
        if abs(x - cl(y)) <= HALF: G.set(x, y, '.')
# the pull-off: old paving round the brazier, joined to the road's east edge
for y in range(-6, 7):
    for x in range(-6, 7):
        if math.hypot(x, y) <= 5.2 and G.get(x, y) == ',': G.set(x, y, '.')
for y in range(-1, 2):
    for x in range(round(cl(y) + HALF), -2): G.set(x, y, '.')
G.rect(-1, 1, -1, 1, 'B')                                                # the dead wayside brazier, 3 by 3 like the yard's
# the waystation's ruin behind it (east): a broken L of low wall, open to the road
for x, y in [(5, -4), (5, -3), (5, -2), (5, 1), (5, 2), (5, 3), (4, -4), (3, -5), (2, -5), (4, 4)]: G.set(x, y, 'S')
G.set(round(cl(-7) - HALF - 1), -7, 'm')                                 # a milestone on the road's west edge, the way to the city
SC = lambda y: 9 + 1.2 * math.sin((y + 16) / 32 * math.pi * 1.6)   # the stream's centre line, north to south
for y in range(Y0, Y1 + 1):
    for x in range(X0, X1 + 1):
        if abs(x - SC(y)) <= 1.5: G.set(x, y, '~')
BRIDGE = []
for y in (13, 14):
    for x in range(X0, X1 + 1):
        if G.get(x, y) == '~': G.set(x, y, 'b'); BRIDGE.append([x, y])
random.seed(5)
rubble = []
for y in range(Y0 + 1, Y1, 2):
    for rep in range(3):
        x = random.randint(X0 + 1, X1 - 1)
        dr = abs(x - cl(y))
        if G.get(x, y) == ',' and dr > HALF + 2 and math.hypot(x, y) > 5 and abs(x - SC(y)) > 3 and random.random() < 0.35:
            G.set(x, y, 'r'); rubble.append([x, y])
# dusk: the light holds longest on the pale road and the old paving; the dark comes in from the board's sides
DUSK = {'startHalfWidth': 24, 'endHalfWidth': 3.5, 'ticks': 200, 'from': 'the road\'s centre line and the brazier: duskDist = min(|x - road centre|, distance to the brazier\'s centre - 1.5)',
        'note': 'a tile is lit while its duskDist is under the half-width, which shrinks evenly from 24 to 3.5 over the glass (200 ticks, 120 s). At the end the road is lit 3.5 either side and the paving round the brazier 5 out. The road\'s line goes dark last, so the way stays readable. A wisp resting in the dark dims and pulses slower for 3 ticks, then sleeps (invisible); a wisp being pulled stays lit in flight and sleeps only after resting in the dark for 4 ticks (gameplay thread, draft). Nightshades stand on the dusk edge and walk in with it.'}
def duskDist(x, y): return min(abs(x - cl(y)), math.hypot(x, y) - 1.5)
# the wisps: fixed spots in three bands by distance from the road; far ones sleep first
wisps = []
random.seed(55)
def place(band, n, side_east_share):
    got = 0; tries = 0
    while got < n and tries < 4000:
        tries += 1
        y = random.randint(Y0 + 2, Y1 - 2)
        east = random.random() < side_east_share
        d = random.uniform(*band)
        if False: pass
        x = round(cl(y) + d) if east else round(cl(y) - d)
        if not (X0 + 1 <= x <= X1 - 1): continue
        if G.get(x, y) != ',': continue
        if any(abs(x - w['at'][0]) + abs(y - w['at'][1]) < 4 for w in wisps): continue
        if math.hypot(x, y) < 5: continue
        wisps.append({'at': [x, y], 'band': band, 'duskDist': round(duskDist(x, y), 1)}); got += 1
def put(n, side):
    tries = 0; got = 0
    while got < n and tries < 6000:
        tries += 1; x = random.randint(X0 + 1, X1 - 1); y = random.randint(Y0 + 2, Y1 - 2)
        far = x > SC(y)
        if far != (side == 'far') or G.get(x, y) != ',': continue
        if duskDist(x, y) > DUSK['startHalfWidth'] - 2: continue          # never within 2 of the dark's edge at the start
        if abs(x - SC(y)) < 2.5 or abs(y - 13.5) < 3: continue             # off the banks and the bridge's foot
        if any(abs(x - w['at'][0]) + abs(y - w['at'][1]) < 4 for w in wisps): continue
        if math.hypot(x, y) < 5: continue
        wisps.append({'at': [x, y], 'side': side, 'duskDist': round(duskDist(x, y), 1)}); got += 1
put(10, 'near')
put(10, 'far')
for w in wisps:
    w['sleepsAt'] = round(max(0, (DUSK['startHalfWidth'] - w['duskDist'])) / (DUSK['startHalfWidth'] - DUSK['endHalfWidth']) * DUSK['ticks'])
    G.set(*w['at'], 'w')
rows = G.rows()
out = {
 'about': 'The wayside fire (Arc 1 Part 2, run 5 and camp 1): a dead brazier at an old waystation by the road, day 1 after the yard. Maps thread, 1 Dec 2026. DRAFT, nothing seen by Ladi. Its own frame: x east, y south, the brazier\'s centre at (0, 0). The road runs north (from the yard) to south (to the city).',
 'feeling': 'weary and quiet; nothing chases him; the day going (runs v2, run 5)',
 'frame': {'x0': X0, 'x1': X1, 'y0': Y0, 'y1': Y1},
 'legend': {'.': 'the road and the old paving round the brazier: walkable, pale stones that hold the last light', ',': 'scrub off the road: walkable, darker earth and dry grass',
            'B': 'the wayside brazier, solid', 'S': 'a stub of the waystation\'s low wall, solid', 'r': 'a low rubble heap, solid', 'm': 'a milestone, solid',
            'w': 'a wisp\'s fixed spot (walkable; the wisp lies there)', '~': 'the stream beside the road: water (only a water light carries a wisp over it; he goes round)', 'b': 'the footbridge at the south end: the one way over, a long walk from the fire'},
 'rows': rows,
 'pieces': {'brazier': [0, 0], 'wallStubs': [[x, y] for y in range(Y0, Y1 + 1) for x in range(X0, X1 + 1) if G.get(x, y) == 'S'], 'rubble': rubble,
            'milestone': [[x, y] for y in range(Y0, Y1 + 1) for x in range(X0, X1 + 1) if G.get(x, y) == 'm'],
            'models': 'cold-brazier (low-one), yard-wall-stub (crew-yard), wreck-rubble (wreck); the milestone is new, a waist-high stone with the city\'s mark'},
 'dusk': DUSK,
 'stream': {'centre': 'x = 9 + 1.2 sin((y + 16) / 32 * 1.6 pi), 3 wide, east of the waystation', 'bridge': BRIDGE, 'note': 'runs v4 (Ladi: show that you have to walk round water). Half the lights are on the far bank. A pull at one from this side stops at the bank with the grey beam (R13); the way is the footbridge at the south end, and the far bank is dry ground to pull from in legs, down to the bridge and back. The far bank is also farthest from the road, so dusk takes it first.'},
 'wisps': wisps,
 'banksNeeded': 12,
 'pullReach': 4,
 'run5': {
   'arrive': {'path': [[round(cl(-16)), -16], [round(cl(-8)), -8], [round(cl(-1)), -1], [-3, 0]], 'note': 'the three walk in from the north on the road; Solenne stops at the brazier and sits; Fen sits by her; Rook\'s run starts when he reaches the rim at (-2, 0)'},
   'rook': [-2, 0], 'solenne': [3.4, 0.4], 'fen': [0.4, -2.4],
   'impatience': 'the first time he takes a wisp the long way round by the footbridge, she turns her head and watches the whole walk, one "..." bubble, then looks back at the dark (once a run, not on a retry; runs v4)',
   'solenneNote': 'she sits with her back to the brazier on the waystation side, facing east over the broken wall, keeping watch on the dark, and doesn\'t help (by choice)', 'fenNote': 'he sits near her and points at lights, silent',
   'nightshades': 'on the dusk edge, both sides of the road; they walk in with it and never cross lit ground (R1)',
   'lose': 'the glass runs out, or the nightshades reach him in the dark'},
 'camp1': {
   'light': 'the brazier lit, full; dusk is down to the paving',
   'seats': {'rook': [-2.6, 1.2], 'solenne': [2.2, 2.8], 'fen': [0.4, -2.4]},
   'facing': {'rook': 'the fire', 'fen': 'the fire', 'solenne': 'away: about 70 deg from east toward south (x 0.34, y 0.94), over the wall\'s south end to the stream and the dark, her back to the fire',
              'note': 'maps thread 5 Dec, story thread yes: moved so her glance at Rook is a small turn over her RIGHT shoulder (128 deg), not a full turn (172 deg). Fen at his run 5 place, out from between them. sketches/camp1-seats-1.png'},
   'beat': 'Rook says the creed\'s first three lines over the food; at the fourth he stops. Solenne, who has sat with her back to it all evening, turns round to look at the fire for the first time (a half turn on the spot, from facing south-south-east to facing north-west). Fen looks from one to the other.',
   'trigger': {'at': [-2.6, 1.2], 'kind': 'sit', 'note': 'Rook sits at his place to start camp 1 (the map carries it; no still)'}},
}
json.dump(out, open('wayside-fire.json', 'w'), indent=1)
for i, r in enumerate(rows): print('%4d|%s|' % (i + Y0, r))
print(len(wisps), 'wisps;', sorted(w['sleepsAt'] for w in wisps))
