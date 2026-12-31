"""The octaves of time in a history: how uneven the work is from one day to the next, from two days to the next two, and so on, against the same days shuffled. And what stands before and after the great changes."""
import json,numpy as np
from carries import names
from eras import series
rng=np.random.default_rng(4); O=[1,2,4,8,16,32,64,128,256,512]
def daily(n):
    d=json.load(open(f"data/{n}.json")); a=np.array([m["at"] for m in d["moments"]])/864e5; k=np.floor(a).astype(int); return np.sqrt(np.bincount(k-k.min()).astype(float)),k.min(),d
def haar(x,s):
    m=len(x)//(2*s); 
    if m<4: return np.nan
    y=x[:m*2*s].reshape(m,2,s).sum(2); return ((y[:,0]-y[:,1])**2).mean()/(2*s)
if __name__=="__main__":
    T=[]
    print("unevenness by octave against days shuffled (1 = no more than chance)"); print(f"{'':16s}",*[f"{o:>5d}" for o in O],"days")
    for n in names:
        x,_,_=daily(n); r=[]
        for o in O: b=np.mean([haar(rng.permutation(x),o) for _ in range(12)]); r.append(haar(x,o)/b)
        T.append(r); print(f"{n:16s}",*[f"{v:5.1f}" for v in r])
    print("middle          ",*[f"{v:5.1f}" for v in np.nanmedian(np.array(T),0)])
    # around the largest steps: changes a day in the weeks before and after, against the project's usual around random days
    B=[];kinds=[]
    for n in names:
        x,lo,d=daily(n); _,_,st,_,_,_,ats=series(n); N=len(st); o=[]
        for s in np.argsort(-st[1:])+1:
            if all(abs(s-q)>max(1,N//50) for q in o): o.append(s)
            if len(o)==5: break
        m=d["moments"]; at=np.array([q["at"] for q in m]); size=np.array([len(q["came"])+len(q["changed"])+len(q["left"]) for q in m]); c=x**2
        def prof(day):
            w=[(-56,-28),(-28,-14),(-14,-7),(-7,0),(0,1),(1,8),(8,15),(15,29),(29,57)]; return [c[max(0,day+a):max(0,min(len(c),day+b))].mean() if min(len(c),day+b)>max(0,day+a) else np.nan for a,b in w]
        base=[prof(int(q)) for q in rng.integers(60,max(61,len(c)-60),300)]; u=np.nanmean([b[0] for b in base])
        for s in o:
            i=np.where((at>ats[s-1])&(at<=ats[s]))[0]
            if not len(i): continue
            top=i[size[i].argmax()]; day=int(at[top]//864e5)-lo; p=np.array(prof(day))
            if day<60 or day>len(c)-60: continue
            near=np.nanmean(c[max(0,day-364):day+364])+1e-9; B.append(p/near); r=c[day-14:day].mean()/(c[day-84:day-14].mean()+.02); a=c[day+1:day+15].mean()/(c[day-14:day].mean()+.02); kinds.append((n,r,a))
    B=np.array(B); print("around",len(B),"great changes, changes a day against the year around it: 8-4 weeks before, 4-2, 2-1, last week, the day, week after, 2nd, 3-4, 5-8 weeks after"); print("  middle",np.round(np.nanmedian(B,0),2)," quarter",np.round(np.nanquantile(B,.25,axis=0),2)," three quarters",np.round(np.nanquantile(B,.75,axis=0),2))
    r=np.array([k[1] for k in kinds]); a=np.array([k[2] for k in kinds]); print(f"built up (last two weeks at least half as much again as the ten before): {np.mean(r>=1.5):.0%}; out of a quieter time (two thirds or less): {np.mean(r<=.67):.0%}; neither {np.mean((r>.67)&(r<1.5)):.0%}. After it quieter (two thirds or less): {np.mean(a<=.67):.0%}, busier {np.mean(a>=1.5):.0%}")
    # what random days show by the same test
    rr=[]
    for n in names:
        x,_,_=daily(n); c=x**2
        for q in rng.integers(90,max(91,len(c)-90),60): 
            if c[q]>0: rr.append(c[q-14:q].mean()/(c[q-84:q-14].mean()+.02))
    rr=np.array(rr); print(f"by the same test on any day with work: built up {np.mean(rr>=1.5):.0%}, quieter {np.mean(rr<=.67):.0%}")
