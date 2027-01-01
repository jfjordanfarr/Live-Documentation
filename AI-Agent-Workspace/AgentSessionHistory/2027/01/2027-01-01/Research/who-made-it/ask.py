"""Can a listener tell? How well what is audible of a change says whether an agent signed it, held against how well it tells any two stretches or any two people apart."""
import sys,os,glob,numpy as np; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from read import *
def fit(X,y,l2=1.0,rounds=25):
    w=np.where(y==1,.5/max(1,(y==1).sum()),.5/max(1,(y==0).sum()))*len(y); A=np.c_[X,np.ones(len(X))]; b=np.zeros(A.shape[1]); R=np.eye(A.shape[1])*l2; R[-1,-1]=1e-6
    for _ in range(rounds): p=1/(1+np.exp(-np.clip(A@b,-30,30))); g=A.T@(w*(p-y))+R@b; H=(A*(w*p*(1-p))[:,None]).T@A+R; s=np.linalg.solve(H,g); b-=s; 
    return b
score=lambda b,X: np.c_[X,np.ones(len(X))]@b
def auc(s,y):
    o=np.argsort(s,kind="mergesort"); r=np.empty(len(s)); r[o]=np.arange(1,len(s)+1); u,i,c=np.unique(s,return_inverse=True,return_counts=True); m=np.zeros(len(u)); np.add.at(m,i,r); r=(m/c)[i]; n1=(y==1).sum(); n0=(y==0).sum(); return (r[y==1].sum()-n1*(n1+1)/2)/(n1*n0) if n1 and n0 else float("nan")
def grouped(s,y,k): # the mean of so many changes in a row of one kind
    S=[];Y=[]
    for c in (0,1):
        v=s[y==c]; n=len(v)//k
        if n<4: return float("nan")
        S.append(v[:n*k].reshape(n,k).mean(1)); Y.append(np.full(n,c))
    return auc(np.concatenate(S),np.concatenate(Y))
def crossed(X,y,parts=5): # in time: what one learns from the other stretches, asked of this one; each kind is cut by itself
    s=np.zeros(len(y)); part=np.zeros(len(y),int)
    for c in (0,1): i=np.where(y==c)[0]; part[i]=np.arange(len(i))*parts//max(1,len(i))
    for p in range(parts):
        t=part!=p; mu=X[t].mean(0); sd=X[t].std(0)+1e-6; b=fit((X[t]-mu)/sd,y[t]); q=part==p; v=score(b,(X[q]-mu)/sd); s[q]=v
    return s
def tell(X,y): s=crossed(X,y); return [round(f,2) for f in (auc(s,y),grouped(s,y,5),grouped(s,y,20))]
D={}
for f in sorted(glob.glob(os.path.dirname(os.path.abspath(__file__))+"/*.log")+glob.glob(os.path.dirname(os.path.abspath(__file__))+"/out/*.log")):
    cs=[c for c in changes(f) if not c["bot"]]
    if len(cs)<300: continue
    n=os.path.basename(f)[:-4]; D[n]=(cs,features(cs,None),np.array([c["agent"] for c in cs]),np.array([c["ct"] for c in cs]),np.array([c["who"] for c in cs]))
T2021=1609459200; M=2629800
if __name__=="__main__":
    print("within one project: AUC of one change, of 5 in a row, of 20 in a row (0.5 is a coin)")
    for n,(cs,X,a,t,w) in D.items():
        row=[]; old=t<T2021
        if a.sum()>=60:
            months=set((t[a]//M).tolist()); same=np.array([int(x//M) in months for x in t])&~a
            if same.sum()>=60: k=a|same; row.append(f"signed {a.sum()} against unsigned of the same months {same.sum()}: {tell(X[k],a[k].astype(int))}")
            if (old&~a).sum()>=200: k=a|(old&~a); row.append(f"signed against before 2021 ({(old&~a).sum()}): {tell(X[k],a[k].astype(int))}")
        h=np.where(old&~a)[0]
        if len(h)>=600:
            half=len(h)//2; y=np.r_[np.zeros(half),np.ones(len(h)-half)].astype(int); row.append(f"CONTROL earlier human half against later: {tell(X[h],y)}")
            u,c=np.unique(w[h],return_counts=True); top=u[np.argsort(-c)][:2]
            if len(top)==2 and np.sort(c)[-2]>=150: k=h[np.isin(w[h],top)]; row.append(f"CONTROL two people: {tell(X[k],(w[k]==top[1]).astype(int))}")
        if row: print(f"  {n}\n    "+"\n    ".join(row))
