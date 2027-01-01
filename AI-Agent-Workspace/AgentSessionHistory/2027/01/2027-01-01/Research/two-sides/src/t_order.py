"""Two orders of the same files: by birth and by need. Share of wires that run from the newer file to the older, against the same files with their births dealt anew;
the knots (files that need each other in a circle), when each closed, and how many a rewired graph with the same degrees has."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
import networkx as nx, collections, random
rng = np.random.default_rng(1)
def rewire(w, n, rounds=5):
    w = np.array(w); a = w[:, 0].copy(); b = w[:, 1].copy(); have = set(zip(a.tolist(), b.tolist())); m = len(a)
    for _ in range(rounds * m):
        i, j = rng.integers(m), rng.integers(m)
        if a[i] == b[j] or a[j] == b[i] or (a[i], b[j]) in have or (a[j], b[i]) in have: continue
        have -= {(a[i], b[i]), (a[j], b[j])}; b[i], b[j] = b[j], b[i]; have |= {(a[i], b[i]), (a[j], b[j])}
    return list(zip(a.tolist(), b.tolist()))
def knots(w): 
    g = nx.DiGraph(w); return sorted((c for c in nx.strongly_connected_components(g) if len(c) > 1), key=len, reverse=True)
if __name__ == "__main__":
    print("project          wires  new>old same old>new | dealt anew new>old | knots files-in largest | rewired knots files-in largest")
    for n in (sys.argv[1:] or ALL):
        m = Map(n); b = m.born; w = [(x, y) for x, y in m.wires if x in b and y in b]
        s = np.array([np.sign(b[x] - b[y]) for x, y in w]); files = list({x for e in w for x in e}); sh = []
        for _ in range(50):
            p = dict(zip(files, rng.permutation([b[f] for f in files]))); t = [np.sign(p[x] - p[y]) for x, y in w]; sh.append(np.mean(np.array(t) > 0))
        k = knots(m.wires); rk = []
        for _ in range(1 if len(w) > 20000 else 5): rk.append(knots(rewire(m.wires, m.n, 3)))
        print(f"{n:16s} {len(w):6d} {np.mean(s>0):6.2f} {np.mean(s==0):5.2f} {np.mean(s<0):6.2f}  | {np.mean(sh):.2f} ± {np.std(sh):.3f} | {len(k):4d} {sum(map(len,k)):5d} {len(k[0]) if k else 0:5d} | {np.mean([len(r) for r in rk]):.1f} {np.mean([sum(map(len,r)) for r in rk]):.0f} {np.mean([len(r[0]) if r else 0 for r in rk]):.0f}", flush=True)
