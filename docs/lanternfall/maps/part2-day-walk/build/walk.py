# python3 walk.py : the day walk's four road stretches between runs 5 and 6 -> walk-*.json (maps thread, 3 Dec 2026).
# Drawn in code, 0 Spark. Each stretch is its own board, running west to east along +x from x=0, y across (south +).
# Tiles: 'r' road, '.' verge and open ground, 'y' the hamlet's yard, 'd' a doorway (one tile in), 'p' the path to the sign
# (all walkable); '#' wreck, 'H' house, 'c' the loaded cart, 'l' a lamp post, 'P' a post, 'S' the sign (solid);
# ' ' off the board (the land drawn beyond it, not walkable).
import json, math, random
from p2lib import flood, rows_get

WALK = {'.', 'r', 'y', 'd', 'p'}
HALF_ROAD, HALF_STRIP = 2.2, 6.4

def smooth_line(pts, x):
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        if ax <= x <= bx:
            t = (x - ax) / (bx - ax); t = t * t * (3 - 2 * t)
            return ay + (by - ay) * t
    return pts[0][1] if x < pts[0][0] else pts[-1][1]

class Board:
    def __init__(s, L, y0, y1, line, seed):
        s.L, s.y0, s.y1, s.line, s.r = L, y0, y1, line, random.Random(seed)
        s.g = {}
        for y in range(y0, y1 + 1):
            for x in range(0, L + 1):
                d = abs(y - smooth_line(line, x))
                s.g[x, y] = 'r' if d <= HALF_ROAD else '.' if d <= HALF_STRIP else ' '
    def cy(s, x): return smooth_line(s.line, x)
    def get(s, x, y): return s.g.get((x, y))
    def set(s, x, y, c):
        if (x, y) in s.g: s.g[x, y] = c
    def rect(s, xa, xb, ya, yb, c):
        for y in range(min(ya, yb), max(ya, yb) + 1):
            for x in range(min(xa, xb), max(xa, xb) + 1): s.set(x, y, c)
    def wrecks(s, n, keep=()):
        # wreck pieces at the strip's edges (1 to 3 tiles), never on the road or near a kept spot
        for _ in range(n):
            x = s.r.randint(2, s.L - 2); side = s.r.choice((-1, 1)); y = round(s.cy(x) + side * s.r.uniform(4.6, 6.4))
            if any(math.hypot(x - kx, y - ky) < 5 for kx, ky in keep): continue
            for dx, dy in [(0, 0)] + s.r.sample([(1, 0), (0, side), (1, side), (-1, 0)], s.r.randint(0, 2)):
                if s.get(x + dx, y + dy) == '.': s.set(x + dx, y + dy, '#')
    def rows(s):
        # trimmed to the rows that hold anything (y0 and y1 move with them)
        while all(s.g[x, s.y0] == ' ' for x in range(0, s.L + 1)): s.y0 += 1
        while all(s.g[x, s.y1] == ' ' for x in range(0, s.L + 1)): s.y1 -= 1
        return [''.join(s.g[x, y] for x in range(0, s.L + 1)) for y in range(s.y0, s.y1 + 1)]
    def road_points(s, step=10):
        xs = list(range(0, s.L + 1, step)) + ([s.L] if s.L % step else [])
        return [[x, round(s.cy(x), 2)] for x in xs]

