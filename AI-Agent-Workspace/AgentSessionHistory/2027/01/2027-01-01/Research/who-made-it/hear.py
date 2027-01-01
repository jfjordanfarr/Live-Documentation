"""Tells makers apart by the recordings alone: nothing here has seen a commit. Ten changes make a clip; what is learnt from a maker's other days is asked of this one."""
import json,glob,sys,numpy as np; from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0,"/tmp/claude-1000/s/791865081162/scratchpad/ai"); from ask import fit,score,auc
R=22050; W=np.hanning(1024); edges=np.geomspace(60,9000,27); f=np.fft.rfftfreq(1024,1/R); BANK=np.array([((f>=a)&(f<c))*np.minimum(np.maximum((f-a)/(b-a),0),np.maximum((c-f)/(c-b),0)) for a,b,c in zip(edges,edges[1:],edges[2:])]); BANK+=1e-9
def feats(p):
    x=np.fromfile(p,np.float32); x=x[:len(x)//512*512]; n=(len(x)-1024)//512
    if n<20: return None
    S=np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(x,1024)[::512]*W))**2; mel=np.log10(S@BANK.T+1e-7); e=mel.mean(1); flux=np.maximum(0,np.diff(mel,axis=0)).mean(1); on=(flux[1:-1]>flux[:-2])&(flux[1:-1]>=flux[2:])&(flux[1:-1]>flux.mean()+flux.std()); loud=10*np.log10(S.sum(1)+1e-7); P=S.sum(0); cen=(f*P).sum()/P.sum(); gaps=np.diff(np.where(on)[0])
    return np.r_[mel.mean(0),mel.std(0),on.sum()/(len(x)/R),flux.mean(),flux.std(),np.percentile(loud,[10,50,95]),np.log2(cen),(loud<np.percentile(loud,95)-25).mean(),gaps.mean() if len(gaps) else 0,gaps.std() if len(gaps) else 0,len(x)/R]
def one(n):
    idx=sorted(sum((json.load(open(g)) for g in glob.glob(f"pcm/{n}.*.json")),[])); return idx
if __name__=="__main__":
    for n in ("own","t3code","grape"):
        idx=one(n)
        with ProcessPoolExecutor(8) as ex: F=list(ex.map(feats,[f"pcm/{n}-{i[0]}.f32" for i in idx]))
        k=[i for i,x in enumerate(F) if x is not None]; X=np.array([F[i] for i in k]); w=np.array([idx[i][1] for i in k]); when=np.array([idx[i][2] for i in k]); long=X[:,-1]; X=X[:,:-1]; np.savez(f"heard-{n}.npz",X=X,w=w,when=when,long=long)
        who=[a for a in dict.fromkeys(w[np.argsort(when)]) if (w==a).sum()>=12]; print(f"\n{n}: a clip of ten changes lasts {np.median(long):.0f} s ({np.percentile(long,10):.0f} to {np.percentile(long,90):.0f})")
        def folds(i,p=4): o=np.argsort(when[i]); q=np.empty(len(i),int); q[o]=np.arange(len(i))*p//len(i); return q
        I=[np.where(w==a)[0] for a in who]; fo=np.zeros(len(w),int)
        for i in I: fo[i]=folds(i)
        al=np.concatenate(I); S=np.zeros((len(w),len(who)))
        for p in range(4):
            tr=al[fo[al]!=p]; q=al[fo[al]==p]; mu,sd=X[tr].mean(0),X[tr].std(0)+1e-6
            for c,a in enumerate(who): S[q,c]=score(fit((X[tr]-mu)/sd,(w[tr]==a).astype(int),l2=20),(X[q]-mu)/sd)
        got=S.argmax(1); C=np.array([[np.mean(got[i]==c) for c in range(len(who))] for i in I]); print(f"  which maker: right {np.diag(C).mean():.0%}, by chance {1/len(who):.0%};  "+"  ".join(f"{a} {C[c,c]:.0%}"+(f" (most taken for {who[int(np.argmax(np.where(np.arange(len(who))==c,-1,C[c])))]})" if C[c,c]<.5 else "") for c,a in enumerate(who)))
        np.savez(f"got-{n}.npz",clip=np.array([idx[i][0] for i in k]),got=np.array(who)[got],w=w,long=long,when=when,asked=np.isin(np.arange(len(w)),al)); rng=np.random.default_rng(1); null=[]
        for _ in range(20):
            y=w.copy(); y[al]=rng.permutation(w[al]); s=np.zeros((len(w),len(who)))
            for p in range(4):
                tr=al[fo[al]!=p]; q=al[fo[al]==p]; mu,sd=X[tr].mean(0),X[tr].std(0)+1e-6
                for c,a in enumerate(who): s[q,c]=score(fit((X[tr]-mu)/sd,(y[tr]==a).astype(int),l2=20,rounds=8),(X[q]-mu)/sd)
            g=s.argmax(1); null.append(np.mean([np.mean(g[y==a]==c) for c,a in enumerate(who)]))
        print(f"  names shuffled: {np.mean(null):.0%}, at most {max(null):.0%} in 20")
        def two(i,j):
            k=np.r_[i,j]; y=np.r_[np.zeros(len(i)),np.ones(len(j))].astype(int); q=np.r_[folds(i),folds(j)]; s=np.zeros(len(k))
            for p in range(4): t=q!=p; mu,sd=X[k[t]].mean(0),X[k[t]].std(0)+1e-6; s[~t]=score(fit((X[k[t]]-mu)/sd,y[t],l2=20),(X[k[~t]]-mu)/sd)
            return auc(s,y)
        print("  two at a time: "+"  ".join(f"{a}/{b} {two(I[i],I[j]):.2f}" for i,a in enumerate(who) for j,b in enumerate(who) if i<j))
        print("  CONTROL one maker, earlier half against later: "+"  ".join(f"{a} {two(*np.array_split(i[np.argsort(when[i])],2)):.2f}" for a,i in zip(who,I) if len(i)>=24))
        print("  strokes a second, middle of the sound in Hz, share of near silence: "+"  ".join(f"{a} {np.median(X[i,48+2+0]) if False else np.median(X[i,-10]):.1f}/{2**np.median(X[i,-4]):.0f}/{np.median(X[i,-3]):.0%}/{np.median(long[i]):.0f} s" for a,i in zip(who,I)))
