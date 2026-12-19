# Six Hearths: the walled oasis town, drawn block by block.
#
# Every block is designed whole and at true size (1 unit = 1 tile, nothing scaled): a bazaar is two rows
# of stalls facing an aisle, a caravanserai is a court with arcades on three sides, and so on. Blocks are
# rectangles; the streets are the gaps between them, offset so nothing runs straight through town.
# Dawn's half is drawn here and turned half round for Dusk's.
#
# Writes six-hearths.rows.json (the board), six-hearths.dress.json (every set piece) and
# six-hearths-plan.png (a labelled drawing) into the folder it is run from.
import math, json, sys
from collections import deque
from PIL import Image, ImageDraw

W, H = 141, 113
CX, CY = 70, 56
g = {}                      # (x, y) from the middle -> char; unset = not drawn yet
dress = []                  # set pieces: kit, x, y (centre, from the middle), yaw, and the tiles they stand on
labels = []                 # (x0, y0, x1, y1, text) for the drawing
problems = []

def put(x, y, c, only=None):
    if abs(x) > 70 or abs(y) > 56: return
    if only is not None and g.get((x, y)) not in only: return
    g[(x, y)] = c
def get(x, y): return g.get((x, y))
def rect(x0, y0, x1, y1, c, only=None):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): put(x, y, c, only)
def inwall(x, y):           # inside the eight-sided town wall
    return abs(x) / 62 + abs(y) / 66 <= 1.0 and abs(y) <= 43 and abs(x) <= 50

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

def bazaar(x0, y0, x1, y1):
    """Walk-through: a gateway at each end, stalls down both sides facing the aisle, carpets and lantern lines along it."""
    ring(x0, y0, x1, y1, 'z')
    cx = (x0 + x1) // 2
    for x in (cx - 1, cx, cx + 1): put(x, y0, 'z'); put(x, y1, 'z')
    n = 0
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

# ---------------------------------------------------------------- Dawn's half of the town

STREETS = [
    (-33, -28, -7, -26),      # north cross street
    (-46, -13, -7, -11),      # middle cross street
    (-50, 3, -9, 7),          # the main street, in from the west gate
    (-41, 19, 3, 21),         # south cross street
    (-28, 32, 3, 34),         # back street
    (-6, -43, -4, -7),        # the north side door's street
    (-8, -6, 8, 6),           # the well square
    (-33, -28, -31, -11), (-46, -13, -44, 7), (-41, 3, -39, 21), (-28, 19, -26, 34),   # alleys inside the wall
    (-20, -26, -19, -11), (-27, -11, -26, 3), (-17, 7, -16, 19), (-11, 21, -10, 32),   # alleys between blocks
    (-18, -34, -17, -28),     # a dead end, for a lamp post
]
for (x0, y0, x1, y1) in STREETS: rect(x0, y0, x1, y1, '.')
for x in (-6, -5, -4): put(x, -43, 'd')

houses(-27, -35, -19, -29, 'c', extras=(('palm-a', -20, -31, 1, 1),))
houses(-16, -42, -8, -29, 'L', extras=(('house-b', -15, -36, 4, 3), ('yards/clay-oven', -10, -36, 2, 2), ('yards/washing-line', -14, -31, 3, 1)))
potters(-30, -25, -21, -14)
bazaar(-18, -25, -7, -14)
terrace(-43, -10, -28, 2, (-36, -4), [(-37, 1, -35, 2), (-37, -10, -35, -9), (-29, -5, -28, -3)])
caravanserai(-25, -10, -9, 2)
garden(-38, 8, -18, 18)
houses(-15, 8, 3, 18, 'Lbc', extras=(('yards/clay-oven', -13, 15, 2, 2), ('yards/washing-line', -7, 16, 3, 1), ('clay-jars', -1, 15, 2, 2), ('palm-a', 2, 17, 1, 1)))
square(-25, 22, -12, 31, 'HEARTH SQUARE')
houses(-9, 22, 3, 31, 'Sc', extras=(('yards/clay-oven', -7, 28, 2, 2), ('yards/washing-line', -2, 29, 3, 1)))
houses(-20, 35, 3, 42, 'LbcS', back='S', extras=(('yards/washing-line', -12, 36, 3, 1), ('yards/clay-oven', -3, 36, 2, 2)))
piece('well', -1, -1, 3, 3, 'S')
labels.append((-8, -6, 8, 6, 'WELL SQUARE'))

HE = [(-36, -4), (-18, 27), (-47, 41)]                    # raised, low in town, out on the caravan road
LAMPS = [(-18, -34), (-11, -7), (-26, -52), (-64, 26)]    # a dead end, the caravanserai's back corner, the ruins, the watchtower

# ---------------------------------------------------------------- outside the wall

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

rect(-60, 1, -51, 9, '.')                                   # the ground before the west gate
track([(-58, 1), (-59, -8), (-52, -24), (-38, -38), (-22, -47), (-6, -48)])
track([(-58, 9), (-58, 20), (-48, 33), (-34, 43), (-18, 48), (4, 48)])
for y in range(-48, -43):
    for x in (-6, -5, -4): put(x, y, 't', only=(None,))
