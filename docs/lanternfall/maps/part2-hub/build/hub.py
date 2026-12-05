# python3 hub.py : the hub (the Fixer's place, off the wreck city board) and the dark field -> hub.json, dark-field.json,
# ../sketches/*.png. Maps thread, 4 Dec 2026, on Ladi's yes to plan pictures. DRAFT. Drawn in code, 0 Spark.
import json, math
from PIL import Image, ImageDraw, ImageFont
from p2lib import Grid, flood, rows_get
OUT = '../sketches/'
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 13); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13); FT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
WALK = set('.,Bo^')
REDRAW_FIELD = False

# ---------------- The hub: x east, y south; the street door's tile at (0, 0) is the city board's (2, -3).
H = Grid(-4, 13, -24, 1, ' ')
H.rect(-4, 13, -23, 0, '#')                 # outer walls
H.rect(-3, 12, -10, -1, '.')                # the room: 16 wide, 10 deep
H.rect(-3, 12, -22, -12, ',')               # the yard: 16 wide, 11 deep (packed earth)
H.rect(-4, 13, 1, 1, '_')                   # the street outside
H.set(0, 0, 'E'); H.set(-1, 0, 'E')         # the street door, two leaves wide, so eight can file out at the curfew bell
H.set(1, 0, 'w'); H.set(2, 0, 'w')          # the street window, by the door jamb
H.rect(3, 6, -10, -9, 'C')                  # his counter at the back
H.rect(-3, -2, -6, -5, 'S')                 # the stove, on the west wall
H.rect(6, 10, -6, -5, 'T')                  # the trestle table, east of the counter's line so nothing hides Rook there (build, 5 Dec)
H.rect(-3, -2, -4, -2, '^')                 # the stair up to the lounge, along the west wall; it lands by the street door
H.set(2, -2, 'b')                           # one bench in the front room
H.set(9, -11, 'B')                          # the back door, to the yard
H.rect(3, 6, -11, -11, 'v')                 # the high back window over his counter: the lit column over the order's wall shows in it
H.rect(-3, 1, -22, -21, 'k')                # the cart (run 7's), and crates
H.rect(3, 4, -21, -20, 'c'); H.rect(-3, -2, -13, -12, 'c')
H.set(-4, -16, 'J'); H.set(-4, -17, 'J')    # the jobs board, on the yard's west wall
H.set(5, -23, 'G'); H.set(6, -23, 'G')      # the gate to the dark field, in the yard's north wall
H.set(13, -19, 'D'); H.set(13, -14, 'D')    # two spare doors on the yard's east wall, shut for now
H.set(10, -21, 'l')                         # the yard's one lamp
HUB = {
  'about': "The hub (Ladi, 4 Dec: \"We can call fixers place the hub\"): the Fixer's place, a room off the wreck city board through his door at the city's (2, -3), with a walled yard behind. Hub frame: x east, y south, the street door at (0, 0). DRAFT.",
  'legend': {'.': 'the room\'s floor (boards)', ',': 'the yard (packed earth)', '#': 'wall', 'E': 'the street door', 'w': 'the street window (her spot is just inside it)', 'C': 'his counter', 'S': 'the stove', 'T': 'the trestle table',
             'b': 'a bench by the street door', 'B': 'the back door to the yard', '^': 'the stair up to the lounge (going up cuts to the upstairs board)', 'h': 'a chair', 'u': 'a couch', 't': 'a low table',  'v': "the high back window, above and behind his counter (the lift's column in it, over the order's wall)", 'k': "the cart (run 7's)", 'c': 'crates', 'J': 'the jobs board', 'G': 'the gate to the dark field', 'D': 'a spare door, shut for now', 'l': "the yard's lamp", '_': "the Fixer's street (the city board)", ' ': 'not on the board'},
  'rows': H.rows(), 'frame': {'x0': H.x0, 'x1': H.x1, 'y0': H.y0, 'y1': H.y1},
  'spots': {'enter': [-0.5, -1], 'solenneBack': [0.5, -1], 'rookStove': [-1, -5.5], 'backWindow': [4.5, -11], 'solenne': [1.5, -1], 'fixer': [4.5, -8], 'rookAtCounter': [4.5, -7],
            'stand': [[-1, -3], [10, -3], [7, -3]],
            'stairFoot': [-2.5, -1], 'stairUp': [-2.5, -4],
            'jobsBoard': [-3, -16.5], 'arenaGate': [5.5, -22], 'spareDoors': [[12, -19], [12, -14]]},
  'notes': ["Her spot is just inside the street window, by the door jamb. Working version (story, Ladi, 4 Dec): she is there only on the first night, says \"I'll be back later.\" and leaves by the street door. On visits 2 and 3 the spot stays empty, in view, with nothing put there. No chair.",
            "The last night: at the bell the lounge comes down the stair and out of the street door by its west leaf. She comes in against them by the east leaf and stands just inside (solenneBack, beside her old spot). The Fixer is at his counter; Rook is by the stove (rookStove), clear of the stair.",
            "The lounge is upstairs (Ladi, 4 Dec: \"Is it possible to make it an upstairs\"): a stair along the front room's west wall, its foot by the street door. Going up cuts to the upstairs board (upstairs.json), as the street door cuts into the hub. Warm light shows down the stairwell when the lounge is lit. At the curfew bell everyone comes down the stair and files past her to the street door.",
            "The back door leads to the yard: run 7's cart and crates, the jobs board on its west wall, the gate to the dark field in its north wall, and two spare doors on its east wall for later things.",
            "The high back window is in the north wall, above and behind his counter: whenever Rook talks to the Fixer, the lit column shows in the glass over his shoulder. Her street window stays south, by the door jamb.",
            "Her spot reads from both sides: facing the street, or with her back to the window facing the room. Nobody's standing place is within two tiles of it.",
            "The street door is two leaves wide, so the room can empty through it at the curfew bell.",
            "Props by visit: both stoves cold and the lounge's chairs pushed in on the first; the stoves lit and chairs out after run 7; cups on the tables when the lounge is full after run 9. The arena gate stays shut until it is built."]}
