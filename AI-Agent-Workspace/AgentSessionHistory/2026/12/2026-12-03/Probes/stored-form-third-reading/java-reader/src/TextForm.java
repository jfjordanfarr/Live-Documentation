import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;

/** Reads a text form (section 8) and gives the content's name of the file it describes (section 3.4). */
final class TextForm {
    // ---------------- JSON ----------------
    static final Object NULL = new Object();

    static final class JNum { final String raw; JNum(String r) { raw = r; } }

    static final class JObj { final ArrayList<String> keys = new ArrayList<>(); final ArrayList<Object> vals = new ArrayList<>(); }

    static final class Parser {
        final byte[] b;
        int p;
        final int end;
        final String where;

        Parser(byte[] b, int p, int end, String where) { this.b = b; this.p = p; this.end = end; this.where = where; }

        Refusal no(String m) { return new Refusal(where + ": " + m + " (section 8)"); }

        Object value(int depth) throws Refusal {
            if (depth > 32) throw no("nests too deep");
            if (p >= end) throw no("ends where a value should be");
            int c = b[p] & 0xff;
            switch (c) {
                case '[': {
                    p++;
                    ArrayList<Object> a = new ArrayList<>();
                    if (p < end && b[p] == ']') { p++; return a; }
                    while (true) {
                        a.add(value(depth + 1));
                        if (p >= end) throw no("an array is not closed");
                        if (b[p] == ',') { p++; continue; }
                        if (b[p] == ']') { p++; return a; }
                        throw no("an array holds something other than , or ] after a value");
                    }
                }
                case '{': {
                    p++;
                    JObj o = new JObj();
                    if (p < end && b[p] == '}') { p++; return o; }
                    while (true) {
                        if (p >= end || b[p] != '"') throw no("an object member's name is not a string");
                        o.keys.add(string());
                        if (p >= end || b[p] != ':') throw no("an object member's name is not followed by :");
                        p++;
                        o.vals.add(value(depth + 1));
                        if (p >= end) throw no("an object is not closed");
                        if (b[p] == ',') { p++; continue; }
                        if (b[p] == '}') { p++; return o; }
                        throw no("an object holds something other than , or } after a member");
                    }
                }
                case '"': return string();
                case 'n': word("null"); return NULL;
                case 't': word("true"); return Boolean.TRUE;
                case 'f': word("false"); return Boolean.FALSE;
                default:
                    if (c == '-' || (c >= '0' && c <= '9')) return number();
                    if (c == ' ' || c == '\t' || c == '\r' || c == '\n') throw no("whitespace outside a string");
                    throw no("a value that is not JSON");
            }
        }

        void word(String w) throws Refusal {
            for (int i = 0; i < w.length(); i++) if (p + i >= end || b[p + i] != w.charAt(i)) throw no("a value that is not JSON");
            p += w.length();
        }

        JNum number() throws Refusal {
            int s = p;
            if (b[p] == '-') p++;
            if (p >= end) throw no("a number that is not JSON");
            if (b[p] == '0') p++;
            else if (b[p] >= '1' && b[p] <= '9') while (p < end && b[p] >= '0' && b[p] <= '9') p++;
            else throw no("a number that is not JSON");
            if (p < end && b[p] == '.') {
                p++;
                int d = p;
                while (p < end && b[p] >= '0' && b[p] <= '9') p++;
                if (p == d) throw no("a number that is not JSON");
            }
            if (p < end && (b[p] == 'e' || b[p] == 'E')) {
                p++;
                if (p < end && (b[p] == '+' || b[p] == '-')) p++;
                int d = p;
                while (p < end && b[p] >= '0' && b[p] <= '9') p++;
                if (p == d) throw no("a number that is not JSON");
            }
            return new JNum(new String(b, s, p - s, java.nio.charset.StandardCharsets.US_ASCII));
        }

