"""
Which files come after which, closer in time than chance explains, at ten distances at once. Closed-form jitter test:
 - a distance is a band of lags, apart from all smaller ones, by the clock (10 minutes, 2 hours, a day, a week, a month) or by changes (the next, 2-3, 4-8, 9-20);
 - the background is this very history with its changes dealt anew among their own places in time, but only within a window of R times the distance.
   So what each change holds, when work was done, and how often each file was touched in that stretch stay as they were; only who comes soon after whom is lost;
 - counted are returns that do not overlap; expected is the mean of all meetings in the band under that background, worked out and not drawn; the tail is Poisson's, which is on the safe side since returns are never more than meetings.
"""
import numpy as np,json,sys,os
from numba import njit
from scipy.stats import poisson
D="/tmp/claude-1000/s/791865081162/scratchpad/echo/data/"; MIN,HOUR,DAY=60,3600,86400
BANDS={"next":("c",0,1),"2-3":("c",1,3),"4-8":("c",3,8),"9-20":("c",8,20),"10 min":("t",-1,10*MIN),"2 h":("t",10*MIN,2*HOUR),"day":("t",2*HOUR,DAY),"week":("t",DAY,7*DAY),"month":("t",7*DAY,30*DAY)}
LARGE=40; R=16; REST=3
def load(name,most=12000,least=3,large=LARGE):
    """The changes of a history that are no larger than `large`, by files that came at least `least` times in them."""
    z=np.load(D+name+".npz"); ptr,ids,t,who=z["ptr"],z["ids"],z["t"],z["who"]; n=np.diff(ptr); ok=np.where(n<=large)[0]; rows=[ids[ptr[k]:ptr[k+1]] for k in ok]; c=np.bincount(np.concatenate(rows),minlength=ids.max()+1)
    while (c>=least).sum()>most: least+=1
    num=np.full(len(c),-1,np.int32); keep=np.where(c>=least)[0]; num[keep]=np.arange(len(keep)); rows=[num[r][num[r]>=0] for r in rows]
    return dict(name=name,t=t[ok],who=who[ok],k=ok,file=keep,N=len(keep),least=least,all=len(n),**pack(rows))