json.dump(HUB, open('hub.json', 'w'), indent=1)
g = rows_get(HUB['rows'], H.x0, H.y0)
reach = flood(g, (0, -1), lambda c: c in WALK)
print('hub walkable', len(reach), 'yard reached', (5, -22) in reach, 'board', (-3, -16) in reach, 'stair', (-2, -4) in reach)

# ---------------- Upstairs: the lounge, over the front room (same frame).
U = Grid(-4, 13, -11, 0, '#')
U.rect(-3, 12, -10, -1, '.')
U.rect(-3, -2, -4, -2, '^')                 # the stair head (down to the front room)
U.rect(-1, -1, -4, -1, '|')                 # a rail along the stairwell's open side (its head opens north, onto the floor)
U.rect(1, 3, -9, -9, 'u'); U.rect(1, 3, -6, -6, 'u'); U.rect(1, 3, -8, -7, 't')   # two couches facing over a low table
U.rect(5, 6, -10, -10, 'S')                 # its stove, on the same chimney as the one below
U.rect(6, 10, -5, -4, 'T')                  # a table and ten chairs
for x in range(6, 11): U.set(x, -6, 'h'); U.set(x, -3, 'h')
U.rect(8, 11, -11, -11, 'v')                # a north window: the column over the order's wall
U.rect(6, 8, 0, 0, 'w')                     # a window onto the street
U.set(12, -9, 'l'); U.set(-3, -9, 'l')      # two lamps
UP = {'about': "The hub's upstairs: the lounge, over the front room, reached by the stair. Same frame as the hub. DRAFT.",
  'legend': {'.': 'floor (boards)', '#': 'wall', '^': 'the stair head (down to the front room)', '|': "the stairwell's rail", 'u': 'a couch', 't': 'a low table', 'S': 'the stove', 'T': 'the table', 'h': 'a chair', 'v': 'the north window (the column over the wall)', 'w': 'the street window', 'l': 'a lamp'},
  'rows': U.rows(), 'frame': {'x0': U.x0, 'x1': U.x1, 'y0': U.y0, 'y1': U.y1},
  'spots': {'arrive': [-2.5, -5], 'seats': [[x, -9] for x in range(1, 4)] + [[x, -6] for x in range(1, 4)] + [[x, -6] for x in range(6, 11)] + [[x, -3] for x in range(6, 11)], 'lamps': [[12, -9], [-3, -9]], 'stove': [5.5, -10]},
  'notes': ["16 seats: two couches facing over a low table by the stove, and a table with ten chairs. The new people sit here as they come.",
            "The stove and both lamps go cold and dark (first visit), lit (after runs 7 and 8, and the full room after run 9), and left burning over empty chairs when the bell empties it.",
            "A north window looks out over the order's wall at the column; the street window looks down on the Fixer's street."]}
json.dump(UP, open('upstairs.json', 'w'), indent=1)
gu = rows_get(UP['rows'], U.x0, U.y0)
ru = flood(gu, (-2, -5), lambda c: c in '.^')
print('upstairs walkable', len(ru), 'all seats beside floor', all(any((round(x) + dx, round(y) + dy) in ru for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) for x, y in UP['spots']['seats']))

# ---------------- The dark field: a base-game shrine. Brazier at (0, 0), four mirrored corners, lamps, wreck heaps.
R = 22
D = Grid(-R, R, -R, R, '.')
for y in range(-R, R + 1):
    for x in range(-R, R + 1):
        if max(abs(x), abs(y)) == R: D.set(x, y, '#')       # the field's edge (wreck banks)