        int hex4() throws Refusal {
            if (p + 4 > end) throw no("a \\u escape cut short");
            int v = 0;
            for (int i = 0; i < 4; i++) {
                int h = LinkEngine.hexv(b[p + i]);
                if (h < 0) throw no("a \\u escape with a character that is not hexadecimal");
                v = v * 16 + h;
            }
            p += 4;
            return v;
        }

        String string() throws Refusal {
            p++;
            StringBuilder sb = new StringBuilder();
            while (true) {
                if (p >= end) throw no("a string is not closed");
                int c = b[p] & 0xff;
                if (c == '"') { p++; return sb.toString(); }
                if (c < 0x20) throw no("a string holds a raw control character");
                if (c == '\\') {
                    if (p + 1 >= end) throw no("a string ends in an escape");
                    int e = b[p + 1];
                    p += 2;
                    switch (e) {
                        case '"': sb.append('"'); break;
                        case '\\': sb.append('\\'); break;
                        case '/': sb.append('/'); break;
                        case 'b': sb.append('\b'); break;
                        case 'f': sb.append('\f'); break;
                        case 'n': sb.append('\n'); break;
                        case 'r': sb.append('\r'); break;
                        case 't': sb.append('\t'); break;
                        case 'u': {
                            int u = hex4();
                            if (u >= 0xD800 && u <= 0xDBFF) {
                                if (p + 6 <= end && b[p] == '\\' && b[p + 1] == 'u') {
                                    p += 2;
                                    int lo = hex4();
                                    if (lo < 0xDC00 || lo > 0xDFFF) throw no("an unpaired surrogate escape");
                                    sb.append((char) u).append((char) lo);
                                } else throw no("an unpaired surrogate escape");
                            } else if (u >= 0xDC00 && u <= 0xDFFF) throw no("an unpaired surrogate escape");
                            else sb.append((char) u);
                            break;
                        }
                        default: throw no("a string holds an escape JSON does not have");
                    }
                    continue;
                }
                int n = c < 0x80 ? 1 : c < 0xE0 ? 2 : c < 0xF0 ? 3 : 4;
                sb.appendCodePoint(Utf8.cps(b, p, n)[0]);
                p += n;
            }
        }
    }

    /** Section 8.1's one form of a value. */
    static void write(Sink k, Object v) {
        if (v == NULL) k.ascii("null");
        else if (v == Boolean.TRUE) k.ascii("true");
        else if (v == Boolean.FALSE) k.ascii("false");
        else if (v instanceof JNum) k.ascii(((JNum) v).raw);
        else if (v instanceof String) k.str(Utf8.bytes((String) v));
        else if (v instanceof JObj) {
            JObj o = (JObj) v;
            k.raw('{');
            for (int i = 0; i < o.keys.size(); i++) {
                if (i > 0) k.raw(',');
                k.str(Utf8.bytes(o.keys.get(i)));
                k.raw(':');
                write(k, o.vals.get(i));
            }
            k.raw('}');
        } else {
            List<?> a = (List<?>) v;
            k.raw('[');
            for (int i = 0; i < a.size(); i++) { if (i > 0) k.raw(','); write(k, a.get(i)); }
            k.raw(']');
        }
    }

    // ---------------- the facts ----------------
    static final class Entry { int reason; String symName, symLink, command, declLabel, declLink; }
    static final class Type { String name, link; boolean array, promise; }
    static final class Param { String name; List<Type> types; }
    static final class Ref { int role; List<Type> types; List<Param> params; }
    static final class Sect { String title; List<String> body; }
    static final class DocRef { String name, element, link; }
    static final class Sym { String name, slug, kind, srcPath; long srcLine; List<String> flags; List<Ref> refs; List<Sect> sections; List<DocRef> docs; }
    static final class Dep { String label, link; List<String> symbols, quals; }
    static final class Cited { String label, link; }
    static final class ReExp { String name, slug, fromLabel, fromLink; List<String> flags; }
    static final class TFile {
        String path; byte[] pathBytes; long layer; String arch, gen, authored;
        final List<Entry> entries = new ArrayList<>(); final List<Sym> syms = new ArrayList<>(); final List<Dep> deps = new ArrayList<>();
        List<Cited> cited; List<ReExp> reexp;
    }

