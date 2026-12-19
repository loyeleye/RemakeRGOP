# Aqueduct Courts, four-guild plan (drawing only). One ward is designed in the north-west and turned
# three times, so all four guilds get the same ground. Gates stand in the four corners; the aqueduct
# keeps its place in the middle of the north wall, facing the camera.
import math, sys, json, random, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from plan_grid import Grid
N=165; C=N//2; W='~'
class AGrid(Grid):
  def put(s,dx,dy,c,only=None):
    x,y=s.cx+dx,s.cy+dy
    if 0<=x<s.W and 0<=y<s.H and (only is None or s.g[y][x] in only): s.g[y][x]=c
G=AGrid(N,N,' ',seed=91)
def R(x,y,k):
  for _ in range(k): x,y=-y,x
  return x,y
def stamp(draw,c,only=None):
  S=AGrid(N,N,' ',seed=91); draw(S)
  for y in range(-C,C+1):
    for x in range(-C,C+1):
      if S.get(x,y)!=' ':
        for k in range(4): G.put(*R(x,y,k),c,only)
canal=lambda pts,w=1.9,wob=0.7: stamp(lambda S:S.path(pts,'x',w,wob=wob),W)
street=lambda pts,w=2.5,wob=0.8: stamp(lambda S:S.path(pts,'x',w,wob=wob),'.',' ')
yard=lambda x,y,r,rough=0.12: stamp(lambda S:S.blob(x,y,r,'x',rough),'.',' ')
def inside(x,y): return min(58-abs(x),58-abs(y),(104-abs(x)-abs(y))/math.sqrt(2))
# ---- water: a ring round Fountain Square and four arms, one to each side of town
stamp(lambda S:[S.path([(math.cos(k*math.pi/32)*14.4,math.sin(k*math.pi/32)*14.4),(math.cos(k*math.pi/32+0.1)*14.4,math.sin(k*math.pi/32+0.1)*14.4)],'x',1.9) for k in range(64)],W)
canal([(6,-13),(8,-24),(4,-36),(5,-45),(0,-51)],1.9)
stamp(lambda S:S.blob(0,-51,4.6,'x',0.2),W)
G.blob(0,0,12.6,'.',0.0,only=' ')
# ---- the north-west ward
GATE=(-47,-47); COURT=(-27,-27); HIGH=(-16,-47)
yard(*GATE,4.8); yard(-40,-40,3.2)
street([GATE,(-38,-38),COURT],3.0); yard(*COURT,6.0)                       # main street to the court
street([COURT,(-14,-24),(-3,-22),(0,-16)],3.0); yard(-14,-24,3.6); yard(-2,-21,3.2)   # on to the square's bridge
street([(-38,-38),(-30,-46),HIGH,(-6,-42),(0,-40)],2.4); yard(*HIGH,3.8)   # the high street, on the terrace
street([(-38,-38),(-45,-30),(-46,-18),(-40,-11)],2.4); yard(-45,-24,3.2)   # the low street, round by the wall
street([COURT,(-22,-16),(-20,-12)],2.0)                                    # lane to the lantern bridge
street([(-3,-22),(-1,-31),(0,-40),(-3,-47),(-5,-50)],1.9); street([(-3,-22),(3,-20)],1.6)                           # quay down the north arm
street([(-20,-12),(-31,-11),(-40,-11),(-49,-9),(-51,-6)],1.9)                      # quay along the west arm
street([COURT,(-27,-38),(-30,-46)],1.6); street([COURT,(-37,-25),(-45,-24)],1.6)   # cross lanes
street([(-14,-24),(-15,-36),HIGH],1.6)
# ---- crossings
def span(x,y,alongx,c):
  for k in range(4):
    ax=alongx if k%2==0 else not alongx
    cx,cy=R(x,y,k)
    for d in range(-7,8):
      for w in (-1,0,1):
        p=(cx+d,cy+w) if ax else (cx+w,cy+d)
        if G.get(*p)==W: G.put(*p,c)
def cross(x,y,c,r):
  for k in range(4):
    cx,cy=R(x,y,k)
    for dy in range(-6,7):
      for dx in range(-6,7):
        if math.hypot(dx,dy)<=r and G.get(cx+dx,cy+dy)==W: G.put(cx+dx,cy+dy,c)
span(0,-14,False,'=')            # each ward's bridge onto Fountain Square
span(5,-40,True,'=')             # a plain bridge on the outer street
span(7,-20,True,'G')             # a lantern bridge near the middle
cross(6,-31,'*',3.2); cross(0,-51,'*',5.6)
def frost(x,y,r):
  cells=[]
  for dy in range(-8,9):
    for dx in range(-8,9):
      d=math.hypot(dx,dy)+(G.fbm((x+dx)*0.4,(y+dy)*0.4)-0.5)*2.2
      c=G.get(x+dx,y+dy)
      if (c=='.' and d<=r) or (c==' ' and d<=r-0.6): cells.append((x+dx,y+dy))
  for (a,b) in cells:
    for k in range(4): G.put(*R(a,b,k),'*')
