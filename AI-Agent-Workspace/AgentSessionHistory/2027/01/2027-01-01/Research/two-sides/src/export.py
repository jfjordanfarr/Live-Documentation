"""Takes the examples of the page out of the histories and writes them as one JSON: places and who stood in them, ways and doors, orders and circles."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
from t_hole import hood, fits
from t_order import knots
import networkx as nx, collections, math
MAPS = {}
def M(n): return MAPS.setdefault(n, Map(n))
def when(m, k, files, what):
    """the change between the days k-1 and k that did it: the one that touched most of these files"""
    lo = m.days[k - 1][0] if k else 0; c = [(sum(f in q[w] for w in what for f in files), q) for q in m.moments if lo < q['at'] <= m.days[k][0]]
    c = [x for x in c if x[0]]
    if not c: return None
    q = max(c, key=lambda x: x[0])[1]; return dict(date=day(q['at']), words=q['words'])
def hole(n, old, new, others=6):
    m = M(n); at = {p: i for i, p in enumerate(m.paths)}; F = [x for x in fits(m)]
    k, g, c, fit, cov, d, _, _ = next(x for x in F if m.paths[x[1]] == old and m.paths[x[2]] == new if x[2] is not None)
    now = {x[1]: x[2] for x in F if x[0] == k and x[2] is not None}; H0, H1 = hood(m.snap[k - 1]), hood(m.snap[k])
    ring = sorted(H0[g], key=lambda x: (x[0], m.paths[x[1]])); tr = [(x[0], now.get(x[1], x[1])) for x in ring]
    came = [f for f in m.snap[k][0] - m.snap[k - 1][0] if len(H1.get(f, ()))]; came.sort(key=lambda f: -len(H1[f])); pick = [c] + [f for f in came if f != c][:others]
    keys = [dict(path=m.paths[f], teeth=[i for i, x in enumerate(tr) if x in H1[f]], extra=len(H1[f] - set(tr))) for f in pick]
    born = m.born.get(g); first = m.moments[born]['at'] if born is not None else m.days[0][0]
    life = []
    for j, sn in enumerate(m.snap):
        f = g if j < k else c; life.append([day(m.days[j][0]), len(hood(sn).get(f, ()))] if f in sn[0] else None)
    a = next(i for i, v in enumerate(life) if v); life = [v or [day(m.days[a + i][0]), 0] for i, v in enumerate(life[a:])]
    o = dict(project=n, life=life, turn=k - a, month=m.days[k][1], gone=old, born=day(first), came=len(came), ring=[[x[0], m.paths[x[1]]] for x in ring], keys=keys, fit=round(fit, 2), change=when(m, k, [g, c], ('came', 'left')))
    print(n, old, '->', new, 'teeth', len(keys[0]['teeth']), 'of', len(ring), 'extra', keys[0]['extra'], o['change'], 'others', [(x['path'], len(x['teeth']), x['extra']) for x in keys[1:]]); return o
def ways(n, A, B, pick=None, note=None):
    m = M(n); a, b = m.houses.index(A), m.houses.index(B); iv = {}; cur = {}
    for k, (al, us) in enumerate(m.snap):
        w = {(x, y) for x, v in us.items() if m.house[x] == a for y in v if y in al and m.house[y] == b}
        for e in w - set(cur): cur[e] = k
        for e in set(cur) - w: iv.setdefault(e, []).append([cur.pop(e), k])
    for e, s in cur.items(): iv.setdefault(e, []).append([s, len(m.snap)])
    fs = sorted({f for e in iv for f in e}); ix = {f: i for i, f in enumerate(fs)}
    k = next((i for i, d in enumerate(m.days) if d[1] == pick), len(m.days) - 1)
    o = dict(project=n, a=A, b=B, days=[[day(t), nm] for t, nm in m.days], files=[m.paths[f] for f in fs], wires=[[ix[x], ix[y], s] for (x, y), s in iv.items()], pick=k, note=note)
    o['change'] = when(m, k, [x for (x, y), s in iv.items() if any(q[0] == k for q in s)], ('came', 'changed')) if pick else None
    print(n, A, B, 'wires ever', len(iv), o['change']); return o
def order(n, k, user, used, said):
    m = M(n); al, us = m.snap[k]; at = {p: i for i, p in enumerate(m.paths)}; e = (at[user], at[used])
    w = {(a, b) for a, v in us.items() for b in v if b in al and a != b}; K = next(set(c) for c in knots(list(w)) if e[0] in c and e[1] in c)
    sub = [x for x in w if x[0] in K and x[1] in K]; g = nx.DiGraph([x for x in sub if x != e]); g.add_nodes_from(K); c = nx.condensation(g)
    # an order in which each stands after what it uses; the piece the one wire leaves from comes first where it can
    topo = list(nx.lexicographical_topological_sort(c.reverse(), key=lambda q: (-len(c.nodes[q]['members']), min(m.paths[f] for f in c.nodes[q]['members']))))
    groups = [sorted(c.nodes[q]['members'], key=lambda f: m.paths[f]) for q in topo]; fs = [f for G in groups for f in G]; ix = {f: i for i, f in enumerate(fs)}
    series = []
    for j, (al2, us2) in enumerate(m.snap):
        ks = knots([(a, b) for a, v in us2.items() for b in v if b in al2 and a != b]); series.append([day(m.days[j][0]), max([len(c) for c in ks if e[0] in c or e[1] in c], default=0), len(al2)])
    o = dict(project=n, month=m.days[k][1], k=k, files=[m.paths[f] for f in fs], groups=[len(G) for G in groups], wires=[[ix[a], ix[b]] for a, b in sub if (a, b) != e], one=[ix[e[0]], ix[e[1]]], series=series, change=None)
    for q in m.moments:
        if m.days[k - 1][0] < q['at'] <= m.days[k][0] and e[0] in q['changed'] + q['came'] and o['change'] is None and said in q['words']: o['change'] = dict(date=day(q['at']), words=q['words'])
    print(n, user, '->', used, 'knot', len(K), 'without the wire', sorted(map(len, groups), reverse=True)[:6], o['change'], 'files', [m.paths[f].split('/')[-1] for G in groups if len(G) < 7 for f in G]); return o
if __name__ == "__main__":
    o = dict(hole=[hole('ripgrep', 'crates/core/args.rs', 'crates/core/flags/hiargs.rs'),
                   hole('dbatools', 'tests/constants.ps1', 'private/testing/Get-TestConfig.ps1'),
                   hole('libuv', 'include/uv-private/ngx-queue.h', 'src/queue.h'),
                   hole('prometheus', 'tsdb/tsdbutil/chunks.go', 'tsdb/chunks/samples.go')],
             ways=[ways('prometheus', 'workshop', 'discovery', 'January 2026'), ways('nvda', 'braille-displays', 'braille', 'July 2026'), ways('libuv', 'tests', 'header'), ways('samtools', 'samtools', 'htslib', note='198 × #include htslib/…')],
             order=[order('commons-lang', 187, 'src/main/java/org/apache/commons/lang3/builder/ToStringStyle.java', 'src/main/java/org/apache/commons/lang3/StringEscapeUtils.java', 'LANG-1395'),
                    order('samtools', 206, 'samtools/sam_opts.c', 'samtools/bamtk.c', '@PG'),
                    order('grape', 77, 'lib/grape/dsl/settings.rb', 'lib/grape/api.rb', '#1665')])
    json.dump(o, open(f"{HERE}/data/_page.json", 'w'), separators=(',', ':')); print(os.path.getsize(f"{HERE}/data/_page.json"))
