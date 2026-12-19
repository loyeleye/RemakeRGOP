# Six Hearths for three and four guilds: a square town, one quarter drawn and turned for the other three.
# Shares its blocks with tools/six-hearths-plan.py.

import math, json, sys
from collections import deque
from PIL import Image, ImageDraw

W, H = 141, 141
CX, CY = 70, 70
g = {}                      # (x, y) from the middle -> char; unset = not drawn yet
dress = []                  # set pieces: kit, x, y (centre, from the middle), yaw, and the tiles they stand on
labels = []                 # (x0, y0, x1, y1, text) for the drawing
problems = []

def put(x, y, c, only=None):
    if abs(x) > 70 or abs(y) > 70: return
    if only is not None and g.get((x, y)) not in only: return
    g[(x, y)] = c
def get(x, y): return g.get((x, y))
def rect(x0, y0, x1, y1, c, only=None):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): put(x, y, c, only)
def inwall(x, y):           # inside the square town wall
    return abs(x) <= 46 and abs(y) <= 46

YAW = {'S': 0.0, 'E': math.pi / 2, 'N': math.pi, 'W': -math.pi / 2}
def piece(kit, x0, y0, w, d, face='S', stand='F', flat=False):
    """Stand a piece on the tiles x0..x0+w-1 by y0..y0+d-1 (its footprint as it lies on the map), front to `face`."""
    cells = [(x, y) for y in range(y0, y0 + d) for x in range(x0, x0 + w)]
    if not flat:
        for c in cells:
            if any(c in p['cells'] for p in dress if not p['flat']): problems.append(f'{kit} at {x0},{y0} overlaps another piece')
            if stand: put(c[0], c[1], stand)
    dress.append({'kit': kit, 'x': x0 + (w - 1) / 2, 'y': y0 + (d - 1) / 2, 'yaw': YAW[face], 'cells': cells, 'flat': flat, 'w': w, 'd': d})

def ring(x0, y0, x1, y1, inside):
    rect(x0, y0, x1, y1, inside)
    for x in range(x0, x1 + 1): put(x, y0, '#'); put(x, y1, '#')
    for y in range(y0, y1 + 1): put(x0, y, '#'); put(x1, y, '#')

# ---------------------------------------------------------------- the blocks

def bazaar(x0, y0, x1, y1, n0=0):
    """Walk-through: a gateway at each end, stalls down both sides facing the aisle, carpets and lantern lines along it."""
    ring(x0, y0, x1, y1, 'z')
    cx = (x0 + x1) // 2
    for x in (cx - 1, cx, cx + 1): put(x, y0, 'z'); put(x, y1, 'z')
    n = n0
    for ys in (y0 + 2, y0 + 7):
        for (sx, face, kx) in ((x0 + 1, 'E', x0 + 3), (x1 - 2, 'W', x1 - 4)):
            piece('yards/stall-red' if n % 2 == 0 else 'yards/stall-blue', sx, ys, 2, 3, face, stand='o')
            piece('yards/carpet', kx, ys, 2, 3, face, flat=True)
            n += 1
    piece('yards/lantern-line', cx - 2, y0 + 5, 4, 1, 'S', flat=True)
    piece('yards/lantern-line', cx - 2, y0 + 10, 4, 1, 'S', flat=True)
    labels.append((x0, y0, x1, y1, 'BAZAAR\nwalk through'))

def caravanserai(x0, y0, x1, y1):
    """A court you can walk into by one gate: arcades on three sides, the trough in the middle, tents and loads."""
    ring(x0, y0, x1, y1, 'z')
    cx = (x0 + x1) // 2
    for x in (cx - 1, cx, cx + 1): put(x, y1, 'z')
    for k in range(3): piece('yards/arcade', x0 + 2 + k * 4, y0 + 1, 4, 2, 'S')
    for k in range(2):
        piece('yards/arcade', x0 + 1, y0 + 4 + k * 4, 2, 4, 'E')
        piece('yards/arcade', x1 - 2, y0 + 4 + k * 4, 2, 4, 'W')
    piece('yards/water-trough', cx - 1, y0 + 5, 3, 1, 'S')
    piece('yards/tent-striped', cx - 4, y0 + 7, 3, 3, 'S')
    piece('yards/tent-striped', cx + 2, y0 + 7, 3, 3, 'S')
    piece('yards/bales-crates', x0 + 4, y1 - 2, 2, 2, 'N')
    piece('yards/cart', x1 - 6, y1 - 2, 3, 2, 'N')
    labels.append((x0, y0, x1, y1, 'CARAVANSERAI\nwalk in by the gate'))

