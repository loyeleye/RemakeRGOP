# Dark Harvest's map, Harvest Cross: a big square with a guild home in each corner, two bands of
# light crossing in an X, four dark quarters, and the Harvest Cart's clover of rails through the centre.
import math, random, sys
from PIL import Image, ImageDraw, ImageFont
N=201; C=N//2; S=6
HOME=82; RAIL=84; FAT=0.7; THIN=1.5; WIDE=9.5   # each loop reaches RAIL tiles out; FAT under 1 makes the loops broader
def band_half(x,y):
  # Wide at the homes (wider than the longest gaze), down to 1 tile at the centre.
  d=math.hypot(x,y)/math.hypot(HOME,HOME)
  return THIN+WIDE*min(1.0,d)**1.3
def in_band(x,y): return min(abs(x-y),abs(x+y))/math.sqrt(2)<=band_half(x,y)
def quarter(x,y): return None if in_band(x,y) else ('top' if -y>abs(x) else 'bottom' if y>abs(x) else 'left' if -x>abs(y) else 'right')
rnd=random.Random(7)
# Cover in the dark: thickets and standing stones, different in every quarter, kept off the rails, braziers and bands.
KEEP=[(0,0,7)]+[(sx*13*a+sy*38*b, sy*13*a*0+0,0) for sx in (1,) for sy in (1,) for a in (0,) for b in (0,)]
def rot(x,y,k):
  for _ in range(k): x,y=-y,x
  return x,y
BRAZ=[]; GOLD=[]; LAND=[]
for k in range(4):
  for sx in (-1,1): BRAZ.append(rot(sx*9,-36,k)); BRAZ.append(rot(sx*12,-66,k)); BRAZ.append(rot(sx*52,-82,k))
  BRAZ.append(rot(0,-51,k))
  GOLD.append(rot(0,-22,k)); GOLD.append(rot(0,-78,k)); LAND.append(rot(0,-95,k))
# The far edge's brazier in each dark quarter, its most dangerous spot, farthest from both bands of light: it pays
# triple (Ladi, 21 Dec). Kept out of BRAZ, which the cover and lantern lines are laid round, so they stay as drawn.
EDGE=[rot(0,-92,k) for k in range(4)]
def rail_pts(n=720):
  return [(RAIL*abs(math.cos(2*t))**FAT*math.sin(t), -RAIL*abs(math.cos(2*t))**FAT*math.cos(t)) for t in [2*math.pi*i/n for i in range(n+1)]]
RAILS=rail_pts()
def near_rail(x,y,r): return any(math.hypot(x-a,y-b)<=r for a,b in RAILS[::6])
rocks=set()
for k in range(2):   # the top and right quarters; the other two are these turned half round, so opposite corners match
  made=0
  while made<22:
    x=rnd.randint(-92,92); y=rnd.randint(-94,-8); r=rnd.uniform(1.8,4.2)
    if -y<=abs(x)+r+2: continue
    X,Y=rot(x,y,k)
    if in_band(X,Y) or any(in_band(X+dx,Y+dy) for dx in (-4,4) for dy in (-4,4)): continue
    if near_rail(X,Y,r+2.5) or any(math.hypot(X-a,Y-b)<r+5 for a,b in BRAZ+GOLD+LAND): continue
    for dy in range(-5,6):
      for dx in range(-5,6):
        if math.hypot(dx,dy*1.2)<=r+0.6*rnd.random(): rocks.add((X+dx,Y+dy)); rocks.add((-X-dx,-Y-dy))
    made+=1
GC=[(255,170,60),(150,110,230),(60,190,200),(90,190,90)]
HOMES=[(-HOME,-HOME),(HOME,HOME),(HOME,-HOME),(-HOME,HOME)]   # guilds 1 and 2 opposite, then 3 and 4
im=Image.new('RGB',(N*S,N*S+150),(22,23,32)); d=ImageDraw.Draw(im)
walk=0
for y in range(-C,C+1):
  for x in range(-C,C+1):
    edge=max(abs(x),abs(y))>C-2
    if edge: c=(60,62,76)
    elif (x,y) in rocks: c=(78,84,104)
    elif in_band(x,y): c=(236,222,170); walk+=1
    else:
      c=(38,40,56) if quarter(x,y) in ('top','bottom') else (44,40,60); walk+=1
    d.rectangle([(C+x)*S,(C+y)*S,(C+x)*S+S-1,(C+y)*S+S-1],fill=c)
