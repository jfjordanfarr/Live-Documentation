import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

import { lintBoard, parseBoard } from "@live-documentation/engine/live-docs/board";
import { deriveBoardGraph } from "@live-documentation/engine/live-docs/boardGraph";
import { deriveEstateGraph } from "@live-documentation/engine/live-docs/estateGraph";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { connectionsToLeftOut } from "@live-documentation/engine/live-docs/leftOutPaths";
import { CHUNK, graphOf, readScan, writeScan, type Scan, type StoredFile } from "@live-documentation/stored-form";

import { explorerGraphOf, STEPS_A_FILE } from "../shared/graph";
import { ExplorerRefusal } from "./errors";
import {
  base64ToBytes,
  bytesToBase64,
  HISTORY_ELEMENT_ID,
  HISTORY_HEAD_ELEMENT_ID,
  hydrateStoredScan,
  mergeStoredScans,
  READ_ONLY_SHARE_ATTR,
  readEmbeddedScan,
  SCAN_META_ELEMENT_ID,
  serializeReadOnlyShareHtml,
  serializeSelfContainedHtml,
  STORED_SCAN_ELEMENT_ID,
  type EmbeddedScanMeta,
  type ScanForCopy
} from "./stored-scan";
import { SCAN_WORKER_ELEMENT_ID } from "./worker-block";

function makeSampleScan(): Scan {
  return {
    head: {
      root: ".live-documentation",
      scanner: "live-documentation 0.0.0",
      leftOut: [{ reason: "version control", count: 1, detail: ".git/" }]
    },
    files: [
      {
        codePath: "src/app.ts",
        archetype: "implementation",
        entries: [{ reason: "module" }],
        generatedAt: "2026-11-25T00:00:00.000Z",
        authored: "### Purpose\nApp entry.\n",
        symbols: [
          {
            name: "startApp",
            slug: "symbol-startapp",
            kind: "function",
            flags: [],
            references: [
              { role: "Returns", types: [{ name: "Config", to: "src/config.ts", toSymbol: "symbol-config" }] }
            ],
            sections: [{ title: "Summary", body: ["Starts the application."] }],
            documentation: []
          }
        ],
        dependencies: [
          { label: "./config", to: "src/config.ts", symbols: ["loadConfig"], qualifiers: [] }
        ]
      },
      {
        codePath: "src/config.ts",
        archetype: "implementation",
        entries: [],
        generatedAt: "2026-11-25T00:00:00.000Z",
        authored: "### Purpose\nConfiguration loader.\n",
        symbols: [
          {
            name: "Config",
            slug: "symbol-config",
            kind: "interface",
            flags: [],
            references: [],
            sections: [],
            documentation: []
          },
          {
            name: "loadConfig",
            slug: "symbol-loadconfig",
            kind: "function",
            flags: [],
            references: [],
            sections: [],
            documentation: []
          }
        ],
        dependencies: []
      }
    ]
  };
}

/** Minimal pure-JS DOM fixture exercising cloneNode, querySelector(All), remove, getElementById, and raw-<script> outerHTML. */
interface MiniElement {
  tagName: string;
  id: string;
  attrs: Map<string, string>;
  textContent: string;
  children: MiniElement[];
  parent: MiniElement | null;
  ownerDocument: MiniDocument;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  remove(): void;
  append(...nodes: MiniElement[]): void;
  querySelector(selector: string): MiniElement | null;
  querySelectorAll(selector: string): MiniElement[];
  cloneNode(deep?: boolean): MiniElement;
  readonly outerHTML: string;
}

interface MiniDocument {
  documentElement: MiniElement;
  getElementById(id: string): MiniElement | null;
  createElement(tag: string): MiniElement;
}