for f in [(-45,-30,3.6),(-46,-18,3.2),(-31,-11,3.0),(-1,-31,2.4)]: frost(*f)
# ---- the terrace: the high street is one step up, by stairs
up=[(x,y) for y in range(-C,C+1) for x in range(-C,C+1) if G.get(x,y)=='.' and y<=-41 and -34<=x<=-4]
for (x,y) in up:
  for k in range(4): G.put(*R(x,y,k),'U')
cells=[(x,y) for y in range(-C,C+1) for x in range(-C,C+1)]
for x,y in [p for p in cells if G.get(*p)=='U' and any(G.get(p[0]+dx,p[1]+dy)=='.' for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)))]: G.put(x,y,'S')
# ---- a bridge must land on ground at both ends: clear any snowed-in strip between it and the street
fix=[]
for (x,y) in cells:
  if G.get(x,y) not in '=G*': continue
  for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
    run=[]
    for k in range(1,4):
      c=G.get(x+dx*k,y+dy*k)
      if c in '.U': fix+=run; break
      if c==' ': run.append((x+dx*k,y+dy*k))
      else: break
for p in fix: G.put(*p,'.')
# ---- wall, yards
for x,y in cells:
  d=inside(x,y); c=G.get(x,y)
  if d<0:
    if c!=' ': G.put(x,y,' ')
  elif d<2.4 and c==' ': G.put(x,y,'Q')
for x,y in cells:
  if G.get(x,y)==' ' and inside(x,y)>=2.4: G.put(x,y,'n')
# ---- Fountain Square, as built
for yy in range(-13,14):
  for xx in range(-13,14):
    d=math.hypot(xx,yy)
    if d<=12.3 and G.get(xx,yy)!='.': G.put(xx,yy,'.')
for yy in range(-13,14):
  for xx in range(-13,14):
    d=math.hypot(xx,yy)
    if 3.7<d<=5.9 and abs(xx)>1 and abs(yy)>1: G.put(xx,yy,W)
    if 9.2<d<=11.0 and abs(xx)>1 and abs(yy)>1 and G.get(xx,yy)=='.': G.put(xx,yy,'Q')
# The square's lamps, benches and barrels stand where the kit's layout puts them; all of those are solid.
for (fx,fy) in [(8.41,-3.48),(3.48,-8.41),(5.94,-5.94),(10.06,-6.54)]:
  for k in range(4):
    p=R(round(fx),round(fy),k)
    if G.get(*p)=='.': G.put(*p,'Q')
# ---- houses: separate buildings that front a street, placed in one quarter and turned
WALKC='.USH=G*'
def nearc(x,y,r,chars):
  R2=int(r)+1
  return any(math.hypot(dx,dy)<=r and G.get(x+dx,y+dy) in chars for dy in range(-R2,R2+1) for dx in range(-R2,R2+1))
def fronts(x0,y0,w,d):
  n=0
  for xx in range(x0,x0+w): n+=(G.get(xx,y0-1) in WALKC)+(G.get(xx,y0+d) in WALKC)
  for yy in range(y0,y0+d): n+=(G.get(x0-1,yy) in WALKC)+(G.get(x0+w,yy) in WALKC)
  return n
PLOTS=[]
for k in range(4):
  # Each ward's houses are drawn afresh: the streets are the same, the rows of houses along them are not.
  br=random.Random(11+k*7)
  inq=lambda x,y: (lambda a,b: a<0 and b<=0)(*R(x,y,(4-k)%4))
  free=lambda x0,y0,w,d: all(G.get(xx,yy)=='n' and inq(xx,yy) for yy in range(y0,y0+d) for xx in range(x0,x0+w))
  sites=[(x,y) for (x,y) in cells if inq(x,y) and G.get(x,y)=='n' and nearc(x,y,1.5,WALKC)]
  key=lambda p:(lambda a,b:(round(math.atan2(b,a)*6),math.hypot(a,b)))(*R(p[0],p[1],(4-k)%4))
  sites.sort(key=key if k%2==0 else (lambda p:(-key(p)[0],key(p)[1])))
  for (x,y) in sites:
    done=False
    for (w,d) in br.sample([(4,3),(3,4),(3,3),(4,3),(3,4),(4,4),(3,3),(3,3)],8)+[(2,3),(3,2),(2,2)]:
      for (ox,oy) in [(0,0),(-w+1,0),(0,-d+1),(-w+1,-d+1)]:
        x0,y0=x+ox,y+oy
        if free(x0,y0,w,d) and fronts(x0,y0,w,d)>=2:
          for yy in range(y0,y0+d):
            for xx in range(x0,x0+w): G.put(xx,yy,'#')
          PLOTS.append((x0,y0,x0+w-1,y0+d-1)); done=True; break
      if done: break
