"""The one wire that closed it: for every day, each new wire inside a knot, and how many files get their place in the order back when that one wire is taken away."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
from t_order import knots
import networkx as nx
if __name__ == "__main__":
    ev = []
    for n in (sys.argv[1:] or ALL):
        m = Map(n); pw = set(); size = 0; line = []
        for k, (al, us) in enumerate(m.snap):
            w = {(a, b) for a, v in us.items() for b in v if b in al and a != b}; was = {f for c in knots(list(pw)) for f in c}; prev = m.snap[k - 1][0] if k else set()
            ks = knots(list(w)); line.append(len(ks[0]) if ks else 0)
            for K in ks:
                K = set(K); fell = [f for f in K if f in prev and f not in was]
                if len(fell) < 6: continue
                sub = [(a, b) for a, b in w if a in K and b in K]; new = [e for e in sub if e not in pw and e[0] in prev and e[1] in prev]
                best = (0, None)
                for e in new[:200]:
                    g = nx.DiGraph([x for x in sub if x != e]); free = K - {f for c in nx.strongly_connected_components(g) if len(c) > 1 for f in c}; c = len(free & set(fell))
                    if c > best[0]: best = (c, e)
                if best[0] >= 6: ev.append((best[0], n, k, m.days[k][1], best[1], len(K)))
            pw = w
    for c, n, k, d, e, K in sorted(ev, reverse=True)[:25]:
        m = Map(n) if 0 else None
        print(c, n, k, d, K, e, flush=True)
    json.dump([(c, n, k, d, list(map(int, e)), K) for c, n, k, d, e, K in ev], open(f"{HERE}/data/_onewire.json", 'w'))
