"""Is there a week to be heard? Weekdays, hours and the seven-day period of each history, in UTC and in the author's own zone."""
import subprocess,json,re,numpy as np,datetime as dt
from carries import names
W="/workspaces/Live-Documentation/live-documentation-examples/work/"; rng=np.random.default_rng(2); out={}
def period(day,P=7):
    "how strongly the counts of days come again after P days, against the same counts with their days shuffled within four weeks"
    lo=day.min(); x=np.bincount(day-lo).astype(float); x=np.minimum(x,np.quantile(x[x>0],.95)); x=np.sqrt(x)
    k=len(x)//28*28; 
    if k<112: return np.nan,np.nan
    y=x[:k].reshape(-1,28); y=y-y.mean(1,keepdims=True); r=lambda z:(z[:,:-P]*z[:,P:]).sum()/(z**2).sum()*28/(28-P); s=[r(np.stack([rng.permutation(q) for q in y])) for _ in range(60)]; return r(y),(r(y)-np.mean(s))/np.std(s)
print("project           changes | Mon..Sun own zone, %                | weekend own / UTC | busiest eight hours own / UTC | evening and night (19-7) own | seven-day period r, sds over chance | zones | December")
for n in names:
    L=[l.split() for l in subprocess.run(["git","-C",W+n,"log","--no-merges","--format=%at %aI"],capture_output=True,text=True).stdout.splitlines()]; at=np.array([int(a) for a,_ in L]); off=np.array([(lambda m:0 if not m else (1 if m[1]=="+" else -1)*(int(m[2])*60+int(m[3])))(re.search(r"([+-])(\d\d):(\d\d)$",b)) for _,b in L]); ok=at>8e8; at=at[ok];off=off[ok]; loc=at+off*60
    f=lambda t:(t//86400).astype(int); wd=lambda t:(f(t)+3)%7; h=lambda t:(t%86400//3600).astype(int); b=lambda t:max(np.roll(np.bincount(h(t),minlength=24),-i)[:8].sum() for i in range(24))/len(t)
    c=np.bincount(wd(loc),minlength=7)/len(at); we=c[5:].sum(); u=(wd(at)>=5).mean(); ho=h(loc); ni=np.mean((ho>=19)|(ho<7)); r,z=period(f(loc)); mon=np.array([dt.datetime.fromtimestamp(t,dt.timezone.utc).month for t in at]); de=np.mean(mon==12)*12
    out[n]=dict(weekend=we,utc=u,r=r,z=z,night=ni,zones=len(set(off)),week=list(c)); print(f"{n:16s} {len(at):7d} | {np.round(c*100).astype(int)} | {we:.0%} / {u:.0%} | {b(loc):.0%} / {b(at):.0%} | {ni:.0%} | {r:.2f}, {z:.0f} | {len(set(off))} | {de:.2f}")
json.dump(out,open("out/weeks.json","w"))