    String root, base, ext, scanner;
    final List<String> loReason = new ArrayList<>(), loDetail = new ArrayList<>();
    final List<Long> loNum = new ArrayList<>();
    final List<TFile> files = new ArrayList<>();

    /** Testing aid only: when set, the writer skips the fact checks of section 2.4, 4.1 and order, to make files a reader must refuse. */
    static boolean LENIENT = false;

    String where;

    Refusal no(String m) { return new Refusal(where + ": " + m); }

    String str(Object v, String name) throws Refusal {
        if (!(v instanceof String)) throw no(name + " is not a string (section 8)");
        return (String) v;
    }

    String strOrNull(Object v, String name) throws Refusal { return v == NULL ? null : str(v, name); }

    long num(Object v, String name) throws Refusal {
        if (!(v instanceof JNum)) throw no(name + " is not a number (section 8)");
        String r = ((JNum) v).raw;
        if (!r.matches("0|[1-9][0-9]{0,9}")) throw no(name + " is not a whole number written in its one form (section 8.1)");
        long x = Long.parseLong(r);
        if (x > 0xFFFFFFFFL) throw no(name + " is above 2^32-1 (sections 2.1, 8.1)");
        return x;
    }

    List<?> arr(Object v, String name) throws Refusal {
        if (!(v instanceof List)) throw no(name + " is not an array (section 8)");
        return (List<?>) v;
    }

    List<String> strs(Object v, String name) throws Refusal {
        List<String> o = new ArrayList<>();
        for (Object x : arr(v, name)) o.add(str(x, "an item of " + name));
        return o;
    }

    boolean flag(Object v, String name) throws Refusal {
        if (v == null) return false;
        if (v != Boolean.TRUE) throw no(name + " is present but not true (section 8)");
        return true;
    }

    String link(Object v, String name) throws Refusal {
        if (v == null) return null;
        String s = str(v, name);
        byte[] b = Utf8.bytes(s);
        String r = LENIENT ? null : Checks.link(b, 0, b.length);
        if (r != null) throw no(name + " " + r + " (section 2.4)");
        return s;
    }

    /** The members of an object, in the one order: "?x" is optional; values come back by place, null when absent. */
    Object[] obj(Object v, String name, String... spec) throws Refusal {
        if (!(v instanceof JObj)) throw no(name + " is not an object (section 8)");
        JObj o = (JObj) v;
        Object[] out = new Object[spec.length];
        int at = 0;
        for (int i = 0; i < o.keys.size(); i++) {
            String key = o.keys.get(i);
            int found = -1;
            for (int s = at; s < spec.length; s++) {
                String want = spec[s].startsWith("?") ? spec[s].substring(1) : spec[s];
                if (want.equals(key)) { found = s; break; }
                if (!spec[s].startsWith("?")) throw no(name + " lacks its member \"" + want + "\", or holds its members out of order (section 8)");
            }
            if (found < 0) throw no(name + " holds a member \"" + key + "\" it does not have there, or twice, or out of order (section 8)");
            out[found] = o.vals.get(i);
            at = found + 1;
        }
        for (int s = at; s < spec.length; s++)
            if (!spec[s].startsWith("?")) throw no(name + " lacks its member \"" + spec[s] + "\" (section 8)");
        return out;
    }

    static int indexOf(String[] a, String s) { for (int i = 0; i < a.length; i++) if (a[i].equals(s)) return i; return -1; }

    List<Type> types(Object v) throws Refusal {
        List<Type> o = new ArrayList<>();
        for (Object x : arr(v, "a reference's types")) {
            Object[] m = obj(x, "a type", "name", "?link", "?array", "?promise");
            Type t = new Type();
            t.name = str(m[0], "a type's name");
            t.link = link(m[1], "a type's link");
            t.array = flag(m[2], "a type's array");
            t.promise = flag(m[3], "a type's promise");
            o.add(t);
        }
        return o;
    }

