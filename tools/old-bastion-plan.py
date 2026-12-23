# The new Old Bastion for two, three and four guilds, drawn tile by tile: a broken star fort over the clouds.
#
# Two guilds: the north-west corner's shapes, turned half round, so neither side is better. Its north-west and
# south-east bastions stand (high ground) and the other two have fallen. Four guilds: one quarter turned to make
# all four, every bastion standing. Three: the same island with its south side gone. Checks each on foot, then
# writes src/engine/oldBastionPlan.ts. Run from the repository's root: python3 tools/old-bastion-plan.py
import collections, json, math, random
R=31
turn=lambda p:(-p[1],p[0])
half=lambda p:(-p[0],-p[1])
AR=[(i,j) for i in(-1,0,1) for j in(-1,0,1)]
rr=random.Random(5); PH=[rr.random()*6.28 for _ in range(8)]
def inpoly(P,x,y):
    c=False
    for (a,b),(d,e) in zip(P,P[1:]+P[:1]):
        if (b>y)!=(e>y) and x<(d-a)*(y-b)/(e-b)+a: c=not c
    return c
# North-west bastion: an arrowhead, its two inner edges dead straight for the stairs.
BAST=[(-11.5,-11.5),(-11.5,-19.5),(-25.6,-25.6),(-19.5,-11.5)]
FALL=[(-11.5,-11.5),(-11.5,-19.5),(-19.8,-22.6),(-19.2,-19.6),(-22.4,-18.6),(-19.5,-11.5)] # tip fallen off
def coast(x,y,n4):
    "Land outside the walls on each of the four sides (the ditch and the bank beyond it), wavy, the same on every side that has to match."
    a,b=(abs(x),abs(y)) if abs(x)>abs(y) else (abs(y),abs(x))
    s=math.atan2(y,x)
    return a<=24.2-0.055*b*b*0.55+1.0*math.sin((8 if n4 else 6)*s+PH[0])+0.7*math.sin((12 if n4 else 10)*s+PH[1]) and b<=a*0.80
def make(kind):
    g={}
    n4=kind!="two"
    sym=(lambda p:[p,turn(p),half(p),turn(half(p))]) if n4 else (lambda p:[p,half(p)])
    for y in range(-R,R+1):
        for x in range(-R,R+1):
            m=max(abs(x),abs(y)); c="X"
            if m<=11 or (m<=16 and min(abs(x),abs(y))<=11): c="."
            elif coast(x,y,n4): c="."
            if c=="." and 17<=m<=20 and min(abs(x),abs(y))<=15.5: c="V"  # the dry ditch
            g[x,y]=c
    # corners between ward and bastion
    for y in range(-R,1):
        for x in range(-R,R+1):
            for (X,Y),P in (((x,y),BAST),) if n4 else (((x,y),BAST),((-x,y),FALL)):
                if inpoly(P,X,Y):
                    h=P is BAST
                    for q in (sym((x,y))): g[q]="U" if h else "."
    def put(p,c,only=None):
        for q in sym(p):
            if only is None or g.get(q) in only: g[q]=c
    def line(a,b,c,skip=()):
        n=max(abs(b[0]-a[0]),abs(b[1]-a[1]))
        for i in range(n+1):
            p=(round(a[0]+(b[0]-a[0])*i/n),round(a[1]+(b[1]-a[1])*i/n))
            if p not in skip: put(p,c)
    # --- gatehouse round the fire: arches in the middles, sections that sink in the corners
    for t in range(-7,8):
        for q in ((t,-7),(-7,t)):
            if abs(t)>=5: c="="
            elif abs(t)>=3: c="#"
            else: continue
            put(q,c)
    # --- slabs, on the way from each bastion to its corner
    for i in range(9,12):
        for j in range(9,12): put((-i,-j),"_"); (None if n4 else put((i,-j),"_"))
    # --- curtain walls, with breaches
    def curtain(xs,f):
        for x in xs: put(f(x),"#")
    N=lambda x:(x,-15); W=lambda x:(-15,x)
    north=[x for x in range(-11,12) if not(-3<=x<=2) and not(6<=x<=8)]
    curtain(north,N); 
    if not n4: curtain([x for x in range(-11,12) if not(-2<=x<=3) and not(-9<=x<=-7)],W)
    # stumps of the gate towers
    for p in [(-4,-14),(-4,-16),(3,-16)]: put(p,"#")
    if not n4:
        for p in [(-14,-3),(-16,4),(-16,-3)]: put(p,"#")
    # --- stairs up to the bastion: three wide, two deep, square in the straight edge
    # (one from the ward inside the walls, one from the bank outside: a back way up)
    for d in (-12,-13):
        for t in range(-14,-11): put((d,t),"S")
        for t in range(-18,-15): put((t,d),"S")
    # parapet stubs on the bastion's faces
    for p in [(-14,-19),(-15,-20),(-19,-14),(-20,-15),(-23,-23),(-22,-23),(-23,-22),(-18,-21)]: put(p,"#","U")
    # rubble and ruin
    rub=[(-3,-19),(5,-13),(7,-18),(-9,-13),(1,-23),(-8,-22),(12,-17) if n4 else (9,-23)]
    if not n4: rub+=[(16,-15),(17,-18),(14,-19),(20,-15),(-13,6),(-19,2),(-22,-5),(-18,-8),(-22,7),(12,-16)]
    for p in rub: put(p,"o",".V")
    # inner ruins: an L of old barracks wall on each side, off the straight lines
    if n4: L=[(-11,-3),(-11,-4),(-11,-5)] ; 
    else: L=[(-2,-11),(-1,-11),(0,-11),(0,-10),(-11,3),(-11,4),(-11,5),(-10,5)]
    for p in L: put(p,"#",".")
    # one stub of wall by each angle spot
    for p in ([(-3,-12)] if n4 else [(4,-12),(-12,-3)]): put(p,"#",".")
    for y in range(-1,2):
        for x in range(-1,2): g[x,y]="B"
    return g
