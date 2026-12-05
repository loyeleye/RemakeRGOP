import random, statistics as st
# The draft maze: parent -> children. L8 is the end; leaves other than L8 are dead ends.
G={'L1':['L2'],'L2':['S3','A3'],'S3':['S4'],'S4':['S5','B5w','B5e'],'B5e':['B6e'],'B6e':['S6'],'S5':['S6'],
   'S6':['S7','C7'],'C7':['C8'],'A3':['A4','A4b'],'S7':['L8','D8'],'A4':[],'A4b':[],'B5w':[],'C8':[],'D8':[],'L8':[]}
COIN={'A4','C8'}
LAMP=27.6   # s a lamp (v3 bots: west, 5 lamps in 138 s, Fen's walks included)
BACK=4.0    # s a lamp to walk back up a lit street
def run(p_loss, expert, rng):
    t=0; tries=0; known_dead=set(); coins=set()
    while True:
        tries+=1; lit={'L1'}; t+=LAMP; frontier=['L1']; cur='L1'; depth={'L1':1}
        alive=True
        while True:
            # open posts: unlit children of lit lamps, minus known dead ends
            opn=[c for p in lit for c in G[p] if c not in lit and c not in known_dead]
            if expert: nxt=next(c for c in ['L2','S3','S4','S5','S6','S7','L8'] if c in opn)
            else:
                near=[c for c in opn if any(c in G[p] for p in [cur])]   # prefer going on from where he is
                nxt=rng.choice(near or opn)
                if not near: t+=BACK*depth.get(cur,1)   # back up to an earlier fork
            if rng.random()<p_loss: t+=LAMP*rng.random(); alive=False; break
            t+=LAMP; lit.add(nxt); cur=nxt; depth[nxt]=depth.get(cur,1)+1
            if nxt in COIN: coins.add(nxt)
            if nxt=='L8': return t,tries,len(coins)
            if not G[nxt]:
                # a dead end: remembered from now on, with any branch that only leads to dead ends
                known_dead.add(nxt)
                for p,cs in G.items():
                    if cs and all(c in known_dead for c in cs): known_dead.add(p)
        # lost: the road again from the gate, remembering the dead ends seen
for label,p,exp in [('expert, straight route',0.056,True),('first-timer, same danger a lamp',0.056,False),('first-timer, more danger (8%)',0.08,False)]:
    rng=random.Random(1); R=[run(p,exp,rng) for _ in range(4000)]
    ts=[r[0] for r in R]; tr=[r[1] for r in R]
    print(f"{label}: median {st.median(ts)/60:.1f} min, 90th pct {sorted(ts)[int(.9*len(ts))]/60:.1f} min; tries median {st.median(tr)}, mean {st.mean(tr):.2f}, 3+ tries {100*sum(x>=3 for x in tr)/len(tr):.0f}%; coins found mean {st.mean(r[2] for r in R):.2f}")
