# python3 render.py : labelled plans of the three boards -> ../sketches/*.png (maps thread, 1 Dec 2026)
import json, math
from PIL import Image, ImageDraw, ImageFont
from p2lib import flood, rows_get, rt
OUT = '/mnt/project-files/sogni/lanternfall/production/places/part2-after-run4/sketches/'
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 14); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13); FT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
COL = {'.': (226, 214, 186), ',': (150, 140, 110), '"': (120, 150, 90), '~': (70, 120, 170), 'a': (178, 160, 130), 'B': (230, 140, 50), 'S': (110, 96, 80), 'r': (125, 110, 92), 'm': (90, 90, 100),
       'o': (110, 96, 80), 'E': (95, 85, 72), '#': (60, 52, 46), 'g': (40, 40, 50), 'w': (255, 248, 170), 'H': (88, 80, 92), 'W': (40, 34, 44), 'G': (190, 160, 70), 'P': (255, 200, 90), 'L': (255, 170, 60),
       ':': (120, 110, 120), 'd': (150, 70, 50), 'n': (110, 150, 180), 'K': (255, 120, 40), 'b': (170, 130, 80), '@': (160, 110, 60), 'T': (200, 180, 120)}
def wrap(d, txt, w):
    words = txt.split(); line = ''; out = []
    for x in words:
        if d.textlength((line + ' ' + x).strip(), font=FS) > w: out.append(line); line = x
        else: line = (line + ' ' + x).strip()
    return out + [line]
def plan(B, T, title, marks, notes, fname, shade=None, tint=None, side=420):
    rows, x0, y0 = B['rows'], B['frame']['x0'], B['frame']['y0']
    W, H = len(rows[0]) * T, len(rows) * T
    im = Image.new('RGB', (W + side, max(H + 50, 200)), (250, 247, 240)); d = ImageDraw.Draw(im)
    X = lambda x: (x - x0 + 0.5) * T; Y = lambda y: (y - y0 + 0.5) * T + 40
    for i, r in enumerate(rows):
        for j, c in enumerate(r):
            col = COL.get(c, (200, 0, 200)); x, y = x0 + j, y0 + i
            if tint and tint(x, y): col = tuple(int(v * 0.65 + t * 0.35) for v, t in zip(col, tint(x, y)))
            if shade and shade(x, y): col = tuple(int(v * 0.35) for v in col)
            d.rectangle([X(x) - T / 2, Y(y) - T / 2, X(x) + T / 2 - 1, Y(y) + T / 2 - 1], fill=col)
    d.text((8, 8), title, font=FT, fill=(30, 25, 20))
    ly = 48
    for n, (p, c, label, kind) in enumerate(marks, 1):
        if kind == 'path':
            d.line([(X(q[0]), Y(q[1])) for q in p], fill=c, width=3); q = p[-1]
        else: q = p
        r = T * 0.5 + 3; d.ellipse([X(q[0]) - r, Y(q[1]) - r, X(q[0]) + r, Y(q[1]) + r], fill=c, outline='white', width=2)
        d.text((X(q[0]), Y(q[1])), str(n), font=F, fill='white', anchor='mm')
        for k, l in enumerate(wrap(d, '%d. %s' % (n, label), side - 24)): d.text((W + 12, ly), l, font=FS, fill=c if k == 0 else (40, 35, 30)); ly += 16
        ly += 4
    ly += 8
    for t in notes:
        for l in wrap(d, t, side - 24): d.text((W + 12, ly), l, font=FS, fill=(70, 60, 50)); ly += 16
        ly += 4
    im.save(OUT + fname); return im
OR, BL, RD, GR, PU, GY = (214, 110, 30), (40, 100, 200), (200, 40, 60), (40, 140, 70), (140, 60, 170), (80, 80, 80)
# --- wayside, three dusk panels
Wd = json.load(open('wayside-fire.json'))
cl = lambda y: -6 + 1.8 * math.sin((y + 16) / 32 * math.pi * 1.2)
dd = lambda x, y: min(abs(x - cl(y)), math.hypot(x, y) - 1.5)
Dk = Wd['dusk']
for tick, nm in [(0, 'a-start'), (100, 'b-half'), (200, 'c-end')]:
    hw = Dk['startHalfWidth'] - (Dk['startHalfWidth'] - Dk['endHalfWidth']) * tick / Dk['ticks']
    marks = [(Wd['run5']['arrive']['path'], GR, 'they walk in from the yard road (north); his run starts at the rim', 'path'),
             (Wd['run5']['solenne'], PU, 'Solenne sits with her back to the fire, watching the dark over the wall; once, she turns to watch his long walk round', 'pt'), (Wd['run5']['fen'], OR, 'Fen sits by her, points at lights, silent', 'pt'),
             ([5, 2], GY, 'the waystation\'s broken wall, open to the road', 'pt'), ([round(cl(-7) - 3.5), -7], GY, 'a milestone: the way to the city', 'pt'), (Wd['stream']['bridge'][0], GY, 'the footbridge: the one way over the stream, a long walk from the fire', 'pt')]
    if tick == 200: marks += [(Wd['camp1']['seats']['rook'], BL, 'camp 1: Rook sits here to start it; Solenne turns to the fire', 'pt')]
    plan(Wd, 18, 'The wayside fire, run 5: dusk at %d of 200 ticks' % tick, marks,
         ['Pale tiles: the road and the old paving, which hold the light longest. Dark band: dusk has taken it; wisps there are asleep. Light wisps: the 20 fixed spots, half over the stream, 12 banks needed.',
          'Dusk comes in from both sides toward the road and the brazier (lit %.1f out now).' % hw],
         'wayside-fire-dusk-%s.png' % nm, shade=lambda x, y, hw=hw: dd(x, y) > hw)
