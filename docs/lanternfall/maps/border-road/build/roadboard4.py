# python3 roadboard4.py OUTDIR : the border road, draft 4 (v4, Ladi 5 Dec 1:50 AM: "make the border road fork more of a puzzle /
# miniature maze"): from L2 the road is a small maze of streets through fallen buildings, 17 posts, seven routes (the straight
# one of 8 lamps, the long way of 9 through the east alley, five dead ends, two with coin). Writes board-fork-4.json and
# sketches/border-road-maze-plan-4.png. Same frame orientation as drafts 2 and 3 (the brazier yard's: x east, y south),
# widened west and east; the camp gate and the yard's apron are where they were.
import json, math, sys, os
from collections import deque
OUT = sys.argv[1]
X0, X1, Y0, Y1 = -26, 19, -57, -12
GATE_Y = -55
P = {
 'L1': (0, -49), 'L2': (0, -42.5),
 'A3': (6.5, -42.5), 'A4': (13, -42.5), 'A4b': (10.5, -37.5),
 'S3': (-6.5, -42.5), 'S4': (-11, -37.5),
 'B5w': (-17.5, -37.5),
 'S5': (-10, -31), 'S6': (-5.5, -26),
 'B5e': (-4.5, -36), 'B6e': (0, -30.5),
 'C7': (-12, -24.5), 'C8': (-18.5, -21.5),
 'S7': (-3.5, -20.5), 'L8': (-1, -15), 'D8': (3, -21),
}
# streets: (from, to, width). Main streets 4, alleys and lanes 3.
E = [('L1', 'L2', 4), ('L2', 'A3', 4), ('A3', 'A4', 4), ('A3', 'A4b', 3), ('L2', 'S3', 4), ('S3', 'S4', 4), ('S4', 'B5w', 3), ('S4', 'S5', 4),
     ('S5', 'S6', 4), ('S4', 'B5e', 3), ('B5e', 'B6e', 3), ('B6e', 'S6', 3), ('S6', 'C7', 3), ('C7', 'C8', 3), ('S6', 'S7', 4), ('S7', 'L8', 4), ('S7', 'D8', 3)]
# each dead end runs on past its last post to its blockage
ENDS = {'A4': ((16.5, -42.5), 4, 'a fallen arch across the arcade, stone to the roof'),
        'A4b': ((13, -34.5), 3, 'a cart on its side and the house front fallen over it'),
        'B5w': ((-21, -37.5), 3, 'the lane ends at a dry well, the houses round it fallen in'),
        'C8': ((-22, -20), 3, 'the street breaks off: a drop to the low ground, a long way down in the dark'),
        'D8': ((6.5, -21), 3, 'a wall of fallen floors, the yard\'s glow showing over it')}
COIN = {'A4': (15, -42.5), 'C8': (-20.5, -20.5)}
STRAIGHT = ['L1', 'L2', 'S3', 'S4', 'S5', 'S6', 'S7', 'L8']
LONG = ['L1', 'L2', 'S3', 'S4', 'B5e', 'B6e', 'S6', 'S7', 'L8']
DEAD = {'A3', 'A4', 'A4b', 'B5w', 'C7', 'C8', 'D8'}           # posts on dead-end branches only
SQUARE = ('S4', 3.5)                                         # fork B is a small square
def pd(pt, a, b):
    ax, ay = a; bx, by = b; px, py = pt; dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.dist(pt, (ax + t * dx, ay + t * dy))
segs = [(P[a], P[b], w) for a, b, w in E] + [(P[k], v[0], v[1]) for k, v in ENDS.items()]
segs += [((0, GATE_Y), P['L1'], 4), (P['L8'], (0, -12), 4)]
g = {}
for y in range(Y0, Y1 + 1):
    for x in range(X0, X1 + 1):
        if y <= GATE_Y or y >= -11: g[x, y] = '#'; continue
        c = 'B'
        if any(pd((x, y), a, b) <= w / 2 for a, b, w in segs) or math.dist((x, y), P[SQUARE[0]]) <= SQUARE[1]: c = '.'
        g[x, y] = c
for x in (-1, 0, 1): g[x, GATE_Y] = '.'
for y in range(-14, -11):
    for x in range(-3, 4): g[x, y] = '.'                    # the yard's apron, as drafts 2 and 3
# the blockages: the end tile of each dead end and its neighbours across the street, solid
for k, (e, w, what) in ENDS.items():
    a = P[k]; ux, uy = (e[0] - a[0]) / math.dist(a, e), (e[1] - a[1]) / math.dist(a, e)
    for along in (0, 0.7, 1.4):
        for across in (-2, -1, 0, 1, 2):
            t = (round(e[0] + ux * along - uy * across), round(e[1] + uy * along + ux * across))
            if t in g and g[t] == '.': g[t] = 'w' if k == 'B5w' and across == 0 and along == 0 else 'v' if k == 'C8' else 'x'
