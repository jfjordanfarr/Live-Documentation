"""Writes the measured overtones down as the small tables the product carries: whole decibels, for a note struck or blown softly and hard."""
import json,glob,numpy as np
held=[o for f in glob.glob("held-*.json") for o in json.load(open(f))]; canon=json.load(open("canon.json"))
def near(rows,at,width):
    w=np.array([np.exp(-.5*((np.log2(r["hertz"]/at))/width)**2) for r in rows]); return w/w.sum()
def blown(name,soft,loud,ats,many):
    out=[]
    for at in ats:
        cols=[]
        for tag in (soft,loud):
            rows=[o for o in held if o["name"]==name and any(t in o["file"] for t in tag)]; w=near(rows,at,.16); L=min(many,int(9500//at)); m=np.array([[max(-52,v) for v in (o["lev"]+[-52]*40)[:L]] for o in rows]); have=np.array([[1 if i<len(o["lev"]) else 0 for i in range(L)] for o in rows]); d=(m*w[:,None]*have).sum(0)/np.maximum(1e-9,(w[:,None]*have).sum(0)); d-=d.max(); cols.append([int(round(v)) for v in d])
        out.append([round(at)]+cols)
    return out
T={"trombone":blown("trombone",["_v1_"],["_v3_"],[58,73,87,116,147,175,262,330],26),"horn":blown("horn",["_v1_"],["_v3_"],[78,98,116,147,175,220,262,392,622],24),"cello":blown("cello",["_v1_"],["_v3_"],[65,82,98,123,147,196,262,330,440,622],32),"violins":blown("violins",["_v1"],["_v2"],[196,262,330,440,587,784,1100],26),"flute":blown("flute",["_v1_"],["_v3_","_v2_"],[262,349,440,587,880,1320,2093],14)}
def plucked(at,many=16):
    cols=[];
    for tags in ((("cellopizz","v1"),("violinpizz","p")),(("cellopizz","v2"),("violinpizz","f"))):
        rows=[o for o in canon if (o["name"],o["dyn"]) in tags and (o["name"]=="cellopizz" or o["hertz"]>240) and (o["name"]=="violinpizz" or o["hertz"]<420)]; w=near(rows,at,.22); acc=[]
        for i in range(many):
            v=[(x,o["modes"][i][1],o["modes"][i][2]) for x,o in zip(w,rows) if i<len(o["modes"])]; s=sum(x for x,_,_ in v)
            if s<.05: break
            acc.append((sum(x*max(-50,a) for x,a,_ in v)/s,np.exp(sum(x*np.log(max(.04,d)) for x,_,d in v)/s)))
        cols.append(acc)
    n=min(map(len,cols)); s=[c[0] for c in cols[0][:n]]; l=[c[0] for c in cols[1][:n]]; ds=np.array([np.sqrt(cols[0][i][1]*cols[1][i][1]) for i in range(n)]); fitted=np.polyfit(np.arange(n),np.log(ds),1); d=np.exp(.5*np.log(ds)+.5*np.polyval(fitted,np.arange(n)))
    return [round(at)]+[[i+1,int(round(s[i]-max(s))),int(round(l[i]-max(l))),round(float(d[i]),2)] for i in range(n)]
T["plucked"]=[plucked(a) for a in (65,98,147,220,330,494,740,1175,1760)]
json.dump(T,open("table.json","w"))
for k,v in T.items():
    print(k)
    for r in v: print("  ",json.dumps(r,separators=(",",":")))
