import java.util.ArrayList;
import java.util.Arrays;

/** Unicode default full lower-case mapping (section 4.3.1 step 8), done here rather than by a library. */
final class Lower {
    static boolean cased(int c) { return Character.isLowerCase(c) || Character.isUpperCase(c) || Character.isTitleCase(c); }

    static boolean ignorable(int c) {
        switch (Character.getType(c)) {
            case Character.NON_SPACING_MARK: case Character.ENCLOSING_MARK: case Character.FORMAT:
            case Character.MODIFIER_LETTER: case Character.MODIFIER_SYMBOL: return true;
            default: break;
        }
        switch (c) { // Word_Break MidLetter, MidNumLet, Single_Quote
            case 0x27: case 0x2E: case 0x3A: case 0xB7: case 0x387: case 0x55F: case 0x5F4: case 0x2018: case 0x2019:
            case 0x2024: case 0x2027: case 0xFE13: case 0xFE52: case 0xFE55: case 0xFF07: case 0xFF0E: case 0xFF1A: return true;
            default: return false;
        }
    }

    /** casedBefore: whether the text is taken as preceded by a cased letter (for Final_Sigma). */
    static int[] full(int[] s, boolean casedBefore) {
        int[] out = new int[s.length * 2];
        int n = 0;
        for (int i = 0; i < s.length; i++) {
            int c = s[i];
            if (c == 0x130) { out[n++] = 0x69; out[n++] = 0x307; }
            else if (c == 0x3A3) out[n++] = finalSigma(s, i, casedBefore) ? 0x3C2 : 0x3C3;
            else out[n++] = Character.toLowerCase(c);
        }
        return Arrays.copyOf(out, n);
    }

    static boolean finalSigma(int[] s, int i, boolean casedBefore) {
        boolean before = false;
        int j = i - 1;
        while (true) {
            if (j < 0) { before = casedBefore; break; }
            if (cased(s[j])) { before = true; break; }
            if (!ignorable(s[j])) break;
            j--;
        }
        if (!before) return false;
        for (j = i + 1; j < s.length; j++) {
            if (cased(s[j])) return false;
            if (!ignorable(s[j])) break;
        }
        return true;
    }

    static boolean endsWith(int[] a, int[] e) {
        if (a.length < e.length) return false;
        for (int i = 0; i < e.length; i++) if (a[a.length - e.length + i] != e[i]) return false;
        return true;
    }
}

/** Polynomial hashes modulo 2^61-1. */
final class RH {
    static final long M = (1L << 61) - 1;

    static long mul(long a, long b) {
        long lo = a * b, hi = Math.multiplyHigh(a, b);
        long r = (lo & M) + ((lo >>> 61) | (hi << 3));
        r = (r & M) + (r >>> 61);
        return r >= M ? r - M : r;
    }

    static long add(long a, long b) { long r = a + b; return r >= M ? r - M : r; }

    static long sub(long a, long b) { long r = a - b; return r < 0 ? r + M : r; }

    static long pow(long b, long e) {
        long r = 1;
        while (e > 0) { if ((e & 1) != 0) r = mul(r, b); b = mul(b, b); e >>= 1; }
        return r;
    }

    static long ext(long h, long base, byte[] b, int from, int to) {
        for (int i = from; i < to; i++) h = add(mul(h, base), (b[i] & 0xff) + 1);
        return h;
    }
}

/**
 * The link rule of section 4.3.1, for one scan's location and paths.
 * resolve() answers in time proportional to the link (cached per link), not to the document path,
 * so that a file of long paths and many links cannot make the walk quadratic (section 6).
 * naiveName() is the rule as written, used where the fast form does not apply and to test it.
 */
final class LinkEngine {
    static int EXACT = 4096; // byte runs up to this long are compared exactly, longer by two hashes

