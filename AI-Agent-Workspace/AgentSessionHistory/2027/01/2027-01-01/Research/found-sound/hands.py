"""Which names go through several files in one and the same change, and how many of those pairs of files no line joins on the map today."""
import subprocess,re,sys,json,collections,itertools
repo,data=sys.argv[1:3]; p=subprocess.run(["git","-C",repo,"log","--no-merges","--no-ext-diff","--no-textconv","--no-color","-U0","--no-renames","--format=%x01%H","-p","--",":!*.lock",":!*.json",":!*.po",":!*.svg",":!*.map",":!*.pem",":!*.crt",":!*.key",":!*.csr",":!*.srl"],capture_output=True); t=p.stdout.decode("utf8","replace")
W=re.compile(r"[A-Za-z_][A-Za-z0-9_\-]{4,}"); pairs=collections.defaultdict(lambda:[0,set()]); names=collections.defaultdict(set); seen=collections.defaultdict(set); commits=multi=withname=0; per=[]
for c in t.split("\x01")[1:]:
    f=None; by=collections.defaultdict(set); commits+=1
    for l in c.split("\n")[1:]:
        if l.startswith("+++ b/") or l.startswith("--- a/"): f=l[6:]
        elif f and l[:1]=="+" and l[:3]!="+++" and len(l)<300: by[f].update(W.findall(l))
    by={k:v for k,v in by.items() if v}; per.append(by)
    for k,v in by.items():
        for w in v: names[w].add(k)
rare={w for w,fs in names.items() if 2<=len(fs)<=6 and not w.islower() or 2<=len(fs)<=6 and ("_" in w or "-" in w)}
for by in per:
    if 2<=len(by)<=40:
        multi+=1; hit=False; at=collections.defaultdict(list)
        for k,v in by.items():
            for w in v&rare: at[w].append(k)
        for w,ks in at.items():
            if len(ks)>1:
                hit=True; 
                for a,b in itertools.combinations(sorted(ks),2): (pairs[(a,b)][1].add(w),seen[(a,b)].add(id(by)))
        withname+=hit
d=json.load(open(data)); paths=d.get("paths") or [f[0] for f in d["files"]]; wire=set()
for day in d["days"]:
    for i,*to in day["uses"]:
        for j in to: wire.add(tuple(sorted((paths[i],paths[j]))))
known=set(paths); now=set(subprocess.run(["git","-C",repo,"ls-files"],capture_output=True,text=True).stdout.split("\n")); both={k:v for k,v in pairs.items() if k[0] in now and k[1] in now}; un={k:v for k,v in both.items() if k not in wire}
print(repo.split("/")[-1],commits,"changes;",multi,"touch several files;",withname,f"({withname/multi:.0%}) carry a rare name through at least two;",len(both),"pairs of files that are there today;",len(un),f"({len(un)/max(1,len(both)):.0%}) have no line between them on any day")
twice={k for k in un if len(seen[k])>1}; print("   of those without a line,",len(twice),"did so in two changes or more")
for (a,b),(n,ws) in sorted(un.items(),key=lambda kv:(-len(seen[kv[0]]),-len(kv[1][1])))[:9]: print("  ",len(seen[(a,b)]),"times",len(ws),a,"~",b,sorted(ws,key=len,reverse=True)[:3])
