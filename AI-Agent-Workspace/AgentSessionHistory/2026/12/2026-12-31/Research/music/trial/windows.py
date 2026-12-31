"""Stretches of ten weeks with work in every week: eight for each of the seventeen."""
import json,numpy as np
from carries import names
Z=json.load(open("out/zones.json")); J=[]
for n in names:
    d=json.load(open(f"data/{n}.json")); t=np.array([m["at"]+Z[n].get(str(round(m["at"]/1000)),0)*60000-4*36e5 for m in d["moments"]]); day=np.floor(t/864e5).astype(int); mon=day-(day+3)%7; lo,hi=mon.min(),mon.max(); c=[]
    for a in range(lo,hi-70,7):
        x=[np.sum((day>=a+7*w)&(day<a+7*w+7)) for w in range(10)]
        if min(x)>=2: c.append((a,sum(x)))
    if len(c)<4: continue
    pick=[]; 
    for i in np.linspace(0,len(c)-1,8).astype(int):
        if all(abs(c[i][0]-p)>=70 for p in pick): pick.append(c[i][0])
    J+=[f"{n},{a},10,{n}+{i}" for i,a in enumerate(pick)]
print(" ".join(J))
