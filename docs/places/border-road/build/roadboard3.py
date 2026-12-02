# python3 roadboard3.py OUTDIR : the border road, draft 3 (Ladi, 1 Dec 4:38 PM: "Fork sounds more interesting"): one trunk from the camp gate,
# a fork lamp, two branches round a fallen building that play differently, a join lamp, then the yard's apron. Writes board-fork-3.json,
# pieces-fork-3.json and sketches/border-road-fork-plan-3.png. Same frame as draft 2 (the brazier yard's: x east, y south).
import json, math, random, sys, os
from collections import deque
OUT = sys.argv[1]
X0, X1, Y0, Y1 = -17, 17, -57, -12
GATE_Y = -55
HALF = 2.5
cl = lambda y: 2.5 * math.sin((y - GATE_Y) / (-15 - GATE_Y) * 2 * math.pi)     # draft 2's S bend, used for the trunk to y -35 (where it is back to 0)
ss = lambda t: 0 if t <= 0 else 1 if t >= 1 else t * t * (3 - 2 * t)
WC, EC = -6.0, 7.0                                   # the two branches' centre lines
def branch(y, c):                                    # a branch's centre: out over y -35..-31, straight to -23, back in over -23..-18
    if y < -35 or y > -18: return None
    if y <= -31: return c * ss((y + 35) / 4)
    if y <= -23: return c
    return c * ss((-18 - y) / 5)
def road(x, y):
    if y <= -35 or y >= -18: return abs(x - (cl(y) if y <= -35 else 0)) <= HALF
    return abs(x - branch(y, WC)) <= HALF or abs(x - branch(y, EC)) <= HALF
g = {}
for y in range(Y0, Y1 + 1):
    for x in range(X0, X1 + 1):
        if y <= GATE_Y or y >= -11: g[x, y] = '#'
        elif road(x, y): g[x, y] = '.'
        else: g[x, y] = ','
for x in (-1, 0, 1): g[x, GATE_Y] = '.'
for y in range(-14, -11):
    for x in range(-3, 4): g[x, y] = '.'
# the fallen building between the branches: everything strictly between the two roads
for y in range(-34, -18):
    w, e = branch(y, WC), branch(y, EC)
    for x in range(X0, X1 + 1):
        if w + HALF < x < e - HALF and g[x, y] == ',': g[x, y] = 'B'
# the east branch's standing arcade wall at x 11, y -33..-21, with two gaps
for y in range(-33, -20):
    if y not in (-29, -25): g[11, y] = 'W'
posts = [
    {'id': 'L1', 'at': [4.9, -40.5], 'what': 'as draft 2'},
    {'id': 'L2', 'at': [0.5, -35.0], 'what': 'the fork lamp, on the fallen building\'s nose; full, it reaches both branches\' first posts'},
    {'id': 'W3', 'at': [-4.0, -30.0], 'branch': 'west', 'what': 'the old street'},
    {'id': 'W4', 'at': [-4.0, -23.5], 'branch': 'west'},
    {'id': 'E3', 'at': [5.0, -30.0], 'branch': 'east', 'what': 'the arcade'},
    {'id': 'E4', 'at': [5.0, -23.5], 'branch': 'east'},
    {'id': 'L5', 'at': [0.5, -18.5], 'what': 'the join lamp at the crossroads; full, it reaches the yard\'s lit apron'},
]
P = {p['id']: p for p in posts}
nexts = {'L1': ['L2'], 'L2': ['W3', 'E3'], 'W3': ['W4'], 'W4': ['L5'], 'E3': ['E4'], 'E4': ['L5'], 'L5': []}
for p in posts: g[round(p['at'][0]), round(p['at'][1])] = 'P'
walk = lambda t: g.get(t) == '.' or g.get(t) == ','
def near_road(q):
    best = None
    for dx in range(-3, 4):
        for dy in range(-3, 4):
            t = (round(q[0]) + dx, round(q[1]) + dy)
            if g.get(t) == '.':
                d = math.hypot(t[0] - q[0], t[1] - q[1])
                if best is None or d < best[0]: best = (d, t)
    return [best[1][0], best[1][1]]
for p in posts:
    x, y = p['at']; nx = nexts[p['id']]
    p['next'] = nx
    p['toNext'] = {n: round(math.hypot(P[n]['at'][0] - x, P[n]['at'][1] - y), 1) for n in nx} or {'apron': round(math.hypot(0 - x, -14 - y), 1)}
    if p['id'] == 'L2': p['fen'] = [0, -36]                                  # Fen waits at the fork, on the nose, for Rook's choice
    else:
        tx, ty = (P[nx[0]]['at'] if nx else [0, -13])
        d = math.hypot(tx - x, ty - y); k = min(5.5, d - 1) / d
        p['fen'] = near_road([x + (tx - x) * k, y + (ty - y) * k])
    side = 1 if x >= 0.6 else -1
    p['crew'] = {'pack': near_road([x - side * 1.5, y - 1]), 'tend': near_road([x - side * 1.2, y + 1.2]), 'outrider': near_road([x - side * 2.5, y])}
