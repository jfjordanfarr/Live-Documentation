"""Is it the model one hears, or its job? The same two models in the same weeks of our own history, all they made, then only changes that touch code of the product, then only those that touch none; and what each maker's changes are like."""
from which import *
L=os.path.dirname(os.path.abspath(__file__)); cs,m=label(L+"/OWN.log",True); X=features(cs,None); t=np.array([c["ct"] for c in cs]); prod=np.array([any(re.match(r"(packages|scripts|tests)/",p) for p,*_ in c["files"]) for c in cs])
alone=[j for j,f in enumerate(NAMES) if f not in ("pause before","seen last time","figure back","familiar")]
for a,b in (("Fable52","Opus55"),("Fable51","Opus55"),("Fable51","GPT"),("Opus55","GPT63"),("Opus55","Opus56"),("Fable52","Opus56")):
    print(f"{a} {b}: product code touched by {prod[m==a].mean():.0%} and {prod[m==b].mean():.0%} of their changes;",end="")
    for w,k in (("all",np.ones(len(m),bool)),("product code",prod),("nothing of it",~prod)):
        i,j=np.where((m==a)&k)[0],np.where((m==b)&k)[0]
        if min(len(i),len(j))>=60: print(f"  {w} {len(i)}/{len(j)} {fmt(pair(X[:,alone],t,i,j))}",end="")
    print()
print("\nwhat a change is like, by maker (middle of files, share with tests beside code, share with documents beside code, kinds at once, lines a file, minutes since the one before, changes on a working day)")
for w in ("Copilot25","Fable51","GPT","Fable52","Opus55","Neon","GPT63","Opus56"):
    i=m==w; f=np.array([len(c["files"]) for c in cs])[i]; d=len(set((t[i]//86400).tolist())); print(f"  {w:10} {np.median(f):4.0f} files  {X[i][:,2].mean():4.0%} tests  {X[i][:,3].mean():4.0%} documents  {X[i][:,1].mean():.1f} kinds  {np.median(2**X[i][:,8]-1):4.0f} lines  {np.median(2**X[i][:,7]-1):5.0f} min  {i.sum()/d:5.0f} a day  {prod[i].mean():4.0%} touch the product")