    Entry entry(Object v) throws Refusal {
        Object[] m = obj(v, "an entry", "reason", "?symbol", "?command", "?declarer");
        Entry e = new Entry();
        e.reason = indexOf(Out.REASONS, str(m[0], "an entry's reason"));
        if (e.reason < 0) throw no("an entry's reason is not one of the six words (section 4.3)");
        if (m[1] != null) {
            Object[] s = obj(m[1], "an entry's symbol", "name", "?link");
            e.symName = str(s[0], "an entry's symbol's name");
            e.symLink = link(s[1], "an entry's symbol's link");
        }
        if (m[2] != null) e.command = str(m[2], "an entry's command");
        if (m[3] != null) {
            Object[] d = obj(m[3], "an entry's declarer", "label", "link");
            e.declLabel = str(d[0], "a declarer's label");
            e.declLink = link(d[1], "a declarer's link");
        }
        return e;
    }

    Sym symbol(Object v) throws Refusal {
        Object[] m = obj(v, "a symbol", "name", "?slug", "kind", "flags", "?source", "references", "sections", "documentation");
        Sym s = new Sym();
        s.name = str(m[0], "a symbol's name");
        if (m[1] != null) s.slug = str(m[1], "a symbol's slug");
        s.kind = str(m[2], "a symbol's kind");
        s.flags = strs(m[3], "a symbol's flags");
        if (m[4] != null) {
            Object[] src = obj(m[4], "a symbol's source", "path", "line");
            s.srcPath = link(src[0], "a source's path");
            s.srcLine = num(src[1], "a source's line");
        }
        s.refs = new ArrayList<>();
        for (Object x : arr(m[5], "a symbol's references")) {
            if (!(x instanceof JObj)) throw no("a reference is not an object (section 8)");
            JObj o = (JObj) x;
            Ref r = new Ref();
            Object role = o.keys.isEmpty() ? null : o.vals.get(0);
            boolean params = role instanceof String && role.equals("Parameters");
            Object[] rm = params ? obj(x, "a reference", "role", "parameters") : obj(x, "a reference", "role", "types");
            r.role = indexOf(Out.ROLES, str(rm[0], "a reference's role"));
            if (r.role < 0) throw no("a reference's role is not one of the five words (section 4.3)");
            if (params) {
                r.params = new ArrayList<>();
                for (Object y : arr(rm[1], "a reference's parameters")) {
                    Object[] pm = obj(y, "a parameter", "name", "types");
                    Param p = new Param();
                    p.name = str(pm[0], "a parameter's name");
                    p.types = types(pm[1]);
                    r.params.add(p);
                }
            } else r.types = types(rm[1]);
            s.refs.add(r);
        }
        s.sections = new ArrayList<>();
        for (Object x : arr(m[6], "a symbol's sections")) {
            Object[] sm = obj(x, "a section", "title", "body");
            Sect t = new Sect();
            t.title = str(sm[0], "a section's title");
            t.body = strs(sm[1], "a section's body");
            s.sections.add(t);
        }
        s.docs = new ArrayList<>();
        for (Object x : arr(m[7], "a symbol's documentation")) {
            Object[] dm = obj(x, "a documentation reference", "name", "?element", "?link");
            DocRef d = new DocRef();
            d.name = str(dm[0], "a documentation reference's name");
            if (dm[1] != null) d.element = str(dm[1], "a documentation reference's element");
            d.link = link(dm[2], "a documentation reference's link");
            s.docs.add(d);
        }
        return s;
    }

    Dep dependency(Object v) throws Refusal {
        Object[] m = obj(v, "a dependency", "label", "?link", "?symbols", "qualifiers");
        Dep d = new Dep();
        d.label = str(m[0], "a dependency's label");
        d.link = link(m[1], "a dependency's link");
        if (m[2] != null) d.symbols = strs(m[2], "a dependency's symbols");
        d.quals = strs(m[3], "a dependency's qualifiers");
        return d;
    }

