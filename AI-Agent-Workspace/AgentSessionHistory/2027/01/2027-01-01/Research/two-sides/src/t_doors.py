"""Doors: between two buildings, the fewest files that hold every wire is exactly the most wires that share no end (Koenig 1931).
Counts wires and doors for every pair of buildings, against the whole graph rewired with the same degrees."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
from t_order import rewire
import networkx as nx, collections
def doors(w):
    """w: wires (user, used) from one building to another. Returns the cover (files), and a largest set of wires that share no end."""
    g = nx.Graph(); U = {('u', a) for a, _ in w}; g.add_nodes_from(U); g.add_edges_from((('u', a), ('v', b)) for a, b in w)
    mt, cover = {}, set()
    for c in nx.connected_components(g):
        h = g.subgraph(c); top = [x for x in c if x[0] == 'u']
        q = nx.bipartite.hopcroft_karp_matching(h, top); mt.update(q); cover |= nx.bipartite.to_vertex_cover(h, q, top)
    sep = [(a[1], b[1]) for a, b in mt.items() if a[0] == 'u']
    assert len(sep) == len(cover)
    return [c[1] for c in cover], sep
def pairs(m, w):
    q = collections.defaultdict(list)
    for a, b in w:
        if m.house[a] != m.house[b]: q[m.house[a], m.house[b]].append((a, b))
    return q
if __name__ == "__main__":
    for n in (sys.argv[1:] or ALL):
        m = Map(n); real = pairs(m, m.wires); k = [(len(w), len(doors(w)[0]), p) for p, w in real.items()]
        big = [x for x in k if x[0] >= 10]
        rw = [(len(w), len(doors(w)[0])) for w in pairs(m, rewire(m.wires, m.n, 3)).values()]; rb = [x for x in rw if x[0] >= 10]
        r = lambda v: sum(x[1] for x in v) / max(1, sum(x[0] for x in v))
        # the expected doors for a pair with that many wires, read off the rewired graph
        print(f"{n:16s} pairs {len(k):3d} with 10+ wires {len(big):3d}; doors for each wire {r(big):.2f}; rewired {len(rb):3d} pairs {r(rb):.2f}")
        for w, d, p in sorted(big, reverse=True)[:4]:
            c, s = doors(real[p]); cnt = collections.Counter(); 
            for a, b in real[p]: cnt[a] += a in c; cnt[b] += b in c
            print("     ", m.houses[p[0]], "->", m.houses[p[1]], w, "wires", d, "doors:", ", ".join(f"{m.paths[f]} ({x})" for f, x in cnt.most_common(4)))
