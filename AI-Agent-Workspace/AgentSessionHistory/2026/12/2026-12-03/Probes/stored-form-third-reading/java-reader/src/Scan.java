import java.util.ArrayList;
import java.util.Arrays;
import java.util.zip.DataFormatException;
import java.util.zip.Inflater;

final class IntList {
    int[] a = new int[8];
    int n;

    void add(int v) { if (n == a.length) a = Arrays.copyOf(a, a.length * 2); a[n++] = v; }

    int get(int i) { return a[i]; }

    void clear() { n = 0; }

    /** Sorted, each once, without `except`. */
    void sortUniqueWithout(int except) {
        Arrays.sort(a, 0, n);
        int w = 0;
        for (int i = 0; i < n; i++) if (a[i] != except && (w == 0 || a[w - 1] != a[i])) a[w++] = a[i];
        n = w;
    }
}

/** A file of the binary layout, walked once with every check (section 6); facts are decoded again when asked. */
final class Scan {
    static final long MAX_SECTION = 67108864L;
    static final int HEAD = 1, STRINGS = 2, RECORDS = 3, PATHS = 4, WIRES = 5, END = 6;

    final byte[] f;
    final long bound;
    int nf;
    int[] kind, off;
    long[] cnt, raw, stl;
    byte[][] hash;

    byte[] root, base, ext, scanner;
    final ArrayList<byte[]> loReason = new ArrayList<>(), loDetail = new ArrayList<>();
    final ArrayList<Long> loNum = new ArrayList<>();

    int nFiles;
    byte[][] paths;
    int[] shared;
    int[] wStart, wT, inStart, inT, dbStart, dbT;

    // the string table: string i is tLen[i] bytes at tOff[i] of section tSec[i]
    final ArrayList<byte[]> strSecs = new ArrayList<>();
    final IntList tSec = new IntList(), tOff = new IntList(), tLen = new IntList();
    int[] dedupe = new int[1024];
    byte[] linkOk = new byte[1024];
    LinkEngine.Info[] infos = new LinkEngine.Info[1024];

    final ArrayList<byte[]> recSecs = new ArrayList<>();
    int[] recOff;
    LinkEngine eng;
    byte[] contentName;

    private Scan(byte[] f) {
        this.f = f;
        this.bound = 64L * f.length + 1048576L;
    }

    static long u32(byte[] b, int p) {
        return (b[p] & 0xffL) | (b[p + 1] & 0xffL) << 8 | (b[p + 2] & 0xffL) << 16 | (b[p + 3] & 0xffL) << 24;
    }

    static String kindName(int k) {
        switch (k) { case 1: return "head"; case 2: return "strings"; case 3: return "records"; case 4: return "paths"; case 5: return "wires"; default: return "end"; }
    }

    static Scan read(byte[] f) throws Refusal {
        Scan s = new Scan(f);
        s.walk();
        return s;
    }

