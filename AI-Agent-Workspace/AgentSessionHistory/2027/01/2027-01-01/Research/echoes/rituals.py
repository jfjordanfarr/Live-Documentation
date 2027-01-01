"""The runs of changes that hang together by found pairs, and which of them are the same run come back: two are alike when they share half of what is rarer than usual in them. Prints the families, with their days and what their changes were called."""
import sys; from cover import *
if __name__=="__main__":
    name=sys.argv[1]; most=int(sys.argv[2]); h=load(name,5000); z=np.load(f"out/found-{name}.npz"); meta=json.load(open(D+name+".json")); words,names=meta["words"],meta["names"]; rows=rows_of(h); K=len(rows); ans=links(h,z,["next","2-3","4-8","10 min","2 h"]); root=list(range(K))
    def top(i):
        while root[i]!=i: root[i]=root[root[i]]; i=root[i]
        return i
    for k,s in enumerate(ans):
        for j in s:
            if h["t"][k]-h["t"][j]<=2*HOUR or k-j<=8: root[top(k)]=top(j)
    runs=collections.defaultdict(list); [runs[top(k)].append(k) for k in range(K)]; runs=[r for r in runs.values() if len(r)>1]; n=np.bincount(h["ids"],minlength=h["N"]); idf=np.log(K/np.maximum(1,n)); own=[set(np.concatenate([rows[k] for k in r]).tolist()) for r in runs]; fam=[]
    for i in sorted(range(len(runs)),key=lambda i:runs[i][0]):
        w=lambda s:sum(idf[f] for f in s); best=max(fam,key=lambda F:w(own[i]&own[F[-1]])/max(1e-9,w(own[i]|own[F[-1]])),default=None)
        if best and w(own[i]&own[best[-1]])/w(own[i]|own[best[-1]])>=.3: best.append(i)
        else: fam.append([i])
    fam=[F for F in fam if len(F)>=3]; fam.sort(key=len,reverse=True); print(f"== {name}: {len(runs)} runs, {len(fam)} families that came three times or more, with {sum(len(F) for F in fam)} runs and {sum(len(runs[i]) for F in fam for i in F)} changes of {h['all']}")
    day=lambda k:dt.datetime.fromtimestamp(int(h["t"][k]),dt.timezone.utc).strftime("%Y-%m-%d %H:%M")
    for F in fam[:most]:
        print(f"  {len(F)} times, {np.median([len(runs[i]) for i in F]):.0f} changes, {np.median([(h['t'][runs[i][-1]]-h['t'][runs[i][0]])/60 for i in F]):.0f} min long, every {np.median(np.diff([h['t'][runs[i][0]] for i in F]))/DAY:.0f} days; "+", ".join(day(runs[i][0])[:10] for i in (F[:3]+F[-3:])))
        for i in (F[-2],F[-1]): print("     "+day(runs[i][0])+"  "+"  /  ".join(words[h["k"][k]][:46] for k in runs[i][:9]))
