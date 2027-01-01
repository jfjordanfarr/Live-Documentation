"""Reads git logs into changes, and says of each whether an agent signed it. What can be heard of a change, and nothing that is only written in it."""
import re,math,glob,os,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__))
AGENT=re.compile(r"claude|anthropic|copilot|cursor(?:agent|\b)|codex|openai|devin|gemini|aider\b|windsurf|@ampcode|\bjules\b|opencode|factory-droid|sweep-ai|robobun",re.I); BOT=re.compile(r"dependabot|renovate|\[bot\]|github-actions|weblate|translat|pre-commit|greenkeeper|snyk|mergify|automated|release-bot|buildbot",re.I)
TEST=re.compile(r"(?:^|/)(?:tests?|specs?|__tests__|testdata|fixtures|e2e)(?:/|$)|[._-](?:test|spec|tests)\.|(?:^|/)test_",re.I); DOC=re.compile(r"\.(?:md|mdx|rst|txt|adoc|t2t)$|(?:^|/)docs?/",re.I); CODE=re.compile(r"\.(?:[cm]?[jt]sx?|py|rb|rs|go|cs|java|kt|swift|c|cc|cpp|h|hpp|ps[dm]?1|sql|pk[bs]|t[pb]s|zig|php|scala|sh|vue|svelte|xaml|aspx|cshtml|ascx)$",re.I)
def kind(p): return 1 if TEST.search(p) else 2 if DOC.search(p) else 0 if CODE.search(p) else 3
def changes(path):
    out=[]
    for part in open(path,encoding="utf8",errors="replace").read().split("\x1e")[1:]:
        head,_,body=part.partition("\n"); f=head.split("\x1f")
        if len(f)<7: continue
        files=[]
        for line in body.splitlines():
            c=line.split("\t")
            if len(c)<2: continue
            if len(c)==3 and (c[0].isdigit() or c[0]=="-"):
                p=c[2]; p=re.sub(r"\{[^{}]* => ([^{}]*)\}",r"\1",p).replace("//","/") if "{" in p else p.split(" => ")[-1]; a,d=(0 if x=="-" else int(x) for x in c[:2]); files.append((p,a,d,""))
            else: files.append((c[-1],-1,-1,c[0][0]))
        if not files: continue
        by=f[3]+" "+f[5]; sig=by+" "+f[4]; out.append(dict(at=int(f[1]),ct=int(f[2]),who=f[3].lower(),agent=bool(AGENT.search(sig)),bot=bool(BOT.search(by)) and not AGENT.search(by),files=files,words=f[6]))
    out.sort(key=lambda c:c["ct"]); return out
NAMES=["notes","kinds together","tests with code","docs with code","share of tests","share of docs","new files","pause before","lines a file","even loudness","only added","familiar","seen last time","folders","figure back"]
def features(cs,lines):
    """Of each change what a listener gets: how many notes, of which instruments, how loud and how evenly, how new, after what pause, and whether it was just heard."""
    seen={}; last=set(); before=None; sets={}; X=[]
    for c in cs:
        fs=c["files"]; ps=[p for p,*_ in fs]; ks=[kind(p) for p in ps]; n=len(ps); own=set(ps); big=[a+d for _,a,d,_ in fs if a>=0]; added=sum(a for _,a,_,_ in fs if a>0); gone=sum(d for _,_,d,_ in fs if d>0)
        new=sum(1 for p,_,_,s in fs if (s=="A" if s else p not in seen))/n; lg=[math.log2(1+b) for b in big] or [0]; key=frozenset(own) if n<9 else None
        X.append([math.log2(1+n),len(set(ks)),float(0 in ks and 1 in ks),float(0 in ks and 2 in ks),ks.count(1)/n,ks.count(2)/n,new,math.log2(1+max(0,c["ct"]-before)/60) if before else 8,np.mean(lg),np.std(lg),(added/(added+gone) if added+gone else .5),sum(p in seen for p in ps)/n,len(own&last)/n,math.log2(1+len({os.path.dirname(p) for p in ps})),float(key is not None and n>1 and sets.get(key,0)>0)])
        for p in ps: seen[p]=seen.get(p,0)+1
        if key is not None: sets[key]=sets.get(key,0)+1
        last=own; before=c["ct"]
    return np.array(X)