# the trunk keeps drafts 2 and 3's open dark ground either side, up to where the fallen buildings begin
for (x, y), c in list(g.items()):
    if c == 'B' and GATE_Y < y <= -46: g[x, y] = ','
    # and the last stretch below S7, so L8's band has dark ground for lights (gameplay, 5 Dec)
    if c == 'B' and -17 <= y <= -12 and -10 <= x <= 9: g[x, y] = ','
for k, (x, y) in P.items(): g[round(x), round(y)] = 'P'
walk = lambda t: g.get(t) in ('.', ',')
nexts = {k: [] for k in P}; parents = {k: [] for k in P}; width = {}
for a, b, w in E: nexts[a].append(b); parents[b].append(a); width[a, b] = w
def street(a, b):
    """The street from a to b: tile centres along its middle at one-tile steps, from just past a to b (for 'walk 3 tiles down it')."""
    (ax, ay), (bx, by) = P[a], P[b]; n = int(math.dist(P[a], P[b])); out = []
    for i in range(1, n + 1):
        t = (round(ax + (bx - ax) * i / math.dist(P[a], P[b])), round(ay + (by - ay) * i / math.dist(P[a], P[b])))
        if walk(t) and list(t) not in out: out.append(list(t))
    return out
def near_road(q, avoid=()):
    best = None
    for dx in range(-3, 4):
        for dy in range(-3, 4):
            t = (round(q[0]) + dx, round(q[1]) + dy)
            if walk(t) and t not in avoid:
                d = math.hypot(t[0] - q[0], t[1] - q[1])
                if best is None or d < best[0]: best = (d, t)
    return [best[1][0], best[1][1]]
def toward(a, b, k):
    (ax, ay), (bx, by) = a, b; d = math.dist(a, b); return (ax + (bx - ax) * k / d, ay + (by - ay) * k / d)
posts = []
for k, (x, y) in P.items():
    p = {'id': k, 'at': [x, y], 'parents': parents[k], 'next': nexts[k]}
    p['toNext'] = {n: round(math.dist(P[k], P[n]), 1) for n in nexts[k]} or ({'apron': round(math.dist(P[k], (0, -13)), 1)} if k == 'L8' else {})
    p['street'] = {par: street(par, k) for par in parents[k]}          # the street(s) leading to it, from each parent
    if k in STRAIGHT: p['route'] = 'straight' + (' (and the long way)' if k in LONG else '')
    elif k in LONG: p['route'] = 'the long way'
    else: p['route'] = 'dead end'
    # Fen: at a fork (two or more ways on) he waits by the post; on a plain run he walks 5.5 on toward the next; at a dead end
    # he turns back to the nearest fork behind (turnBack) and waits at its spot.
    if len(nexts[k]) >= 2: p['fen'] = near_road(toward(P[k], P[parents[k][0]] if parents[k] else (0, -51), 1.5)); p['fork'] = True
    elif nexts[k]:
        n = nexts[k][0]; p['fen'] = near_road(toward(P[k], P[n], min(5.5, math.dist(P[k], P[n]) - 1)))
    elif k == 'L8': p['fen'] = [0, -13]
    else:
        q = k
        while q and len(nexts[q]) < 2: q = parents[q][0] if parents[q] else None
        p['turnBack'] = q
    back = P[parents[k][0]] if parents[k] else (0, -51)
    bx, by = toward(P[k], back, 1.6); sx, sy = -(back[1] - y), (back[0] - x); n = math.hypot(sx, sy) or 1; sx, sy = sx / n, sy / n
    p['crew'] = {'pack': near_road((bx + sx, by + sy)), 'tend': near_road((bx - sx, by - sy)), 'outrider': near_road(toward(P[k], back, 3))}
    if k in ENDS: p['deadEnd'] = {'blockage': [round(ENDS[k][0][0]), round(ENDS[k][0][1])], 'what': ENDS[k][2]}
    if k in COIN: p['coin'] = list(COIN[k])
    p['clue'] = 'chalk' if k in STRAIGHT else 'bent' if k in DEAD else 'plain'
    posts.append(p)
for p in posts:
    if 'turnBack' in p:
        f = next(q for q in posts if q['id'] == p['turnBack']); p['fen'] = f['fen']
# checks
start = (0, -51); seen = {start}; q = deque([start])
while q:
    a = q.popleft()
    for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        b = (a[0] + d[0], a[1] + d[1])
        if b not in seen and walk(b): seen.add(b); q.append(b)
