"""The title's letters as outlines (letters.json), with the bar cut out of the A and the letters spaced by eye-weight.
Use: python3 letters.py CormorantSC-SemiBold.ttf   (Google Fonts, SIL Open Font License; needs fonttools and shapely)"""
import json, sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.basePen import BasePen
from shapely.geometry import Polygon, LineString, box
from shapely.ops import unary_union
class Flat(BasePen):
    def __init__(s,gs): super().__init__(gs); s.c=[]
    def _moveTo(s,p): s.c.append([p])
    def _lineTo(s,p): s.c[-1].append(p)
    def _curveToOne(s,a,b,c):
        p=s.c[-1][-1]
        for i in range(1,13):
            t=i/12;u=1-t; s.c[-1].append(tuple(u**3*p[k]+3*u*u*t*a[k]+3*u*t*t*b[k]+t**3*c[k] for k in(0,1)))
    def _closePath(s): pass
area=lambda c:sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(c,c[1:]+c[:1]))/2
out={}
for n,(f,ax,tr) in {"cormorant":(sys.argv[1],None,.30)}.items():
    F=TTFont(f)
    gs=F.getGlyphSet();cm=F.getBestCmap()
    def poly(ch):
        p=Flat(gs);gs[cm[ord(ch)]].draw(p);cs=[c for c in p.c if len(c)>2]
        sg=1 if area(max(cs,key=lambda c:abs(area(c))))>0 else -1
        P=unary_union([Polygon(c).buffer(0) for c in cs if area(c)*sg>0])
        for c in cs:
            if area(c)*sg<0: P=P.difference(Polygon(c).buffer(0))
        return P
    cap=poly("E").bounds;H=cap[3]-cap[1];r={}
    polys={c:poly(c) for c in "LANTERF"}
    A=polys["A"]; hole=Polygon(max(A.interiors,key=lambda i:Polygon(i).area)); hb=hole.bounds
    def gaps(y):
        l=A.intersection(LineString([(A.bounds[0]-9,y),(A.bounds[2]+9,y)])); g=sorted(q.bounds for q in getattr(l,"geoms",[l]) if q.length>0); return g
    y1=hb[1]+H*.012; g=gaps(y1); a,b=g[0][2],g[-1][0]
    y=hb[1]-1
    while len(gaps(y))<2: y-=1
    y0=y-H*.01; g=gaps(y0); c,d=g[0][2],g[-1][0]
    opened=A.difference(Polygon([(a,y1),(b,y1),(d,y0),(c,y0)])).buffer(.4).buffer(-.4)
    opened=max(getattr(opened,"geoms",[opened]),key=lambda q:q.area)
    polys["A"]=opened
    print(n,"A hole",[round(v/H,2) for v in hb],"bar",round(y0/H,2),round(y1/H,2),"parts",opened.geom_type,len(opened.interiors))
    for ch,P in polys.items():
        P=P.simplify(H*.0006); B=P.bounds; k=1/H
        gs_=getattr(P,"geoms",[P]); R=lambda c:[[round((x-B[0])*k,4),round((yy-cap[1])*k,4)] for x,yy in list(c)[:-1]]
        r[ch]={"p":[{"o":R(q.exterior.coords),"h":[R(i.coords) for i in q.interiors]} for q in gs_],"w":(B[2]-B[0])*k}
    l=opened.intersection(LineString([(opened.bounds[0]-9,cap[1]+H*.16),(opened.bounds[2]+9,cap[1]+H*.16)]));q=sorted(z.bounds for z in l.geoms); r["A"]["c"]=((q[0][2]+q[-1][0])/2-opened.bounds[0])/(opened.bounds[2]-opened.bounds[0])
    # optical spacing: equal white area between neighbours, seen from cap-height scanlines
    gap={}
    T="LANTERNFALL"
    def prof(P,side):
        o=[];w=P.bounds
        for i in range(24):
            yy=cap[1]+H*(i+.5)/24;l=P.intersection(LineString([(w[0]-9,yy),(w[2]+9,yy)]))
            o.append((w[2]-l.bounds[2] if side else l.bounds[0]-w[0])/H if not l.is_empty else 1)
        return o
    for i in range(10):
        L,Rr=T[i],T[i+1];x=[min(p+q,.42) for p,q in zip(prof(polys[L],1),prof(polys[Rr],0))]
        gap[L+Rr]=round(max(.10-min(p+q for p,q in zip(prof(polys[L],1),prof(polys[Rr],0))) - 0.03, .22-sum(x)/24)+tr,3)
    out[n]={"g":r,"gap":gap}
json.dump(out,open("letters.json","w"),separators=(",",":"))
