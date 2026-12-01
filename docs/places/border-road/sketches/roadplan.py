# python3 roadplan.py OUT.png : rough plan of the border road (draft 1), camp gate in the north, the brazier yard's gate in the south
from PIL import Image, ImageDraw, ImageFont
import math
S = 22; X0, X1, Y0, Y1 = -20, 20, -66, 14
W, Hh = (X1 - X0) * S + 700, (Y1 - Y0) * S
im = Image.new('RGB', (W, Hh), (12, 13, 20)); d = ImageDraw.Draw(im)
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 17); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
P = lambda x, y: ((x - X0) * S, (y - Y0) * S)
def circ(x, y, r, fill, outline=None):
    a, b = P(x - r, y - r); c, e = P(x + r, y + r); d.ellipse([a, b, c, e], fill=fill, outline=outline, width=2)
def box(x0, y0, x1, y1, fill, outline=None):
    d.rectangle([*P(x0 - .5, y0 - .5), *P(x1 + .5, y1 + .5)], fill=fill, outline=outline, width=2)
# the road's centre line: from the camp gate (0, -54) south to the yard's apron (0, -15), with a gentle S bend
cl = lambda y: 2.5 * math.sin((y + 54) / 39 * 2 * math.pi)
lamps = [(-48, 'L0 camp gate lamps (lit at the start)'), (-41, 'L1'), (-34, 'L2'), (-27, 'L3'), (-20, 'L4')]
# lit pools
circ(0, -55, 6, (58, 46, 30)); 
for y, _ in lamps[1:]: circ(cl(y) + 1.6, y, 4, (40, 34, 24), (90, 70, 40))
circ(0, -7, 15, (40, 34, 24))
# road
for y in range(-54, -14):
    x = cl(y); box(round(x) - 2, y, round(x) + 2, y, (88, 80, 70))
# yard
box(-12, -10, 12, 10, (70, 62, 48)); d.rectangle([*P(-13, -11), *P(13, 11)], outline=(200, 190, 170), width=4)
box(-1, -11, 1, -11, (88, 80, 70)); box(-3, -14, 3, -12, (88, 80, 70))
box(-1, -1, 1, 1, (255, 200, 60))
# camp (draft: a small lit camp north of the road)
d.rectangle([*P(-9, -64), *P(9, -54)], outline=(200, 190, 170), width=4); box(-8, -63, 8, -55, (70, 62, 48)); box(-1, -54, 1, -54, (88, 80, 70))
circ(-4, -59, 0.9, (255, 140, 60))
# ruin pieces along the road
import random; random.seed(4)
for y in range(-52, -16, 3):
    for side in (-1, 1):
        if random.random() < 0.55:
            x = cl(y) + side * (4 + random.random() * 4); box(round(x), y, round(x) + random.choice([0, 1]), y, (120, 118, 110))
# posts
for y, t in lamps:
    x = cl(y) + 1.6 if y != -48 else 0
    if y == -48:
        for gx in (-2, 2): circ(gx, -54.5, 0.45, (255, 200, 110))
    else: circ(x, y, 0.45, (255, 200, 110))
# nightshades thick in the dark ahead (shown for the start: everything south of L0's light)
random.seed(9)
for k in range(26):
    y = -46 + random.random() * 28; x = cl(y) + random.choice([-1, 1]) * (2 + random.random() * 8)
    circ(x, y, 0.35, (70, 76, 100))
# wisps seen in the dark
random.seed(2)
for k in range(9):
    y = -45 + random.random() * 26; x = cl(y) + random.choice([-1, 1]) * (2.5 + random.random() * 6); circ(x, y, 0.28, (190, 230, 255))
# labels
def lab(x, y, n):
    cx, cy = P(x, y); d.ellipse([cx - 13, cy - 13, cx + 13, cy + 13], fill=(255, 214, 90)); w = d.textlength(n, font=F); d.text((cx - w / 2, cy - 10), n, font=F, fill=(20, 20, 20))
L = [((0, -60), 'The crew\'s camp: small, walled, its border lit (draft; is this a new place? see the notes)'),
     ((0, -54), 'The camp gate. The run starts here, inside L0\'s light'),
     ((cl(-41) + 1.6, -41), 'L1, L2, L3, L4: lamp posts on the road about 7 tiles apart, dark at the start'),
     ((cl(-34) - 7, -36), 'Dark ground either side, thick with nightshades: wisps can be seen here but not reached'),
     ((cl(-30) + 6, -30), 'The road: an old street, about 5 wide, through fallen and scavenged buildings'),
     ((0, -13), 'The yard\'s gate and apron (as built): the road joins the brazier yard here'),
     ((0, 0), 'The brazier yard, as built for runs 3 and 4')]
for i, ((x, y), t) in enumerate(L): lab(x, y, str(i + 1))
ox = (X1 - X0) * S + 30; d.text((ox, 30), 'The border road, plan draft 1 (rough)', font=FB, fill='white')
d.text((ox, 62), 'Maps thread, 29 Nov. To agree with gameplay first.', font=F, fill=(200, 200, 200))
y = 110
for i, (_, t) in enumerate(L):
    d.ellipse([ox, y, ox + 26, y + 26], fill=(255, 214, 90)); d.text((ox + 8, y + 3), str(i + 1), font=F, fill=(20, 20, 20))
    words = t.split(); line = ''; yy = y
    for w in words:
        if d.textlength(line + ' ' + w, font=F) > 600: d.text((ox + 40, yy + 3), line.strip(), font=F, fill='white'); yy += 24; line = w
        else: line += ' ' + w
    d.text((ox + 40, yy + 3), line.strip(), font=F, fill='white'); y = yy + 40
d.text((ox, y + 10), 'Tiles: x east, y south, from the yard\'s brazier. 1 tile = 1 m. North up.', font=F, fill=(200, 200, 200))
d.text((ox, y + 36), 'Pale points: wisps. Blue-grey points: nightshades.', font=F, fill=(200, 200, 200))
im.save(__import__('sys').argv[1])
