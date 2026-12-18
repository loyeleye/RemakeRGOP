import math, json
from collections import deque
from PIL import Image, ImageDraw, ImageFont
W,H=141,113; CX,CY=70,56
g=[['X']*W for _ in range(H)]          # X open desert (no way through)
def put(x,y,c,only=None):
    X,Y=CX+x,CY+y
    if 0<=X<W and 0<=Y<H and (only is None or g[Y][X] in only): g[Y][X]=c
def get(x,y):
    X,Y=CX+x,CY+y
    return g[Y][X] if 0<=X<W and 0<=Y<H else 'X'
def seg(a,b,w,c='.',only=None):
    (x0,y0),(x1,y1)=a,b; n=int(max(abs(x1-x0),abs(y1-y0))*2)+1; r=w/2
    for i in range(n+1):
        t=i/n; px,py=x0+(x1-x0)*t,y0+(y1-y0)*t
        for dy in range(-int(r)-1,int(r)+2):
            for dx in range(-int(r)-1,int(r)+2):
                if max(abs(px+dx-round(px+dx)),0)>=0 and abs(dx)<=r and abs(dy)<=r: put(round(px)+dx,round(py)+dy,c,only)
def road(pts,w,c='.',only=None):
    for a,b in zip(pts,pts[1:]): seg(a,b,w,c,only)
def rect(x0,y0,x1,y1,c,only=None):
    for y in range(y0,y1+1):
        for x in range(x0,x1+1): put(x,y,c,only)
HE=[(-36,-17),(-19,23),(-5,-35)]
def inwall(x,y):   # the town: a six-sided wall round the hearths
    return abs(x)/62+abs(y)/66<=1.0 and abs(y)<=43 and abs(x)<=50
# desert floor inside the wall is yard ground (Y), shut in by the streets round it
for y in range(-56,57):
    for x in range(-70,71):
        if inwall(x,y): put(x,y,'Y')
def half(s):
    P=lambda x,y:(x*s,y*s)
    gate=P(-60,7)
    # the main street: gate to gate through the well square, five wide
    road([gate,P(-48,5),P(-30,3),P(-9,0),P(0,0)],5)
    # the ring road: hearth to hearth inside the wall, three wide
    road([P(-36,-17),P(-22,-27),P(-5,-35),P(8,-33),P(19,-23)],3)
    road([P(-36,-17),P(-40,-4),P(-38,5),P(-30,15),P(-19,23)],3)
    road([P(-19,23),P(-8,30),P(5,35)],3)
    # side lanes on a loose grid, two wide
    road([P(-22,-27),P(-22,-12),P(-20,2)],2)          # ridge lane down to the street
    road([P(-5,-35),P(-6,-20),P(-9,-10),P(-9,0)],2)   # north hearth to the well
    road([P(-19,23),P(-18,12),P(-20,3)],2)            # south hearth up to the street
    road([P(-36,-17),P(-22,-14),P(-7,-18)],2)         # cross lane
    road([P(-18,12),P(-6,13),P(4,18),P(5,35)],2)      # cross lane south
    # caravan tracks outside the wall: a flank each way round
    road([gate,P(-59,-8),P(-52,-24),P(-38,-38),P(-22,-47),P(-5,-48),P(5,-48)],2,'t',only='X')
    road([gate,P(-58,20),P(-48,33),P(-34,43),P(-18,48),P(-5,48)],2,'t',only='X')
    # squares
    for h in HE: rect(P(*h)[0]-4,P(*h)[1]-4,P(*h)[0]+4,P(*h)[1]+4,'.')
    for y in range(-48,-38):
        for x in (-6,-5): put(P(x,y)[0],P(x,y)[1],'d' if y==-43 else '.')
    rect(gate[0]-4,gate[1]-4,gate[0]+4,gate[1]+4,'.')
half(1); half(-1)
rect(-6,-6,6,6,'.')
# fair by construction: turn Dawn's half round for Dusk's
for y in range(-56,57):
    for x in range(1,71): put(x,y,get(-x,-y))
for y in range(1,57): put(0,y,get(0,-y))
# the wall: yard or desert tiles on the town's edge
wall=set()
for y in range(-56,57):
    for x in range(-70,71):
        if inwall(x,y) and any(not inwall(x+dx,y+dy) for dx,dy in ((1,0),(-1,0),(1,1),(-1,-1),(1,-1),(-1,1),(0,1),(0,-1))):
            if get(x,y)=='Y': wall.add((x,y))
for (x,y) in wall: put(x,y,'#')
for (x,y) in [(-x,-y) for (x,y) in wall]: put(x,y,'#') if get(x,y)=='Y' else None
walk='.td'
# yards: flood the Y regions, name each by size and place
seen={}; yards=[]
for y in range(-56,57):
    for x in range(-70,71):
        if get(x,y)=='Y' and (x,y) not in seen:
            q=deque([(x,y)]); seen[(x,y)]=len(yards); cells=[]
            while q:
                a,b=q.popleft(); cells.append((a,b))
                for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    if get(a+dx,b+dy)=='Y' and (a+dx,b+dy) not in seen: seen[(a+dx,b+dy)]=len(yards); q.append((a+dx,b+dy))
            yards.append(cells)

wallset={(x,y) for y in range(-56,57) for x in range(-70,71) if get(x,y)=='#'}
def cen(c):
    mx=sum(a for a,_ in c)/len(c); my=sum(b for _,b in c)/len(c); return mx,my
out={}
for c in yards:
    mx,my=cen(c); cs=set(c)
    touches=any((p[0]+dx,p[1]+dy) in wallset for p in c for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)))
    bazaar=(not touches) and abs(my)<16 and abs(mx)<14 and len(c)>100
    for (x,y) in c:
        inner=all((x+dx,y+dy) in cs for dx in (-1,0,1) for dy in (-1,0,1))
        if bazaar:
            out.setdefault((x,y),'z')
        else:
            edge=any(get(x+dx,y+dy) in walk for dx in (-1,0,1) for dy in (-1,0,1))
            out[(x,y)]='#' if edge else 'F'