def potters(x0, y0, x1, y1):
    """Closed yard: kilns on the back wall with jars between, the three dye vats in a row, cloth drying at the front."""
    ring(x0, y0, x1, y1, 'F')
    piece('yards/kiln', x0 + 1, y0 + 1, 3, 3, 'S')
    piece('yards/jar-shelf', x0 + 4, y0 + 1, 2, 1, 'S')
    piece('yards/kiln', x1 - 3, y0 + 1, 3, 3, 'S')
    for k, c in enumerate(('red', 'indigo', 'saffron')): piece(f'yards/dye-vat-{c}', x0 + 1 + k * 3, y0 + 5, 2, 2, 'S')
    piece('yards/cloth-line', x0 + 1, y1 - 2, 3, 1, 'N')
    piece('yards/cloth-line', x1 - 3, y1 - 2, 3, 1, 'N')
    piece('clay-jars', x0 + 4, y1 - 3, 2, 2, 'N')
    labels.append((x0, y0, x1, y1, 'POTTERS\n& DYERS'))

def garden(x0, y0, x1, y1):
    """Closed garden: the pool in the middle, a bench at each end, palms in ranks either side, beds along the walls."""
    ring(x0, y0, x1, y1, 'F')
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    piece('yards/pool', cx - 4, cy - 2, 8, 4, 'S')
    piece('yards/bench', cx - 6, cy - 1, 1, 2, 'E')
    piece('yards/bench', cx + 5, cy - 1, 1, 2, 'W')
    for x in (x0 + 1, x0 + 3, x1 - 3, x1 - 1):
        for y in (y0 + 2, cy, y1 - 2): piece('palm-a', x, y, 1, 1, 'S')
    for bx in (cx - 4, cx + 1):
        piece('yards/planted-bed', bx, y0 + 1, 4, 1, 'S')
        piece('yards/planted-bed', bx, y1 - 1, 4, 1, 'N')
    labels.append((x0, y0, x1, y1, 'PALM GARDEN'))

HOUSE = {'L': ('yards/house-stair-large', 5, 4), 'S': ('yards/house-stair-small', 4, 3), 'b': ('house-b', 4, 3), 'c': ('house-c', 5, 4), 'a': ('house-a', 3, 3)}
def houses(x0, y0, x1, y1, row, back='N', extras=()):
    """Closed block: a row of houses with their backs to one wall, doors to the shared court, household things in the court."""
    ring(x0, y0, x1, y1, 'F')
    x = x0 + 1
    for h in row:
        name, w, d = HOUSE[h]
        piece(name, x, y0 + 1 if back == 'N' else y1 - d, w, d, 'S' if back == 'N' else 'N')
        x += w + 1
    for (kit, ex, ey, w, d) in extras: piece(kit, ex, ey, w, d, 'S' if back == 'N' else 'N')
    labels.append((x0, y0, x1, y1, 'HOUSES'))

def terrace(x0, y0, x1, y1, hearth, stairs):
    """The raised hearth: a whole block of high ground, a planted corner each, and steps up from three streets."""
    rect(x0, y0, x1, y1, 'U')
    for (px, py) in ((x0, y0), (x1 - 1, y0), (x0, y1 - 1), (x1 - 1, y1 - 1)): piece('palm-b', px, py, 2, 2, 'S')
    for (sx0, sy0, sx1, sy1) in stairs: rect(sx0, sy0, sx1, sy1, 'S')
    labels.append((x0, y0, x1, y1, 'RAISED HEARTH\nhigh ground, 3 stairs'))

def square(x0, y0, x1, y1, text):
    rect(x0, y0, x1, y1, '.')
    for (px, py) in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)): piece('palm-a', px, py, 1, 1, 'S')
    labels.append((x0, y0, x1, y1, text))


# ---------------------------------------------------------------- one quarter, four ways
# The town is a square with the hearth square in the middle. Each guild's quarter has the same streets,
# gates, hearths, lamp posts and walk-in yards, so the ground a player can stand on is identical for
# all four. What fills the closed blocks, and what lies out in the desert, is different in each.

