import json, math
from PIL import Image, ImageDraw, ImageFont
PL='/mnt/project-files/sogni/lanternfall/production/places/'
OUT=PL+'part2-story-spots/'
import os; os.makedirs(OUT+'sketches',exist_ok=True)
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',15); FS=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',13); FT=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
def load(name):
    if name=='wreck':
        d=json.load(open(PL+'wreck/build/board.json')); return d['rows'],d['x0'],d['y0'],lambda c:c in '.kzf' or c=='1'
    if name=='camp-walk':
        d=json.load(open(PL+'crew-camp/build/camp.json')); return d['walk']['rows'],d['frame']['x0'],d['frame']['y0'],lambda c:c in '.1'
    if name=='camp-nights':
        d=json.load(open(PL+'crew-camp/build/camp.json')); return d['nights']['rows'],d['frame']['x0'],d['frame']['y0'],lambda c:c in '.1'
    if name=='road':
        d=json.load(open(PL+'border-road/build/board.json')); return d['rows'],d['frame']['x0'],d['frame']['y0'],lambda c:c in '.,'
    if name=='yard':
        d=json.load(open(PL+'crew-yard/build/brazier-run.json')); return d['rows'],d['frame']['x0'],d['frame']['y0'],lambda c:c in '.1'
def walk(name,p):
    rows,x0,y0,ok=load(name); x,y=round(p[0]),round(p[1]); i,j=y-y0,x-x0
    return 0<=i<len(rows) and 0<=j<len(rows[i]) and ok(rows[i][j])
S=json.load(open('spots.json'))
bad=[]
for b in S['boards']:
    for s in b['spots']:
        for k in ('at','stand','to','from','lands'):
            if k in s and s.get('check',True) and not walk(b['rows'],s[k]): bad.append((b['id'],s['id'],k,s[k]))
        for p in (s.get('path',[]) if s.get('check',True) else []):
            if not walk(b['rows'],p): bad.append((b['id'],s['id'],'path',p))
print('not walkable:',bad)
COL={'person':(214,120,40),'tap':(40,110,200),'trigger':(200,40,60),'entry':(40,150,70),'land':(150,60,170),'hide':(90,90,90)}
for b in S['boards']:
    rows,x0,y0,ok=load(b['rows']); T=b.get('tile',22)
    if 'crop' in b: cx0,cx1,cy0,cy1=b['crop']
    else: cx0,cx1,cy0,cy1=x0,x0+len(rows[0])-1,y0,y0+len(rows)-1
    W=(cx1-cx0+1)*T; H=(cy1-cy0+1)*T; side=360
    im=Image.new('RGB',(W+side,H+40),(250,247,240)); d=ImageDraw.Draw(im)
    X=lambda x:(x-cx0+0.5)*T; Y=lambda y:(y-cy0+0.5)*T+40
    for i,r in enumerate(rows):
        y=y0+i
        if y<cy0 or y>cy1: continue
        for j,c in enumerate(r):
            x=x0+j
            if x<cx0 or x>cx1: continue
            col=(232,222,198) if c in '.1kz' else (205,196,170) if c==',' else (120,110,96) if c in '#' else (70,60,52) if c==' ' else (160,140,110)
            if c=='B': col=(230,150,60)
            if c=='P': col=(255,200,90)
            d.rectangle([X(x)-T/2,Y(y)-T/2,X(x)+T/2-1,Y(y)+T/2-1],fill=col)
    for f in b.get('features',[]):
        fx,fy=X(f['at'][0]),Y(f['at'][1]); d.ellipse([fx-T*0.38,fy-T*0.38,fx+T*0.38,fy+T*0.38],fill=(240,150,40)); d.text((fx+T*0.5,fy),f['label'],font=F,fill=(150,70,10),anchor='lm')
    d.text((8,8),b['title'],font=FT,fill=(30,25,20))
    ly=48
    for n,s in enumerate(b['spots'],1):
        c=COL[s['kind']]
        if 'path' in s:
            pts=[(X(p[0]),Y(p[1])) for p in s['path']]; d.line(pts,fill=c,width=3)
        if 'arc' in s:
            (ax,ay),(bx,by)=s['arc']; pts=[]
            for t in range(21):
                u=t/20; px=ax+(bx-ax)*u; py=ay+(by-ay)*u-4*math.sin(math.pi*u)*1.0
                pts.append((X(px),Y(py)))
            d.line(pts,fill=c,width=3)
        p=s.get('at') or s.get('lands') or s.get('to')
        r=T*0.42; d.ellipse([X(p[0])-r,Y(p[1])-r,X(p[0])+r,Y(p[1])+r],fill=c,outline=(255,255,255),width=2)
        d.text((X(p[0]),Y(p[1])),str(n),font=F,fill='white',anchor='mm')
        if 'stand' in s: q=s['stand']; d.rectangle([X(q[0])-4,Y(q[1])-4,X(q[0])+4,Y(q[1])+4],outline=c,width=2); d.line([X(q[0]),Y(q[1]),X(p[0]),Y(p[1])],fill=c,width=1)
        txt='%d. %s'%(n,s['label']); words=txt.split(); line=''; lines=[]
        for w in words:
            if d.textlength(line+' '+w,font=FS)>side-20: lines.append(line); line=w
            else: line=(line+' '+w).strip()
        lines.append(line)
        for k,l in enumerate(lines): d.text((W+12,ly),l,font=F if k==0 and False else FS,fill=c if k==0 else (40,35,30)); ly+=17
        ly+=5
    d.text((W+12,H+16),'circles: where; squares: where Rook stands to tap',font=FS,fill=(90,80,70))
    im.save(OUT+'sketches/'+b['id']+'-1.png')
print('ok')
