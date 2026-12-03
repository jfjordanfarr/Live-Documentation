import java.io.IOException;
import java.io.OutputStream;
import java.security.MessageDigest;

/** A refusal: the input is not valid, or (with textOnly) its text/printed graph is past the bound. */
final class Refusal extends Exception {
    Refusal(String m) { super(m, null, false, false); }
}

/** Thrown by a counting sink when output passes the text bound (section 3.5). */
final class TooLong extends RuntimeException {
    TooLong() { super(null, null, false, false); }
}

/** A cursor over a byte range, with the layout's number forms (section 2.1). */
final class Cur {
    final byte[] b;
    int pos;
    final int end;
    final String what;

    Cur(byte[] b, int pos, int end, String what) { this.b = b; this.pos = pos; this.end = end; this.what = what; }

    int left() { return end - pos; }

    int u8() throws Refusal {
        if (pos >= end) throw new Refusal(what + " ends in the middle of an item (section 3.2)");
        return b[pos++] & 0xff;
    }

    /** LEB128, at most five bytes, shortest form, at most 2^32-1 (section 2.1). */
    long varint() throws Refusal {
        long v = 0;
        for (int i = 0; i < 5; i++) {
            if (pos >= end) throw new Refusal(what + " ends in the middle of a varint (section 2.1)");
            int x = b[pos++] & 0xff;
            if (i > 0 && x == 0) throw new Refusal(what + " holds a varint not in its shortest form (section 2.1)");
            v |= ((long) (x & 0x7f)) << (7 * i);
            if ((x & 0x80) == 0) {
                if (v > 0xFFFFFFFFL) throw new Refusal(what + " holds a varint above 2^32-1 (section 2.1)");
                return v;
            }
        }
        throw new Refusal(what + " holds a varint longer than five bytes (section 2.1)");
    }

    /** A count: refused when larger than the bytes left, each item taking at least minBytes. */
    int count(int minBytes) throws Refusal {
        long v = varint();
        if (v * minBytes > left()) throw new Refusal(what + " holds a count larger than the bytes left in its section (section 2.1)");
        return (int) v;
    }

    /** A mark: refused when a bit outside `defined` is set. */
    int mark(int defined, String name) throws Refusal {
        long v = varint();
        if ((v & ~((long) defined)) != 0) throw new Refusal(what + " holds a " + name + " with a bit the layout does not define (sections 2.1, 4.3)");
        return (int) v;
    }

    /** Non-checking forms, for re-reading bytes already checked. */
    int uv() {
        int v = 0, s = 0;
        while (true) {
            int x = b[pos++] & 0xff;
            v |= (x & 0x7f) << s;
            if ((x & 0x80) == 0) return v;
            s += 7;
        }
    }

    long uvl() { return uv() & 0xFFFFFFFFL; }

    void atEnd() throws Refusal {
        if (pos != end) throw new Refusal(what + " has bytes after its last item (section 3.2)");
    }
}

final class Utf8 {
    /** Well-formed UTF-8 by the Unicode Standard's table 3-7 (section 2.2). */
    static boolean valid(byte[] b, int off, int len) {
        int i = off, end = off + len;
        while (i < end) {
            int c = b[i] & 0xff;
            if (c < 0x80) { i++; continue; }
            int n, lo = 0x80, hi = 0xBF;
            if (c >= 0xC2 && c <= 0xDF) n = 1;
            else if (c == 0xE0) { n = 2; lo = 0xA0; }
            else if (c >= 0xE1 && c <= 0xEC) n = 2;
            else if (c == 0xED) { n = 2; hi = 0x9F; }
            else if (c >= 0xEE && c <= 0xEF) n = 2;
            else if (c == 0xF0) { n = 3; lo = 0x90; }
            else if (c >= 0xF1 && c <= 0xF3) n = 3;
            else if (c == 0xF4) { n = 3; hi = 0x8F; }
            else return false;
            if (end - i - 1 < n) return false;
            int c1 = b[i + 1] & 0xff;
            if (c1 < lo || c1 > hi) return false;
            for (int k = 2; k <= n; k++) {
                int ck = b[i + k] & 0xff;
                if (ck < 0x80 || ck > 0xBF) return false;
            }
            i += n + 1;
        }
        return true;
    }