# dressing: rubble on the open west side, ruin stubs far out; the east side is the arcade wall and the dark past it
random.seed(31); pieces_rubble, pieces_stub = [], []
dpost = lambda x, y: min(math.hypot(x - p['at'][0], y - p['at'][1]) for p in posts)
for y in range(-53, -15, 2):
    for rep in range(3):
        x = random.randint(X0 + 1, X1 - 1); t = (x, y)
        if g.get(t) != ',': continue
        d = dpost(*t)
        if d > 11.5 and random.random() < 0.5: g[t] = 'S'; pieces_stub.append((x, y, random.randint(0, 359)))
        elif 4 < d <= 11.5 and random.random() < 0.15 and not (-30 <= y <= -22 and x < -9): g[t] = 'r'; pieces_rubble.append((x, y, random.randint(0, 359)))
for x, y in [(-15.8, -13.2), (-8.5, -13.6), (8.5, -13.8)]: g[round(x), round(y)] = 'S'
# checks: every post's spots on the road; everything reachable from the start; each post within 7.5 of the one before
start = (0, -51)
seen = {start}; q = deque([start])
while q:
    a = q.popleft()
    for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        b = (a[0] + d[0], a[1] + d[1])
        if b not in seen and walk(b): seen.add(b); q.append(b)
bad = []
for p in posts:
    for k in ('fen',): 
        t = tuple(round(v) for v in p[k])
        if g.get(t) != '.' or t not in seen: bad.append((p['id'], k, p[k]))
    for k, v in p['crew'].items():
        t = tuple(v)
        if t not in seen: bad.append((p['id'], 'crew.' + k, v))
    for n, dd in p['toNext'].items():
        if dd > 7.5: bad.append((p['id'], 'too far to', n, dd))
lit_edge = 7.5 - math.hypot(4.9 - 4.9, -40.5 + 48)
print('problems:', bad)
print('walkable', len(seen), 'of', sum(1 for v in g.values() if v in '.,'))
# light spill check: how much of the other branch's road a full branch post lights (light ignores walls in the engine)
def spill(pid, other):
    x, y = P[pid]['at']; n = 0
    for (tx, ty), c in g.items():
        if c == '.' and -31 <= ty <= -23 and (tx > 2 if other == 'east' else tx < -1) and math.hypot(tx - x, ty - y) <= 7.5: n += 1
    return n
for pid, o in (('W3', 'east'), ('W4', 'east'), ('E3', 'west'), ('E4', 'west')): print('spill', pid, '->', o, spill(pid, o), 'road tiles')
rows = [''.join(g[x, y] for x in range(X0, X1 + 1)) for y in range(Y0, Y1 + 1)]
out = {
 'about': 'The border road, draft 3: the fork (Ladi, 1 Dec 4:38 PM: "Fork sounds more interesting. Let\'s try starting over from the camp gate."). Maps thread, 2 Dec 2026. Same frame as draft 2 (the brazier yard\'s: x east, y south), same trunk, L1 and apron; from L2 on it is new. DRAFT for Ladi and the gameplay thread: the two branches\' feel and the choice rule are mine, the numbers are the gameplay thread\'s.',
 'frame': {'x0': X0, 'x1': X1, 'y0': Y0, 'y1': Y1},
 'legend': {'.': 'the road (floor-road.webp), walkable', ',': 'dark ground off the road (floor-yard.webp), walkable', 'P': 'a lamp post (path-lamp.glb), solid',
            'B': 'the fallen building between the branches: rubble and low broken walls, solid, about 1.5 high so it hides the other branch at the game camera\'s angle only in part',
            'W': 'the arcade wall on the east branch, about 3 high, solid, with two gaps (y -29 and -25)', 'r': 'a low rubble heap, solid', 'S': 'a ruin stub, solid', '#': 'not on this board'},
 'rows': rows,
 'start': {'rook': [0, -51], 'fen': [round(cl(-50) + 1, 1), -50]},
 'posts': posts,
 'fork': {
   'rule': 'DRAFT: L2 full reaches both W3 (6.7) and E3 (6.7). Fen waits at the fork on the nose. Rook chooses by banking the next light into either dark post, or by walking 3 tiles down a branch; Fen lights that one, and the other branch\'s posts stay dark for that try. Losing starts the whole road again from the camp gate (Ladi), so the other branch is there for the next try.',
   'west': 'the old street: open dark ground on its west side, so wisps lie close and plenty, and nightshades come from every side. Quicker, more exposed.',
   'east': 'the arcade: the standing wall on its east side shuts out half the dark, so nightshades come only from the west and ahead, through the two gaps, or round the ends; fewer wisps in reach, and those past the wall have to be pulled or pushed through a gap. Slower, safer.',
   'join': 'L5 at the crossroads where the branches meet; full, it reaches the yard\'s apron (4.5 away).',
 },
 'restart': 'Ladi, 1 Dec: losing starts over from the camp gate (draft 2\'s build reset only the newest lamp).',
 'crew': 'as draft 2: they follow one lamp behind and never leave lit ground, at the pack, tend and Outrider spots of the post behind the newest.',
 'lights': {'band': [5, 11]},
}
os.makedirs(OUT + '/sketches', exist_ok=True)
json.dump(out, open(OUT + '/board-fork-3.json', 'w'), indent=1)
PC = [{'m': 'path-lamp', 'at': p['at'], 'id': p['id']} for p in posts]
PC += [{'m': 'path-lamp', 'at': [x, GATE_Y + 0.6], 'id': 'L0 camp gate', 'lit': True} for x in (-2.2, 2.2)]
PC += [{'m': 'wreck-rubble', 'at': [x, y], 'yaw': a} for x, y, a in pieces_rubble]
PC += [{'m': 'yard-wall-stub', 'at': [x, y], 'yaw': a} for x, y, a in pieces_stub]
PC += [{'m': 'fallen-building', 'what': 'the B tiles, to be modelled: low broken walls and heaped stone, a doorway or two, nothing over 1.5 m'}, {'m': 'arcade-wall', 'what': 'the W tiles, to be modelled: a run of old arches about 3 m high, two of them open (y -29, -25)'}]
json.dump({'about': 'Pieces of the border road, draft 3 (same models as draft 2, plus two to model).', 'pieces': PC}, open(OUT + '/pieces-fork-3.json', 'w'), indent=1)
# the plan
from PIL import Image, ImageDraw, ImageFont
T = 18; F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 13); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13); FT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 19)
W, H = (X1 - X0 + 1) * T, (Y1 - Y0 + 1) * T; side = 420
im = Image.new('RGB', (W + side, H + 40), (250, 247, 240)); d = ImageDraw.Draw(im)
X = lambda x: (x - X0 + 0.5) * T; Y = lambda y: (y - Y0 + 0.5) * T + 40
C = {'.': (232, 222, 198), ',': (120, 112, 100), 'P': (255, 200, 90), 'B': (150, 120, 95), 'W': (90, 70, 60), 'r': (160, 140, 110), 'S': (160, 140, 110), '#': (70, 62, 55)}
for (x, y), c in g.items(): d.rectangle([X(x) - T / 2, Y(y) - T / 2, X(x) + T / 2 - 1, Y(y) + T / 2 - 1], fill=C[c])
for p in posts:
    x, y = p['at']; d.ellipse([X(x) - 7.5 * T, Y(y) - 7.5 * T, X(x) + 7.5 * T, Y(y) + 7.5 * T], outline=(240, 180, 70), width=1)
