"""Is there one sound of agents? What every project has in common, feature by feature, and whether what is learnt on all others holds for one that was never heard."""
from ask import *
S={n:(X,a.astype(int),np.array([x<T2021 for x in t]),t) for n,(cs,X,a,t,w) in D.items()}
print("projects",{n:(len(y),int(y.sum()),int(o.sum())) for n,(X,y,o,t) in S.items()})
def sd(X,ref): return (X-ref.mean(0))/(ref.std(0)+1e-6)
rows=[]
for n,(X,y,o,t) in S.items():
    if y.sum()<60: continue
    months=set((t[y==1]//M).tolist()); same=np.array([int(x//M) in months for x in t])&(y==0); old=o&(y==0); row=[n]
    for ref in (same,old): row.append([auc(np.r_[X[y==1][:,j],X[ref][:,j]],np.r_[np.ones(y.sum()),np.zeros(ref.sum())].astype(int)) if ref.sum()>=60 else float("nan") for j in range(X.shape[1])])
    rows.append(row)
print("how often a signed change has more of it than an unsigned one: of the same months | of before 2021; 0.5 is no difference"); print(" "*18+"  ".join(r[0][:9].rjust(9) for r in rows))
for j,f in enumerate(NAMES): print(f.ljust(18)+"  ".join(f"{r[1][j]:.2f}|{r[2][j]:.2f}".rjust(9) for r in rows))
print("human early against human late, the same:"); H={n:(X[o&(y==0)],) for n,(X,y,o,t) in S.items() if (o&(y==0)).sum()>=600}
print(" "*18+"  ".join(n[:9].rjust(9) for n in H)); 
for j,f in enumerate(NAMES): print(f.ljust(18)+"  ".join(f"{auc(X[:,j],(np.arange(len(X))>=len(X)//2).astype(int)):.2f}".rjust(9) for X, in H.values()))
def holdout(own):
    """`own`: each project is heard against its own years before 2021, as by somebody who knows it."""
    P={}
    for n,(X,y,o,t) in S.items():
        old=o&(y==0)
        if old.sum()<200 and own: continue
        k=(y==1)|old; Z=sd(X,X[old]) if own else X; P[n]=(Z[k],y[k])
    for n in P:
        if P[n][1].sum()<60: continue
        A=np.concatenate([P[m][0] for m in P if m!=n]); b=np.concatenate([P[m][1] for m in P if m!=n]); mu=A.mean(0); s=A.std(0)+1e-6; w=fit((A-mu)/s,b); X,y,o,t=S[n]; old=o&(y==0); Z=(sd(X,X[old]) if own else X); months=set((t[y==1]//M).tolist()); same=np.array([int(x//M) in months for x in t])&(y==0); v=score(w,(Z-mu)/s)
        out=[]
        for ref in (same,old):
            if ref.sum()<60: out.append("-"); continue
            k=(y==1)|ref; out.append(str([round(float(f),2) for f in (auc(v[k],y[k]),grouped(v[k],y[k],5),grouped(v[k],y[k],20))]))
        print("  ",n.ljust(12),"against the same months",out[0].ljust(22),"against before 2021",out[1])
print("learnt on all others, asked of one never heard, as it is"); holdout(False); print("... against what this project sounded like before"); holdout(True)
