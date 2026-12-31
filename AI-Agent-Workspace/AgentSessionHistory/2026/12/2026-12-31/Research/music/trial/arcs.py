"""Does the swell of a phrase tell the truth? Loudness and notes before the largest change of a phrase, against the work that was really done before it."""
import json,numpy as np
from carries import names
from ear import of
ok=[];flat=[]; L=[];W_=[]
for n in names:
    p=json.load(open(f"out/v180/now/{n}.json")); d=json.load(open(f"data/{n}.json")); N=np.array(p["notes"]); S=p["slices"]; days=np.array([x["at"] for x in d["days"]])/864e5; at=np.array([m["at"] for m in d["moments"]])/864e5; size=np.array([len(m["came"])+len(m["changed"])+len(m["left"]) for m in d["moments"]])
    for s,e in zip(p["starts"],p["ends"]):
        m=(N[:,0]>=s)&(N[:,0]<=e+.1); x=N[m]
        if len(x)<20: continue
        b=np.arange(s,e,.5); l=np.array([x[(x[:,0]>=q)&(x[:,0]<q+.5),3].sum() for q in b]); top=l.argmax()
        if top<4: continue
        half=top//2; rise=np.log2((l[half:top].mean()+.05)/(l[:half].mean()+.05))
        # the calendar of that rise
        f=lambda t:np.interp(t,S,days[:len(S)] if len(S)<=len(days) else np.r_[days,days[-1]]); a0,a1,a2=f(s),f(b[half]),f(b[top]); r=lambda u,v:((at>=u)&(at<v)).sum()/max(1,v-u); w=np.log2((r(a1,a2)+.02)/(r(a0,a1)+.02)); L.append(rise); W_.append(w)
L=np.array(L);W_=np.array(W_); print(len(L),"phrases with a way to their top; it gets louder on the way in",f"{np.mean(L>.3):.0%}","; the work itself grew denser in",f"{np.mean(W_>.3):.0%}","; of those that get louder, the work grew in",f"{np.mean(W_[L>.3]>.3):.0%}","; r =",round(float(np.corrcoef(L,W_)[0,1]),2))