    static final String[] KINDS = {"file", "authored", "entry", "symbol", "dependency", "cited-by", "re-exports"};

    void parse(byte[] t) throws Refusal {
        where = "the text";
        if (t.length >= 3 && (t[0] & 0xff) == 0xEF && (t[1] & 0xff) == 0xBB && (t[2] & 0xff) == 0xBF) throw no("begins with a byte-order mark (section 8)");
        if (!Utf8.valid(t, 0, t.length)) throw no("is not well-formed UTF-8 (sections 2.2, 8)");
        for (byte x : t) if (x == '\r') throw no("holds a CR (section 8)");
        if (t.length == 0) throw no("is empty: it has no format line (section 8)");
        if (t[t.length - 1] != '\n') throw no("its last line does not end with LF (section 8)");
        int lineNo = 0, s = 0;
        int state = 0; // 0 format, 1 location, 2 scanner, 3 left-outs/files, 4 after end
        TFile curF = null;
        int rank = -1;
        ByteArrayOutputStream again = new ByteArrayOutputStream();
        for (int i = 0; i < t.length; i++) {
            if (t[i] != '\n') continue;
            lineNo++;
            where = "line " + lineNo;
            int a = s, e = i;
            s = i + 1;
            if (state == 4) throw no("comes after the end line (section 8)");
            Parser p = new Parser(t, a, e, where);
            Object v = p.value(0);
            if (p.p != e) throw no("holds something after its JSON value (section 8)");
            again.reset();
            write(new Sink(again, Long.MAX_VALUE), v);
            if (!Arrays.equals(again.toByteArray(), 0, again.size(), t, a, e)) throw no("is not written in the one form of section 8.1");
            if (!(v instanceof List)) throw no("is not an array (section 8)");
            List<?> L = (List<?>) v;
            if (L.size() < 2 || !(L.get(1) instanceof String)) throw no("is not a line of the text form (section 8)");
            String kind = (String) L.get(1);
            Object first = L.get(0);
            if (state == 0) {
                if (!(first == NULL && kind.equals("format") && L.size() == 4 && "fact-pack".equals(L.get(2))
                        && L.get(3) instanceof JNum && ((JNum) L.get(3)).raw.equals("1")))
                    throw no("is not exactly [null,\"format\",\"fact-pack\",1] (section 8)");
                state = 1;
                continue;
            }
            if (state == 1) {
                if (first != NULL || !kind.equals("location") || L.size() != 5) throw no("is not the location line (section 8)");
                root = str(L.get(2), "the root");
                base = str(L.get(3), "the baseLayer");
                ext = str(L.get(4), "the extension");
                String r = LENIENT ? null : Checks.location(Utf8.bytes(root), Utf8.bytes(base), Utf8.bytes(ext));
                if (r != null) throw no("the location is refused: " + r + " (sections 2.4, 4.1)");
                state = 2;
                continue;
            }
            if (state == 2) {
                if (first != NULL || !kind.equals("scanner") || L.size() != 3) throw no("is not the scanner line (section 8)");
                scanner = str(L.get(2), "the scanner");
                state = 3;
                continue;
            }
            if (first == NULL) {
                if (kind.equals("left-out")) {
                    if (!files.isEmpty()) throw no("a left-out line comes after a file's lines (section 8)");
                    if (L.size() != 5) throw no("is not a left-out line (section 8)");
                    loReason.add(str(L.get(2), "a left-out reason"));
                    loNum.add(num(L.get(3), "a left-out number"));
                    loDetail.add(str(L.get(4), "a left-out detail"));
                    continue;
                }
                if (kind.equals("end")) {
                    if (L.size() != 3) throw no("is not the end line (section 8)");
                    long n = num(L.get(2), "the end's number");
                    if (n != files.size()) throw no("the end's number " + n + " is not the count of files, " + files.size() + " (section 8)");
                    if (curF != null && rank < 1) throw no("a file has no authored line (section 8)");
                    state = 4;
                    continue;
                }
                throw no("is a line of a kind the text form does not have, or out of its place (section 8)");
            }
            String path = str(first, "a line's path");
            int r = indexOf(KINDS, kind);
            if (r < 0) throw no("is a line of a kind the text form does not have (section 8)");
            if (r == 0) {
                if (curF != null && rank < 1) throw no("a file has no authored line (section 8)");
                byte[] pb = Utf8.bytes(path);
                String why = LENIENT ? null : Checks.path(pb, 0, pb.length);
                if (why != null) throw no("the path " + why + " (section 2.4)");
                if (curF != null && !LENIENT && Checks.compare(curF.pathBytes, pb) >= 0)
                    throw no("the files are not in strict path order, or a path repeats (sections 2.3, 8)");
                if (L.size() != 5) throw no("is not a file line (section 8)");
                TFile nf = new TFile();
                nf.path = path;
                nf.pathBytes = pb;
                nf.layer = num(L.get(2), "the layer");
                nf.arch = strOrNull(L.get(3), "the archetype");
                nf.gen = strOrNull(L.get(4), "generatedAt");
                files.add(nf);
                curF = nf;
                rank = 0;
                continue;
            }
            if (curF == null || !curF.path.equals(path)) throw no("a file's line does not follow that file's file line (section 8)");
            if (rank == 0 && r != 1) throw no("a file line is not followed by its authored line (section 8)");
            if (r < rank || (r == rank && (r == 1 || r >= 5))) throw no("a file's lines are out of their one order, or a line that comes once comes twice (section 8)");
            rank = r;
            if (L.size() != 3) throw no("is not a well-formed " + kind + " line (section 8)");
            Object x = L.get(2);
            switch (r) {
                case 1: curF.authored = str(x, "the authored words"); break;
                case 2: curF.entries.add(entry(x)); break;
                case 3: curF.syms.add(symbol(x)); break;
                case 4: curF.deps.add(dependency(x)); break;
                case 5: {
                    curF.cited = new ArrayList<>();
                    for (Object y : arr(x, "the cited-by list")) {
                        Object[] m = obj(y, "a cited-by item", "label", "link");
                        Cited c = new Cited();
                        c.label = str(m[0], "a cited-by label");
                        c.link = link(m[1], "a cited-by link");
                        curF.cited.add(c);
                    }
                    break;
                }
                default: {
                    curF.reexp = new ArrayList<>();
                    for (Object y : arr(x, "the re-exports list")) {
                        Object[] m = obj(y, "a re-export", "name", "?slug", "?from", "flags");
                        ReExp re = new ReExp();
                        re.name = str(m[0], "a re-export's name");
                        if (m[1] != null) re.slug = str(m[1], "a re-export's slug");
                        if (m[2] != null) {
                            Object[] fr = obj(m[2], "a re-export's from", "label", "link");
                            re.fromLabel = str(fr[0], "a from's label");
                            re.fromLink = link(fr[1], "a from's link");
                        }
                        re.flags = strs(m[3], "a re-export's flags");
                        curF.reexp.add(re);
                    }
                }
            }
        }
        where = "the text";
        if (state < 4) throw no("has no end line (section 8)");
    }

