import java.io.*;
import java.nio.file.*;
import java.util.*;

/** Small files that would cost a naive reader much: each must be answered quickly. */
public class Hostile {
    static ByteArrayOutputStream b() { return new ByteArrayOutputStream(); }
    static void v(ByteArrayOutputStream o, long x) { o.writeBytes(Make.varint(x)); }
    static void t(ByteArrayOutputStream o, byte[] s) { v(o, s.length); o.writeBytes(s); }
    static byte[] head(String ext) { ByteArrayOutputStream o = b(); o.write(1); t(o, new byte[0]); t(o, new byte[0]); t(o, Make.text(ext)); t(o, Make.text("s")); v(o, 0); return o.toByteArray(); }
    static byte[] rep(char c, int n) { byte[] x = new byte[n]; Arrays.fill(x, (byte) c); return x; }

    static void write(String name, byte[] head, List<byte[]> strings, byte[] records, int files, byte[] paths, byte[] wires) throws IOException {
        ByteArrayOutputStream s = b();
        for (byte[] x : strings) t(s, x);
        List<Make.F> fs = new ArrayList<>(List.of(new Make.F(1, 0, head), new Make.F(2, strings.size(), s.toByteArray()), new Make.F(3, files, records),
                new Make.F(4, files, paths), new Make.F(5, files, wires)));
        byte[] f = Make.assemble(fs, true, 9);
        Files.write(Path.of(name), f);
        System.out.println(name + ": " + f.length + " bytes, inflates to " + (head.length + s.size() + records.length + paths.length + wires.length));
    }

    public static void main(String[] a) throws Exception {
        String dir = a[0];
        { // one 32 KiB string named 9,000 times: a text of ~300 MB from a few KB
            ByteArrayOutputStream r = b();
            r.write(0); v(r, 0); v(r, 0); v(r, 0); v(r, 1); v(r, 0); v(r, 1); v(r, 2); v(r, 0); v(r, 9000);
            v(r, 3); for (int i = 1; i < 9000; i++) v(r, 3);
            ByteArrayOutputStream p = b(); v(p, 0); t(p, Make.text("a.ts"));
            write(dir + "/text-bomb.fpk", head(".md"), List.of(Make.text("a.ts"), new byte[0], Make.text("L"), rep('q', 32768)), r.toByteArray(), 1, p.toByteArray(), new byte[] {0});
        }
        { // one path of 1,024 letters on 20,000 lines
            byte[] path = rep('a', 1024);
            ByteArrayOutputStream r = b();
            r.write(0); v(r, 0); v(r, 0); v(r, 0); v(r, 1); v(r, 0); v(r, 20000);
            for (int i = 0; i < 20000; i++) { v(r, 1); v(r, 0); v(r, 0); }
            ByteArrayOutputStream p = b(); v(p, 0); t(p, path);
            write(dir + "/path-lines.fpk", head(".md"), List.of(path, new byte[0]), r.toByteArray(), 1, p.toByteArray(), new byte[] {0});
        }
        { // a long label on 60,000 edges: a small file with a long printed graph
            ByteArrayOutputStream r = b();
            r.write(0); v(r, 0); v(r, 0); v(r, 0); v(r, 1); v(r, 0); v(r, 60000);
            v(r, 2); v(r, 0); v(r, 0);
            for (int i = 1; i < 60000; i++) { v(r, 2); v(r, 0); v(r, 0); }
            ByteArrayOutputStream p = b(); v(p, 0); t(p, Make.text("a.ts"));
            write(dir + "/graph-bomb.fpk", head(".md"), List.of(Make.text("a.ts"), new byte[0], rep('L', 4000)), r.toByteArray(), 1, p.toByteArray(), new byte[] {0});
        }
        { // a 4 MiB folder and 400,000 distinct links that end with the extension: quadratic for a reader that builds each link's path
            byte[] path = Make.cat(rep('d', 4 << 20), Make.text("/f.ts"));
            int n = 400000;
            List<byte[]> strs = new ArrayList<>(List.of(path, new byte[0]));
            ByteArrayOutputStream r = b();
            r.write(0); v(r, 0); v(r, 0); v(r, 0); v(r, 1); v(r, 0); v(r, n);
            for (int i = 0; i < n; i++) {
                v(r, 1); v(r, 1); v(r, 2 + i); v(r, 0);
                strs.add(Make.text((i % 3 == 0 ? "../x" : i % 3 == 1 ? "y/" : "") + Integer.toString(i, 36) + ".md"));
            }
            ByteArrayOutputStream p = b(); v(p, 0); t(p, path);
            write(dir + "/long-path-many-links.fpk", head(".md"), strs, r.toByteArray(), 1, p.toByteArray(), new byte[] {0});
        }
        { // the same 1 MiB link named from 60,000 files in different folders
            byte[] link = Make.cat(rep('z', 1 << 20), Make.text(".md"));
            int n = 60000;
            List<byte[]> strs = new ArrayList<>();
            ByteArrayOutputStream r = b(), p = b(), w = b();
            byte[] prev = new byte[0];
            List<byte[]> ps = new ArrayList<>();
            for (int i = 0; i < n; i++) ps.add(Make.text(String.format("d%06d/f.ts", i)));
            // records frames of 256: build sections in groups
            List<Make.F> fs = new ArrayList<>();
            fs.add(new Make.F(1, 0, head(".md")));
            int met = 0;
            for (int g = 0; g < n; g += 256) {
                ByteArrayOutputStream st = b(), rc = b();
                int cnt = 0;
                for (int i = g; i < Math.min(n, g + 256); i++) {
                    v(rc, met); t(st, ps.get(i)); met++; cnt++;
                    v(rc, 0); v(rc, 0); v(rc, 0);
                    if (i == 0) { v(rc, met); t(st, new byte[0]); met++; cnt++; } else v(rc, 1);
                    v(rc, 0); v(rc, 1);
                    v(rc, 1); v(rc, 1);
                    if (i == 0) { v(rc, met); t(st, link); met++; cnt++; } else v(rc, 2);
                    v(rc, 0);
                }
                fs.add(new Make.F(2, cnt, st.toByteArray()));
                fs.add(new Make.F(3, Math.min(n, g + 256) - g, rc.toByteArray()));
            }
            for (byte[] x : ps) {
                int sh = 0; while (sh < prev.length && sh < x.length && prev[sh] == x[sh]) sh++;
                v(p, sh); v(p, x.length - sh); p.write(x, sh, x.length - sh); prev = x;
                w.write(0);
            }
            fs.add(new Make.F(4, n, p.toByteArray()));
            fs.add(new Make.F(5, n, w.toByteArray()));
            byte[] f = Make.assemble(fs, true, 9);
            Files.write(Path.of(dir + "/one-long-link-many-folders.fpk"), f);
            System.out.println("one-long-link-many-folders: " + f.length + " bytes");
        }
    }
}
