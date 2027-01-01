"""Before and after, on the same scale: compare.py <form> <form> ... ; 'base' is today's. Every form needs pcm/<form>-<piece>.f32, pcm/<form>-held-<piece>.f32 and data/<form>-<piece>.json."""
import sys; sys.path.insert(0,'/tmp/claude-1000/s/791865081162/scratchpad/choir/src')
from where import *
import os
P=os.environ.get('PIECES','t3code ripgrep nvda').split()
def bandsat(x,times,sr=32000,n=1920):
    """Energy in 32 bands of hearing in the 60 ms after each time."""
    f=np.fft.rfftfreq(4096,1/sr); e=inv(np.linspace(erb(50),erb(14000),33)); b=np.digitize(f,e)-1; w=np.hanning(n); out=np.zeros((len(times),32))
    for i,t in enumerate(times):
        a=int(t*sr); s=x[a:a+n]; 
        if len(s)<n: continue
        p=np.abs(np.fft.rfft(s*w,4096))**2; out[i]=np.bincount(np.clip(b,0,31),p*((b>=0)&(b<32)),32)
    return out
def tonesof(N,bars,lo=41.7):
    DOR=[0,2,3,5,7,9,10]; ch=[[DOR[(r+3*k)%7] for k in range(4)] for r in range(7)]; B=np.searchsorted(bars,[x[0]+.03 for x in N],'right')-1; T=np.zeros((len(bars),12)); H=np.zeros((len(bars),12))
    for x,b in zip(N,B):
        p=int(round(12*np.log2(x[1]/lo)))%12; a=(.09+.23*x[3]); held=x[2]=='ties' and x[6]>0
        if held: H[max(b,0),p]+=a*x[6]
        elif x[2] in('code','test','words','thing','unread'): T[max(b,0),p]+=a
    fit=lambda M:np.array([[sum(M[b][t] for t in c) for c in ch] for b in range(len(bars))]); F=fit(T); best=F.argmax(1); return F.max(1).sum()/T.sum(), sum(H[b][t] for b in range(len(bars)) for t in ch[best[b]])/max(1e-9,H.sum())
