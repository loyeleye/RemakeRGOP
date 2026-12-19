import math, random
SW={'a':'b','b':'a','1':'2','2':'1'}
class Grid:
  def __init__(s,W,H,fill,seed=1):
    s.W,s.H,s.cx,s.cy=W,H,W//2,H//2
    s.g=[[fill]*W for _ in range(H)]
    r=random.Random(seed); s.perm=[r.random() for _ in range(4096)]
  def h(s,i,j): return s.perm[(i*73856093 ^ j*19349663) & 4095]
  def noise(s,x,y):
    i,j=math.floor(x),math.floor(y); fx,fy=x-i,y-j
    u=fx*fx*(3-2*fx); v=fy*fy*(3-2*fy)
    return (s.h(i,j)*(1-u)+s.h(i+1,j)*u)*(1-v)+(s.h(i,j+1)*(1-u)+s.h(i+1,j+1)*u)*v
  def fbm(s,x,y): return 0.6*s.noise(x,y)+0.3*s.noise(x*2.1+9,y*2.1+4)+0.1*s.noise(x*4.3+2,y*4.3+7)
  def get(s,dx,dy):
    x,y=s.cx+dx,s.cy+dy
    return s.g[y][x] if 0<=x<s.W and 0<=y<s.H else ' '
  def put(s,dx,dy,c,only=None):
    for (X,Y,ch) in [(dx,dy,c),(-dx,-dy,SW.get(c,c))]:
      x,y=s.cx+X,s.cy+Y
      if 0<=x<s.W and 0<=y<s.H and (only is None or s.g[y][x] in only): s.g[y][x]=ch
  def blob(s,cx,cy,r,c,rough=0.3,sq=1.0,only=None,k=0.0):
    R=int(r*(1+rough)*max(1,1/sq))+2
    for dy in range(-R,R+1):
      for dx in range(-R,R+1):
        a=math.atan2(dy,dx); d=math.hypot(dx,dy/sq)
        rr=r*(1+rough*(s.fbm(3+math.cos(a)*1.6+cx*0.37+k,3+math.sin(a)*1.6+cy*0.37)-0.5)*2)
        if d<=rr: s.put(round(cx)+dx,round(cy)+dy,c,only)
  def path(s,pts,c,w=0.6,only=None,wob=0.0):
    for (x0,y0),(x1,y1) in zip(pts,pts[1:]):
      n=int(max(abs(x1-x0),abs(y1-y0))*3)+1
      for i in range(n+1):
        t=i/n; x=x0+(x1-x0)*t; y=y0+(y1-y0)*t
        if wob: x+= (s.noise(x*0.4+5,y*0.4)-0.5)*wob; y+=(s.noise(x*0.4,y*0.4+8)-0.5)*wob
        R=int(w+1)
        for dy in range(-R,R+1):
          for dx in range(-R,R+1):
            if math.hypot(dx,dy)<=w: s.put(round(x)+dx,round(y)+dy,c,only)
  def prune(s,start,lava):
    # Anything a walker can't reach from the start (every bridge down) goes back to lava.
    walk=lambda x,y: 0<=x<s.W and 0<=y<s.H and s.g[y][x] not in (lava,'#','o',' ')
    sx,sy=s.cx+start[0],s.cy+start[1]; seen={(sx,sy)}; q=[(sx,sy)]
    while q:
      x,y=q.pop()
      for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
        n=(x+dx,y+dy)
        if n not in seen and walk(*n): seen.add(n); q.append(n)
    for y in range(s.H):
      for x in range(s.W):
        if walk(x,y) and (x,y) not in seen: s.g[y][x]=lava
  def rows(s):
    r=[''.join(x) for x in s.g[:s.cy+1]]; r[s.cy]=r[s.cy][:s.cx+1]; return r
  def show(s):
    for r in s.g: print(''.join(r))
