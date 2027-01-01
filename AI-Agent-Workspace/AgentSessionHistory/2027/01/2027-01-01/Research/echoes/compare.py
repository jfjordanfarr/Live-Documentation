"""The cheap way against the overkill, pair by pair: what share of what the overkill found it finds, and what share of what it finds the overkill does not; the same for the figures of today."""
import json,glob,numpy as np,sys
rows=[]
for p in sorted(glob.glob("cheap/got-*.json")):
    n=p.split("got-")[1][:-5]; g=json.load(open(p)); z=np.load(f"out/found-{n}.npz"); two=lambda b:set(zip(z[f"{b}|a"].tolist(),z[f"{b}|b"].tolist()))
    asked=set(np.concatenate([z[f"same|{k}"] for k in "ab"]).tolist()); S={(a,b) for a,b in two("same") if a<b}; F=set().union(*[two(b) for b in ("next","2-3","4-8","10 min","2 h")]); s={(min(a,b),max(a,b)) for a,b,_ in g["same"]}; f={(a,b) for a,b,_ in g["after"]}; t={(min(a,b),max(a,b)) for l in g["figures"] for i,a in enumerate(l) for b in l[i+1:]}
    r=dict(n=n,S=len(S),s=len(s),sS=len(s&S),F=len(F),f=len(f),fF=len(f&F),t=len(t),tS=len(t&S)); rows.append(r)
q=lambda a,b:f"{a/b:4.0%}" if b else "   -"
print("history          share a change: overkill  cheap  found  only cheap | today's figures: pairs  found  not in overkill | follow: overkill  cheap  found  only cheap")
for r in rows: print(f"{r['n']:16} {r['S']:22} {r['s']:6}  {q(r['sS'],r['S'])}  {q(r['s']-r['sS'],r['s'])} {r['t']:31}  {q(r['tS'],r['S'])}  {q(r['t']-r['tS'],r['t'])} {r['F']:25} {r['f']:6}  {q(r['fF'],r['F'])}  {q(r['f']-r['fF'],r['f'])}")
T={k:sum(r[k] for r in rows) for k in rows[0] if k!="n"}; print("all: same found",q(T['sS'],T['S']),"only cheap",q(T['s']-T['sS'],T['s']),"| today found",q(T['tS'],T['S']),"not in overkill",q(T['t']-T['tS'],T['t']),"| follow found",q(T['fF'],T['F']),"only cheap",q(T['f']-T['fF'],T['f']))