bad = []
for p in posts:
    for key in ('fen',):
        if tuple(p[key]) not in seen: bad.append((p['id'], key, p[key]))
    for key, v in p['crew'].items():
        if tuple(v) not in seen: bad.append((p['id'], 'crew.' + key, v))
    for n, dd in p['toNext'].items():
        if dd > 7.5: bad.append((p['id'], 'too far to', n, dd))
    for par, tiles in p['street'].items():
        if len(tiles) < 3: bad.append((p['id'], 'street from', par, 'short', tiles))
    if 'coin' in p and tuple(round(v) for v in p['coin']) not in seen: bad.append((p['id'], 'coin off the street'))
for k, (e, w, what) in ENDS.items():
    for pid, pp in P.items():
        if pid != k and math.dist(e, pp) <= 7.5: bad.append((k, 'blockage seen from', pid))
    if math.dist(e, P[k]) > 7.5 + 2: bad.append((k, 'blockage past its own light'))
if (0, -13) not in seen: bad.append('apron not reached')
for t, c in list(g.items()):
    if c in '.,' and t not in seen: g[t] = 'B'
band = [t for t, c in g.items() if c == ',' and 5 <= math.dist(t, P['L8']) <= 11 and all(math.dist(t, P[o]) > 8.5 for o in P if o != 'L8')]
print('L8 band dark tiles', len(band))
print('problems:', bad)
print('walkable', len(seen), 'of', sum(1 for v in g.values() if v in '.,'))
rows = [''.join(g[x, y] for x in range(X0, X1 + 1)) for y in range(Y0, Y1 + 1)]
ruts = sorted({tuple(t) for a, b in zip(STRAIGHT, STRAIGHT[1:]) for t in street(a, b)})
out = {
 'about': 'The border road, draft 4: the fork becomes a small maze (Ladi, 5 Dec 1:50 AM: "make the border road fork more of a puzzle / miniature maze", the gameplay thread\'s v4 in docs/lanternfall/part2-border-run-v2.md). Maps thread, 5 Dec 2026. The camp gate, the trunk to L1 and the yard\'s apron are where they were; from L2 on it is new, and the board is wider (x -26 to 19). DRAFT for Ladi, gameplay and the build.',
 'frame': {'x0': X0, 'x1': X1, 'y0': Y0, 'y1': Y1},
 'legend': {'.': 'a street (floor-road.webp), walkable', ',': 'dark open ground beside the trunk, as drafts 2 and 3, walkable', 'P': 'a lamp post, solid (clue: chalk, plain or bent, per post)',
            'B': 'fallen buildings between the streets: broken walls and heaped stone, solid, 2 to 3 high, so a street round the corner stays dark and hidden',
            'x': 'a blockage at a dead end, solid', 'w': 'the dry well at the west lane\'s end, solid', 'v': 'the drop at C8\'s end: the street broken off over the low ground, not walkable', '#': 'not on this board'},
 'rows': rows,
 'start': {'rook': [0, -51], 'fen': [1.5, -50]},
 'posts': posts,
 'routes': {'straight': STRAIGHT, 'long': LONG, 'deadEnds': [['L2', 'A3', 'A4'], ['L2', 'A3', 'A4b'], ['S4', 'B5w'], ['S6', 'C7', 'C8'], ['S7', 'D8']]},
 'clues': {'chalk': 'the crew\'s chalk mark on the straight route\'s posts, seen only in a lamp\'s light up close',
           'ruts': {'what': 'cart ruts worn in the straight route\'s streets', 'tiles': [list(t) for t in ruts]},
           'bent': 'the posts on dead-end branches are newer, bent, with no bracket for the lamp\'s hood',
           'plain': 'the long way\'s two posts are old and plain, no chalk: the crew don\'t use it, but it is not a dead end',
           'glow': 'the yard\'s glow shows over the roofs to the south all the way'},
 'rules': 'As the gameplay thread\'s v4: any open way can be picked by walking 3 tiles down its street (the first 3 of the post\'s street list) or leaving a light on its rim; Fen walks there on lit ground and sparks it. At a dead end, once its last lamp is full its blockage shows, and Fen turns back to the nearest fork behind (turnBack) and waits at that fork\'s spot. Lit lamps stay lit until a loss; a loss is the road again from the camp gate; coin found stays found.',
 'crew': 'as drafts 2 and 3: one lamp behind, never off lit ground, at the pack, tend and outrider spots of the post behind the newest.',
 'lights': {'band': [5, 11], 'note': 'none on an open street until it is picked (v4)'},
}
json.dump(out, open(OUT + '/board-fork-4.json', 'w'), indent=1)
# the plan picture
from PIL import Image, ImageDraw, ImageFont
T = 16; F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 12); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13); FT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 19)
W, H = (X1 - X0 + 1) * T, (Y1 - Y0 + 1) * T; side = 440
im = Image.new('RGB', (W + side, max(H + 40, 900)), (250, 247, 240)); d = ImageDraw.Draw(im)
X = lambda x: (x - X0 + 0.5) * T; Y = lambda y: (y - Y0 + 0.5) * T + 40
C = {',': (120, 112, 100), '.': (232, 222, 198), 'P': (232, 222, 198), 'B': (112, 98, 84), 'x': (160, 60, 50), 'w': (70, 110, 150), 'v': (25, 22, 28), '#': (60, 54, 48)}
for (x, y), c in g.items(): d.rectangle([X(x) - T / 2, Y(y) - T / 2, X(x) + T / 2 - 1, Y(y) + T / 2 - 1], fill=C[c])
for t in ruts: d.line([X(t[0]) - 4, Y(t[1]), X(t[0]) + 4, Y(t[1])], fill=(190, 175, 150), width=1)
for p in posts:
    x, y = p['at']; d.ellipse([X(x) - 7.5 * T, Y(y) - 7.5 * T, X(x) + 7.5 * T, Y(y) + 7.5 * T], outline=(235, 190, 110), width=1)
