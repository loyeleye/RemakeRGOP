import json, math, re
from PIL import Image, ImageDraw, ImageFont
exec(open('city-cap.py').read().split('C={}')[0])  # rows, ch, walk, cap
CAPC={}
def capm(x,y):
    k=(x,y)
    if k not in CAPC: CAPC[k]=cap(x,y)
    return CAPC[k]
def imul(a,b): return ((a&0xffffffff)*(b&0xffffffff))&0xffffffff
def s32(v): v&=0xffffffff; return v-(1<<32) if v>=1<<31 else v
def hsh(x,y,s=0):
    h=s32(s32(x*374761393)+s32(y*668265263)+s32(s*2147483647))
    h=s32(imul(h^((h&0xffffffff)>>13),1274126177))
    return (((h^((h&0xffffffff)>>16))&0xffffffff))/4294967296
def ceil_at(x,y): return min(capm(round(x+dx),round(y+dy)) for dx,dy in [(-.5,-.5),(.5,-.5),(-.5,.5),(.5,.5),(0,0)])
src=open('/home/user/rgop-build/src/client/city-wrecks.ts').read()
WR=[]
for m in re.finditer(r"\{ at: \[(-?\d+), (-?\d+)\], reach: \[([\d.]+), ([\d.]+)\], top: ([\d.]+), rim: [\d.]+, hang: [\d.]+, tilt: \[(-?[\d.]+), (-?[\d.]+)\], seed: (\d+) \}",src):
    cx,cy,rx,ry,top,tx,ty,seed=[float(v) for v in m.groups()]; WR.append((cx,cy,rx,ry,top,tx,ty,int(seed)))
S=18; least=6.2
outlines=[]
for cx,cy,rx,ry,top,tx,ty,seed in WR:
    topAt=lambda x,y: top+tx*(x-cx)+ty*(y-cy)
    rad=[]
    for j in range(S):
        a=j/S*2*math.pi; ux=math.cos(a)*rx; uy=math.sin(a)*ry; r=0.15
        while r<1:
            x=cx+ux*r;y=cy+uy*r
            if ceil_at(x,y)<max(least,min(topAt(x,y),top)-0.6): break
            r+=0.02
        rad.append(r*(0.7+0.3*hsh(j,seed,3)))
    rad=[min(r,(rad[(j-1)%S]+2*r+rad[(j+1)%S])/4+0.03) for j,r in enumerate(rad)]
    outlines.append([(cx+math.cos(j/S*2*math.pi)*rx*rad[j], cy+math.sin(j/S*2*math.pi)*ry*rad[j]) for j in range(S)])
json.dump(outlines,open('outlines.json','w'))
# --- picture
F=lambda n: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n)
FB=lambda n: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',n)
T=7; X0,Y0=-46,-52; Wd=len(rows[0]); Hd=len(rows)
pad=24; mx0,my0,mx1,my1=-60,-56,62,28   # left panel frame (city tiles)
PW=(mx1-mx0)*T; PH=(my1-my0)*T
img=Image.new('RGB',(PW+pad*2+560, PH+pad*2+60),(248,245,238)); d=ImageDraw.Draw(img)
d.text((pad,10),"The wreck city with its floating wrecks, and where the beacons are (draft)",fill=(25,25,25),font=FB(20))
ox,oy=pad,48
def P(x,y): return (ox+(x-mx0)*T, oy+(y-my0)*T)
d.rectangle([ox,oy,ox+PW,oy+PH],fill=(52,50,56))
col={'.':(196,186,166),':':(160,150,132),'w':(160,150,132),'~':(120,150,180),'@':(140,110,80),'B':(220,140,60),'W':(170,168,160),'K':(170,168,160),'G':(120,90,60),'#':(70,70,78)}
for y in range(Y0,Y0+Hd):
    for x in range(X0,X0+Wd):
        c=ch(x,y); a,b=P(x,y)
        d.rectangle([a,b,a+T-1,b+T-1],fill=col.get(c,(110,102,96)))
for o in outlines:
    pts=[P(x+0.5,y+0.5) for x,y in o]
    ov=Image.new('RGBA',img.size,(0,0,0,0)); od=ImageDraw.Draw(ov)
    od.polygon(pts,fill=(70,110,60,150),outline=(30,60,25,255))
    img.paste(Image.alpha_composite(img.convert('RGBA'),ov).convert('RGB')); d=ImageDraw.Draw(img)
    d.line(pts+[pts[0]],fill=(30,70,25),width=2)
