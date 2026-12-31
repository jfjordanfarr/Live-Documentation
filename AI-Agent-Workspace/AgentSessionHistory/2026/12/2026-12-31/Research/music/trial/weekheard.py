"""Can one hear the week? How strongly the sound comes again after a week, against the same days put in another order; and whether weekday work is told from weekend work."""
import json,glob,re,numpy as np
from collections import defaultdict
W=json.load(open("out/weeks.json"))
def again(p):
    N=np.array(p["notes"]); pu=p["pulse"]; n=int(p["length"]/pu)+1; x=np.bincount(np.clip(np.round((N[:,0]-.5)/pu).astype(int),0,n-1),weights=N[:,3],minlength=n); k=np.array([1,1,1.])/3; y=np.convolve(np.sqrt(x),k,"same"); y=y-y.mean(); L=np.diff(p["weekAt"])/pu; L=int(round(np.median(L[L>0]))) if (L>0).any() else 0
    if L<4 or L>=n//2: return np.nan
    r=[(y[:-l]*y[l:]).sum()/(y**2).sum()*n/(n-l) for l in (L-1,L,L+1) if l>0]; return max(r)
def rest(p):
    "the longest silence of each week, how much of the week it is"
    t=np.sort(np.array(p["notes"])[:,0]); a=np.array(p["weekAt"]+[p["length"]-1]); r=[]
    for u,v in zip(a,a[1:]):
        if v-u<.3: continue
        q=np.r_[u,t[(t>=u)&(t<v)],v]; r.append(np.diff(q).max())
    return np.median(r) if r else 0
G={"works on weekdays":["samtools","online-boutique","nvda","prometheus"],"mostly weekdays":["bedtools","brain-simulator","libuv","dbatools","tsqlt"],"weekends":["bugnet","json-net","ripgrep","utplsql"],"every day alike":["commons-lang","grape","requests","t3code"]}
R=defaultdict(dict); P=defaultdict(dict)
for f in glob.glob("out/weeks/*.json"):
    m=re.match(r"out/weeks/(.+)\+(\d+)-([\d.]+?)(?:-shuffled(\d))?\.json$",f); n,i,c,s=m[1],int(m[2]),m[3],m[4]; p=json.load(open(f)); 
    if len(p["notes"])<20: continue
    R[c][n,i,s]=again(p); P[c][n,i,s]=rest(p)
print("seven-day return of the sound, real | days shuffled; how often the real one is the stronger; median longest rest of a week")
for g,ns in G.items():
    for c in ("0","0.25","0.5","0.75","1"):
        a=[R[c].get((n,i,None),np.nan) for n in ns for i in range(8)]; 
        if c=="0": print(f"{g:18s} as now {np.nanmedian(a):5.2f}        | longest rest {np.nanmedian([P[c].get((n,i,None),np.nan) for n in ns for i in range(8)]):.2f} s"); continue
        w=[];b=[]
        for n in ns:
            for i in range(8):
                x=R[c].get((n,i,None))
                for s in "123":
                    y=R[c].get((n,i,s)); 
                    if x is not None and y is not None and x==x and y==y: w.append(x>y); b.append(y)
        print(f"{g:18s} {c:>5s}  {np.nanmedian(a):5.2f} | {np.median(b):5.2f}  {np.mean(w):4.0%}  | longest rest {np.nanmedian([P[c].get((n,i,None),np.nan) for n in ns for i in range(8)]):.2f} s")
# weekday project against weekend project from one stretch: by the return and by the rest
for c in ("0","0.25","0.5","0.75","1"):
    f=lambda ns:np.array([(R[c][n,i,None]) for n in ns for i in range(8) if (n,i,None) in R[c] and R[c][n,i,None]==R[c][n,i,None]]); a,b=f(G["works on weekdays"]),f(G["weekends"]); u=np.mean(a[:,None]>b[None])+.5*np.mean(a[:,None]==b[None]); print(f"c={c}: one stretch of ten weeks, weekday or weekend project, told rightly {max(u,1-u):.0%} (chance 50%)")
