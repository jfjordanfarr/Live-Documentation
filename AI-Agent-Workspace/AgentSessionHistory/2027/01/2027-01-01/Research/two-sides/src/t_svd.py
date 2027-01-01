"""The table of changes by files has one set of strengths, read by rows or by columns: each place that moves as one has one rhythm.
How many strengths stand above those of the same table dealt anew, and what the first ones are."""
import sys; sys.path.insert(0, sys.path[0]); from lib import *
from t_time import table
from scipy import sparse
if __name__ == "__main__":
    rng = np.random.default_rng(2)
    for n in sys.argv[1:] or ['ripgrep', 'libuv', 'nvda', 'requests', 'prometheus', 'samtools', 'commons-lang', 'online-boutique']:
        m = Map(n); M, at = table(m, 40); cnt = np.asarray(M.sum(0)).ravel(); files = np.where(cnt >= 4)[0]; X = M[:, files].tocsr()
        def norm(X):
            r = np.asarray(X.sum(1)).ravel(); c = np.asarray(X.sum(0)).ravel(); r[r == 0] = 1; c[c == 0] = 1
            return sparse.diags(1 / np.sqrt(r)) @ X @ sparse.diags(1 / np.sqrt(c))
        k = min(60, min(X.shape) - 1); U, s, V = sparse.linalg.svds(norm(X).tocsc(), k); o = np.argsort(-s); s, U, V = s[o], U[:, o], V[o]
        c = X.tocoo(); Z = sparse.csr_matrix((np.ones(c.nnz), (c.row, rng.permutation(c.col))), X.shape); z = np.sort(sparse.linalg.svds(norm(Z).tocsc(), k, return_singular_vectors=False))[::-1]
        print(f"{n:16s} {X.shape[0]} changes, {len(files)} files: strengths above dealt anew {int((s[1:] > z[1]).sum())} of {k-1}; first {np.round(s[1:6],2)} dealt {np.round(z[1:3],2)}")
        for j in range(1, 6):
            v = V[j] * (1 if abs(V[j].max()) > abs(V[j].min()) else -1); u = U[:, j] * (1 if abs(V[j].max()) > abs(V[j].min()) else -1)
            top = files[np.argsort(-v)[:5]]; w = np.argsort(-u)[:12]; ds = sorted(at[i]['at'] for i in w)
            print("     ", ", ".join(m.paths[f] for f in top), '|', day(ds[0]), '..', day(ds[-1]), '|', at[w[0]]['words'][:50])