    /** Code points of well-formed UTF-8. */
    static int[] cps(byte[] b, int off, int len) {
        int[] out = new int[len];
        int n = 0, i = off, end = off + len;
        while (i < end) {
            int c = b[i] & 0xff;
            if (c < 0x80) { out[n++] = c; i++; }
            else if (c < 0xE0) { out[n++] = ((c & 0x1f) << 6) | (b[i + 1] & 0x3f); i += 2; }
            else if (c < 0xF0) { out[n++] = ((c & 0x0f) << 12) | ((b[i + 1] & 0x3f) << 6) | (b[i + 2] & 0x3f); i += 3; }
            else { out[n++] = ((c & 0x07) << 18) | ((b[i + 1] & 0x3f) << 12) | ((b[i + 2] & 0x3f) << 6) | (b[i + 3] & 0x3f); i += 4; }
        }
        return java.util.Arrays.copyOf(out, n);
    }

    static int cpCount(byte[] b, int off, int len) {
        int n = 0;
        for (int i = off; i < off + len; i++) if ((b[i] & 0xC0) != 0x80) n++;
        return n;
    }

    static String str(byte[] b) { return new String(b, java.nio.charset.StandardCharsets.UTF_8); }

    static byte[] bytes(String s) { return s.getBytes(java.nio.charset.StandardCharsets.UTF_8); }
}

/** The checks of section 2.4 and section 4.1, on well-formed UTF-8. */
final class Checks {
    static boolean letter(int c) { return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z'); }

    static boolean digit(int c) { return c >= '0' && c <= '9'; }

    /** U+0000 or one of the twelve bidirectional controls. */
    static boolean hasNulOrBidi(byte[] b, int off, int len) {
        int end = off + len;
        for (int i = off; i < end; i++) {
            int c = b[i] & 0xff;
            if (c == 0) return true;
            if (c == 0xD8 && i + 1 < end && (b[i + 1] & 0xff) == 0x9C) return true; // U+061C
            if (c == 0xE2 && i + 2 < end) {
                int c1 = b[i + 1] & 0xff, c2 = b[i + 2] & 0xff;
                if (c1 == 0x80 && (c2 == 0x8E || c2 == 0x8F)) return true; // U+200E, U+200F
                if (c1 == 0x80 && c2 >= 0xAA && c2 <= 0xAE) return true; // U+202A..U+202E
                if (c1 == 0x81 && c2 >= 0xA6 && c2 <= 0xA9) return true; // U+2066..U+2069
            }
        }
        return false;
    }

    /** Null when a path, else the reason. */
    static String path(byte[] b, int off, int len) {
        if (len == 0) return "is empty";
        if (b[off] == '/') return "begins with /";
        for (int i = off; i < off + len; i++) if (b[i] == '\\') return "holds \\";
        if (len >= 2 && letter(b[off]) && b[off + 1] == ':') return "begins with a drive";
        if (len >= 5 && (b[off] | 0x20) == 'f' && (b[off + 1] | 0x20) == 'i' && (b[off + 2] | 0x20) == 'l'
                && (b[off + 3] | 0x20) == 'e' && b[off + 4] == ':') return "begins with file:";
        if (hasNulOrBidi(b, off, len)) return "holds U+0000 or a bidirectional control";
        int s = off, end = off + len;
        for (int i = off; i <= end; i++) {
            if (i == end || b[i] == '/') {
                int n = i - s;
                if (n == 0) return "has an empty segment";
                if (n == 1 && b[s] == '.') return "has a . segment";
                if (n == 2 && b[s] == '.' && b[s + 1] == '.') return "has a .. segment";
                s = i + 1;
            }
        }
        return null;
    }

    static String link(byte[] b, int off, int len) {
        if (len == 0) return "is empty";
        if (hasNulOrBidi(b, off, len)) return "holds U+0000 or a bidirectional control";
        if (b[off] == '/' || b[off] == '\\') return "begins with / or \\";
        if (letter(b[off])) {
            int i = off + 1;
            while (i < off + len && (letter(b[i]) || digit(b[i]) || b[i] == '+' || b[i] == '.' || b[i] == '-')) i++;
            if (i < off + len && b[i] == ':') return "begins with a URI scheme or drive";
        }
        return null;
    }

    static String folder(byte[] b) { return b.length == 0 ? null : path(b, 0, b.length); }

    static String extension(byte[] b) {
        for (byte x : b) if (x == '/' || x == '\\' || x == ':') return "holds /, \\ or :";
        if (hasNulOrBidi(b, 0, b.length)) return "holds U+0000 or a bidirectional control";
        return null;
    }

    /** Head location rules (section 4.1); null when fine. */
    static String location(byte[] root, byte[] base, byte[] ext) {
        String r;
        if ((r = folder(root)) != null) return "the root " + r;
        if ((r = folder(base)) != null) return "the baseLayer " + r;
        if ((r = extension(ext)) != null) return "the extension " + r;
        if (root.length == 0 && base.length == 0 && ext.length == 0) return "root, baseLayer and extension are all empty";
        return null;
    }

    /** Path order: bytes as unsigned, a prefix first (section 2.3). */
    static int compare(byte[] a, byte[] b) { return java.util.Arrays.compareUnsigned(a, b); }
}

final class Sha {
    static byte[] of(byte[] b, int off, int len) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            md.update(b, off, len);
            return md.digest();
        } catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }

    static String hex(byte[] h) {
        StringBuilder sb = new StringBuilder();
        for (byte x : h) sb.append(Character.forDigit((x >> 4) & 15, 16)).append(Character.forDigit(x & 15, 16));
        return sb.toString();
    }
}

