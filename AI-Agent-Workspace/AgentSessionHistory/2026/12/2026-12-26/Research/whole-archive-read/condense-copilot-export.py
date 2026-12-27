import re,sys,urllib.parse,os
src,dst=sys.argv[1],sys.argv[2]
L=open(src,encoding='utf-8',errors='replace').read().split('\n')
uri=re.compile(r'\]\(file:///[^)]*\)')
def clean(s):
    def f(m):
        u=urllib.parse.unquote(m.group(0)[2:-1])
        u=re.sub(r'^file:///[a-zA-Z]:/(Projects|Users/[^/]+/[^/]*)/[^/]+/','',u)
        u=re.sub(r'^file:///.*?/(Copilot-Improvement-Experiments|Live-Documentation)/','',u)
        return ']('+u+')'
    s=uri.sub(f,s)
    s=re.sub(r'\[\]\(([^)]*)\)',r'\1',s)
    s=re.sub(r'\[([^\]]*)\]\(([^)]*)\)',lambda m: m.group(1) if m.group(2).split('#')[0].endswith(m.group(1)) else m.group(0),s)
    s=re.sub(r'(cd [dD]:[/\\]Projects[/\\]Copilot-Improvement-Experiments\s*(;|&&)\s*)','',s)
    s=re.sub(r'powershell -NoLogo -NoProfile( -ExecutionPolicy Bypass)?','ps',s)
    return s
tool=re.compile(r'^(Read |Reviewed |Using "|Created |Edited |Replacing |Searched |Searching |Ran terminal command|Checked |Editing |Added |Updated todo|Starting: |Completed: |Created \d+ todos|Continue to iterate\?|\[object Object\]|Made changes\.|Summarized conversation history|Fetched |Ran |Used |Get |Listing|Listed )')
out=[];buf=[]
def short(t):
    m=re.match(r'^(Read|Reviewed) (.*)$',t)
    if m: return ('r',re.sub(r',? lines .*$','',re.sub(r'#\S*','',m.group(2))).split('/')[-1])
    if t.startswith('Using "'): return ('p','')
    m=re.match(r'^(Created|Edited|Replacing) (.*)$',t)
    if m and ('/' in t) and len(t)<250 : return ('w',re.sub(r'#\S*','',m.group(2)).split('/')[-1])
    if t.startswith('Searched for files') or t.startswith('Searched text') : return ('s','')
    if re.match(r'^(Searched for (text|regex) |Searching for (files|text|regex)|Searched codebase|Searched workspace)',t) and len(t)<300: return ('s','')
    if re.match(r'^Checked (background terminal|[\w./\\ ,+\[\]()#:-]+, (no problems|\d+ problems?) found)',t): return ('x','')
    m=re.match(r'^Ran terminal command:? ?(.*)$',t)
    if m: return ('c',m.group(1)[:130])
    if t in('Continue to iterate?','[object Object]','Made changes.'): return ('x','')
    if t.startswith('Summarized conversation history'): return ('z',t[31:])
    return None
def flush():
    global buf
    if not buf: return
    r=[];w=[];c=[];p=s=0;z=None;br=sum(1 for k,_ in buf if k=='b')
    for k,v in buf:
        if k=='r': 
            if v not in r: r.append(v)
        elif k=='w': w.append(v)
        elif k=='c': c.append(v)
        elif k=='p': p+=1
        elif k=='s': s+=1
        elif k=='z': z=v if z is None else z+v
    parts=[]
    if r: parts.append('read '+', '.join(r[:6])+(f' +{len(r)-6}' if len(r)>6 else ''))
    if s: parts.append(f'search x{s}')
    if br: parts.append(f'browser x{br}')
    if p: parts.append(f'patch x{p}')
    if w: parts.append('wrote '+', '.join(w[:20])+(f' +{len(w)-20}' if len(w)>20 else ''))
    if c:
        d=[]
        for x in c:
            if x not in d: d.append(x)
        parts.append('ran '+' | '.join(d[:7])+(f' +{len(d)-7}' if len(d)>7 else ''))
    if parts: out.append('  ~ '+'; '.join(parts))
    if z is not None: out.append('  ~ [AUTOSUMMARIZED]'+(' '+z if z else ''))
    buf=[]
