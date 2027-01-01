import sys,json,numpy as np
name,band,most=sys.argv[1],sys.argv[2],int(sys.argv[3]); z=np.load(f"out/found-{name}.npz"); n=json.load(open(f"data/{name}.json"))["names"]; a,b,T,L,p=(z[f"{band}|{k}"] for k in "abTLp"); o=np.argsort(p)
print(name,band,len(a)); [print(f"  {T[i]:4}x exp {L[i]:6.2f}  {n[a[i]]}  →  {n[b[i]]}") for i in o[:most]]
