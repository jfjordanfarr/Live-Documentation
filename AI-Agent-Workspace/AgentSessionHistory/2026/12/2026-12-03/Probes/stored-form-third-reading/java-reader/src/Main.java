import java.io.BufferedOutputStream;
import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;

public final class Main {
    static void say(OutputStream out, String s) throws IOException {
        out.write(s.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        out.flush();
    }

    static String clean(String m) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < m.length(); i++) { char c = m.charAt(i); sb.append(c < 0x20 || c == 0x7f ? ' ' : c); }
        return sb.toString();
    }

    public static void main(String[] args) {
        OutputStream out = new BufferedOutputStream(new FileOutputStream(FileDescriptor.out), 1 << 16);
        int code = 1;
        try {
            try {
                code = run(args, out);
            } catch (Refusal r) {
                say(out, "refused: " + clean(r.getMessage()) + "\n");
            } catch (OutOfMemoryError e) {
                say(out, "refused: the reader ran out of memory\n");
            } catch (java.io.UncheckedIOException | IOException e) {
                code = 3; // standard output closed early: nothing more can be said
            } catch (Throwable t) {
                say(out, "refused: the reader failed unexpectedly (" + clean(t.getClass().getSimpleName()) + ")\n");
            }
            out.flush();
        } catch (Throwable ignored) {
            code = 3;
        }
        Runtime.getRuntime().halt(code);
    }

    static byte[] load(String name) throws Refusal {
        try {
            Path p = Path.of(name);
            if (!Files.isRegularFile(p)) throw new Refusal("cannot read the file: it is not a regular file");
            if (Files.size(p) > Integer.MAX_VALUE - 16) throw new Refusal("the file is larger than this reader can hold (2 GiB)");
            return Files.readAllBytes(p);
        } catch (IOException | RuntimeException e) {
            throw new Refusal("cannot read the file");
        }
    }

    static int run(String[] args, OutputStream out) throws Refusal, IOException {
        if (args.length != 2) throw new Refusal("usage: sh run.sh read|name|graph <file>");
        String mode = args[0];
        switch (mode) {
            case "read": {
                Scan s = Scan.read(load(args[1]));
                try {
                    new Out(s, new Sink(null, s.bound)).text();
                } catch (TooLong t) {
                    throw new Refusal("the text form is refused, not the file: the file is valid, but its text would be longer than "
                            + "64 x file length + 1048576 = " + s.bound + " bytes (section 3.5)");
                }
                new Out(s, new Sink(out, Long.MAX_VALUE)).text();
                return 0;
            }
            case "graph": {
                Scan s = Scan.read(load(args[1]));
                try {
                    new Out(s, new Sink(null, s.bound)).graph();
                } catch (TooLong t) {
                    throw new Refusal("the printed graph is refused, not the file: the file is valid, but its graph printed as JSON would be longer than "
                            + "64 x file length + 1048576 = " + s.bound + " bytes (sections 3.5, 6)");
                }
                new Out(s, new Sink(out, Long.MAX_VALUE)).graph();
                return 0;
            }
            case "name": {
                TextForm t = new TextForm();
                t.parse(load(args[1]));
                say(out, Sha.hex(t.name()) + "\n");
                return 0;
            }
            case "binname": { // testing aid: the content name of a valid binary file
                Scan s = Scan.read(load(args[1]));
                say(out, Sha.hex(s.contentName) + "\n");
                return 0;
            }
            default:
                throw new Refusal("unknown mode: use read, name or graph");
        }
    }
}
