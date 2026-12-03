import java.io.*;
import java.util.*;

/** Random valid texts -> binary (random deflate level) -> read back: same text, same name, a graph. */
public class RoundTrip {
    static Random r;
    static String[] WEIRD = {"", "a", "x\ny", "\"q\"", "back\\slash", "\u0000", "\u001f", "\u007f", "\u0085", "  ", "﻿bom",
        "😀", "名前", "Ωmega", "<script>alert(1)</script>", "tab\tcr\rff\fbs\b", "/", "#", "%41", "re-export", "type-only", "contract", "configuration", "é", "é"};

    static String w() { return r.nextInt(3) == 0 ? WEIRD[r.nextInt(WEIRD.length)] : "s" + r.nextInt(40) + (r.nextBoolean() ? WEIRD[r.nextInt(WEIRD.length)] : ""); }

    static String js(String s) { // an independent writer of section 8.1's strings
        StringBuilder b = new StringBuilder("\"");
        s.codePoints().forEach(c -> {
            if (c == '"') b.append("\\\""); else if (c == '\\') b.append("\\\\");
            else if (c == 8) b.append("\\b"); else if (c == 9) b.append("\\t"); else if (c == 10) b.append("\\n");
            else if (c == 12) b.append("\\f"); else if (c == 13) b.append("\\r");
            else if (c < 0x20) b.append(String.format("\\u%04x", c));
            else b.appendCodePoint(c);
        });
        return b.append('"').toString();
    }

    static String list(List<String> l) { StringJoiner j = new StringJoiner(",", "[", "]"); for (String s : l) j.add(js(s)); return j.toString(); }

    static List<String> words(int max) { List<String> l = new ArrayList<>(); int n = r.nextInt(max + 1); for (int i = 0; i < n; i++) l.add(w()); return l; }

    static List<String> paths;

    static String link() {
        int k = r.nextInt(10);
        if (k < 5) { // aim at a file
            String t = paths.get(r.nextInt(paths.size()));
            String up = "";
            int ups = r.nextInt(4);
            for (int i = 0; i < ups; i++) up += "../";
            String l = up + (r.nextBoolean() ? t : t.substring(t.lastIndexOf('/') + 1)) + (r.nextInt(4) == 0 ? ".MDMD.md" : ".mdmd.md");
            if (r.nextInt(3) == 0) l += "#" + (r.nextBoolean() ? "anchor" : "");
            if (r.nextInt(6) == 0) l += "?q=1";
            return l;
        }
        String[] o = {"#x", "#", "x.mdmd.md", "../../x", "a%2Fb.mdmd.md", "%zz.md", "./.", "..", "#a#b", "?x", "名前.mdmd.md", "Σ.mdmd.md"};
        return o[r.nextInt(o.length)];
    }

    static String opt(String key, String v) { return v == null ? "" : ",\"" + key + "\":" + v; }

    static String types() {
        StringJoiner j = new StringJoiner(",", "[", "]");
        int n = r.nextInt(3);
        for (int i = 0; i < n; i++)
            j.add("{\"name\":" + js(w()) + opt("link", r.nextBoolean() ? js(link()) : null) + (r.nextBoolean() ? ",\"array\":true" : "") + (r.nextBoolean() ? ",\"promise\":true" : "") + "}");
        return j.toString();
    }

