import json,re
src=open('/home/user/rgop-build/src/engine/city.ts').read()
m=src[src.index('export const CITY_MAP'):]; m=m[:m.index('];')]
rows=re.findall(r'"([^"]*)"',m)
X0,Y0=-46,-52; W=len(rows[0]); H=len(rows)
def ch(x,y):
    if 0<=y-Y0<H and 0<=x-X0<W: return rows[y-Y0][x-X0]
    return '#'
walk=lambda c: c in '.:w~@B'
def cap(x,y):
    c=99
    for dy in range(10):
        for dx in range(-8,9):
            if not walk(ch(x+dx,y-dy)): continue
            if dy==0 and dx==0: continue
            n=dy-0.8; s=abs(dx)-0.7
            if s>1.85*(dy+0.5): continue
            c=min(c,max(n/1.1,s/0.5,0.35))
    return c
C={}
for y in range(Y0-0,Y0+H):
    for x in range(X0,X0+W):
        if not walk(ch(x,y)): C[(x,y)]=cap(x,y)
json.dump({f'{x},{y}':v for (x,y),v in C.items()},open('cap.json','w'))
for y in range(Y0,Y0+H):
    print('%4d '%y+''.join(('.' if walk(ch(x,y)) else ('9' if C[(x,y)]>=9 else str(int(C[(x,y)])))) for x in range(X0,X0+W)))
