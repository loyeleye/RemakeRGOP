# python3 culvert.py : the ruined culvert (run 6, then camp 2) -> culvert.json. Maps thread, 1 Dec 2026. DRAFT, 0 Spark.
import json, math, random
from p2lib import Grid
X0, X1, Y0, Y1 = -18, 18, -17, 15
G = Grid(X0, X1, Y0, Y1, '.')
# the road's embankment across the north: solid, the road on top (off this board)
G.rect(X0, X1, Y0, -13, 'E')
# the outfall basin's ruined walls: west, south, east
G.rect(X0, X0, -12, Y1, '#'); G.rect(X0, X1, Y1, Y1, '#'); G.rect(X1, X1, -12, Y1, '#')
# the stream: out of the culvert's tunnel (north-west), round the basin, into the drain grate in the east wall
pts = [(-12, -17), (-12, -9), (-9.5, -3), (-5, 2), (0, 4.5), (6, 5), (12, 5), (18, 4.5)]
def seg_d(px, py):
    best = 9e9
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        vx, vy = bx - ax, by - ay; L = vx * vx + vy * vy
        u = max(0, min(1, ((px - ax) * vx + (py - ay) * vy) / L)); qx, qy = ax + u * vx, ay + u * vy
        best = min(best, math.hypot(px - qx, py - qy))
    return best
for y in range(Y0, Y1 + 1):
    for x in range(X0, X1 + 1):
        if seg_d(x, y) <= 1.6 and G.get(x, y) != '#': G.set(x, y, '~')
# the culvert's tunnel through the embankment: 2 of water on the west, a dry ledge 5 wide on the east. Exit A.
G.rect(-12, -11, Y0, -13, '~'); G.rect(-10, -4, Y0, -13, ',')
# the tunnel's mouth: a stone apron in front of it
# the fallen arch: a collapsed span of an older arch lying across the stream, 5 wide. The one dry way over.
ARCH = [(x, y) for x in range(-2, 3) for y in range(2, 8) if G.get(x, y) == '~']
for x, y in ARCH: G.set(x, y, 'a')
# exit B: a breach in the south wall, 5 wide, to the gully
G.rect(9, 13, Y1, Y1, ',')
# the drain grate where the stream leaves: solid, water can't be walked
G.set(X1, 3, 'g'); G.set(X1, 4, 'g'); G.set(X1, 5, 'g'); G.set(X1, 6, 'g')
# the brazier on the culvert's old stone apron, north bank
BC = (6, -6)
G.rect(BC[0] - 1, BC[0] + 1, BC[1] - 1, BC[1] + 1, 'B')
# ruin on the basin floor: the old culvert's fallen blocks (solid), and reeds by the tunnel mouth (walkable, Fen's patch)
blocks = [(-15, -8), (-15, 6), (-14, 12), (-6, 13), (15, -1), (12, -10), (1, -11), (16, 12), (-16, -2)]
for b in blocks: G.set(*b, 'o')
# the old apron's broken parapet: low wall on the brazier's north and east, so the fire reads as a place to keep the boy
for t in [(4, -9), (5, -9), (6, -9), (8, -9), (9, -8), (9, -7)]: G.set(*t, 'S')
REEDS = [(x, y) for x in range(-9, -3) for y in range(-10, -5) if G.get(x, y) == '.']
for t in REEDS: G.set(*t, '"')
random.seed(66)
wisps = []
def put(n, region, tag):
    tries = 0; got = 0
    while got < n and tries < 5000:
        tries += 1; x = random.randint(X0 + 1, X1 - 1); y = random.randint(-12, Y1 - 1)
        if not region(x, y) or G.get(x, y) not in '.,"': continue
        if any(abs(x - w['at'][0]) + abs(y - w['at'][1]) < 4 for w in wisps): continue
        if math.hypot(x - BC[0], y - BC[1]) < 5: continue
        if seg_d(x, y) < 2.6: continue
        wisps.append({'at': [x, y], 'bank': tag}); got += 1
north = lambda x, y: (y < 4.5 - (x + 2) * 0.0 and ((x >= -9 and y < (x + 9) * 0.55 - 3.5 + 3) or y < -5))
def side(x, y):  # which side of the stream: north (brazier side) or south (far side)
    # the stream's polyline divides the basin; take the nearest segment's cross product
    best = None
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        vx, vy = bx - ax, by - ay; L = vx * vx + vy * vy
        u = max(0, min(1, ((x - ax) * vx + (y - ay) * vy) / L)); qx, qy = ax + u * vx, ay + u * vy; d = math.hypot(x - qx, y - qy)
        if best is None or d < best[0]: best = (d, vx * (y - ay) - vy * (x - ax))
    return 'north' if best[1] < 0 else 'south'
