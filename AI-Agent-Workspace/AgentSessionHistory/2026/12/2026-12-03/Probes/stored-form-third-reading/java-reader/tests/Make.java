import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.zip.Deflater;

/**
 * Test writer: text form -> binary layout, and mutants of it, each breaking one rule.
 *   java Make write <text> <out.fpk> [level]      write a file (lenient if env LENIENT=1)
 *   java Make mutants <outdir>                      write files a reader must refuse
 */
public class Make {
    static byte[] deflate(byte[] raw, int level) {
        Deflater d = new Deflater(level, true);
        d.setInput(raw);
        d.finish();
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] buf = new byte[65536];
        while (!d.finished()) { int k = d.deflate(buf); o.write(buf, 0, k); }
        d.end();
        return o.toByteArray();
    }

    static void u32(ByteArrayOutputStream o, long v) { for (int i = 0; i < 4; i++) o.write((int) (v >>> (8 * i)) & 0xff); }

    /** A frame to set down: kind, count, raw bytes; overrides for testing. */
    static class F {
        int kind; long count; byte[] raw; byte[] stored; Long rawLen, storedLen; byte[] hash;
        F(int kind, long count, byte[] raw) { this.kind = kind; this.count = count; this.raw = raw; }
        F copy() { F f = new F(kind, count, raw.clone()); f.stored = stored; f.rawLen = rawLen; f.storedLen = storedLen; f.hash = hash; return f; }
    }

    static List<F> sections(byte[] text) throws Exception {
        TextForm t = new TextForm();
        t.parse(text);
        t.name();
        List<F> out = new ArrayList<>();
        for (Object[] s : t.sections) out.add(new F((Integer) s[0], (Long) s[1], (byte[]) s[2]));
        return out;
    }

    /** Assemble: hashes of each section, then an end frame holding the name of the hashes (unless given). */
    static byte[] assemble(List<F> fs, boolean addEnd, int level) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        o.writeBytes(new byte[] {(byte) 0x89, 0x46, 0x50, 0x4B, 0x0D, 0x0A, 0x1A, 0x0A});
        List<F> all = new ArrayList<>(fs);
        if (addEnd) {
            ByteArrayOutputStream h = new ByteArrayOutputStream();
            for (F f : fs) h.writeBytes(f.hash != null ? f.hash : Sha.of(f.raw, 0, f.raw.length));
            byte[] hb = h.toByteArray();
            all.add(new F(6, fs.size(), Sha.of(hb, 0, hb.length)));
        }
        for (F f : all) {
            byte[] st = f.stored != null ? f.stored : deflate(f.raw, level);
            o.write(f.kind);
            u32(o, f.count);
            u32(o, f.rawLen != null ? f.rawLen : f.raw.length);
            u32(o, f.storedLen != null ? f.storedLen : st.length);
            o.writeBytes(f.hash != null ? f.hash : Sha.of(f.raw, 0, f.raw.length));
            o.writeBytes(st);
        }
        return o.toByteArray();
    }

    static byte[] withEnd(List<F> fs) { return assemble(fs, true, 6); }

    static byte[] varint(long v) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        while (v >= 0x80) { o.write((int) (v & 0x7f) | 0x80); v >>>= 7; }
        o.write((int) v);
        return o.toByteArray();
    }

    static byte[] cat(byte[]... ps) { ByteArrayOutputStream o = new ByteArrayOutputStream(); for (byte[] p : ps) o.writeBytes(p); return o.toByteArray(); }

    static byte[] splice(byte[] b, int at, int len, byte[] with) {
        return cat(Arrays.copyOf(b, at), with, Arrays.copyOfRange(b, at + len, b.length));
    }

    static byte[] hex(String h) {
        h = h.replace(" ", "");
        byte[] o = new byte[h.length() / 2];
        for (int i = 0; i < o.length; i++) o[i] = (byte) Integer.parseInt(h.substring(2 * i, 2 * i + 2), 16);
        return o;
    }

    static byte[] text(String s) { return s.getBytes(java.nio.charset.StandardCharsets.UTF_8); }

    static byte[] strs(String... ss) { ByteArrayOutputStream o = new ByteArrayOutputStream(); for (String s : ss) { byte[] b = text(s); o.writeBytes(varint(b.length)); o.writeBytes(b); } return o.toByteArray(); }

    static Path dir;
    static int made;

    static void put(String name, byte[] b) throws IOException { Files.write(dir.resolve(name + ".fpk"), b); made++; }

    static List<F> copy(List<F> fs) { List<F> o = new ArrayList<>(); for (F f : fs) o.add(f.copy()); return o; }

    static List<F> lenient(String t) throws Exception {
        TextForm.LENIENT = true;
        try { return sections(text(t)); } finally { TextForm.LENIENT = false; }
    }

    // The minimal file whose records' bytes are laid out in the comment of mutants().
    static final String M = "[null,\"format\",\"fact-pack\",1]\n[null,\"location\",\"\",\"\",\".md\"]\n[null,\"scanner\",\"s\"]\n"
            + "[\"a.ts\",\"file\",1,null,null]\n[\"a.ts\",\"authored\",\"\"]\n[\"a.ts\",\"entry\",{\"reason\":\"program\"}]\n"
            + "[\"a.ts\",\"symbol\",{\"name\":\"n\",\"kind\":\"k\",\"flags\":[],\"references\":[{\"role\":\"Returns\",\"types\":[{\"name\":\"T\"}]}],\"sections\":[],\"documentation\":[{\"name\":\"D\"}]}]\n"
            + "[\"a.ts\",\"dependency\",{\"label\":\"L\",\"qualifiers\":[]}]\n[\"a.ts\",\"cited-by\",[]]\n[\"a.ts\",\"re-exports\",[{\"name\":\"R\",\"flags\":[]}]]\n[null,\"end\",1]\n";

    static String two(String depLinkA, String depLinkB) {
        return "[null,\"format\",\"fact-pack\",1]\n[null,\"location\",\"docs\",\"\",\".md\"]\n[null,\"scanner\",\"s\"]\n"
                + "[\"a.ts\",\"file\",1,null,null]\n[\"a.ts\",\"authored\",\"\"]\n"
                + (depLinkA == null ? "" : "[\"a.ts\",\"dependency\",{\"label\":\"b\",\"link\":" + depLinkA + ",\"qualifiers\":[]}]\n")
                + "[\"b.ts\",\"file\",1,null,null]\n[\"b.ts\",\"authored\",\"\"]\n"
                + (depLinkB == null ? "" : "[\"b.ts\",\"dependency\",{\"label\":\"a\",\"link\":" + depLinkB + ",\"qualifiers\":[]}]\n")
                + "[null,\"end\",2]\n";
    }

    static void recMut(List<F> base, String name, int at, int len, String with) throws IOException {
        List<F> fs = copy(base);
        F r = fs.get(2);
        r.raw = splice(r.raw, at, len, hex(with));
        put(name, withEnd(fs));
    }

    static void mutants() throws Exception {
        List<F> m = sections(text(M));
        // m: [head, strings, records, paths, wires]. Records bytes of M:
        // 0:00 path  1:01 layer  2:0C fileMark  3:01 entries  4:00 reason  5:00 entryMark  6:01 authored
        // 7:01 symbols  8:02 name  9:00 symbolMark  10:03 kind  11:00 flags  12:01 refs  13:00 role  14:01 types
        // 15:04 T  16:00 typeMark  17:00 sections  18:01 docrefs  19:05 D  20:00 docMark
        // 21:01 deps  22:06 L  23:00 depMark  24:00 qualifiers  25:00 cited-by  26:01 re-exports  27:07 R  28:00 reMark  29:00 flags
        byte[] good = withEnd(m);
        Files.write(dir.resolve("../valid-minimal.fpk"), good);
        if (!Arrays.equals(m.get(2).raw, hex("00010C0100000101020003000100010400000105000106000000010700 00"))) throw new IllegalStateException("records of M not as expected");

        // ---- the signature and frames (sections 3.1 to 3.5)
        put("sig-empty-file", new byte[0]);
        put("sig-wrong", splice(good, 1, 1, hex("47")));
        put("sig-only", Arrays.copyOf(good, 8));
        put("sig-short", Arrays.copyOf(good, 5));
        put("unfinished-header-cut", Arrays.copyOf(good, 8 + 20));
        put("unfinished-stored-past-end", Arrays.copyOf(good, good.length - 3));
        put("unfinished-no-end", assemble(m, false, 6));
        put("byte-after-end", cat(good, hex("00")));
        { List<F> fs = copy(m); fs.add(1, new F(7, 0, new byte[0])); put("frame-kind-7", withEnd(fs)); }
        { List<F> fs = copy(m); fs.add(1, new F(0, 0, new byte[0])); put("frame-kind-0", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(0).count = 1; put("head-count-not-0", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(0).rawLen = 67108865L; put("limit-max-section", withEnd(fs)); }
        { List<F> fs = copy(m); F h = fs.get(0); h.stored = deflate(h.raw, 6); h.rawLen = 1032L * h.stored.length + 1025; put("limit-deflate-ratio", withEnd(fs)); }
        { // a section that inflates past 64 x file + 1 MiB, within the deflate ratio
            List<F> fs = copy(m);
            F big = new F(3, 1, new byte[2 * 1048576]);
            fs.add(3, big);
            put("limit-total-inflation", withEnd(fs));
        }
        { List<F> fs = copy(m); fs.get(0).hash = new byte[32]; put("hash-mismatch-head", withEnd(fs)); }
        { List<F> fs = copy(m); F r = fs.get(2); r.hash = Sha.of(cat(r.raw, hex("00")), 0, r.raw.length + 1); r.rawLen = (long) r.raw.length + 1; put("inflate-short-of-rawlength", withEnd(fs)); }
        { List<F> fs = copy(m); F r = fs.get(2); r.rawLen = (long) r.raw.length - 1; r.hash = Sha.of(r.raw, 0, r.raw.length - 1); put("inflate-past-rawlength", withEnd(fs)); }
        { List<F> fs = copy(m); F r = fs.get(2); r.stored = cat(deflate(r.raw, 6), hex("00")); put("deflate-byte-after-stream", withEnd(fs)); }
        { List<F> fs = copy(m); F r = fs.get(2); byte[] d = deflate(r.raw, 6); r.stored = Arrays.copyOf(d, d.length - 1); put("deflate-stream-cut", withEnd(fs)); }
        { List<F> fs = copy(m); F r = fs.get(2); r.stored = hex("FFFFFFFFFFFF"); put("deflate-garbage", withEnd(fs)); }
        { List<F> fs = copy(m); F r = fs.get(2); r.stored = cat(hex("00"), varint(r.raw.length), hex("00 00"), r.raw); put("deflate-stored-block-bad-nlen", withEnd(fs)); }
        { List<F> fs = copy(m); F r = fs.get(2); r.stored = hex("07 00"); put("deflate-reserved-block-type", withEnd(fs)); }
        { // a zlib-wrapped stream instead of raw deflate
            List<F> fs = copy(m); F r = fs.get(2);
            Deflater d = new Deflater(6, false); d.setInput(r.raw); d.finish(); byte[] buf = new byte[4096]; int k = d.deflate(buf); d.end();
            r.stored = Arrays.copyOf(buf, k); put("deflate-zlib-wrapped", withEnd(fs));
        }
        // the end
        { byte[] g = good.clone(); int endAt = g.length - 0; // find end header: last frame
            List<F> fs = copy(m); byte[] b = assemble(fs, true, 6);
            // end count wrong
            List<F> all = copy(fs); ByteArrayOutputStream h = new ByteArrayOutputStream(); for (F f : fs) h.writeBytes(Sha.of(f.raw, 0, f.raw.length));
            byte[] nm = Sha.of(h.toByteArray(), 0, h.size());
            F e = new F(6, fs.size() + 1, nm); all.add(e); put("end-count-wrong", assemble(all, false, 6));
            all = copy(fs); e = new F(6, fs.size(), cat(nm, hex("00"))); all.add(e); put("end-rawlength-33", assemble(all, false, 6));
            all = copy(fs); byte[] wrong = nm.clone(); wrong[0] ^= 1; e = new F(6, fs.size(), wrong); all.add(e); put("end-wrong-name", assemble(all, false, 6));
            all = copy(fs); e = new F(6, fs.size(), wrong); e.hash = Sha.of(nm, 0, 32); all.add(e); put("end-wrong-name-right-hash", assemble(all, false, 6));
        }
        // the order of frames
        { List<F> fs = copy(m); Collections.swap(fs, 0, 1); put("order-strings-first", withEnd(fs)); }
        { List<F> fs = copy(m); fs.add(0, fs.get(0).copy()); put("order-two-heads", withEnd(fs)); }
        { List<F> fs = copy(m); Collections.swap(fs, 3, 4); put("order-wires-before-paths", withEnd(fs)); }
        { List<F> fs = copy(m); fs.remove(4); put("order-no-wires", withEnd(fs)); }
        { List<F> fs = copy(m); fs.remove(3); put("order-no-paths", withEnd(fs)); }
        { List<F> fs = copy(m); fs.add(3, new F(2, 1, strs("zz"))); put("order-strings-not-before-records", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(1).count = 0; fs.get(1).raw = new byte[0]; put("order-strings-count-0", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(2).count = 2; put("order-records-count-wrong", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(2).count = 0; put("order-records-count-0", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(2).count = 257; put("order-records-count-257", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(3).count = 2; put("order-paths-count-wrong", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(4).count = 0; put("order-wires-count-wrong", withEnd(fs)); }
        { List<F> fs = copy(m); fs.remove(2); fs.remove(1); fs.get(1).count = 1; fs.get(2).count = 1; put("order-paths-without-records", withEnd(fs)); }
        // ---- the head (section 4.1)
        String[] heads = {
            "head-version-2", "02 00 00 03 2E6D64 01 73 00",
            "head-version-0", "00 00 00 03 2E6D64 01 73 00",
            "head-root-backslash", "01 03 615C62 00 03 2E6D64 01 73 00",
            "head-root-absolute", "01 02 2F61 00 03 2E6D64 01 73 00",
            "head-root-dotdot", "01 02 2E2E 00 03 2E6D64 01 73 00",
            "head-root-dot-segment", "01 03 612F2E 00 03 2E6D64 01 73 00",
            "head-root-empty-segment", "01 04 612F2F62 00 03 2E6D64 01 73 00",
            "head-root-trailing-slash", "01 02 612F 00 03 2E6D64 01 73 00",
            "head-root-drive", "01 03 433A61 00 03 2E6D64 01 73 00",
            "head-root-file-scheme", "01 06 46494C453A61 00 03 2E6D64 01 73 00",
            "head-root-nul", "01 03 610062 00 03 2E6D64 01 73 00",
            "head-base-bidi", "01 00 04 61E280AE 03 2E6D64 01 73 00",
            "head-base-bidi-2066", "01 00 04 61E281A6 03 2E6D64 01 73 00",
            "head-base-bidi-061C", "01 00 03 61D89C 03 2E6D64 01 73 00",
            "head-ext-slash", "01 00 00 03 2E2F64 01 73 00",
            "head-ext-backslash", "01 00 00 03 2E5C64 01 73 00",
            "head-ext-colon", "01 00 00 03 2E3A64 01 73 00",
            "head-ext-nul", "01 00 00 03 2E0064 01 73 00",
            "head-ext-bidi", "01 00 00 04 2EE2808F 01 73 00",
            "head-location-all-empty", "01 00 00 00 01 73 00",
            "head-scanner-overlong-utf8", "01 00 00 03 2E6D64 02 C0AF 00",
            "head-scanner-surrogate-utf8", "01 00 00 03 2E6D64 03 EDA080 00",
            "head-scanner-above-10ffff", "01 00 00 03 2E6D64 04 F4908080 00",
            "head-scanner-cut-sequence", "01 00 00 03 2E6D64 02 E282 00",
            "head-scanner-lone-continuation", "01 00 00 03 2E6D64 01 80 00",
            "head-scanner-byte-ff", "01 00 00 03 2E6D64 01 FF 00",
            "head-trailing-byte", "01 00 00 03 2E6D64 01 73 00 00",
            "head-text-past-end", "01 00 00 03 2E6D64 09 73 00",
            "head-leftout-count-too-big", "01 00 00 03 2E6D64 01 73 05 01 72 00 00",
            "head-leftout-cut", "01 00 00 03 2E6D64 01 73 01 01 72 00",
            "head-empty", "",
        };
        for (int i = 0; i < heads.length; i += 2) { List<F> fs = copy(m); fs.get(0).raw = hex(heads[i + 1]); put(heads[i], withEnd(fs)); }
        // ---- numbers (section 2.1)
        recMut(m, "varint-not-shortest", 1, 1, "81 00");
        recMut(m, "varint-not-shortest-zero", 1, 1, "80 00");
        recMut(m, "varint-six-bytes", 1, 1, "81 80 80 80 80 00");
        recMut(m, "varint-above-2^32-1", 1, 1, "FF FF FF FF 1F");
        recMut(m, "varint-cut-at-end", 29, 1, "80");
        // ---- strings (sections 2.2, 4.2)
        { List<F> fs = copy(m); fs.get(1).raw = strs("a.ts", "", "n", "k", "T", "D", "L", "L"); put("strings-duplicate", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(1).raw = cat(fs.get(1).raw, strs("unmet")); fs.get(1).count = 9; put("strings-unmet-string", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(1).raw = cat(fs.get(1).raw, hex("00")); put("strings-trailing-byte", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(1).raw = cat(strs("a.ts", ""), hex("02 C0 AE"), strs("k", "T", "D", "L", "R")); put("strings-overlong-utf8", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(1).raw = cat(strs("a.ts", ""), hex("03 ED B0 80"), strs("k", "T", "D", "L", "R")); put("strings-surrogate-utf8", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(1).raw = cat(strs("a.ts", ""), hex("05 6E"), strs("k", "T", "D", "L", "R")); put("strings-length-past-end", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(1).count = 7; fs.get(1).raw = strs("a.ts", "", "n", "k", "T", "D", "L"); put("strings-too-few", withEnd(fs)); }
        { List<F> fs = copy(m); F r = fs.get(2); r.raw = r.raw.clone(); r.raw[22] = 7; r.raw[27] = 6; fs.get(1).raw = strs("a.ts", "", "n", "k", "T", "D", "R", "L"); put("strings-sids-out-of-first-met-order", withEnd(fs)); }
        recMut(m, "sid-skips-ahead", 6, 1, "02");
        recMut(m, "sid-beyond-table", 22, 1, "08");
        // ---- records (section 4.3)
        recMut(m, "mark-file-bit-4", 2, 1, "1C");
        recMut(m, "mark-entry-bit1-without-bit0", 5, 1, "02");
        recMut(m, "mark-entry-bit-4", 5, 1, "10");
        recMut(m, "mark-symbol-bit-2", 9, 1, "04");
        recMut(m, "mark-type-bit-1", 16, 1, "02");
        recMut(m, "mark-type-bit-2", 16, 1, "04");
        recMut(m, "mark-type-bit-5", 16, 1, "20");
        recMut(m, "mark-doc-bit-1", 20, 1, "02");
        recMut(m, "mark-doc-bit-4", 20, 1, "10");
        recMut(m, "mark-dep-bit-1", 23, 1, "02");
        recMut(m, "mark-dep-bit-2", 23, 1, "04");
        recMut(m, "mark-reexport-bit-2", 28, 1, "04");
        recMut(m, "enum-reason-6", 4, 1, "06");
        recMut(m, "enum-role-5", 13, 1, "05");
        recMut(m, "count-entries-too-big", 3, 1, "7F");
        recMut(m, "count-flags-too-big", 29, 1, "05");
        recMut(m, "records-trailing-byte", 30, 0, "00");
        recMut(m, "records-cut", 29, 1, "");
        recMut(m, "mark-file-bit3-without-list", 2, 1, "08");
        // the record's path and the paths section (section 4.4)
        { List<F> fs = copy(m); fs.get(3).raw = cat(hex("00 04"), text("b.ts")); put("paths-not-the-records", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(3).raw = cat(hex("01 04"), text("a.ts")); put("paths-first-shared-not-0", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(3).raw = cat(hex("00 04"), text("a.ts"), hex("00")); put("paths-trailing-byte", withEnd(fs)); }
        { List<F> fs = copy(m); fs.get(3).raw = cat(hex("00 09"), text("a.ts")); put("paths-rest-past-end", withEnd(fs)); }
        // ---- paths and links in records (section 2.4), set down by a lenient writer
        String[][] pathCases = {
            {"path-empty", ""}, {"path-absolute", "/a.ts"}, {"path-backslash", "a\\\\b.ts"}, {"path-drive", "c:a.ts"},
            {"path-file-scheme", "File:a.ts"}, {"path-nul", "a\\u0000.ts"}, {"path-bidi", "a‮b.ts"}, {"path-dotdot", "a/../b.ts"},
            {"path-dot", "./a.ts"}, {"path-empty-segment", "a//b.ts"}, {"path-trailing-slash", "a/"}, {"path-just-dotdot", ".."},
        };
        for (String[] pc : pathCases) put(pc[0], withEnd(lenient(M.replace("\"a.ts\"", "\"" + pc[1] + "\""))));
        String[][] linkCases = {
            {"link-empty", ""}, {"link-absolute", "/etc/passwd"}, {"link-backslash", "\\\\server\\\\x"}, {"link-https", "https://e.com/x"},
            {"link-javascript", "javascript:alert(1)"}, {"link-data", "data:text/html,x"}, {"link-mailto", "mailto:a@b"}, {"link-drive", "C:x.md"},
            {"link-scheme-plus", "a+b-c.d:x"}, {"link-nul", "a\\u0000.md"}, {"link-bidi", "⁦a.md"}, {"link-file", "file:x.md"},
        };
        for (String[] lc : linkCases) {
            String l = "\"" + lc[1] + "\"";
            put(lc[0] + "-dependency", withEnd(lenient(M.replace("{\"label\":\"L\",", "{\"label\":\"L\",\"link\":" + l + ","))));
            put(lc[0] + "-type", withEnd(lenient(M.replace("{\"name\":\"T\"}", "{\"name\":\"T\",\"link\":" + l + "}"))));
            put(lc[0] + "-documentation", withEnd(lenient(M.replace("{\"name\":\"D\"}", "{\"name\":\"D\",\"link\":" + l + "}"))));
            put(lc[0] + "-cited-by", withEnd(lenient(M.replace("[\"a.ts\",\"cited-by\",[]]", "[\"a.ts\",\"cited-by\",[{\"label\":\"c\",\"link\":" + l + "}]]"))));
            put(lc[0] + "-entry-symbol", withEnd(lenient(M.replace("{\"reason\":\"program\"}", "{\"reason\":\"program\",\"symbol\":{\"name\":\"s\",\"link\":" + l + "}}"))));
            put(lc[0] + "-declarer", withEnd(lenient(M.replace("{\"reason\":\"program\"}", "{\"reason\":\"program\",\"declarer\":{\"label\":\"s\",\"link\":" + l + "}}"))));
            put(lc[0] + "-source", withEnd(lenient(M.replace("\"flags\":[],\"references\"", "\"flags\":[],\"source\":{\"path\":" + l + ",\"line\":1},\"references\""))));
            put(lc[0] + "-reexport-from", withEnd(lenient(M.replace("{\"name\":\"R\",\"flags\":[]}", "{\"name\":\"R\",\"from\":{\"label\":\"f\",\"link\":" + l + "},\"flags\":[]}"))));
        }
        put("location-root-dotdot", withEnd(lenient(M.replace("[null,\"location\",\"\",\"\",\".md\"]", "[null,\"location\",\"..\",\"\",\".md\"]"))));
        put("location-all-empty", withEnd(lenient(M.replace("[null,\"location\",\"\",\"\",\".md\"]", "[null,\"location\",\"\",\"\",\"\"]"))));
        // ---- order of files
        {
            String t = two(null, null).replace("\"b.ts\"", "\"0.ts\"");
            put("files-out-of-order", withEnd(lenient(t)));
            put("files-repeated", withEnd(lenient(two(null, null).replace("\"b.ts\"", "\"a.ts\""))));
        }
        // ---- wires (section 4.5)
        {
            List<F> w = sections(text(two("\"b.ts.md\"", null)));
            // wires: a -> b: "01 01", b: "00"
            if (!Arrays.equals(w.get(4).raw, hex("01 01 00"))) throw new IllegalStateException("wires not as expected: " + Sha.hex(w.get(4).raw));
            String[][] wc = {{"wires-missing", "00 00"}, {"wires-extra", "01 01 01 00"}, {"wires-self", "01 00 00"}, {"wires-past-files", "01 02 00"},
                             {"wires-count-past-files", "02 00 00 00"}, {"wires-trailing-byte", "01 01 00 00"}, {"wires-cut", "01 01"}, {"wires-gap-past-files", "02 00 05 00"}};
            for (String[] c : wc) { List<F> fs = copy(w); fs.get(4).raw = hex(c[1]); put(c[0], withEnd(fs)); }
            Files.write(dir.resolve("../valid-two-wired.fpk"), withEnd(w));
            // a type's link makes a wire too: refuse when the wires leave it out
            List<F> t = sections(text(two(null, null).replace("[\"a.ts\",\"authored\",\"\"]\n", "[\"a.ts\",\"authored\",\"\"]\n[\"a.ts\",\"symbol\",{\"name\":\"n\",\"kind\":\"k\",\"flags\":[],\"references\":[{\"role\":\"Parameters\",\"parameters\":[{\"name\":\"p\",\"types\":[{\"name\":\"B\",\"link\":\"b.ts.md\"}]}]}],\"sections\":[],\"documentation\":[]}]\n")));
            if (!Arrays.equals(t.get(4).raw, hex("01 01 00"))) throw new IllegalStateException("type wires not as expected");
            List<F> fs = copy(t); fs.get(4).raw = hex("00 00"); put("wires-missing-parameter-type", withEnd(fs));
            // a documentation link makes no wire
            List<F> d = sections(text(two(null, null).replace("[\"a.ts\",\"authored\",\"\"]\n", "[\"a.ts\",\"authored\",\"\"]\n[\"a.ts\",\"symbol\",{\"name\":\"n\",\"kind\":\"k\",\"flags\":[],\"references\":[],\"sections\":[],\"documentation\":[{\"name\":\"B\",\"link\":\"b.ts.md\"}]}]\n")));
            if (!Arrays.equals(d.get(4).raw, hex("00 00"))) throw new IllegalStateException("doc wires not as expected");
            fs = copy(d); fs.get(4).raw = hex("01 01 00"); put("wires-from-documentation-link", withEnd(fs));
        }
        // ---- many files: records frames of 256, and strings only before the records that meet them
        {
            StringBuilder sb = new StringBuilder("[null,\"format\",\"fact-pack\",1]\n[null,\"location\",\"\",\"\",\".md\"]\n[null,\"scanner\",\"s\"]\n");
            for (int i = 0; i < 300; i++) { String p = String.format("f%04d", i); sb.append("[\"" + p + "\",\"file\",1,null,null]\n[\"" + p + "\",\"authored\",\"\"]\n"); }
            sb.append("[null,\"end\",300]\n");
            List<F> g = sections(text(sb.toString()));
            Files.write(dir.resolve("../valid-300-files.fpk"), withEnd(g));
            Files.write(dir.resolve("../valid-300-files.txt"), text(sb.toString()));
            // g: head, strings(257), records(256), strings(44), records(44), paths, wires
            { List<F> fs = copy(g); fs.remove(3); put("strings-frame-missing-for-new-sids", withEnd(fs)); }
            { List<F> fs = copy(g); F a = fs.get(1), b = fs.get(3); fs.set(1, new F(2, a.count + b.count, cat(a.raw, b.raw))); fs.remove(3); put("strings-set-down-before-their-records", withEnd(fs)); }
            { List<F> fs = copy(g); fs.get(2).count = 255; fs.get(4).count = 45; put("records-first-frame-not-256", withEnd(fs)); }
            { // a single records frame of 300
                List<F> fs = copy(g); F s1 = fs.get(1), s2 = fs.get(3), r1 = fs.get(2), r2 = fs.get(4);
                List<F> o = new ArrayList<>(List.of(fs.get(0), new F(2, s1.count + s2.count, cat(s1.raw, s2.raw)), new F(3, 300, cat(r1.raw, r2.raw)), fs.get(5), fs.get(6)));
                put("records-frame-of-300", withEnd(o));
            }
        }
        // paths section: shared not the longest
        {
            List<F> p = sections(text(two(null, null).replace("\"b.ts\"", "\"ab.ts\"")));
            // paths: 00 04 a.ts | 01 04 b.ts  ->  shared 0 with rest "ab.ts" is not the longest
            List<F> fs = copy(p); fs.get(3).raw = cat(hex("00 04"), text("a.ts"), hex("00 05"), text("ab.ts")); put("paths-shared-not-longest", withEnd(fs));
            fs = copy(p); fs.get(3).raw = cat(hex("00 04"), text("a.ts"), hex("05 00")); put("paths-shared-past-previous", withEnd(fs));
        }
        System.out.println("made " + made);
    }

    public static void main(String[] a) throws Exception {
        if (a[0].equals("write")) {
            TextForm.LENIENT = "1".equals(System.getenv("LENIENT"));
            List<F> fs = sections(Files.readAllBytes(Path.of(a[1])));
            Files.write(Path.of(a[2]), assemble(fs, true, a.length > 3 ? Integer.parseInt(a[3]) : 6));
        } else {
            dir = Path.of(a[1]);
            Files.createDirectories(dir);
            mutants();
        }
    }
}