def finish(B, name, extra):
    rows = B.rows(); get = rows_get(rows, 0, B.y0)
    start = extra['spots']['rook']
    reach = flood(get, start, lambda c: c in WALK)
    out = {'frame': {'x0': 0, 'x1': B.L, 'y0': B.y0, 'y1': B.y1}, 'legend': {
        'r': 'road', '.': 'verge and open ground', 'y': "the hamlet's yard", 'd': 'a doorway, one tile in', 'p': 'the path to the sign',
        '#': 'wreck', 'H': 'house', 'c': 'the loaded cart', 'l': 'a lamp post', 'P': 'a post', 'S': 'the sign', 'x': 'dark ground beyond the soft wall, not walkable (the shapes stand on it)', ' ': 'off the board: land drawn beyond, not walkable'},
        'rows': rows, 'road': B.road_points(), 'roadHalf': HALF_ROAD, **extra}
    # checks: the road's end is reachable, every walkable spot is reachable, every solid spot has a walkable tile beside it
    bad = []
    end = [B.L, round(B.cy(B.L))]
    if tuple(end) not in reach: bad.append('road end not reachable')
    for k, v in extra['spots'].items():
        if not isinstance(v, list) or not isinstance(v[0], (int, float)) or len(v) != 2: continue
        t = (round(v[0]), round(v[1])); c = get(*t)
        if c in WALK:
            if t not in reach: bad.append(k + ' not reachable')
        elif c is not None and not any((t[0] + dx, t[1] + dy) in reach for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            bad.append(k + ' (solid) has no walkable side')
    out['checks'] = {'walkable': len(reach), 'roadLength': round(sum(math.dist(a, b) for a, b in zip(out['road'], out['road'][1:])), 1), 'problems': bad}
    json.dump(out, open(name, 'w'), indent=1)
    print(name, out['checks'])
    return out

# --- Stretch 1, morning: out of run 5's wayside heading south (world), the lift talk halfway, the marker post.
B = Board(72, -12, 12, [(0, 0), (22, 1.5), (46, -1), (72, 1)], 1)
post = (33, round(B.cy(33)) - 5)                       # a few steps off the road, on the left
B.rect(post[0] - 2, post[0] + 2, post[1] - 1, post[1] + 2, '.')
B.set(*post, 'P')
B.wrecks(26, keep=[post, (0, 0), (5, 0)])
S1 = finish(B, 'walk-1-morning.json', {
    'title': 'Stretch 1, morning', 'world': "leaves run 5's board by its south edge, on its road (run 5 (-7, 16)); the board's +x is the world's south",
    'light': 'morning: low sun from the board\'s left behind them (world east), long shadows across the road, cool haze',
    'spots': {'rook': [0, 0], 'solenne': [5, 0], 'fen': [3.5, 0], 'post': list(post), 'liftTalk': [36, round(B.cy(36), 1)]},
    'notes': ["The marker post: a stone post with an iron cap and arms, one mark cut into every arm. Tapping or waiting within 2 tiles of it plays its lines.",
              "liftTalk is the halfway mark for the lift talk if he never closes on her."]})

# --- Stretch 2, noon: the road climbs a long rise; at the crest a pocket on the left runs out to an edge where the land falls away.
B = Board(70, -16, 12, [(0, 0), (24, -1.5), (40, -1), (70, 2)], 2)
cx = 38; cyy = round(B.cy(cx))
# the pocket: a spur of high ground off the road's left side, 9 wide, running 9 tiles out to the edge
for y in range(cyy - 14, cyy - 5):
    w = 4 if y > cyy - 12 else 3
    B.rect(cx - w, cx + w, y, y, '.')
edge = (cx, cyy - 13)
B.wrecks(24, keep=[(cx, cyy - 8), (0, 0), (5, 0)])
S2 = finish(B, 'walk-2-noon.json', {
    'title': 'Stretch 2, noon: the rise', 'world': 'heading south-east (world); the far view from the edge looks to the board\'s left and ahead (world north-east)',
    'light': 'noon: flat white light under the cloud lid, short shadows, the land paler',
    'height': {'road': [[0, 0], [20, 0.8], [34, 2.6], [42, 2.8], [56, 2.0], [70, 1.6]], 'pocket': 2.9,
               'about': 'metres above the start, along the road (x). The pocket is level at the crest; past its edge the land falls 6 m or more, off the board.'},
    'spots': {'rook': [0, 0], 'solenne': [5, 0], 'fen': [3.5, 0], 'riseZone': [cx - 4, cyy - 14, cx + 4, cyy - 6], 'riseEdge': list(edge), 'fenAtRise': [edge[0] + 2, edge[1] + 1]},
    'notes': ["Entering riseZone is the stop. riseEdge is where he stands for the wide picture; Fen walks over to fenAtRise.",
              "The edge itself: a lip of broken ground, no rail. The view (thread of light, the walled smudge, the tower with its fire) is a backdrop card off the board's left side, or the cutscene's picture."]})

# --- Stretch 3, afternoon: the road runs down the hamlet's lane; the yard opens off its left behind the north row.
B = Board(76, -16, 12, [(0, 0), (20, 0), (56, 0), (76, 1.5)], 3)
# north row (left of travel): four houses, a gap to the yard between the 2nd and 3rd; south row: three houses
north = [(22, 27), (29, 34), (42, 47), (49, 55)]
south = [(24, 30), (34, 40), (46, 53)]
for xa, xb in north: B.rect(xa, xb, -8, -4, 'H')
for xa, xb in south: B.rect(xa, xb, 4, 8, 'H')
B.rect(20, 57, -3, 3, 'r')                             # the lane: the road widens to the houses' fronts (7 wide)
B.rect(20, 57, -9, -9, ' '); B.rect(20, 57, 9, 9, ' ')
B.rect(35, 41, -8, -4, 'y')                            # the gap into the yard
B.rect(28, 50, -15, -9, 'y')                           # the yard behind the north row
B.rect(28, 50, -16, -16, ' ')
for x in range(21, 57):                                # behind the south row: off the board
    for y in range(9, 13): B.set(x, y, ' ')
for xa, xb in [(28, 28), (48, 48)]:                    # the narrow gaps between houses: fences and rubble, not walkable
    B.rect(xa, xb, -8, -4, '#')
for xa, xb in [(31, 33), (41, 45)]: B.rect(xa, xb, 4, 8, '#')
door = (31, -8); B.set(*door, 'd')                     # house 2's back door, onto the yard: Fen's doorway
lastDoor = (50, 4); B.set(*lastDoor, 'd')              # the last house's door, on the lane
cart = [(44, -12), (45, -12), (44, -11), (45, -11)]
for c in cart: B.set(*c, 'c')
lamp = (38, -13); B.set(*lamp, 'l')
lane_lamps = [(23, -3), (32, 3), (41, -3), (51, 3)]
for l in lane_lamps: B.set(*l, 'l')
B.wrecks(20, keep=[(10, 0), (66, 0), (0, 0), (5, 0)] + [(x, 0) for x in range(18, 60, 3)])
S3 = finish(B, 'walk-3-afternoon.json', {
    'title': 'Stretch 3, afternoon: the hamlet', 'world': 'heading east (world)',
    'light': 'afternoon: warm sun low from behind them (board left-behind), long shadows of the houses across the lane',
    'spots': {'rook': [0, 0], 'solenne': [5, 0], 'fen': [3.5, 0], 'yardZone': [28, -15, 50, -4], 'lamp': list(lamp), 'cart': [44.5, -11.5],
              'doorway': list(door), 'fenInDoor': list(door), 'lastHouse': list(lastDoor), 'laneLamps': [list(l) for l in lane_lamps]},
    'notes': ["Seven houses: four on the lane's left, three on its right. Doors stand open. Low stone and daub, plank roofs, from the city's house kit in a day palette.",
              "The road runs straight down the lane (Solenne's line). Stepping through the gap into yardZone is the stop. In the yard: the hooded lamp to tap (lamp), the loaded handcart (cart), and house 2's open back door (doorway), where Fen stands looking in; inside it at a child's height, the small grey hood on a hook.",
              "lastHouse is the explore mark: the open door of the lane's last house, on its right. Every lamp in the hamlet (laneLamps and lamp) is a post lamp, trimmed, with a cloth hood tied over it. No people, no bodies."]})

# --- Stretch 4, dusk: the fork. The road bears right toward the culvert; the path goes left, downhill between two wrecks, to the sign.
B = Board(78, -27, 14, [(0, 0), (26, 0), (44, 4), (78, 6)], 4)
fork = (27, 0)
# the path: 3 wide, from the fork up and left (north-east in board terms) about 20 tiles to the sign, then 4 more tiles of soft wall
path = [(27, -1), (31, -6), (36, -11), (40, -16), (42, -19)]
def on_path(x, y, pts, half):
    best = 1e9
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        vx, vy = bx - ax, by - ay; t = max(0, min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)))
        best = min(best, math.hypot(x - ax - t * vx, y - ay - t * vy))
    return best <= half