# labels
def dot(x,y,n,c):
    a,b=P(x+0.5,y+0.5); d.ellipse([a-10,b-10,a+10,b+10],fill=c,outline=(255,255,255),width=2)
    t=str(n); w=d.textlength(t,font=FB(12)); d.text((a-w/2,b-8),t,fill='white',font=FB(12))
dot(2,-3,1,(40,100,200)); dot(5,-50,2,(120,120,200)); dot(-27,12,3,(40,140,70))
# beacon bearings: arrows from the city centre toward them, clipped at the panel edge
for (bx,by),n in [((260,-300),4),((-320,-120),5)]:
    sx,sy=0,-20; L=math.hypot(bx-sx,by-sy); ux,uy=(bx-sx)/L,(by-sy)/L
    t=1e9
    for edge,u,lo in [(mx1-3,ux,sx),(mx0+3,ux,sx)]:
        if u: t=min(t,(edge-lo)/u) if (edge-lo)/u>0 else t
    for edge,u,lo in [(my0+3,uy,sy),(my1-3,uy,sy)]:
        if u: t=min(t,(edge-lo)/u) if (edge-lo)/u>0 else t
    ex,ey=sx+ux*t,sy+uy*t
    d.line([P(sx,sy),P(ex,ey)],fill=(250,230,150),width=2)
    dot(ex-0.5,ey-0.5,n,(214,150,20))
# north arrow
a,b=P(mx1-6,my0+8); d.polygon([(a,b-18),(a-8,b),(a+8,b)],fill=(240,240,240)); d.text((a-5,b+2),'N',fill='white',font=FB(14))
# clip what spilled off the left panel
BG=(248,245,238)
d.rectangle([ox+PW+1,0,img.size[0],img.size[1]],fill=BG); d.rectangle([0,oy+PH+1,img.size[0],img.size[1]],fill=BG)
d.rectangle([0,0,img.size[0],oy-1],fill=BG); d.rectangle([0,0,ox-1,img.size[1]],fill=BG)
d.text((pad,10),"The wreck city with its floating wrecks, and where the beacons are (draft)",fill=(25,25,25),font=FB(20))
# --- right panel: the wide view
rx0=ox+PW+pad; ry0=oy; RW=520; RH=PH
d.rectangle([rx0,ry0,rx0+RW,ry0+RH],fill=(30,32,38))
sc=RW/760
def Q(x,y): return (rx0+RW/2+x*sc, ry0+RH*0.62+y*sc)
a,b=Q(-46,-52); c_,e=Q(46,14); d.rectangle([a,b,c_,e],fill=(110,102,96),outline=(200,200,200))
d.text((c_+4,e-14),'the city',fill=(230,230,230),font=F(13))
for (bx,by),n,lab in [((260,-300),4,'north-east beacon (260, -300)'),((-320,-120),5,'west beacon (-320, -120)')]:
    a,b=Q(bx,by); d.ellipse([a-12,b-12,a+12,b+12],fill=(255,240,190)); d.ellipse([a-22,b-22,a+22,b+22],outline=(255,230,150),width=1)
    d.text((a-190 if n==4 else a-10,b+16),lab,fill=(255,235,180),font=F(13))
a,b=Q(5,-50); d.line([a,b,a,b-40],fill=(220,236,255),width=3); d.text((a+5,b-50),'lift column',fill=(220,236,255),font=F(12))
a,b=Q(0,-330); d.text((a-60,ry0+8),'the depths: due north, off the top',fill=(180,180,200),font=F(13))
a,b=Q(-27,14); d.line([a,b,a,b+60],fill=(196,186,166),width=3); d.text((a+6,b+40),'road in from the south',fill=(220,220,200),font=F(12))
# nest bearing
a,b=Q(260,-300); d.text((a-120,b-40),"Part 3's nest lies under it",fill=(255,210,150),font=F(12))
# legend
ly=oy+PH+8
items=["1 the Fixer's door (the hub)","2 the lift's column, beyond the gate","3 the road in","4, 5 the beacons' bearings (far off the board)","green: floating wrecks, houses under them"]
x=pad
for it in items:
    d.text((x,ly),it,fill=(40,40,40),font=F(13)); x+=d.textlength(it,font=F(13))+24
img.save('/mnt/project-files/sogni/lanternfall/production/places/part2-after-run4/sketches/wreck-city-wrecks-beacons-1.png')
print(img.size)