    final byte[] root, base, ext;
    final byte[][] paths;
    final int n;
    final long B1, B2;
    // R: the segments of root and baseLayer
    final byte[] rj;
    final int m;
    final int[] rSegStart;
    final long[] rPH1, rPH2;
    final long rFull1, rFull2;
    // the extension
    final int extCps;
    final int[] E;
    final boolean altEqualsE;
    // paths: hashes, table, LCP tree
    final long[] pH1, pH2;
    final long[] tKey;
    final int[] tVal;
    final int tMask;
    final int[] tree; // segment tree of shared lengths (min)
    final int treeN;

    LinkEngine(byte[] root, byte[] base, byte[] ext, byte[][] paths, int[] shared) {
        this.root = root; this.base = base; this.ext = ext; this.paths = paths; this.n = paths.length;
        java.util.Random rnd;
        try { rnd = new java.security.SecureRandom(); } catch (Throwable t) { rnd = new java.util.Random(System.nanoTime()); }
        B1 = 256 + Math.floorMod(rnd.nextLong(), RH.M - 512);
        B2 = 256 + Math.floorMod(rnd.nextLong(), RH.M - 512);
        // R
        if (root.length > 0 && base.length > 0) {
            rj = new byte[root.length + 1 + base.length];
            System.arraycopy(root, 0, rj, 0, root.length);
            rj[root.length] = '/';
            System.arraycopy(base, 0, rj, root.length + 1, base.length);
        } else rj = root.length > 0 ? root : base;
        int segs = 0;
        if (rj.length > 0) { segs = 1; for (byte x : rj) if (x == '/') segs++; }
        m = segs;
        rSegStart = new int[m];
        rPH1 = new long[m];
        rPH2 = new long[m];
        long h1 = 0, h2 = 0;
        int si = 0;
        for (int i = 0; i <= rj.length; i++) {
            if (si < m && (i == 0 || rj[i - 1] == '/')) { rSegStart[si] = i; rPH1[si] = h1; rPH2[si] = h2; si++; }
            if (i < rj.length) { h1 = RH.add(RH.mul(h1, B1), (rj[i] & 0xff) + 1); h2 = RH.add(RH.mul(h2, B2), (rj[i] & 0xff) + 1); }
        }
        rFull1 = h1; rFull2 = h2;
        // extension
        int[] ec = Utf8.cps(ext, 0, ext.length);
        extCps = ec.length;
        E = Lower.full(ec, false);
        altEqualsE = Arrays.equals(E, Lower.full(ec, true));
        // paths
        pH1 = new long[n];
        pH2 = new long[n];
        int cap = 4;
        while (cap < 2L * n + 2) cap <<= 1;
        tKey = new long[cap];
        tVal = new int[cap];
        Arrays.fill(tVal, -1);
        tMask = cap - 1;
        for (int i = 0; i < n; i++) {
            byte[] p = paths[i];
            pH1[i] = RH.ext(0, B1, p, 0, p.length);
            pH2[i] = RH.ext(0, B2, p, 0, p.length);
            int s = slot(pH1[i]);
            while (tVal[s] >= 0) s = (s + 1) & tMask;
            tKey[s] = pH1[i];
            tVal[s] = i;
        }
        int tn = 1;
        while (tn < Math.max(1, n)) tn <<= 1;
        treeN = tn;
        tree = new int[2 * tn];
        Arrays.fill(tree, Integer.MAX_VALUE);
        for (int i = 1; i < n; i++) tree[tn + i] = shared[i];
        for (int i = tn - 1; i >= 1; i--) tree[i] = Math.min(tree[2 * i], tree[2 * i + 1]);
    }

    private int slot(long h) { return (int) (h ^ (h >>> 29)) & tMask; }

    /** Longest shared beginning of paths i and j, from the front-coded shares. */
    int lcp(int i, int j) {
        if (i == j) return paths[i].length;
        int lo = Math.min(i, j) + 1, hi = Math.max(i, j) + 1; // range [lo, hi)
        int r = Integer.MAX_VALUE;
        for (lo += treeN, hi += treeN; lo < hi; lo >>= 1, hi >>= 1) {
            if ((lo & 1) == 1) r = Math.min(r, tree[lo++]);
            if ((hi & 1) == 1) r = Math.min(r, tree[--hi]);
        }
        return r;
    }