/** Where text goes: counted against a bound, or written. */
final class Sink {
    final OutputStream out; // null when only counting
    final long bound;
    long n;

    Sink(OutputStream out, long bound) { this.out = out; this.bound = bound; }

    void need(long k) {
        n += k;
        if (n > bound) throw new TooLong();
    }

    void raw(byte[] b, int off, int len) {
        need(len);
        if (out != null) try { out.write(b, off, len); } catch (IOException e) { throw new java.io.UncheckedIOException(e); }
    }

    void raw(int c) {
        need(1);
        if (out != null) try { out.write(c); } catch (IOException e) { throw new java.io.UncheckedIOException(e); }
    }

    void ascii(String s) {
        need(s.length());
        if (out != null) try { for (int i = 0; i < s.length(); i++) out.write(s.charAt(i)); } catch (IOException e) { throw new java.io.UncheckedIOException(e); }
    }

    void num(long v) { ascii(Long.toString(v)); }

    private static final byte[] HEX = "0123456789abcdef".getBytes();

    /** The body of a JSON string by section 8.1, without its quotes, from well-formed UTF-8. */
    void strBody(byte[] b, int off, int len) {
        int run = off, end = off + len;
        for (int i = off; i < end; i++) {
            int c = b[i] & 0xff;
            if (c >= 0x20 && c != '"' && c != '\\') continue;
            if (i > run) raw(b, run, i - run);
            run = i + 1;
            switch (c) {
                case '"': ascii("\\\""); break;
                case '\\': ascii("\\\\"); break;
                case 0x08: ascii("\\b"); break;
                case 0x09: ascii("\\t"); break;
                case 0x0A: ascii("\\n"); break;
                case 0x0C: ascii("\\f"); break;
                case 0x0D: ascii("\\r"); break;
                default: ascii("\\u00"); raw(HEX[c >> 4]); raw(HEX[c & 15]);
            }
        }
        if (end > run) raw(b, run, end - run);
    }

    void str(byte[] b, int off, int len) { raw('"'); strBody(b, off, len); raw('"'); }

    void str(byte[] b) { str(b, 0, b.length); }
}