function createMiniDocument(
  executableScript: string,
  initialData = "",
  initialMeta = "",
  options: { withScannerBlocks?: boolean } = {}
): MiniDocument {
  const doc: MiniDocument = {
    documentElement: null as unknown as MiniElement,
    getElementById(id: string): MiniElement | null {
      return doc.documentElement.querySelector(`#${id}`);
    },
    createElement(tag: string): MiniElement {
      return makeNode(tag);
    }
  };

  function matchesSelector(candidate: MiniElement, selector: string): boolean {
    if (selector.startsWith("#")) return candidate.id === selector.slice(1);
    const tagAttr = /^([a-z]+)\[([a-z0-9-]+)\]$/iu.exec(selector);
    if (tagAttr) {
      return candidate.tagName === tagAttr[1].toLowerCase() && candidate.attrs.has(tagAttr[2]);
    }
    return candidate.tagName === selector.toLowerCase();
  }

  function makeNode(tag: string, attrs: Record<string, string> = {}, textContent = "", children: MiniElement[] = []): MiniElement {
    const attrMap = new Map<string, string>(Object.entries(attrs));
    const node: MiniElement = {
      tagName: tag.toLowerCase(),
      get id(): string {
        return attrMap.get("id") ?? "";
      },
      set id(value: string) {
        attrMap.set("id", value);
      },
      attrs: attrMap,
      textContent,
      children,
      parent: null,
      ownerDocument: doc,
      setAttribute(name: string, value: string): void {
        attrMap.set(name, value);
      },
      removeAttribute(name: string): void {
        attrMap.delete(name);
      },
      remove(): void {
        if (!node.parent) return;
        const idx = node.parent.children.indexOf(node);
        if (idx !== -1) node.parent.children.splice(idx, 1);
        node.parent = null;
      },
      append(...nodes: MiniElement[]): void {
        for (const child of nodes) {
          child.parent = node;
          children.push(child);
        }
      },
      querySelector(selector: string): MiniElement | null {
        const walk = (current: MiniElement): MiniElement | null => {
          for (const child of current.children) {
            if (matchesSelector(child, selector)) return child;
            const nested = walk(child);
            if (nested) return nested;
          }
          return null;
        };
        return walk(node);
      },
      querySelectorAll(selector: string): MiniElement[] {
        const hits: MiniElement[] = [];
        const walk = (current: MiniElement): void => {
          for (const child of current.children) {
            if (matchesSelector(child, selector)) hits.push(child);
            walk(child);
          }
        };
        walk(node);
        return hits;
      },
      cloneNode(deep = false): MiniElement {
        return makeNode(
          node.tagName,
          Object.fromEntries(node.attrs),
          node.textContent,
          deep ? node.children.map((child) => child.cloneNode(true)) : []
        );
      },
      get outerHTML(): string {
        const attrStr = [...node.attrs.entries()].map(([k, v]) => ` ${k}="${v}"`).join("");
        const inner = node.children.length > 0 ? node.children.map((child) => child.outerHTML).join("") : node.textContent;
        return `<${node.tagName}${attrStr}>${inner}</${node.tagName}>`;
      }
    };
    for (const child of children) child.parent = node;
    return node;
  }

  const head = makeNode("head", {}, "", [makeNode("title", {}, "Live Documentation")]);
  const scannerBlocks = options.withScannerBlocks
    ? [
        makeNode("script", { type: "application/octet-stream", "data-grammar": "runtime" }, "AAAARUNTIME"),
        makeNode("script", { type: "application/octet-stream", "data-grammar": "c-sharp" }, "AAAACSHARP"),
        makeNode("script", { id: SCAN_WORKER_ELEMENT_ID, type: "application/octet-stream" }, "AAAAWORKER")
      ]
    : [];
  const body = makeNode("body", { "data-scanner-page": "true" }, "", [
    makeNode("div", { id: "scanner-shell" }),
    makeNode("script", { id: STORED_SCAN_ELEMENT_ID, type: "application/octet-stream" }, initialData),
    makeNode("script", { id: SCAN_META_ELEMENT_ID, type: "application/json" }, initialMeta),
    ...scannerBlocks,
    makeNode("script", {}, executableScript)
  ]);
  doc.documentElement = makeNode("html", { lang: "en" }, "", [head, body]);
  return doc;
}

describe("stored-scan base64 codec", () => {
  it("round-trips empty, short, and >200 KB buffers safely without overflowing the call stack", () => {
    for (const length of [0, 1, 2, 3, 4, 30_719, 30_720, 30_721, 262_147]) {
      const input = new Uint8Array(length);
      for (let i = 0; i < length; i += 1) {
        input[i] = (i * 31 + 17) & 0xff;
      }
      const encoded = bytesToBase64(input);
      expect(encoded).toBe(Buffer.from(input).toString("base64"));
      const decoded = base64ToBytes(encoded);
      // Byte for byte, by the runtime's own comparison: the matcher's walk of a quarter of a million elements took over
      // two of this case's five seconds, and timed it out whenever the machine was shared (2026-12-02).
      expect(decoded).toBeInstanceOf(Uint8Array);
      expect(decoded.length, `the length of a ${length}-byte buffer after a round trip`).toBe(length);
      expect(Buffer.compare(decoded, input), `the bytes of a ${length}-byte buffer after a round trip`).toBe(0);
    }
  });

  it("ignores surrounding and embedded whitespace when decoding base64", () => {
    const sample = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const b64 = bytesToBase64(sample);
    const spaced = `  \n ${b64.slice(0, 4)}\n  ${b64.slice(4)} \t `;
    expect(base64ToBytes(spaced)).toEqual(sample);
  });
});