STREETS = [
    (-46, 3, -9, 7),          # the main street, in from the gate
    (-45, -8, -44, 45),       # the alley inside the wall
    (-11, 8, -9, 45),         # the east alley (turned, it is the next guild's cross street)
    (-45, 21, -9, 23),        # cross street
    (-45, 37, -9, 38),        # back street, out by the side door
    (-27, 8, -25, 20),        # alley between the raised hearth and the bazaar
    (-26, 24, -25, 36),       # alley between the caravanserai and the houses
    (-22, -7, -21, 2),        # a dead end, for a lamp post
    (-10, -8, -9, 2),         # the hearth square's west side
    (-8, -8, 8, 8),           # the hearth square
]
HE = [(-36, 14), (-52, 44)]                 # raised in town, out at the caravan camp
LAMPS = [(-22, -6), (-29, 27), (-62, 22)]   # the dead end, the caravanserai's back corner, the watchtower

def seg(a, b, w, c):
    (x0, y0), (x1, y1) = a, b
    n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
    for i in range(n + 1):
        t = i / n; px, py = round(x0 + (x1 - x0) * t), round(y0 + (y1 - y0) * t)
        for dy in range(w):
            for dx in range(w):
                if not inwall(px + dx, py + dy): put(px + dx, py + dy, c, only=(None,))
def track(pts, w=2):
    for a, b in zip(pts, pts[1:]): seg(a, b, w, 't')