    // ---------------- the layout ----------------
    static final class Buf {
        byte[] a = new byte[256];
        int n;
        final String what;

        Buf(String what) { this.what = what; }

        void put(int x) throws Refusal {
            if (n == a.length) {
                if (n >= Scan.MAX_SECTION) throw new Refusal("the facts need " + what + " longer than MAX_SECTION, 67108864 bytes (sections 3.5, 8)");
                a = Arrays.copyOf(a, (int) Math.min(Scan.MAX_SECTION + 1, 2L * a.length));
            }
            a[n++] = (byte) x;
            if (n > Scan.MAX_SECTION) throw new Refusal("the facts need " + what + " longer than MAX_SECTION, 67108864 bytes (sections 3.5, 8)");
        }

        void varint(long v) throws Refusal {
            while (v >= 0x80) { put((int) (v & 0x7f) | 0x80); v >>>= 7; }
            put((int) v);
        }

        void bytes(byte[] b) throws Refusal { for (byte x : b) put(x); }

        void text(String s) throws Refusal { byte[] b = Utf8.bytes(s); varint(b.length); bytes(b); }

        byte[] hash() { return Sha.of(a, 0, n); }
    }

    final HashMap<String, Integer> sids = new HashMap<>();
    List<String> fresh;
    Buf rec;