for y in range(-24, 1):
    for x in range(24, 50):
        if on_path(x, y, path, 1.3) and B.get(x, y) != 'r': B.set(x, y, 'p')
# the two wrecks either side of the path's start, and the wreck walls along it
for x, y in [(29, -6), (30, -7), (29, -7), (34, -5), (35, -6), (35, -5)]: B.set(x, y, '#')
# beyond the soft wall: the path runs on into dark ground ('x', not walkable), where the shapes stand
for y in range(-26, -20):
    for x in range(40, 52):
        if on_path(x, y, path + [(46, -24), (48, -26)], 2.6 + (-21 - y) * 0.4) and B.get(x, y) not in ('p',): B.set(x, y, 'x')
sign = (42, -17)                                       # at the path's right side, leaning
B.set(*sign, 'S')
B.wrecks(22, keep=[fork, (0, 0), (5, 0), (39, 4), (40, -14)] + path)
wait_mark = (39, round(B.cy(39)))
shapes = [[46, -23], [48, -22], [49, -24], [47, -24.5]]
S4 = finish(B, 'walk-4-dusk.json', {
    'title': 'Stretch 4, dusk: the fork and the sign', 'world': "heading east (world), on run 6's road from the west: the board's road end meets run 6's road at run 6 (-24, -14)",
    'light': 'dusk: the light warms, then over the last 20 s the shadows stretch; down the path it is darker than on the road',
    'height': {'path': [[0, 0], [8, -0.6], [20, -1.6], [24, -1.8]], 'about': "metres below the fork, along the path from the fork: it runs downhill between the wrecks and the road's sound is gone"},
    'spots': {'rook': [0, 0], 'solenne': [5, 0], 'fen': [3.5, 0], 'fork': list(fork), 'sign': list(sign), 'signRead': [40, -17], 'coldFrom': 6,
              'softWall': [[42, -19], [43, -21]], 'shapes': shapes, 'waitMark': list(wait_mark), 'roadEnd': [78, round(B.cy(78))],
              'brazier': {'run6': [0, 0], 'about': "run 6's dead brazier, on run 6's own board: she stops there and turns to him, then run 6 starts"}},
    'notes': ["The fork: the road bears right; the path leaves on the left, 3 wide, unpaved, downhill between two wrecks. Fork to sign is about 20 tiles of path.",
              "The sign: a board on a leaning post, at the path's side. Its words go on a card. signRead is where he stands to read it.",
              "Past the sign the path runs on 4 tiles (softWall, where his steps slow to nothing), then into dark. shapes stand beyond the board's walkable end, one no taller than Fen. No lamp posts on the path.",
              "The road: the order's lamp posts stand cold every 25 to 30 tiles along it (empty iron cages); the path has none.",
              "waitMark is her stop, 12 tiles along the road past the fork, out of his view from the sign."]})