describe("hydrateStoredScan", () => {
  it("verifies a valid .fpk payload and derives StaticExplorerData matching graphOf", async () => {
    const scan = makeSampleScan();
    const written = await writeScan(scan);
    expect(written.ok).toBe(true);
    if (!written.ok) return;

    const hydrated = await hydrateStoredScan(written.value);
    const expectedGraph = graphOf(scan);
    expect(hydrated.data.graph.root).toBe(expectedGraph.root);
    expect(Object.keys(hydrated.data.graph.files).sort()).toEqual(["src/app.ts", "src/config.ts"]);
    expect(hydrated.data.graph.files["src/app.ts"].outbound).toEqual(["src/config.ts"]);
    expect(hydrated.data.graph.files["src/config.ts"].inbound).toEqual(["src/app.ts"]);
    expect(hydrated.scan.head.scanner).toBe("live-documentation 0.0.0");
  });

  it("gives the page a turn after each section of records and says the work done of the whole, to graphOf's graph", async () => {
    // Three sections of records (256 files each), every file linking to the next, so that the graph has wires both ways.
    const count = 600;
    const name = (i: number): string => `src/f${String(i).padStart(3, "0")}.ts`;
    const files = Array.from({ length: count }, (_, i) => ({
      codePath: name(i),
      entries: [],
      authored: "### Purpose\nA file.",
      symbols: [],
      dependencies: i + 1 < count ? [{ label: `./f${String(i + 1).padStart(3, "0")}`, to: name(i + 1), qualifiers: [] }] : []
    }));
    const written = await writeScan({ head: { root: ".live-documentation", scanner: "live-documentation 0.0.0", leftOut: [] }, files });
    expect(written.ok).toBe(true);
    if (!written.ok) return;

    // A clock that has always run past a slice when it is read, so that every chance of a turn is taken.
    let clock = 0;
    const now = vi.spyOn(performance, "now").mockImplementation(() => (clock += 60));
    const steps: Array<[number, number]> = [];
    let hydrated;
    try {
      hydrated = await hydrateStoredScan(written.value, { step: (done, total) => void steps.push([done, total]) });
    } finally {
      now.mockRestore();
    }
    const read = await readScan(written.value);
    if (!read.ok) throw new Error(read.reason);
    expect(JSON.stringify(hydrated.data.graph)).toBe(JSON.stringify(graphOf(read.value)));
    expect(hydrated.data.graph.files[name(1)].inbound).toEqual([name(0)]);

    // A turn after each of the three sections, said as the files they can hold; then every file, and the projection's
    // steps; the work done never going back, and the share of the whole never going back either (it fell from the whole
    // to nothing when the reading ended, until a review found it, 2026-12-04).
    const read3 = 3 * CHUNK;
    const whole = read3 + count + STEPS_A_FILE * count;
    expect(steps[0][0]).toBe(0);
    expect(steps.slice(1, 4)).toEqual([[CHUNK, read3 + read3 + STEPS_A_FILE * read3], [2 * CHUNK, read3 + read3 + STEPS_A_FILE * read3], [read3, read3 + read3 + STEPS_A_FILE * read3]]);
    for (let i = 1; i < steps.length; i += 1) {
      expect(steps[i][0]).toBeGreaterThanOrEqual(steps[i - 1][0]);
      expect(steps[i][0] / steps[i][1]).toBeGreaterThanOrEqual(steps[i - 1][0] / steps[i - 1][1]);
    }
    expect(steps.length).toBeGreaterThan(count);
    expect(steps[steps.length - 1]).toEqual([whole, whole]);

    // The Explorer's projection, made in the same turns, is the one it makes itself, and is taken once: a second asking
    // makes its own, since a view may write into what it is handed. A file added to the graph after the opening shows
    // which: the projection made in the turns does not hold it, and one made afresh does.
    const fresh = explorerGraphOf(graphOf(read.value) as unknown as LiveDocGraph);
    const added = { ...hydrated.data.graph.files[name(0)], codePath: "src/added.ts", inbound: [], outbound: [], edges: [] };
    hydrated.data.graph.files["src/added.ts"] = added;
    const taken = explorerGraphOf(hydrated.data.graph);
    expect(taken.nodes.length).toBe(count);
    expect(JSON.stringify(taken)).toBe(JSON.stringify(fresh));
    const again = explorerGraphOf(hydrated.data.graph);
    expect(again.nodes.length).toBe(count + 1);
  });

  it("throws ExplorerRefusal when the stored-form bytes are tampered or truncated", async () => {
    const written = await writeScan(makeSampleScan());
    expect(written.ok).toBe(true);
    if (!written.ok) return;

    const tampered = new Uint8Array(written.value);
    tampered[tampered.length - 12] ^= 0xff;
    await expect(hydrateStoredScan(tampered)).rejects.toThrow(ExplorerRefusal);
    await expect(hydrateStoredScan(tampered)).rejects.toThrow(/The saved scan could not be opened:/);

    const truncated = written.value.subarray(0, 16);
    await expect(hydrateStoredScan(truncated)).rejects.toThrow(ExplorerRefusal);
  });

  it("preserves symbol kind, openings, and contracts through writeScan -> hydrateStoredScan -> explorerGraphOf", async () => {
    const scan: Scan = {
      head: {
        root: ".live-documentation",
        scanner: "live-documentation 0.0.0",
        leftOut: []
      },
      files: [
        {
          codePath: "Contracts/IPaymentHub.cs",
          archetype: "implementation",
          entries: [],
          authored: "### Purpose\nShared contract.\n",
          symbols: [
            {
              name: "IPaymentHub",
              slug: "symbol-ipaymenthub",
              kind: "interface",
              flags: [],
              contracts: [{ name: "{http://estate.example/payments/hub}IPaymentHub", kind: "service-contract" }],
              references: [],
              sections: [],
              documentation: []
            }
          ],
          dependencies: []
        },
        {
          codePath: "Gateway/Controllers/PaymentsController.cs",
          archetype: "implementation",
          entries: [],
          authored: "### Purpose\nPayments API.\n",
          symbols: [
            {
              name: "Post",
              slug: "symbol-post",
              kind: "method",
              flags: [],
              openings: [{ name: "POST api/payments", kind: "route" }],
              references: [],
              sections: [],
              documentation: []
            }
          ],
          dependencies: []
        }
      ]
    };
    const written = await writeScan(scan);
    if (!written.ok) throw new Error(written.reason);

    const hydrated = await hydrateStoredScan(written.value);
    const projected = explorerGraphOf(hydrated.data.graph);
    expect(projected.nodes.find(n => n.id === "Gateway/Controllers/PaymentsController.cs")?.publicSymbolsExtended).toEqual([
      {
        name: "Post",
        anchor: "symbol-post",
        kind: "method",
        openings: [{ name: "POST api/payments", kind: "route" }]
      }
    ]);
    expect(projected.nodes.find(n => n.id === "Contracts/IPaymentHub.cs")?.publicSymbolsExtended).toEqual([
      {
        name: "IPaymentHub",
        anchor: "symbol-ipaymenthub",
        kind: "interface",
        contracts: [{ name: "{http://estate.example/payments/hub}IPaymentHub", kind: "service-contract" }]
      }
    ]);
  });
});