for a, b, w in E:
    col = (60, 150, 70) if a in STRAIGHT and b in STRAIGHT else (60, 110, 200) if (a in LONG and b in LONG) else (200, 70, 60)
    d.line([X(P[a][0]), Y(P[a][1]), X(P[b][0]), Y(P[b][1])], fill=col, width=3)
for p in posts:
    x, y = p['at']; col = {'chalk': (60, 150, 70), 'plain': (60, 110, 200), 'bent': (200, 70, 60)}[p['clue']]
    d.ellipse([X(x) - 8, Y(y) - 8, X(x) + 8, Y(y) + 8], fill=col, outline='white', width=2); d.text((X(x) + 10, Y(y)), p['id'], font=F, fill=(15, 10, 5), anchor='lm')
    fx, fy = p['fen']; d.rectangle([X(fx) - 3, Y(fy) - 3, X(fx) + 3, Y(fy) + 3], fill=(120, 60, 160))
for k, (cx, cy) in COIN.items(): d.ellipse([X(cx) - 5, Y(cy) - 5, X(cx) + 5, Y(cy) + 5], fill=(250, 210, 40), outline=(120, 90, 0), width=2)
d.ellipse([X(0) - 6, Y(-51) - 6, X(0) + 6, Y(-51) + 6], fill=(30, 140, 70)); d.text((X(0) + 9, Y(-52.5)), 'camp gate', font=F, fill='white', anchor='lm')
d.text((X(4), Y(-12.6)), "the yard's apron", font=F, fill='white', anchor='lm')
d.text((8, 8), 'The border road, draft 4: the fork as a small maze', font=FT, fill=(30, 25, 20))
notes = ['From L2 the road becomes a small maze of streets through fallen buildings. 17 posts, seven routes. The camp gate, L1 and the yard\'s apron are where they were; the board is wider.',
 'GREEN: the straight route, 8 lamps: L1 L2 S3 S4 S5 S6 S7 L8. Its posts carry the crew\'s chalk mark, and cart ruts run down its streets.',
 'BLUE: the long way, 9 lamps: from the square at S4 down the east alley (B5e, B6e) to S6. Old plain posts, no chalk.',
 'RED: five dead ends, on newer bent posts with no bracket. A4 (the arcade, coin), A4b, B5w (the dry well), C8 (the drop to the low ground, coin), D8 (a wall of fallen floors, the yard\'s glow over it).',
 'Red tiles: blockages. Each one is out of every other lamp\'s light, so it only shows once its own last lamp is full.',
 'Gold dots: coin on the floor. Purple squares: where Fen waits after each lamp (at a fork, by the post; at a dead end, back at the fork).',
 'Rings: each post\'s full light (7.5). Posts 6 to 7 apart; main streets 4 wide, alleys and lanes 3.']
ly = 48
for n in notes:
    line = ''
    for w in n.split():
        if d.textlength(line + ' ' + w, font=FS) > side - 24: d.text((W + 12, ly), line, font=FS, fill=(40, 35, 30)); ly += 17; line = w
        else: line = (line + ' ' + w).strip()
    d.text((W + 12, ly), line, font=FS, fill=(40, 35, 30)); ly += 25
os.makedirs(OUT + '/../sketches', exist_ok=True)
im.save(OUT + '/../sketches/border-road-maze-plan-4.png')
for i, r in enumerate(rows): print('%4d|%s|' % (i + Y0, r))
