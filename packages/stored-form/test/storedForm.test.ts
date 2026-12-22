import { readFileSync } from "node:fs";
import path from "node:path";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";

import { bytesOfText, CHUNK, comparePaths, createWriter, graphOf, LAYOUT_VERSION, MAX_PART_DEPTH, openScan, readScan, resumeFrom, scanOfText, SIGNATURE, textLinesOfScan, textOf, textOfScan, writeScan, writeTextLines, type NestedRepository, type Scan, type StoredFile, type StoredPart, type StoredSymbol } from "../src/storedForm";
import { everyFact, random, seededScan } from "./testScans";

async function bytesOf(scan: Scan): Promise<Uint8Array> {
  const written = await writeScan(scan);
  if (!written.ok) throw new Error(written.reason);
  return written.value;
}

/** The frames of a file, by the layout's header: kind, count, raw length, stored length, hash, then the stored bytes. */
function framesOf(bytes: Uint8Array): { kind: number; count: number; raw: Uint8Array }[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = [];
  for (let at = SIGNATURE.length; at < bytes.length; ) {
    const stored = view.getUint32(at + 9, true);
    out.push({ kind: bytes[at], count: view.getUint32(at + 1, true), raw: new Uint8Array(inflateRawSync(bytes.subarray(at + 45, at + 45 + stored))) });
    at += 45 + stored;
  }
  return out;
}

/** Sets frames down again, each with its own hash and the end naming them: a file whole in shape, whatever it says. */
async function framed(frames: { kind: number; count: number; raw: Uint8Array }[]): Promise<Uint8Array> {
  const parts: Uint8Array[] = [SIGNATURE];
  const hashes: Uint8Array[] = [];
  for (const f of frames) {
    const raw = f.kind === 6 ? new Uint8Array(await crypto.subtle.digest("SHA-256", Buffer.concat(hashes))) : f.raw;
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", raw));
    hashes.push(hash);
    const stored = deflateRawSync(raw);
    const header = Buffer.alloc(13);
    header[0] = f.kind;
    header.writeUInt32LE(f.kind === 6 ? frames.length - 1 : f.count, 1);
    header.writeUInt32LE(raw.length, 5);
    header.writeUInt32LE(stored.length, 9);
    parts.push(header, hash, stored);
  }
  return Buffer.concat(parts);
}

async function refusal(bytes: Uint8Array): Promise<string> {
  const read = await readScan(bytes);
  if (read.ok) throw new Error("read, where a refusal was expected");
  return read.reason;
}

