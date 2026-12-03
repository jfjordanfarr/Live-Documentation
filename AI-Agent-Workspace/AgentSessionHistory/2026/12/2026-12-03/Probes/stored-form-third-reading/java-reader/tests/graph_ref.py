#!/usr/bin/env python3
"""An independent reading of sections 4.3.1 and 5: the graph from a text form, compared with a graph JSON."""
import json, re, sys

def pdecode(p):
    b = bytearray(); i = 0; raw = p.encode('utf-8')
    while i < len(raw):
        if raw[i] == 0x25:
            h = raw[i+1:i+3].decode('latin-1')
            if len(h) < 2 or not re.fullmatch(r'[0-9A-Fa-f]{2}', h): return p
            b.append(int(h, 16)); i += 3
        else:
            b.append(raw[i]); i += 1
    try: return bytes(b).decode('utf-8')
    except UnicodeDecodeError: return p

def normalize(s):
    keep = []
    for seg in s.split('/'):
        if seg in ('', '.'): continue
        if seg == '..' and keep and keep[-1] != '..': keep.pop(); continue
        keep.append(seg)
    return ('/' if s.startswith('/') else '') + '/'.join(keep)

def names(link, d, root, base, ext):
    h = link.find('#'); frag = None
    if h >= 0:
        rest = link[h+1:]; h2 = rest.find('#')
        frag = rest if h2 < 0 else rest[:h2]
        if frag == '': frag = None
    p = link if h < 0 else link[:h]
    q = p.find('?')
    if q >= 0: p = p[:q]
    p = pdecode(p)
    if re.match(r'[A-Za-z]+://', p): return None, None
    if p == '': resolved = d
    else:
        folder = d[:d.rfind('/')] if '/' in d else '.'
        resolved = normalize(folder + '/' + p)
    if resolved.startswith('../') or resolved.startswith('/'): return None, None
    pre = '/'.join(x for x in (normalize(root), normalize(base)) if x)
    pre = pre + '/' if pre else ''
    if not resolved.startswith(pre): return None, None
    rest = resolved[len(pre):]
    if not rest.lower().endswith(ext.lower()): return None, None
    name = rest[:len(rest) - len(ext)]
    if name == '': return None, None
    return name, frag

def graph(text):
    lines = [json.loads(l) for l in text.split('\n') if l]
    root, base, ext = lines[1][2:5]
    files = {}; order = []
    for l in lines:
        if l[0] is None: continue
        p, kind = l[0], l[1]
        if kind == 'file': files[p] = {'deps': [], 'syms': []}; order.append(p)
        elif kind == 'dependency': files[p]['deps'].append(l[2])
        elif kind == 'symbol': files[p]['syms'].append(l[2])
    order.sort(key=lambda s: s.encode('utf-8'))
    scanned = set(order)
    def doc(p): return '/'.join(x for x in (root, base) if x) + ('/' if (root or base) else '') + p + ext
    out = {}
    for p in order:
        f = files[p]; d = doc(p); edges = []; docs = []
        def target(link):
            n, a = names(link, d, root, base, ext)
            return (n, a) if n in scanned else (None, None)
        for dep in f['deps']:
            q = dep['qualifiers']
            e = {'kind': 're-export' if 're-export' in q else 'import', 'label': dep['label']}
            if 'link' in dep:
                e['link'] = dep['link']; t, a = target(dep['link'])
                if t is not None:
                    e['to'] = t
                    if a is not None: e['toSymbol'] = a
            if 'type-only' in q: e['typeOnly'] = True
            b = [x for x in q if x in ('contract', 'configuration')]
            if b: e['basis'] = b[0]
            edges.append(e)
        kinds = {'Returns': 'returns', 'Extends': 'extends', 'Implements': 'implements', 'Constraints': 'constraint', 'Parameters': 'parameter'}
        for s in f['syms']:
            for ref in s['references']:
                groups = [(prm['name'], prm['types']) for prm in ref['parameters']] if ref['role'] == 'Parameters' else [(None, ref['types'])]
                for pname, types in groups:
                    for ty in types:
                        if 'link' not in ty: continue
                        e = {'kind': kinds[ref['role']], 'label': ty['name'], 'link': ty['link']}
                        t, a = target(ty['link'])
                        if t is not None:
                            e['to'] = t
                            if a is not None: e['toSymbol'] = a
                        if 'slug' in s: e['from'] = s['slug']
                        if pname is not None: e['parameter'] = pname
                        edges.append(e)
            for dr in s['documentation']:
                if 'link' not in dr: continue
                t, a = target(dr['link'])
                if t is None: continue
                it = {'label': dr['name'], 'link': dr['link'], 'to': t}
                if 'element' in dr: it['element'] = dr['element']
                if a is not None: it['toSymbol'] = a
                if 'slug' in s: it['from'] = s['slug']
                docs.append(it)
        outb = sorted({e['to'] for e in edges if 'to' in e and e['to'] != p}, key=lambda s: s.encode('utf-8'))
        out[p] = {'path': p, 'document': d, 'edges': edges, 'outbound': outb, 'docs': docs}
    for p in order:
        o = out[p]
        o["inbound"] = [q for q in order if p in out[q]["outbound"]]
        o["db"] = [q for q in order if q != p and any(it["to"] == p for it in out[q]["docs"])]
    for p in order:
        o = out[p]
        if o["docs"]: o["documentation"] = o["docs"]
        if o["db"]: o["documentedBy"] = o["db"]
        del o["docs"], o["db"]
    return {'files': [out[p] for p in order]}

if __name__ == '__main__':
    bad = 0
    for i in range(1, len(sys.argv), 2):
        want = graph(open(sys.argv[i], encoding='utf-8', newline='').read())
        got = json.load(open(sys.argv[i + 1], encoding='utf-8'))
        if want != got:
            bad += 1
            print('DIFFER', sys.argv[i])
            for a, b in zip(want['files'], got['files']):
                if a != b: print(' want', json.dumps(a, ensure_ascii=False)[:600]); print(' got ', json.dumps(b, ensure_ascii=False)[:600]); break
    print('compared', (len(sys.argv) - 1) // 2, 'differ', bad)