W_=".VUS_=B"
WK=".VUS_"
lvl=lambda c:1 if c=="U" else 0
def step(g,p,q):
    if g.get(q,"X") not in WK: return False
    a,b=g[p],g[q]
    if lvl(a)!=lvl(b) and "S" not in (a,b): return False
    return p[0]==q[0] or p[1]==q[1] or (g.get((q[0],p[1]),"X") in WK and g.get((p[0],q[1]),"X") in WK)
def walk(g,s):
    d={s:0};Q=collections.deque([s])
    while Q:
        p=Q.popleft()
        for i,j in AR:
            q=(p[0]+i,p[1]+j)
            if q not in d and step(g,p,q): d[q]=d[p]+1;Q.append(q)
    return d
def finish(kind):
    g=make(kind)
    st=[(-16,0),(16,0)] if kind=="two" else [(-16,0),(0,-16),(16,0),(0,16)][:3 if kind=="three" else 4]
    if kind=="three":
        for (x,y) in list(g):
            if y>13.0+1.0*math.sin(x*.6+1) and abs(x)<y+1+math.sin(y*1.7) and not(g[x,y] in "US" or (g[x,y]=="#" and abs(x)>=13)): g[x,y]="X"
    for s in st: 
        assert g[s] in WK,(s,g[s])
    d=walk(g,st[0])
    for p in g:
        if g[p] in WK and p not in d: g[p]="X"
    n=sum(g[p] in WK for p in g)
    fire=[min(walk(g,s).get(q,99) for q in [(x,y) for x in range(-4,5) for y in range(-4,5) if max(abs(x),abs(y))>2]) for s in st]
    for i,s in enumerate(st): g[s]=str(i+1)
    al={"two":[(4,-13),(-4,13),(-13,-4),(13,4)],"four":[(-4,-13),(13,-4),(4,13),(-13,4)],"three":[(-4,-13),(13,-4),(-13,4)]}[kind]
    for a in al: assert g[a]=="." and a in d,a
    rows=["".join(g[x,y] for x in range(-R,R+1)) for y in range(-R,R+1)]
    print(kind,"walkable",n,"start to fire",fire)
    return rows,al


def ts(name, note, plan):
    rows, al = plan
    return (
        f"/** {note} */\nexport const {name}: BoardPlan = {{\n  rows: [\n"
        + "".join(f"    {json.dumps(r)},\n" for r in rows)
        + f"  ],\n  alcoves: {json.dumps([list(a) for a in al])},\n}};\n"
    )


with open("src/engine/oldBastionPlan.ts", "w") as f:
    f.write("// Made by tools/old-bastion-plan.py. Change the plan there and run it again; do not edit this file by hand.\n")
    f.write('import type { BoardPlan } from "./maps.js";\n\n')
    f.write(ts("BASTION_TWO", "Two guilds: the same turned half round.", finish("two")) + "\n")
    f.write(ts("BASTION_FOUR", "Four guilds: the same from all four sides.", finish("four")) + "\n")
    f.write(ts("BASTION_THREE", "Three guilds: the south side has fallen away.", finish("three")))