    private void walk() throws Refusal {
        // 1. the signature (section 3.1)
        byte[] sig = {(byte) 0x89, 0x46, 0x50, 0x4B, 0x0D, 0x0A, 0x1A, 0x0A};
        if (f.length < 8 || !Arrays.equals(f, 0, 8, sig, 0, 8)) throw new Refusal("the file does not begin with the signature 89 46 50 4B 0D 0A 1A 0A (section 3.1)");
        // 2. hop the headers (sections 3.2, 3.5)
        int cap = 16;
        kind = new int[cap]; off = new int[cap]; cnt = new long[cap]; raw = new long[cap]; stl = new long[cap]; hash = new byte[cap][];
        long pos = 8, total = 0;
        while (true) {
            if (f.length - pos < 45) {
                if (pos == f.length) throw new Refusal("the file is unfinished: it stops before an end frame (section 3.3)");
                throw new Refusal("the file is unfinished: a frame header is cut short before 45 bytes (section 3.5)");
            }
            int p = (int) pos;
            int k = f[p] & 0xff;
            if (k < 1 || k > 6) throw new Refusal("frame " + nf + " has kind " + k + ", which is not 1 to 6 (section 3.2)");
            long c = u32(f, p + 1), r = u32(f, p + 5), st = u32(f, p + 9);
            if (r > MAX_SECTION) throw new Refusal("limit MAX_SECTION: frame " + nf + " (" + kindName(k) + ") has rawLength " + r + ", above 67108864 (section 3.5)");
            if (r > 1032L * st + 1024) throw new Refusal("limit of deflate: frame " + nf + " (" + kindName(k) + ") has rawLength " + r + ", above 1032 x storedLength + 1024 (section 3.5)");
            total += r;
            if (total > bound) throw new Refusal("limit of total inflation: the sections' rawLengths sum past 64 x file length + 1048576 = " + bound + " (section 3.5)");
            if (st > f.length - (pos + 45)) throw new Refusal("the file is unfinished: frame " + nf + "'s storedLength runs past the file's end (section 3.5)");
            // a count that its raw length cannot hold (section 2.1)
            long minItem = k == STRINGS ? 1 : k == RECORDS ? 7 : k == PATHS ? 2 : k == WIRES ? 1 : 0;
            if (minItem > 0 && c * minItem > r) throw new Refusal("frame " + nf + " (" + kindName(k) + ") has a count of " + c + " that its rawLength " + r + " cannot hold (section 2.1)");
            if (nf == cap) {
                cap *= 2;
                kind = Arrays.copyOf(kind, cap); off = Arrays.copyOf(off, cap); cnt = Arrays.copyOf(cnt, cap);
                raw = Arrays.copyOf(raw, cap); stl = Arrays.copyOf(stl, cap); hash = Arrays.copyOf(hash, cap);
            }
            kind[nf] = k; cnt[nf] = c; raw[nf] = r; stl[nf] = st; off[nf] = p + 45; hash[nf] = Arrays.copyOfRange(f, p + 13, p + 45);
            nf++;
            pos += 45 + st;
            if (k == END) {
                if (pos != f.length) throw new Refusal("there are bytes after the end frame (section 3.3)");
                break;
            }
        }
        // 3. the order of frames (section 3.3)
        if (kind[0] != HEAD) throw new Refusal("the first frame is not the head (section 3.3)");
        if (cnt[0] != 0) throw new Refusal("the head's count is not 0 (section 3.3)");
        int i = 1;
        long files = 0;
        int lastRecords = -1;
        ArrayList<Integer> recFrames = new ArrayList<>();
        while (i < nf && (kind[i] == STRINGS || kind[i] == RECORDS)) {
            if (kind[i] == STRINGS) {
                if (i + 1 >= nf || kind[i + 1] != RECORDS) throw new Refusal("a strings frame is not immediately before a records frame (section 3.3)");
                if (cnt[i] < 1) throw new Refusal("a strings frame holds no string (section 3.3)");
                i++;
                continue;
            }
            if (cnt[i] < 1 || cnt[i] > 256) throw new Refusal("a records frame holds " + cnt[i] + " files, not 1 to 256 (section 3.3)");
            if (lastRecords >= 0 && cnt[lastRecords] != 256) throw new Refusal("a records frame other than the last holds fewer than 256 files (section 3.3)");
            lastRecords = i;
            recFrames.add(i);
            files += cnt[i];
            i++;
        }
        if (i >= nf || kind[i] != PATHS) throw new Refusal("the frames are out of order: expected the paths frame after the records (section 3.3)");
        if (i + 1 >= nf || kind[i + 1] != WIRES) throw new Refusal("the frames are out of order: expected the wires frame after the paths (section 3.3)");
        if (i + 2 >= nf || kind[i + 2] != END || i + 3 != nf) throw new Refusal("the frames are out of order: expected the end frame after the wires (section 3.3)");
        int pathsF = i, wiresF = i + 1, endF = i + 2;
        if (cnt[pathsF] != files) throw new Refusal("the paths frame's count is not the number of files the records hold (section 3.3)");
        if (cnt[wiresF] != files) throw new Refusal("the wires frame's count is not the number of files the records hold (section 3.3)");
        if (cnt[endF] != endF) throw new Refusal("the end frame's count is not the number of frames before it (section 3.3)");
        if (raw[endF] != 32) throw new Refusal("the end frame's rawLength is not 32 (section 3.3)");
        // 4. the end (section 3.4)
        byte[] joined = new byte[32 * endF];
        for (int k = 0; k < endF; k++) System.arraycopy(hash[k], 0, joined, 32 * k, 32);
        byte[] name = Sha.of(joined, 0, joined.length);
        contentName = name;
        if (!Arrays.equals(hash[endF], Sha.of(name, 0, 32))) throw new Refusal("the end frame's hash is not the SHA-256 of the content's name (section 3.4)");
        byte[] end = inflate(endF);
        if (!Arrays.equals(end, name)) throw new Refusal("the end does not hold the content's name computed from the headers' hashes (section 3.4)");
        // 5. head, paths, wires
        readHead(inflate(0));
        nFiles = (int) files;
        long strRaw = 0;
        for (int k = 0; k < nf; k++) if (kind[k] == STRINGS) strRaw += raw[k];
        readPaths(inflate(pathsF), strRaw);
        readWires(inflate(wiresF));
        eng = new LinkEngine(root, base, ext, paths, shared);
        // 6. the whole read
        recOff = new int[nFiles];
        int fi = 0;
        IntList docPairsT = new IntList(), docPairsS = new IntList();
        for (int k = 1; k < pathsF; k++) {
            if (kind[k] == STRINGS) readStrings(inflate(k), (int) cnt[k], k);
            else {
                byte[] sec = inflate(k);
                recSecs.add(sec);
                Cur c = new Cur(sec, 0, sec.length, "the records section of frame " + k);
                for (int r = 0; r < cnt[k]; r++) walkRecord(c, fi++, docPairsT, docPairsS);
                c.atEnd();
                if (met != tSec.n) throw new Refusal("a string set down in the strings section before frame " + k + " is not met in its records (section 4.2)");
            }
        }
        // inbound and documented-by, turned around
        int[][] inv = invert(wStart, wT);
        inStart = inv[0]; inT = inv[1];
        int[] ds = new int[nFiles + 1];
        for (int q = 0; q < docPairsT.n; q++) ds[docPairsT.get(q) + 1]++;
        for (int q = 0; q < nFiles; q++) ds[q + 1] += ds[q];
        int[] dt = new int[docPairsT.n], fill = Arrays.copyOf(ds, nFiles);
        for (int q = 0; q < docPairsT.n; q++) dt[fill[docPairsT.get(q)]++] = docPairsS.get(q);
        dbStart = ds; dbT = dt;
    }

