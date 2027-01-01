"""Can the model that made a change be told from how the change sounds? Within our own history, within T3 Code's, and from one to the other; always beside how well two times of ONE model are told apart."""
import itertools,datetime as dt
from ask import *
L=os.path.dirname(os.path.abspath(__file__))
def day(s): return dt.datetime.fromisoformat(s+"T05:00+00:00").timestamp()
def label(path,own=False):
    """The name in the trailer; in our own history, where Copilot, Codex and Antigravity sign nothing, the narrative's table of who worked when."""
    sig={}
    for part in open(path,encoding="utf8",errors="replace").read().split("\x1e")[1:]:
        h=part.partition("\n")[0].split("\x1f")
        if len(h)>6: sig[(int(h[2]),h[6])]=(h[3]+" "+h[5]+" "+h[4]).lower()
    cs=changes(path); out=[]
    for c in cs:
        s=sig[(c["ct"],c["words"])]; t=c["ct"]; names={m for m,r in dict(Opus55="opus 5.5",Opus56="opus 5.6",Opus5="opus 5[^.]",Fable52="fable 5.2",Fable51="fable 5.1",Fable5="fable 5[^.]",Opus46="opus 4.6",Opus45="opus 4.5",Neon="gemini[ -]4",GPT="codex|gpt",Cursor="cursor",Copilot="copilot").items() if re.search(r,s)}
        m=names.pop() if len(names)==1 else None
        if own and not AGENT.search(s) and not c["bot"]:
            if t<day("2026-04-05"): m="Copilot25"
            elif day("2026-09-30")<t<day("2026-11-11"): m="GPT"
            elif day("2026-11-23")<t<day("2026-11-26") or day("2026-12-05")<t<day("2026-12-12"): m="Neon"
            elif day("2026-12-12")<t<day("2026-12-15"): m="GPT63"
        out.append(m)
    return cs,np.array(out,dtype=object)
def blocks(t,parts=5): d=t//86400; u=np.unique(d); return np.searchsorted(u,d)*parts//len(u)     # whole days, in the order of time
def pair(X,t,i,j):
    k=np.r_[i,j]; y=np.r_[np.zeros(len(i)),np.ones(len(j))].astype(int); p=np.r_[blocks(t[i]),blocks(t[j])]; Z=X[k]; s=np.zeros(len(k))
    for b in range(5): q=p==b; mu=Z[~q].mean(0); sd=Z[~q].std(0)+1e-6; s[q]=score(fit((Z[~q]-mu)/sd,y[~q]),(Z[q]-mu)/sd)
    return [auc(s,y),grouped(s,y,5),grouped(s,y,20)]
def name(X,t,m,who):
    """Which of all of them? The days that are asked of are never among those learnt from."""
    I=[np.where(m==w)[0] for w in who]; p=np.zeros(len(m),int)
    for i in I: p[i]=blocks(t[i])
    k=np.concatenate(I); S=np.zeros((len(m),len(who)))
    for b in range(5):
        tr=k[p[k]!=b]; q=k[p[k]==b]; mu=X[tr].mean(0); sd=X[tr].std(0)+1e-6
        for c,w in enumerate(who): S[q,c]=score(fit((X[tr]-mu)/sd,(m[tr]==w).astype(int)),(X[q]-mu)/sd)
    for g in (1,5,20):
        C=np.zeros((len(who),len(who)))
        for c,i in enumerate(I):
            n=len(i)//g; v=S[i[:n*g]].reshape(n,g,-1).mean(1); np.add.at(C[c],v.argmax(1),1)
        C/=C.sum(1,keepdims=True); print(f"  {g:2} in a row: right {np.diag(C).mean():.0%} (by chance {1/len(who):.0%})  "+"  ".join(f"{w} {C[c,c]:.0%}"+(f" (taken for {who[int(np.argmax(np.where(np.arange(len(who))==c,-1,C[c])))]})" if C[c,c]<.5 else "") for c,w in enumerate(who)))
fmt=lambda r:"/".join(f"{v:.2f}"[1:] if v<1 else "1.0" if v==v else "-" for v in r)
if __name__=="__main__":
    H={}
    for n,f,own in (("Ours","OWN.log",True),("T3 Code","t3code.log",False),("datasette","out/datasette.log",False)):
        cs,m=label(L+"/"+f,own); X=features(cs,None); t=np.array([c["ct"] for c in cs]); H[n]=(X,t,m)
        who=[w for w in sorted({x for x in m if x},key=lambda w:np.median(t[m==w])) if (m==w).sum()>=80]; print("\n"+n,", ".join(f"{w} {(m==w).sum()} ({dt.date.fromtimestamp(t[m==w].min())} to {dt.date.fromtimestamp(t[m==w].max())})" for w in who)); name(X,t,m,who)
        print("  two of them, one change/5/20 in a row (* in the same weeks):")
        for a,b in itertools.combinations(who,2):
            i,j=np.where(m==a)[0],np.where(m==b)[0]; lo,hi=max(t[i].min(),t[j].min()),min(t[i].max(),t[j].max()); i2,j2=(x[(t[x]>=lo)&(t[x]<=hi)] for x in (i,j)); s=" * "+str((len(i2),len(j2)))+" "+fmt(pair(X,t,i2,j2)) if min(len(i2),len(j2))>=80 else ""; print(f"    {a:9} {b:9} {fmt(pair(X,t,i,j))}{s}")
        print("  CONTROL one model, its earlier half against its later:  "+"   ".join(f"{w} {fmt(pair(X,t,*np.array_split(np.where(m==w)[0],2)))}" for w in who if (m==w).sum()>=160))
    print("\nlearnt in one project, asked in another: each as it differs from its own project's middle"); 
    for a,b in (("Opus55","Fable52"),("Opus55","Fable51"),("Opus55","Opus56"),("Fable52","Opus56"),("Opus55","Neon"),("Fable52","Neon"),("Opus55","GPT"),("Fable51","Fable52")):
        for p,q in itertools.permutations(H,2):
            A,B=H[p],H[q]; c=[j for j in range(15) if NAMES[j] not in ("lines a file","even loudness","only added")] if "datasette" in (p,q) else list(range(15))
            g=[]
            for X,t,m in (A,B): k=(m==a)|(m==b); g.append(((X[k][:,c]-X[k][:,c].mean(0))/(X[k][:,c].std(0)+1e-6),(m[k]==b).astype(int)))
            if min(g[0][1].sum(),(1-g[0][1]).sum(),g[1][1].sum(),(1-g[1][1]).sum())<80: continue
            s=score(fit(*g[0]),g[1][0]); y=g[1][1]; print(f"  {a} or {b}: learnt at {p}, asked at {q}: {fmt([auc(s,y),grouped(s,y,5),grouped(s,y,20)])}")
