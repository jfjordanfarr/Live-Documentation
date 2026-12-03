import java.nio.file.*;
import java.util.*;

/** A large valid scan, as text and binary: n files, each with links to others. */
public class Big {
    public static void main(String[] a) throws Exception {
        int n = Integer.parseInt(a[0]);
        Random r = new Random(5);
        StringBuilder t = new StringBuilder("[null,\"format\",\"fact-pack\",1]\n[null,\"location\",\".mdmd\",\"layer-4\",\".mdmd.md\"]\n[null,\"scanner\",\"big\"]\n");
        String[] ps = new String[n];
        for (int i = 0; i < n; i++) ps[i] = String.format("dir%03d/file-%07d.ts", i % 997, i);
        Arrays.sort(ps, (x, y) -> Checks.compare(Utf8.bytes(x), Utf8.bytes(y)));
        for (int i = 0; i < n; i++) {
            String P = "[\"" + ps[i] + "\",";
            t.append(P).append("\"file\",4,\"implementation\",null]\n").append(P).append("\"authored\",\"### Purpose\\n_Pending authored purpose_\"]\n");
            t.append(P).append("\"symbol\",{\"name\":\"f").append(i % 50).append("\",\"slug\":\"s0\",\"kind\":\"function\",\"flags\":[],\"references\":[{\"role\":\"Returns\",\"types\":[{\"name\":\"T\",\"link\":\"../")
             .append(ps[r.nextInt(n)]).append(".mdmd.md#t\"}]}],\"sections\":[{\"title\":\"Summary\",\"body\":[\"line ").append(r.nextInt(1000)).append("\"]}],\"documentation\":[{\"name\":\"D\",\"link\":\"../").append(ps[r.nextInt(n)]).append(".mdmd.md\"}]}]\n");
            for (int k = 0; k < 3; k++) t.append(P).append("\"dependency\",{\"label\":\"m").append(k).append("\",\"link\":\"../").append(ps[r.nextInt(n)]).append(".mdmd.md\",\"qualifiers\":[]}]\n");
        }
        t.append("[null,\"end\",").append(n).append("]\n");
        byte[] tb = Utf8.bytes(t.toString());
        Files.write(Path.of(a[1] + ".txt"), tb);
        TextForm tf = new TextForm();
        tf.parse(tb);
        tf.name();
        List<Make.F> fs = new ArrayList<>();
        for (Object[] s : tf.sections) fs.add(new Make.F((Integer) s[0], (Long) s[1], (byte[]) s[2]));
        Files.write(Path.of(a[1] + ".fpk"), Make.assemble(fs, true, 6));
    }
}