def one(a):
    form,p=a; n=f'{form}-{p}'; d=json.load(open(R+f'data/{n}.json')); base=feats(f'base-{p}'); F=feats(n); _,_,ref=salience(base); S,D,_=salience(F,ref); db=json.load(open(R+f'data/base-{p}.json')); bars=[b for b in db['bars']]+[db['length']]; st=np.array(d['stirs']); sl=np.array(db['slices'])
    x,sr=load(R+f'pcm/{n}.f32'); pk=np.abs(x).max(); m=to(mono(x),sr,32000); 
    # A-weighted energy per bar, in the file as it would be kept: as loud as its loudest place allows.
    f=np.fft.rfftfreq(6400,1/32000); wA=np.where(f>0,aw(np.maximum(f,1))**2,0); k=len(m)//6400; X=np.abs(np.fft.rfft(m[:k*6400].reshape(k,6400),axis=1))**2; en=(X@wA)/6400**2*(.89/pk)**2
    rows=[]
    for a_,b_ in zip(bars[:-1],bars[1:]):
        N=[y for y in d['notes'] if a_-.03<=y[0]<b_-.03]; i=slice(int(a_/HOP),max(int(a_/HOP)+1,min(len(S),int(b_/HOP)))); j=slice(int(a_/.2),max(int(a_/.2)+1,int(b_/.2))); rows.append([a_,st[(sl>=a_-.05)&(sl<b_-.05)].sum(),S[i].max(),en[j].mean(),F['rough'][i].mean(),len(N),F['loud'][i].mean()])
    M=np.array(rows); M=M[M[:,5]>0]; o=np.argsort(-M[:,1]); big=o[:max(5,len(M)//8)]; quiet=o[len(M)//2:]; dB=lambda v:10*np.log10(v.mean()+1e-12)
    lm=marks(list(st)); lmt=[sl[s] for s in lm[1:] if s<len(sl)]; top=peaks(S); barof=lambda t:int(np.searchsorted(M[:,0],t+.05)-1); near=lambda t:any(-1<=t-y<=3 for y in lmt); bs=set(o[:max(10,len(M)//10)])
    # strokes that what is held does not cover
    s_,r1=load(R+f'pcm/struck-{p}.f32'); h_,r2=load(R+f'pcm/{form}-held-{p}.f32'); s_=to(mono(s_),r1,32000); h_=to(mono(h_),r2,32000); t=[y[0] for y in d['notes'] if y[2] in('code','test','words','thing')]; A=bandsat(s_,t); B=bandsat(h_,t); hi=A>.02*A.max(1,keepdims=True); told=np.mean(((A>B)&hi).any(1)); clear=np.mean((A*hi).sum(1)/((A*hi).sum(1)+(B*hi).sum(1)+1e-12))
    c,h=tonesof(d['notes'],np.array(db['bars'])); G={(l[0],l[3],l[4]) for l in d['links'] if l[3]!=l[4]}
    held=[(y[0],y[0]+y[6],round(12*np.log2(y[1]))) for y in d['notes'] if y[2]=='ties' and y[6]>0 and y[7]=='out']; ts=np.arange(0,d['length'],.25); at=[len({q for a1,b1,q in held if a1<=u<b1}) for u in ts]
    C=cnn(level(m),5,2.5); ci=lambda w:C[:,PN.index(w)]; wt=np.arange(len(C))*2.5+2.5; inb=np.array([barof(u) in set(big) for u in wt])
    r=dict(form=form,piece=p,loudmoved=rho(M[:,1],M[:,3]),pullmoved=rho(M[:,1],M[:,2]),pullquiet=M[quiet,2].mean(),pullbig=M[big,2].mean(),quietdb=dB(M[quiet,3]),bigdb=dB(M[big,3]),near=sum(near(u*HOP) for u in top),inbig=sum(barof(u*HOP) in bs for u in top),idle=sum(M[barof(u*HOP),1]<np.median(M[:,1]) for u in top),roughquiet=M[quiet,4].mean(),roughbig=M[big,4].mean(),clear=clear,told=told,chord=c,heldchord=h,parts=np.mean([v for v in at if v]) if any(at) else 0,partsmax=max(at),choir=ci('Choir').max(),choirbig=ci('Choir')[inb].mean(),string=np.maximum.reduce([ci('String section'),ci('Violin, fiddle'),ci('Bowed string instrument'),ci('Cello')])[inb].mean(),orch=ci('Orchestra')[inb].mean(),peak=20*np.log10(pk),top=', '.join(f'{u*HOP:.0f}' for u in sorted(top)),names=', '.join(PN[i] for i in np.argsort(-C[inb].mean(0))[1:5]))
    return r
if __name__=='__main__':
    J=[(f,p) for p in P for f in sys.argv[1:]]
    with ProcessPoolExecutor(5) as ex: rs=list(ex.map(one,J))
    json.dump(rs,open(R+'out/compare-'+'-'.join(sys.argv[1:])+'.json','w'),default=float); K=[('quietdb','quiet bars dB','{:.1f}'),('bigdb','great bars dB','{:.1f}'),('gap','great over quiet dB','{:.1f}'),('pullquiet','pull, quiet bars','{:.2f}'),('pullbig','pull, great bars','{:.2f}'),('near','of 10 pulls near a landmark','{:d}'),('inbig','of 10 pulls in great bars','{:d}'),('idle','of 10 pulls where little moved','{:d}'),('loudmoved','loudness goes with moved','{:.2f}'),('pullmoved','pull goes with moved','{:.2f}'),('roughquiet','roughness, quiet','{:.3f}'),('roughbig','roughness, great','{:.3f}'),('told','strokes told beside held','{:.2f}'),('clear','strokes: share of energy','{:.2f}'),('heldchord','held on the chord','{:.2f}'),('parts','held notes at once','{:.1f}'),('partsmax','at most','{:d}'),('choir','Choir, highest anywhere','{:.4f}'),('choirbig','Choir, great bars','{:.4f}'),('string','strings, great bars','{:.3f}'),('orch','orchestra, great bars','{:.3f}')]
    for r in rs: r['gap']=r['bigdb']-r['quietdb']
    for p in P:
        q=[r for r in rs if r['piece']==p]; print(f"\n{p:34s}"+''.join(f"{r['form']:>11s}" for r in q))
        for k,n,f in K: print(f"{n:34s}"+''.join(f"{f.format(int(r[k]) if 'd}' in f else r[k]):>11s}" for r in q))
        for r in q: print('   ',r['form'],'pulls at',r['top'],'| heard as',r['names'])