describe("readEmbeddedScan and serializeSelfContainedHtml", () => {
  it("keeps the board and history only on copies of the opening scan, even when the file is chosen again", async () => {
    const first = await writeScan(makeSampleScan());
    const next = await writeScan({ ...makeSampleScan(), files: [] });
    if (!first.ok || !next.ok) throw new Error("Could not make two scans");
    const meta = {
      folderName: "app", source: "saved" as const,
      board: { path: "maps/board.md", text: "Original <!-- </script> -->" },
      sampleRoots: ["src"]
    };
    const doc = createMiniDocument("run()", bytesToBase64(first.value), JSON.stringify(meta));
    for (const id of [HISTORY_ELEMENT_ID, HISTORY_HEAD_ELEMENT_ID]) {
      const block = doc.createElement("script");
      block.id = id;
      block.textContent = "original history";
      doc.documentElement.querySelector("body")!.append(block);
    }
    const pristine = doc.documentElement as unknown as HTMLElement;
    for (const save of [serializeSelfContainedHtml, serializeReadOnlyShareHtml]) {
      const original: ScanForCopy = { bytes: first.value, meta, fromPage: true };
      const copy = save(pristine, original);
      expect(copy).toContain(`id="${HISTORY_ELEMENT_ID}"`);
      expect(copy).toContain(`id="${HISTORY_HEAD_ELEMENT_ID}"`);
      const json = /id="live-docs-scan-meta"[^>]*>([^<]*)</u.exec(copy)?.[1];
      expect(JSON.parse(json!)).toMatchObject(meta);
      for (const bytes of [next.value, first.value.slice()]) {
        const replacement = save(pristine, { bytes, meta });
        expect(replacement).not.toContain("original history");
        expect(replacement).not.toContain("maps/board.md");
        expect(replacement).not.toContain("sampleRoots");
        expect(replacement).toContain(bytesToBase64(bytes));
      }
    }
    const blank = serializeSelfContainedHtml(pristine, null);
    expect(blank).not.toContain("original history");
    expect(blank).not.toContain("maps/board.md");
    expect(blank).not.toContain("sampleRoots");
  });

  it("returns null when #live-docs-stored-scan is empty and parses bytes + metadata when populated", () => {
    const emptyDoc = createMiniDocument("console.log('ok');");
    expect(readEmbeddedScan(emptyDoc as unknown as Document)).toBeNull();

    const payload = new Uint8Array([0x89, 0x46, 0x50, 0x4b, 1, 2, 3, 4]);
    const meta: EmbeddedScanMeta = {
      folderName: "demo-repo",
      board: { path: "maps/board.md", text: "# Delivery" },
      sampleRoots: ["examples"],
      scannedAt: "2026-11-25T06:00:00.000Z",
      ignoreCase: true,
      scanner: "live-documentation 0.0.0",
      source: "saved"
    };
    // A copy saved before 2026-12-03 also carries the leave-out list's text, which names what was left out: it is
    // opened as before, and the list is ignored.
    const filledDoc = createMiniDocument(
      "console.log('ok');",
      bytesToBase64(payload),
      JSON.stringify({ ...meta, sampleRoots: ["examples", "/host/private", "../secret", "C:/private"], leaveOutList: "clients/Acme/\n" })
    );
    const read = readEmbeddedScan(filledDoc as unknown as Document);
    expect(read).not.toBeNull();
    expect(read?.bytes).toEqual(payload);
    expect(read?.meta).toEqual(meta);
  });

  it("produces Filled and Blank HTML whose executable <script> SHA-256 hash is byte-for-byte identical", async () => {
    const executableScript = `(()=>{const msg="hello & <world>";window.__boot=msg;})();`;
    const originalHash = createHash("sha256").update(executableScript, "utf8").digest("base64");
    const doc = createMiniDocument(executableScript);
    const pristineRoot = doc.documentElement.cloneNode(true) as unknown as HTMLElement;

    const written = await writeScan(makeSampleScan());
    expect(written.ok).toBe(true);
    if (!written.ok) return;

    const trickyMeta: EmbeddedScanMeta = {
      folderName: "repo<!--comment</script><script>alert(1)</script>",
      scannedAt: "2026-11-25T06:15:00.000Z",
      ignoreCase: true,
      source: "saved"
    };

    const filledHtml = serializeSelfContainedHtml(pristineRoot, {
      bytes: written.value,
      meta: trickyMeta
    });
    const blankHtml = serializeSelfContainedHtml(pristineRoot, null);

    expect(filledHtml.startsWith("<!DOCTYPE html>\n")).toBe(true);
    expect(blankHtml.startsWith("<!DOCTYPE html>\n")).toBe(true);

    // Metadata script tag escaping prevents premature </script> closure AND keeps valid RFC 8259 JSON for `<!--`
    const metaTagMatch = /<script id="live-docs-scan-meta" type="application\/json">([\s\S]*?)<\/script>/u.exec(filledHtml);
    expect(metaTagMatch).not.toBeNull();
    expect(metaTagMatch![1]).not.toContain("<");
    expect(JSON.parse(metaTagMatch![1])).toEqual(trickyMeta);

    // Extract the lone executable <script> (appearing after the non-executable #live-docs-scan-meta block)
    const extractExecutable = (html: string): string => {
      const metaTagEnd = html.indexOf(`id="${SCAN_META_ELEMENT_ID}"`);
      expect(metaTagEnd).toBeGreaterThan(-1);
      const afterMeta = html.slice(html.indexOf("</script>", metaTagEnd) + "</script>".length);
      const matches = [...afterMeta.matchAll(/<script>([\s\S]*?)<\/script>/gu)];
      expect(matches).toHaveLength(1);
      return matches[0][1];
    };

    const filledScript = extractExecutable(filledHtml);
    const blankScript = extractExecutable(blankHtml);
    expect(filledScript).toBe(executableScript);
    expect(blankScript).toBe(executableScript);

    const filledHash = createHash("sha256").update(filledScript, "utf8").digest("base64");
    const blankHash = createHash("sha256").update(blankScript, "utf8").digest("base64");
    expect(filledHash).toBe(originalHash);
    expect(blankHash).toBe(originalHash);

    // Embedded base64 payload present in filled HTML and cleared in blank HTML
    const filledDataMatch = /<script id="live-docs-stored-scan" type="application\/octet-stream">([\s\S]*?)<\/script>/u.exec(filledHtml);
    expect(filledDataMatch?.[1]).toBe(bytesToBase64(written.value));
    const blankDataMatch = /<script id="live-docs-stored-scan" type="application\/octet-stream">([\s\S]*?)<\/script>/u.exec(blankHtml);
    expect(blankDataMatch?.[1]).toBe("");
  });

  it("serializeReadOnlyShareHtml strips worker and grammar blocks, sets data-read-only-share, and preserves exact script SHA-256 hash", async () => {
    const executableScript = `(()=>{window.__shareBoot="ready";})();`;
    const originalHash = createHash("sha256").update(executableScript, "utf8").digest("base64");
    const doc = createMiniDocument(executableScript, "", "", { withScannerBlocks: true });
    const pristineRoot = doc.documentElement.cloneNode(true) as unknown as HTMLElement;

    const written = await writeScan(makeSampleScan());
    expect(written.ok).toBe(true);
    if (!written.ok) return;

    const meta: EmbeddedScanMeta = {
      folderName: "Portal + PaymentService",
      folders: ["Portal", "PaymentService"],
      scannedAt: "2026-12-10T15:00:00.000Z",
      scanner: "live-documentation 0.0.0",
      source: "scanned"
    };

    const workbenchHtml = serializeSelfContainedHtml(pristineRoot, { bytes: written.value, meta: { ...meta, source: "saved" } });
    const shareHtml = serializeReadOnlyShareHtml(pristineRoot, { bytes: written.value, meta });

    // Workbench retains worker + grammar blocks; Read-Only Share removes them all.
    expect(workbenchHtml).toContain(`id="${SCAN_WORKER_ELEMENT_ID}"`);
    expect(workbenchHtml).toContain('data-grammar="runtime"');
    expect(workbenchHtml).not.toContain(`${READ_ONLY_SHARE_ATTR}="true"`);

    expect(shareHtml).not.toContain(`id="${SCAN_WORKER_ELEMENT_ID}"`);
    expect(shareHtml).not.toContain("data-grammar=");
    expect(shareHtml).toContain(`${READ_ONLY_SHARE_ATTR}="true"`);
    expect(shareHtml.length).toBeLessThan(workbenchHtml.length);

    // Metadata preserves folders and forces readOnly: true + source: "saved".
    const metaTagMatch = /<script id="live-docs-scan-meta" type="application\/json">([\s\S]*?)<\/script>/u.exec(shareHtml);
    expect(metaTagMatch).not.toBeNull();
    expect(JSON.parse(metaTagMatch![1])).toEqual({
      ...meta,
      source: "saved",
      readOnly: true
    });

    // Exact same executable script and SHA-256 CSP hash as the pristine copy.
    const scriptMatches = [...shareHtml.matchAll(/<script>([\s\S]*?)<\/script>/gu)];
    expect(scriptMatches).toHaveLength(1);
    expect(scriptMatches[0][1]).toBe(executableScript);
    expect(createHash("sha256").update(scriptMatches[0][1], "utf8").digest("base64")).toBe(originalHash);

    // readEmbeddedScan round-trips folders and readOnly cleanly.
    const readDoc = createMiniDocument(executableScript, bytesToBase64(written.value), metaTagMatch![1]);
    const parsed = readEmbeddedScan(readDoc as unknown as Document);
    expect(parsed?.meta.folders).toEqual(["Portal", "PaymentService"]);
    expect(parsed?.meta.readOnly).toBe(true);
  });
});

