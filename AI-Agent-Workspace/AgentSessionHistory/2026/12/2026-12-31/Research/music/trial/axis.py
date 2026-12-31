import json,numpy as np
A=json.load(open("out/axis.json"))
def look(o):
    t=np.array(o["told"]); a,c=t[:,0],np.maximum.accumulate(t[:,1])/864e5; d=np.linspace(c[0],c[-1],101); h=np.interp(d,c,a); s=np.diff(h)/np.diff(d); lin=(h-h[0])/(h[-1]-h[0]); off=np.abs(lin-np.linspace(0,1,101)).max(); usual=(a[-1]-a[0])/(c[-1]-c[0]); return s.max()/usual,s.min()/usual,np.quantile(s,.9)/np.quantile(s,.1),off,(a[-1]-a[0])/((c[-1]-c[0])/7)
print("a hundredth of the calendar at a time: most seconds and fewest, against the mean; tenth from the top to tenth from the bottom; how far the marker is off an even course; seconds to a week")
R=[]
for n,o in A.items():
    r={k:look(v) for k,v in o.items()}; R.append(r["180"][:4] if n!="our-own" else r["180"][:4]); print(f"{n:16s}"+" | ".join(f"{k:9s} {x[0]:5.1f}x {x[1]:4.2f}x, {x[2]:5.1f}, off {x[3]:.0%}, {x[4]:.2f} s/week" for k,x in r.items()))
R=np.array(R)[1:]; print("middle of seventeen, 3 min",np.round(np.median(R,0),2),"worst off",R[:,3].max())