P=lambda x,y: ((C+x)*S+S/2,(C+y)*S+S/2)
# Rails, dashed, drawn over the ground.
for i in range(0,len(RAILS)-1,2): d.line([P(*RAILS[i]),P(*RAILS[i+1])],fill=(230,120,60),width=4)
fs=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16); fb=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',19)
def label(x,y,t,f=fb,fill=(20,22,30),bg=(250,250,252)):
  w=d.textlength(t,font=f); px,py=P(x,y); px-=w/2
  d.rectangle([px-5,py-3,px+w+5,py+22],fill=bg); d.text((px,py-1),t,font=f,fill=fill)
def ring(x,y,r,col,w=3,fill=None):
  px,py=P(x,y); d.ellipse([px-r,py-r,px+r,py+r],outline=col,width=w,fill=fill)
for i,(hx,hy) in enumerate(HOMES):
  ring(hx,hy,9*S,GC[i],5)
  ring(hx,hy,12,(255,61,110),3,(255,200,120))                      # home brazier
  ax,ay=hx+(5 if hx>0 else -5),hy+(5 if hy>0 else -5)
  px,py=P(ax,ay); d.rectangle([px-10,py-10,px+10,py+10],fill=(30,20,40),outline=GC[i],width=3)   # the curtained arch
  label(hx,hy-(11 if hy<0 else -8),f'Guild {i+1} home',fb,GC[i],(26,27,36))
for (x,y) in BRAZ: ring(x,y,10,(255,61,110),3,(255,200,120))
for (x,y) in EDGE: ring(x,y,13,(255,190,40),4,(255,225,110))
ring(0,0,15,(255,61,110),4,(255,230,140)); label(0,4,'Centre brazier x1',fs); label(10,-90,'Edge brazier x3',fs)
for (x,y) in GOLD: ring(x,y,8,(255,214,90),3,(255,214,90))
for (x,y) in LAND:
  px,py=P(x,y); d.line([px-9,py-9,px+9,py+9],fill=(200,90,220),width=3); d.line([px-9,py+9,px+9,py-9],fill=(200,90,220),width=3)
cx,cy=RAILS[60]; px,py=P(cx,cy); d.rectangle([px-11,py-8,px+11,py+8],fill=(230,120,60),outline=(255,240,200),width=2)
label(cx+9,cy-1,'Harvest Cart x3',fs)
for nm,(x,y) in {'TOP QUARTER':(0,-72),'RIGHT QUARTER':(70,-6),'BOTTOM QUARTER':(0,70),'LEFT QUARTER':(-70,-6)}.items(): label(x,y,nm,fs,(210,212,228),(30,31,44))
label(46,-46,'Light band: run faster here',fs); label(-22,-40,'Brazier x1',fs)

# --- fast travel: lantern lines, a cable between two posts out in the dark, away from every brazier
LINES=[]
for k in range(4):
  for a,b in [((-24,-44),(-30,-90)),((24,-44),(30,-90)),((-28,-58),(28,-58))]:
    a,b=rot(*a,k),rot(*b,k); LINES.append([list(a),list(b)])
    d.line([P(*a),P(*b)],fill=(120,220,255),width=3)
    for q in (a,b):
      px,py=P(*q); d.rectangle([px-7,py-7,px+7,py+7],fill=(120,220,255),outline=(20,30,40),width=2)
label(-33,-60,'Lantern line: slide post to post',fs,(20,30,40),(170,230,255))
STONES=[]
for k in range(2):   # teleport stones: each one is linked to the stone straight across the map
  for q in [(-46,-70),(46,-70)]:
    a=rot(*q,k); b=(-a[0],-a[1]); STONES.append([a[0],a[1],b[0],b[1]])
    for t in (a,b): ring(t[0],t[1],9,(190,120,255),3,(60,30,90))
label(48,-71,'Teleport stone: to the one straight across',fs,(240,230,255),(60,30,90))
POSTS=[tuple(q) for l in LINES for q in l]+[(t[0],t[1]) for t in STONES]+[(t[2],t[3]) for t in STONES]
X=14;Y=N*S+12
def key(draw,t):
  global X,Y
  draw(X,Y); d.text((X+28,Y-1),t,font=fs,fill=(235,235,240)); X+=d.textlength(t,font=fs)+58
  if X>im.width-470: X=14; Y+=30