    void sid(String s) throws Refusal {
        Integer id = sids.get(s);
        if (id == null) { id = sids.size(); sids.put(s, id); fresh.add(s); }
        rec.varint(id);
    }

    void sids(List<String> l) throws Refusal { rec.varint(l.size()); for (String s : l) sid(s); }

    void types(List<Type> ts) throws Refusal {
        rec.varint(ts.size());
        for (Type t : ts) {
            sid(t.name);
            rec.varint((t.link != null ? 1 : 0) | (t.array ? 8 : 0) | (t.promise ? 16 : 0));
            if (t.link != null) sid(t.link);
        }
    }

    void record(TFile f) throws Refusal {
        sid(f.path);
        rec.varint(f.layer);
        rec.varint((f.arch != null ? 1 : 0) | (f.gen != null ? 2 : 0) | (f.cited != null ? 4 : 0) | (f.reexp != null ? 8 : 0));
        if (f.arch != null) sid(f.arch);
        rec.varint(f.entries.size());
        for (Entry e : f.entries) {
            rec.varint(e.reason);
            rec.varint((e.symName != null ? 1 : 0) | (e.symLink != null ? 2 : 0) | (e.command != null ? 4 : 0) | (e.declLabel != null ? 8 : 0));
            if (e.symName != null) sid(e.symName);
            if (e.symLink != null) sid(e.symLink);
            if (e.command != null) sid(e.command);
            if (e.declLabel != null) { sid(e.declLabel); sid(e.declLink); }
        }
        if (f.gen != null) sid(f.gen);
        sid(f.authored);
        rec.varint(f.syms.size());
        for (Sym s : f.syms) {
            sid(s.name);
            rec.varint((s.slug != null ? 1 : 0) | (s.srcPath != null ? 2 : 0));
            if (s.slug != null) sid(s.slug);
            sid(s.kind);
            sids(s.flags);
            if (s.srcPath != null) { sid(s.srcPath); rec.varint(s.srcLine); }
            rec.varint(s.refs.size());
            for (Ref r : s.refs) {
                rec.varint(r.role);
                if (r.role == 4) {
                    rec.varint(r.params.size());
                    for (Param p : r.params) { sid(p.name); types(p.types); }
                } else types(r.types);
            }
            rec.varint(s.sections.size());
            for (Sect t : s.sections) { sid(t.title); sids(t.body); }
            rec.varint(s.docs.size());
            for (DocRef d : s.docs) {
                sid(d.name);
                rec.varint((d.link != null ? 1 : 0) | (d.element != null ? 8 : 0));
                if (d.element != null) sid(d.element);
                if (d.link != null) sid(d.link);
            }
        }
        rec.varint(f.deps.size());
        for (Dep d : f.deps) {
            sid(d.label);
            rec.varint((d.link != null ? 1 : 0) | (d.symbols != null ? 8 : 0));
            if (d.link != null) sid(d.link);
            if (d.symbols != null) sids(d.symbols);
            sids(d.quals);
        }
        if (f.cited != null) {
            rec.varint(f.cited.size());
            for (Cited c : f.cited) { sid(c.label); sid(c.link); }
        }
        if (f.reexp != null) {
            rec.varint(f.reexp.size());
            for (ReExp r : f.reexp) {
                sid(r.name);
                rec.varint((r.slug != null ? 1 : 0) | (r.fromLabel != null ? 2 : 0));
                if (r.slug != null) sid(r.slug);
                if (r.fromLabel != null) { sid(r.fromLabel); sid(r.fromLink); }
                sids(r.flags);
            }
        }
    }

