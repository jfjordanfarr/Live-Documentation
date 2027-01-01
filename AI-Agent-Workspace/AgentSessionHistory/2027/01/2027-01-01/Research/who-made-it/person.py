"""One person, with an agent and without one, in the same months: the hand stays the same and only the signature differs."""
from ask import *
for n,(cs,X,a,t,w) in D.items():
    for p in np.unique(w[a]):
        i=w==p; A=i&a
        if A.sum()<60: continue
        ms=set((t[A]//M).tolist()); B=i&~a&np.array([int(x//M) in ms for x in t])
        if B.sum()<60: continue
        k=A|B; y=a[k].astype(int); print(f"{n:12} signed {A.sum():4} unsigned {B.sum():4}: {tell(X[k],y)}   "+", ".join(f"{NAMES[j]} {v:.2f}" for j,v in sorted(((j,auc(X[k][:,j],y)) for j in range(len(NAMES))),key=lambda q:-abs(q[1]-.5))[:4]))