describe("mergeStoredScans and multi-folder World Map hydration", () => {
  async function encodeScan(scan: Scan): Promise<Uint8Array> {
    const written = await writeScan(scan);
    if (!written.ok) throw new Error(written.reason);
    return written.value;
  }

  describe("a withheld path beside a real reference named 'a file left out'", () => {
    const label = "a file left out";
    const head = { root: ".live-documentation", scanner: "test", leftOut: [] };
    const project = (name: string, dependencies: StoredFile["dependencies"]): StoredFile => ({
      codePath: `${name}.csproj`, authored: "", entries: [], dependencies,
      symbols: [{ name, kind: "library", flags: [], references: [], sections: [], documentation: [] }]
    });
    const marker = { label, qualifiers: ["left out"] };
    const app = project("App", [marker, { label, qualifiers: [] }]);
    const source = { head, files: [app] };
    const target = { head, files: [project(label, [])] };

    it("counts the omission separately on the board and in tests and samples", async () => {
      const files = [
        project("A", [marker]), app, project("Examples/A", [marker]),
        { ...project("Tests", [marker, { label: "System", qualifiers: [] }]), archetype: "test" }
      ];
      const { data } = await hydrateStoredScan(await encodeScan({ head, files }));
      const board = { title: "App", layer: 3, authored: "", layout: [], legend: [], connections: [],
        things: [{ name: "App", from: ".", holds: [], serves: [] }] };
      const [entry] = deriveBoardGraph(board, data.graph, "board.md", ["Examples"]).things;
      expect(connectionsToLeftOut(data.graph.files["App.csproj"].dependencies)).toBe(1);
      expect(entry.standsOn).toEqual([{ label, manifest: "App.csproj" }]);
      expect(entry.incidental?.standsOn).toEqual([{ label: "System", manifest: "Tests.csproj" }]);
    });

    it("links only the named assembly when joining graphs", () => {
      const graph = deriveEstateGraph([
        { folder: "A", graph: graphOf(source) }, { folder: "B", graph: graphOf(target) }
      ], head);
      expect(graph.files["A/App.csproj"].edges.map(edge => edge.to)).toEqual([undefined, `B/${label}.csproj`]);
    });

    it("respects stored targets even with the same qualifier", async () => {
      const caller = project("Caller", [{ ...marker, to: "App.csproj" }, { ...marker, to: "Missing.csproj" }]);
      const { data } = await hydrateStoredScan(await encodeScan({ head, files: [app, caller] }));
      const file = data.graph.files["Caller.csproj"];
      expect(connectionsToLeftOut(file.dependencies)).toBe(0);
      expect(file.edges).toEqual([
        { kind: "import", label, to: "App.csproj" },
        { kind: "import", label, unresolved: true }
      ]);
    });

    it("links only the named assembly when combining saved scans", async () => {
      const merged = await mergeStoredScans([
        { folderName: "A", bytes: await encodeScan(source) }, { folderName: "B", bytes: await encodeScan(target) }
      ]);
      const { data } = await hydrateStoredScan(merged.bytes);
      const rows = data.graph.files["A/App.csproj"].dependencies;
      expect(rows).toEqual([marker, { label, qualifiers: [], to: `B/${label}.csproj` }]);
      expect(connectionsToLeftOut(rows)).toBe(1);
    });
  });

  function makePortalScan(): Scan {
    return {
      head: {
        root: ".live-documentation",
        scanner: "live-documentation 0.0.0",
        leftOut: [{ reason: "version control", count: 1, detail: "1 folder" }]
      },
      files: [
        {
          codePath: "Models/PaymentModel.cs",
          archetype: "implementation",
          entries: [],
          authored: "### Purpose\nRequest model.\n",
          symbols: [
            {
              name: "PaymentModel",
              slug: "symbol-paymentmodel",
              kind: "class",
              flags: [],
              references: [],
              sections: [],
              documentation: []
            }
          ],
          dependencies: []
        },
        {
          codePath: "Services/GatewayClient.cs",
          archetype: "implementation",
          entries: [],
          authored: "### Purpose\nCalls gateway payment endpoint.\n",
          symbols: [
            {
              name: "PostPaymentAsync",
              slug: "symbol-postpaymentasync",
              kind: "method",
              flags: [],
              sourceLine: 12,
              references: [{ role: "Returns", types: [{ name: "PaymentModel", to: "Models/PaymentModel.cs", toSymbol: "symbol-paymentmodel" }] }],
              sections: [],
              documentation: [{ name: "PaymentModel", to: "Models/PaymentModel.cs", toSymbol: "symbol-paymentmodel" }]
            }
          ],
          dependencies: [
            { label: "Models/PaymentModel.cs", to: "Models/PaymentModel.cs", qualifiers: [] },
            { label: "POST api/payments", qualifiers: ["contract", "route"] }
          ]
        }
      ]
    };
  }

  function makePaymentServiceScan(): Scan {
    return {
      head: {
        root: ".live-documentation",
        scanner: "live-documentation 0.0.0",
        leftOut: [{ reason: "version control", count: 1, detail: "1 folder" }]
      },
      files: [
        {
          codePath: "Controllers/PaymentsController.cs",
          archetype: "implementation",
          entries: [{ reason: "opening" }],
          authored: "### Purpose\nServes payment route and invokes stored procedure.\n",
          symbols: [
            {
              name: "Post",
              slug: "symbol-post",
              kind: "method",
              flags: [],
              openings: [{ name: "POST api/payments", kind: "route" }],
              references: [],
              sections: [],
              documentation: []
            }
          ],
          dependencies: [
            { label: "dbo.usp_PostPayment", qualifiers: ["contract", "procedure"] }
          ]
        }
      ]
    };
  }

  function makeDatabaseScan(): Scan {
    return {
      head: {
        root: ".live-documentation",
        scanner: "live-documentation 0.0.0",
        leftOut: []
      },
      files: [
        {
          codePath: "SqlServer/dbo.usp_PostPayment.sql",
          archetype: "implementation",
          entries: [{ reason: "opening" }],
          authored: "### Purpose\nPosts a payment row.\n",
          symbols: [
            {
              name: "dbo.usp_PostPayment",
              slug: "symbol-dbo-usp-postpayment",
              kind: "procedure",
              flags: [],
              references: [],
              sections: [],
              documentation: []
            }
          ],
          dependencies: []
        }
      ]
    };
  }

  it("merges independent scans into one canonical .fpk, links cross-folder openings, and synthesizes a connected World Map board", async () => {
    const portalBytes = await encodeScan(makePortalScan());
    const serviceBytes = await encodeScan(makePaymentServiceScan());

    const merged = await mergeStoredScans([
      { folderName: "Portal", bytes: portalBytes },
      { folderName: "PaymentService", bytes: serviceBytes }
    ]);
    expect(merged.folders).toEqual(["Portal", "PaymentService"]);

    // Deterministic bytes: merging the same inputs twice produces identical .fpk bytes.
    const mergedAgain = await mergeStoredScans([
      { folderName: "Portal", bytes: portalBytes },
      { folderName: "PaymentService", bytes: serviceBytes }
    ]);
    expect(Buffer.compare(merged.bytes, mergedAgain.bytes)).toBe(0);

    // One valid canonical .fpk containing prefixed paths, rewritten internal targets, merged leftOut, and cross-folder route wire.
    const read = await readScan(merged.bytes);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.value.files.map((f) => f.codePath)).toEqual([
      "PaymentService/Controllers/PaymentsController.cs",
      "Portal/Models/PaymentModel.cs",
      "Portal/Services/GatewayClient.cs"
    ]);
    expect(read.value.head.leftOut).toEqual([{ reason: "version control", count: 2, detail: "1 folder" }]);

    const clientFile = read.value.files.find((f) => f.codePath === "Portal/Services/GatewayClient.cs")!;
    expect(clientFile.dependencies).toContainEqual({
      label: "Models/PaymentModel.cs",
      to: "Portal/Models/PaymentModel.cs",
      qualifiers: []
    });
    expect(clientFile.dependencies).toContainEqual({
      label: "POST api/payments",
      to: "PaymentService/Controllers/PaymentsController.cs",
      toSymbol: "symbol-post",
      qualifiers: ["contract", "route"]
    });
    expect(clientFile.symbols[0].sourceLine).toBe(12);
    expect(clientFile.symbols[0].documentation[0].to).toBe("Portal/Models/PaymentModel.cs");

    // Hydrating with folders synthesizes a valid World Map board with live cross-folder wire via deriveBoardGraph.
    const hydrated = await hydrateStoredScan(merged.bytes, { folders: merged.folders });
    expect(hydrated.data.board).toBeDefined();
    const parsedBoard = parseBoard(hydrated.data.board!.text);
    expect(lintBoard(parsedBoard)).toEqual([]);
    expect(parsedBoard.things.map((t) => ({ name: t.name, from: t.from }))).toEqual([
      { name: "Portal", from: "Portal" },
      { name: "PaymentService", from: "PaymentService" }
    ]);
    expect(hydrated.boardGraph?.wires).toHaveLength(1);
    expect(hydrated.boardGraph?.wires[0]).toMatchObject({
      from: "Portal",
      to: "PaymentService",
      basis: "contract",
      door: { name: "POST api/payments", kind: "route" }
    });

    // Adding a 3rd folder onto the already-merged multi-folder scan preserves existing roots without double-prefixing.
    const dbBytes = await encodeScan(makeDatabaseScan());
    const mergedThree = await mergeStoredScans([
      { folderName: "Portal + PaymentService", bytes: merged.bytes, folders: merged.folders },
      { folderName: "Database", bytes: dbBytes }
    ]);
    expect(mergedThree.folders).toEqual(["Portal", "PaymentService", "Database"]);
    const hydratedThree = await hydrateStoredScan(mergedThree.bytes, { folders: mergedThree.folders });
    expect(hydratedThree.boardGraph?.wires).toHaveLength(2);
    expect(hydratedThree.boardGraph?.wires).toContainEqual(
      expect.objectContaining({
        from: "PaymentService",
        to: "Database",
        basis: "contract",
        door: { name: "dbo.usp_PostPayment", kind: "procedure" }
      })
    );
  });

  it("disambiguates colliding folder names case-insensitively and sanitizes special characters for Board grammar", async () => {
    const bytes = await encodeScan(makeSampleScan());
    const merged = await mergeStoredScans([
      { folderName: "App", bytes },
      { folderName: "app", bytes },
      { folderName: "My Service (v2)", bytes }
    ]);
    expect(merged.folders).toEqual(["App", "app-2", "My Service (v2)"]);

    const hydrated = await hydrateStoredScan(merged.bytes, { folders: merged.folders });
    expect(hydrated.data.board).toBeDefined();
    const parsedBoard = parseBoard(hydrated.data.board!.text);
    expect(lintBoard(parsedBoard)).toEqual([]);
    expect(parsedBoard.things.map((t) => ({ name: t.name, from: t.from }))).toEqual([
      { name: "App", from: "App" },
      { name: "app-2", from: "app-2" },
      { name: "My-Service-v2", from: "My Service (v2)" }
    ]);
    expect(hydrated.boardGraph?.things.every((entry) => entry.files.length === 2)).toBe(true);
  });

  it("does not leak toSymbol across multi-target route links when one target has a slug and another does not", async () => {
    const clientScan: Scan = {
      head: {
        root: ".live-documentation",
        scanner: "live-documentation 0.0.0",
        leftOut: []
      },
      files: [
        {
          codePath: "Client.cs",
          archetype: "implementation",
          entries: [],
          authored: "### Purpose\nCalls shared payment route.\n",
          symbols: [],
          dependencies: [
            { label: "POST api/payments", qualifiers: ["contract", "route"] },
            { label: "GET api/health", to: "LocalHealth.cs", toSymbol: "symbol-localhealth", qualifiers: ["contract", "route"] }
          ]
        },
        {
          codePath: "LocalHealth.cs",
          archetype: "implementation",
          entries: [],
          authored: "### Purpose\nLocal health endpoint.\n",
          symbols: [
            {
              name: "GetHealth",
              slug: "symbol-localhealth",
              kind: "method",
              flags: [],
              openings: [{ name: "GET api/health", kind: "route" }],
              references: [],
              sections: [],
              documentation: []
            }
          ],
          dependencies: []
        }
      ]
    };

    const serverWithSlug: Scan = {
      head: {
        root: ".live-documentation",
        scanner: "live-documentation 0.0.0",
        leftOut: []
      },
      files: [
        {
          codePath: "Controller.cs",
          archetype: "implementation",
          entries: [],
          authored: "### Purpose\nSlugged route handler.\n",
          symbols: [
            {
              name: "Post",
              slug: "symbol-post",
              kind: "method",
              flags: [],
              openings: [{ name: "POST api/payments", kind: "route" }],
              references: [],
              sections: [],
              documentation: []
            }
          ],
          dependencies: []
        }
      ]
    };

    const serverWithoutSlug: Scan = {
      head: {
        root: ".live-documentation",
        scanner: "live-documentation 0.0.0",
        leftOut: []
      },
      files: [
        {
          codePath: "Routes.cs",
          archetype: "implementation",
          entries: [],
          authored: "### Purpose\nUnslugged route declarations.\n",
          symbols: [
            {
              name: "POST api/payments",
              kind: "route",
              flags: [],
              references: [],
              sections: [],
              documentation: []
            },
            {
              name: "GET api/health",
              kind: "route",
              flags: [],
              references: [],
              sections: [],
              documentation: []
            }
          ],
          dependencies: []
        }
      ]
    };

    const merged = await mergeStoredScans([
      { folderName: "Portal", bytes: await encodeScan(clientScan) },
      { folderName: "GatewayA", bytes: await encodeScan(serverWithSlug) },
      { folderName: "GatewayB", bytes: await encodeScan(serverWithoutSlug) }
    ]);

    const read = await readScan(merged.bytes);
    expect(read.ok).toBe(true);
    if (!read.ok) return;

    const client = read.value.files.find((f) => f.codePath === "Portal/Client.cs")!;
    const paymentDeps = client.dependencies.filter((d) => d.label === "POST api/payments");
    expect(paymentDeps).toHaveLength(2);
    expect(paymentDeps).toContainEqual({
      label: "POST api/payments",
      to: "GatewayA/Controller.cs",
      toSymbol: "symbol-post",
      qualifiers: ["contract", "route"]
    });
    const toGatewayB = paymentDeps.find((d) => d.to === "GatewayB/Routes.cs");
    expect(toGatewayB).toEqual({
      label: "POST api/payments",
      to: "GatewayB/Routes.cs",
      qualifiers: ["contract", "route"]
    });
    expect(toGatewayB?.toSymbol).toBeUndefined();

    // Already home-linked route call (with toSymbol) adding a cross-folder target without a slug also does not leak toSymbol.
    const healthToB = client.dependencies.find((d) => d.label === "GET api/health" && d.to === "GatewayB/Routes.cs");
    expect(healthToB).toEqual({
      label: "GET api/health",
      to: "GatewayB/Routes.cs",
      qualifiers: ["contract", "route"]
    });
    expect(healthToB?.toSymbol).toBeUndefined();
  });

  it("does not synthesize a World Map board for single-folder hydration", async () => {
    const bytes = await encodeScan(makeSampleScan());
    const single = await hydrateStoredScan(bytes, { folders: ["solo"] });
    expect(single.data.board).toBeUndefined();
    expect(single.boardGraph).toBeUndefined();
  });
});
