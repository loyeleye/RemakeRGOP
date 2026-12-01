# python3 roadboard.py : the border road (draft 2) as game data -> border-road/build/board.json, pieces.json; and a preview scene
import json, math, random, os
R = '/mnt/project-files/sogni/lanternfall/production/places/border-road/'
X0, X1, Y0, Y1 = -17, 17, -57, -12
GATE_Y, CAMP_LIT, END_Y = -55, -48, -15          # camp wall line; the camp's lit border reaches y -48; the yard's apron edge
cl = lambda y: 2.5 * math.sin((y - GATE_Y) / (END_Y - GATE_Y) * 2 * math.pi)   # the road's centre, an S bend
HALF = 2.5
posts = []                                           # L1..L4: on the road's east edge, each exactly 7 from the last (so 7.5 covers the next)
y = -40.5
while len(posts) < 4:
    if posts:
        x0, y0 = posts[-1]['at']; y = y0
        while math.hypot(cl(y) + HALF + 0.5 - x0, y - y0) < 7: y += 0.05
    posts.append({'id': f'L{len(posts) + 1}', 'at': [round(cl(y) + HALF + 0.5, 1), round(y, 1)], 'side': 'east'})
LIT = {'fenLights': 3, 'full': 7.5, 'banksPerLamp': 'a dial, 2 or 3 (gameplay thread: 2 for now): 3, 5.25, 7.5 or 3, 4.5, 6, 7.5'}
def fen_spot(i):
    p = posts[i]; nx = posts[i + 1]['at'] if i + 1 < len(posts) else [0, -12]
    # on the road's far edge from the post, on the next post's side, 2 tiles inside the full light (7.5 - 2 = 5.5 from the post)
    side = 1 if p['side'] == 'east' else -1
    best = None
    for t in [p['at'][1] + 0.1 * j for j in range(0, 80)]:
        q = [cl(t) - side * (HALF - 0.5), t]; dd = math.hypot(q[0] - p['at'][0], q[1] - p['at'][1])
        if abs(dd - 5.5) < 0.15: best = [round(q[0], 1), round(q[1], 1)]   # keep the last: the farthest toward the next post
    return best
for i, p in enumerate(posts):
    p['fen'] = fen_spot(i)
    s = 1 if p['side'] == 'east' else -1; x, y = p['at']
    p['toNext'] = round(math.hypot(posts[i + 1]['at'][0] - x, posts[i + 1]['at'][1] - y), 1) if i + 1 < len(posts) else None
    p['crew'] = {'pack': [round(x - s * 1.5, 1), round(y - 1, 1)], 'tend': [round(x - s * 1.2, 1), round(y + 1.2, 1)], 'outrider': [round(cl(y), 1), y]}
fen0 = [round(cl(-50) + 1, 1), -50]
g = {}
for y in range(Y0, Y1 + 1):
    for x in range(X0, X1 + 1):
        if y <= GATE_Y: g[x, y] = '#'                                    # the camp (not built: a sketch only) and its wall
        elif y >= -11: g[x, y] = '#'
        elif abs(x - cl(y)) <= HALF: g[x, y] = '.'
        else: g[x, y] = ','
for x in (-1, 0, 1): g[x, GATE_Y] = '.'                                   # the camp gate
for y in range(-14, -11):                                                 # the yard's lit apron, as built
    for x in range(-3, 4): g[x, y] = '.'
for x in range(X0, X1 + 1):                                               # the yard's north wall at y -11 is '#'; past the apron the yard's ruin stubs stand
    pass
for p in posts: g[round(p['at'][0]), round(p['at'][1])] = 'P'
# ruin pieces: low rubble sparse within 11 of a post (never on a straight line from the post into its light band... keep few), stubs only past 11
random.seed(12); rubble, stubs = [], []
def dpost(x, y): return min(math.hypot(x - p['at'][0], y - p['at'][1]) for p in posts)
for y in range(-53, -15, 2):
  for side in (-1, 1):
    for rep in range(2):
        x = cl(y) + side * (HALF + 1.5 + random.random() * 13)
        if not (X0 + 1 <= x <= X1 - 1): continue
        t = (round(x), y)
        if g.get(t) != ',': continue
        d = dpost(*t)
        if d > 11.5 and random.random() < 0.6: stubs.append((t[0], t[1], random.randint(0, 359))); g[t] = 'S'
        elif 4 < d <= 11.5 and random.random() < 0.18: rubble.append((t[0], t[1], random.randint(0, 359))); g[t] = 'r'