    /** A link, read once. */
    static final class Info {
        byte[] link;
        byte[] anchor;
        boolean dead, emptyPath;
        int p, nS;
        byte[] S;
        int[] segS, segE;
        long[] hS1, hS2, hE1, hE2;
        boolean lastMatch;
        int lastCps, nameEnd;
        long hN1, hN2;
    }

    static int indexOf(byte[] b, int c, int from, int to) {
        for (int i = from; i < to; i++) if (b[i] == c) return i;
        return -1;
    }

    static int hexv(int c) {
        if (c >= '0' && c <= '9') return c - '0';
        if (c >= 'a' && c <= 'f') return c - 'a' + 10;
        if (c >= 'A' && c <= 'F') return c - 'A' + 10;
        return -1;
    }

    /** Step 3: percent-decoded, or as written when any % is bad or the bytes are not UTF-8. */
    static byte[] percentDecode(byte[] p) {
        byte[] out = new byte[p.length];
        int k = 0;
        for (int i = 0; i < p.length; i++) {
            if (p[i] == '%') {
                if (i + 2 >= p.length) return p;
                int a = hexv(p[i + 1]), b = hexv(p[i + 2]);
                if (a < 0 || b < 0) return p;
                out[k++] = (byte) (a * 16 + b);
                i += 2;
            } else out[k++] = p[i];
        }
        if (!Utf8.valid(out, 0, k)) return p;
        return Arrays.copyOf(out, k);
    }

    /** Step 4: ASCII letters then "://". */
    static boolean schemeSlashes(byte[] d) {
        int i = 0;
        while (i < d.length && Checks.letter(d[i])) i++;
        return i > 0 && i + 3 <= d.length && d[i] == ':' && d[i + 1] == '/' && d[i + 2] == '/';
    }

    static byte[] anchorOf(byte[] b, int off, int len) {
        int end = off + len, h = indexOf(b, '#', off, end);
        if (h < 0) return null;
        int fe = indexOf(b, '#', h + 1, end);
        if (fe < 0) fe = end;
        return fe > h + 1 ? Arrays.copyOfRange(b, h + 1, fe) : null;
    }

    static byte[] linkPath(byte[] b, int off, int len) {
        int end = off + len, h = indexOf(b, '#', off, end);
        int pe = h >= 0 ? h : end;
        int q = indexOf(b, '?', off, pe);
        if (q >= 0) pe = q;
        return percentDecode(Arrays.copyOfRange(b, off, pe));
    }

