"""Features by which the literature tells pieces and styles apart, for a stretch of notes."""
import json, sys, numpy as np
KIN=("pc","interval","contour","register","rhythm","density","pulse","loud","voice","repeat")
def load(d,n): return json.load(open(f"{d}/{n}.json"))
def feats(p, a, b, house=None):
    N=np.array([x for x in p["notes"] if a<=x[0]<b and (house is None or x[4]==house)],float)
    if len(N)<12: return None
    f={}; at,pi,vo,lo,ho=N[:,0],N[:,1],N[:,2],N[:,3],N[:,4]; dur=b-a
    # which notes of the twelve, as they sound (not from each piece's own home)
    pc=np.bincount(np.round((pi%1)*12).astype(int)%12,minlength=12)/len(N)
    for i in range(12): f[f"pc{i}"]=pc[i]
    f["pc_entropy"]=-(pc[pc>0]*np.log2(pc[pc>0])).sum()
    # melodic steps between notes that follow one another in one building
    iv=[]; 
    for h in np.unique(ho):
        m=ho==h; t,q=at[m],pi[m]; d=np.diff(q)*12; g=np.diff(t); iv+=list(d[(g<0.7)&(g>0.004)])
    iv=np.array(iv) if iv else np.zeros(1); av=np.abs(np.round(iv)); 
    for k,(x,y) in dict(same=(0,0),step=(1,2),third=(3,4),fifth=(5,7),octave=(8,12),leap=(13,99)).items(): f["iv_"+k]=np.mean((av>=x)&(av<=y))
    s=np.sign(np.round(iv)); f["ct_up"]=np.mean(s>0); f["ct_down"]=np.mean(s<0)
    if len(s)>2: f["ct_turn"]=np.mean(s[1:]*s[:-1]<0); f["ct_run"]=np.mean(s[1:]*s[:-1]>0)
    else: f["ct_turn"]=f["ct_run"]=0
    f["rg_mean"]=pi.mean(); f["rg_sd"]=pi.std(); f["rg_lo"],f["rg_hi"]=np.quantile(pi,[.1,.9])
    # onsets: what sounds within 25 ms is one
    t=np.sort(at); on=t[np.r_[True,np.diff(t)>0.025]]; g=np.diff(on); g=g[g>0]
    f["dn_notes"]=np.log2(len(N)/dur); f["dn_onsets"]=np.log2(len(on)/dur); c=np.histogram(t,np.arange(a,b+.01,1.0))[0]; f["dn_spread"]=c.std()/max(.1,c.mean()); f["dn_chord"]=len(N)/len(on); f["dn_still"]=np.mean(c==0)
    pu=np.median(p["pulse"]); f["pl_ms"]=np.log2(pu*1000)
    if len(g)>4:
        r=g/pu; r=r[r<16]; hist=np.histogram(r,[0,.35,.75,1.25,1.75,2.5,3.5,4.5,16])[0]/len(r)
        for i,h in enumerate(hist): f[f"rh_{i}"]=h
        f["rh_npvi"]=np.mean(200*np.abs(np.diff(g))/(g[1:]+g[:-1]))/100; f["rh_burst"]=(g.std()-g.mean())/(g.std()+g.mean()); f["rh_med"]=np.log2(np.median(g)*1000)
        hh=hist[hist>0]; f["rh_entropy"]=-(hh*np.log2(hh)).sum()
    else: return None
    f["ld_mean"]=lo.mean(); f["ld_sd"]=lo.std()
    for v in range(4): f[f"vo_{v}"]=np.mean(vo==v)
    # how much a bar is like the nearest earlier one: by which tongues it strikes
    w=16*pu; bars=np.floor((at-a)/w).astype(int); K=np.round(pi*12).astype(int); M=np.zeros((bars.max()+1,90)); 
    for x,k in zip(bars,K): M[x,min(k,89)]+=1
    M=M[M.sum(1)>0]; M/=np.linalg.norm(M,axis=1,keepdims=True); S=M@M.T; best=[S[i,:i].max() for i in range(1,len(M))]; f["rp_best"]=np.mean(best) if best else 0; f["rp_all"]=(S.sum()-len(M))/max(1,len(M)*(len(M)-1))
    return f
GROUP=dict(pc="which notes",iv="steps between notes",ct="contour",rg="register",dn="density",pl="tempo",rh="rhythm",ld="loudness",vo="voices",rp="repetition")