D.rect(-1, 1, -1, 1, 'X')                                   # the brazier
def mirror(pts):
    out = set()
    for x, y in pts:
        for a, b in ((x, y), (-y, x), (-x, -y), (y, -x)): out.add((a, b))
    return sorted(out)
# wreck heaps (solid), one quarter's set rotated four ways so every guild meets the same ground
heaps = mirror([(6, -13), (7, -13), (6, -12), (12, -6), (13, -6), (12, -7), (15, -15), (16, -15), (15, -16), (9, -19), (10, -19), (19, -10), (19, -9), (4, -8)])
for x, y in heaps: D.set(x, y, 'H')
starts = mirror([(17, -17)])                                # a guild's corner start
lamps = mirror([(17, -17)])                                 # each corner's lamp: lit from the start (a safe pool)
posts = mirror([(0, -14), (10, -10)])                       # cold posts: scenery for now (gameplay), lightable later
for x, y in posts: D.set(x, y, 'P')
for x, y in lamps: D.set(x + (1 if x > 0 else -1), y + (1 if y > 0 else -1), 'L')
spots = mirror([(3, -11), (8, -8), (11, -3), (14, -11), (6, -17), (2, -19), (17, -5), (12, -14), (8, -15), (19, -2)])
shades = mirror([(9, -16), (16, -9), (0, -18), (5, -13)])
DF = {
  'about': "The dark field (working name): a base-game shrine for 2 to 4 guilds, just past the city's last lit lamp, at night. The brazier at the middle is the main pool of light; each corner's lamp is lit from the start. Nightshades walk the dark between, never scored; light snuffs them, and they go for whoever stands outside a lamp's light (Ladi, 4 Dec, the gameplay thread's rule). No water, no offspring, no small shape. DRAFT.",
  'legend': {'.': 'open wreck ground: walkable, dark away from the light', '#': "the field's edge: banks of wreck, solid", 'H': 'a wreck heap, solid (breaks sight lines)', 'X': 'the brazier', 'L': "a corner's lamp, lit from the start", 'P': 'a cold road post: scenery for now'},
  'rows': D.rows(), 'frame': {'x0': -R, 'x1': R, 'y0': -R, 'y1': R},
  'spots': {'brazier': [0, 0], 'starts': [list(p) for p in starts], 'lamps': [[x + (1 if x > 0 else -1), y + (1 if y > 0 else -1)] for x, y in lamps], 'posts': [list(p) for p in posts], 'wisps': [list(p) for p in spots], 'nightshadeLoops': [list(p) for p in shades]},
  'backdrop': "Off the south edge, the city's last lit lamp and the order's wall with the lift's column over it; on the north horizon, the depths funnel, seen only when its lightning flickers. In the dressing, small signs of the children who pick this field by day: a dropped sack, a picked-over heap.",
  'notes': ["Every quarter is the same ground turned a quarter: 2 guilds take opposite corners, 3 or 4 take three or four.",
            "Wisps rise on the 40 spots (10 a quarter) in the dark ring between the corner lamps and the brazier's glow; the heaps make each pull a choice of line.",
            "Nightshades walk slow loops through the dark between the posts; their loop marks are where each one turns."]}
json.dump(DF, open('dark-field.json', 'w'), indent=1)
g2 = rows_get(DF['rows'], -R, -R)
r2 = flood(g2, starts[0], lambda c: c == '.')
print('field walkable', len(r2), 'all starts joined', all(tuple(s) in r2 for s in starts), 'all wisps reachable', all(tuple(s) in r2 for s in spots))

# ---------------- plan pictures
COL = {'^': (200, 170, 120), '|': (90, 70, 50), 'v': (170, 200, 230), 'h': (120, 84, 54), 'u': (120, 70, 60), 't': (150, 110, 70), 'o': (214, 196, 160), '.': (214, 196, 160), ',': (190, 176, 150), '#': (60, 52, 46), 'E': (150, 100, 50), 'w': (170, 200, 230), 'C': (120, 80, 50), 'S': (90, 60, 50), 'T': (150, 110, 70), 'b': (170, 130, 90),
       'B': (150, 100, 50), 'k': (140, 100, 60), 'c': (165, 125, 80), 'J': (230, 200, 120), 'G': (120, 150, 110), 'D': (110, 100, 90), 'l': (255, 210, 120), '_': (200, 190, 170), ' ': (245, 242, 236),
       'X': (230, 120, 40), 'L': (255, 210, 110), 'P': (90, 90, 110), 'H': (95, 85, 75)}