print('houses',len(PLOTS))
# ---- hearths, starts, lamps, wisps
G.put(0,0,'H')
for k in range(4):
  for p in (COURT,HIGH): G.put(*R(*p,k),'H')
  for (dx,dy) in [(0,0),(1,0),(0,1),(1,1)]: G.put(*R(GATE[0]+dx-1,GATE[1]+dy-1,k),'1234'[k])
def nearest(x,y,ok='.'):
  return min(((math.hypot(dx,dy),x+dx,y+dy) for dy in range(-6,7) for dx in range(-6,7) if G.get(x+dx,y+dy) in ok))[1:]
for p in [(2,-23),(-22,-11)]:
  lx,ly=nearest(*p)
  for k in range(4): G.put(*R(lx,ly,k),'L')
rnd=random.Random(7)
cand=[(x,y) for (x,y) in cells if x<0 and y<=0 and G.get(x,y) in '.U' and math.hypot(x-GATE[0],y-GATE[1])>9 and not nearc(x,y,3.6,'*')]
rnd.shuffle(cand); picked=[]
hs=[(0,0),COURT,HIGH]+[R(*COURT,k) for k in (1,3)]+[R(*HIGH,k) for k in (1,3)]
for x,y in cand:
  if all(math.hypot(x-px,y-py)>=9 for px,py in picked) and all(math.hypot(x-hx,y-hy)>4 for hx,hy in hs): picked.append((x,y))
  if len(picked)==8: break
for x,y in picked:
  for k in range(4): G.put(*R(x,y,k),'abcd'[k])
print('wisp spawns per guild',len(picked))
# ---- any walkable scrap that no street reaches goes back to snow
WALK='.USH=G*1234abcd'
seen=set(R(*GATE,k) for k in range(4)); q=list(seen)
while q:
  x,y=q.pop()
  for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
    n=(x+dx,y+dy)
    if n not in seen and G.get(*n) in WALK: seen.add(n); q.append(n)
for p in cells:
  if G.get(*p) in WALK and p not in seen: G.put(*p,'n')
# ---- checks: every quarter the same; everything reachable with and without ice and lantern bridges
NORM={'2':'1','3':'1','4':'1','b':'a','c':'a','d':'a','#':'n'}
bad=sum(1 for (x,y) in cells if NORM.get(G.get(x,y),G.get(x,y))!=NORM.get(G.get(*R(x,y,1)),G.get(*R(x,y,1))))
print('cells that differ between quarters',bad)
WALK='.USH=G*L1234abcd'.replace('L','')
flat=''.join(''.join(r) for r in G.g)
total=sum(flat.count(c) for c in WALK)
def reach(block):
  s=R(GATE[0],GATE[1],0); seen={s}; q=[s]
  while q:
    x,y=q.pop()
    for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
      n=(x+dx,y+dy); c=G.get(*n)
      if n not in seen and c in WALK and c not in block: seen.add(n); q.append(n)
  return len(seen)
print('walkable',total,'reach',reach(''),'without ice or lantern bridges',reach('G*'),'of',total-flat.count('G')-flat.count('*'))
print('hearths',flat.count('H'),'ice',flat.count('*'),'houses',len(PLOTS))
# ---- scenery, north only: the aqueduct brings the water in over the wall; mountains behind it
G.path([(0,-59),(0,-82)],W,2.1)
for y in range(-82,-57):
  for x in (-3,3):
    if G.get(x,y)!=W: G.put(x,y,'A')
for (x,y,r) in [(-16,-72,9),(-38,-70,8),(28,-72,9),(48,-68,7),(-58,-64,6),(64,-58,5),(70,20,5),(-70,34,5),(40,70,5)]: G.blob(x,y,r,'M',0.4,only=' ')
T={' ':'X','=':'D','Q':'W','A':'W','n':'N'}
rows=[''.join(T.get(c,c) for c in r) for r in G.g]

# ---- the drawing
from PIL import Image, ImageDraw, ImageFont
S=8
col={'X':(196,208,226),'.':(150,140,128),'U':(184,164,134),'S':(230,200,120),'H':(255,61,110),'G':(255,214,90),'*':(170,225,245),'~':(52,92,150),'#':(186,112,84),
 'N':(240,243,248),'M':(120,126,140),'L':(255,240,160),'W':(88,92,106),'D':(214,190,150),'a':(150,140,128),'b':(150,140,128),'c':(150,140,128),'d':(150,140,128)}
