# python3 camp1-seats.py : camp 1 at the wayside fire, the seats and which way each faces, now and as proposed (maps thread, 5 Dec).
import json, math
from PIL import Image, ImageDraw, ImageFont
d0 = json.load(open('wayside-fire.json')); rows = d0['rows']; fr = d0['frame']
X0, Y0 = fr['x0'], fr['y0']
cx0, cx1, cy0, cy1 = -10, 13, -9, 9            # the crop round the fire
T = 30
C = {'.': (214, 200, 170), ',': (120, 110, 88), 'B': (60, 50, 45), 'S': (150, 140, 125), 'r': (140, 125, 105), 'm': (170, 165, 150), 'w': (120, 110, 88), '~': (70, 110, 150), 'b': (140, 100, 60)}
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 14); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14); FT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
def panel(title, seats):
    W, H = (cx1 - cx0 + 1) * T, (cy1 - cy0 + 1) * T
    im = Image.new('RGB', (W, H + 34), (250, 247, 240)); d = ImageDraw.Draw(im)
    d.text((6, 6), title, font=FT, fill=(30, 25, 20))
    X = lambda x: (x - cx0 + 0.5) * T; Y = lambda y: (y - cy0 + 0.5) * T + 34
    for y in range(cy0, cy1 + 1):
        for x in range(cx0, cx1 + 1):
            c = rows[y - Y0][x - X0]
            d.rectangle([X(x) - T / 2, Y(y) - T / 2, X(x) + T / 2 - 1, Y(y) + T / 2 - 1], fill=C.get(c, (0, 0, 0)))
    # the fire's light
    d.ellipse([X(0) - 5 * T, Y(0) - 5 * T, X(0) + 5 * T, Y(0) + 5 * T], outline=(240, 160, 40), width=2)
    d.ellipse([X(0) - 1.3 * T, Y(0) - 1.3 * T, X(0) + 1.3 * T, Y(0) + 1.3 * T], fill=(255, 150, 50), outline=(120, 50, 20), width=3)
    d.text((X(0), Y(0)), 'fire', font=F, fill=(60, 20, 0), anchor='mm')
    for name, (x, y), ang, col in seats:
        d.ellipse([X(x) - 11, Y(y) - 11, X(x) + 11, Y(y) + 11], fill=col, outline='white', width=2)
        a = math.radians(ang); ex, ey = X(x) + math.cos(a) * 34, Y(y) + math.sin(a) * 34
        d.line([X(x), Y(y), ex, ey], fill=col, width=4)
        d.polygon([(ex + math.cos(a) * 10, ey + math.sin(a) * 10), (ex + math.cos(a + 2.4) * 9, ey + math.sin(a + 2.4) * 9), (ex + math.cos(a - 2.4) * 9, ey + math.sin(a - 2.4) * 9)], fill=col)
        d.text((X(x) + 14, Y(y) + 12), name, font=F, fill=(20, 15, 10))
    return im
def face(frm, to): return math.degrees(math.atan2(to[1] - frm[1], to[0] - frm[0]))
R, Sn, Fn = (-2.6, 1.2), (3.4, 0.4), (0.2, 2.6)
now = [('Rook', R, face(R, (0, 0)), (40, 100, 200)), ('Solenne', Sn, 0, (150, 60, 170)), ('Fen (the boy)', Fn, face(Fn, (0, 0)), (40, 140, 70))]
Sp, Fp = (2.2, 2.8), (0.4, -2.4)
new = [('Rook', R, face(R, (0, 0)), (40, 100, 200)), ('Solenne', Sp, 70, (150, 60, 170)), ('Fen (the boy)', Fp, face(Fp, (0, 0)), (40, 140, 70))]
def turn(seat, facing, target): return round(abs((face(seat, target) - facing + 180) % 360 - 180))
a = panel('Camp 1 now: Rook is straight behind her (%d deg)' % turn(Sn, 0, R), now)
b = panel('Proposed: Rook over her right shoulder (%d deg)' % turn(Sp, 70, R), new)
out = Image.new('RGB', (a.width * 2 + 20, a.height + 170), (250, 247, 240)); out.paste(a, (0, 0)); out.paste(b, (a.width + 20, 0))
d = ImageDraw.Draw(out)
notes = ['Camp 1 at the wayside fire (x east, y south; the road runs north-south on the left, the stream on the right). Arrows: which way each faces. Ring: the fire\'s full light.',
         'Behind them in a close picture: the low cold-iron brazier, now lit; the old paving round it; the waystation\'s broken low wall (grey stubs) on the east, and past it the stream and the dark;',
         'the road\'s pale stones on the west, the milestone up the road to the north-west, low rubble heaps. No wreck at this camp.',
         'Proposed: Solenne sits at the paving\'s south-east edge, back still to the fire, watching the dark over the wall\'s south end; Fen moves to his run 5 place north of the fire so he isn\'t between them.']
y = a.height + 8
for n in notes: d.text((10, y), n, font=FS, fill=(40, 35, 30)); y += 22
out.save('../sketches/camp1-seats-1.png')
print(turn(Sn, 0, R), turn(Sp, 70, R), 'fire from her new seat', turn(Sp, 70, (0, 0)), 'Fen from her', turn(Sp, 70, Fp))
