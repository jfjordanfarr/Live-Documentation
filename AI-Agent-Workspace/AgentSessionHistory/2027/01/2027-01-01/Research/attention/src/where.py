"""Where does attention peak in a piece, and do those places go with the largest events? where.py <render> ..."""
import sys; sys.path.insert(0,'/tmp/claude-1000/s/791865081162/scratchpad/choir/src')
from salience import *; import json,os
from concurrent.futures import ProcessPoolExecutor
def rank(v): o=np.argsort(np.argsort(v,kind='stable'),kind='stable').astype(float); return o
def rho(a,b): a,b=rank(a),rank(b); return float(np.corrcoef(a,b)[0,1])
def marks(st,most=10):
    apart=max(1,round(len(st)/200)); t=[0]
    for s in sorted(range(1,len(st)),key=lambda s:-st[s]):
        if len(t)>=most: break
        if st[s]>0 and all(o==0 or abs(o-s)>apart for o in t): t.append(s)
    return sorted(t)
def feats(n):
    p=R+f'out/feat-{n}.npz'
    if os.path.exists(p) and os.path.getmtime(p)>os.path.getmtime(R+f'pcm/{n}.f32'): return dict(np.load(p))
    x,sr=load(R+f'pcm/{n}.f32'); F=features(to(mono(x),sr,32000)); np.savez(p,**F); return F
def one(n):
    d=json.load(open(R+f'data/{n}.json')); F=feats(n); S,D,_=salience(F); T=len(S)*HOP; bars=[b for b in d['bars'] if b<T]+[d['length']]; st=np.array(d['stirs']); sl=np.array(d['slices']); rows=[]
    for a,b in zip(bars[:-1],bars[1:]):
        i=slice(int(a/HOP),max(int(a/HOP)+1,int(b/HOP))); mv=st[(sl>=a-.05)&(sl<b-.05)].sum(); N=[x for x in d['notes'] if a-.03<=x[0]<b-.03]; rows.append([a,mv,S[i].max() if len(S[i]) else 0,F['loud'][i].mean() if len(S[i]) else 0,F['rough'][i].mean() if len(S[i]) else 0,len(N),F['loud'][i].max() if len(S[i]) else 0,F['roughloud'][i].mean() if len(S[i]) else 0])
    M=np.array(rows); live=M[:,5]>0; M=M[live]; lm=marks(list(st)); lmt=[sl[s] for s in lm[1:] if s<len(sl)]; top=peaks(S); 
    barof=lambda t:int(np.searchsorted(M[:,0],t+.05)-1); big=set(np.argsort(-M[:,1])[:max(10,len(M)//10)]); near=lambda t,L:any(-1.0<=t-x<=3.0 for x in L); base=np.mean([near(t,lmt) for t in np.arange(0,d['length'],.1)])
    o=[f"{n}: {len(M)} bars with something in them, {d['length']:.0f} s; each against how much moved in the bar, by rank: loudness {rho(M[:,1],M[:,3]):.2f}, salience {rho(M[:,1],M[:,2]):.2f}, roughness heard {rho(M[:,1],M[:,7]):.2f}, roughness against loudness {rho(M[:,1],M[:,4]):.2f}",f"   ten strongest pulls: {sum(near(t*HOP,lmt) for t in top)} within reach of a landmark (by chance {10*base:.1f}), {sum(barof(t*HOP) in big for t in top)} in the {len(big)} bars in which most moved (by chance {10*len(big)/len(M):.1f})"]
    for t in sorted(top):
        s=t*HOP; N=[x for x in d['notes'] if s-.9<=x[0]<=s]; c={}
        for x in N: c[x[2]+('*' if x[6] and x[2]=='ties' else '')]=c.get(x[2]+('*' if x[6] and x[2]=='ties' else ''),0)+x[3]
        b=barof(s); o.append(f"     {s:6.1f} s  S {S[t]:.2f}  "+' '.join(f"{q} {W[q]*D[q][t]/D[q].std():+.2f}" for q in W)+f"  bar moved {M[b,1]:.1f} (rank {np.mean(M[:,1]<=M[b,1]):.0%})  struck before it: "+', '.join(f'{k} {v:.1f}' for k,v in sorted(c.items(),key=lambda a:-a[1])[:3]))
    q=[np.percentile(F['loud'][F['loud']>.05*F['loud'].max()],p) for p in(10,50,90,99)]; o.append(f"   loudness 10/50/90/99: {' '.join(f'{v:.2f}' for v in q)}; landmarks at {', '.join(f'{t:.0f}' for t in lmt)}"); return '\n'.join(o)
if __name__=='__main__':
    with ProcessPoolExecutor(3) as ex:
        for s in ex.map(one,sys.argv[1:]): print(s)