OVEN = lambda x, y: ('yards/clay-oven', x, y, 2, 2)
LINE = lambda x, y: ('yards/washing-line', x, y, 3, 1)
JARS = lambda x, y: ('clay-jars', x, y, 2, 2)
def quarter(k):
    global g, dress, labels
    g = {}; dress = []; labels = []
    for (x0, y0, x1, y1) in STREETS: rect(x0, y0, x1, y1, '.')
    for y in range(3, 8): put(-46, y, 'D')                     # the main gate
    put(-46, 37, 'd'); put(-46, 38, 'd')                       # the side door
    # the big closed block north of the main street
    if k == 0: garden(-43, -8, -23, 2)
    elif k == 1: houses(-43, -8, -23, 2, 'Lcb', extras=(OVEN(-41, -2), LINE(-35, -1), JARS(-27, -2)))
    elif k == 2: potters(-43, -8, -23, 2)
    else: houses(-43, -8, -23, 2, 'cSa', back='S', extras=(('palm-a', -41, -6, 1, 1), ('palm-a', -38, -6, 1, 1), LINE(-33, -6), ('well', -27, -7, 3, 3)))
    # the small closed block by the square
    if k == 0: houses(-20, -8, -11, 2, 'c', extras=(OVEN(-19, -2), LINE(-15, -1)))
    elif k == 1: potters(-20, -8, -11, 2)
    elif k == 2: houses(-20, -8, -11, 2, 'L', back='S', extras=(JARS(-18, -6), ('palm-b', -14, -6, 2, 2)))
    else: houses(-20, -8, -11, 2, 'ab', extras=(OVEN(-14, -2),))
    terrace(-43, 8, -28, 20, (-36, 14), [(-37, 8, -35, 9), (-37, 19, -35, 20), (-29, 13, -28, 15)])
    bazaar(-24, 8, -12, 20, k)
    caravanserai(-43, 24, -27, 36)
    row = ('Lb', 'cS', 'bS', 'Sc')[k]
    houses(-24, 24, -12, 36, row, extras=((OVEN(-22, 32), LINE(-17, 33), JARS(-15, 30)), (JARS(-22, 31), OVEN(-16, 33)), (LINE(-22, 33), OVEN(-15, 31)), (OVEN(-19, 32), JARS(-15, 33)))[k])
    houses(-43, 39, -12, 45, ('LbcS', 'cSaLb', 'bLScaa', 'SacbL')[k], back='S', extras=(('palm-a', -14, 40, 1, 1),))
    # outside the wall: the same roads, camp and watchtower for everyone
    rect(-56, 1, -47, 9, '.')                                   # the ground before the gate
    track([(-54, 9), (-56, 22), (-54, 36), (-50, 44), (-40, 52), (-24, 55), (-8, 54), (1, 52)])   # the caravan road round to the next gate
    track([(-56, 22), (-62, 22)]); rect(-63, 21, -61, 23, 't')
    rect(-56, 40, -48, 48, 't')                                 # the caravan camp round the outskirts hearth
    rect(-50, 37, -47, 39, 't')                                 # from the side door to the camp
    piece('caravan-tent', -61, 42, 4, 3, 'E')
    piece('caravan-tent', -54, 50, 4, 3, 'N')
    piece('cart-pile', -47, 41, 3, 3, 'W')
    piece('yards/watchtower', -66, 20, 3, 3, 'E')
    # ...and a different stretch of desert for each
    if k == 0:
        piece('yards/mesa-large', -68, -22, 12, 9, 'S'); piece('yards/mesa-medium', -64, 52, 7, 6, 'S')
        piece('yards/rock-arch', -66, 30, 6, 3, 'S'); piece('yards/mesa-small', -34, 60, 4, 4, 'S')
        labels.append((-68, -22, -57, -14, 'MESA'))
    elif k == 1:                                                # the old ruins
        piece('yards/column', -62, -24, 2, 2, 'S'); piece('yards/column', -62, -20, 2, 2, 'S'); piece('yards/column-drum', -60, -17, 2, 2, 'S')
        piece('yards/broken-gateway', -66, -30, 4, 3, 'S'); piece('yards/statue-toppled', -67, -24, 3, 3, 'S')
        piece('yards/mesa-small', -67, 34, 4, 4, 'S'); piece('yards/mesa-medium', -30, 60, 7, 6, 'S')
        labels.append((-67, -30, -59, -16, 'RUINS'))
    elif k == 2:                                                # an oasis pool under palms
        piece('yards/pool', -66, -22, 8, 4, 'S')
        for (px, py) in ((-68, -24), (-64, -25), (-59, -24), (-60, -17), (-63, -16), (-67, -17)): piece('palm-a', px, py, 1, 1, 'S')
        piece('yards/mesa-medium', -68, 54, 7, 6, 'S'); piece('yards/rock-arch', -40, 60, 6, 3, 'S')
        labels.append((-68, -25, -57, -17, 'OASIS'))
    else:                                                       # a second caravan, resting
        piece('caravan-tent', -68, -22, 4, 3, 'E'); piece('caravan-tent', -64, -28, 4, 3, 'S'); piece('cart-pile', -62, -21, 3, 3, 'W'); piece('yards/bales-crates', -66, -16, 2, 2, 'S')
        piece('yards/mesa-large', -68, 50, 12, 9, 'S'); piece('yards/mesa-small', -22, 61, 4, 4, 'S')
        labels.append((-68, -28, -60, -16, 'CARAVAN REST'))
    labels.append((-56, 40, -48, 48, 'CARAVAN CAMP\noutskirts hearth'))
    labels.append((-66, 19, -61, 23, 'WATCHTOWER'))
    labels.append((-50, 36, -46, 39, 'SIDE DOOR'))
    return g, dress, labels

def turn(x, y, k):
    for _ in range(k): x, y = -y, x
    return x, y
parts = [quarter(k) for k in range(4)]
g = {}; full = []; full_labels = []
for k, (qg, qd, ql) in enumerate(parts):
    for (x, y), c in qg.items():
        t = turn(x, y, k)
        if t not in g: g[t] = c
    for p in qd:
        cx, cy = turn(p['x'], p['y'], k)
        full.append({**p, 'x': cx, 'y': cy, 'yaw': p['yaw'] - k * math.pi / 2, 'cells': [turn(x, y, k) for x, y in p['cells']]})
    for (x0, y0, x1, y1, t) in ql:
        a, b = turn(x0, y0, k), turn(x1, y1, k)
        full_labels.append((min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1]), t))
full_labels.append((-8, 3, 8, 6, 'HEARTH SQUARE\nthe ninth hearth, shared'))

WALK = '.tdDzUSHL1234'
# whatever is left inside the wall is planted ground; the town wall is its outermost ring
left = set()
for y in range(-46, 47):
    for x in range(-46, 47):
        if inwall(x, y) and get(x, y) is None: put(x, y, 'F'); left.add((x, y))
        if inwall(x, y) and any(not inwall(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)) and get(x, y) not in WALK: put(x, y, '#')