    /** The content's name: SHA-256 of the hashes of every section before the end (section 3.4). */
    /** The uncompressed sections before the end, in order: kind, count, bytes. */
    final ArrayList<Object[]> sections = new ArrayList<>();

    void section(int kind, long count, Buf b) { sections.add(new Object[] {kind, count, Arrays.copyOf(b.a, b.n)}); }

    byte[] name() throws Refusal {
        ArrayList<byte[]> hashes = new ArrayList<>();
        Buf head = new Buf("a head");
        head.put(1);
        head.text(root); head.text(base); head.text(ext); head.text(scanner);
        head.varint(loReason.size());
        for (int i = 0; i < loReason.size(); i++) { head.text(loReason.get(i)); head.varint(loNum.get(i)); head.text(loDetail.get(i)); }
        hashes.add(head.hash());
        section(1, 0, head);
        for (int g = 0; g * 256 < files.size(); g++) {
            fresh = new ArrayList<>();
            rec = new Buf("a records section");
            for (int i = g * 256; i < Math.min(files.size(), g * 256 + 256); i++) record(files.get(i));
            if (!fresh.isEmpty()) {
                Buf st = new Buf("a strings section");
                for (String s : fresh) st.text(s);
                hashes.add(st.hash());
                section(2, fresh.size(), st);
            }
            hashes.add(rec.hash());
            section(3, Math.min(files.size(), g * 256 + 256) - g * 256, rec);
            rec = null;
        }
        int n = files.size();
        byte[][] paths = new byte[n][];
        int[] shared = new int[n];
        Buf pb = new Buf("a paths section");
        for (int i = 0; i < n; i++) {
            paths[i] = files.get(i).pathBytes;
            if (i > 0) {
                int mm = Arrays.mismatch(paths[i - 1], paths[i]);
                shared[i] = mm < 0 ? paths[i].length : mm;
            }
            pb.varint(shared[i]);
            pb.varint(paths[i].length - shared[i]);
            for (int q = shared[i]; q < paths[i].length; q++) pb.put(paths[i][q]);
        }
        hashes.add(pb.hash());
        section(4, n, pb);
        LinkEngine eng = new LinkEngine(Utf8.bytes(root), Utf8.bytes(base), Utf8.bytes(ext), paths, shared);
        HashMap<String, LinkEngine.Info> infos = new HashMap<>();
        Buf wb = new Buf("a wires section");
        IntList w = new IntList();
        for (int i = 0; i < n; i++) {
            TFile f = files.get(i);
            eng.beginFile(i);
            w.clear();
            ArrayList<String> links = new ArrayList<>();
            for (Dep d : f.deps) if (d.link != null) links.add(d.link);
            for (Sym s : f.syms)
                for (Ref r : s.refs) {
                    if (r.params != null) { for (Param p : r.params) for (Type t : p.types) if (t.link != null) links.add(t.link); }
                    else for (Type t : r.types) if (t.link != null) links.add(t.link);
                }
            for (String l : links) {
                LinkEngine.Info li = infos.get(l);
                if (li == null) { byte[] b = Utf8.bytes(l); infos.put(l, li = eng.parse(b, 0, b.length)); }
                int t = eng.resolve(li);
                if (t >= 0) w.add(t);
            }
            w.sortUniqueWithout(i);
            wb.varint(w.n);
            for (int q = 0; q < w.n; q++) wb.varint(q == 0 ? w.get(0) : w.get(q) - w.get(q - 1) - 1);
        }
        hashes.add(wb.hash());
        section(5, n, wb);
        byte[] all = new byte[32 * hashes.size()];
        for (int i = 0; i < hashes.size(); i++) System.arraycopy(hashes.get(i), 0, all, 32 * i, 32);
        return Sha.of(all, 0, all.length);
    }
}