i=0;n=len(L);who=None;lastbrowser=False
while i<n:
    s=L[i].rstrip()
    m=re.match(r'^(jfjordanfarr|User|GitHub Copilot): ?(.*)$',s)
    if m:
        flush()
        who='jfjordanfarr' if m.group(1)=='User' else m.group(1)
        rest=clean(m.group(2))
        if who=='jfjordanfarr':
            out.append(f'\n### OWNER L{i+1}: {rest}')
        else:
            out.append(f'@@ COPILOT L{i+1}:')
            t=short(rest) if tool.match(rest) else None
            if t: buf.append(t)
            elif rest: out.append(rest)
        i+=1;continue
    if who!='jfjordanfarr':
        if s.strip()=='```':
            j=i+1
            while j<n and L[j].strip()=='' : j+=1
            if j<n and L[j].strip()=='```' and j-i<=3: i=j+1; continue
        if s.strip()=='' : 
            i+=1; continue
        if s.startswith('Completed with input: {'):
            j=i; body=[]
            while j<n and j-i<400:
                body.append(L[j].strip()); 
                if L[j].rstrip()=='}' or (j==i and s.rstrip().endswith('}')): break
                j+=1
            one=re.sub(r'\s+',' ',' '.join(body))[21:]
            if lastbrowser: buf.append(('b','')); lastbrowser=False; i=j+1; continue
            flush(); out.append('  ~ input '+(one if len(one)<700 else one[:500]+f' ...[{len(one)} chars]')); i=j+1; continue
        s2=clean(s)
        if re.match(r'^Ran (Navigate|Click|Evaluate JavaScript|Take a screenshot|Page snapshot|Get console|Wait for|Press a key|Fill form|Run Playwright|Hover|List network|Drag|Resize browser|Type text|Close browser|Select option|Manage tabs|Handle|Upload|Go back|Install)',s2.strip()) or re.match(r'^Opened Simple Browser',s2.strip()):
            lastbrowser=not s2.startswith('Opened'); 
            if s2.startswith('Opened'): buf.append(('b',''))
            i+=1; continue
        if re.match(r'^(`npm: [\w:-]+` task finished|Task not found: .*|Optimizing tool selection\.\.\.)$',s2.strip()): i+=1; continue
        if s2.startswith('Optimizing tool selection...'): s2=s2[len('Optimizing tool selection...'):]
        t=short(s2) if tool.match(s2) else None
        if t:
            buf.append(t); i+=1
            # a command that spans lines (python -c "..., heredoc): skip its body
            if t[0]=='c' and s2.startswith('Ran terminal command'):
                q=s2.count('"')-s2.count('\\"'); hd=re.search(r"<<-?\s*['\"]?(\w+)",s2); k=i
                if re.search(r"@['\"]\s*$",s2):
                    k2=i
                    while k2<n and k2-i<3000 and not re.match(r"^['\"]@",L[k2].strip()) and not re.match(r'^(jfjordanfarr|User|GitHub Copilot):',L[k2]): k2+=1
                    if k2<n and re.match(r"^['\"]@",L[k2].strip()): i=k2+1
                elif hd:
                    while k<n and k-i<400 and L[k].strip()!=hd.group(1): k+=1
                    if k<n and L[k].strip()==hd.group(1): i=k+1
                elif q%2==1:
                    while k<n and k-i<80 and not re.match(r'^(jfjordanfarr|User|GitHub Copilot):',L[k]):
                        q+=L[k].count('"')-L[k].count('\\"'); k+=1
                        if q%2==0: i=k; break
            continue
        flush()
        out.append(s2)
    else:
        if s.strip()=='' :
            if out and out[-1]!='' : out.append('')
        else: out.append(clean(s))
    i+=1
flush()

# trim long pasted terminal logs inside fences (documents and code kept whole)
def loglike(b):
    head='\n'.join(b[:6])
    hits=sum(1 for x in b if re.search(r'(\bPS [A-Z]:|npm (error|warn|ERR)|^\s*at |✓|✔|✖|❯|\berror\b.*(@typescript|no-|import/)|\[main |\bpassing\b|\bfailing\b|^> |^\s*\d+:\d+\s+(error|warning)|\|\s+[\d.]+ \||\[(Info|Error|Warn|Trace)|^\+|^-|@@ |diff --git|^\s*(modified|new file|deleted):|\d+ms|[A-Z]:\\\\|\$ |^\s*\d+ [-|]|at .*:\d+:\d+)',x))
    if sum(1 for x in b if re.search(r'[├└]──',x))>0.5*len(b): return True
    if sum(1 for x in b if re.match(r'^> [\w@/-]+@\d|^=== .* ===$|^remote: |^(Receiving|Resolving) |^HEAD is now|npm warn|^→ ',x))>=5: return True
    return hits>=0.25*len(b) or re.search(r'PS [A-Z]:\\|Executing task|^> [\w@/-]+@\d',head,re.M)