    static String gen(long seed) {
        r = new Random(seed);
        StringBuilder t = new StringBuilder("[null,\"format\",\"fact-pack\",1]\n");
        String[][] locs = {{".mdmd", "layer-4", ".mdmd.md"}, {"", "", ".mdmd.md"}, {"docs", "", ".mdmd.md"}, {"", "a/b", ".mdmd.md"}, {"r", "b", ""}};
        String[] loc = locs[r.nextInt(locs.length)];
        if (loc[2].isEmpty()) loc[2] = "";
        t.append("[null,\"location\"," + js(loc[0]) + "," + js(loc[1]) + "," + js(loc[2]) + "]\n");
        t.append("[null,\"scanner\"," + js(w()) + "]\n");
        for (int i = r.nextInt(3); i > 0; i--) t.append("[null,\"left-out\"," + js(w()) + "," + (r.nextBoolean() ? r.nextInt(5) : 4294967295L) + "," + js(w()) + "]\n");
        int nf = r.nextInt(5) == 0 ? 250 + r.nextInt(300) : r.nextInt(12);
        TreeSet<String> ps = new TreeSet<>((a, b) -> Checks.compare(Utf8.bytes(a), Utf8.bytes(b)));
        String[] segs = {"src", "lib", "a", "b.ts", "c.ts", "名前.ts", "Σ.ts", "x y.ts", "😀.ts", "z"};
        while (ps.size() < nf) {
            int d = 1 + r.nextInt(3);
            StringJoiner j = new StringJoiner("/");
            for (int i = 0; i < d; i++) j.add(segs[r.nextInt(segs.length)] + (i == d - 1 ? r.nextInt(nf * 2 + 1) : ""));
            ps.add(j.toString());
        }
        paths = new ArrayList<>(ps);
        if (paths.isEmpty()) paths.add("none");
        for (String p : ps) {
            String P = js(p) + ",";
            t.append("[" + P + "\"file\"," + (r.nextBoolean() ? r.nextInt(9) : 4294967295L) + "," + (r.nextBoolean() ? js(w()) : "null") + "," + (r.nextBoolean() ? js(w()) : "null") + "]\n");
            t.append("[" + P + "\"authored\"," + js(w()) + "]\n");
            String[] reasons = {"program", "command", "module", "opening", "tooling", "declared"};
            for (int i = r.nextInt(3); i > 0; i--) {
                String sym = r.nextBoolean() ? ",\"symbol\":{\"name\":" + js(w()) + opt("link", r.nextBoolean() ? js(link()) : null) + "}" : "";
                t.append("[" + P + "\"entry\",{\"reason\":\"" + reasons[r.nextInt(6)] + "\"" + sym + opt("command", r.nextBoolean() ? js(w()) : null)
                        + opt("declarer", r.nextBoolean() ? "{\"label\":" + js(w()) + ",\"link\":" + js(link()) + "}" : null) + "}]\n");
            }
            String[] roles = {"Returns", "Extends", "Implements", "Constraints", "Parameters"};
            for (int i = r.nextInt(3); i > 0; i--) {
                StringJoiner refs = new StringJoiner(",", "[", "]");
                for (int k = r.nextInt(3); k > 0; k--) {
                    int role = r.nextInt(5);
                    if (role == 4) {
                        StringJoiner pj = new StringJoiner(",", "[", "]");
                        for (int q = r.nextInt(3); q > 0; q--) pj.add("{\"name\":" + js(w()) + ",\"types\":" + types() + "}");
                        refs.add("{\"role\":\"Parameters\",\"parameters\":" + pj + "}");
                    } else refs.add("{\"role\":\"" + roles[role] + "\",\"types\":" + types() + "}");
                }
                StringJoiner secs = new StringJoiner(",", "[", "]");
                for (int k = r.nextInt(3); k > 0; k--) secs.add("{\"title\":" + js(w()) + ",\"body\":" + list(words(3)) + "}");
                StringJoiner docs = new StringJoiner(",", "[", "]");
                for (int k = r.nextInt(3); k > 0; k--) docs.add("{\"name\":" + js(w()) + opt("element", r.nextBoolean() ? js(w()) : null) + opt("link", r.nextBoolean() ? js(link()) : null) + "}");
                t.append("[" + P + "\"symbol\",{\"name\":" + js(w()) + opt("slug", r.nextBoolean() ? js(w()) : null) + ",\"kind\":" + js(w()) + ",\"flags\":" + list(words(2))
                        + opt("source", r.nextBoolean() ? "{\"path\":" + js(link()) + ",\"line\":" + r.nextInt(1000) + "}" : null)
                        + ",\"references\":" + refs + ",\"sections\":" + secs + ",\"documentation\":" + docs + "}]\n");
            }
            for (int i = r.nextInt(4); i > 0; i--)
                t.append("[" + P + "\"dependency\",{\"label\":" + js(w()) + opt("link", r.nextBoolean() ? js(link()) : null) + opt("symbols", r.nextBoolean() ? list(words(2)) : null) + ",\"qualifiers\":" + list(words(3)) + "}]\n");
            if (r.nextInt(3) == 0) {
                StringJoiner j = new StringJoiner(",", "[", "]");
                for (int k = r.nextInt(3); k > 0; k--) j.add("{\"label\":" + js(w()) + ",\"link\":" + js(link()) + "}");
                t.append("[" + P + "\"cited-by\"," + j + "]\n");
            }
            if (r.nextInt(3) == 0) {
                StringJoiner j = new StringJoiner(",", "[", "]");
                for (int k = r.nextInt(3); k > 0; k--) j.add("{\"name\":" + js(w()) + opt("slug", r.nextBoolean() ? js(w()) : null)
                        + opt("from", r.nextBoolean() ? "{\"label\":" + js(w()) + ",\"link\":" + js(link()) + "}" : null) + ",\"flags\":" + list(words(2)) + "}");
                t.append("[" + P + "\"re-exports\"," + j + "]\n");
            }
        }
        t.append("[null,\"end\"," + ps.size() + "]\n");
        return t.toString();
    }

    public static void main(String[] a) throws Exception {
        long from = Long.parseLong(a[0]), to = Long.parseLong(a[1]);
        long edges = 0;
        for (long seed = from; seed < to; seed++) {
            String text = gen(seed);
            byte[] tb = Utf8.bytes(text);
            TextForm tf = new TextForm();
            try { tf.parse(tb); } catch (Refusal e) { System.out.println("seed " + seed + ": text refused: " + e.getMessage()); Files_write("fail-" + seed + ".txt", tb); System.exit(1); }
            byte[] name = tf.name();
            List<Make.F> fs = new ArrayList<>();
            for (Object[] s : tf.sections) fs.add(new Make.F((Integer) s[0], (Long) s[1], (byte[]) s[2]));
            byte[] fpk = Make.assemble(fs, true, r.nextInt(10));
            Scan s;
            try { s = Scan.read(fpk); } catch (Refusal e) { System.out.println("seed " + seed + ": file refused: " + e.getMessage()); Files_write("fail-" + seed + ".txt", tb); System.exit(1); return; }
            if (!Arrays.equals(s.contentName, name)) { System.out.println("seed " + seed + ": names differ"); System.exit(1); }
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            new Out(s, new Sink(o, Long.MAX_VALUE)).text();
            if (!Arrays.equals(o.toByteArray(), tb)) { System.out.println("seed " + seed + ": text differs"); Files_write("fail-" + seed + ".txt", tb); Files_write("fail-" + seed + ".out", o.toByteArray()); System.exit(1); }
            ByteArrayOutputStream g = new ByteArrayOutputStream();
            new Out(s, new Sink(g, Long.MAX_VALUE)).graph();
            edges += g.size();
            if (a.length > 2) { Files_write(a[2] + "/rt-" + seed + ".txt", tb); Files_write(a[2] + "/rt-" + seed + ".fpk", fpk); Files_write(a[2] + "/rt-" + seed + ".graph.json", g.toByteArray()); }
        }
        System.out.println("ok " + (to - from) + " round trips, graph bytes " + edges);
    }

    static void Files_write(String n, byte[] b) throws IOException { java.nio.file.Files.write(java.nio.file.Path.of(n), b); }
}