for p in posts:
    x, y = p['at']; col = (60, 120, 200) if p.get('branch') == 'west' else (200, 80, 60) if p.get('branch') == 'east' else (220, 150, 30)
    d.ellipse([X(x) - 8, Y(y) - 8, X(x) + 8, Y(y) + 8], fill=col, outline='white', width=2); d.text((X(x) + 11, Y(y)), p['id'], font=F, fill=(20, 15, 10), anchor='lm')
    fx, fy = p['fen']; d.rectangle([X(fx) - 4, Y(fy) - 4, X(fx) + 4, Y(fy) + 4], fill=(120, 60, 160))
d.ellipse([X(0) - 6, Y(-51) - 6, X(0) + 6, Y(-51) + 6], fill=(30, 140, 70)); d.text((X(0) + 9, Y(-51)), 'start', font=F, fill='white', anchor='lm')
d.text((8, 8), 'The border road, draft 3: the fork', font=FT, fill=(30, 25, 20))
notes = ['Trunk, L1 and the yard apron as draft 2. From L2 the road forks round a fallen building (B) and meets again at L5.',
 'L2, the fork lamp: full, it reaches W3 and E3. Fen waits at the nose (purple squares are Fen\'s stops). Rook picks a branch by banking into its dark post or walking down it; the other stays dark that try.',
 'WEST (blue), the old street: open dark on its west side. Wisps close and many; nightshades from every side. Quicker, more exposed.',
 'EAST (red), the arcade: a 3 m wall of old arches (W) shuts out the east dark except two gaps. Nightshades only from the west, ahead and the gaps; fewer wisps, some to be pulled through a gap. Slower, safer.',
 'L5, the join lamp at the crossroads: full, it reaches the yard\'s apron.',
 'Losing starts over from the camp gate (Ladi), so the other branch is there next try.',
 'Rings: each post\'s full light (7.5). Five lamps a run, was four.']
ly = 48
for n in notes:
    line = ''; 
    for w in n.split():
        if d.textlength(line + ' ' + w, font=FS) > side - 24: d.text((W + 12, ly), line, font=FS, fill=(40, 35, 30)); ly += 17; line = w
        else: line = (line + ' ' + w).strip()
    d.text((W + 12, ly), line, font=FS, fill=(40, 35, 30)); ly += 25
im.save(OUT + '/sketches/border-road-fork-plan-3.png')
for i, r in enumerate(rows): print('%4d|%s|' % (i + Y0, r))