    int[][] invert(int[] start, int[] t) {
        int[] s = new int[nFiles + 1];
        for (int q = 0; q < start[nFiles]; q++) s[t[q] + 1]++;
        for (int q = 0; q < nFiles; q++) s[q + 1] += s[q];
        int[] o = new int[start[nFiles]], fill = Arrays.copyOf(s, nFiles);
        for (int from = 0; from < nFiles; from++)
            for (int q = start[from]; q < start[from + 1]; q++) o[fill[t[q]]++] = from;
        return new int[][] {s, o};
    }

    /** Inflate frame i: exactly rawLength, ending at the stream's end, matching its hash (section 3.2). */
    byte[] inflate(int i) throws Refusal {
        String w = "frame " + i + " (" + kindName(kind[i]) + ")";
        int rawLen = (int) raw[i];
        byte[] out = new byte[rawLen];
        byte[] probe = new byte[1];
        Inflater inf = new Inflater(true);
        try {
            inf.setInput(f, off[i], (int) stl[i]);
            int pos = 0, stuck = 0;
            while (!inf.finished()) {
                int k;
                boolean probing = pos == rawLen;
                int before = inf.getRemaining();
                try {
                    k = probing ? inf.inflate(probe, 0, 1) : inf.inflate(out, pos, rawLen - pos);
                } catch (DataFormatException e) {
                    throw new Refusal(w + " is not a raw deflate stream this reader's inflater accepts (section 3.2)");
                }
                if (probing && k > 0) throw new Refusal(w + " inflates past its rawLength (section 3.5)");
                pos += k;
                if (k == 0 && !inf.finished()) {
                    if (inf.needsDictionary()) throw new Refusal(w + " is not a raw deflate stream (it asks for a dictionary) (section 3.2)");
                    if (inf.needsInput()) throw new Refusal(w + "'s stored bytes end before its deflate stream ends (section 3.2)");
                    if (inf.getRemaining() == before && ++stuck > 4) throw new Refusal(w + "'s deflate stream makes no progress (section 3.2)");
                } else stuck = 0;
            }
            if (inf.getRemaining() != 0) throw new Refusal(w + " has bytes after its deflate stream's end (section 3.2)");
            if (pos != rawLen) throw new Refusal(w + " inflates to " + pos + " bytes, not its rawLength " + rawLen + " (section 3.2)");
        } finally {
            inf.end();
        }
        if (!Arrays.equals(Sha.of(out, 0, rawLen), hash[i])) throw new Refusal(w + "'s uncompressed bytes do not match its SHA-256 hash (section 3.2)");
        return out;
    }

