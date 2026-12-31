"""Where a key change would fall, by several rules, against the turning points that people had picked by hand for the boards."""
import json,re,sys,datetime as dt,numpy as np
from carries import names,houses
MON="January February March April May June July August September October November December".split()
def picked(n,ats):
    t=open(f"/workspaces/Live-Documentation/live-documentation-examples/{n}/board.md").read(); out=[]
    for m,d,y in re.findall(r"^#### ([A-Z][a-z]+) (?:(\d+), )?(\d{4})$",t,re.M):
        if m not in MON: continue
        i=MON.index(m)+1; y=int(y); end=dt.datetime(y,i,int(d),tzinfo=dt.timezone.utc)+dt.timedelta(days=1) if d else dt.datetime(y+(i==12),i%12+1,1,tzinfo=dt.timezone.utc); s=np.searchsorted(ats,end.timestamp()*1000-1,"right")-1; out.append(max(0,s))
    return sorted(set(out))
def series(n):
    d=json.load(open(f"data/{n}.json")); H,kind,used,nb=houses(d); there=0; st=[]; came=[]; left=[]; moved=[]
    for x in d["days"]:
        there+=len(x["came"])-len(x["left"]); s=x.get("stirs",[]); st.append(sum(s[1::2])/10/np.sqrt(20+there)); c=dict(zip(s[0::2],s[1::2])); came.append(sum(c.get(f,0) for f in x["came"])/10); left.append(sum(c.get(f,0) for f in x["left"])/10); moved.append(x.get("moved",0))
    return d,H,np.array(st),np.array(came),np.array(left),np.array(moved),np.array([x["at"] for x in d["days"]])
def outliers(st,c=1.5):
    "steps that stand out from the project's own usual, by the logarithm: above the third quarter by one and a half of the middle half (Tukey)"
    l=np.log(st[1:][st[1:]>0]); q1,q3=np.quantile(l,[.25,.75]); return q3+c*(q3-q1)
def apart(order,gap):
    t=[]
    for s in order:
        if all(abs(s-o)>gap for o in t): t.append(s)
    return sorted(t)
def shift(d,H,days,w):
    "how differently the work lies over the buildings in the w steps before and after a step"
    nh=len(d["systems"]); A=np.zeros((len(days),nh))
    for i,x in enumerate(d["days"]):
        for f in x["came"]+x["changed"]+x["left"]:
            if H[f]>=0: A[i,H[f]]+=1
    A=A/np.maximum(1,A.sum(1,keepdims=True)); r=np.zeros(len(days)); ent=lambda p:-(p[p>0]*np.log2(p[p>0])).sum()
    for i in range(3,len(days)-2):
        a=A[max(0,i-w):i].sum(0); b=A[i:i+w].sum(0)
        if a.sum()<1 or b.sum()<1: continue
        a/=a.sum(); b/=b.sum(); r[i]=ent((a+b)/2)-(ent(a)+ent(b))/2
    return r
if __name__=="__main__":
    tot={}
    print("project           steps picked | rule: changes of key, of them at or beside a picked one; picked ones found")
    for n in names:
        d,H,st,came,left,moved,ats=series(n); P=picked(n,ats); P=[p for p in P if p>0]; N=len(st); gap=max(1,round(N/200)); line=[]
        def judge(name,T):
            hit=sum(any(abs(t-p)<=1 for p in P) for t in T); found=sum(any(abs(t-p)<=1 for t in T) for p in P); exp=len(set(q for p in P for q in (p-1,p,p+1) if 0<q<N))/(N-1); a=tot.setdefault(name,[0,0,0,0,0.0]); a[0]+=len(T); a[1]+=hit; a[2]+=found; a[3]+=len(P); a[4]+=exp*len(T); line.append(f"{name} {len(T)}, {hit}, {found}")
        o=np.argsort(-st[1:])+1
        judge("largest 5",apart(o,gap)[:0] or apart(o[:40],gap) and sorted(apart_first(o,gap,5)) if False else sorted(__import__("functools").reduce(lambda t,s:t+[s] if len(t)<5 and all(abs(s-x)>gap for x in t) else t,o,[])))
        for c in (1.0,1.5): th=outliers(st,c); judge(f"stands out {c}",apart([s for s in o if np.log(st[s] or 1e-9)>th],gap))
        w=max(4,N//16); r=shift(d,H,ats,w); oo=np.argsort(-r); judge("work moves 5",sorted(__import__("functools").reduce(lambda t,s:t+[s] if len(t)<5 and all(abs(s-x)>w for x in t) else t,oo,[])))
        z=st*(0.1+r); oo=np.argsort(-z[1:])+1; judge("both 5",sorted(__import__("functools").reduce(lambda t,s:t+[s] if len(t)<5 and all(abs(s-x)>gap for x in t) else t,oo,[])))
        print(f"{n:16s} {N:4d} {len(P):3d}   | "+" | ".join(line))
    for k,a in tot.items(): print(f"{k:16s} key changes {a[0]}, at or beside a picked turning point {a[1]} = {a[1]/a[0]:.0%} (by chance {a[4]/a[0]:.0%}); picked ones found {a[2]} of {a[3]}")
