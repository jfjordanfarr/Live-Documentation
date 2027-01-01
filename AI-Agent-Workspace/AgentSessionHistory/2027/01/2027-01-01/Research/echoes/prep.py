"""Reads every history once, follows renames as git tells them, and keeps it as numbers: which files each change touched, in the order in which it was made."""
import re,sys,os,glob,json,numpy as np
from concurrent.futures import ProcessPoolExecutor
A="/tmp/claude-1000/s/791865081162/scratchpad/ai/"; O="/tmp/claude-1000/s/791865081162/scratchpad/echo/data/"; os.makedirs(O,exist_ok=True)
BOT=re.compile(r"dependabot|renovate|\[bot\]|github-actions|weblate|pre-commit|greenkeeper|snyk|mergify|release-bot|buildbot",re.I)
def both(p):
    if " => " not in p: return None,p
    m=re.search(r"\{([^{}]*) => ([^{}]*)\}",p)
    if m: return tuple((p[:m.start()]+m.group(i)+p[m.end():]).replace("//","/") for i in (1,2))
    a,b=p.split(" => "); return a,b
def one(path):
    name=os.path.basename(path)[:-4]; raw=[]
    for part in open(path,encoding="utf8",errors="replace").read().split("\x1e")[1:]:
        head,_,body=part.partition("\n"); f=head.split("\x1f")
        if len(f)<7: continue
        files=[]
        for line in body.splitlines():
            c=line.split("\t")
            if len(c)<2: continue
            if len(c)==3 and (c[0].isdigit() or c[0]=="-"): files.append((*both(c[2]),sum(0 if x=="-" else int(x) for x in c[:2])))
            else: files.append((None,c[-1],-1))
        if files: raw.append((int(f[2]),int(f[1]),f[3].lower(),bool(BOT.search(f[3]+" "+f[5])),files,f[6]))
    if not raw: return name,0
    raw.reverse(); raw.sort(key=lambda c:c[0])            # git tells the newest first: turned round before the stable sort, so that changes of one second stay in the order in which they were made
    at={}; names=[]; who={}; ptr=[0]; ids=[]; lines=[]
    for ct,_,w,_,files,_ in raw:
        own={}
        for old,new,n in files:
            i=at.pop(old,None) if old is not None else None
            if i is None: i=at.get(new)
            if i is None: i=len(names); names.append(new)
            at[new]=i; names[i]=new; own[i]=max(own.get(i,0),n); who.setdefault(w,len(who))
        ids+=own.keys(); lines+=own.values(); ptr.append(len(ids))
    np.savez_compressed(O+name+".npz",t=np.array([c[0] for c in raw]),at=np.array([c[1] for c in raw]),who=np.array([who[c[2]] for c in raw]),bot=np.array([c[3] for c in raw]),ptr=np.array(ptr),ids=np.array(ids,np.int32),lines=np.array(lines))
    json.dump(dict(names=names,words=[c[5] for c in raw]),open(O+name+".json","w")); return name,len(raw),len(names),len(ids),len(who)
if __name__=="__main__":
    with ProcessPoolExecutor(6) as p: [print(*r) for r in p.map(one,sorted(glob.glob(A+"*.log")+glob.glob(A+"out/*.log")))]