sq=lambda c:(lambda x,y:d.rectangle([x,y,x+18,y+18],fill=c))
key(sq((236,222,170)),'Light band: everything in view, no Offspring may enter')
key(sq((38,40,56)),'The dark: fog of war')
key(sq((78,84,104)),'Thicket or stones')
key(lambda x,y:d.ellipse([x,y,x+18,y+18],outline=(255,61,110),width=3,fill=(255,200,120)),'Brazier')
key(lambda x,y:d.ellipse([x+2,y+2,x+16,y+16],fill=(255,214,90)),'Golden wisp spot')
key(lambda x,y:d.line([x,y+9,x+18,y+9],fill=(230,120,60),width=4),'Harvest Cart rails (a clover through the centre)')
key(lambda x,y:(d.line([x,y,x+18,y+18],fill=(200,90,220),width=3),d.line([x,y+18,x+18,y],fill=(200,90,220),width=3)),'Where an Offspring lands if it does not choose')
key(lambda x,y:d.rectangle([x,y,x+18,y+18],fill=(30,20,40),outline=(200,200,210),width=2),'The curtained arch (become an Offspring)')
im.save(sys.argv[1] if len(sys.argv)>1 else 'dark-harvest-plan.png')

# With a second path, also write the game's own copy of the plan (src/engine/darkHarvestPlan.ts).
if len(sys.argv)>2:
  g=[['.']*N for _ in range(N)]
  def put(x,y,c):
    if abs(x)<=C and abs(y)<=C: g[C+y][C+x]=c
  for y in range(-C,C+1):
    for x in range(-C,C+1):
      if max(abs(x),abs(y))>C-2: put(x,y,'X')
      elif (x,y) in rocks and not any(abs(x-a)<=2 and abs(y-b)<=2 for a,b in POSTS): put(x,y,'#')
  for (x,y) in BRAZ+EDGE+[(0,0)]+HOMES: put(x,y,'H')
  # On the four-guild board the guilds go round the corners in turn (NW, NE, SE, SW), so a quarter turn
  # carries each guild's marks onto the next guild's. With two guilds they take opposite corners (NW, SE).
  ROUND=sorted(HOMES,key=lambda h:[(-1,-1),(1,-1),(1,1),(-1,1)].index((1 if h[0]>0 else -1,1 if h[1]>0 else -1)))
  for i,(hx,hy) in enumerate(ROUND):
    # Eight places to stand round the home brazier, and two wisp marks out in the dark either side of the band.
    for k in range(8):
      a=math.pi/8+k*math.pi/4; put(hx+round(3.4*math.cos(a)),hy+round(3.4*math.sin(a)),'1234'[i])
    put(round(hx*0.2),round(hy*0.8),'abcd'[i]); put(round(hx*0.8),round(hy*0.2),'abcd'[i])
  rows=[''.join(r) for r in g]
  two=[''.join({'2':'.','b':'.','4':'.','d':'.','3':'2','c':'b'}.get(c,c) for c in r) for r in rows]
  import json
  open(sys.argv[2],'w').write('// Written by tools/dark-harvest-plan.py: the Dark Harvest map as drawn. Do not edit by hand.\n'
    +'export const DARK_HARVEST = '+json.dumps({'size':N,'home':HOME,'rail':RAIL,'band':[THIN,WIDE],'homes':HOMES,'braziers':BRAZ,'edges':EDGE,'golden':GOLD,'landings':LAND,'lines':LINES,'stones':STONES})+' as const;\n'
    +'export const DARK_HARVEST_ROWS: string[] = '+json.dumps(rows,indent=0)+';\n'
    +'export const DARK_HARVEST_TWO_ROWS: string[] = '+json.dumps(two,indent=0)+';\n')

lap=sum(math.hypot(a[0]-b[0],a[1]-b[1]) for a,b in zip(RAILS,RAILS[1:]))
print('size',N,'walkable',walk,'rail lap',round(lap),'home to centre',round(math.hypot(HOME,HOME)),'band half-width at home',round(band_half(HOME,HOME),1),'rail nearest home',round(min(math.hypot(a-HOME,b-HOME) for a,b in RAILS)))
