import { describe, expect, it } from "vitest";

import { readSourceReading, readSourceText } from "./sourceText";
import { type FileHost, getDiskFallback, setDiskFallback, workspaceReads } from "./workspaceFiles";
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

/** A binary test of a run's reads: a NUL within the first eight bytes. */
const TEST = { bytes: 8, isBinary: (head: Uint8Array): boolean => head.includes(0) };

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

  it("answer sizeOf from a whole read with zero extra I/O, or via host.size once for unread binaries, and omit when host has no size", async () => {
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
    expect(host.asked).toEqual(["read /ws/a.cs", "size /ws/big.dll", "size /ws/empty.bin"]);

    // Transient size failure is not cached.
    const flaky = countingHost({ "/ws/flaky.bin": new Uint8Array(123) }, new Set(["/ws/flaky.bin"]));
    const flakyReads = workspaceReads(flaky, TEST);
    await expect(flakyReads.sizeOf?.("/ws/flaky.bin")).rejects.toMatchObject({ code: "EMFILE" });
    expect(await flakyReads.sizeOf?.("/ws/flaky.bin")).toBe(123);
    expect(flaky.asked).toEqual(["size /ws/flaky.bin", "size /ws/flaky.bin"]);

    // Minimal host without `size`: unread files return undefined; read-whole files still report bytes.length.
    const minimal = workspaceReads({
      read: async () => utf8("hello"),
      head: async () => utf8("hello")
    }, TEST);
    expect(await minimal.sizeOf?.("/ws/unread.bin")).toBeUndefined();
    await minimal.readingOf("/ws/read.ts");
    expect(await minimal.sizeOf?.("/ws/read.ts")).toBe(5);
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
