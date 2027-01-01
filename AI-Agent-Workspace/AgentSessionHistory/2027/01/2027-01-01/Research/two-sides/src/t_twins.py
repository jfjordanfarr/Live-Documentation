"""A file is what stands round it. Two files are twins when the same files use them and they use the same files: swap them and nothing on the map changes.
Counts near twins that have no wire between them, against the same graph rewired; then asks whether twins change together more than chance."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
from t_order import rewire
import collections, math
def near(w, n, least=4, close=0.6):
    U = collections.defaultdict(set); B = collections.defaultdict(set)
    for a, b in w: U[a].add(b); B[b].add(a)
    hood = {f: {('uses', x) for x in U[f]} | {('by', x) for x in B[f]} for f in set(U) | set(B)}
    idx = collections.defaultdict(list)
    for f, h in hood.items():
        if len(h) >= least:
            for x in h: idx[x].append(f)
    wt = {x: 1 / math.log2(2 + len(v)) for x, v in idx.items()}   # a neighbour everybody has says little
    size = {f: sum(wt.get(x, 0) for x in hood[f]) for f in hood if len(hood[f]) >= least}
    both = collections.Counter()
    for x, v in idx.items():
        if len(v) > 400: continue
        for i in range(len(v)):
            for j in range(i): both[(v[j], v[i]) if v[j] < v[i] else (v[i], v[j])] += wt[x]
    out = []
    for (a, b), s in both.items():
        sim = s / (size[a] + size[b] - s)
        if sim >= close and b not in U[a] and a not in U[b]: out.append((sim, a, b, len(hood[a] & hood[b]), s))
    return sorted(out, reverse=True), hood
def rate(m):
    """for each file the changes that touched it while both were there; changes of more than 60 files say nothing"""
    t = collections.defaultdict(set)
    for k, q in enumerate(m.moments):
        v = q['came'] + q['changed']
        if len(v) <= 60:
            for f in v: t[f].add(k)
    return t
if __name__ == "__main__":
    for n in (sys.argv[1:] or ALL):
        m = Map(n); tw, hood = near(m.wires, m.n); rw = near(rewire(m.wires, m.n, 3), m.n)[0]; t = rate(m)
        far = [x for x in tw if x[4] >= 0]
        j = [len(t[a] & t[b]) / len(t[a] | t[b]) for _, a, b, *_ in tw if t[a] | t[b]]
        print(f"{n:16s} twins without a wire {len(tw):5d} in {len({f for x in tw for f in x[1:3]}):5d} files; rewired {len(rw)}; share of their changes they make together {np.mean(j) if j else 0:.2f}")
        # families
        import networkx as nx
        g = nx.Graph([(a, b) for _, a, b, *_ in tw]); fam = sorted(nx.connected_components(g), key=len, reverse=True)
        best = sorted(((s * k, a, b, s, k) for s, a, b, k, w in tw), reverse=True)
        seen = set()
        for _, a, b, s, k in best:
            if a in seen or b in seen: continue
            seen |= {a, b}
            print(f"      {s:.2f} shares {k:3d}  {m.paths[a]}  |  {m.paths[b]}   together {len(t[a]&t[b])} of {len(t[a])}/{len(t[b])}")
            if len(seen) >= 12: break
