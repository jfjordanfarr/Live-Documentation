import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.zip.Inflater;

/** Mutates valid files (raw bytes, and sections re-hashed) and checks: refused cleanly, or accepted with text -> same name. */
public class Fuzz {
    static List<Make.F> frames(byte[] f) throws Exception {
        List<Make.F> out = new ArrayList<>();
        int p = 8;
        while (p < f.length) {
            int k = f[p] & 0xff;
            long c = Scan.u32(f, p + 1), raw = Scan.u32(f, p + 5), st = Scan.u32(f, p + 9);
            Inflater inf = new Inflater(true);
            inf.setInput(f, p + 45, (int) st);
            byte[] o = new byte[(int) raw];
            int n = 0;
            while (n < raw) n += inf.inflate(o, n, (int) raw - n);
            inf.end();
            if (k != 6) out.add(new Make.F(k, c, o));
            p += 45 + (int) st;
        }
        return out;
    }

    public static void main(String[] a) throws Exception {
        int rounds = Integer.parseInt(a[0]);
        long seed = Long.parseLong(a[1]);
        Random r = new Random(seed);
        List<byte[]> bases = new ArrayList<>();
        for (int i = 2; i < a.length; i++) bases.add(Files.readAllBytes(Path.of(a[i])));
        int accepted = 0, refused = 0;
        Map<String, Integer> reasons = new TreeMap<>();
        for (int round = 0; round < rounds; round++) {
            byte[] base = bases.get(r.nextInt(bases.size()));
            byte[] f;
            int how = r.nextInt(3);
            if (how == 0) { // raw bytes
                f = base.clone();
                for (int k = 1 + r.nextInt(3); k > 0; k--) f[r.nextInt(f.length)] ^= (byte) (1 << r.nextInt(8));
                if (r.nextInt(5) == 0) f = Arrays.copyOf(f, r.nextInt(f.length + 1));
            } else { // inside a section, re-hashed
                List<Make.F> fs = frames(base);
                Make.F s = fs.get(r.nextInt(fs.size()));
                byte[] x = s.raw;
                int op = r.nextInt(5);
                if (x.length == 0 || op == 0) { int at = r.nextInt(x.length + 1); x = Make.splice(x, at, 0, new byte[] {(byte) r.nextInt(256)}); }
                else if (op == 1) { x = x.clone(); x[r.nextInt(x.length)] = (byte) r.nextInt(256); }
                else if (op == 2) { x = x.clone(); x[r.nextInt(x.length)] ^= (byte) (1 << r.nextInt(8)); }
                else if (op == 3) { int at = r.nextInt(x.length); x = Make.splice(x, at, 1, new byte[0]); }
                else { x = x.clone(); int at = r.nextInt(x.length); x[at] = (byte) (x[at] + (r.nextBoolean() ? 1 : -1)); }
                s.raw = x;
                if (r.nextInt(8) == 0) s.count += r.nextBoolean() ? 1 : -1;
                f = Make.assemble(fs, true, r.nextInt(10));
            }
            try {
                Scan sc = Scan.read(f);
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                try { new Out(sc, new Sink(null, sc.bound)).text(); } catch (TooLong t) { continue; }
                new Out(sc, new Sink(o, Long.MAX_VALUE)).text();
                new Out(sc, new Sink(new ByteArrayOutputStream(), Long.MAX_VALUE)).graph();
                TextForm tf = new TextForm();
                tf.parse(o.toByteArray());
                if (!Arrays.equals(tf.name(), sc.contentName)) { System.out.println("NAME MISMATCH round " + round); Files.write(Path.of("fuzz-fail.fpk"), f); System.exit(1); }
                accepted++;
            } catch (Refusal e) {
                refused++;
                String k = e.getMessage().replaceAll("[0-9]+", "N");
                k = k.length() > 70 ? k.substring(0, 70) : k;
                reasons.merge(k, 1, Integer::sum);
            } catch (Throwable t) {
                System.out.println("CRASH round " + round + ": " + t);
                t.printStackTrace(System.out);
                Files.write(Path.of("fuzz-fail.fpk"), f);
                System.exit(1);
            }
        }
        System.out.println("accepted " + accepted + " refused " + refused + " distinct reasons " + reasons.size());
    }
}
