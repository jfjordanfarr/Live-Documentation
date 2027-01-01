"""The same question at the speeds of the calendar: is a week in which agents sign most of the work told from a week of the same project in which they sign none? And is a year of people told from the year before it?"""
from ask import *
import datetime as dt
DAY=86400; W=["changes","files touched","days of rest","at the weekend","hours of day","notes at once","share of tests","share of docs","kinds together","loudness"]
def weeks(cs):
    out={}
    for c in cs: out.setdefault((c["ct"]-4*DAY)//(7*DAY),[]).append(c)   # Monday to Sunday
    K=sorted(out); X=[];A=[];T=[]
    for k in K:
        v=out[k]; n=len(v)
        if n<3: continue
        days={c["ct"]//DAY for c in v}; d=[dt.datetime.fromtimestamp(c["ct"],dt.timezone.utc) for c in v]; fs=[f for c in v for f in c["files"]]; ks=[kind(f[0]) for f in fs]; big=[f[1]+f[2] for f in fs if f[1]>=0]
        X.append([math.log2(1+n),math.log2(1+len(fs)),7-len(days),sum(x.weekday()>4 for x in d)/n,len({x.hour for x in d}),np.mean([math.log2(1+len(c["files"])) for c in v]),ks.count(1)/len(ks),ks.count(2)/len(ks),np.mean([len({kind(f[0]) for f in c["files"]}) for c in v]),np.mean([math.log2(1+b) for b in big]) if big else 3])
        A.append(sum(c["agent"] for c in v)/n); T.append(k*7*DAY+4*DAY)
    return np.array(X),np.array(A),np.array(T)
if __name__=="__main__":
    R={}
    for n,(cs,*_) in D.items():
        X,A,T=weeks(cs)
        if len(X)<60: continue
        hi=A>=.5; lo=(A<=.1); near=lo&(T>T[hi].min()-365*DAY)&(T<T[hi].max()+1) if hi.sum()>=8 else np.zeros(len(X),bool)
        line=f"{n:16}"
        if hi.sum()>=8 and near.sum()>=8:
            k=hi|near; s=crossed(X[k],hi[k].astype(int),4); line+=f" weeks mostly signed {hi.sum():3} against unsigned of the year before {near.sum():3}: {auc(s,hi[k].astype(int)):.2f}"; R[n]=[auc(X[k][:,j],hi[k].astype(int)) for j in range(len(W))]
        old=np.where((T<T2021)&(A==0))[0]; c=[]
        for a in range(0,len(old)-103,52): i=old[a:a+104]; y=np.r_[np.zeros(52),np.ones(52)].astype(int); c.append(auc(crossed(X[i],y,4),y))
        if c: line+=f"   CONTROL one year of people against the next: middle {np.median(c):.2f}, from {min(c):.2f} to {max(c):.2f} ({len(c)})"
        print(line)
    print("more of it in an agents' week (0.5 is no difference)"); print(" "*18+"  ".join(k[:9].rjust(9) for k in R))
    for j,f in enumerate(W): print(f.ljust(18)+"  ".join(f"{R[k][j]:.2f}".rjust(9) for k in R))
