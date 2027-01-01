"""Can the wires be read off from the changes alone? Every pair of files that were ever changed four times or more: how far beyond chance they change together
(hypergeometric, changes of over 40 files left out), and how well that alone tells which pairs are wired. Then what each side has and the other has not."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
import collections, math
from scipy.stats import hypergeom, rankdata
from scipy import sparse
def table(m, big=40, least=4):
    row, col = [], []; k = 0; at = []
    for q in m.moments:
        v = [f for f in set(q['came'] + q['changed']) if f in m.alive]
        if 2 <= len(v) <= big:
            row += [k] * len(v); col += v; at.append(q); k += 1
    M = sparse.csr_matrix((np.ones(len(row)), (row, col)), (k, m.n)); return M, at
def scores(M, files, K=None):
    X = M[:, files]; C = (X.T @ X).toarray(); N = X.shape[0]; d = C.diagonal().copy()
    return C, d, N
if __name__ == "__main__":
    print("project          files  pairs wired | tells a wired pair from another (0.5 is chance) all, among those not in one folder | dealt anew")
    for n in (sys.argv[1:] or [x for x in ALL if x != 't3code']):
        m = Map(n); M, at = table(m); cnt = np.asarray(M.sum(0)).ravel(); files = np.where(cnt >= 4)[0]
        C, d, N = scores(M, files); iu = np.triu_indices(len(files), 1)
        W = np.zeros((m.n, m.n), bool)
        for a, b in m.wires: W[a, b] = W[b, a] = True
        y = W[np.ix_(files, files)][iu]; E = np.outer(d, d) / N
        s = (C - E) / np.sqrt(E + .5)
        fold = np.array([m.paths[f].rsplit('/', 1)[0] for f in files]); same = (fold[:, None] == fold[None, :])[iu]
        def auc(s, y):
            r = rankdata(s); p = y.sum(); q = len(y) - p
            return (r[y].sum() - p * (p + 1) / 2) / (p * q) if p and q else float('nan')
        # dealt anew: each file keeps how often, each change keeps how many
        rng = np.random.default_rng(3); X = M[:, files].tocoo(); col = rng.permutation(X.col); Z = sparse.csr_matrix((np.ones(len(col)), (X.row, col)), X.shape); Z.data[:] = 1; CZ = (Z.T @ Z).toarray(); sz = (CZ - E) / np.sqrt(E + .5)
        v = s[iu]; print(f"{n:16s} {len(files):5d} {y.sum():6d} | {auc(v, y):.2f}  {auc(v[~same], y[~same]):.2f} | {auc(sz[iu], y):.2f}", flush=True)
