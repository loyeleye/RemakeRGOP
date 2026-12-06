# python3 city.py : the wreck city, one walkable map for the arrival, runs 7 to 9 and the beats between -> wreck-city.json.
# Maps thread, 1 Dec 2026. DRAFT, 0 Spark. Frame: x east, y south; the Fixer's door at (0, -3) on the north side of his street.
import json, math
from p2lib import Grid
X0, X1, Y0, Y1 = -46, 46, -52, 14
G = Grid(X0, X1, Y0, Y1, 'H')                     # everything not cut out is building
G.rect(X0, X1, Y0, -47, '#')                      # inside the order's walls: not on this board (the lift's column stands there)
G.rect(X0, X1, -46, -45, 'W')                     # the order's wall
G.rect(3, 6, -46, -45, 'G')                       # the small gate, 4 wide, under the lift's column
G.set(2, -45, 'K'); G.set(7, -45, 'K')            # the gate's two lamps: the curfew clock
# --- the Fixer's street: the low city's main street, east-west, 5 wide
G.rect(-40, 40, -2, 2, '.')
# --- the arrival: the road comes in from the south-west
G.rect(-28, -25, 3, Y1, '.')
# --- run 7: the wall lane, the Fixer's door up to the gate. 4 wide, three bends so each lamp hides the next stretch.
lane = [((3, 6), (-14, -3)), ((3, 12), (-18, -15)), ((9, 12), (-30, -19)), ((3, 12), (-34, -31)), ((3, 6), (-44, -35))]
for (xa, xb), (ya, yb) in lane: G.rect(xa, xb, ya, yb, '.')
G.rect(-2, 10, -44, -41, '.')                     # the gate's apron along the wall
cart = [[4.5, -3], [4.5, -16.5], [10.5, -16.5], [10.5, -32.5], [4.5, -32.5], [4.5, -42.5]]
L7 = len(cart)
plen = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(cart, cart[1:]))
# side alleys off the wall lane, 2 wide, dead ends 7 deep: where the lights are, and the nightshades
alleys7 = [((-4, 2), (-9, -8)), ((7, 13), (-11, -10)), ((13, 19), (-24, -23)), ((2, 8), (-25, -24)), ((13, 19), (-29, -28)), ((-3, 2), (-39, -38)), ((7, 13), (-37, -36))]
for (xa, xb), (ya, yb) in alleys7: G.rect(xa, xb, ya, yb, ':')
# the wall lane's own street lamps: on the building edge, guttering as their oil burns
lamps7 = [[2, -8], [7, -17], [13, -22], [8, -28], [13, -33], [2, -39]]
for p in lamps7: G.set(*p, 'P')
# --- run 8: the lamp line, from the Fixer's street north to Zohra's street. Shops both sides; six lamps (small braziers).
G.rect(26, 29, -36, -3, '.')                      # the lamp street, 4 wide, straight: you can see the whole line from its foot
G.rect(26, 42, -40, -37, '.')                     # Zohra's street, a short lane east at its head
lamps8 = [[25, -7], [30, -14], [25, -21], [30, -28], [30, -36], [38, -41]]
for p in lamps8: G.set(*p, 'L')
# cross alleys off the lamp line: where thieves come from, and where the lights lie
alleys8 = [((30, 36), (-9, -8)), ((21, 25), (-15, -14)), ((30, 36), (-21, -20)), ((21, 25), (-27, -26)), ((30, 36), (-33, -32)), ((19, 25), (-39, -38))]
legs8 = [((35, 36), (-12, -8)), ((35, 45), (-12, -11)), ((35, 36), (-24, -20)), ((35, 45), (-24, -23)), ((35, 36), (-33, -29)), ((35, 45), (-30, -29))]
for (xa, xb), (ya, yb) in alleys8 + legs8: G.rect(xa, xb, ya, yb, ':')
for y in (-12, -11, -24, -23, -30, -29): G.set(46, y, '#')
idle8 = [{'door': [30, -6], 'stand': [29, -6]}, {'door': [25, -29], 'stand': [26, -29]}]
for p in idle8: G.set(*p['door'], 'd')   # the east alleys run on off the board, into the rest of the city
# --- run 9: the Fixer's warehouse yard and its long straight alleys, west
G.rect(-26, -18, -24, -16, '.')                   # the warehouse yard
G.rect(-23, -21, -15, -3, '.')                    # the yard lane from the Fixer's street
G.rect(-23, -21, -21, -19, 'B')                   # the warehouse brazier (3 by 3)
# run 9 (runs v3): three turning alleys from the yard, each leg at most 8 (the beam's reach), so a light brought home
# stops at every corner and is pulled again from there. Off each route's far corners, side alleys barred by low crate
# barricades (the engine's well tile: no walking; wisps, sight and reach pass), with the lights 6 to 8 behind them.
routes9 = {'west': [(-26, -20), (-34, -20), (-34, -28), (-42, -28)], 'north': [(-20, -24), (-20, -32), (-28, -32), (-28, -40)], 'east': [(-18, -22), (-10, -22), (-10, -29)]}
for k, pts in routes9.items():
    for (ax, ay), (bx, by) in zip(pts, pts[1:]): G.rect(ax, bx, ay, by, ':')
    G.set(*pts[0], '.')