    Info parse(byte[] b, int off, int len) {
        Info li = new Info();
        li.link = Arrays.copyOfRange(b, off, off + len);
        li.anchor = anchorOf(b, off, len);
        byte[] d = linkPath(b, off, len);
        if (schemeSlashes(d)) { li.dead = true; return li; }
        if (d.length == 0) { li.emptyPath = true; return li; }
        // normalize the link alone: p leading "..", then normal segments
        ArrayList<int[]> st = new ArrayList<>();
        int p = 0, s = 0;
        for (int i = 0; i <= d.length; i++) {
            if (i == d.length || d[i] == '/') {
                int L = i - s;
                if (L == 0 || (L == 1 && d[s] == '.')) { /* dropped */ }
                else if (L == 2 && d[s] == '.' && d[s + 1] == '.') { if (!st.isEmpty()) st.remove(st.size() - 1); else p++; }
                else st.add(new int[] {s, i});
                s = i + 1;
            }
        }
        li.p = p;
        int nS = st.size();
        li.nS = nS;
        if (nS == 0) return li;
        int total = nS - 1;
        for (int[] x : st) total += x[1] - x[0];
        byte[] S = new byte[total];
        li.segS = new int[nS];
        li.segE = new int[nS];
        int w = 0;
        for (int i = 0; i < nS; i++) {
            if (i > 0) S[w++] = '/';
            int[] x = st.get(i);
            li.segS[i] = w;
            System.arraycopy(d, x[0], S, w, x[1] - x[0]);
            w += x[1] - x[0];
            li.segE[i] = w;
        }
        li.S = S;
        int lastStart = li.segS[nS - 1];
        int[] lc = Utf8.cps(S, lastStart, S.length - lastStart);
        li.lastCps = lc.length;
        li.lastMatch = Lower.endsWith(Lower.full(lc, false), E);
        li.nameEnd = -1;
        if (li.lastMatch && li.lastCps > extCps) {
            int keep = li.lastCps - extCps, i = lastStart, c = 0;
            while (true) {
                if (i < S.length && (S[i] & 0xC0) != 0x80) { if (c == keep) break; c++; }
                if (i >= S.length) break;
                i++;
            }
            li.nameEnd = i;
        }
        li.hS1 = new long[nS]; li.hS2 = new long[nS]; li.hE1 = new long[nS]; li.hE2 = new long[nS];
        long h1 = 0, h2 = 0;
        int seg = 0;
        for (int i = 0; i <= S.length; i++) {
            if (seg < nS && i == li.segS[seg]) { li.hS1[seg] = h1; li.hS2[seg] = h2; }
            if (seg < nS && i == li.segE[seg]) { li.hE1[seg] = h1; li.hE2[seg] = h2; seg++; }
            if (i == li.nameEnd) { li.hN1 = h1; li.hN2 = h2; }
            if (i < S.length) { h1 = RH.add(RH.mul(h1, B1), (S[i] & 0xff) + 1); h2 = RH.add(RH.mul(h2, B2), (S[i] & 0xff) + 1); }
        }
        return li;
    }

    // ---- the file a link sits in ----
    int cur = -1;
    byte[] path;
    int j;
    int[] bnd;
    long[] hA1, hA2;
    boolean selfMatch;
    int[] tCache;

    void beginFile(int fi) {
        cur = fi;
        path = paths[fi];
        int slashes = 0;
        for (byte x : path) if (x == '/') slashes++;
        j = slashes;
        bnd = new int[j + 1];
        hA1 = new long[j + 1];
        hA2 = new long[j + 1];
        long h1 = 0, h2 = 0;
        int t = 1;
        for (int i = 0; i < path.length; i++) {
            if (path[i] == '/') { bnd[t] = i; hA1[t] = h1; hA2[t] = h2; t++; }
            h1 = RH.add(RH.mul(h1, B1), (path[i] & 0xff) + 1);
            h2 = RH.add(RH.mul(h2, B2), (path[i] & 0xff) + 1);
        }
        // a link with an empty path names the file itself, when the extension still matches in context
        boolean pc = false;
        for (int i = path.length; i > 0; ) {
            int k = i - 1;
            while (k > 0 && (path[k] & 0xC0) == 0x80) k--;
            int c = Utf8.cps(path, k, i - k)[0];
            if (c == '/') break;
            if (Lower.cased(c)) { pc = true; break; }
            if (!Lower.ignorable(c)) break;
            i = k;
        }
        selfMatch = altEqualsE || !pc;
        tCache = null;
    }

    private boolean eq(byte[] a, int ao, byte[] b, int bo, int len) {
        return Arrays.equals(a, ao, ao + len, b, bo, bo + len);
    }

