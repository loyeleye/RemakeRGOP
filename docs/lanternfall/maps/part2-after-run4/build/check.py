# python3 check.py : the path script for the Part 2 boards after run 4 (the workflow's step 1 check, no model).
# Reachability, the water law, the offspring's 5-wide body, the beam's reach, closures, spacing. Writes check-report.md and the plans.
import json, math, sys
from p2lib import rows_get, flood, sees, cheb, rt
from PIL import Image, ImageDraw, ImageFont
OUT = '/mnt/project-files/sogni/lanternfall/production/places/part2-after-run4/'
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 14); FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13); FT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
rep = []; fails = []
def ok(cond, msg):
    rep.append(('PASS ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)
def note(msg): rep.append('NOTE ' + msg)

def body_ok(get, walk0, c, half=2):
    walk = lambda ch: ch is not None and walk0(ch)
    return all(walk(get(c[0] + dx, c[1] + dy)) for dx in range(-half, half + 1) for dy in range(-half, half + 1))
def body_flood(get, walk, starts, half=2):
    from collections import deque
    seen = set(); q = deque()
    for s in starts:
        if body_ok(get, walk, s, half): seen.add(s); q.append(s)
    while q:
        x, y = q.popleft()
        for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            t = (x + d[0], y + d[1])
            if t not in seen and body_ok(get, walk, t, half): seen.add(t); q.append(t)
    return seen
def stand_for(get, walkable, dist, target, reach, solid):
    best = None
    for dx in range(-reach, reach + 1):
        for dy in range(-reach, reach + 1):
            t = (target[0] + dx, target[1] + dy)
            if t in dist and sees(get, t, target, solid):
                if best is None or dist[t] < dist[best]: best = t
    return best

# ---------------- the wayside fire
W = json.load(open('wayside-fire.json')); rep.append('\n## The wayside fire (run 5, camp 1)')
gw = rows_get(W['rows'], W['frame']['x0'], W['frame']['y0'])
walk = lambda c: c in '.,wb'; solid = lambda c: c in 'BSrm~'   # a pull doesn't carry over water (R13)
rim = rt(W['run5']['rook']); D = flood(gw, rim, walk)
ok(rim in D, 'Rook\'s start at the brazier\'s rim is walkable')
for p in W['run5']['arrive']['path']: ok(rt(p) in D, 'arrival path point %s reachable' % (p,))
got = []
for w in W['wisps']:
    st = stand_for(gw, walk, D, tuple(w['at']), W['pullReach'], solid)
    ok(st is not None, 'wisp %s can be pulled from a reachable tile within %d with a clear line' % (w['at'], W['pullReach']))
    if st: got.append((w['sleepsAt'], D[st], w['at']))
tight = [g for g in got if g[1] >= g[0]]
ok(not tight, 'every wisp can be reached before dusk puts it to sleep (walking 1 tile a tick from the rim)')
late = sorted(got)[:4]
note('the first four to sleep (sleepsAt tick, ticks to reach from the rim, spot): %s' % late)
note('%d wisp spots for %d banks; a strong player can reach all, the far bank, over the footbridge, is also where dusk comes first (go the long way early, or take the near ones)' % (len(W['wisps']), W['banksNeeded']))
nob = flood(gw, rim, lambda c: c in '.,w')
for w in W['wisps']:
    t = tuple(w['at']); ok(gw(*t) != '~', 'run 5: wisp %s is dry' % (w['at'],))
    if w['side'] == 'far': ok(t in D and t not in nob, 'run 5: far-bank wisp %s is reachable only over the footbridge' % (w['at'],))
    else: ok(t in nob, 'run 5: near-side wisp %s is reachable without the bridge' % (w['at'],))
ok(min(D[tuple(b)] for b in W['stream']['bridge']) >= 12, 'run 5: the footbridge is the long way round from the rim (%d tiles)' % min(D[tuple(b)] for b in W['stream']['bridge']))
ok(all(w['duskDist'] <= W['dusk']['startHalfWidth'] - 2 for w in W['wisps']), 'run 5: no wisp starts within 2 of the dark\'s edge')
for k, p in W['camp1']['seats'].items():
    t = rt(p); ok(t in D or gw(*t) == 'B', 'camp 1 seat %s on walkable ground' % k)
# ---------------- the culvert
C = json.load(open('culvert.json')); rep.append('\n## The ruined culvert (run 6, camp 2)')
gc = rows_get(C['rows'], C['frame']['x0'], C['frame']['y0'])
dry = lambda c: c in '.,"wa'; solidc = lambda c: c in 'BoE#g'
start = rt(C['run6']['rook']); D = flood(gc, start, dry)
ok(start in D, 'Rook\'s start at the brazier is dry and walkable')
no_arch = flood(gc, start, lambda c: c in '.,"w')
for w in C['wisps']:
    t = tuple(w['at']); ok(gc(*t) != '~', 'wisp %s is not on water' % (w['at'],))
    ok(t in D, 'wisp %s reachable on dry ground (no wading: the water law)' % (w['at'],))
    if w['bank'].startswith('south'): ok(t not in no_arch, 'far-bank wisp %s is reachable only over the fallen arch' % (w['at'],))
    else: ok(t in no_arch, 'near-bank wisp %s is reachable without the arch' % (w['at'],))
for p in C['fen']['route']: ok(rt(p) in no_arch, 'Fen\'s route point %s is dry and on his own bank' % (p,))
for k, e in C['exits'].items():
    ok(all(tuple(t) in D for t in e['tiles']), 'exit %s (%s) is walkable into the basin' % (k, e['name']))
body = body_flood(gc, dry, [(sum(t[0] for t in e['tiles']) // 5, e['tiles'][0][1] + (3 if k == 'A' else -3)) for k, e in C['exits'].items()])
bA = body_flood(gc, dry, [(-8, -14)]); bB = body_flood(gc, dry, [(11, 12)])
nearF = any(cheb(b, (-6, -8)) <= 2 for b in bA) and any(cheb(b, tuple(C['brazier'])) <= 4 for b in bA)
ok(nearF, 'the offspring (5 across) coming by exit A gets out of the tunnel onto Fen\'s patch and on to the brazier')
ok(any(cheb(b, tuple(C['brazier'])) <= 4 for b in bB), 'the offspring coming by exit B reaches the brazier (so it can cross the arch)')
arch_need = body_flood(gc, lambda c: c in '.,"w', [(11, 12)])
ok(not any(cheb(b, tuple(C['brazier'])) <= 4 for b in arch_need), 'without the arch, exit B\'s offspring could not reach the brazier (the arch is its only way too)')
# Solenne's sweep: the far-bank cluster
CL = [tuple(t) for t in C['cluster']['tiles']]; BCt = tuple(C['brazier'])
ok(len(CL) >= 4 and all(gc(*t) == 'w' for t in CL), 'run 6: the far-bank cluster holds %d lights' % len(CL))
ok(all(t not in no_arch and t in D for t in CL), 'run 6: the cluster is across the stream (dry, reached only over the arch)')
def line_tiles(a, b):
    n = int(max(abs(b[0] - a[0]), abs(b[1] - a[1])) * 3)
    return {(round(a[0] + (b[0] - a[0]) * i / n), round(a[1] + (b[1] - a[1]) * i / n)) for i in range(n + 1)}
for t in CL:
    lt = line_tiles(t, BCt) - set(CL)
    bad = [u for u in lt if gc(*u) not in '.,"w~aB' or gc(*u) in 'o']
    ok(not bad and any(gc(*u) == '~' for u in lt), 'run 6: cluster light %s has a clear straight line over the water to the brazier%s' % (t, ' (blocked at %s)' % bad[:3] if bad else ''))
    ok(sees(gc, BCt, t, lambda c: c in 'oE#gS'), 'run 6: cluster light %s is in view from the fire' % (t,))
wetc = lambda c: solidc(c) or c == '~'   # a pull over water stops at the bank (R13), so he must stand on the far bank
stC = min((stand_for(gc, dry, D, t, C['pullReach'], wetc) for t in CL), key=lambda u: D[u] if u else 9e9)
farW = [tuple(w['at']) for w in C['wisps'] if w['bank'].startswith('south') and not w.get('cluster')]
stF = sorted(D[u] for u in (stand_for(gc, dry, D, t, C['pullReach'], wetc) for t in farW) if u)
ok(stC is not None and D[stC] >= 28, 'run 6: Rook can\'t reach the cluster quickly: %s tiles to the nearest tile he could pull it from (other far-bank lights: %s to %s)' % (D[stC] if stC else None, stF[0], stF[-1]))
for k, p in C['camp2']['seats'].items():
    t = rt(p); ok(t in D or gc(*t) == 'B', 'camp 2 spot %s on walkable ground' % k)
# ---------------- the city
K = json.load(open('wreck-city.json')); rep.append('\n## The wreck city (arrival, runs 7 to 9)')
gk = rows_get(K['rows'], K['frame']['x0'], K['frame']['y0'])
walkk = lambda c: c in '.:w'; solidk = lambda c: c in 'HWG#PLBdnKT@'
FULL = flood(gk, (-26, 13), walkk)
ok((2, -2) in FULL, 'the arrival road reaches the Fixer\'s door')
for p in K['arrival']['path'] + K['arrival']['fenRuns']: ok(rt(p) in FULL, 'arrival point %s walkable' % (p,))
for k, d in K['doors'].items(): ok(rt(d['stand']) in FULL, 'door %s has a walkable stand tile' % k)
starts = {'run7': K['run7']['start']['rook'], 'run8': K['run8']['start']['rook'], 'run9': K['run9']['start']['rook']}
areas = {}
for r, s in starts.items():
    A = flood(gk, rt(s), walkk, K['closed'][r]); areas[r] = A
    ok(len(A) > 0, '%s: start %s walkable (%d tiles open in this run)' % (r, s, len(A)))
    others = [o for o in starts if o != r]
    ok(all(rt(starts[o]) not in A for o in others), '%s: its closures keep it apart from the other runs\' ground' % r)
A = areas['run7']
ok(all(rt(p) in A for p in K['run7']['cart']), 'run 7: every corner of the cart\'s path is open')
# lane width along the cart path: a 4-wide lane means the cart (2 wide) and Rook can pass
narrow = []
for a, b in zip(K['run7']['cart'], K['run7']['cart'][1:]):
    n = int(max(abs(b[0] - a[0]), abs(b[1] - a[1])))
    for i in range(n + 1):
        x = a[0] + (b[0] - a[0]) * i / max(n, 1); y = a[1] + (b[1] - a[1]) * i / max(n, 1)
        horiz = abs(b[0] - a[0]) > abs(b[1] - a[1])
        if horiz: w = sum(1 for dy in range(-3, 4) if walkk(gk(round(x), math.floor(y) + dy)))
        else: w = sum(1 for dx in range(-3, 4) if walkk(gk(math.floor(x) + dx, round(y))))
        if w < 4: narrow.append((round(x, 1), round(y, 1), w))
ok(not narrow, 'run 7: the lane is at least 4 wide all along the cart\'s path')
note('run 7: the cart\'s path is %s tiles from the Fixer\'s door to the gate (the curfew glass is the gameplay thread\'s dial)' % K['run7']['cartPathLength'])
for w in K['run7']['wisps']:
    st = stand_for(gk, walkk, A, tuple(w), 4, solidk); ok(st is not None, 'run 7: wisp %s can be pulled from open ground' % (w,))
gaps = [round(math.dist(a, b), 1) for a, b in zip(K['run7']['lamps'], K['run7']['lamps'][1:])]
note('run 7: the lane\'s street lamps are %s apart' % gaps)
A = areas['run8']
for i, l in enumerate(K['run8']['lamps'], 1):
    st = [t for t in ((l[0] + 1, l[1]), (l[0] - 1, l[1]), (l[0], l[1] + 1), (l[0], l[1] - 1)) if t in A]
    ok(bool(st), 'run 8: lamp %d at %s has an open tile to bank from' % (i, l))
gaps = [round(math.dist(a, b), 1) for a, b in zip(K['run8']['lamps'], K['run8']['lamps'][1:])]
ok(all(5 <= g <= 15 for g in gaps), 'run 8: the six lamps are 5 to 15 apart along the line (%s)' % gaps)
ok(rt(K['doors']['zohra']['stand']) in A and cheb(K['run8']['lamps'][-1], K['doors']['zohra']['stand']) <= 3, 'run 8: the last lamp is on Zohra\'s street, by her door')
for w in K['run8']['wisps']:
    st = stand_for(gk, walkk, A, tuple(w), 4, solidk); ok(st is not None, 'run 8: wisp %s can be pulled from open ground' % (w,))
for p in K['run8']['idleDoors']: ok(tuple(p['stand']) in areas['run8'], 'run 8: idle doorway %s stands on the line' % (p['door'],))
for t in K['run8']['thievesEnter']: ok(tuple(t) in A, 'run 8: thieves\' entry %s is open ground on the board\'s east edge' % (t,))
for s in K['shops']: ok(rt(s['stand']) in A, 'run 8: shop door %s has its keeper\'s stand on the line' % (s['door'],))
A = areas['run9']
R9 = K['run9']
for k, pts in R9['routes'].items():
    for p, q in zip(pts, pts[1:]):
        ok(p[0] == q[0] or p[1] == q[1], 'run 9: %s route leg %s to %s is straight' % (k, p, q))
        ok(cheb(p, q) <= 8, 'run 9: %s route leg %s to %s is within the beam (%d)' % (k, p, q, cheb(p, q)))
        ok(all(t in A for t in [(p[0] + (q[0] - p[0]) * i // max(cheb(p, q), 1), p[1] + (q[1] - p[1]) * i // max(cheb(p, q), 1)) for i in range(cheb(p, q) + 1)]), 'run 9: %s route leg %s to %s is open to walk' % (k, p, q))
for l in R9['lights']:
    t, st = tuple(l['at']), tuple(l['stand'])
    see = lambda c: c in 'HWG#PLBdnKT'
    ok(st in A and cheb(st, t) <= 8 and sees(gk, st, t, see), 'run 9: light %s is in the beam (%d) from route tile %s, over its barricade' % (l['at'], cheb(st, t), l['stand']))
    ok(min(cheb(y, t) for y in A) > 4, 'run 9: light %s is out of a 4-tile pool from every tile he can walk to' % (l['at'],))
for k, b in R9['bars'].items(): ok(gk(*b['barricade']) == '@' and tuple(b['barricade']) not in A, 'run 9: barricade %s blocks walking' % k)
open(OUT + 'check-report.md', 'w').write('# Path script report (check.py)\n\n%d checks, %d failed.\n' % (sum(1 for r in rep if r[:4] in ('PASS', 'FAIL')), len(fails)) + '\n'.join(('- ' + r) if not r.startswith('\n') else r for r in rep) + '\n')
print('\n'.join(r for r in rep if not r.startswith('PASS')))
print(len(fails), 'failed')