def pack(rows): return dict(ptr=np.r_[0,np.cumsum([len(r) for r in rows])].astype(np.int64),ids=np.concatenate(rows).astype(np.int32))
def rows_of(h): return [h["ids"][h["ptr"][k]:h["ptr"][k+1]] for k in range(len(h["t"]))]
def clock(h,band): kind,lo,hi=BANDS[band]; return (np.arange(len(h["t"])) if kind=="c" else h["t"]-h["t"][0]).astype(np.int64),lo,hi
def windows(x,hi,R=R): return (x//(hi*R)).astype(np.int64) if R else np.zeros(len(x),np.int64)
def season(h,far):
    """Windows by changes ("c64") or by the clock ("t90" in days); "all" is the whole history, "local" is the distance's own, 16 times as wide."""
    x=np.arange(len(h["t"])) if far[0]=="c" else h["t"]-h["t"][0]; return np.zeros(len(x),np.int64) if far=="all" else (x//(int(far[1:])*(1 if far[0]=="c" else DAY))).astype(np.int64)
@njit(cache=True)
def returns(ptr,ids,x,win,lo,hi,N,rest):
    """How often b comes after a in the band. What comes again at once is the same return: the next one begins `rest` after the last has ended."""
    cnt=np.zeros(N*N,np.uint16); last=np.full(N*N,-1,np.int32); K=len(x)
    for k in range(K):
        j=k-1
        while j>=0 and win[j]==win[k] and x[k]-x[j]<=hi:
            if x[k]-x[j]>lo:
                for p in range(ptr[j],ptr[j+1]):
                    row=ids[p]*N
                    for q in range(ptr[k],ptr[k+1]):
                        i=row+ids[q]
                        if last[i]<0 or x[j]-x[last[i]]>rest: cnt[i]+=1; last[i]=k
            j-=1
    return cnt
@njit(cache=True)
def expected(ptr,ids,x,win,lo,hi,N):
    """The mean number of meetings under the background, and how many returns there could be at most."""
    lam=np.zeros(N*N,np.float32); cap=np.zeros(N*N,np.uint16); own=np.zeros(N,np.int32); K=len(x); k=0
    while k<K:
        e=k
        while e<K and win[e]==win[k]: e+=1
        n=e-k; M=0; lo_j=k; hi_j=k
        for b in range(k,e):                       # how many places lie in the band before this one
            while x[b]-x[lo_j]>hi: lo_j+=1
            if hi_j<lo_j: hi_j=lo_j
            while hi_j<b and x[b]-x[hi_j]>lo: hi_j+=1
            M+=hi_j-lo_j
        if n>1 and M:
            q=M/(n*(n-1)); seen=[]
            for p in range(ptr[k],ptr[e]):
                f=ids[p]
                if own[f]==0: seen.append(f)
                own[f]+=1
            for a in seen:
                row=a*N; na=own[a]
                for b in seen: lam[row+b]+=q*na*own[b]; cap[row+b]+=min(na,own[b])
            for b in range(k,e):                   # two that share a change cannot both be dealt to two places with one card
                for p in range(ptr[b],ptr[b+1]):
                    for r in range(ptr[b],ptr[b+1]): lam[ids[p]*N+ids[r]]-=q
            for f in seen: own[f]=0
        k=e
    return lam,cap
@njit(cache=True)
def shared(ptr,ids,win,N):
    """The same for one change: who shares it, against the touches of a window dealt anew among its changes, each as large as it was."""
    cnt=np.zeros(N*N,np.uint16); lam=np.zeros(N*N,np.float32); cap=np.zeros(N*N,np.uint16); own=np.zeros(N,np.int32); K=len(win); k=0
    while k<K:
        e=k
        while e<K and win[e]==win[k]: e+=1
        S=ptr[e]-ptr[k]; same=0.0
        for b in range(k,e): s=ptr[b+1]-ptr[b]; same+=s*(s-1)
        for b in range(k,e):
            for p in range(ptr[b],ptr[b+1]):
                for r in range(ptr[b],ptr[b+1]):
                    if p!=r: cnt[ids[p]*N+ids[r]]+=1
        if S>1 and same:
            q=same/(S*(S-1)); seen=[]
            for p in range(ptr[k],ptr[e]):
                f=ids[p]
                if own[f]==0: seen.append(f)
                own[f]+=1
            for a in seen:
                for b in seen: lam[a*N+b]+=q*own[a]*own[b]; cap[a*N+b]+=min(own[a],own[b])
            for f in seen: own[f]=0
        k=e
    return cnt,lam,cap
def holm_bh(p,m,q):
    """Benjamini and Hochberg's line, for m questions of which only these had an answer worth looking at."""
    o=np.sort(p); ok=o<=q*np.arange(1,len(o)+1)/m; return o[np.where(ok)[0].max()] if ok.any() else 0.0
def test(h,band,R=R,q=0.01,ptr=None,ids=None,often=3,win=None):
    ptr=h["ptr"] if ptr is None else ptr; ids=h["ids"] if ids is None else ids; N=h["N"]
    if band=="same": cnt,lam,cap=shared(ptr,ids,windows(np.arange(len(h["t"])),1,2*R) if win is None else win,N)
    else: x,lo,hi=clock(h,band); w=windows(x,hi,R) if win is None else win; cnt=returns(ptr,ids,x,w,lo,hi,N,REST*hi); lam,cap=expected(ptr,ids,x,w,lo,hi,N)
    d=np.arange(N)*(N+1); cnt[d]=0; cap[d]=0; m=int((cap>=often).sum()); i=np.where(cnt>=often)[0]; T=cnt[i].astype(int); L=np.maximum(lam[i],1e-6).astype(float); p=poisson.sf(T-1,L); half=2 if band=="same" else 1; line=holm_bh(p,m,q); ok=p<=line if line else np.zeros(len(p),bool)
    return dict(band=band,m=m//half,line=line,a=i[ok]//N,b=i[ok]%N,T=T[ok],L=L[ok],p=p[ok],found=int(ok.sum())//half,i=i,pall=p,Tall=T,Lall=L)
def deal(h,win,rng):
    """The background itself, drawn: whole changes dealt anew among the places of their window."""
    rows=rows_of(h); order=np.lexsort((rng.random(len(win)),win)); return pack([rows[k] for k in order])
def slide(h,win,rng):
    """Another background: in every window each file keeps its own rhythm whole and is moved by itself, round the end of that window. Who shares a change is lost as well, and how large changes are."""
    k=np.repeat(np.arange(len(win)),np.diff(h["ptr"])); first=np.searchsorted(win,win[k]); size=np.searchsorted(win,win[k],side="right")-first; key=win[k]*h["N"]+h["ids"]; u,inv=np.unique(key,return_inverse=True); off=(rng.random(len(u))[inv]*size).astype(np.int64); to=first+(k-first+off)%size; o=np.argsort(to,kind="stable"); return dict(ptr=np.r_[0,np.cumsum(np.bincount(to,minlength=len(win)))].astype(np.int64),ids=h["ids"][o])
