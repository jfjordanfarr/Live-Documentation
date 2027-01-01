"""How much oftener than the background two different files, and one file and itself, come at each distance: all pairs taken together, so that nothing hangs on a line of significance."""
import sys; from exact import *
@njit(cache=True)
def meet(ptr,ids,x,win,lo,hi,N,dense):
    K=len(x); own=np.zeros(N,np.int32); C=np.zeros(4); E=np.zeros(4)         # other files, the same file; others that never shared a change, others that did
    for k in range(K):
        j=k-1
        while j>=0 and win[j]==win[k] and x[k]-x[j]<=hi:
            if x[k]-x[j]>lo:
                for p in range(ptr[j],ptr[j+1]):
                    for q in range(ptr[k],ptr[k+1]):
                        a,b=ids[p],ids[q]
                        if a==b: C[1]+=1
                        else:
                            C[0]+=1; C[3 if dense[a*N+b] else 2]+=1
            j-=1
    k=0
    while k<K:
        e=k
        while e<K and win[e]==win[k]: e+=1
        n=e-k; M=0; lj=k; hj=k
        for b in range(k,e):
            while x[b]-x[lj]>hi: lj+=1
            if hj<lj: hj=lj
            while hj<b and x[b]-x[hj]>lo: hj+=1
            M+=hj-lj
        if n>1 and M:
            f=M/(n*(n-1)); seen=[]
            for p in range(ptr[k],ptr[e]):
                i=ids[p]
                if own[i]==0: seen.append(i)
                own[i]+=1
            for a in seen:
                E[1]+=f*own[a]*(own[a]-1)
                for b in seen:
                    if a!=b: v=f*own[a]*own[b]; E[0]+=v; E[3 if dense[a*N+b] else 2]+=v
            for b in range(k,e):
                for p in range(ptr[b],ptr[b+1]):
                    for r in range(ptr[b],ptr[b+1]):
                        if p!=r: v=f; E[0]-=v; E[3]-=v
            for i in seen: own[i]=0
        k=e
    return C,E
if __name__=="__main__":
    out={}
    for name in sys.argv[1:]:
        h=load(name,6000); cnt=shared(h["ptr"],h["ids"],np.zeros(len(h["t"]),np.int64),h["N"])[0]>0; line=[]
        for band in BANDS:
            x,lo,hi=clock(h,band); C,E=meet(h["ptr"],h["ids"],x,windows(x,hi),lo,hi,h["N"],cnt); line.append((C/np.maximum(E,1e-9)).round(2).tolist())
        out[name]=line; print(f"{name:16}"+"  ".join(f"{b} {v[0]:.2f}/{v[1]:.2f} ({v[2]:.2f},{v[3]:.2f})" for b,v in zip(BANDS,line)),flush=True)
        json.dump(line,open(f"out/lags-{name}.json","w"))
