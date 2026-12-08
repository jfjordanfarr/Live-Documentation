import { describe, expect, it } from "vitest";

import { BINARY_SNIFF_BYTES, isBinaryContent } from "../live-docs/archetype";
import { readSourceReading, readSourceText } from "./sourceText";
import { canonicalTextBytes, type FileHost, getDiskFallback, setDiskFallback, workspaceReads } from "./workspaceFiles";
import { folderChildren, pathKind } from "./workspaceProbes";

/** A host over files held in memory, counting what it is asked; a file named in `failing` fails once with EMFILE. */
function countingHost(files: Record<string, Uint8Array>, failing = new Set<string>()): FileHost & { asked: string[] } {
  const asked: string[] = [];
  const absent = (file: string): Error => Object.assign(new Error(`ENOENT: no such file or directory, open '${file}'`), { code: "ENOENT", syscall: "open", errno: -2 });
  return {
    asked,
    async read(file) {
      asked.push(`read ${file}`);
      if (failing.delete(file)) throw Object.assign(new Error(`EMFILE: too many open files, open '${file}'`), { code: "EMFILE", syscall: "open", errno: -24 });
      if (!(file in files)) throw absent(file);
      return files[file];
    },
    async head(file, bytes) {
      asked.push(`head ${file}`);
      if (!(file in files)) throw absent(file);
      return files[file].subarray(0, bytes);
    },
    async size(file) {
      asked.push(`size ${file}`);
      if (failing.delete(file)) throw Object.assign(new Error(`EMFILE: too many open files, stat '${file}'`), { code: "EMFILE", syscall: "stat", errno: -24 });
      if (!(file in files)) throw absent(file);
      return files[file].byteLength;
    },
    async entries(folder) {
      asked.push(`entries ${folder}`);
      const prefix = folder.endsWith("/") ? folder : `${folder}/`;
      const foundFiles = new Set<string>();
      const foundFolders = new Set<string>();
      for (const file of Object.keys(files)) {
        if (!file.startsWith(prefix)) continue;
        const rest = file.slice(prefix.length);
        const slash = rest.indexOf("/");
        if (slash === -1) foundFiles.add(rest);
        else foundFolders.add(rest.slice(0, slash));
      }
      return { files: [...foundFiles].sort(), folders: [...foundFolders].sort() };
    }
  };
}

const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);
const utf16le = (text: string): Uint8Array => new Uint8Array(Buffer.from(text, "utf16le"));
const utf16be = (text: string): Uint8Array => {
  const buf = Buffer.from(text, "utf16le");
  buf.swap16();
  return new Uint8Array(buf);
};
const utf32 = (text: string, endian: "le" | "be"): Uint8Array => {
  const points = [...text].map((ch) => ch.codePointAt(0)!);
  const out = new Uint8Array(points.length * 4);
  const view = new DataView(out.buffer);
  for (let i = 0; i < points.length; i += 1) view.setUint32(i * 4, points[i], endian === "le");
  return out;
};
const concat = (...parts: Array<Uint8Array | readonly number[]>): Uint8Array => {
  const arrays = parts.map((part) => (part instanceof Uint8Array ? part : Uint8Array.from(part)));
  const out = new Uint8Array(arrays.reduce((sum, part) => sum + part.byteLength, 0));
  let offset = 0;
  for (const part of arrays) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
};

/** A binary test of a run's reads: a NUL within the first eight bytes. */
const TEST = { bytes: 8, isBinary: (head: Uint8Array): boolean => head.includes(0) };

/** The production binary test used by `runLiveDocs`. */
const PROD_TEST = { bytes: BINARY_SNIFF_BYTES, isBinary: isBinaryContent };

