"""Chooses the stretches: of each maker so many runs of its own changes, one after another in time, spread evenly over its days; and writes what each change did, for clips.mts."""
import sys,json; sys.path.insert(0,"/tmp/claude-1000/s/791865081162/scratchpad/ai"); from which import *
L="/tmp/claude-1000/s/791865081162/scratchpad/ai/"; RUN=10
def write(n,log,who,most):
    cs,m=label(L+log,n=="own"); t=np.array([c["ct"] for c in cs]); m=who(cs,m,t); place={}; size={}; top={}; files=[]; changes=[]
    for c in cs:
        came,changed,left,lc,lh,ll=[],[],[],[],[],[]
        for p,a,d,s in c["files"]:
            a,d=max(a,0),max(d,0)
            if p not in place: place[p]=len(files); files.append([p,kind(p)]); size[p]=0; new=True
            else: new=size[p]<=0
            size[p]=size[p]+a-d; top[p]=max(top.get(p,0),size[p]); i=place[p]
            if new: came.append(i); lc.append(a+d)
            elif size[p]<=0 and d: left.append(i); ll.append(a+d)
            else: changed.append(i); lh.append(a+d)
        changes.append([c["ct"]*1000,came,changed,left,lc+lh+ll])
    clips=[]
    for w in sorted({x for x in m if x}):
        i=np.where(m==w)[0]; runs=[i[k:k+RUN] for k in range(0,len(i)-RUN+1,RUN)]
        for k in (np.linspace(0,len(runs)-1,min(most,len(runs))).round().astype(int) if runs else []): clips.append([w,[int(x) for x in runs[k]]])
    json.dump(dict(files=[[p,k,top[p]] for p,k in files],changes=changes,clips=clips),open(f"ask-{n}.json","w")); print(n,len(files),len(changes),{w:sum(c[0]==w for c in clips) for w in sorted({c[0] for c in clips})})
def grape(cs,m,t):
    a=np.array([c["agent"] for c in cs]); b=np.array([c["bot"] for c in cs]); ms=set((t[a]//M).tolist()); return np.array([None if b[i] else "agent" if a[i] else "person, before 2021" if t[i]<T2021 else "person, same months" if int(t[i]//M) in ms else None for i in range(len(cs))],dtype=object)
write("own","OWN.log",lambda cs,m,t:m,36); write("t3code","t3code.log",lambda cs,m,t:m,30); write("grape","grape.log",grape,44)