put(4, lambda x, y: side(x, y) == 'north' and (x, y) in REEDS, 'north: Fen\'s patch, the reeds by the tunnel mouth')
put(3, lambda x, y: side(x, y) == 'north' and (x, y) not in REEDS, 'north')
put(12, lambda x, y: side(x, y) == 'south', 'south: the far bank, over the fallen arch')
# Solenne's sweep (gameplay thread, from Ladi in the story thread, 1 Dec): just before the offspring comes she pulls a cluster
# of lights from the far bank over the stream into the brazier in one go. The cluster sits in a pocket on the far bank by the
# drain grate, walled off on the west by the stream's bite at its head and a ruined spur of the culvert's old wing wall (fallen blocks, solid; rock stops a
# pull), open only at its south-east corner. So Rook can see it from the fire but can't get near it quickly; the straight
# line from it to the fire runs over the water and nothing else. Placed after the other spots so they stay where they were.
SPUR = [(15, y) for y in range(8, 14)] + [(16, 13)]
for t in SPUR: G.set(*t, 'o')
G.set(15, 7, '~')   # the stream bites into the bank at the spur's head, so the pocket's north-west corner is water, not a way in
CLUSTER = [(16, 7), (17, 7), (16, 8), (17, 8)]
for t in CLUSTER: wisps.append({'at': list(t), 'bank': 'south: the far-bank cluster, Solenne\'s sweep (hers, not his)', 'cluster': True})
for w in wisps: G.set(*w['at'], 'w')
rows = G.rows()
out = {
 'about': 'The ruined culvert (Arc 1 Part 2, run 6 and camp 2): the outfall basin of an old culvert under the road, day 2. Maps thread, 1 Dec 2026. DRAFT, nothing seen by Ladi. Its own frame: x east, y south. The road runs along the embankment on the north edge.',
 'feeling': 'protective: the first time he keeps someone else safe (runs v2, run 6)',
 'frame': {'x0': X0, 'x1': X1, 'y0': Y0, 'y1': Y1},
 'legend': {'.': 'the basin floor, old stone flags with silt: walkable', ',': 'the two exits\' ground (the tunnel ledge and the gully breach): walkable, the darkest ground', '"': 'reeds by the tunnel mouth: walkable (Fen\'s patch)',
            '~': 'the stream: water, the one water rule (only a water light carries a wisp over it; nobody walks it)', 'a': 'the fallen arch lying across the stream: walkable, the one dry way over, 5 wide',
            'B': 'the brazier on the culvert\'s old apron, solid', 'S': 'the apron\'s broken parapet, low, solid', 'o': 'a fallen block of the culvert, solid', 'E': 'the road\'s embankment, solid', '#': 'the basin\'s ruined wall, solid', 'g': 'the drain grate, solid',
            'w': 'a wisp\'s fixed spot (walkable)'},
 'rows': rows,
 'stream': {'line': pts, 'halfWidth': 1.6},
 'brazier': list(BC),
 'exits': {'A': {'name': 'the culvert tunnel', 'tiles': [[x, Y0] for x in range(-10, -3)], 'note': 'a dry ledge 7 wide (so the 5-wide body can turn out of it) beside the water, under the road; opens onto the north bank by the reeds'},
           'B': {'name': 'the gully breach', 'tiles': [[x, Y1] for x in range(9, 14)], 'note': 'a gap 5 wide in the south wall; opens onto the far bank'}},
 'arch': {'tiles': [list(t) for t in ARCH], 'note': 'the only dry crossing. Lights from the far bank stop at the bank when pulled (R13), so they come over the arch. The offspring (5 across) fits over it too (R28).'},
 'wisps': wisps,
 'cluster': {'tiles': [list(t) for t in CLUSTER], 'spur': [list(t) for t in SPUR], 'lights': 4, 'always': True,
             'note': 'Solenne\'s sweep: these four always spawn (behind water, every round), and just before the offspring comes she pulls all four over the stream into the brazier in one go, along the straight clear line to the fire. The spur (fallen blocks, solid) walls the pocket off on the west and south; the way in is the gap at its south-east corner, by the grate wall, the long way round over the arch. Rook can see them from the fire, but they are hers to bring'},
 'banksNeeded': 12, 'pullReach': 4,
 'fen': {'patch': [list(t) for t in REEDS], 'route': [[-6, -8], [-3, -7], [1, -6], [4, -6]],
         'note': 'Fen gathers from the reeds by the tunnel mouth and carries one lit light at a time to the brazier\'s west rim, slowly. His patch is the nearest ground to exit A, so the boy works where the dark comes in, and the player feels it'},
 'run6': {'rook': [7, -8], 'solenne': [8.4, -3.6], 'fen': [4, -7.5],
          'solenneNote': 'she sits at the brazier\'s south-east rim and doesn\'t help, until it reaches the boy',
          'offspring': 'comes in by exit A or exit B, one picked at random each round, with a sound at that exit a few ticks before it arrives (gameplay thread, draft). By A it is on the boy\'s ground at once; by B it has to come over the arch, and so does Rook on his way back',
          'nightshades': {'zones': [{'name': 'exit A, the tunnel', 'tiles': [[-10, -17], [-4, -13]]}, {'name': 'exit B, the gully breach', 'tiles': [[9, 13], [13, 15]]}, {'name': 'the far bank\'s south-west corner', 'tiles': [[-17, 9], [-11, 14]]}], 'rule': 'they stand in these and wherever else is dark; never on lit ground (R1)'},
          'lose': 'it reaches Rook, or Fen (her save is the failure), or the glass runs out'},
 'camp2': {'light': 'the brazier lit, full; the exits dark',
           'seats': {'rook': [3.6, -4.2], 'fen': [6, -3.4], 'solenneAt': [10.6, -5], 'solenneStep': [8.6, -5]},
           'beat': 'Fen stands from his seat to say the creed\'s three lines, stops where Rook stopped, then sits; "I\'m Fen, by the way". Solenne moves one step nearer the fire, from solenneAt to solenneStep, on his last line.',
           'trigger': {'at': [3.6, -4.2], 'kind': 'sit'}},
}
json.dump(out, open('culvert.json', 'w'), indent=1)
for i, r in enumerate(rows): print('%4d|%s|' % (i + Y0, r))
print(len(wisps), 'wisps', [w['bank'][:5] for w in wisps])