bars9 = {'west-far': {'from': (-42, -28), 'dir': (0, -1)}, 'west-corner': {'from': (-34, -20), 'dir': (0, 1)},
         'north-far': {'from': (-28, -40), 'dir': (-1, 0)}, 'north-corner': {'from': (-20, -32), 'dir': (0, -1)}, 'east-far': {'from': (-10, -29), 'dir': (0, -1)}}
lights9 = []
for k, b in bars9.items():
    (fx, fy), (dx, dy) = b['from'], b['dir']; b['barricade'] = [fx + dx, fy + dy]
    G.set(fx + dx, fy + dy, '@')
    for d in range(2, 10): G.set(fx + dx * d, fy + dy * d, '~' if (k == 'north-far' and 2 <= d <= 4) else ':')
    for d in (6, 8): lights9.append({'alley': k, 'at': [fx + dx * d, fy + dy * d], 'depth': d, 'stand': [fx, fy]})
G.set(-27, -25, 'T')                              # the bell tower at the yard's north-west corner: the buyers come at its bell
# --- doors (building faces; a door's stand tile is the street tile in front of it)
doors = {
 'fixer': {'at': [2, -3], 'stand': [2, -2], 'note': 'the Fixer\'s door, north side of his street, right beside the foot of the wall lane (the cart waits in the lane\'s mouth, 2 from it)'},
 'fenMother': {'at': [16, 3], 'stand': [16, 2], 'note': 'Fen\'s mother\'s door, down the Fixer\'s street on the south side, 14 east of his: far enough to run to, near enough to see'},
 'warehouse': {'at': [-22, -25], 'stand': [-22, -24], 'note': 'the Fixer\'s warehouse, north side of its yard'},
 'porter': {'at': [11, -3], 'stand': [11, -2], 'note': 'the porter\'s door, north side of the Fixer\'s street, 9 east of the Fixer\'s: the hub\'s optional street walk (the build thread, 6 Dec; the story thread\'s line "Away in, son.")'},
 'zohra': {'at': [40, -41], 'stand': [40, -40], 'note': 'Zohra\'s workshop at the head of the lamp line, north side of her street; a shutter window beside it at (41, -41) where the niece watches'},
}
for k, d in doors.items(): G.set(*d['at'], 'd')
G.set(41, -41, 'n')
fixersPeople = [{'door': [2, -12], 'stand': [3, -12]}, {'door': [13, -26], 'stand': [12, -26]}, {'door': [7, -35], 'stand': [6, -35]}]
for p in fixersPeople: G.set(*p['door'], 'd')
shops = [{'door': [25, -10], 'stand': [26, -10]}, {'door': [30, -17], 'stand': [29, -17]}, {'door': [25, -24], 'stand': [26, -24]}, {'door': [30, -31], 'stand': [29, -31]}, {'door': [25, -34], 'stand': [26, -34]}, {'door': [34, -41], 'stand': [34, -40]}]
for p in shops: G.set(*p['door'], 'd')
# wisps' spots in the run 7 and run 8 alleys (deep ends), run 9's in its alleys
def ends(alleys, n_from_end=(1, 4)):
    out = []
    for (xa, xb), (ya, yb) in alleys:
        horiz = (xb - xa) > (yb - ya)
        for k in n_from_end:
            if horiz:
                # the end away from the street is whichever end is not next to a '.' tile
                left_open = G.get(xa - 1, ya) == '.'
                x = xb - k + 1 if left_open else xa + k - 1
                out.append([x, ya])
            else:
                top_open = G.get(xa, ya - 1) == '.'
                y = yb - k + 1 if top_open else ya + k - 1
                out.append([xa, y])
    return out