    /** The scanned file a link names, or -1 (section 4.3.1). */
    int resolve(Info li) {
        if (li.dead) return -1;
        if (li.emptyPath) return selfMatch ? cur : -1;
        long total = (long) m + j;
        if (li.p > total) return -1;
        int k = (int) (total - li.p);
        if (li.nS == 0) {
            if (k <= m) return -1;
            return tResult(k - m, li);
        }
        if (!li.lastMatch) return -1;
        if (li.lastCps <= extCps) return li.lastCps == extCps ? -1 : naive(li);
        if (k >= m) {
            int t = k - m;
            long h1, h2;
            int len;
            if (t == 0) { h1 = li.hN1; h2 = li.hN2; len = li.nameEnd; }
            else {
                h1 = RH.add(RH.mul(RH.add(RH.mul(hA1[t], B1), '/' + 1), RH.pow(B1, li.nameEnd)), li.hN1);
                h2 = RH.add(RH.mul(RH.add(RH.mul(hA2[t], B2), '/' + 1), RH.pow(B2, li.nameEnd)), li.hN2);
                len = bnd[t] + 1 + li.nameEnd;
            }
            for (int s = slot(h1); tVal[s] >= 0; s = (s + 1) & tMask) {
                int c = tVal[s];
                if (tKey[s] != h1 || pH2[c] != h2 || paths[c].length != len) continue;
                byte[] cp = paths[c];
                if (t == 0) { if (li.nameEnd <= EXACT && !eq(cp, 0, li.S, 0, li.nameEnd)) continue; }
                else {
                    if (lcp(cur, c) < bnd[t] || cp[bnd[t]] != '/') continue;
                    if (li.nameEnd <= EXACT && !eq(cp, bnd[t] + 1, li.S, 0, li.nameEnd)) continue;
                }
                return c;
            }
            return -1;
        }
        int q = m - k;
        if (li.nS <= q) return -1;
        int sLen = li.segE[q - 1], rOff = rSegStart[m - q], rLen = rj.length - rOff;
        if (sLen != rLen) return -1;
        if (sLen <= EXACT) { if (!eq(li.S, 0, rj, rOff, sLen)) return -1; }
        else {
            long r1 = RH.sub(rFull1, RH.mul(rPH1[m - q], RH.pow(B1, rLen)));
            long r2 = RH.sub(rFull2, RH.mul(rPH2[m - q], RH.pow(B2, rLen)));
            if (r1 != li.hE1[q - 1] || r2 != li.hE2[q - 1]) return -1;
        }
        int from = li.segS[q], len = li.nameEnd - from;
        long h1 = RH.sub(li.hN1, RH.mul(li.hS1[q], RH.pow(B1, len)));
        long h2 = RH.sub(li.hN2, RH.mul(li.hS2[q], RH.pow(B2, len)));
        for (int s = slot(h1); tVal[s] >= 0; s = (s + 1) & tMask) {
            int c = tVal[s];
            if (tKey[s] != h1 || pH2[c] != h2 || paths[c].length != len) continue;
            if (len <= EXACT && !eq(paths[c], 0, li.S, from, len)) continue;
            return c;
        }
        return -1;
    }

    /** A link with no segments of its own after its "..": it names the file's own folder's first t segments. */
    private int tResult(int t, Info li) {
        if (tCache == null) { tCache = new int[j + 1]; Arrays.fill(tCache, -2); }
        if (tCache[t] != -2) return tCache[t];
        int start = t == 1 ? 0 : bnd[t - 1] + 1, end = bnd[t];
        int[] seg = Utf8.cps(path, start, end - start);
        int r;
        if (!Lower.endsWith(Lower.full(seg, false), E)) r = -1;
        else if (seg.length <= extCps) r = seg.length == extCps ? -1 : naive(li);
        else {
            int keep = seg.length - extCps, i = start, c = 0;
            while (true) {
                if ((path[i] & 0xC0) != 0x80) { if (c == keep) break; c++; }
                i++;
            }
            long h1 = RH.ext(hA1[t - 1], B1, path, bnd[t - 1], i), h2 = RH.ext(hA2[t - 1], B2, path, bnd[t - 1], i);
            r = -1;
            for (int s = slot(h1); tVal[s] >= 0; s = (s + 1) & tMask) {
                int cand = tVal[s];
                if (tKey[s] != h1 || pH2[cand] != h2 || paths[cand].length != i) continue;
                if (lcp(cur, cand) >= i) { r = cand; break; }
            }
        }
        tCache[t] = r;
        return r;
    }

