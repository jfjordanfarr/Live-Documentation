import java.util.*;

/** Compares LinkEngine.resolve with the rule as written (naiveName) on random scans. */
public class LinkTest {
    static String[] SEG = {"a", "b", "A", "x.md", "y.MD", "Σ", "aΣ", "σ", "ς", "İ", "i̇", "'", "a'", "aΣ.md", "c.md", "..", ".", "", "q.md.md", "%41", "%2F", "%", "%zz", "%C3", "z?w", "d#e", "#f", "m.Md", "ab", "x.mdmd.md", "src", "dir0", "%2e%2e"};
    static String[] EXT = {".md", ".MD", "", "Σ", ".mdmd.md", "i̇", "İ", "'Σ", ".Σ", "σ", "d", "a"};
    static Random r;

    static String pick(String[] a) { return a[r.nextInt(a.length)]; }

    static String joinSegs(int n) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) { if (i > 0) sb.append('/'); sb.append(pick(SEG)); }
        return sb.toString();
    }

    static boolean validPath(String s) { byte[] b = Utf8.bytes(s); return Checks.path(b, 0, b.length) == null; }

    public static void main(String[] args) {
        long seed = args.length > 0 ? Long.parseLong(args[0]) : 1;
        int rounds = args.length > 1 ? Integer.parseInt(args[1]) : 2000;
        if (args.length > 2) LinkEngine.EXACT = Integer.parseInt(args[2]);
        long checks = 0, hits = 0;
        for (int round = 0; round < rounds; round++) {
            r = new Random(seed * 1000003L + round);
            String root = r.nextInt(3) == 0 ? "" : joinSegs(1 + r.nextInt(2));
            String base = r.nextInt(3) == 0 ? "" : joinSegs(1 + r.nextInt(2));
            String ext = pick(EXT);
            if (!root.isEmpty() && !validPath(root)) continue;
            if (!base.isEmpty() && !validPath(base)) continue;
            if (Checks.location(Utf8.bytes(root), Utf8.bytes(base), Utf8.bytes(ext)) != null) continue;
            TreeSet<String> ps = new TreeSet<>((x, y) -> Checks.compare(Utf8.bytes(x), Utf8.bytes(y)));
            for (int i = 0; i < 1 + r.nextInt(12); i++) {
                String p = joinSegs(1 + r.nextInt(4));
                if (validPath(p)) ps.add(p);
            }
            if (ps.isEmpty()) continue;
            byte[][] paths = new byte[ps.size()][];
            int i = 0;
            for (String p : ps) paths[i++] = Utf8.bytes(p);
            int[] shared = new int[paths.length];
            for (i = 1; i < paths.length; i++) { int mm = Arrays.mismatch(paths[i - 1], paths[i]); shared[i] = mm < 0 ? paths[i].length : mm; }
            byte[] rb = Utf8.bytes(root), bb = Utf8.bytes(base), eb = Utf8.bytes(ext);
            LinkEngine eng = new LinkEngine(rb, bb, eb, paths, shared);
            // links: random, and ones built to land on a path
            for (int f = 0; f < paths.length; f++) {
                eng.beginFile(f);
                for (int q = 0; q < 40; q++) {
                    String link;
                    int mode = r.nextInt(4);
                    if (mode == 0) link = joinSegs(1 + r.nextInt(5));
                    else {
                        StringBuilder sb = new StringBuilder();
                        int ups = r.nextInt(6);
                        for (int u = 0; u < ups; u++) sb.append(r.nextBoolean() ? "../" : "./../");
                        String target = Utf8.str(paths[r.nextInt(paths.length)]);
                        String full = (root.isEmpty() ? "" : root + "/") + (base.isEmpty() ? "" : base + "/") + target;
                        String[] parts = full.split("/");
                        int from = r.nextInt(parts.length);
                        for (int u = from; u < parts.length; u++) { if (u > from) sb.append('/'); sb.append(parts[u]); }
                        if (mode == 2) sb.append(ext.toUpperCase(Locale.ROOT)); else sb.append(ext);
                        if (r.nextInt(3) == 0) sb.append("#").append(pick(SEG));
                        if (r.nextInt(5) == 0) sb.append("/..");
                        link = mode == 3 && r.nextBoolean() ? "#" + pick(SEG) : sb.toString();
                    }
                    byte[] lb = Utf8.bytes(link);
                    if (Checks.link(lb, 0, lb.length) != null) continue;
                    int fast = eng.resolve(eng.parse(lb, 0, lb.length));
                    byte[] nn = LinkEngine.naiveName(lb, paths[f], rb, bb, eb);
                    int slow = nn == null ? -1 : eng.find(nn);
                    checks++;
                    if (slow >= 0) hits++;
                    if (fast != slow) {
                        System.out.println("MISMATCH root=" + root + " base=" + base + " ext=" + ext + " file=" + Utf8.str(paths[f]) + " link=" + link
                                + " fast=" + (fast < 0 ? "-" : Utf8.str(paths[fast])) + " slow=" + (slow < 0 ? "-" : Utf8.str(paths[slow])));
                        System.exit(1);
                    }
                }
            }
        }
        System.out.println("ok checks=" + checks + " landed=" + hits);
    }
}