res=[];k=0;inown=False
while k<len(out):
    ln=out[k]
    if ln.startswith('\n### OWNER'): inown=True
    elif ln.startswith('@@ COPILOT'): inown=False
    fm=re.search(r'(`{3,})(\w*)\s*$',ln)
    if fm and (ln.strip().startswith('```') or ln.startswith('\n### OWNER')):
        e=k+1
        while e<len(out) and out[e].strip()!=fm.group(1) and not out[e].startswith('@@ COPILOT') and not out[e].startswith('\n### OWNER'): e+=1
        b=out[k+1:e]
        if inown and len(b)>30 and re.match(r'^# .*(Conversation Summary|Dev Day|Summary|SUMMARIZED)',b[0]) and any('Turn ' in x for x in b):
            res.append(ln);res.append(f'   [... pasted daily summary: "{b[0][2:80]}", {len(b)} lines, omitted; raw day read separately ...]');k=e
            if k<len(out) and out[k].strip()==fm.group(1): res.append(out[k]);k+=1
            continue
        if len(b)>18 and not b[0].startswith('# ') and any(x.strip() for x in b) and loglike(b):
            b=[x[:260] for x in b if x.strip()]
            st=[x for x in b if re.match(r'^\s?(M|A|D|R|\?\?|MM|AM)\s+\S',x)]
            if len(st)>6:
                keep=set(st[:2]); b=[x for x in b if x not in st or x in keep]+[f'   [{len(st)} git status lines folded]']
        if len(b)>18 and not b[0].startswith('# ') and loglike(b):
            res.append(ln);res+=b[:6];res.append(f'   [... {len(b)-16} log lines trimmed ...]');res+=b[-10:]
            k=e
            if k<len(out) and out[k].strip()==fm.group(1): res.append(out[k]);k+=1
            continue
        res.append(ln);res+=b;k=e
        if k<len(out) and out[k].strip()==fm.group(1): res.append(out[k]);k+=1
        continue
    res.append(ln);k+=1
# a long line already seen in this file (re-sent prompt, quoted reply): keep its start only
seen=set();r2=[];own=False
for ln in res:
    if ln.startswith('\n### OWNER'): own=True
    elif ln.startswith('@@ COPILOT'): own=False
    k=re.sub(r'^(\n### OWNER L\d+: |[>\s]+)','',ln).strip()
    if len(k)>220:
        if own and k in seen: r2.append(ln[:ln.find(k[:20])+70]+' ...[repeat, seen above]'); continue
        seen.add(k)
    r2.append(ln)
res=r2
# agent turns: talk between tool calls is cut short, closing words stay whole; long code is cut in both
def agent_turn(t):
    last=max([i for i,x in enumerate(t) if x.startswith('  ~ ')],default=-1)
    o=[];i=0
    while i<len(t):
        x=t[i]
        if x.lstrip().startswith('```') and i>0:
            j=i+1
            while j<len(t) and not t[j].lstrip().startswith('```'): j+=1
            b=t[i+1:j]; keep=(1 if i<last else 14)
            if len(b)>keep+4: b=b[:keep]+[f'   [... {len(b)-keep} code lines ...]']
            o+=[x]+b+(['```'] if j<len(t) else []); i=j+1; continue
        if i<last and not x.startswith('  ~ ') and not x.startswith('@@'):
            if re.match(r"^(Now |OK,? |Good[,!.]? |Great[,!.]? |Perfect[,!.]? |Excellent[,!.]? )*(let me|let's|I'll|I need to|now I|checking|I can see)\b",x,re.I) and len(x)<260: i+=1; continue
            if len(x)>170: x=x[:150]+' ...'
        o.append(x); i+=1
    # short talk between two tool lines: first line and last two are enough; a real report (heading, or over 25 lines) stays whole
    c=[];blk=[]
    def put():
        if len(blk)>4 and len(blk)<=25 and not any(re.match(r'^#{1,3} ',y) for y in blk): c.extend([blk[0],f'  [+{len(blk)-3}]']+blk[-2:])
        else: c.extend(blk)
        blk.clear()
    lt=max([k for k,x in enumerate(o) if x.startswith('  ~ ')],default=-1)
    for k,x in enumerate(o):
        if k<lt and not x.startswith('  ~ ') and not x.startswith('@@'): blk.append(x)
        else: put(); c.append(x)
    put(); o=c
    # join tool lines left side by side
    q=[]
    for x in o:
        if x.startswith('  ~ ') and q and q[-1].startswith('  ~ ') and len(q[-1])<400: q[-1]+=' || '+x[4:]
        else: q.append(x)
    return q
r3=[];cur=None
for ln in res:
    for x in ln.split('\n'):
        if x.startswith('@@ COPILOT'):
            if cur: r3+=agent_turn(cur)
            cur=[x]
        elif x.startswith('### OWNER'):
            if cur: r3+=agent_turn(cur)
            cur=None; r3.append(x)
        elif cur is not None: cur.append(x)
        else: r3.append(x)
if cur: r3+=agent_turn(cur)
res=r3
txt='\n'.join(res)
txt=re.sub(r'([⎯─━═\-=_*])\1{12,}',lambda m:m.group(1)*8,txt)
txt=re.sub(r'\n{3,}','\n\n',txt)
open(dst,'w',encoding='utf-8').write(txt)
print(os.path.basename(src),os.path.getsize(src),len(txt.encode()))
