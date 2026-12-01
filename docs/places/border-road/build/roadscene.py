# python3 roadscene.py : preview of the border road mid-run (L1 full, L2 just lit by Fen), -> RDs.args, RDmap.json, RDview.json
import json, math
R = '/mnt/project-files/sogni/lanternfall/production/places/'
B = json.load(open(R + 'border-road/build/board.json')); PC = json.load(open(R + 'border-road/build/pieces.json'))['pieces']
M = {'path-lamp': R + 'low-one/path-lamp.glb', 'wreck-rubble': R + 'wreck/models/wreck-rubble.glb', 'yard-wall-stub': R + 'crew-yard/models/yard-wall-stub.glb'}
A = ['RDground.glb', 0, 0, 0, R + 'crew-yard/models/yard-walls.glb', 0, 0, 0, R + 'crew-yard/models/yard-gate-open.glb', 0, -11, 0]
for x, y, a in [(-15.8, -13.2, 25), (-8.5, -13.6, -10), (8.5, -13.8, 40)]: A += [M['yard-wall-stub'], x, y, a]
for p in PC: A += [M[p['m']], p['at'][0], p['at'][1], p.get('yaw', 0)]
open('RDs.args', 'w').write(' '.join(map(str, A)))
po = {p['id']: p for p in B['posts']}
L = []
def lamp(x, y, r, bulb=True): L.append({'p': [x + 0.25, 1.35, y], 'c': 0xffb468, 'i': 10 * r * r / 9, 'd': r * 1.7, 'bulb': 0.1 if bulb else 0})
lamp(-2.2, -54.4, 6); lamp(2.2, -54.4, 6); L.append({'p': [0, 4, -58], 'c': 0xffb070, 'i': 120, 'd': 16})      # the camp's lit border spilling out to y -48
lamp(*po['L1']['at'], 7.5); lamp(*po['L2']['at'], 3)
for y in range(-11, -8): pass
L.append({'p': [0, 5, -6], 'c': 0x9fb0d0, 'i': 30, 'd': 14})   # faint: the yard beyond, cold
C = {'rook': 0x5d7fa8, 'fen': 0x5a5a62, 'out': 0xb58a3c, 'crew': 0x9a7a5a, 'shade': 0x30343f}
F = []
F.append({'p': [-1.5, -31.5], 'c': C['rook'], 'h': 1.75, 'label': 'rook'})
F.append({'p': po['L1']['fen'], 'c': C['fen'], 'h': 1.3, 'label': 'fen'})
F.append({'p': po['L1']['crew']['outrider'], 'c': C['out'], 'h': 1.8, 'label': 'out'})
F.append({'p': po['L1']['crew']['pack'], 'c': C['crew'], 'h': 1.75, 'label': 'crew'}); F.append({'p': po['L1']['crew']['tend'], 'c': C['crew'], 'h': 1.7, 'label': 'crew'})
F.append({'p': [-1, -46], 'c': C['crew'], 'h': 1.75, 'label': 'crew'}); F.append({'p': [1, -50], 'c': C['crew'], 'h': 1.75, 'label': 'crew'})
import random; random.seed(5)
lx, ly = po['L2']['at']; shades = []
for k in range(22):
    a = random.random() * 2 * math.pi; r = 3.6 + random.random() * 11; x, y = lx + r * math.cos(a), ly + r * math.sin(a)
    if -16 < x < 16 and -46 < y < -14 and math.hypot(x - po['L1']['at'][0], y - po['L1']['at'][1]) > 8: F.append({'p': [x, y], 'c': C['shade'], 'h': 1.85, 'o': 0.55, 'glow': 0, 'label': 'shade'})
W = []
for k in range(10):
    a = random.random() * 2 * math.pi; r = 5 + random.random() * 6; x, y = lx + r * math.cos(a), ly + r * math.sin(a)
    if -16 < x < 16 and y < -14: W.append([round(x, 1), round(y, 1)])
base = {'lights': L, 'figures': F, 'boxes': [], 'wisps': W, 'cloud': 24}
json.dump({**base, 'ambient': 1.4, 'moon': 0.35, 'sun': 1.6, 'exposure': 1.1, 'w': 1480, 'h': 2040, 'cams': [{'name': 'map', 'pos': [0, 60, -34], 'target': [0, 0, -34], 'up': [0, 0, -1], 'ortho': [-17, 17, 23.45, -23.45], 'noCloud': True}]}, open('RDmap.json', 'w'))
json.dump({**base, 'exposure': 1.3, 'w': 1280, 'h': 800, 'cams': [
    {'name': 'game-camera-mid-run', 'pos': [-1, 24, -14], 'target': [-1, 0, -33], 'fov': 45, 'noCloud': True},
    {'name': 'down-the-road-from-L1', 'pos': [0.3, 2.4, -46], 'target': [-1.5, 1.0, -30], 'fov': 55},
    {'name': 'the-camp-gate-at-the-start', 'pos': [0, 22, -36], 'target': [0, 0, -52], 'fov': 45, 'noCloud': True}]}, open('RDview.json', 'w'))
print(len(F), len(W))
