import sys,time,json,numpy as np; from exact import *
name=sys.argv[1]; h=load(name); rng=np.random.default_rng(1); print(f"{name}: {h['all']} changes, {len(h['t'])} of at most {LARGE} files, {h['N']} files that came {h['least']} times or more",flush=True); out={}
for band in ["same",*BANDS]:
    t=time.time(); r=test(h,band); x,hi=(np.arange(len(h['t'])),1) if band=="same" else (lambda c:(c[0],c[2]))(clock(h,band)); win=windows(x,hi,2*R if band=="same" else R)
    per=int(np.median(np.bincount(win)[np.bincount(win)>0])); d=test(h,band,**deal(h,win,rng)) if band!="same" else dict(found=-1); far=max(2,per//2); s=test(h,band,**slide(h,far,rng))
    print(f"  {band:7} questions {r['m']:10,} found {r['found']:8,} (least {r['T'].min() if r['found'] else 0}x, line {r['line']:.1e})  in dealt {d['found']:5} in slid by {far:5} {s['found']:6}  {time.time()-t:.0f}s",flush=True)
    out[band]={k:r[k] for k in ("a","b","T","L","p")}
np.savez_compressed(f"out/pairs-{name}.npz",**{f"{b}|{k}":v for b,o in out.items() for k,v in o.items()})