describe("the stored form", () => {
  it("reads back every fact it was given", async () => {
    const scan = everyFact();
    const read = await readScan(await bytesOf(scan));
    expect(read.ok && { head: read.value.head, files: read.value.files }).toEqual(scan);
  });

  it("keeps the source row of a dependency with and without a listener, and refuses the layout before this one", async () => {
    const scan = everyFact();
    scan.files[0].dependencies = [
      { label: "Widget", from: "main", to: "src/b.ts", toSymbol: "widget", qualifiers: [] },
      { label: "missing", from: "main", qualifiers: [] }
    ];
    const bytes = await bytesOf(scan);
    const text = textOfScan(scan);
    expect(text).toContain('["src/a.ts","dependency",{"label":"Widget","from":"main","to":"src/b.ts","toSymbol":"widget","qualifiers":[]}]');
    const restored = await bytesOfText(text);
    expect(restored.ok && Buffer.from(restored.value)).toEqual(Buffer.from(bytes));
    const read = await readScan(bytes);
    if (!read.ok) throw new Error(read.reason);
    expect(graphOf(read.value).files["src/a.ts"].edges.filter((edge) => edge.kind === "import")).toEqual([
      { kind: "import", label: "Widget", from: "main", to: "src/b.ts", toSymbol: "widget" },
      { kind: "import", label: "missing", from: "main" }
    ]);
    const frames = framesOf(bytes);
    frames[0].raw[0] = 6;
    expect(await refusal(await framed(frames))).toContain("the layout's version is 6");
    const earlier = text.replace('"fact-pack",7', '"fact-pack",6');
    expect(earlier).not.toBe(text);
    expect(scanOfText(earlier).ok).toBe(false);
  });

  it("keeps what a symbol is made of through binary, text and graph, and refuses parts that say nothing or stand too deep", async () => {
    const scan = everyFact();
    const parts = scan.files[0].symbols[0].parts!;
    const bytes = await bytesOf(scan);
    const restored = await bytesOfText(textOfScan(scan));
    expect(restored.ok && Buffer.from(restored.value)).toEqual(Buffer.from(bytes));
    const read = await readScan(bytes);
    if (!read.ok) throw new Error(read.reason);
    expect(graphOf(read.value).files["src/a.ts"].symbols[0].parts).toEqual(parts);

    const withParts = (broken: StoredPart[]): Scan => {
      const other = everyFact();
      other.files[0].symbols[0].parts = broken;
      return other;
    };
    const nested = (levels: number): StoredPart[] => (levels === 0 ? [{ name: "last" }] : [{ name: "in", parts: nested(levels - 1) }]);
    expect((await writeScan(withParts(nested(MAX_PART_DEPTH)))).ok).toBe(true);
    for (const [broken, why] of [
      [[], "the parts of a symbol are marked and there are none"],
      [[{ name: "a", parts: [] }], "the parts of a part are marked and there are none"],
      [[{ name: "a", types: [] }], "the types a part names are marked and there are none"],
      [[{ name: "a", type: "" }], "a part's type is marked and empty"],
      [[{ name: "a", summary: "" }], "a part's summary is marked and empty"],
      [nested(MAX_PART_DEPTH + 1), "deep"]
    ] as [StoredPart[], string][]) {
      const written = await writeScan(withParts(broken));
      expect(written.ok ? "written" : written.reason).toContain(why);
    }
  });

  it("keeps nested repositories in the head through binary and text, omits them when empty, and refuses invalid entries", async () => {
    const sha40 = "a".repeat(40);
    const sha64 = "0123456789abcdef".repeat(4);
    const nested: NestedRepository[] = [
      { path: "libs/auth", kind: "submodule", state: "initialized", pinnedSha: sha40 },
      { path: "libs/empty", kind: "submodule", state: "empty", pinnedSha: sha64 },
      { path: "vendor/plain", kind: "nested", state: "initialized" }
    ];
    const base = everyFact();
    const scan: Scan = { ...base, head: { ...base.head, nestedRepositories: nested } };
    const written = await writeScan(scan);
    expect(written.ok, written.ok ? "" : written.reason).toBe(true);
    if (!written.ok) return;
    const read = await readScan(written.value);
    expect(read.ok && read.value.head.nestedRepositories).toEqual(nested);
    const text = textOfScan(scan);
    expect(text).toContain(`[null,"nested-repository","libs/auth","submodule","initialized","${sha40}"]\n`);
    expect(text).toContain(`[null,"nested-repository","vendor/plain","nested","initialized"]\n`);
    const parsed = scanOfText(text);
    expect(parsed.ok && parsed.value.head.nestedRepositories).toEqual(nested);
    const rebytes = await bytesOfText(text);
    expect(rebytes.ok && Buffer.from(rebytes.value)).toEqual(Buffer.from(written.value));

    // Omitted when empty.
    const emptyWrite = await writeScan({ ...base, head: { ...base.head, nestedRepositories: [] } });
    expect(emptyWrite.ok).toBe(true);
    if (emptyWrite.ok) {
      const emptyRead = await readScan(emptyWrite.value);
      expect(emptyRead.ok).toBe(true);
      if (emptyRead.ok) expect("nestedRepositories" in emptyRead.value.head).toBe(false);
    }

    // Rejects unsorted, duplicate, invalid path, invalid kind/state, invalid pinnedSha, and non-string pinnedSha.
    const badHeads: NestedRepository[][] = [
      [{ path: "b", kind: "nested", state: "initialized" }, { path: "a", kind: "nested", state: "initialized" }],
      [{ path: "a", kind: "nested", state: "initialized" }, { path: "a", kind: "submodule", state: "empty" }],
      [{ path: "../escape", kind: "nested", state: "initialized" }],
      [{ path: "", kind: "nested", state: "initialized" }],
      [{ path: "a\\b", kind: "nested", state: "initialized" }],
      [{ path: "a", kind: "other" as NestedRepository["kind"], state: "initialized" }],
      [{ path: "a", kind: "nested", state: "dirty" as NestedRepository["state"] }],
      [{ path: "a", kind: "submodule", state: "initialized", pinnedSha: "A".repeat(40) }],
      [{ path: "a", kind: "submodule", state: "initialized", pinnedSha: "abc123" }],
      [{ path: "a", kind: "submodule", state: "initialized", pinnedSha: "" }]
    ];
    for (const bad of badHeads) {
      expect((await writeScan({ ...base, head: { ...base.head, nestedRepositories: bad } })).ok, JSON.stringify(bad)).toBe(false);
    }
    expect(scanOfText(text.replace(`"${sha40}"`, "null")).ok).toBe(false);
    expect(scanOfText(text.replace(`"${sha40}"`, "123")).ok).toBe(false);
  });

  it("keeps a symbol's owner and reduced parameters through binary, text and the graph, and refuses either when empty", async () => {
    // Two rows named Get on two types, and two overloads on one: what tells them apart is kept, never their order.
    const row = (name: string, owner: string, reducedParameters: string): StoredSymbol =>
      ({ name, kind: "method", flags: [], owner, reducedParameters, references: [], sections: [], documentation: [] });
    const base = everyFact();
    const rows = [row("Get (method overload 1)", "Orders", "(int)"), row("Get (method overload 2)", "Orders", "<T>(string,List<int>?)"), row("Get (method overload 3)", "Customers", "(int)")];
    const scan: Scan = { ...base, files: base.files.map((file, index) => (index === 0 ? { ...file, symbols: [...file.symbols, ...rows] } : file)) };
    const bytes = await bytesOf(scan);
    const read = await readScan(bytes);
    expect(read.ok && { head: read.value.head, files: read.value.files }).toEqual(scan);
    // A row without the two facts is written in the bytes it had before: its mark carries neither bit.
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.files[0].symbols[0]).not.toHaveProperty("owner");
    expect(read.value.files[0].symbols[0]).not.toHaveProperty("reducedParameters");

    const text = textOfScan(scan);
    expect(text).toContain('{"name":"Get (method overload 2)","kind":"method","flags":[],"owner":"Orders","reducedParameters":"<T>(string,List<int>?)","references":[],"sections":[],"documentation":[]}');
    const restored = await bytesOfText(text);
    expect(restored.ok && Buffer.from(restored.value)).toEqual(Buffer.from(bytes));
    const written = await textOf(bytes);
    expect(written.ok && written.value).toBe(text);

    const symbols = graphOf(read.value).files["src/a.ts"].symbols;
    expect(symbols.slice(-3).map((symbol) => [symbol.owner, symbol.reducedParameters])).toEqual([["Orders", "(int)"], ["Orders", "<T>(string,List<int>?)"], ["Customers", "(int)"]]);
    expect(symbols[0]).not.toHaveProperty("owner");

    for (const empty of [{ owner: "" }, { reducedParameters: "" }]) {
      const marked: Scan = { ...scan, files: scan.files.map((file, index) => (index === 0 ? { ...file, symbols: [...file.symbols.slice(0, -1), { ...rows[2], ...empty }] } : file)) };
      await expect(bytesOf(marked)).rejects.toThrow(/marked and empty/u);
      expect(() => textOfScan(marked)).toThrow(/marked and empty/u);
    }
    for (const [from, to] of [['"owner":"Customers"', '"owner":""'], ['"owner":"Customers","reducedParameters":"(int)"', '"owner":"Customers","reducedParameters":""']]) {
      const emptied = text.replace(from, to);
      expect(emptied).not.toBe(text);
      expect(scanOfText(emptied).ok).toBe(false);
    }
    // The members are written in the layout's order, after the contracts and before the references.
    expect(scanOfText(text.replace('"owner":"Orders","reducedParameters":"(int)"', '"reducedParameters":"(int)","owner":"Orders"')).ok).toBe(false);
  });

  it("round-trips attached symbol openings and contracts through binary, text, and graphViewOf, and decodes older symbols without those bits", async () => {
    const base = everyFact();
    // 1. Backwards compatibility: an older scan whose symbols carry no openings/contracts (mark bits 2 & 3 unset) decodes identically.
    const legacyBytes = await bytesOf(base);
    const legacyRead = await readScan(legacyBytes);
    expect(legacyRead.ok).toBe(true);
    if (legacyRead.ok) {
      const firstSym = legacyRead.value.files[0].symbols[0];
      expect(firstSym.openings).toBeUndefined();
      expect(firstSym.contracts).toBeUndefined();
    }

    // 2. New symbols carrying attached openings and contracts survive .fpk binary, text form, and graphViewOf.
    const enriched: Scan = {
      ...base,
      files: base.files.map((file, index) =>
        index === 0
          ? {
              ...file,
              symbols: file.symbols.map((sym, symIndex) =>
                symIndex === 0
                  ? {
                      ...sym,
                      openings: [
                        { name: "GET api/payments/{id}", kind: "route" },
                        { name: "GET alive", kind: "route" }
                      ]
                    }
                  : {
                      ...sym,
                      contracts: [{ name: "{http://tempuri.org/}IPaymentHub", kind: "service-contract" }]
                    }
              )
            }
          : file
      )
    };
    const encoded = await bytesOf(enriched);
    const decoded = await readScan(encoded);
    expect(decoded.ok && { head: decoded.value.head, files: decoded.value.files }).toEqual(enriched);

    const text = await textOf(encoded);
    if (!text.ok) throw new Error(text.reason);
    expect(text.value).toBe(textOfScan(enriched));
    const fromText = await bytesOfText(text.value);
    expect(fromText.ok && Buffer.from(fromText.value)).toEqual(Buffer.from(encoded));

    if (!decoded.ok) throw new Error(decoded.reason);
    const graph = graphOf(decoded.value);
    const symbols = graph.files["src/a.ts"].symbols as Array<{ name: string; openings?: { name: string; kind: string }[]; contracts?: { name: string; kind: string }[] }>;
    expect(symbols[0].openings).toEqual([
      { name: "GET api/payments/{id}", kind: "route" },
      { name: "GET alive", kind: "route" }
    ]);
    expect(symbols[0].contracts).toBeUndefined();
    expect(symbols[1].contracts).toEqual([{ name: "{http://tempuri.org/}IPaymentHub", kind: "service-contract" }]);
    expect(symbols[1].openings).toBeUndefined();
  });

  it("writes the same bytes as facts arrive one at a time, in the pieces it hands on, as all at once", async () => {
    const scan = seededScan(7, CHUNK * 2 + 17);
    const pieces: Uint8Array[] = [];
    const writer = createWriter(scan.head, { onBytes: (b) => void pieces.push(b) });
    for (const file of scan.files) await writer.add(file);
    const finished = await writer.finish();
    expect(Buffer.concat(pieces)).toEqual(Buffer.from(finished));
    expect(Buffer.from(finished)).toEqual(Buffer.from(await bytesOf(scan)));
  });

  it("turns into text and back without loss, both ways", async () => {
    for (const scan of [everyFact(), seededScan(1, 40), seededScan(2, CHUNK + 1), { ...everyFact(), files: [] }]) {
      const bytes = await bytesOf(scan);
      const text = await textOf(bytes);
      if (!text.ok) throw new Error(text.reason);
      expect(text.value).toBe(textOfScan(scan));
      const again = await bytesOfText(text.value);
      expect(again.ok && Buffer.from(again.value)).toEqual(Buffer.from(bytes));
      const textAgain = again.ok ? await textOf(again.value) : undefined;
      expect(textAgain?.ok && textAgain.value).toBe(text.value);
    }
  });

  it("has one text for one set of facts: a line written any other way is refused", () => {
    const text = textOfScan(everyFact());
    expect(scanOfText(text).ok).toBe(true);
    const variants = [
      text.replace('["src/a.ts","file",', '["src/a.ts", "file",'),
      text.replace('"sourceLine":3', '"sourceLine":3.0'),
      text.replace('"name":"main","slug"', '"slug":"main","name":"main","x"'),
      text.replace('"array":true', '"array":false'),
      text.replace("Says hello", "Says \\u0068ello"),
      text.replace('[null,"end",3]\n', '[null,"end",3]'),
      text.replace('[null,"end",3]', '[null,"end",2]'),
      `${text}[null,"end",3]\n`,
      text.replace('"src/b.ts","file"', '"src/a.ts","file"')
    ];
    for (const variant of variants) {
      expect(variant).not.toBe(text);
      expect(scanOfText(variant).ok, variant.slice(0, 0)).toBe(false);
    }
  });

  it("gives the graph the facts describe: an edge lands only on a scanned file", async () => {
    const read = await readScan(await bytesOf(everyFact()));
    const graph = graphOf(read.ok ? read.value : everyFact());
    const a = graph.files["src/a.ts"];
    expect(graph.root).toBe(".live-documentation");
    expect(a.outbound).toEqual(["src/b.ts"]);
    expect(graph.files["src/b.ts"].inbound).toEqual(["src/a.ts"]);
    expect(a.edges.find((e) => e.label === "Gone")).toEqual({ kind: "extends", label: "Gone", unresolved: true });
    expect(a.edges.find((e) => e.label === "Widget")).toEqual({ kind: "returns", label: "Widget", to: "src/b.ts", toSymbol: "widget", from: "main" });
    expect(a.edges.find((e) => e.label === "node:fs")).toEqual({ kind: "import", label: "node:fs" });
    const opened = await openScan(await bytesOf(everyFact()));
    expect(opened.ok && opened.value.inbound(opened.value.indexOf("src/a.ts")).map((i) => opened.value.paths[i])).toEqual(["src/b.ts"]);
  });

  it("goes on from a stopped write to the bytes an unstopped one writes", async () => {
    const scan = seededScan(11, CHUNK * 3 + 5);
    const whole = await bytesOf(scan);
    expect((await resumeFrom(whole.subarray(0, 20))).ok).toBe(false);
    for (const cut of [600, Math.floor(whole.length / 2), whole.length - 200, whole.length - 1]) {
      const found = await resumeFrom(whole.subarray(0, cut));
      if (!found.ok) throw new Error(`cut at ${cut}: ${found.reason}`);
      const kept = found.value;
      expect(kept.paths.length % CHUNK).toBe(0);
      const pieces: Uint8Array[] = [kept.kept];
      const writer = createWriter(scan.head, { resume: kept, onBytes: (b) => void pieces.push(b) });
      for (const file of scan.files.slice(kept.paths.length)) await writer.add(file);
      expect(Buffer.from(await writer.finish())).toEqual(Buffer.from(whole));
      expect(Buffer.concat(pieces)).toEqual(Buffer.from(whole));
    }
    expect((await resumeFrom(whole)).ok).toBe(false);
  });

  it("refuses facts it cannot hold as they are, and goes on with the next file", async () => {
    const writer = createWriter(everyFact().head);
    const file = (codePath: string, more: Partial<StoredFile> = {}): StoredFile => ({ codePath, entries: [], authored: "", symbols: [], dependencies: [], ...more });
    await writer.add(file("b"));
    await expect(writer.add(file("a"))).rejects.toThrow(/path order/u);
    await expect(writer.add(file("/etc/passwd"))).rejects.toThrow(/relative path/u);
    await expect(writer.add(file("C:/Users/x/a.ts"))).rejects.toThrow(/relative path/u);
    await expect(writer.add(file("c/../d"))).rejects.toThrow(/plain relative path/u);
    await expect(writer.add(file("c", { authored: "\ud800" }))).rejects.toThrow(/lone surrogate/u);
    await expect(writer.add(file("c", { dependencies: [{ label: "x", to: "file:///etc/passwd", qualifiers: [] }] }))).rejects.toThrow(/relative path/u);
    await expect(writer.add(file("c", { dependencies: [{ label: "x", toSymbol: "only-anchor", qualifiers: [] }] }))).rejects.toThrow(/without a target path/u);
    await expect(writer.add(file("c", { citedBy: ["file:///etc/passwd"] }))).rejects.toThrow(/relative path/u);
    await expect(writer.add(file("c", { entries: [{ reason: "module", declarer: "../escape.json" }] }))).rejects.toThrow(/plain relative path/u);
    await expect(writer.add(file("c", { symbols: [{ name: "f", kind: "function", flags: [], sourceLine: 0, references: [], sections: [], documentation: [] }] }))).rejects.toThrow(/at least 1/u);
    await expect(writer.add(file("c", { symbols: [{ name: "f", kind: "function", flags: [], sourceLine: -1, references: [], sections: [], documentation: [] }] }))).rejects.toThrow(/whole number/u);
    await writer.add(file("c", { authored: "first met after a refusal" }));
    const read = await readScan(await writer.finish());
    expect(read.ok && read.value.files.map((f) => f.codePath)).toEqual(["b", "c"]);
  });

  it("refuses a file that is whole in shape but not in its one form", async () => {
    const bytes = await bytesOf(seededScan(5, 30));
    const frames = framesOf(bytes);
    expect(await readScan(await framed(frames))).toMatchObject({ ok: true });
    const at = (kind: number): number => frames.findIndex((f) => f.kind === kind);
    const strings = at(2);
    // A string set down twice: the first string again, at the end of the section.
    const first = frames[strings].raw.subarray(0, 1 + frames[strings].raw[0]);
    const twice = frames.map((f, i) => (i === strings ? { ...f, count: f.count + 1, raw: Buffer.concat([f.raw, first]) } : f));
    expect(await refusal(await framed(twice))).toMatch(/is set down twice$/u);
    // A string never named.
    const unnamed = frames.map((f, i) => (i === strings ? { ...f, count: f.count + 1, raw: Buffer.concat([f.raw, Buffer.from([3, 0x7a, 0x7a, 0x7a])]) } : f));
    expect(await refusal(await framed(unnamed))).toMatch(/not met/u);
    // A number written longer than it needs: the first record's path, 0, as 0x80 0x00.
    const records = at(3);
    const long = frames.map((f, i) => (i === records ? { ...f, raw: Buffer.concat([Buffer.from([0x80, 0x00]), f.raw.subarray(1)]) } : f));
    expect(await refusal(await framed(long))).toMatch(/longer than it needs/u);
    // Wires that are not those the links name (syntactically valid wire list: every file claims 0 wires).
    const wires = at(5);
    const lying = frames.map((f, i) => (i === wires ? { ...f, raw: new Uint8Array(f.count) } : f));
    expect(await refusal(await framed(lying))).toMatch(/^the wires of .* are not those its links name$/u);
    // A character cut between two strings: `é` is C3 A9, the first string ending in C3 and the next beginning A9.
    // Joined, the two would decode; each alone is not UTF-8. And a byte that is never UTF-8, FF.
    const split = frames.map((f, i) => (i === strings ? { ...f, count: f.count + 2, raw: Buffer.concat([f.raw, Buffer.from([2, 0x61, 0xc3, 1, 0xa9])]) } : f));
    expect(await refusal(await framed(split))).toMatch(/middle of a character/u);
    const never = frames.map((f, i) => (i === strings ? { ...f, count: f.count + 1, raw: Buffer.concat([f.raw, Buffer.from([2, 0x61, 0xff])]) } : f));
    expect(await refusal(await framed(never))).toMatch(/not UTF-8/u);
    // Bytes after the end, and a file cut short.
    expect(await refusal(Buffer.concat([bytes, Buffer.from([0])]))).toMatch(/after the end/u);
    expect(await refusal(bytes.subarray(0, bytes.length - 1))).toMatch(/stops before its end/u);
    // A section whose bytes are not those its hash names.
    const flipped = Buffer.from(bytes);
    flipped[SIGNATURE.length + 20] ^= 1;
    expect(await refusal(flipped)).toMatch(/hash|deflate|name/u);
  });

  it("imports nothing outside its own shared framing helper and touches no runtime globals", () => {
    const framing = readFileSync(path.join(__dirname, "../src/framing.ts"), "utf8");
    const source = readFileSync(path.join(__dirname, "../src/storedForm.ts"), "utf8");
    expect(framing).not.toMatch(/^\s*import\s/mu);
    const imports = [...source.matchAll(/^\s*(?:import|export)\b[^;]*?\bfrom\s+["']([^"']+)["']/gmu)].map((m) => m[1]);
    expect(imports.every((specifier) => specifier === "./framing.ts")).toBe(true);
    for (const text of [framing, source]) {
      expect(text).not.toMatch(/\brequire\(|\bimport\(|\bprocess\.|\bglobalThis\.|\bwindow\.|\bdocument\.|\beval\(|new Function/u);
    }
  });
});

describe("the order of paths", () => {
  const head = everyFact().head;
  const file = (codePath: string): StoredFile => ({ codePath, entries: [], authored: "", symbols: [], dependencies: [] });
  // U+E000 is three bytes of UTF-8 (EE 80 80) and one UTF-16 unit (E000); U+1F600 is four bytes (F0 9F 98 80) and two
  // units (D83D DE00). By bytes U+E000 comes first; by UTF-16 units it comes last.
  const private_ = "dir/\u{E000}.ts";
  const astral = "dir/\u{1F600}.ts";

  it("is the order of the paths' UTF-8 bytes, which is the order of their code points", () => {
    expect(Buffer.compare(Buffer.from(private_), Buffer.from(astral))).toBe(-1);
    expect(comparePaths(private_, astral)).toBe(-1);
    expect(comparePaths(astral, private_)).toBe(1);
    expect(comparePaths(astral, astral)).toBe(0);
  });

  it("agrees with a comparison of UTF-8 bytes on strings drawn from every range", () => {
    const next = random(17);
    const ranges = [[0x20, 0x7f], [0x80, 0x7ff], [0x800, 0xd7ff], [0xe000, 0xffff], [0x10000, 0x10ffff]];
    const draw = (): string =>
      Array.from({ length: 1 + Math.floor(next() * 4) }, () => {
        const [lo, hi] = ranges[Math.floor(next() * ranges.length)];
        return String.fromCodePoint(lo + Math.floor(next() * (hi - lo + 1)));
      }).join("");
    for (let i = 0; i < 20_000; i += 1) {
      const a = draw();
      const b = next() < 0.3 ? a + draw() : draw();
      expect(comparePaths(a, b), `${JSON.stringify(a)} against ${JSON.stringify(b)}`).toBe(Math.sign(Buffer.compare(Buffer.from(a), Buffer.from(b))));
    }
  });

  it("is what the writer, the reader and the text form keep", async () => {
    const written = await writeScan({ head, files: [file(private_), file(astral)] });
    if (!written.ok) throw new Error(written.reason);
    const read = await readScan(written.value);
    expect(read.ok && read.value.files.map((f) => f.codePath)).toEqual([private_, astral]);
    const text = await textOf(written.value);
    expect(text.ok && scanOfText(text.value).ok).toBe(true);
    expect((await writeScan({ head, files: [file(astral), file(private_)] })).ok).toBe(false);
    expect(scanOfText(textOfScan({ head, files: [file(astral), file(private_)] })).ok).toBe(false);
  });
});

describe("the text form's bytes, as the specification states them", () => {
  const head = { root: "", scanner: "s", leftOut: [] };
  // Every character class the rule names, and what it is written as, by hand: the expectation is the specification's
  // words, not a JSON library's output.
  const corners: [string, string][] = [
    ['"', '\\"'],
    ["\\", "\\\\"],
    ["\b", "\\b"],
    ["\t", "\\t"],
    ["\n", "\\n"],
    ["\f", "\\f"],
    ["\r", "\\r"],
    ["\u0000", "\\u0000"],
    ["\u0001", "\\u0001"],
    ["\u000b", "\\u000b"],
    ["\u001f", "\\u001f"],
    ["/", "/"],
    ["\u007f", "\u007f"],
    ["\u0080", "\u0080"],
    ["é", "é"],
    [" ", " "],
    [" ", " "],
    ["﻿", "﻿"],
    ["\u{E000}", "\u{E000}"],
    ["\u{1F600}", "\u{1F600}"],
    ["\u{10FFFF}", "\u{10FFFF}"]
  ];
  const scanWith = (authored: string, sourceLine = 4): Scan => ({
    head,
    files: [{
      codePath: "a",
      entries: [],
      authored,
      symbols: [{ name: "f", kind: "function", flags: [], sourceLine, references: [], sections: [], documentation: [] }],
      dependencies: []
    }]
  });

  it("writes each character as the rule says", () => {
    for (const [character, written] of corners) {
      const text = textOfScan(scanWith(`x${character}y`));
      expect(text, JSON.stringify(character)).toContain(`["a","authored","x${written}y"]\n`);
      expect(scanOfText(text).ok, JSON.stringify(character)).toBe(true);
    }
  });

  it("writes a number in decimal, from 1 to 2^32 - 1, with no sign, point, exponent or leading zero", () => {
    for (const [line, written] of [[1, "1"], [7, "7"], [4294967295, "4294967295"]] as const) {
      expect(textOfScan(scanWith("", line))).toContain(`"sourceLine":${written}`);
    }
  });

  it("refuses every other way of writing the same text", () => {
    const text = textOfScan(scanWith("x\b/\u007f é\u{1F600}\u001f\"y"));
    const variants = [
      ["\\b", "\\u0008"],
      ["/", "\\/"],
      ["\u007f", "\\u007f"],
      [" ", "\\u2028"],
      ["é", "\\u00e9"],
      ["\u{1F600}", "\\ud83d\\ude00"],
      ["\\u001f", "\\u001F"],
      ['\\"', "\\u0022"],
      ['"sourceLine":4', '"sourceLine":4e0'],
      ['"sourceLine":4', '"sourceLine":4.0'],
      ['["a","file",null,null]', '[ "a","file",null,null]']
    ];
    expect(scanOfText(text).ok).toBe(true);
    for (const [from, to] of variants) {
      const variant = text.replace(from, to);
      expect(variant, `${from} as ${to}`).not.toBe(text);
      expect(scanOfText(variant).ok, `${from} as ${to}`).toBe(false);
    }
  });

  it("is UTF-8 without a byte-order mark, ending each line with LF", () => {
    const text = textOfScan(scanWith("é"));
    const bytes = new TextEncoder().encode(text);
    expect(scanOfText(bytes).ok).toBe(true);
    expect(scanOfText(new Uint8Array([0xef, 0xbb, 0xbf, ...bytes])).ok).toBe(false);
    expect(scanOfText(new Uint8Array([...bytes.subarray(0, 40), 0xff, ...bytes.subarray(40)])).ok).toBe(false);
    expect(scanOfText(text.replace(/\n/gu, "\r\n")).ok).toBe(false);
  });
});

describe("a file's own lists, read back", () => {
  it("are decoded as they are read: asking a file of 300,000 symbols for their count keeps none of them, and each symbol reads as it was written", async () => {
    const symbol = (i: number): StoredFile["symbols"][number] => ({ name: `s${i}`, kind: "method", flags: [], references: [], sections: [], documentation: [] });
    const scan: Scan = { head: everyFact().head, files: [{ codePath: "a", entries: [], authored: "", symbols: Array.from({ length: 300_000 }, (_, i) => symbol(i)), dependencies: [] }] };
    const bytes = await bytesOf(scan);
    const { setFlagsFromString } = await import("node:v8");
    const { runInNewContext } = await import("node:vm");
    setFlagsFromString("--expose-gc");
    const gc = runInNewContext("gc") as () => void;
    const used = (): number => {
      const m = process.memoryUsage();
      return m.heapUsed + m.arrayBuffers;
    };
    const read = await readScan(bytes);
    if (!read.ok) throw new Error(read.reason);
    gc();
    const before = used();
    const symbols = read.value.files[0].symbols;
    expect(symbols.length).toBe(300_000);
    gc();
    const held = used() - before;
    // What a count keeps is the list's starts, four bytes a symbol; 300,000 symbols built would hold tens of MB.
    expect(held, `${held} bytes held`).toBeLessThan(4 * 1024 * 1024);
    expect(symbols[123_456]).toEqual(symbol(123_456));
    expect(symbols[299_999].name).toBe("s299999");
  }, 60_000);
});

describe("the text's end line", () => {
  // The five forms the second blind reading of 2026-11-22 found the module accepting before the end line was written
  // again and compared (its finding 2): each is the end line of a text of three files, written another way.
  const head = everyFact().head;
  const empty = (codePath: string): StoredFile => ({ codePath, entries: [], authored: "", symbols: [], dependencies: [] });
  const text = textOfScan({ head, files: [empty("a"), empty("b"), empty("c")] });
  for (const end of ['[null, "end",3]', '[null,"end",3] ', '[null,"end", 3]', '[ null,"end",3]', '[null,"end",3.0]']) {
    it(`is refused written ${JSON.stringify(end)}`, () => {
      const variant = text.replace('[null,"end",3]', end);
      expect(variant).not.toBe(text);
      const read = scanOfText(variant);
      expect(read.ok ? "read" : read.reason).toMatch(/line \d+ is not written as the text form writes it|is not JSON/u);
    });
  }
});

describe("names an object's prototype answers", () => {
  it("are files like any other: __proto__, constructor, toString and hasOwnProperty are each in the graph, wired, and a path no file has answers nothing", async () => {
    const names = ["__proto__", "constructor", "hasOwnProperty", "toString"];
    const file = (codePath: string, to?: string): StoredFile => ({ codePath, entries: [], authored: "", symbols: [], dependencies: to ? [{ label: to, to, qualifiers: [] }] : [] });
    // Each depends on the next, the last on the first.
    const scan: Scan = { head: everyFact().head, files: names.map((n, i) => file(n, names[(i + 1) % names.length])) };
    const read = await readScan(await bytesOf(scan));
    if (!read.ok) throw new Error(read.reason);
    const graph = graphOf(read.value);
    expect(Object.keys(graph.files)).toEqual(names);
    for (const [i, n] of names.entries()) {
      expect(graph.files[n].outbound, n).toEqual([names[(i + 1) % names.length]]);
      expect(graph.files[n].inbound, n).toEqual([names[(i + names.length - 1) % names.length]]);
    }
    expect((graph.files as Record<string, unknown>).valueOf).toBeUndefined();
    expect(JSON.parse(JSON.stringify(graph)).files.__proto__.codePath).toBe("__proto__");
  });
});

describe("the documentation a file's symbols name", () => {
  it("is carried as the scanner read it, and gives the graph a relation of its own, apart from the edges", async () => {
    const scan = everyFact();
    const read = await readScan(await bytesOf(scan));
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.files[0].symbols[0].documentation).toEqual(scan.files[0].symbols[0].documentation);
    const graph = graphOf(read.value);
    const a = graph.files["src/a.ts"];
    // Only a reference whose link names a scanned file is in the relation: `Gone` names a file outside the scan, and
    // `Unlinked` names nothing the scanner resolved.
    expect(a.documentation).toEqual([
      { label: "Widget", to: "src/b.ts", toSymbol: "widget", from: "main" },
      { label: "Self", to: "src/a.ts", element: "inheritdoc", toSymbol: "thing", from: "main" }
    ]);
    expect(graph.files["src/b.ts"].documentedBy).toEqual(["src/a.ts"]);
    // A file is never documented by itself, and the relation is not a use: the edges and wires are as they were.
    expect(a.documentedBy).toBeUndefined();
    expect(graph.files["src/c.ts"].documentation).toBeUndefined();
    expect(a.edges.some((e) => e.label === "Self")).toBe(false);
    const text = textOfScan(scan);
    expect(text).toContain('"documentation":[{"name":"Widget","to":"src/b.ts","toSymbol":"widget"},');
    expect(scanOfText(text).ok).toBe(true);
  });
});

describe("every check proved by its own refusal", () => {
  const head = everyFact().head;
  const emptyFile = (codePath: string, more: Partial<StoredFile> = {}): StoredFile => ({
    codePath,
    entries: [],
    authored: "",
    symbols: [],
    dependencies: [],
    ...more
  });
  const encodedText = (s: string): Uint8Array => {
    const b = Buffer.from(s, "utf8");
    const len: number[] = [];
    let n = b.length;
    while (n >= 0x80) {
      len.push((n & 0x7f) | 0x80);
      n = Math.floor(n / 128);
    }
    len.push(n);
    return Buffer.concat([Buffer.from(len), b]);
  };
  const headRaw = (root = ".live-documentation"): Uint8Array =>
    Buffer.concat([Buffer.from([LAYOUT_VERSION]), encodedText(root), encodedText("t"), Buffer.from([0, 0])]);
  const oneFileFrames = (strings: string[], record: number[], codePath = "a"): { kind: number; count: number; raw: Uint8Array }[] => [
    { kind: 1, count: 0, raw: headRaw() },
    { kind: 2, count: strings.length, raw: Buffer.concat(strings.map(encodedText)) },
    { kind: 3, count: 1, raw: Uint8Array.from(record) },
    { kind: 4, count: 1, raw: Buffer.concat([Buffer.from([0]), encodedText(codePath)]) },
    { kind: 5, count: 1, raw: Uint8Array.from([0]) },
    { kind: 6, count: 0, raw: new Uint8Array(32) }
  ];

  it("1. refuses strings numbered out of first-met order (1, 0, 1) where every string is met by the end", async () => {
    // strings = ["b", "a"]; record names path=1 ("a"), authored=0 ("b"), dep.label=1 ("a").
    // Without the `id > this.met` check, met would advance 0 -> 1 -> 2 and accept the file out of order.
    const frames = oneFileFrames(["b", "a"], [1, 0, 0, 0, 0, 1, 1, 0, 0], "a");
    expect(await refusal(await framed(frames))).toMatch(/^a string numbered 1 where the next new one is 0$/u);
  });

  it("2. refuses an end frame whose own hash is valid but whose 32 bytes do not name the sections before it", async () => {
    const valid = framesOf(await bytesOf({ head, files: [emptyFile("a")] }));
    const parts: Uint8Array[] = [SIGNATURE];
    for (const [i, f] of valid.entries()) {
      const raw = f.kind === 6 ? new Uint8Array(32) : f.raw; // all-zero content name, valid own hash
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", raw));
      const stored = deflateRawSync(raw);
      const header = Buffer.alloc(13);
      header[0] = f.kind;
      header.writeUInt32LE(f.kind === 6 ? valid.length - 1 : f.count, 1);
      header.writeUInt32LE(raw.length, 5);
      header.writeUInt32LE(stored.length, 9);
      parts.push(header, hash, stored);
      if (i === valid.length - 1) expect(f.kind).toBe(6);
    }
    expect(await refusal(Buffer.concat(parts))).toMatch(/^the end does not name the sections before it$/u);
  });

  it("3. refuses an out-of-range EntryReason byte", async () => {
    // path=0, fileMark=0, entries=1, reason=6 (out of 0..5), entryMark=0, authored=1, symbols=0, deps=0
    const frames = oneFileFrames(["a", ""], [0, 0, 1, 6, 0, 1, 0, 0]);
    expect(await refusal(await framed(frames))).toMatch(/^the facts of "a": an entry's reason is not one the layout names$/u);
  });

  it("4. refuses an out-of-range ReferenceRole byte", async () => {
    // path=0, fileMark=0, entries=0, authored=1, symbols=1: name=2, symMark=0, kind=3, flags=0, refs=1: role=5 (out of 0..4), types=0, sections=0, docs=0, deps=0
    const frames = oneFileFrames(["a", "", "f", "function"], [0, 0, 0, 1, 1, 2, 0, 3, 0, 1, 5, 0, 0, 0, 0]);
    expect(await refusal(await framed(frames))).toMatch(/^the facts of "a": a reference's role is not one the layout names$/u);
  });

  it("5 & 6. refuses toSymbol without to, re-export toSymbol without origin, sourceLine 0, and undefined mark bits", async () => {
    // bit 1 (toSymbol) without bit 0 (to)
    const depNoTo = oneFileFrames(["a", ""], [0, 0, 0, 1, 0, 1, 0, 0b10, 0]);
    expect(await refusal(await framed(depNoTo)), "dep bit 1 alone").toMatch(/^the facts of "a": a dependency names a symbol without a target path$/u);
    const typeNoTo = oneFileFrames(["a", "", "f", "fn"], [0, 0, 0, 1, 1, 2, 0, 3, 0, 1, 0, 1, 0, 0b10, 0, 0, 0]);
    expect(await refusal(await framed(typeNoTo)), "type bit 1 alone").toMatch(/^the facts of "a": a type names a symbol without a target path$/u);
    const docNoTo = oneFileFrames(["a", "", "f", "fn"], [0, 0, 0, 1, 1, 2, 0, 3, 0, 0, 0, 1, 0, 0b10, 0]);
    expect(await refusal(await framed(docNoTo)), "doc bit 1 alone").toMatch(/^the facts of "a": a documentation reference names a symbol without a target path$/u);
    // re-export bit 2 (toSymbol) without bit 1 (from)
    const reExportNoFrom = oneFileFrames(["a", "", "R"], [0, 0b1000, 0, 1, 0, 0, 1, 2, 0b100, 0]);
    expect(await refusal(await framed(reExportNoFrom)), "re-export bit 2 alone").toMatch(/^the facts of "a": a re-export names a target symbol without an origin$/u);
    // sourceLine = 0 in binary
    const zeroLine = oneFileFrames(["a", "", "f", "fn"], [0, 0, 0, 1, 1, 2, 0b10, 3, 0, 0, 0, 0, 0, 0]);
    expect(await refusal(await framed(zeroLine)), "sourceLine 0").toMatch(/^the facts of "a": a source line must be at least 1$/u);

    // Undefined mark bits: bit 3 on doc/re-export, bit 4 on dependency/type.
    const depUndef = oneFileFrames(["a", ""], [0, 0, 0, 1, 0, 1, 0, 0b10000, 0]);
    expect(await refusal(await framed(depUndef)), "dep undefined bit").toMatch(/^the facts of "a": a dependency sets a mark the layout does not define$/u);
    const typeUndef = oneFileFrames(["a", "", "f", "fn"], [0, 0, 0, 1, 1, 2, 0, 3, 0, 1, 0, 1, 0, 0b10000, 0, 0, 0]);
    expect(await refusal(await framed(typeUndef)), "type undefined bit").toMatch(/^the facts of "a": a type sets a mark the layout does not define$/u);
    const docUndef = oneFileFrames(["a", "", "f", "fn"], [0, 0, 0, 1, 1, 2, 0, 3, 0, 0, 0, 1, 0, 0b1000, 0]);
    expect(await refusal(await framed(docUndef)), "doc undefined bit").toMatch(/^the facts of "a": a documentation reference sets a mark the layout does not define$/u);
    const reExportUndef = oneFileFrames(["a", "", "R"], [0, 0b1000, 0, 1, 0, 0, 1, 2, 0b1000, 0]);
    expect(await refusal(await framed(reExportUndef)), "re-export undefined bit").toMatch(/^the facts of "a": a re-export sets a mark the layout does not define$/u);
  });

  it("7. refuses an entry with symbol.slug (bit 1) set without symbol (bit 0)", async () => {
    // path=0, fileMark=0, entries=1, reason=4 (tooling), entryMark=0b10, authored=1, symbols=0, deps=0
    const frames = oneFileFrames(["a", ""], [0, 0, 1, 4, 0b10, 1, 0, 0]);
    expect(await refusal(await framed(frames))).toMatch(/^the facts of "a": an entry's symbol slug without its symbol$/u);
  });

  it("8. refuses U+0000 in a path in writer, text form and binary reader", async () => {
    const nulPath = "src/a\u0000b.ts";
    const written = await writeScan({ head, files: [emptyFile(nulPath)] });
    expect(written.ok ? "wrote" : written.reason).toMatch(/^a path "src\/a\\u0000b\.ts" is not a relative path$/u);
    const parsed = scanOfText(textOfScan({ head, files: [emptyFile(nulPath)] }));
    expect(parsed.ok ? "read" : parsed.reason).toMatch(/a path "src\/a\\u0000b\.ts" is not a relative path/u);
    const frames = oneFileFrames([nulPath, ""], [0, 0, 0, 1, 0, 0], nulPath);
    expect(await refusal(await framed(frames))).toMatch(/^a path "src\/a\\u0000b\.ts" is not a relative path$/u);
  });

  it("9. refuses a 5-byte varint past 2^32 - 1 and a 6-byte varint", async () => {
    // 0x80 0x80 0x80 0x80 0x10 = 2^32 = 4294967296 > MAX_U32 (shortest 5-byte form) in presence varint
    const past32 = oneFileFrames(["a", ""], [0, 0x80, 0x80, 0x80, 0x80, 0x10, 0, 1, 0, 0]);
    expect(await refusal(await framed(past32))).toMatch(/^the facts of "a": a section of records holds a number past 2\^32 - 1$/u);
    // 6-byte varint (5 continuation bytes before terminating byte)
    const sixBytes = oneFileFrames(["a", ""], [0, 0x80, 0x80, 0x80, 0x80, 0x80, 0x01, 0, 1, 0, 0]);
    expect(await refusal(await framed(sixBytes))).toMatch(/^the facts of "a": a section of records holds a number longer than five bytes$/u);
  });

  it("10. refuses a binary file whose total raw length passes the whole-file inflation bound", async () => {
    // 2.4 MiB of a short repeating string: compresses ~700x (under deflate's 1032x limit, well over 64x + 1 MiB).
    const big = "0123456789abcdef".repeat(150_000);
    const frames = oneFileFrames(["a", big], [0, 0, 0, 1, 0, 0]);
    expect(await refusal(await framed(frames))).toMatch(/^the sections declare \d+ bytes in all from a file of \d+, past \d+$/u);
  });

  it("11. refuses in the writer at finish when the finished file would break the inflation bound", async () => {
    const written = await writeScan({ head, files: [emptyFile("a", { authored: "a".repeat(2 * 1024 * 1024) })] });
    expect(written.ok ? "wrote" : written.reason).toMatch(/^these facts inflate to \d+ bytes from \d+, past what a reader accepts$/u);
  });

  it("12. refuses in textOf when the text export passes the bound, while readScan still accepts the file", async () => {
    const sym = { name: "", kind: "", flags: [], references: [], sections: [], documentation: [] };
    const bytes = await bytesOf({ head, files: [emptyFile("a".repeat(1024), { symbols: Array.from({ length: 20_000 }, () => sym) })] });
    expect((await readScan(bytes)).ok).toBe(true);
    const text = await textOf(bytes);
    expect(text.ok ? "text" : text.reason).toMatch(/^the text of this file is longer than \d+ bytes, the most a reader writes for a file of its size; the file itself is valid$/u);
  });

  it("13. refuses a duplicate string when both copies are met in order", async () => {
    // strings = ["a", "a"]; path=0 ("a"), authored=1 ("a"): without seen.has(s), both strings would be met and accepted.
    const frames = oneFileFrames(["a", "a"], [0, 0, 0, 1, 0, 0], "a");
    expect(await refusal(await framed(frames))).toMatch(/^the string "a" is set down twice$/u);
  });

  it("14. refuses mismatched wires on a syntactically valid wires section", async () => {
    const frames = framesOf(await bytesOf({ head, files: [emptyFile("a"), emptyFile("b")] }));
    // File 0 has no links, yet wires claims file 0 -> file 1 (valid index < 2 and !== 0) and file 1 -> none.
    const lying = frames.map((f) => (f.kind === 5 ? { ...f, raw: Uint8Array.from([1, 1, 0]) } : f));
    expect(await refusal(await framed(lying))).toMatch(/^the wires of "a" are not those its links name$/u);
  });

  it("15. refuses all twelve Unicode bidirectional control characters in paths, anchors and root", async () => {
    const bidiControls = ["\u061C", "\u200E", "\u200F", "\u202A", "\u202B", "\u202C", "\u202D", "\u202E", "\u2066", "\u2067", "\u2068", "\u2069"];
    for (const bidi of bidiControls) {
      const code = `U+${bidi.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`;
      const badPath = `src/${bidi}gnp.exe`;
      const badAnchor = `${bidi}widget`;
      // Paths (codePath, citedBy, declarer, reExports.from.to): writer, text, binary
      expect((await writeScan({ head, files: [emptyFile(badPath)] })).ok, `path write ${code}`).toBe(false);
      expect(scanOfText(textOfScan({ head, files: [emptyFile(badPath)] })).ok, `path text ${code}`).toBe(false);
      expect(await refusal(await framed(oneFileFrames([badPath, ""], [0, 0, 0, 1, 0, 0], badPath))), `path binary ${code}`).toMatch(/is not a relative path/u);
      const withCited = { head, files: [emptyFile("a", { citedBy: [badPath] })] };
      expect((await writeScan(withCited)).ok, `citedBy write ${code}`).toBe(false);
      expect(scanOfText(textOfScan(withCited)).ok, `citedBy text ${code}`).toBe(false);
      const citedFrames = oneFileFrames(["a", "", badPath], [0, 0b100, 0, 1, 0, 0, 1, 2]);
      expect(await refusal(await framed(citedFrames)), `citedBy binary ${code}`).toMatch(/is not a relative path/u);
      // Anchors (toSymbol, entry.symbol.slug, symbol.slug, reExport.slug, reExport.from.toSymbol): writer, text, binary
      const withAnchor = { head, files: [emptyFile("a", { dependencies: [{ label: "b", to: "b.ts", toSymbol: badAnchor, qualifiers: [] }] })] };
      expect((await writeScan(withAnchor)).ok, `anchor write ${code}`).toBe(false);
      expect(scanOfText(textOfScan(withAnchor)).ok, `anchor text ${code}`).toBe(false);
      const anchorFrames = oneFileFrames(["a", "", "b", "b.ts", badAnchor], [0, 0, 0, 1, 0, 1, 2, 0b11, 3, 4, 0]);
      expect(await refusal(await framed(anchorFrames)), `anchor binary ${code}`).toMatch(/holds a control character, a #, or a bidirectional control/u);
      const badSource = { head, files: [emptyFile("a", { dependencies: [{ label: "b", from: badAnchor, qualifiers: [] }] })] };
      expect(scanOfText(textOfScan(badSource)).ok, `source anchor text ${code}`).toBe(false);
      const sourceFrames = oneFileFrames(["a", "", "b", badAnchor], [0, 0, 0, 1, 0, 1, 2, 0b1000, 3, 0]);
      expect(await refusal(await framed(sourceFrames)), `source anchor binary ${code}`).toMatch(/holds a control character, a #, or a bidirectional control/u);
      expect((await writeScan({ head, files: [emptyFile("a", { entries: [{ reason: "program", symbol: { name: "main", slug: badAnchor } }] })] })).ok, `entry slug ${code}`).toBe(false);
      expect((await writeScan({ head, files: [emptyFile("a", { reExports: [{ name: "R", from: { label: "b", to: "b.ts", toSymbol: badAnchor }, flags: [] }] })] })).ok, `reExport toSymbol ${code}`).toBe(false);
      // Root field (writer + binary)
      expect((await writeScan({ head: { ...head, root: `r${bidi}` }, files: [] })).ok, `root write ${code}`).toBe(false);
      const badRootFrames = oneFileFrames(["a", ""], [0, 0, 0, 1, 0, 0]).map((f) => (f.kind === 1 ? { ...f, raw: headRaw(`r${bidi}`) } : f));
      expect(await refusal(await framed(badRootFrames)), `root binary ${code}`).toMatch(/is not a relative path/u);
    }
    // Also check anchor refusals for empty, C0 controls, DEL, and #
    for (const bad of ["", "a\u0000b", "a\tb", "a\nb", "a\u001fb", "a\u007fb", "a#b"]) {
      expect((await writeScan({ head, files: [emptyFile("a", { dependencies: [{ label: "b", to: "b.ts", toSymbol: bad, qualifiers: [] }] })] })).ok, JSON.stringify(bad)).toBe(false);
    }
  });

  it("streams lines via textLinesOfScan and writeTextLines identically to textOf and enforces the inflation bound", async () => {
    const scan = everyFact();
    const bytes = await bytesOf(scan);
    const full = await textOf(bytes);
    if (!full.ok) throw new Error(full.reason);
    expect(`${[...textLinesOfScan(scan)].join("\n")}\n`).toBe(full.value);

    const streamed: string[] = [];
    const res = await writeTextLines(bytes, (l) => {
      streamed.push(l);
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(`${streamed.join("\n")}\n`).toBe(full.value);
      expect(res.value.lines).toBe(streamed.length);
      expect(res.value.bytes).toBe(Buffer.byteLength(full.value, "utf8"));
    }

    // Async callback support
    const asyncStreamed: string[] = [];
    const asyncRes = await writeTextLines(bytes, async (l) => {
      await Promise.resolve();
      asyncStreamed.push(l);
    });
    expect(asyncRes.ok).toBe(true);
    expect(asyncStreamed).toEqual(streamed);

    // Enforces inflationBound
    const sym = { name: "", kind: "", flags: [], references: [], sections: [], documentation: [] };
    const hugeTextBytes = await bytesOf({ head, files: [emptyFile("a".repeat(1024), { symbols: Array.from({ length: 20_000 }, () => sym) })] });
    const refused = await writeTextLines(hugeTextBytes, () => undefined);
    expect(refused.ok ? "ok" : refused.reason).toMatch(/the file itself is valid$/u);
  });
});

describe("the lines a file's reader could not read", () => {
  const withUnread = (unreadLines: StoredFile["unreadLines"]): Scan => {
    const scan = everyFact();
    scan.files[0] = { ...scan.files[0], ...(unreadLines !== undefined ? { unreadLines } : {}) };
    return scan;
  };

  it("are carried both ways, in the bytes, the text and the graph, and absent where there are none", async () => {
    const scan = withUnread([{ from: 1, to: 1 }, { from: 3, to: 40 }, { from: 52, to: 52 }]);
    const bytes = await writeScan(scan);
    if (!bytes.ok) throw new Error(bytes.reason);
    const read = await readScan(bytes.value);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.files[0].unreadLines).toEqual([{ from: 1, to: 1 }, { from: 3, to: 40 }, { from: 52, to: 52 }]);
    expect(read.value.files[1].unreadLines).toBeUndefined();
    const text = textOfScan(scan);
    expect(text).toContain(`[${JSON.stringify(scan.files[0].codePath)},"unread-lines",[[1,1],[3,40],[52,52]]]`);
    const back = scanOfText(text);
    if (!back.ok) throw new Error(back.reason);
    expect(back.value.files[0].unreadLines).toEqual(scan.files[0].unreadLines);
    expect((graphOf(read.value).files[scan.files[0].codePath] as { unreadLines?: unknown }).unreadLines).toEqual(scan.files[0].unreadLines);
  });

  it("are refused when the runs are none, empty, out of order, or not apart", async () => {
    for (const runs of [[], [{ from: 0, to: 2 }], [{ from: 5, to: 4 }], [{ from: 5, to: 9 }, { from: 3, to: 4 }], [{ from: 5, to: 9 }, { from: 10, to: 12 }]]) {
      const written = await writeScan(withUnread(runs));
      expect(written.ok, JSON.stringify(runs)).toBe(false);
    }
  });

  it("carry a file unread whole both ways, by one bit and the text's fourth value, and change no byte of a file without it", async () => {
    const runs = [{ from: 1, to: 128 }];
    const partly = withUnread(runs);
    const whole: Scan = { ...partly, files: partly.files.map((file, index) => (index === 0 ? { ...file, unreadWhole: true as const } : file)) };
    const [partlyBytes, wholeBytes] = await Promise.all([writeScan(partly), writeScan(whole)]);
    if (!partlyBytes.ok || !wholeBytes.ok) throw new Error("not written");
    const read = await readScan(wholeBytes.value);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.files[0].unreadWhole).toBe(true);
    expect(read.value.files[1].unreadWhole).toBeUndefined();
    expect((graphOf(read.value).files[whole.files[0].codePath] as { unreadWhole?: unknown }).unreadWhole).toBe(true);
    const text = textOfScan(whole);
    expect(text).toContain(`[${JSON.stringify(whole.files[0].codePath)},"unread-lines",[[1,128]],"whole"]`);
    const back = scanOfText(text);
    if (!back.ok) throw new Error(back.reason);
    expect(back.value.files[0].unreadWhole).toBe(true);
    // The bit alone, with no runs, is refused; a file without it is the bytes of before, one mark's bit apart.
    expect((await writeScan({ ...whole, files: whole.files.map((file, index) => (index === 0 ? { ...file, unreadLines: undefined } : file)) })).ok).toBe(false);
    expect(textOfScan(partly)).toBe(text.replace(`[[1,128]],"whole"]`, `[[1,128]]]`));
  });
});

describe("what a file's reader left unlinked (2026-12-04)", () => {
  const SEVERAL = "names several scripts create, left unlinked";
  const OUTSIDE = "type names declared only outside the project's reach, left unlinked";
  const withUnlinked = (leftUnlinked: StoredFile["leftUnlinked"], second?: StoredFile["leftUnlinked"]): Scan => {
    const scan = everyFact();
    scan.files[0] = { ...scan.files[0], ...(leftUnlinked !== undefined ? { leftUnlinked } : {}) };
    if (second !== undefined) scan.files[1] = { ...scan.files[1], leftUnlinked: second };
    return scan;
  };

  it("is carried both ways, in the bytes, the text and the graph, and absent where there is none", async () => {
    const scan = withUnlinked([{ reason: SEVERAL, names: ["dbo.usp_Purge"] }, { reason: OUTSIDE, names: ["Esquel.Proxy", "Esquel.Other"] }]);
    const bytes = await writeScan(scan);
    if (!bytes.ok) throw new Error(bytes.reason);
    const read = await readScan(bytes.value);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.files[0].leftUnlinked).toEqual(scan.files[0].leftUnlinked);
    expect(read.value.files[1].leftUnlinked).toBeUndefined();
    const text = textOfScan(scan);
    expect(text).toContain(`[${JSON.stringify(scan.files[0].codePath)},"left-unlinked",[{"reason":${JSON.stringify(SEVERAL)},"names":["dbo.usp_Purge"]},{"reason":${JSON.stringify(OUTSIDE)},"names":["Esquel.Proxy","Esquel.Other"]}]]`);
    const back = scanOfText(text);
    if (!back.ok) throw new Error(back.reason);
    expect(back.value.files[0].leftUnlinked).toEqual(scan.files[0].leftUnlinked);
    const file = graphOf(read.value).files[scan.files[0].codePath] as { leftUnlinked?: unknown; edges: unknown[] };
    expect(file.leftUnlinked).toEqual(scan.files[0].leftUnlinked);
    // Never a line: the file's edges are its dependencies' and its types', as without it.
    const without = graphOf(everyFact()).files[scan.files[0].codePath] as { edges: unknown[] };
    expect(file.edges).toEqual(without.edges);
  });

  it("leaves a scan with nothing left unlinked the bytes it had, and holds a reason said of two files once", async () => {
    const plain = await writeScan(everyFact());
    const marked = await writeScan(withUnlinked(undefined));
    if (!plain.ok || !marked.ok) throw new Error("not written");
    expect(Buffer.from(marked.value).equals(Buffer.from(plain.value))).toBe(true);
    const once = await writeScan(withUnlinked([{ reason: OUTSIDE, names: ["A"] }]));
    const twice = await writeScan(withUnlinked([{ reason: OUTSIDE, names: ["A"] }], [{ reason: OUTSIDE, names: ["B"] }]));
    if (!once.ok || !twice.ok) throw new Error("not written");
    // The second file adds its mark, its one group, the reason's number and one new name: never the reason's words again.
    expect(twice.value.byteLength - once.value.byteLength).toBeLessThan(OUTSIDE.length);
  });

  it("is refused when it is marked and holds nothing, a reason holds no name, or a reason is not words on one line", async () => {
    for (const leftUnlinked of [[], [{ reason: SEVERAL, names: [] }], [{ reason: "two\nlines", names: ["x"] }], [{ reason: " leading", names: ["x"] }], [{ reason: "", names: ["x"] }], [{ reason: "a\u0085", names: ["x"] }], [{ reason: "a\u0000b", names: ["x"] }]]) {
      const written = await writeScan(withUnlinked(leftUnlinked));
      expect(written.ok, JSON.stringify(leftUnlinked)).toBe(false);
    }
  });

  it("combines cleanly with unreadLines and unreadWhole on one file (bits 4, 5, and 6)", async () => {
    const scan = everyFact();
    scan.files[0] = {
      ...scan.files[0],
      unreadLines: [{ from: 1, to: 12 }],
      unreadWhole: true,
      leftUnlinked: [{ reason: SEVERAL, names: ["dbo.usp_Purge"] }]
    };
    const bytes = await writeScan(scan);
    if (!bytes.ok) throw new Error(bytes.reason);
    const read = await readScan(bytes.value);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.files[0].unreadLines).toEqual([{ from: 1, to: 12 }]);
    expect(read.value.files[0].unreadWhole).toBe(true);
    expect(read.value.files[0].leftUnlinked).toEqual([{ reason: SEVERAL, names: ["dbo.usp_Purge"] }]);
    const back = scanOfText(textOfScan(scan));
    if (!back.ok) throw new Error(back.reason);
    expect(back.value.files[0].unreadWhole).toBe(true);
    expect(back.value.files[0].leftUnlinked).toEqual([{ reason: SEVERAL, names: ["dbo.usp_Purge"] }]);
    const file = graphOf(read.value).files[scan.files[0].codePath] as { unreadLines?: unknown; unreadWhole?: true; leftUnlinked?: unknown };
    expect(file.unreadLines).toEqual([{ from: 1, to: 12 }]);
    expect(file.unreadWhole).toBe(true);
    expect(file.leftUnlinked).toEqual([{ reason: SEVERAL, names: ["dbo.usp_Purge"] }]);
  });
});

describe("file byte sizes (2026-12-07)", () => {
  const withSizes = (sizes: Array<number | undefined>): Scan => {
    const scan = everyFact();
    scan.files = scan.files.map((file, i) => (sizes[i] !== undefined ? { ...file, fileBytes: sizes[i] } : file));
    return scan;
  };

  it("round-trips fileBytes through binary, text form, and graphOf including 0, >4 GiB, and 2^53 - 1, leaving scans without it byte-identical", async () => {
    const plain = await writeScan(everyFact());
    const none = await writeScan(withSizes([undefined, undefined, undefined]));
    if (!plain.ok || !none.ok) throw new Error("not written");
    expect(Buffer.from(none.value).equals(Buffer.from(plain.value))).toBe(true);

    const scan = withSizes([0, 5_368_709_120, Number.MAX_SAFE_INTEGER]);
    const written = await writeScan(scan);
    if (!written.ok) throw new Error(written.reason);
    const read = await readScan(written.value);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.files.map((f) => f.fileBytes)).toEqual([0, 5_368_709_120, Number.MAX_SAFE_INTEGER]);

    const text = await textOf(written.value);
    if (!text.ok) throw new Error(text.reason);
    expect(text.value).toBe(textOfScan(scan));
    expect(text.value).toContain('["src/a.ts","file-bytes",0]\n');
    expect(text.value).toContain('["src/b.ts","file-bytes",5368709120]\n');
    expect(text.value).toContain(`["src/c.ts","file-bytes",${Number.MAX_SAFE_INTEGER}]\n`);

    const backBytes = await bytesOfText(text.value);
    expect(backBytes.ok && Buffer.from(backBytes.value)).toEqual(Buffer.from(written.value));

    const graph = graphOf(read.value);
    expect(graph.files["src/a.ts"].fileBytes).toBe(0);
    expect(graph.files["src/b.ts"].fileBytes).toBe(5_368_709_120);
    expect(graph.files["src/c.ts"].fileBytes).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("refuses invalid fileBytes in writer, text form, and crafted binary varint53 encodings", async () => {
    for (const bad of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
      expect((await writeScan(withSizes([bad]))).ok, String(bad)).toBe(false);
    }

    const goodText = textOfScan(withSizes([4096]));
    expect(scanOfText(goodText).ok).toBe(true);
    for (const variant of [
      goodText.replace('["src/a.ts","file-bytes",4096]', '["src/a.ts","file-bytes",4096.0]'),
      goodText.replace('["src/a.ts","file-bytes",4096]', '["src/a.ts","file-bytes",4096]\n["src/a.ts","file-bytes",4096]'),
      goodText.replace('["src/a.ts","file-bytes",4096]', '["src/a.ts","file-bytes",null]'),
      goodText.replace('["src/a.ts","file-bytes",4096]', '["src/a.ts","file-bytes",-1]'),
      goodText.replace('["src/a.ts","file-bytes",4096]', '["src/a.ts","file-bytes",9007199254740992]')
    ]) {
      expect(scanOfText(variant).ok, variant).toBe(false);
    }

    // Crafted binary varint53 refusals: > 2^53 - 1 (0x10 in 8th byte), 9-byte varint, and overlong 8-byte varint.
    const validOne = await bytesOf({
      head: everyFact().head,
      files: [{ codePath: "a", entries: [], authored: "", symbols: [], dependencies: [], fileBytes: 0 }]
    });
    const baseFrames = framesOf(validOne);
    const recordsIdx = baseFrames.findIndex((f) => f.kind === 3);
    // Record layout: path(0), layer(4), presence(0x80, 0x01), entries(0), authored(1), symbols(0), deps(0), fileBytes(last byte)
    const rawPrefix = baseFrames[recordsIdx].raw.subarray(0, baseFrames[recordsIdx].raw.length - 1);
    const replaceSize = (bytes: number[]) =>
      framed(baseFrames.map((f, i) => (i === recordsIdx ? { ...f, raw: Buffer.concat([rawPrefix, Buffer.from(bytes)]) } : f)));

    expect(await refusal(await replaceSize([0x80, 0x80, 0x80, 0x80, 0x80, 0x80, 0x80, 0x10]))).toMatch(/past 2\^53 - 1/u);
    expect(await refusal(await replaceSize([0x80, 0x80, 0x80, 0x80, 0x80, 0x80, 0x80, 0x80, 0x01]))).toMatch(/longer than eight bytes/u);
    expect(await refusal(await replaceSize([0x80, 0x80, 0x80, 0x80, 0x80, 0x80, 0x80, 0x00]))).toMatch(/longer than it needs/u);
    expect(await refusal(await replaceSize([0x80, 0x00]))).toMatch(/longer than it needs/u);
  });
});

describe("file descriptions (2026-12-08)", () => {
  const withDescriptions = (descriptions: Array<string | undefined>): Scan => {
    const scan = everyFact();
    scan.files = scan.files.map((file, i) => {
      const next = { ...file };
      delete next.description;
      if (descriptions[i] !== undefined) next.description = descriptions[i];
      return next;
    });
    return scan;
  };

  it("round-trips description through binary (bit 8), text form, and graphOf, and leaves scans without it byte-identical", async () => {
    const without = withDescriptions([undefined, undefined, undefined]);
    const writtenWithout = await writeScan(without);
    if (!writtenWithout.ok) throw new Error(writtenWithout.reason);
    const readWithout = await readScan(writtenWithout.value);
    if (!readWithout.ok) throw new Error(readWithout.reason);
    expect(readWithout.value.files.map((f) => f.description)).toEqual([undefined, undefined, undefined]);
    expect(textOfScan(without)).not.toContain(',"description",');

    const scan = withDescriptions([
      "Top-level orchestration module.\n\nHandles *markdown* and `code` cleanly.",
      undefined,
      "Single-line helper utilities — UTF-8: ünïcödé."
    ]);
    const written = await writeScan(scan);
    if (!written.ok) throw new Error(written.reason);
    const read = await readScan(written.value);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.files.map((f) => f.description)).toEqual([
      "Top-level orchestration module.\n\nHandles *markdown* and `code` cleanly.",
      undefined,
      "Single-line helper utilities — UTF-8: ünïcödé."
    ]);

    const text = await textOf(written.value);
    if (!text.ok) throw new Error(text.reason);
    expect(text.value).toBe(textOfScan(scan));
    expect(text.value).toContain('["src/a.ts","description","Top-level orchestration module.\\n\\nHandles *markdown* and `code` cleanly."]\n');
    expect(text.value).toContain('["src/c.ts","description","Single-line helper utilities — UTF-8: ünïcödé."]\n');

    const backBytes = await bytesOfText(text.value);
    expect(backBytes.ok && Buffer.from(backBytes.value)).toEqual(Buffer.from(written.value));

    const graph = graphOf(read.value);
    expect(graph.files["src/a.ts"].description).toBe("Top-level orchestration module.\n\nHandles *markdown* and `code` cleanly.");
    expect(graph.files["src/b.ts"].description).toBeUndefined();
    expect(graph.files["src/c.ts"].description).toBe("Single-line helper utilities — UTF-8: ünïcödé.");
  });

  it("refuses empty-string description in writer, text form, duplicate lines, and crafted binary records with bit 8 set", async () => {
    const emptyWrite = await writeScan(withDescriptions([""]));
    expect(emptyWrite.ok).toBe(false);
    if (!emptyWrite.ok) expect(emptyWrite.reason).toMatch(/description is marked and empty/u);

    const goodText = textOfScan(withDescriptions(["Valid description."]));
    expect(scanOfText(goodText).ok).toBe(true);
    for (const badText of [
      goodText.replace('["src/a.ts","description","Valid description."]', '["src/a.ts","description",""]'),
      goodText.replace('["src/a.ts","description","Valid description."]', '["src/a.ts","description",null]'),
      goodText.replace('["src/a.ts","description","Valid description."]', '["src/a.ts","description","One"]\n["src/a.ts","description","Two"]')
    ]) {
      expect(scanOfText(badText).ok, badText).toBe(false);
    }

    // Crafted binary: bit 8 set (presence = 256 -> varint 0x80 0x02), description sid pointing to empty string "" (sid 1, authored).
    const validOne = await bytesOf({
      head: everyFact().head,
      files: [{ codePath: "a", entries: [], authored: "", symbols: [], dependencies: [], description: "x" }]
    });
    const baseFrames = framesOf(validOne);
    const stringsIdx = baseFrames.findIndex((f) => f.kind === 2);
    const recordsIdx = baseFrames.findIndex((f) => f.kind === 3);
    // Replace string table ["a", "", "x"] with ["a", ""] (count: 2) and point description sid (last byte of record) from 2 to 1 ("").
    const twoStringsRaw = Buffer.from([1, 0x61, 0]);
    const recordRaw = Buffer.from(baseFrames[recordsIdx].raw);
    recordRaw[recordRaw.length - 1] = 1;
    const crafted = await framed(
      baseFrames.map((f, i) => (i === stringsIdx ? { ...f, count: 2, raw: twoStringsRaw } : i === recordsIdx ? { ...f, raw: recordRaw } : f))
    );
    expect(await refusal(crafted)).toMatch(/description is marked and empty/u);
  });
});