for x, y in [(-15.8, -13.2), (-8.5, -13.6), (8.5, -13.8)]:   # the yard's own ruin pieces past its north wall (already placed by yard-dress)
    g[round(x), round(y)] = 'S'
rows = [''.join(g[x, y] for x in range(X0, X1 + 1)) for y in range(Y0, Y1 + 1)]
for p in posts:
    for k in ('fen',): assert g.get(tuple(round(v) for v in p[k])) in ('.',), (p['id'], p[k])
out = {
 'about': 'The border road (Arc 1 Part 2, the first crew run), draft 2: maps thread with the gameplay thread\'s numbers, 29 Nov 2026. In the brazier yard\'s own frame (x east, y south from its brazier), so it joins the built yard at its north gate with no offset. All DRAFT: the gameplay thread tests it with bots before the numbers are trusted.',
 'frame': {'x0': X0, 'x1': X1, 'y0': Y0, 'y1': Y1},
 'legend': {'.': 'the road: old worn street stones (floor-road.webp), walkable; also the camp gate and the yard\'s apron', ',': 'dark ground off the road (the yard\'s earth floor, floor-yard.webp), walkable',
            'P': 'a lamp post (path-lamp.glb), solid', 'r': 'a low rubble heap (wreck-rubble.glb), solid', 'S': 'a ruin stub (yard-wall-stub.glb), solid, only past 11 from any post',
            '#': 'not on this board: the camp (north, a sketch only until Ladi rules) and the yard (south, as built)'},
 'rows': rows,
 'start': {'rook': [0, -51], 'fen': fen0, 'light': 'the camp\'s lit border: everything from the camp gate to y -48 is lit at the start'},
 'lampLight': {**LIT, 'note': 'radius in tiles. Only the 3 when Fen lights it and the full 7.5 are fixed; the steps between are the gameplay thread\'s dial. At 7.5 it covers the next post, which is Fen\'s cue'},
 'posts': posts,
 'lights': {'band': [5, 11], 'note': 'the wisps Rook needs lie 5 to 11 tiles from the newest post; past that, pure dark with no lights for the nightshades to come from'},
 'nightshades': {'where': 'thick in the dark: anywhere off lit ground, most of all the outer band past 11 from the newest post', 'rule': 'fingers stop at the light\'s edge (Ladi)'},
 'crew': 'they follow behind the light and never leave lit ground. When post n is newest they stand at post n-1: one at its pack spot, one at its tend spot, Outrider on the road\'s centre line. Two of them pull badly from inside the light.',
 'end': 'L4 at full light (7.5) reaches the yard\'s lit apron at y -14 to -12 and its gate',
 'open': ['a fork with a choice of lamp (Ladi)', 'what happens to the lamps if Rook is lost (Ladi)', 'whether the camp is its own place (Ladi, via the story thread)'],
}
json.dump(out, open(R + 'build/board.json', 'w'), indent=1)
P = [{'m': 'path-lamp', 'at': p['at'], 'id': p['id']} for p in posts]
P += [{'m': 'path-lamp', 'at': [x, GATE_Y + 0.6], 'id': 'L0 camp gate', 'lit': True} for x in (-2.2, 2.2)]
P += [{'m': 'wreck-rubble', 'at': [x, y], 'yaw': a} for x, y, a in rubble]
P += [{'m': 'yard-wall-stub', 'at': [x, y], 'yaw': a} for x, y, a in stubs]
json.dump({'about': 'Pieces of the border road: at = board (x east, y south), yaw in degrees (three.js rotation.y). path-lamp is low-one/path-lamp.glb (its lantern hangs at about +0.25 x, 1.35 up); wreck-rubble is in wreck.pack.json; yard-wall-stub in crew-yard.pack.json.', 'pieces': P}, open(R + 'build/pieces.json', 'w'), indent=1)
for p in posts: print(p)
print(len(rubble), 'rubble', len(stubs), 'stubs')
for i, r in enumerate(rows): print('%4d|%s|' % (i + Y0, r))