# a bazaar is a walled yard you can walk through: a wall on its edge with three gateways, stalls against the
# inside of the wall. Laid on Dawn's bazaar and turned half round for Dusk's.
import math
for c in yards:
    mx,my=cen(c); cs=set(c)
    if not all(out.get(p)=='z' for p in c) or not (mx<0 or (mx==0 and my<0)): continue
    # thin tails of the yard go back to being street
    core={p for p in c if all((p[0]+dx,p[1]+dy) in cs for dx in (-1,0,1) for dy in (-1,0,1))}
    for p in c:
        if not any((p[0]+dx,p[1]+dy) in core for dx in (-1,0,1) for dy in (-1,0,1)):
            put(p[0],p[1],'.'); put(-p[0],-p[1],'.'); out.pop(p,None); out.pop((-p[0],-p[1]),None)
    c=[p for p in c if p in out]; cs=set(c)
    edge=[p for p in c if any(get(p[0]+dx,p[1]+dy) in walk for dx in (-1,0,1) for dy in (-1,0,1))]
    es=set(edge)
    # gateways: the edge tile farthest out in each of three directions, and its neighbours on the edge
    gates=set()
    for k in range(3):
        a=math.pi/2+k*2*math.pi/3+0.4
        far=max(edge,key=lambda p:(p[0]-mx)*math.cos(a)+(p[1]-my)*math.sin(a))
        gates|={p for p in edge if abs(p[0]-far[0])<=1 and abs(p[1]-far[1])<=1}
    second=[p for p in c if p not in es and any((p[0]+dx,p[1]+dy) in es for dx in (-1,0,1) for dy in (-1,0,1))]
    ss=set(second); stalls=[]
    for (x,y) in sorted(second,key=lambda p:(p[1],p[0])):
        if (x+1,y) not in ss: continue
        if any(abs(g[0]-x)<=3 and abs(g[1]-y)<=2 for g in gates): continue
        if any(abs(sx-x)<=3 and abs(sy-y)<=1 for sx,sy in stalls): continue
        # a stall never cuts the floor in two
        blocked={q for sx,sy in stalls+[(x,y)] for q in ((sx,sy),(sx+1,sy))}
        floor=[p for p in c if (p not in es or p in gates) and p not in blocked]
        seen={floor[0]}; q=[floor[0]]
        while q:
            a_,b_=q.pop()
            for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                n=(a_+dx,b_+dy)
                if n in cs and (n not in es or n in gates) and n not in blocked and n not in seen: seen.add(n); q.append(n)
        if len(seen)<len(floor): continue
        stalls.append((x,y))
    for p in edge:
        v='z' if p in gates else '#'
        out[p]=v; out[(-p[0],-p[1])]=v
    for x,y in stalls:
        for p in ((x,y),(x+1,y)): out[p]='o'; out[(-p[0],-p[1])]='o'
for p,c in out.items(): put(p[0],p[1],c)
# the island: everything within 6 of the town or a track is desert you can't cross; the rest is sky
land=set((x,y) for y in range(-56,57) for x in range(-70,71) if get(x,y)!='X')
from collections import deque as dq
dist={p:0 for p in land}; q=dq(land)
while q:
    a,b=q.popleft()
    if dist[(a,b)]>=5: continue
    for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
        n=(a+dx,b+dy)
        if n not in dist and abs(n[0])<=69 and abs(n[1])<=55: dist[n]=dist[(a,b)]+1; q.append(n)
# fill holes between track and wall too
for p in dist:
    if get(*p)=='X': put(p[0],p[1],'F')
seenX=set(); q=dq([(-70,-56)]); seenX.add((-70,-56))
while q:
    a,b=q.popleft()
    for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
        n=(a+dx,b+dy)
        if abs(n[0])<=70 and abs(n[1])<=56 and n not in seenX and get(*n)=='X': seenX.add(n); q.append(n)
for y in range(-56,57):
    for x in range(-70,71):
        if get(x,y)=='X' and (x,y) not in seenX: put(x,y,'F')
for s_ in (1,-1):
    for (x,y) in HE: put(x*s_,y*s_,'H')
    for (x,y) in [(-45,4),(-22,-13),(-18,12),(-7,-19)]:
        assert get(x*s_,y*s_) in '.t',(x,y,get(x*s_,y*s_)); put(x*s_,y*s_,'L')
put(-60,7,'1'); put(60,-7,'2')
W_OK='.tdzHL12'
start=(-60,7); q=dq([start]); r={start}
while q:
    a,b=q.popleft()
    for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
        if get(a+dx,b+dy) in W_OK and (a+dx,b+dy) not in r: r.add((a+dx,b+dy)); q.append((a+dx,b+dy))
tot=[(x,y) for y in range(-56,57) for x in range(-70,71) if get(x,y) in W_OK]
for p in tot:
    if p not in r: put(p[0],p[1],'o' if get(*p)=='z' else '#')
sym=sum(1 for y in range(-56,57) for x in range(-70,71) if get(x,y)!=get(-x,-y) and not (get(x,y) in '12'))
flat=''.join(''.join(r_) for r_ in g)
print('walkable',len(r),'of',len(tot),'asym',sym,{c:flat.count(c) for c in sorted(set(flat))})
MAP={'t':'.','d':'=','z':'z'}
rows=[''.join(MAP.get(c,c) for c in r_) for r_ in g]
json.dump(rows,open('six3.rows.json','w')); open('six3.txt','w').write('\n'.join(rows))