# a wall stands wherever closed ground meets a street
for y in range(-46, 47):
    for x in range(-46, 47):
        if inwall(x, y) and get(x, y) == 'F' and not any((x, y) in p['cells'] for p in full if not p['flat']):
            if any((get(x + dx, y + dy) or 'X') in '.tdDUS' for dx in (-1, 0, 1) for dy in (-1, 0, 1)): put(x, y, '#')
# the planted ground against the wall: date palms on a loose grid, clear of every wall
for (x, y) in sorted(left):
    if x % 4 == 1 and y % 4 == 2 and (x * 31 + y * 17) % 7 not in (0, 3) and all(get(x + dx, y + dy) == 'F' and (x + dx, y + dy) in left for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
        full.append({'kit': 'palm-a' if (abs(x) + abs(y)) % 3 else 'palm-b', 'x': x, 'y': y, 'yaw': 0.0, 'cells': [(x, y)], 'flat': False, 'w': 1, 'd': 1})
# the island: desert you can't cross within five tiles of anything; open sky beyond
land = list({turn(p[0], p[1], k) for p in g for k in range(4)})   # the same coast on all four sides, whatever stands on it
dist = {p: 0 for p in land}; q = deque(land)
while q:
    a, b = q.popleft()
    if dist[(a, b)] >= 5: continue
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = (a + dx, b + dy)
        if n not in dist and abs(n[0]) <= 69 and abs(n[1]) <= 69: dist[n] = dist[(a, b)] + 1; q.append(n)
for p in dist:
    if get(*p) is None: put(p[0], p[1], 'F')
sky = {(-70, -70)}; q = deque(sky)
while q:
    a, b = q.popleft()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = (a + dx, b + dy)
        if abs(n[0]) <= 70 and abs(n[1]) <= 70 and n not in sky and get(*n) is None: sky.add(n); q.append(n)
for y in range(-70, 71):
    for x in range(-70, 71):
        if get(x, y) is None: put(x, y, 'X' if (x, y) in sky else 'F')

for k in range(4):
    for (x, y) in HE:
        t = turn(x, y, k)
        if get(*t) not in '.tU': problems.append(f'hearth {t} is on {get(*t)}')
        put(t[0], t[1], 'H')
    for (x, y) in LAMPS:
        t = turn(x, y, k)
        if get(*t) not in '.tz': problems.append(f'lamp {t} is on {get(*t)}')
        put(t[0], t[1], 'L')
    t = turn(-52, 5, k); put(t[0], t[1], '1234'[k])
put(0, 0, 'H')

start = (-52, 5); seen = {start}; q = deque([start])
while q:
    a, b = q.popleft()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = (a + dx, b + dy)
        if n not in seen and (get(*n) or 'X') in WALK: seen.add(n); q.append(n)
walkable = [p for p, c in g.items() if c in WALK]
if len(seen) != len(walkable): problems.append(f'{len(walkable) - len(seen)} walkable tiles can\'t be reached, e.g. {[p for p in walkable if p not in seen][:4]}')
for p in full:
    if not p['flat'] and any((get(x, y) or 'X') in WALK for x, y in p['cells']): problems.append(f"{p['kit']} at {p['x']},{p['y']} stands on a walkable tile")

# fair play: what a player can stand on must be the same in every quarter
KEY = lambda c: '1' if c in '1234' else 't' if c == '.' else c
diff = [p for p in g if KEY(g[p]) != KEY(g.get(turn(p[0], p[1], 1)) or 'X')]
if diff: problems.append(f'{len(diff)} tiles differ between quarters, e.g. {diff[:4]}')
MAP = {'t': '.', 'd': '=', 'D': '='}
rows = [''.join(MAP.get(get(x, y), get(x, y)) for x in range(-70, 71)) for y in range(-70, 71)]
flat = ''.join(rows)
print('walkable', len(walkable), {c: flat.count(c) for c in sorted(set(flat))}, 'pieces', len(full))
for p in problems: print('PROBLEM:', p)
json.dump(rows, open('six-hearths-four.rows.json', 'w'))
json.dump([{'kit': p['kit'], 'x': p['x'], 'y': p['y'], 'yaw': round(p['yaw'], 4), **({'lift': 0.03} if p['flat'] else {})} for p in full], open('six-hearths-four.dress.json', 'w'))

# With a path as its argument, also write the game's own copy of the plan (src/engine/sixHearthsFourPlan.ts).
if len(sys.argv) > 1:
    if problems: sys.exit('not written: fix the problems first')
    out = ['// Made by tools/six-hearths-four-plan.py. Change the plan there and run it again; do not edit this file by hand.',
           'import type { Dress } from "./maps.js";', '', 'export const SIX_HEARTHS_FOUR_ROWS: string[] = [']
    out += [f'  "{r}",' for r in rows] + ['];', '', 'export const SIX_HEARTHS_FOUR_DRESS: Dress[] = [']
    for p in full:
        yaw = round(p['yaw'] % (2 * math.pi), 4)
        out.append(f'  {{ kit: "{p["kit"]}", x: {p["x"]:g}, y: {p["y"]:g}, yaw: {yaw:g}' + (', lift: 0.03' if p['flat'] else '') + ' },')
    out += ['];', '']
    open(sys.argv[1], 'w').write('\n'.join(out))

# ---------------------------------------------------------------- the labelled drawing
K = 10
COL = {'.': (206, 198, 184), 't': (196, 166, 116), '#': (150, 108, 66), 'F': (238, 220, 170), 'X': (132, 178, 222), 'H': (255, 110, 20), 'L': (255, 235, 40),
       'd': (200, 40, 40), 'D': (200, 40, 40), 'z': (244, 226, 196), 'o': (238, 220, 170), 'U': (196, 178, 236), 'S': (130, 108, 206), '1': (0, 190, 0), '2': (0, 120, 255), '3': (230, 200, 0), '4': (200, 60, 200)}
im = Image.new('RGB', (W * K, H * K))
dr = ImageDraw.Draw(im)
for y in range(-70, 71):
    for x in range(-70, 71):
        c = get(x, y)
        if c == 'F' and not inwall(x, y): col = (232, 206, 150)
        else: col = COL.get(c, (255, 0, 255))
        X0, Y0 = (x + CX) * K, (y + CY) * K
        dr.rectangle([X0, Y0, X0 + K - 1, Y0 + K - 1], fill=col)
PC = {'stall': (190, 60, 50), 'arcade': (176, 120, 70), 'house': (196, 140, 90), 'palm': (50, 140, 60), 'pool': (60, 170, 190), 'kiln': (150, 90, 60), 'vat': (120, 70, 160), 'tent': (210, 170, 110),
      'carpet': (214, 120, 110), 'mesa': (170, 80, 60), 'column': (160, 160, 150), 'well': (90, 130, 170), 'bed': (90, 160, 80)}
for p in full:
    xs = [c[0] for c in p['cells']]; ys = [c[1] for c in p['cells']]
    col = next((v for k, v in PC.items() if k in p['kit']), (120, 100, 80))
    box = [(min(xs) + CX) * K + 1, (min(ys) + CY) * K + 1, (max(xs) + CX + 1) * K - 2, (max(ys) + CY + 1) * K - 2]
    if p['flat']: dr.rectangle(box, outline=col)
    else: dr.rectangle(box, fill=col, outline=(60, 40, 30))
for (x, y) in [turn(x, y, k) for k in range(4) for (x, y) in HE] + [(0, 0)]:
    dr.ellipse([(x + CX) * K - 8, (y + CY) * K - 8, (x + CX + 1) * K + 8, (y + CY + 1) * K + 8], fill=(255, 110, 20), outline=(90, 30, 0))
for (x, y) in [turn(x, y, k) for k in range(4) for (x, y) in LAMPS]:
    dr.ellipse([(x + CX) * K - 4, (y + CY) * K - 4, (x + CX + 1) * K + 4, (y + CY + 1) * K + 4], fill=(255, 235, 40), outline=(90, 70, 0))
for (x0, y0, x1, y1, t) in full_labels:
    cx, cy = ((x0 + x1) / 2 + CX + 0.5) * K, ((y0 + y1) / 2 + CY + 0.5) * K
    w = max(dr.textlength(l) for l in t.split('\n')); h = 12 * len(t.split('\n'))
    dr.rectangle([cx - w / 2 - 3, cy - h / 2 - 2, cx + w / 2 + 3, cy + h / 2 + 2], fill=(255, 255, 255))
    dr.multiline_text((cx - w / 2, cy - h / 2), t, fill=(20, 20, 20), spacing=1, align='center')
im.save('six-hearths-four-plan.png')

