# rough.py <dirs>: the goods' own "smooth" yardstick (tune.ts: overtones and roughness; pairs struck within 0.35 s), put to real music too; and only to what is struck at once
from real import *
import warnings; warnings.filterwarnings("ignore")
OV = [1, .5, .33, .21, .13, .08]; pair = lambda f, a, g, b: (lambda s: min(a, b) * (math.exp(-3.5 * s * abs(g - f)) - math.exp(-5.75 * s * abs(g - f))))(.24 / (.021 * min(f, g) + 19)); MEMO = {}
raw = lambda p, q: sum(pair(440 * 2 ** ((p - 69) / 12) * (i + 1), a, 440 * 2 ** ((q - 69) / 12) * (j + 1), b) for i, a in enumerate(OV) for j, b in enumerate(OV))
TOP = max(raw(28 - d / 20, 28 + d / 20) for d in range(1, 40))
def R(p, q):
    k = (min(p, q), max(p, q)); MEMO.setdefault(k, None)
    if MEMO[k] is None: MEMO[k] = raw(*k) / TOP
    return MEMO[k]
def both(m):
    n = m["notes"][:3000]; r = t = r0 = t0 = 0
    for i, a in enumerate(n):
        for b in n[i+1:i+40]:
            d = b[0] - a[0]
            if d > .35: break
            w = a[2] * b[2]; v = R(int(a[1]), int(b[1])) * w; r += v; t += w
            if d < .03: r0 += v; t0 += w
    return r / (t or 1), r0 / (t0 or 1)
def one(p): m = read(p); return both(m) if m and len(m["notes"]) > 150 else None
if __name__ == "__main__":
    G = json.load(open(f"{ROOT}/data/picked.json"))
    with ProcessPoolExecutor(6) as ex:
        for k, v in G.items(): x = np.array([y for y in ex.map(one, [f"{ROOT}/data/pdmx-mid/" + x["path"][2:] for x in v[:50]]) if y]); print(f"{k:16s} within 0.35 s: middle {np.median(x[:,0]):.3f}, nine in ten under {np.percentile(x[:,0],90):.3f}; at once {np.median(x[:,1]):.3f}")
    for d in sys.argv[1:]: x = np.array([both(ours(f)) for f in sorted(glob.glob(f"{ROOT}/data/{d}/*.json"))]); print(f"{d:16s} within 0.35 s: middle {np.median(x[:,0]):.3f}; at once {np.median(x[:,1]):.3f}")