w7 = ends(alleys7, (2, 5)); w8 = [w for w in ends([a for a in alleys8 if a[0][0] < 26], (2, 4))] + [[43, -12], [40, -11], [43, -24], [40, -23], [43, -30], [40, -29], [36, -10], [36, -22], [36, -31]]
for w in w7 + w8: G.set(*w, 'w')
for l in lights9: G.set(*l['at'], 'w')
# closures per run: shutters, carts and the Fixer's people closing a street for the run (tiles that act solid in that run only)
col = lambda x, ya, yb: [[x, y] for y in range(ya, yb + 1)]
row = lambda y, xa, xb: [[x, y] for x in range(xa, xb + 1)]
closed = {
 'run7': col(-5, -2, 2) + col(14, -2, 2) + col(-3, -44, -41) + col(11, -44, -41),
 'run8': col(19, -2, 2) + col(36, -2, 2),
 'run9': row(-2, -23, -21),
}
rows = G.rows()
out = {
 'look': 'built in and out of fallen island (story thread, from the world outline): tilted slabs of island rock as footings and walls, old masonry reused upside down and on its side, low-grounds timber, cloth and hood cloth patched over it. Ragged, never clean. Nothing may read as sky work in Part 2: no legible markings, no sky-style braziers or lamps. The order\'s wall and the lift\'s column are the opposite: newer dressed stone, built on purpose.',
 'about': 'The wreck city below the order\'s wall (Arc 1 Part 2): one walkable map for the arrival (beat 4), runs 7, 8 and 9, and the after-run beats at the gate, Zohra\'s door and the Fixer\'s door. Maps thread, 1 Dec 2026, following the gameplay thread\'s suggestion of one map. DRAFT, nothing seen by Ladi. x east, y south; the Fixer\'s door at (0, -3).',
 'frame': {'x0': X0, 'x1': X1, 'y0': Y0, 'y1': Y1},
 'legend': {'.': 'a street: walkable', ':': 'an alley, 2 wide (run 9\'s are 1 wide): walkable, dark', 'H': 'a building, solid', 'W': 'the order\'s wall, solid', 'G': 'the small gate, solid (opens a crack in the run 7 end only)',
            '#': 'not on this board (inside the walls, or the city running on)', 'P': 'a street lamp on the wall lane (run 7), solid', 'K': 'one of the gate\'s two plain lamps on the wall (not wards): lit from the start of run 7, they dim as the curfew glass runs and go out when the gate shuts; the gate\'s bell rings on the last stretch', '~': 'water: a flooded drain across the north route\'s far side alley (run 9): its lights come over it, the first time the lantern pulls over water (R16, the payoff of run 6)', '@': 'a low crate barricade with gaps across a side alley (run 9): the engine\'s well tile, so nobody walks past it but wisps, sight and reach pass', 'T': 'the warehouse\'s bell tower (run 9\'s clock), solid', 'L': 'a lamp on the lamp line (run 8): a small brazier on a post, solid',
            'B': 'the Fixer\'s warehouse brazier (run 9), solid', 'd': 'a door in a building face, solid', 'n': 'Zohra\'s shutter window, solid', 'w': 'a wisp\'s spot (walkable)'},
 'rows': rows,
 'features': {'beacons': [{'at': [260, -300], 'bearing': 'north-east, over the wall to the right of the lift\'s column'}, {'at': [-320, -120], 'bearing': 'west, low over the warehouse roofs'}], 'beaconsNote': 'distraction beacons (Ladi\'s rule via the gameplay thread): bright points far outside the city, kept lit to draw offspring away. Backdrop only, no play; about 300 tiles out, drawn as steady bright points on the horizon, brighter and whiter than any lamp below. The north-east one is in view up the wall lane (run 7) and the lamp line (run 8); the west one from the warehouse yard (run 9). Part 3\'s nest sits under one of them', 'liftColumn': {'at': [5, -50], 'note': 'the lift\'s lit column rising into the cloud beyond the wall, straight up from behind the gate. Seen from everywhere on the wall lane and down the Fixer\'s street at its foot (the lane\'s line points at it)'}},
 'doors': doors, 'fixersPeople': fixersPeople, 'shops': shops,
 'arrival': {'from': [-26.5, 13], 'path': [[-26.5, 13], [-26.5, 0], [0, 0]], 'fixerMeets': [2, -2], 'rookStops': [0, 0], 'solenneStops': [1, 1], 'fenStops': [-1, 1],
             'fenRuns': [[-1, 1], [16, 2]], 'wide': {'from': [-26.5, 2], 'note': 'the first wide picture of the city: from the road\'s mouth, the Fixer\'s street and, over the roofs, the wall and the lift\'s column'},
             'note': 'beat 4 on the map: they walk in on the road, turn up the Fixer\'s street, he meets them at his door. Coin to Solenne there. A door opens 14 down the street; Fen runs to it and does not look back. The Fixer then turns to Rook: the job is the lane at his elbow'},
 'lightSpots': 'wisp spots are where lights appear; a banked light comes back at its spot after a pause, as in the built runs, so the spot counts are not the run\'s totals',
 'run7': {'feeling': 'a rush: the gate shuts at curfew', 'start': {'rook': [5.5, -4], 'porter': [4, -4], 'cart': [4.5, -3]},
          'cart': cart, 'cartPathLength': round(plen, 1), 'laneWidth': 4, 'lamps': lamps7, 'alleys': [list(map(list, a)) for a in alleys7], 'wisps': w7,
          'end': {'cartAt': [4.5, -42.5], 'rookHeld': [4.5, -40], 'camera': 'holds on the shut gate and the lit column above it, Rook outside', 'cutTo': [2, -2], 'cutNote': 'then cut to the Fixer\'s door for the coin and the gate talk; no 51-tile walk back'},
          'closed': 'run7'},
 'run8': {'feeling': 'unnerving: every friendly face could be the next thief', 'start': {'rook': [27.5, -3]}, 'lamps': lamps8, 'alleys': [list(map(list, a)) for a in alleys8], 'wisps': w8,
          'thievesFrom': 'the three east cross alleys\' far ends, which run on off the board into the city', 'thievesEnter': [[45, -12], [45, -11], [45, -24], [45, -23], [45, -30], [45, -29]], 'idleDoors': idle8, 'idleNote': 'two doorways among the shops that are not shops (a stair door, a lodging): passers-by and, now and then, a thief stand idle there, so where someone stands never tells the player who is safe; only the tell does. The east alleys dog-leg, so a thief\'s approach is hidden until the last few tiles', 'end': {'rook': [38, -40], 'zohra': doors['zohra']['stand'], 'niece': [41, -41], 'cutTo': [2, -2], 'note': 'Zohra\'s part of beat 6 plays at her door; then cut to the Fixer\'s door, where Solenne sees the new lantern only when he comes back (story thread)'}, 'closed': 'run8'},
 'run9': {'feeling': 'competence', 'start': {'rook': [-22, -17]}, 'brazier': [-22, -20], 'routes': {k: [list(p) for p in v] for k, v in routes9.items()}, 'bars': {k: {'from': list(b['from']), 'barricade': b['barricade']} for k, b in bars9.items()}, 'lights': lights9, 'bellTower': [-27, -25],
          'beam': {'reach': 8, 'pool': 4, 'note': 'each light lies 6 to 8 behind a barricade, from the route tile at its mouth: only the beam reaches it. Brought home, it stops at each of the route\'s corners (legs are at most 8, all straight) and is pulled again from there, so the job is a route in an order'}, 'closed': 'run9',
          'end': {'cutTo': [2, -2], 'note': 'cut to the Fixer\'s door for the hook (no walk back)'}},
 'closed': closed,
}
json.dump(out, open('wreck-city.json', 'w'), indent=1)
for i, r in enumerate(rows): print('%4d|%s|' % (i + Y0, r))
print('cart path', round(plen, 1))