    static byte[] text(Cur c, String name) throws Refusal {
        long len = c.varint();
        if (len > c.left()) throw new Refusal(c.what + ": the " + name + " runs past the section's end (section 2.2)");
        byte[] s = Arrays.copyOfRange(c.b, c.pos, c.pos + (int) len);
        c.pos += (int) len;
        if (!Utf8.valid(s, 0, s.length)) throw new Refusal(c.what + ": the " + name + " is not well-formed UTF-8 (section 2.2)");
        return s;
    }

    private void readHead(byte[] h) throws Refusal {
        Cur c = new Cur(h, 0, h.length, "the head");
        int v = c.u8();
        if (v != 1) throw new Refusal("the head's version is " + v + ", not 1 (section 4.1)");
        root = text(c, "root");
        base = text(c, "baseLayer");
        ext = text(c, "extension");
        scanner = text(c, "scanner");
        int lo = c.count(3);
        for (int q = 0; q < lo; q++) {
            loReason.add(text(c, "left-out reason"));
            loNum.add(c.varint());
            loDetail.add(text(c, "left-out detail"));
        }
        c.atEnd();
        String r = Checks.location(root, base, ext);
        if (r != null) throw new Refusal("the head's location is refused: " + r + " (sections 2.4, 4.1)");
    }

    private void readPaths(byte[] s, long strRaw) throws Refusal {
        Cur c = new Cur(s, 0, s.length, "the paths section");
        paths = new byte[nFiles][];
        shared = new int[nFiles];
        byte[] prev = new byte[0];
        long totalBytes = 0;
        for (int i = 0; i < nFiles; i++) {
            long sh = c.varint();
            long rl = c.varint();
            if (rl > c.left()) throw new Refusal("the paths section: a path's rest runs past the section's end (section 4.4)");
            if (i == 0 && sh != 0) throw new Refusal("the paths section: the first path's shared is not 0 (section 4.4)");
            if (sh > prev.length) throw new Refusal("the paths section: a shared is longer than the path before it (section 4.4)");
            if (rl > 0 && sh < prev.length && s[c.pos] == prev[(int) sh]) throw new Refusal("the paths section: a shared is not the longest shared beginning (section 4.4)");
            totalBytes += sh + rl;
            if (totalBytes > strRaw) throw new Refusal("the paths section: its paths' bytes together exceed the strings frames' rawLengths (section 4.4)");
            byte[] p = new byte[(int) (sh + rl)];
            System.arraycopy(prev, 0, p, 0, (int) sh);
            System.arraycopy(s, c.pos, p, (int) sh, (int) rl);
            c.pos += (int) rl;
            if (!Utf8.valid(p, 0, p.length)) throw new Refusal("the paths section: path " + i + " is not well-formed UTF-8 (section 2.2)");
            String r = Checks.path(p, 0, p.length);
            if (r != null) throw new Refusal("the paths section: path " + i + " " + r + " (section 2.4)");
            if (i > 0 && Checks.compare(prev, p) >= 0) throw new Refusal("the paths section: the paths are not in strict path order (sections 2.3, 4.4)");
            paths[i] = p;
            shared[i] = (int) sh;
            prev = p;
        }
        c.atEnd();
    }

    private void readWires(byte[] s) throws Refusal {
        Cur c = new Cur(s, 0, s.length, "the wires section");
        wStart = new int[nFiles + 1];
        IntList t = new IntList();
        for (int i = 0; i < nFiles; i++) {
            wStart[i] = t.n;
            int n = c.count(1);
            if (n > nFiles - 1) throw new Refusal("the wires section: file " + i + " has more wires than there are other files (section 4.5)");
            long prev = -1;
            for (int q = 0; q < n; q++) {
                long v = c.varint();
                long w = q == 0 ? v : prev + v + 1;
                if (w >= nFiles) throw new Refusal("the wires section: a wire names no file of the scan (section 4.5)");
                if (w == i) throw new Refusal("the wires section: a file wires to itself (section 4.5)");
                t.add((int) w);
                prev = w;
            }
        }
        wStart[nFiles] = t.n;
        wT = Arrays.copyOf(t.a, t.n);
        c.atEnd();
    }