track([(-48, 33), (-48, 37)])
rect(-51, 37, -43, 45, 't')                                 # the caravan camp round the outskirts hearth
track([(-22, -47), (-26, -52)]); rect(-27, -53, -25, -51, 't')
track([(-58, 20), (-64, 26)]); rect(-65, 25, -63, 27, 't')
piece('caravan-tent', -57, 39, 4, 3, 'E')
piece('caravan-tent', -49, 47, 4, 3, 'N')
piece('caravan-tent', -42, 47, 4, 3, 'N')        # south of the camp, clear of the road that passes its east side
piece('cart-pile', -41, 44, 3, 3, 'W')
piece('yards/column', -31, -54, 2, 2, 'S'); piece('yards/column', -31, -51, 2, 2, 'S'); piece('yards/column-drum', -29, -49, 2, 2, 'S')
piece('yards/broken-gateway', -23, -55, 4, 3, 'S')
piece('yards/statue-toppled', -22, -51, 3, 3, 'S')
piece('yards/watchtower', -68, 24, 3, 3, 'E')
piece('yards/mesa-large', -66, -34, 12, 9, 'S')
piece('yards/mesa-medium', -52, -45, 7, 6, 'S')
piece('yards/rock-arch', -68, -6, 6, 3, 'S')
piece('yards/mesa-small', -66, 36, 4, 4, 'S')
piece('yards/mesa-medium', -36, 48, 7, 6, 'S')
labels.append((-51, 37, -43, 45, 'CARAVAN CAMP\noutskirts hearth'))
labels.append((-32, -55, -19, -49, 'RUINS'))
labels.append((-68, 23, -63, 27, 'WATCHTOWER'))

# ---------------------------------------------------------------- Dusk's half, the wall, the island

for (x, y), c in list(g.items()):
    if (-x, -y) not in g: g[(-x, -y)] = c
    elif g[(-x, -y)] != c and (x, y) < (-x, -y): problems.append(f'halves disagree at {x},{y}: {c} / {g[(-x, -y)]}')
OTHER_SIDE = {'yards/column': 'palm-b', 'yards/column-drum': 'thorn-bush', 'yards/broken-gateway': 'rock-a', 'yards/statue-toppled': 'well'}
full = []
for p in dress:
    full.append(p)
    # The far side keeps the same blocked tiles, but its ruins become an old well under palms by a
    # rock outcrop: scenery needn't match, only the ground you can walk on.
    kit = OTHER_SIDE.get(p['kit'], p['kit'])
    full.append({**p, 'kit': kit, 'x': -p['x'], 'y': -p['y'], 'yaw': p['yaw'] + math.pi, 'cells': [(-x, -y) for x, y in p['cells']]})
full_labels = labels + [(-x1, -y1, -x0, -y0, {'RUINS': 'OLD WELL'}.get(t, t)) for (x0, y0, x1, y1, t) in labels if (x0, y0, x1, y1) != (-8, -6, 8, 6)]

WALK = '.tdzUSHL12'
# whatever is left inside the wall is planted ground; the town wall is its outermost ring
left = set()
for y in range(-43, 44):
    for x in range(-50, 51):
        if inwall(x, y) and get(x, y) is None: put(x, y, 'F'); left.add((x, y))
        if inwall(x, y) and any(not inwall(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)) and get(x, y) not in WALK: put(x, y, '#')
# a wall stands wherever closed ground meets a street
for y in range(-43, 44):
    for x in range(-50, 51):
        if inwall(x, y) and get(x, y) == 'F' and not any((x, y) in p['cells'] for p in full if not p['flat']):
            if any((get(x + dx, y + dy) or 'X') in '.tdUS' for dx in (-1, 0, 1) for dy in (-1, 0, 1)): put(x, y, '#')