GC=[(255,170,60),(150,110,230),(60,190,200),(90,190,90)]
for i,c in enumerate('1234'): col[c]=GC[i]
im=Image.new('RGB',(N*S,N*S+104),(28,30,40)); d=ImageDraw.Draw(im)
for y,r in enumerate(rows):
  for x,c in enumerate(r): d.rectangle([x*S,y*S,x*S+S-1,y*S+S-1],fill=col.get(c,(255,0,255)))
for (xa,ya,xb,yb) in PLOTS:
  d.rectangle([(C+xa)*S,(C+ya)*S,(C+xb+1)*S-1,(C+yb+1)*S-1],outline=(60,30,24),width=2)
for y,r in enumerate(rows):
  for x,c in enumerate(r):
    if c in 'abcd': d.ellipse([x*S+1,y*S+1,x*S+S-2,y*S+S-2],fill=(255,255,255))
    if c=='H': d.ellipse([x*S-10,y*S-10,x*S+S+9,y*S+S+9],outline=(255,61,110),width=3)
fs=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17); fb=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
def label(x,y,t,f=fb,fill=(20,22,30)):
  w=d.textlength(t,font=f); px=(C+x)*S-w/2; py=(C+y)*S
  d.rectangle([px-5,py-3,px+w+5,py+24],fill=(250,250,252)); d.text((px,py),t,font=f,fill=fill)
for k,nm in enumerate(['Guild 1 gate','Guild 2 gate','Guild 3 gate','Guild 4 gate']):
  x,y=R(-47,-47,k); label(x*0.86,y*1.14 if y<0 else y*1.08,nm)
label(0,-4,'Fountain Square'); label(0,-76,'Aqueduct'); 
for k in range(4):
  x,y=R(-27,-27,k); label(x,y+3,'Court',fs)
  x,y=R(-16,-47,k); label(x,y+3,'Terrace hearth',fs)
X=14;Y=N*S+10
for c,t in [((186,112,84),'House'),((240,243,248),'Snowy yard'),((150,140,128),'Street'),((184,164,134),'Raised terrace'),((230,200,120),'Steps'),((52,92,150),'Canal'),((170,225,245),'Thin ice'),((214,190,150),'Bridge'),((255,214,90),'Lantern bridge'),((255,61,110),'Hearth (9)'),((255,255,255),'Wisp spawn'),((255,240,160),'Lamp'),((88,92,106),'Town wall')]:
  d.rectangle([X,Y,X+16,Y+16],fill=c); d.text((X+24,Y-2),t,font=fs,fill=(235,235,240)); X+=d.textlength(t,font=fs)+52
  if X>im.width-200: X=14; Y+=30
im.save('aqueduct-courts-four-plan.png')

# With a path as its argument, also write the game's own copy of the plan (src/engine/aqueductCourtsFourPlan.ts).
if len(sys.argv)>1:
  assert bad==0 and reach('')==total
  seen=set(); bridges=[]
  for (x,y) in cells:
    if G.get(x,y)!='=' or (x,y) in seen: continue
    comp=[(x,y)]; seen.add((x,y)); q=[(x,y)]
    while q:
      a,b=q.pop()
      for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
        n=(a+dx,b+dy)
        if n not in seen and G.get(*n)=='=': seen.add(n); comp.append(n); q.append(n)
    xs=[p[0] for p in comp]; ys=[p[1] for p in comp]
        # It runs east-west if the street meets it at its west or east end.
    ew=sum(G.get(min(xs)-1,b) in '.US' for b in set(ys))+sum(G.get(max(xs)+1,b) in '.US' for b in set(ys))
    ns=sum(G.get(a,min(ys)-1) in '.US' for a in set(xs))+sum(G.get(a,max(ys)+1) in '.US' for a in set(xs))
    bridges.append(((min(xs)+max(xs))/2,(min(ys)+max(ys))/2,1 if ew>ns else 0))
  out=['// Made by tools/aqueduct-courts-four-plan.py. Change the plan there and run it again; do not edit this file by hand.','',
       'export const AQUEDUCT_FOUR_ROWS: string[] = [']+[f'  "{r}",' for r in rows]+['];','',
       '/** One house each, as [x, y, w, d] from the top-left of the board. */',
       'export const AQUEDUCT_FOUR_PLOTS: number[][] = '+json.dumps([[C+a,C+b,c-a+1,d-b+1] for (a,b,c,d) in PLOTS],separators=(',',':'))+';','',
       '/** The plain bridges, as [x, y, turn] from the middle of the board. */',
       'export const AQUEDUCT_FOUR_BRIDGES: number[][] = '+json.dumps(bridges)+';','']
  open(sys.argv[1],'w').write('\n'.join(out))