# --- culvert
Cd = json.load(open('culvert.json'))
marks = [(Cd['brazier'], OR, 'the brazier on the culvert\'s old apron (north bank)', 'pt'), ([-7, -15], RD, 'exit A: the culvert tunnel under the road, a dry ledge 7 wide beside the water', 'pt'),
         ([11, 14], RD, 'exit B: the gully breach in the south wall, 5 wide', 'pt'), ([0, 4], GY, 'the fallen arch: the one dry way over the stream (5 wide)', 'pt'),
         (Cd['fen']['route'], OR, 'Fen: from the reeds by the tunnel mouth to the brazier, one light at a time', 'path'),
         (Cd['run6']['solenne'], PU, 'Solenne at the rim; steps in for the boy only (that save is the loss)', 'pt'),
         ([18, 4], GY, 'the drain grate: the stream leaves under the wall', 'pt'),
         (Cd['camp2']['seats']['solenneStep'], PU, 'camp 2: Solenne\'s one step nearer the fire', 'pt'),
         ([[16.5, 7.5], [6, -6]], PU, 'Solenne\'s sweep: the far-bank cluster of 4 lights, pulled over the water into the fire in one go just before the offspring comes', 'path'),
         ([17, 13], GY, 'the way into the cluster\'s pocket, past a spur of fallen blocks: about 44 tiles from the fire, so they are hers, not his', 'pt')]
plan(Cd, 20, 'The ruined culvert, run 6 and camp 2', marks,
     ['6 lights on the near bank (4 in Fen\'s reeds), 12 on the far bank, and the cluster of 4 by the grate that always spawns. Far-bank lights pulled toward the water stop at the bank (R13), so they come over the arch.',
      'Rook\'s far-bank work takes him over the arch and away from the boy, who works by exit A. The offspring fits both exits and the arch.'], 'culvert-plan-2.png')
# --- city
Kd = json.load(open('wreck-city.json'))
gk = rows_get(Kd['rows'], Kd['frame']['x0'], Kd['frame']['y0'])
areas = {r: flood(gk, rt(Kd[r]['start']['rook']), lambda c: c in '.:w', Kd['closed'][r]) for r in ('run7', 'run8', 'run9')}
TINT = {'run7': (230, 120, 40), 'run8': (60, 120, 220), 'run9': (60, 170, 90)}
def tint(x, y):
    for r, A in areas.items():
        if (x, y) in A: return TINT[r]
D = Kd['doors']
marks = [(Kd['arrival']['path'], GR, 'arrival: the road from the south-west, up the Fixer\'s street to his door', 'path'),
         (D['fixer']['at'], RD, 'the Fixer\'s door', 'pt'), (Kd['arrival']['fenRuns'], OR, 'Fen runs to his mother\'s door, 14 down the street', 'path'),
         (Kd['run7']['cart'], (200, 90, 20), 'run 7: the porter pulls the cart up the wall lane (51 tiles, four corners); street lamps gutter; the gate\'s two lamps are the curfew clock', 'path'),
         (Kd['features']['liftColumn']['at'], (190, 150, 30), 'the small gate and, behind the wall, the lift\'s lit column (run 7 ends here)', 'pt'),
         ([27.5, -4], BL, 'run 8: the lamp line, six lamps up a straight shop street', 'pt'), (Kd['run8']['end']['zohra'], BL, 'Zohra\'s door at the head of the line; the niece\'s window beside it', 'pt'),
         ([38, -8], RD, 'run 8: cross alleys where thieves come from (the east ones run on into the city)', 'pt'),
         (Kd['run9']['brazier'], GR, 'run 9: the Fixer\'s warehouse yard and brazier; three turning alleys, legs no longer than the beam; lights behind crate barricades; the bell tower', 'pt')]
plan(Kd, 9, 'The wreck city: one map for the arrival and runs 7 to 9', marks,
     ['Tints: orange run 7\'s ground, blue run 8\'s, green run 9\'s (each run closes its streets with shutters, carts and the Fixer\'s people).',
      'Dark grey: buildings. Black band: the order\'s wall; the lift stands behind it.'], 'wreck-city-plan-1.png', tint=tint, side=460)
print('ok')