    // ---- strings ----
    static long hashBytes(byte[] b, int off, int len) {
        long h = 0xcbf29ce484222325L;
        for (int i = off; i < off + len; i++) { h ^= b[i] & 0xff; h *= 0x100000001b3L; }
        return h ^ (h >>> 31);
    }

    private void readStrings(byte[] sec, int count, int frame) throws Refusal {
        int si = strSecs.size();
        strSecs.add(sec);
        Cur c = new Cur(sec, 0, sec.length, "the strings section of frame " + frame);
        for (int q = 0; q < count; q++) {
            long len = c.varint();
            if (len > c.left()) throw new Refusal(c.what + ": a string runs past the section's end (section 2.2)");
            int o = c.pos;
            c.pos += (int) len;
            if (!Utf8.valid(sec, o, (int) len)) throw new Refusal(c.what + ": a string is not well-formed UTF-8 (section 2.2)");
            int idx = tSec.n;
            if (2L * (idx + 1) > dedupe.length) {
                int[] nd = new int[dedupe.length * 2];
                for (int x : dedupe) if (x != 0) put(nd, x - 1);
                dedupe = nd;
            }
            tSec.add(si); tOff.add(o); tLen.add((int) len);
            if (!put(dedupe, idx)) throw new Refusal(c.what + ": a string appears twice in the string table (section 4.2)");
        }
        c.atEnd();
        if (tSec.n > linkOk.length) {
            int nl = Math.max(tSec.n, linkOk.length * 2);
            linkOk = Arrays.copyOf(linkOk, nl);
            infos = Arrays.copyOf(infos, nl);
        }
    }

    private boolean put(int[] tab, int idx) {
        byte[] b = strSecs.get(tSec.get(idx));
        int o = tOff.get(idx), l = tLen.get(idx), mask = tab.length - 1;
        int s = (int) hashBytes(b, o, l) & mask;
        while (tab[s] != 0) {
            int other = tab[s] - 1;
            if (other != idx && tLen.get(other) == l && Arrays.equals(strSecs.get(tSec.get(other)), tOff.get(other), tOff.get(other) + l, b, o, o + l)) return false;
            s = (s + 1) & mask;
        }
        tab[s] = idx + 1;
        return true;
    }

    byte[] sb(int sid) { return strSecs.get(tSec.get(sid)); }

    int so(int sid) { return tOff.get(sid); }

    int sl(int sid) { return tLen.get(sid); }

    boolean strEq(int sid, byte[] x) { return sl(sid) == x.length && Arrays.equals(sb(sid), so(sid), so(sid) + x.length, x, 0, x.length); }

    LinkEngine.Info info(int sid) {
        LinkEngine.Info li = infos[sid];
        if (li == null) infos[sid] = li = eng.parse(sb(sid), so(sid), sl(sid));
        return li;
    }

    // ---- records: the whole read ----
    int met;

    private int sid(Cur c) throws Refusal {
        long v = c.varint();
        if (v < met) return (int) v;
        if (v == met && met < tSec.n) return met++;
        if (v == met) throw new Refusal(c.what + ": a sid names a string not yet set down in a strings section (sections 3.3, 4.2)");
        throw new Refusal(c.what + ": a sid is past the next string not yet met (section 4.2)");
    }

    private int linkSid(Cur c, String name) throws Refusal {
        int s = sid(c);
        if (linkOk[s] == 0) {
            String r = Checks.link(sb(s), so(s), sl(s));
            if (r != null) throw new Refusal(c.what + ": a " + name + " " + r + " (section 2.4)");
            linkOk[s] = 1;
        }
        return s;
    }

    private final IntList wires = new IntList(), docs = new IntList();

    private void types(Cur c) throws Refusal {
        int nt = c.count(1);
        for (int q = 0; q < nt; q++) {
            sid(c);
            int tm = c.mark(0x19, "type mark");
            if ((tm & 1) != 0) {
                int t = eng.resolve(info(linkSid(c, "type's link")));
                if (t >= 0) wires.add(t);
            }
        }
    }

