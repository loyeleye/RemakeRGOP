import json, math, sys
from PIL import Image, ImageDraw, ImageFont
R = '/mnt/project-files/sogni/lanternfall/production/places/border-road/'
B = json.load(open(R + 'build/board.json')); im = Image.open('rd/map/map.png').convert('RGB'); Wm, Hm = im.size
px = lambda x, y: ((x + 17) / 34 * Wm, (y + 57.45) / 46.9 * Hm); s = Wm / 34
out = Image.new('RGB', (Wm + 900, Hm), (16, 18, 26)); out.paste(im, (0, 0)); d = ImageDraw.Draw(out, 'RGBA')
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 24); FB = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 30); f20 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
def ring(x, y, r, col, w=3):
    cx, cy = px(x, y); d.ellipse([cx - r * s, cy - r * s, cx + r * s, cy + r * s], outline=col, width=w)
for p in B['posts']:
    x, y = p['at']; ring(x, y, 7.5, (255, 200, 110, 200)); ring(x, y, 3, (255, 200, 110, 120), 2)
L2 = [p for p in B['posts'] if p['id'] == 'L2'][0]; ring(*L2['at'], 5, (190, 230, 255, 160), 2); ring(*L2['at'], 11, (190, 230, 255, 160), 2)
items = [((0, -55), 'The camp gate. The camp is a sketch only until Ladi rules on it; its lit border reaches y -48 (the start)'),
         ((0, -51), 'Rook\'s start, with Fen beside him')]
for p in B['posts']:
    items.append((tuple(p['at']), f"{p['id']}: lamp post on the road's {p['side']} edge. Rings: 3 when Fen lights it, 7.5 after three banks"))
    items.append((tuple(p['fen']), f"Fen's spot at {p['id']}: he lights the next lamp from here"))
items.append((tuple(B['posts'][0]['crew']['outrider']), 'Crew spots at each post (shown at L1): Outrider on the centre line, one at the pack spot, one tending the lamp'))
items.append(((L2['at'][0] - 8.5, L2['at'][1] + 3), 'Blue rings (shown for L2): the band 5 to 11 from the newest post where its lights lie'))
items.append(((11, -44), 'Past 11: pure dark, no lights, where the nightshades come from'))
items.append(((0, -12.5), 'The brazier yard\'s gate and lit apron, as built. L4 at full reaches it'))
for i, ((x, y), t) in enumerate(items):
    cx, cy = px(x, y); d.ellipse([cx - 17, cy - 17, cx + 17, cy + 17], fill=(255, 214, 90), outline=(20, 20, 20), width=2); n = str(i + 1); w = d.textlength(n, font=f20); d.text((cx - w / 2, cy - 12), n, font=f20, fill=(20, 20, 20))
ox = Wm + 40; d.text((ox, 40), 'The border road, draft 2', font=FB, fill='white')
d.text((ox, 84), 'Mid-run: L1 at full, L2 just lit. Board tiles from the yard\'s brazier.', font=F, fill=(200, 200, 200))
d.text((ox, 116), 'Numbers: the gameplay thread\'s draft, not yet bot-tested.', font=F, fill=(200, 200, 200))
y = 180
for i, (_, t) in enumerate(items):
    d.ellipse([ox, y, ox + 34, y + 34], fill=(255, 214, 90)); n = str(i + 1); w = d.textlength(n, font=f20); d.text((ox + 17 - w / 2, y + 5), n, font=f20, fill=(20, 20, 20))
    line = ''; yy = y
    for wd in t.split():
        if d.textlength(line + ' ' + wd, font=F) > 780: d.text((ox + 50, yy + 4), line.strip(), font=F, fill='white'); yy += 32; line = wd
        else: line += ' ' + wd
    d.text((ox + 50, yy + 4), line.strip(), font=F, fill='white'); y = yy + 50
out.save(R + 'sketches/border-road-map-2.jpg', quality=88)