    /** The rule as written, for the current file. */
    int naive(Info li) {
        byte[] name = naiveName(li.link, path, root, base, ext);
        return name == null ? -1 : find(name);
    }

    int find(byte[] name) {
        long h1 = RH.ext(0, B1, name, 0, name.length), h2 = RH.ext(0, B2, name, 0, name.length);
        for (int s = slot(h1); tVal[s] >= 0; s = (s + 1) & tMask) {
            int c = tVal[s];
            if (tKey[s] == h1 && pH2[c] == h2 && Arrays.equals(paths[c], name)) return c;
        }
        return -1;
    }

    static byte[] cat(byte[]... parts) {
        int L = 0;
        for (byte[] x : parts) L += x.length;
        byte[] o = new byte[L];
        int w = 0;
        for (byte[] x : parts) { System.arraycopy(x, 0, o, w, x.length); w += x.length; }
        return o;
    }

    static byte[] normalize(byte[] s) {
        ArrayList<byte[]> keep = new ArrayList<>();
        int st = 0;
        for (int i = 0; i <= s.length; i++) {
            if (i == s.length || s[i] == '/') {
                byte[] seg = Arrays.copyOfRange(s, st, i);
                st = i + 1;
                if (seg.length == 0 || (seg.length == 1 && seg[0] == '.')) continue;
                if (seg.length == 2 && seg[0] == '.' && seg[1] == '.') {
                    if (!keep.isEmpty() && !Arrays.equals(keep.get(keep.size() - 1), seg)) { keep.remove(keep.size() - 1); continue; }
                }
                keep.add(seg);
            }
        }
        java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
        if (s.length > 0 && s[0] == '/') o.write('/');
        for (int i = 0; i < keep.size(); i++) { if (i > 0) o.write('/'); o.writeBytes(keep.get(i)); }
        return o.toByteArray();
    }

    static boolean startsWith(byte[] a, byte[] p) { return a.length >= p.length && Arrays.equals(a, 0, p.length, p, 0, p.length); }

    static final byte[] SLASH = {'/'};

    /** Section 4.3.1, steps 1 to 9, as written: the path a link names, or null. */
    static byte[] naiveName(byte[] link, byte[] path, byte[] root, byte[] base, byte[] ext) {
        byte[] d = path;
        d = cat(d, ext);
        if (base.length > 0) d = cat(base, SLASH, d);
        if (root.length > 0) d = cat(root, SLASH, d);
        byte[] lp = linkPath(link, 0, link.length);
        if (schemeSlashes(lp)) return null;
        byte[] resolved;
        if (lp.length == 0) resolved = d;
        else {
            int ls = -1;
            for (int i = 0; i < d.length; i++) if (d[i] == '/') ls = i;
            byte[] folder = ls < 0 ? new byte[] {'.'} : Arrays.copyOf(d, ls);
            resolved = normalize(cat(folder, SLASH, lp));
        }
        if (startsWith(resolved, new byte[] {'.', '.', '/'}) || startsWith(resolved, SLASH)) return null;
        byte[] nr = normalize(root), nb = normalize(base), prefix;
        if (nr.length == 0 && nb.length == 0) prefix = new byte[0];
        else if (nr.length > 0 && nb.length > 0) prefix = cat(nr, SLASH, nb, SLASH);
        else prefix = cat(nr.length > 0 ? nr : nb, SLASH);
        if (!startsWith(resolved, prefix)) return null;
        byte[] rest = Arrays.copyOfRange(resolved, prefix.length, resolved.length);
        int[] rc = Utf8.cps(rest, 0, rest.length), ec = Utf8.cps(ext, 0, ext.length);
        if (!Lower.endsWith(Lower.full(rc, false), Lower.full(ec, false))) return null;
        int keep = rc.length - ec.length;
        if (keep <= 0) return null;
        return Utf8.bytes(new String(rc, 0, keep));
    }
}