def wrap(d, txt, w):
    out, line = [], ''
    for x in txt.split():
        if d.textlength((line + ' ' + x).strip(), font=FS) > w: out.append(line); line = x
        else: line = (line + ' ' + x).strip()
    return out + [line]
def plan(B, T, title, marks, notes, fname, side=460, shade=None):
    rows, x0, y0 = B['rows'], B['frame']['x0'], B['frame']['y0']
    W, Hh = len(rows[0]) * T, len(rows) * T
    im = Image.new('RGB', (W + side, 1600), (250, 247, 240)); d = ImageDraw.Draw(im)
    X = lambda x: (x - x0 + 0.5) * T; Y = lambda y: (y - y0 + 0.5) * T + 44
    for i, r in enumerate(rows):
        for j, c in enumerate(r):
            col = COL.get(c, (255, 0, 255))
            if shade: col = tuple(int(v * shade(x0 + j, y0 + i) ) for v in col)
            d.rectangle([X(x0 + j) - T / 2, Y(y0 + i) - T / 2, X(x0 + j) + T / 2 - 1, Y(y0 + i) + T / 2 - 1], fill=col)
    d.text((8, 10), title, font=FT, fill=(30, 25, 20))
    ly = 48
    for n, (pts, c, label) in enumerate(marks, 1):
        for p in pts:
            r = T * 0.32 + 3; d.ellipse([X(p[0]) - r, Y(p[1]) - r, X(p[0]) + r, Y(p[1]) + r], fill=c, outline='white', width=2)
            d.text((X(p[0]), Y(p[1])), str(n), font=F, fill='white', anchor='mm')
        for k, l in enumerate(wrap(d, '%d. %s' % (n, label), side - 24)): d.text((W + 12, ly), l, font=FS, fill=c if k == 0 else (40, 35, 30)); ly += 16
        ly += 4
    ly += 8
    for t in notes:
        for l in wrap(d, t, side - 24): d.text((W + 12, ly), l, font=FS, fill=(80, 70, 60)); ly += 16
        ly += 5
    im.crop((0, 0, im.width, max(Hh + 60, ly + 10))).save(OUT + fname)
OR, BL, RD, GR, PU, GY, DK = (214, 110, 30), (40, 100, 200), (200, 40, 60), (40, 140, 70), (140, 60, 170), (80, 80, 80), (20, 20, 30)
S = HUB['spots']
plan(HUB, 26, 'The hub: the Fixer\'s room and yard (draft)', [
    ([S['enter']], BL, 'in from the street door (the city board\'s Fixer\'s door)'), ([S['solenne']], PU, 'her spot just inside the street window: first night only, then empty'), ([S['solenneBack']], PU, 'the last night: she comes in against the crowd and stands here'), ([S['rookStove']], OR, 'Rook by the stove, the last night'),
    ([S['fixer']], OR, 'the Fixer, behind his counter'), ([S['stairFoot']], GR, 'the stair up to the lounge; its foot by the street door'), (S['stand'], GY, 'a little standing room in the front room'),
    ([S['backWindow']], BL, "the high back window over his counter: the lit column over the order's wall"), ([S['jobsBoard']], GR, 'the jobs board'), ([S['arenaGate']], RD, 'the gate to the dark field'), (S['spareDoors'], GY, 'two spare doors, shut for now')],
    [HUB['about']] + HUB['notes'], 'hub-plan-9.png')
Su = UP['spots']
plan(UP, 26, "The hub's upstairs: the lounge (draft)", [([Su['arrive']], BL, 'up the stair from the front room'), (Su['seats'], GR, 'seats for the new people: two couches and a table with ten chairs (16)'), (Su['lamps'], OR, 'two lamps'), ([Su['stove']], OR, 'the stove')], [UP['about']] + UP['notes'], 'hub-upstairs-plan-1.png')
S = DF['spots']
glow = lambda x, y: 1.0 if (math.hypot(x, y) < 6 or any(math.hypot(x - a, y - b) < 4 for a, b in S['lamps'])) else 0.62
if REDRAW_FIELD:  # plan-1 stands; new versions get new names
    plan(DF, 16, 'The dark field: a base-game shrine for 2 to 4 guilds (draft)', [
    ([S['brazier']], OR, 'the brazier: the main pool of light'), (S['starts'], BL, "a guild's corner start"), (S['lamps'], OR, "each corner's lamp, lit from the start: a safe pool"),
    (S['wisps'], GR, 'wisp spots, 10 a quarter, in the dark ring'), (S['nightshadeLoops'], DK, 'where the nightshades turn on their loops (never scored; light snuffs them)'), (S['posts'], GY, 'cold road posts: scenery for now')],
    [DF['about']] + DF['notes'] + [DF['backdrop']], 'dark-field-plan-1.png', shade=glow)
