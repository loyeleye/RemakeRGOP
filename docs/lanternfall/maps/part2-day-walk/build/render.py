# python3 render.py : labelled plans of the day walk's four stretches -> ../sketches/walk-*.png (maps thread, 3 Dec 2026)
import json, sys
sys.path.insert(0, '../../part2-after-run4/build')
from PIL import Image, ImageDraw, ImageFont
OUT = '../sketches/'
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 13); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13); FT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
COL = {'r': (196, 172, 130), '.': (224, 214, 186), 'y': (214, 196, 150), 'd': (120, 80, 50), 'p': (150, 130, 100), '#': (80, 70, 62), 'H': (120, 96, 82),
       'c': (170, 110, 50), 'l': (240, 190, 80), 'P': (90, 90, 110), 'S': (200, 60, 50), 'x': (60, 52, 58), ' ': (238, 234, 226)}
TINT = {'morning': (200, 215, 235), 'noon': (255, 255, 255), 'afternoon': (255, 225, 180), 'dusk': (235, 160, 120)}
def wrap(d, txt, w):
    out, line = [], ''
    for x in txt.split():
        if d.textlength((line + ' ' + x).strip(), font=FS) > w: out.append(line); line = x
        else: line = (line + ' ' + x).strip()
    return out + [line]
OR, BL, RD, GR, PU, GY = (214, 110, 30), (40, 100, 200), (200, 40, 60), (40, 140, 70), (140, 60, 170), (60, 60, 60)
def plan(f, out, tint, marks, T=14, side=440):
    D = json.load(open(f)); rows, y0 = D['rows'], D['frame']['y0']
    W, H = len(rows[0]) * T, len(rows) * T
    im = Image.new('RGB', (W + side, max(H + 60, 1200)), (250, 247, 240)); d = ImageDraw.Draw(im)
    X = lambda x: (x + 0.5) * T; Y = lambda y: (y - y0 + 0.5) * T + 50
    for i, r in enumerate(rows):
        for j, c in enumerate(r):
            col = COL.get(c, (255, 0, 255))
            if c != ' ': col = tuple(int(v * 0.8 + t * 0.2) for v, t in zip(col, TINT[tint]))
            d.rectangle([X(j) - T / 2, Y(y0 + i) - T / 2, X(j) + T / 2 - 1, Y(y0 + i) + T / 2 - 1], fill=col)
    d.line([(X(x), Y(y)) for x, y in D['road']], fill=(150, 120, 80), width=1)
    d.text((8, 10), D['title'] + '  (%s tiles of road)' % D['checks']['roadLength'], font=FT, fill=(30, 25, 20))
    ly = 50
    for n, (p, c, label) in enumerate(marks, 1):
        if isinstance(p[0], list):
            d.line([(X(q[0]), Y(q[1])) for q in p], fill=c, width=3); p = p[-1]
        r = T * 0.55 + 2; d.ellipse([X(p[0]) - r, Y(p[1]) - r, X(p[0]) + r, Y(p[1]) + r], fill=c, outline='white', width=2)
        d.text((X(p[0]), Y(p[1])), str(n), font=F, fill='white', anchor='mm')
        for k, l in enumerate(wrap(d, '%d. %s' % (n, label), side - 24)): d.text((W + 12, ly), l, font=FS, fill=c if k == 0 else (40, 35, 30)); ly += 16
        ly += 4
    ly += 6
    for t in [D['world'], D['light']] + D['notes']:
        for l in wrap(d, t, side - 24): d.text((W + 12, ly), l, font=FS, fill=(80, 70, 60)); ly += 16
        ly += 5
    im = im.crop((0, 0, im.width, max(H + 60, ly + 10)))
    im.save(OUT + out)
S = lambda f: json.load(open(f))['spots']
s = S('walk-1-morning.json')
plan('walk-1-morning.json', 'walk-1-morning-1.png', 'morning', [(s['rook'], BL, 'Rook starts here; the cut from run 5'), (s['solenne'], PU, 'Solenne, 5 ahead; Fen 1.5 behind her'),
     (s['post'], GY, 'the marker post, a few steps off the road: tap or wait for its lines'), (s['liftTalk'], GR, 'the lift talk fires here if he never closes on her')])
s = S('walk-2-noon.json'); z = s['riseZone']
plan('walk-2-noon.json', 'walk-2-noon-1.png', 'noon', [(s['rook'], BL, 'Rook starts here'), (s['solenne'], PU, 'Solenne, 5 ahead'),
     ([[z[0], z[3]], [z[0], z[1]], [z[2], z[1]], [z[2], z[3]]], OR, 'the rise: a spur of high ground off the crest; entering it is the stop'), (s['riseEdge'], RD, 'the edge: the land falls away; the wide picture'), (s['fenAtRise'], OR, 'Fen walks over and stands here')])
s = S('walk-3-afternoon.json'); z = s['yardZone']
plan('walk-3-afternoon.json', 'walk-3-afternoon-1.png', 'afternoon', [(s['rook'], BL, 'Rook starts here'), (s['solenne'], PU, 'Solenne, 5 ahead; she walks straight down the lane'),
     ([[z[0], z[3]], [z[0], z[1]], [z[2], z[1]], [z[2], z[3]]], OR, 'the yard behind the houses, through the gap: stepping in is the stop'), (s['lamp'], RD, 'the hooded lamp to tap'), (s['cart'], RD, 'the loaded handcart'),
     (s['doorway'], OR, "house 2's open back door: Fen looks in; the small grey hood on its hook"), (s['lastHouse'], GR, 'the last house\'s open door: the explore mark')])
s = S('walk-4-dusk.json')
plan('walk-4-dusk.json', 'walk-4-dusk-1.png', 'dusk', [(s['rook'], BL, 'Rook starts here'), (s['solenne'], PU, 'Solenne, 5 ahead'), (s['fork'], OR, 'the fork: the road bears right, the path leaves on the left'),
     (s['sign'], RD, 'the sign on its leaning post: PATH AHEAD HAS NO LAMPS. BEWARE OF NIGHTSHADES.'), (s['softWall'][-1], GY, 'the soft wall: past the sign his steps slow to nothing'), (s['shapes'][0], (20, 20, 30), 'the shapes stand at the path\'s far end, off the walkable ground'),
     (s['waitMark'], PU, 'her wait mark, 12 along the road past the fork, out of his view'), (s['roadEnd'], BL, "the road meets run 6's road from the west; run 6's brazier beat follows")])
