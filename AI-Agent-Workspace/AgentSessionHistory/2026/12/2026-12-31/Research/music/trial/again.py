"""Does a change sound the same when it comes again? Strokes of one change in one building, by the files that were touched."""
import json,sys,numpy as np
from collections import defaultdict
from carries import names
def go(d):
    same=[];part=[];mono=[];iv=[];kinds=defaultdict(int); per={}
    for n in names:
        S=[s for s in json.load(open(f"{d}/{n}.json"))["meta"]["strokes"] if s["changes"]==1 and not s["kind"] and len(set(np.round(np.array(s["pitches"])*12)))>=2]
        by=defaultdict(list); mine=[]
        for s in S:
            q=np.round(np.array(s["pitches"])*12).astype(int); by[s["house"]].append((frozenset(s["files"]),q)); iv+=list(np.abs(np.diff(q)))
            if len(q)>=3: g=np.sign(np.diff(q)); mono.append(len(set(g[g!=0]))<=1); kinds[tuple(g[:3])]+=1
        for L in by.values():
            for i in range(len(L)):
                for j in range(max(0,i-150),i):
                    a,x=L[i]; b,y=L[j]
                    if a==b: v=len(x)==len(y) and (x==y).all(); same.append(v); mine.append(v)
                    elif len(a&b)>=2 and len(a&b)/len(a|b)>=.5 and len(set(x)&set(y))>=2:
                        c=[p for p in dict.fromkeys(x) if p in set(y)]; r=[p for p in dict.fromkeys(y) if p in set(c)]; o={p:i for i,p in enumerate(r)}; k=[o[p] for p in c]; up=sum(k[u]<k[v] for u in range(len(k)) for v in range(u+1,len(k))); part.append(up/(len(k)*(len(k)-1)/2))
        per[n]=np.mean(mine) if mine else None
    k=np.array(sorted(kinds.values(),reverse=True),float); k/=k.sum()
    return dict(same=(np.mean(same),len(same)),part=(np.mean(part),len(part)),mono=np.mean(mono),step=np.mean(iv),shapes=2**-(k*np.log2(k)).sum())
if __name__=="__main__":
    for d in sys.argv[1:]:
        r=go(d); print(f"{d:20s} the same files, the same notes in the same order: {r['same'][0]:.0%} of {r['same'][1]} | mostly the same files, shared notes in the same order: {r['part'][0]:.0%} of {r['part'][1]} | runs that only go one way {r['mono']:.0%} | mean step {r['step']:.1f} semitones | shapes in use {r['shapes']:.1f}")