# the planted ground against the wall: date palms on a loose grid, clear of every wall
for (x, y) in sorted(left):
    if abs(x) % 4 == 1 and abs(y) % 4 == 2 and all(get(x + dx, y + dy) == 'F' and (x + dx, y + dy) in left for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
        full.append({'kit': 'palm-a' if (abs(x) + abs(y)) % 3 else 'palm-b', 'x': x, 'y': y, 'yaw': 0.0, 'cells': [(x, y)], 'flat': False, 'w': 1, 'd': 1})
# the island: desert you can't cross within five tiles of anything; open sky beyond
land = [p for p in g]
dist = {p: 0 for p in land}; q = deque(land)
while q:
    a, b = q.popleft()
    if dist[(a, b)] >= 5: continue
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = (a + dx, b + dy)
        if n not in dist and abs(n[0]) <= 69 and abs(n[1]) <= 55: dist[n] = dist[(a, b)] + 1; q.append(n)
for p in dist:
    if get(*p) is None: put(p[0], p[1], 'F')
sky = {(-70, -56)}; q = deque(sky)
while q:
    a, b = q.popleft()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = (a + dx, b + dy)
        if abs(n[0]) <= 70 and abs(n[1]) <= 56 and n not in sky and get(*n) is None: sky.add(n); q.append(n)
for y in range(-56, 57):
    for x in range(-70, 71):
        if get(x, y) is None: put(x, y, 'X' if (x, y) in sky else 'F')

for s in (1, -1):
    for (x, y) in HE:
        if get(x * s, y * s) not in '.tU': problems.append(f'hearth {x},{y} is on {get(x * s, y * s)}')
        put(x * s, y * s, 'H')
    for (x, y) in LAMPS:
        if get(x * s, y * s) not in '.tz': problems.append(f'lamp {x},{y} is on {get(x * s, y * s)}')
        put(x * s, y * s, 'L')
put(-56, 5, '1'); put(56, -5, '2')

start = (-56, 5); seen = {start}; q = deque([start])
while q:
    a, b = q.popleft()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = (a + dx, b + dy)
        if n not in seen and (get(*n) or 'X') in WALK: seen.add(n); q.append(n)
walkable = [p for p, c in g.items() if c in WALK]
if len(seen) != len(walkable): problems.append(f'{len(walkable) - len(seen)} walkable tiles can\'t be reached, e.g. {[p for p in walkable if p not in seen][:4]}')
for p in full:
    if not p['flat'] and any((get(x, y) or 'X') in WALK for x, y in p['cells']): problems.append(f"{p['kit']} at {p['x']},{p['y']} stands on a walkable tile")

MAP = {'t': '.', 'd': '='}
rows = [''.join(MAP.get(get(x, y), get(x, y)) for x in range(-70, 71)) for y in range(-56, 57)]
flat = ''.join(rows)
print('walkable', len(walkable), {c: flat.count(c) for c in sorted(set(flat))}, 'pieces', len(full))
for p in problems: print('PROBLEM:', p)
json.dump(rows, open('six-hearths.rows.json', 'w'))
json.dump([{'kit': p['kit'], 'x': p['x'], 'y': p['y'], 'yaw': round(p['yaw'], 4), **({'lift': 0.03} if p['flat'] else {})} for p in full], open('six-hearths.dress.json', 'w'))

# ---------------------------------------------------------------- the labelled drawing
K = 10
COL = {'.': (206, 198, 184), 't': (196, 166, 116), '#': (150, 108, 66), 'F': (238, 220, 170), 'X': (132, 178, 222), 'H': (255, 110, 20), 'L': (255, 235, 40),
       'd': (200, 40, 40), 'z': (244, 226, 196), 'o': (238, 220, 170), 'U': (196, 178, 236), 'S': (130, 108, 206), '1': (0, 190, 0), '2': (0, 120, 255)}
im = Image.new('RGB', (W * K, H * K))
dr = ImageDraw.Draw(im)
for y in range(-56, 57):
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
for (x, y) in [(x * s, y * s) for s in (1, -1) for (x, y) in HE]:
    dr.ellipse([(x + CX) * K - 8, (y + CY) * K - 8, (x + CX + 1) * K + 8, (y + CY + 1) * K + 8], fill=(255, 110, 20), outline=(90, 30, 0))
for (x, y) in [(x * s, y * s) for s in (1, -1) for (x, y) in LAMPS]:
    dr.ellipse([(x + CX) * K - 4, (y + CY) * K - 4, (x + CX + 1) * K + 4, (y + CY + 1) * K + 4], fill=(255, 235, 40), outline=(90, 70, 0))
for (x0, y0, x1, y1, t) in full_labels:
    cx, cy = ((x0 + x1) / 2 + CX + 0.5) * K, ((y0 + y1) / 2 + CY + 0.5) * K
    w = max(dr.textlength(l) for l in t.split('\n')); h = 12 * len(t.split('\n'))
    dr.rectangle([cx - w / 2 - 3, cy - h / 2 - 2, cx + w / 2 + 3, cy + h / 2 + 2], fill=(255, 255, 255))
    dr.multiline_text((cx - w / 2, cy - h / 2), t, fill=(20, 20, 20), spacing=1, align='center')
im.save('six-hearths-plan.png')

# With a path as its argument, also write the game's own copy of the plan (src/engine/sixHearthsPlan.ts).
if len(sys.argv) > 1:
    out = ['// Made by tools/six-hearths-plan.py. Change the plan there and run it again; do not edit this file by hand.',
           'import type { Dress } from "./maps.js";', '', 'export const SIX_HEARTHS_ROWS: string[] = [']
    out += [f'  "{r}",' for r in rows] + ['];', '', 'export const SIX_HEARTHS_DRESS: Dress[] = [']
    for p in full:
        lift = ', lift: 0.03' if p['flat'] else ''
        out.append(f'  {{ kit: "{p["kit"]}", x: {p["x"]:g}, y: {p["y"]:g}, yaw: {round(p["yaw"], 4):g}{lift} }},')
    out += ['];', '']
    open(sys.argv[1], 'w').write('\n'.join(out))