    private void walkRecord(Cur c, int fi, IntList docPairsT, IntList docPairsS) throws Refusal {
        recOff[fi] = c.pos;
        int ps = sid(c);
        if (!strEq(ps, paths[fi])) throw new Refusal(c.what + ": record " + fi + "'s path is not the paths section's path at the same place (sections 4.3, 4.4)");
        eng.beginFile(fi);
        wires.clear();
        docs.clear();
        c.varint(); // layer
        int fm = c.mark(0xF, "file mark");
        if ((fm & 1) != 0) sid(c);
        int ne = c.count(1);
        for (int q = 0; q < ne; q++) {
            long reason = c.varint();
            if (reason > 5) throw new Refusal(c.what + ": an entry's reason " + reason + " is not 0 to 5 (section 4.3)");
            int em = c.mark(0xF, "entry mark");
            if ((em & 2) != 0 && (em & 1) == 0) throw new Refusal(c.what + ": an entry's mark has bit 1 without bit 0 (section 4.3)");
            if ((em & 1) != 0) sid(c);
            if ((em & 2) != 0) linkSid(c, "symbolLink");
            if ((em & 4) != 0) sid(c);
            if ((em & 8) != 0) { sid(c); linkSid(c, "declarerLink"); }
        }
        if ((fm & 2) != 0) sid(c);
        sid(c); // authored
        int ns = c.count(1);
        for (int q = 0; q < ns; q++) {
            sid(c);
            int sm = c.mark(0x3, "symbol mark");
            if ((sm & 1) != 0) sid(c);
            sid(c); // kind
            int nfl = c.count(1);
            for (int x = 0; x < nfl; x++) sid(c);
            if ((sm & 2) != 0) { linkSid(c, "sourcePath"); c.varint(); }
            int nr = c.count(1);
            for (int x = 0; x < nr; x++) {
                long role = c.varint();
                if (role > 4) throw new Refusal(c.what + ": a reference's role " + role + " is not 0 to 4 (section 4.3)");
                if (role == 4) {
                    int np = c.count(1);
                    for (int y = 0; y < np; y++) { sid(c); types(c); }
                } else types(c);
            }
            int nsec = c.count(1);
            for (int x = 0; x < nsec; x++) {
                sid(c);
                int nl = c.count(1);
                for (int y = 0; y < nl; y++) sid(c);
            }
            int nd = c.count(1);
            for (int x = 0; x < nd; x++) {
                sid(c);
                int dm = c.mark(0x09, "documentation reference mark");
                if ((dm & 8) != 0) sid(c);
                if ((dm & 1) != 0) {
                    int t = eng.resolve(info(linkSid(c, "documentation reference's link")));
                    if (t >= 0) docs.add(t);
                }
            }
        }
        int nd = c.count(1);
        for (int q = 0; q < nd; q++) {
            sid(c);
            int dm = c.mark(0x09, "dependency mark");
            if ((dm & 1) != 0) {
                int t = eng.resolve(info(linkSid(c, "dependency's link")));
                if (t >= 0) wires.add(t);
            }
            if ((dm & 8) != 0) {
                int n = c.count(1);
                for (int x = 0; x < n; x++) sid(c);
            }
            int nq = c.count(1);
            for (int x = 0; x < nq; x++) sid(c);
        }
        if ((fm & 4) != 0) {
            int n = c.count(1);
            for (int q = 0; q < n; q++) { sid(c); linkSid(c, "cited-by link"); }
        }
        if ((fm & 8) != 0) {
            int n = c.count(1);
            for (int q = 0; q < n; q++) {
                sid(c);
                int rm = c.mark(0x3, "re-export mark");
                if ((rm & 1) != 0) sid(c);
                if ((rm & 2) != 0) { sid(c); linkSid(c, "fromLink"); }
                int nfl = c.count(1);
                for (int x = 0; x < nfl; x++) sid(c);
            }
        }
        wires.sortUniqueWithout(fi);
        int ws = wStart[fi], wn = wStart[fi + 1] - ws;
        boolean same = wn == wires.n;
        for (int q = 0; same && q < wn; q++) same = wT[ws + q] == wires.get(q);
        if (!same) throw new Refusal(c.what + ": file " + fi + "'s wires are not what its records' links name (sections 4.5, 5)");
        docs.sortUniqueWithout(fi);
        for (int q = 0; q < docs.n; q++) { docPairsT.add(docs.get(q)); docPairsS.add(fi); }
    }
}