describe("a run's reads of its files", () => {
  it("read each file once through the host, decoded once, for every reader that asks", async () => {
    const host = countingHost({ "/ws/a.cs": utf8("class A {}") });
    const reads = workspaceReads(host, TEST);
    const [first, second] = await Promise.all([readSourceText("/ws/a.cs", reads), readSourceText("/ws/a.cs", reads)]);
    expect([first, second, await readSourceText("/ws/a.cs", reads)]).toEqual(["class A {}", "class A {}", "class A {}"]);
    expect(host.asked).toEqual(["read /ws/a.cs"]);
    expect(await reads.readingOf("/ws/a.cs")).toEqual({ encoding: "utf-8", text: "class A {}" });
  });

  it("answer the binary test from a file's whole read, and ask the host for the first bytes of a file not read whole, once", async () => {
    const host = countingHost({ "/ws/a.cs": utf8("class A {}"), "/ws/logo.png": Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3, 4, 5]) });
    const reads = workspaceReads(host, TEST);
    await reads.readingOf("/ws/a.cs");
    expect(await reads.isBinary("/ws/a.cs")).toBe(false);
    expect(await reads.isBinary("/ws/logo.png")).toBe(true);
    expect(await reads.isBinary("/ws/logo.png")).toBe(true);
    expect(host.asked).toEqual(["read /ws/a.cs", "head /ws/logo.png"]);
  });

  it("test only a file's first bytes, once, from its whole read", async () => {
    // A NUL past the first eight bytes is not the test's to see, as git looks no further than its window.
    const whole = Buffer.concat([Buffer.alloc(8, 0x61), Buffer.alloc(64 * 1024, 0)]);
    const seen: number[] = [];
    const reads = workspaceReads({ read: async () => whole, head: async () => new Uint8Array() }, { bytes: 8, isBinary: (head) => (seen.push(head.length), head.includes(0)) });
    await reads.readingOf("/ws/big.cs");
    expect(await reads.isBinary("/ws/big.cs")).toBe(false);
    expect(await reads.isBinary("/ws/big.cs")).toBe(false);
    expect(seen).toEqual([8]);
  });

  it("keep no failure: the reader that asked meets it, as the machine's or the file's, and the next to ask reads again", async () => {
    const host = countingHost({ "/ws/a.cs": utf8("class A {}") }, new Set(["/ws/a.cs"]));
    const reads = workspaceReads(host, TEST);
    await expect(readSourceText("/ws/a.cs", reads)).rejects.toMatchObject({ code: "EMFILE" });
    expect(await readSourceText("/ws/a.cs", reads)).toBe("class A {}");
    await expect(readSourceText("/ws/missing.cs", reads)).rejects.toMatchObject({ code: "ENOENT" });
    await expect(readSourceText("/ws/missing.cs", reads)).rejects.toMatchObject({ code: "ENOENT" });
    expect(host.asked).toEqual(["read /ws/a.cs", "read /ws/a.cs", "read /ws/missing.cs", "read /ws/missing.cs"]);
  });

  it("keep every file for the run, so that a second pass in the same order reads nothing again", async () => {
    const files = { "/ws/a.cs": utf8("aaaa"), "/ws/b.cs": utf8("bbbb") };
    const host = countingHost(files);
    const reads = workspaceReads(host, TEST);
    for (let pass = 0; pass < 2; pass += 1) for (const file of Object.keys(files)) await readSourceText(file, reads);
    expect(host.asked).toEqual(["read /ws/a.cs", "read /ws/b.cs"]);
  });

  it("say why bytes are not read as text, by the one reading step's rule", async () => {
    const reads = workspaceReads(countingHost({ "/ws/blob.dat": Uint8Array.from([0x41, 0, 0x42]) }), TEST);
    expect((await reads.readingOf("/ws/blob.dat")).encoding).toBe("unread");
    expect(await readSourceText("/ws/blob.dat", reads)).toBe("");
  });

  it("answer sizeOf from a whole read with zero extra I/O, or via host.size and head once for unread binaries, and omit when host has no size", async () => {
    const host = countingHost({
      "/ws/a.cs": utf8("class A {}"),
      "/ws/big.dll": new Uint8Array(4096),
      "/ws/empty.bin": new Uint8Array(0)
    });
    const reads = workspaceReads(host, TEST);
    await reads.readingOf("/ws/a.cs");
    expect(await reads.sizeOf?.("/ws/a.cs")).toBe(10);
    expect(await reads.sizeOf?.("/ws/big.dll")).toBe(4096);
    expect(await reads.sizeOf?.("/ws/big.dll")).toBe(4096);
    expect(await reads.sizeOf?.("/ws/empty.bin")).toBe(0);
    expect(host.asked).toEqual(["read /ws/a.cs", "size /ws/big.dll", "head /ws/big.dll", "size /ws/empty.bin"]);

    // Transient size failure is not cached.
    const flaky = countingHost({ "/ws/flaky.bin": new Uint8Array(123) }, new Set(["/ws/flaky.bin"]));
    const flakyReads = workspaceReads(flaky, TEST);
    await expect(flakyReads.sizeOf?.("/ws/flaky.bin")).rejects.toMatchObject({ code: "EMFILE" });
    expect(await flakyReads.sizeOf?.("/ws/flaky.bin")).toBe(123);
    expect(flaky.asked).toEqual(["size /ws/flaky.bin", "size /ws/flaky.bin", "head /ws/flaky.bin"]);

    // Minimal host without `size`: unread files return undefined; read-whole files still report canonical bytes.
    const minimal = workspaceReads({
      read: async () => utf8("hello\r\n"),
      head: async () => utf8("hello\r\n")
    }, TEST);
    expect(await minimal.sizeOf?.("/ws/unread.bin")).toBeUndefined();
    await minimal.readingOf("/ws/read.ts");
    expect(await minimal.sizeOf?.("/ws/read.ts")).toBe(6);
  });

  it("normalizes CRLF to LF byte length for read text files across UTF-8, BOM, UTF-16, UTF-32, and Windows-1252 while preserving lone CR", async () => {
    const lfText = "line 1\nline 2\rlone cr\nend\n";
    const crlfText = "line 1\r\nline 2\rlone cr\r\nend\r\n";
    const mixedText = "line 1\r\nline 2\rlone cr\nend\r\n";
    const asciiLf = "class A\n{\n}\n";
    const asciiCrlf = "class A\r\n{\r\n}\r\n";
    const host = countingHost({
      "/ws/lf.ts": utf8(lfText),
      "/ws/crlf.ts": utf8(crlfText),
      "/ws/mixed.ts": utf8(mixedText),
      "/ws/bom-lf.ts": concat([0xef, 0xbb, 0xbf], utf8(lfText)),
      "/ws/bom-crlf.ts": concat([0xef, 0xbb, 0xbf], utf8(crlfText)),
      "/ws/u16le-lf.sql": concat([0xff, 0xfe], utf16le(lfText)),
      "/ws/u16le-crlf.sql": concat([0xff, 0xfe], utf16le(crlfText)),
      "/ws/u16be-lf.sql": concat([0xfe, 0xff], utf16be(lfText)),
      "/ws/u16be-crlf.sql": concat([0xfe, 0xff], utf16be(crlfText)),
      "/ws/u16le-unmarked-lf.cs": utf16le(asciiLf),
      "/ws/u16le-unmarked-crlf.cs": utf16le(asciiCrlf),
      "/ws/u16be-unmarked-lf.cs": utf16be(asciiLf),
      "/ws/u16be-unmarked-crlf.cs": utf16be(asciiCrlf),
      "/ws/u32be-lf.txt": concat([0x00, 0x00, 0xfe, 0xff], utf32(lfText, "be")),
      "/ws/u32be-crlf.txt": concat([0x00, 0x00, 0xfe, 0xff], utf32(crlfText, "be")),
      "/ws/u32le-lf.txt": concat([0xff, 0xfe, 0x00, 0x00], utf32(lfText, "le")),
      "/ws/u32le-crlf.txt": concat([0xff, 0xfe, 0x00, 0x00], utf32(crlfText, "le")),
      "/ws/win1252-lf.ps1": Uint8Array.from([0x63, 0x61, 0x66, 0xe9, 0x0a, 0x31, 0x0a]),
      "/ws/win1252-crlf.ps1": Uint8Array.from([0x63, 0x61, 0x66, 0xe9, 0x0d, 0x0a, 0x31, 0x0d, 0x0a])
    });
    const reads = workspaceReads(host, PROD_TEST);
    for (const file of [
      "/ws/lf.ts", "/ws/crlf.ts", "/ws/mixed.ts",
      "/ws/bom-lf.ts", "/ws/bom-crlf.ts",
      "/ws/u16le-lf.sql", "/ws/u16le-crlf.sql",
      "/ws/u16be-lf.sql", "/ws/u16be-crlf.sql",
      "/ws/u16le-unmarked-lf.cs", "/ws/u16le-unmarked-crlf.cs",
      "/ws/u16be-unmarked-lf.cs", "/ws/u16be-unmarked-crlf.cs",
      "/ws/u32be-lf.txt", "/ws/u32be-crlf.txt",
      "/ws/u32le-lf.txt", "/ws/u32le-crlf.txt",
      "/ws/win1252-lf.ps1", "/ws/win1252-crlf.ps1"
    ]) {
      await reads.readingOf(file);
    }
    const expectedUtf8 = utf8(lfText).byteLength;
    expect(await reads.sizeOf?.("/ws/lf.ts")).toBe(expectedUtf8);
    expect(await reads.sizeOf?.("/ws/crlf.ts")).toBe(expectedUtf8);
    expect(await reads.sizeOf?.("/ws/mixed.ts")).toBe(expectedUtf8);
    expect(await reads.sizeOf?.("/ws/bom-crlf.ts")).toBe(await reads.sizeOf?.("/ws/bom-lf.ts"));
    expect(await reads.sizeOf?.("/ws/u16le-crlf.sql")).toBe(await reads.sizeOf?.("/ws/u16le-lf.sql"));
    expect(await reads.sizeOf?.("/ws/u16be-crlf.sql")).toBe(await reads.sizeOf?.("/ws/u16be-lf.sql"));
    expect(await reads.sizeOf?.("/ws/u16le-unmarked-crlf.cs")).toBe(await reads.sizeOf?.("/ws/u16le-unmarked-lf.cs"));
    expect(await reads.sizeOf?.("/ws/u16be-unmarked-crlf.cs")).toBe(await reads.sizeOf?.("/ws/u16be-unmarked-lf.cs"));
    expect(await reads.sizeOf?.("/ws/u32be-crlf.txt")).toBe(await reads.sizeOf?.("/ws/u32be-lf.txt"));
    expect(await reads.sizeOf?.("/ws/u32le-crlf.txt")).toBe(await reads.sizeOf?.("/ws/u32le-lf.txt"));
    expect(await reads.sizeOf?.("/ws/win1252-crlf.ps1")).toBe(await reads.sizeOf?.("/ws/win1252-lf.ps1"));

    // UTF-16LE code unit U+0A0D (bytes 0x0d 0x0a) must not be miscounted as an ASCII CRLF.
    const u16With0A0D = concat([0xff, 0xfe], [0x0d, 0x0a, 0x0d, 0x00, 0x0a, 0x00]);
    expect(canonicalTextBytes(u16With0A0D, BINARY_SNIFF_BYTES)).toBe(6);
  });

  it("returns raw host.size verbatim for binary files containing 0x0d 0x0a without ever calling host.read", async () => {
    // PNG magic bytes literally include 0x0d 0x0a, followed by a NUL byte in the IHDR length and more 0x0d 0x0a past 8 KB.
    const pngHeader = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d];
    const largeBinary = new Uint8Array(20_000);
    largeBinary.set(pngHeader, 0);
    largeBinary[10_000] = 0x0d;
    largeBinary[10_001] = 0x0a;
    const smallBinary = Uint8Array.from([...pngHeader, 0x0d, 0x0a]);

    const host = countingHost({
      "/ws/large.png": largeBinary,
      "/ws/small.png": smallBinary,
      "/ws/read-bin.cs": smallBinary
    });
    const reads = workspaceReads(host, PROD_TEST);

    expect(await reads.isBinary("/ws/large.png")).toBe(true);
    expect(await reads.sizeOf?.("/ws/large.png")).toBe(20_000);
    expect(await reads.isBinary("/ws/small.png")).toBe(true);
    expect(await reads.sizeOf?.("/ws/small.png")).toBe(smallBinary.byteLength);
    // Even if read whole via readingOf, a binary file still keeps its raw byte length.
    await reads.readingOf("/ws/read-bin.cs");
    expect(await reads.sizeOf?.("/ws/read-bin.cs")).toBe(smallBinary.byteLength);
    expect(host.asked).toEqual([
      "head /ws/large.png",
      "size /ws/large.png",
      "head /ws/small.png",
      "size /ws/small.png",
      "read /ws/read-bin.cs"
    ]);
  });

  it("normalizes CRLF for unread unsupported text files <= 8 KB using only head + size with zero host.read calls", async () => {
    const lfSmall = utf8("key: value\nlist:\n  - one\n  - two\n");
    const crlfSmall = utf8("key: value\r\nlist:\r\n  - one\r\n  - two\r\n");
    // Exact 8,000-byte CRLF boundary case: whole file still fits in the 8,000-byte head window.
    const crlfExact8k = utf8("12345678\r\n".repeat(800));
    const lfExact8k = utf8("12345678\n".repeat(800));
    expect(crlfExact8k.byteLength).toBe(BINARY_SNIFF_BYTES);

    const host = countingHost({
      "/ws/lf.yml": lfSmall,
      "/ws/crlf.yml": crlfSmall,
      "/ws/lf-8k.txt": lfExact8k,
      "/ws/crlf-8k.txt": crlfExact8k
    });
    const reads = workspaceReads(host, PROD_TEST);

    expect(await reads.isBinary("/ws/lf.yml")).toBe(false);
    expect(await reads.isBinary("/ws/crlf.yml")).toBe(false);
    expect(await reads.sizeOf?.("/ws/lf.yml")).toBe(lfSmall.byteLength);
    expect(await reads.sizeOf?.("/ws/crlf.yml")).toBe(lfSmall.byteLength);
    expect(await reads.isBinary("/ws/lf-8k.txt")).toBe(false);
    expect(await reads.isBinary("/ws/crlf-8k.txt")).toBe(false);
    expect(await reads.sizeOf?.("/ws/lf-8k.txt")).toBe(lfExact8k.byteLength);
    expect(await reads.sizeOf?.("/ws/crlf-8k.txt")).toBe(lfExact8k.byteLength);
    expect(host.asked.filter((call) => call.startsWith("read "))).toEqual([]);

    // A host that answers `head` by returning the whole file (allowed by FileHost.head) still clamps binary
    // sniffing to `test.bytes` and avoids calling `host.read` even when the file exceeds `test.bytes`.
    const wholeHeadContent = utf8("abcdefgh\r\n".repeat(1200));
    const sniffSeen: number[] = [];
    const wholeHeadAsked: string[] = [];
    const wholeHeadReads = workspaceReads({
      read: async (file) => {
        wholeHeadAsked.push(`read ${file}`);
        return wholeHeadContent;
      },
      head: async (file) => {
        wholeHeadAsked.push(`head ${file}`);
        return wholeHeadContent;
      },
      size: async (file) => {
        wholeHeadAsked.push(`size ${file}`);
        return wholeHeadContent.byteLength;
      }
    }, { bytes: BINARY_SNIFF_BYTES, isBinary: (head) => (sniffSeen.push(head.byteLength), isBinaryContent(head)) });
    expect(await wholeHeadReads.isBinary("/ws/whole.txt")).toBe(false);
    expect(await wholeHeadReads.sizeOf?.("/ws/whole.txt")).toBe(wholeHeadContent.byteLength - 1200);
    expect(sniffSeen).toEqual([BINARY_SNIFF_BYTES]);
    expect(wholeHeadAsked).toEqual(["head /ws/whole.txt", "size /ws/whole.txt"]);
  });

  it("normalizes CRLF for unread unsupported text files > 8 KB (including boundary-split CRLF) transiently without retaining in whole", async () => {
    // Place a CRLF pair straddling the 8,000-byte boundary: byte 7999 is 0x0d, byte 8000 is 0x0a,
    // plus CRLFs before and after 8,000 bytes.
    const prefixLf = "a".repeat(7999) + "\n" + "b\nc\n".repeat(500);
    const prefixCrlf = "a".repeat(7999) + "\r\n" + "b\r\nc\r\n".repeat(500);
    const lfBytes = utf8(prefixLf);
    const crlfBytes = utf8(prefixCrlf);
    expect(crlfBytes[BINARY_SNIFF_BYTES - 1]).toBe(0x0d);
    expect(crlfBytes[BINARY_SNIFF_BYTES]).toBe(0x0a);

    const firstReads: string[] = [];
    const host = countingHost({
      "/ws/big-lf.txt": lfBytes,
      "/ws/big-crlf.txt": crlfBytes
    });
    const reads = workspaceReads(host, PROD_TEST, { onFirstRead: (file) => firstReads.push(file) });

    expect(await reads.isBinary("/ws/big-lf.txt")).toBe(false);
    expect(await reads.isBinary("/ws/big-crlf.txt")).toBe(false);
    expect(await reads.sizeOf?.("/ws/big-lf.txt")).toBe(lfBytes.byteLength);
    expect(await reads.sizeOf?.("/ws/big-crlf.txt")).toBe(lfBytes.byteLength);
    // Repeated sizeOf hits the scalar cache with zero additional I/O.
    expect(await reads.sizeOf?.("/ws/big-crlf.txt")).toBe(lfBytes.byteLength);
    // Transient sizing reads must neither fire onFirstRead nor retain the decoded text in `whole`.
    expect(firstReads).toEqual([]);

    const asksBeforeReadingOf = host.asked.length;
    expect((await reads.readingOf("/ws/big-crlf.txt")).encoding).toBe("utf-8");
    expect(host.asked.slice(asksBeforeReadingOf)).toEqual(["read /ws/big-crlf.txt"]);
    expect(firstReads).toEqual(["/ws/big-crlf.txt"]);
  });

  it("retries transient host.read failure inside sizeOf for > 8 KB unsupported text files without caching the failure", async () => {
    const bigCrlf = utf8("01234567\r\n".repeat(900));
    const host = countingHost({ "/ws/flaky.txt": bigCrlf });
    let readAttempts = 0;
    const reads = workspaceReads({
      read: async () => {
        readAttempts += 1;
        if (readAttempts === 1) throw Object.assign(new Error("EMFILE"), { code: "EMFILE" });
        return bigCrlf;
      },
      head: (file, bytes) => host.head(file, bytes),
      size: (file) => host.size!(file)
    }, PROD_TEST);
    await expect(reads.sizeOf?.("/ws/flaky.txt")).rejects.toMatchObject({ code: "EMFILE" });
    expect(readAttempts).toBe(1);
    expect(await reads.sizeOf?.("/ws/flaky.txt")).toBe(bigCrlf.byteLength - 900);
    expect(readAttempts).toBe(2);
  });
});

describe("standalone disk fallback slot", () => {
  it("throws a clear diagnostic when readSourceReading, pathKind, or folderChildren are called without a run and no DiskFallback is registered", async () => {
    const previous = getDiskFallback();
    setDiskFallback(undefined);
    try {
      await expect(readSourceReading("/ws/a.ts")).rejects.toThrow(/readSourceReading.*no DiskFallback is registered/u);
      expect(() => pathKind("/ws/a.ts")).toThrow(/pathKind.*no DiskFallback is registered/u);
      expect(() => folderChildren("/ws")).toThrow(/folderChildren.*no DiskFallback is registered/u);
    } finally {
      setDiskFallback(previous);
    }
  });
});
