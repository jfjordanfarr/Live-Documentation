"""Dowker 1952: take changes as groups of files, or files as groups of changes; both spaces have the same pieces and the same holes.
Checks it on real histories and asks whether a real history has other holes than one dealt anew. Betti numbers over GF(2), small complexes only."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
from t_time import table
from itertools import combinations
def rank2(cols):
    """rank over GF(2) of a matrix given as sets of rows"""
    low = {}; r = 0
    for c in cols:
        c = set(c)
        while c:
            p = max(c)
            if p in low: c ^= low[p]
            else: low[p] = c; r += 1; break
    return r
def betti(groups):
    """pieces and rings of the space whose bodies are all subsets of the groups"""
    S = [set(), set(), set()]
    for g in groups:
        g = sorted(g)
        for k in (1, 2, 3):
            for s in combinations(g, k): S[k - 1].add(s)
    ix = [{s: i for i, s in enumerate(sorted(x))} for x in S]
    r1 = rank2([[ix[0][(a,)], ix[0][(b,)]] for a, b in sorted(S[1])]); r2 = rank2([[ix[1][e] for e in combinations(t, 2)] for t in sorted(S[2])])
    return len(S[0]) - r1, len(S[1]) - r1 - r2
if __name__ == "__main__":
    rng = np.random.default_rng(5)
    for n in sys.argv[1:] or ['ripgrep', 'requests', 'online-boutique', 'grape', 'tsqlt', 'bedtools']:
        m = Map(n); M, at = table(m, big=8); M = M[-250:]; X = M.tocoo()
        def both(r, c):
            A = {}; B = {}
            for i, j in zip(r, c): A.setdefault(i, set()).add(j); B.setdefault(j, set()).add(i)
            B = {k: v for k, v in B.items()}
            return betti(A.values()), (betti(B.values()) if max(map(len, B.values())) <= 45 else None)
        real = both(X.row, X.col); sh = [both(X.row, rng.permutation(X.col))[0] for _ in range(5)]
        print(f"{n:16s} last 250 changes: files' space pieces {real[0][0]} rings {real[0][1]}; changes' space {real[1]}; dealt anew pieces {np.mean([x[0] for x in sh]):.0f} rings {np.mean([x[1] for x in sh]):.0f}", flush=True)
