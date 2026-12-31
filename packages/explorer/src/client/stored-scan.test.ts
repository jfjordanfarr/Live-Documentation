import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

import { lintBoard, parseBoard } from "@live-documentation/engine/live-docs/board";
import { deriveBoardGraph } from "@live-documentation/engine/live-docs/boardGraph";
import { deriveEstateGraph, scanTagOf } from "@live-documentation/engine/live-docs/estateGraph";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { connectionsToLeftOut } from "@live-documentation/engine/live-docs/leftOutPaths";
import { graphOf, readScan, writeScan, type Scan, type StoredFile } from "@live-documentation/stored-form";

import { explorerGraphOf } from "../shared/graph";
import type { StaticExplorerData } from "../shared/staticExplorerData";
import { ExplorerRefusal } from "./errors";
import {
  base64ToBytes,
  BUNDLED_DOCS_ELEMENT_ID,
  bytesToBase64,
  DuplicateFolderScanError,
  fillCopyScans,
  HISTORY_ELEMENT_ID,
  HISTORY_HEAD_ELEMENT_ID,
  hydrateEstate,
  READ_ONLY_SHARE_ATTR,
  readEmbeddedBundledDocs,
  readEmbeddedScans,
  SCAN_META_ELEMENT_ID,
  serializeReadOnlyShareHtml,
  serializeSelfContainedHtml,
  STORED_SCAN_ELEMENT_ID,
  storedScanBlockId,
  synthesizeBoard,
  usesPageAttachments,
  type EmbeddedScanMeta,
  type NamedStoredScan,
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

/** A copy of one scan, as the page holds it for saving. */
function copyOf(bytes: Uint8Array, meta: EmbeddedScanMeta, fromPage = false): ScanForCopy {
  return { scans: [{ folderName: meta.folderName ?? "", bytes }], meta, ...(fromPage ? { fromPage } : {}) };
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

describe("hydrateEstate (single scan)", () => {
  it("verifies a valid .fpk payload and derives StaticExplorerData matching graphOf", async () => {
    const scan = makeSampleScan();
    const written = await writeScan(scan);
    expect(written.ok).toBe(true);
    if (!written.ok) return;

    const hydrated = await hydrateEstate([{ folderName: "", bytes: written.value }]);
    const expectedGraph = graphOf(scan);
    expect(hydrated.bundle.graph.root).toBe(expectedGraph.root);
    expect(Object.keys(hydrated.bundle.graph.files).sort()).toEqual(["src/app.ts", "src/config.ts"]);
    expect(hydrated.bundle.graph.files["src/app.ts"].outbound).toEqual(["src/config.ts"]);
    expect(hydrated.bundle.graph.files["src/config.ts"].inbound).toEqual(["src/app.ts"]);
    expect(hydrated.bundle.scans?.[0]?.scanner).toBe("live-documentation 0.0.0");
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
      hydrated = await hydrateEstate([{ folderName: "", bytes: written.value }], { step: (done, total) => void steps.push([done, total]) });
    } finally {
      now.mockRestore();
    }
    const read = await readScan(written.value);
    if (!read.ok) throw new Error(read.reason);
    expect(JSON.stringify(hydrated.bundle.graph)).toBe(JSON.stringify(graphOf(read.value)));
    expect(hydrated.bundle.graph.files[name(1)].inbound).toEqual([name(0)]);

    // A turn after each of the three sections, then every file, and the projection's steps; the work done never going
    // back, and the share of the whole never going back either.
    expect(steps[0][0]).toBe(0);
    expect(new Set(steps.map(([, total]) => total)).size).toBe(1);
    for (let i = 1; i < steps.length; i += 1) {
      expect(steps[i][0]).toBeGreaterThanOrEqual(steps[i - 1][0]);
      expect(steps[i][0] / steps[i][1]).toBeGreaterThanOrEqual(steps[i - 1][0] / steps[i - 1][1]);
    }
    expect(steps.length).toBeGreaterThan(count);
    expect(steps[steps.length - 1][0]).toBe(steps[steps.length - 1][1]);

    // The Explorer's projection, made in the same turns, is the one it makes itself, and is taken once: a second asking
    // makes its own, since a view may write into what it is handed. A file added to the graph after the opening shows
    // which: the projection made in the turns does not hold it, and one made afresh does.
    const fresh = explorerGraphOf(graphOf(read.value) as unknown as LiveDocGraph);
    const added = { ...hydrated.bundle.graph.files[name(0)], codePath: "src/added.ts", inbound: [], outbound: [], edges: [] };
    hydrated.bundle.graph.files["src/added.ts"] = added;
    const taken = explorerGraphOf(hydrated.bundle.graph);
    expect(taken.nodes.length).toBe(count);
    expect(JSON.stringify(taken)).toBe(JSON.stringify(fresh));
    const again = explorerGraphOf(hydrated.bundle.graph);
    expect(again.nodes.length).toBe(count + 1);
  });

  it("throws ExplorerRefusal when the stored-form bytes are tampered or truncated", async () => {
    const written = await writeScan(makeSampleScan());
    expect(written.ok).toBe(true);
    if (!written.ok) return;

    const tampered = new Uint8Array(written.value);
    tampered[tampered.length - 12] ^= 0xff;
    await expect(hydrateEstate([{ folderName: "", bytes: tampered }])).rejects.toThrow(ExplorerRefusal);
    await expect(hydrateEstate([{ folderName: "", bytes: tampered }])).rejects.toThrow(/The saved scan could not be opened:/);

    const truncated = written.value.subarray(0, 16);
    await expect(hydrateEstate([{ folderName: "", bytes: truncated }])).rejects.toThrow(ExplorerRefusal);
  });

  it("preserves symbol kind, openings, and contracts through writeScan -> hydrateEstate -> explorerGraphOf", async () => {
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

    const hydrated = await hydrateEstate([{ folderName: "", bytes: written.value }]);
    const projected = explorerGraphOf(hydrated.bundle.graph);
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

describe("readEmbeddedScans and serializeSelfContainedHtml", () => {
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
      const original: ScanForCopy = copyOf(first.value, meta, true);
      const copy = save(pristine, original);
      expect(copy).toContain(`id="${HISTORY_ELEMENT_ID}"`);
      expect(copy).toContain(`id="${HISTORY_HEAD_ELEMENT_ID}"`);
      const json = /id="live-docs-scan-meta"[^>]*>([^<]*)</u.exec(copy)?.[1];
      expect(JSON.parse(json!)).toMatchObject(meta);
      for (const bytes of [next.value, first.value.slice()]) {
        const replacement = save(pristine, copyOf(bytes, meta));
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
    expect(readEmbeddedScans(emptyDoc as unknown as Document)).toBeNull();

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
    const read = readEmbeddedScans(filledDoc as unknown as Document);
    expect(read).not.toBeNull();
    expect(read?.scans).toEqual([{ folderName: "demo-repo", bytes: payload }]);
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

    const filledHtml = serializeSelfContainedHtml(pristineRoot, copyOf(written.value, trickyMeta));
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

    // Two folders, each its own scan: the second an empty one, so that the two blocks differ.
    const other = await writeScan({ ...makeSampleScan(), files: [] });
    if (!other.ok) throw new Error(other.reason);
    const scans: NamedStoredScan[] = [{ folderName: "Portal", bytes: written.value }, { folderName: "PaymentService", bytes: other.value }];
    const workbenchHtml = serializeSelfContainedHtml(pristineRoot, { scans, meta: { ...meta, source: "saved" } });
    const shareHtml = serializeReadOnlyShareHtml(pristineRoot, { scans, meta });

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

    // Each folder's scan stands in a block of its own, the first under the id a page of one scan has, unchanged by a byte.
    const blockOf = (html: string, id: string): string | undefined => new RegExp(`<script id="${id}" type="application/octet-stream">([^<]*)</script>`, "u").exec(html)?.[1];
    expect(blockOf(shareHtml, STORED_SCAN_ELEMENT_ID)).toBe(bytesToBase64(written.value));
    expect(blockOf(shareHtml, storedScanBlockId(1))).toBe(bytesToBase64(other.value));
    expect(blockOf(shareHtml, storedScanBlockId(2))).toBeUndefined();

    // readEmbeddedScans gives both back under their folders' names, with folders and readOnly.
    const readDoc = createMiniDocument(executableScript, bytesToBase64(written.value), metaTagMatch![1]);
    const second = readDoc.createElement("script");
    second.id = storedScanBlockId(1);
    second.textContent = blockOf(shareHtml, storedScanBlockId(1))!;
    readDoc.documentElement.querySelector("body")!.append(second);
    const parsed = readEmbeddedScans(readDoc as unknown as Document);
    expect(parsed?.meta.folders).toEqual(["Portal", "PaymentService"]);
    expect(parsed?.meta.readOnly).toBe(true);
    expect(parsed?.scans.map((scan) => [scan.folderName, Buffer.compare(scan.bytes, scan.folderName === "Portal" ? written.value : other.value)])).toEqual([["Portal", 0], ["PaymentService", 0]]);

    // A copy made from that page, of one folder now, leaves no block of the other behind.
    const single = serializeSelfContainedHtml(readDoc.documentElement as unknown as HTMLElement, copyOf(other.value, { folderName: "PaymentService" }));
    expect(blockOf(single, STORED_SCAN_ELEMENT_ID)).toBe(bytesToBase64(other.value));
    expect(single).not.toContain(storedScanBlockId(1));
    expect(single).not.toContain(bytesToBase64(written.value));
  });

  it("refuses a page that names more folders than it holds scans, or holds more scans than it names", () => {
    const bytes = bytesToBase64(new Uint8Array([1, 2, 3]));
    const short = createMiniDocument("run()", bytes, JSON.stringify({ folders: ["A", "B", "C"] }));
    const one = short.createElement("script");
    one.id = storedScanBlockId(1);
    one.textContent = bytes;
    short.documentElement.querySelector("body")!.append(one);
    expect(() => readEmbeddedScans(short as unknown as Document)).toThrow("names 3 folders and holds 2 scans");

    const long = createMiniDocument("run()", bytes, JSON.stringify({ folderName: "A" }));
    const extra = long.createElement("script");
    extra.id = storedScanBlockId(1);
    extra.textContent = bytes;
    long.documentElement.querySelector("body")!.append(extra);
    expect(() => readEmbeddedScans(long as unknown as Document)).toThrow("holds more scans than it names folders");
  });

  it("reads embedded bundled Markdown docs safely, strips non-portable paths, and drops #live-docs-bundled-docs on scan replacement", async () => {
    const first = await writeScan(makeSampleScan());
    const second = await writeScan({ ...makeSampleScan(), files: [] });
    if (!first.ok || !second.ok) throw new Error("Could not make scans");

    const doc = createMiniDocument("run()", bytesToBase64(first.value), JSON.stringify({ folderName: "App", source: "saved" }));
    expect(readEmbeddedBundledDocs(doc as unknown as Document)).toBeNull();

    const bundledEl = doc.createElement("script");
    bundledEl.id = BUNDLED_DOCS_ELEMENT_ID;
    bundledEl.setAttribute("type", "application/json");
    bundledEl.textContent = JSON.stringify({
      bundledMarkdown: {
        "docs/guide.md": "# Guide\n\nSafe text.",
        "../outside.md": "traversal must drop",
        "/abs/path.md": "absolute must drop",
        "C:/win/secret.md": "drive letter must drop"
      },
      bundledMarkdownTree: {
        name: "",
        path: "",
        type: "folder",
        children: [{ name: "guide.md", path: "docs/guide.md", type: "file" }]
      },
      relatedDocLinks: [
        { sourceId: "src/app.ts", targetPath: "docs/guide.md", direction: "cites" },
        { sourceId: "src/app.ts", targetPath: "../outside.md", direction: "cites" },
        { sourceId: "../escape.ts", targetPath: "docs/guide.md", direction: "cited-by" }
      ]
    });
    doc.documentElement.querySelector("body")!.append(bundledEl);

    const parsed = readEmbeddedBundledDocs(doc as unknown as Document);
    expect(parsed).toEqual({
      bundledMarkdown: { "docs/guide.md": "# Guide\n\nSafe text." },
      bundledMarkdownTree: {
        name: "",
        path: "",
        type: "folder",
        children: [{ name: "guide.md", path: "docs/guide.md", type: "file" }]
      },
      relatedDocLinks: [{ sourceId: "src/app.ts", targetPath: "docs/guide.md", direction: "cites" }]
    });

    const malformedDoc = createMiniDocument("run()");
    const badEl = malformedDoc.createElement("script");
    badEl.id = BUNDLED_DOCS_ELEMENT_ID;
    badEl.textContent = "{not-json";
    malformedDoc.documentElement.querySelector("body")!.append(badEl);
    expect(readEmbeddedBundledDocs(malformedDoc as unknown as Document)).toBeNull();

    const pristine = doc.documentElement as unknown as HTMLElement;
    const multiFromPage: ScanForCopy = {
      scans: [
        { folderName: "Portal", bytes: first.value },
        { folderName: "Gateway", bytes: second.value }
      ],
      meta: { folderName: "Portal + Gateway", folders: ["Portal", "Gateway"], board: { path: "board.md", text: "# Estate" } },
      fromPage: true
    };
    expect(usesPageAttachments(multiFromPage)).toBe(true);
    expect(usesPageAttachments({ ...multiFromPage, fromPage: false })).toBe(false);

    for (const save of [serializeSelfContainedHtml, serializeReadOnlyShareHtml]) {
      const keptSingle = save(pristine, copyOf(first.value, { folderName: "App" }, true));
      expect(keptSingle).toContain(`id="${BUNDLED_DOCS_ELEMENT_ID}"`);
      expect(keptSingle).toContain("docs/guide.md");

      const keptMulti = save(pristine, multiFromPage);
      expect(keptMulti).toContain(`id="${BUNDLED_DOCS_ELEMENT_ID}"`);
      expect(keptMulti).toContain("board.md");

      const replaced = save(pristine, copyOf(second.value, { folderName: "Other" }, false));
      expect(replaced).not.toContain(`id="${BUNDLED_DOCS_ELEMENT_ID}"`);
      expect(replaced).not.toContain("docs/guide.md");
    }

    const blank = serializeSelfContainedHtml(pristine, null);
    expect(blank).not.toContain(`id="${BUNDLED_DOCS_ELEMENT_ID}"`);
    expect(blank).not.toContain("docs/guide.md");
  });
});

describe("hydrateEstate: several folders, each scan kept whole", () => {
  async function encodeScan(scan: Scan): Promise<Uint8Array> {
    const written = await writeScan(scan);
    if (!written.ok) throw new Error(written.reason);
    return written.value;
  }

  const sha256 = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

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
      const { bundle: data } = await hydrateEstate([{ folderName: "", bytes: await encodeScan({ head, files }) }]);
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
      const { bundle: data } = await hydrateEstate([{ folderName: "", bytes: await encodeScan({ head, files: [app, caller] }) }]);
      const file = data.graph.files["Caller.csproj"];
      expect(connectionsToLeftOut(file.dependencies)).toBe(0);
      expect(file.edges).toEqual([
        { kind: "import", label, to: "App.csproj" },
        { kind: "import", label, unresolved: true }
      ]);
    });

    it("joins only the named assembly when the page opens the two scans, and never the withheld one", async () => {
      const estate = await hydrateEstate([
        { folderName: "A", bytes: await encodeScan(source) }, { folderName: "B", bytes: await encodeScan(target) }
      ]);
      const file = estate.bundle.graph.files["A/App.csproj"];
      // The scan's own lines stand as the scan wrote them: the join links its graph's edge, and writes into no scan.
      expect(file.dependencies).toEqual([marker, { label, qualifiers: [] }]);
      expect(connectionsToLeftOut(file.dependencies)).toBe(1);
      expect(file.edges).toEqual([
        { kind: "import", label, leftOut: true },
        { kind: "import", label, to: `B/${label}.csproj`, across: true }
      ]);
      expect(estate.joined).toEqual([{ from: "A/App.csproj", label, to: `B/${label}.csproj` }]);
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
        scanner: "another scanner 9.9.9",
        leftOut: [{ reason: "version control", count: 1, detail: "1 folder" }, { reason: "your list", count: 4, detail: "" }]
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

  it("joins independent scans with the engine's join, marks what it joined, keeps every scan's bytes and head, and makes a connected board", async () => {
    const portalBytes = await encodeScan(makePortalScan());
    const serviceBytes = await encodeScan(makePaymentServiceScan());
    const before = [sha256(portalBytes), sha256(serviceBytes)];

    const estate = await hydrateEstate([
      { folderName: "Portal", bytes: portalBytes },
      { folderName: "PaymentService", bytes: serviceBytes }
    ]);
    // The scans handed back are the scans handed in, the same bytes, under the names the graph's paths begin with.
    expect(estate.scans.map((scan) => scan.folderName)).toEqual(["Portal", "PaymentService"]);
    expect(estate.scans.map((scan) => sha256(scan.bytes))).toEqual(before);
    expect(estate.scans[0].bytes).toBe(portalBytes);

    const graph = estate.bundle.graph;
    expect(Object.keys(graph.files)).toEqual([
      "PaymentService/Controllers/PaymentsController.cs",
      "Portal/Models/PaymentModel.cs",
      "Portal/Services/GatewayClient.cs"
    ]);
    // It is the engine's join, to the letter: the page has none of its own.
    const engine = deriveEstateGraph([
      { folder: "Portal", graph: graphOf(makePortalScan()) },
      { folder: "PaymentService", graph: graphOf(makePaymentServiceScan()) }
    ], { root: ".live-documentation" });
    expect(JSON.stringify(graph.files)).toBe(JSON.stringify(engine.files));
    expect(estate.joined).toEqual(engine.joined);

    // What a folder's own scan found is as it was; what the join added is marked, and listed.
    const client = graph.files["Portal/Services/GatewayClient.cs"];
    expect(client.edges).toContainEqual({ kind: "import", label: "Models/PaymentModel.cs", to: "Portal/Models/PaymentModel.cs" });
    expect(client.edges).toContainEqual({ kind: "import", label: "POST api/payments", basis: "contract", opening: "route", to: "PaymentService/Controllers/PaymentsController.cs", toSymbol: "symbol-post", across: true });
    expect(client.dependencies).toContainEqual({ label: "POST api/payments", qualifiers: ["contract", "route"] });
    expect(client.symbols[0].sourceLine).toBe(12);
    expect(estate.joined).toEqual([{ from: "Portal/Services/GatewayClient.cs", label: "POST api/payments", basis: "contract", opening: "route", to: "PaymentService/Controllers/PaymentsController.cs", toSymbol: "symbol-post" }]);
    expect(estate.unjoined).toEqual([]);

    // Each scan's own head, as the join gives it and in the order of the folders' names: its scanner and what it left
    // out, apart from the other's.
    expect(estate.bundle.scans).toEqual([
      { folder: "PaymentService", files: 1, scanner: "another scanner 9.9.9", leftOut: [{ reason: "version control", count: 1, detail: "1 folder" }, { reason: "your list", count: 4, detail: "" }] },
      { folder: "Portal", files: 2, scanner: "live-documentation 0.0.0", leftOut: [{ reason: "version control", count: 1, detail: "1 folder" }] }
    ]);
    // Together, for the one line that says them all: counts only, summed where reason and detail are the same.
    expect(estate.bundle.leftOut).toEqual([{ reason: "version control", count: 2, detail: "1 folder" }, { reason: "your list", count: 4, detail: "" }]);
    expect(estate.bundle.folderName).toBeUndefined();

    const parsedBoard = parseBoard(estate.bundle.board!.text);
    expect(lintBoard(parsedBoard)).toEqual([]);
    expect(parsedBoard.things.map((t) => ({ name: t.name, from: t.from }))).toEqual([
      { name: "Portal", from: "Portal" },
      { name: "PaymentService", from: "PaymentService" }
    ]);
    const wires = deriveBoardGraph(parsedBoard, graph, estate.bundle.board!.path).wires;
    expect(wires).toHaveLength(1);
    expect(wires[0]).toMatchObject({ from: "Portal", to: "PaymentService", basis: "contract", door: { name: "POST api/payments", kind: "route" } });

    // A third folder is one more scan in the list: nothing already joined is joined again, and no name is prefixed twice.
    const three = await hydrateEstate([...estate.scans, { folderName: "Database", bytes: await encodeScan(makeDatabaseScan()) }]);
    expect(three.scans.map((scan) => scan.folderName)).toEqual(["Portal", "PaymentService", "Database"]);
    expect(three.scans.slice(0, 2).map((scan) => sha256(scan.bytes))).toEqual(before);
    expect(three.joined.map((each) => [each.from, each.to])).toEqual([
      ["PaymentService/Controllers/PaymentsController.cs", "Database/SqlServer/dbo.usp_PostPayment.sql"],
      ["Portal/Services/GatewayClient.cs", "PaymentService/Controllers/PaymentsController.cs"]
    ]);
    const threeBoard = parseBoard(three.bundle.board!.text);
    expect(deriveBoardGraph(threeBoard, three.bundle.graph, "board.md").wires).toContainEqual(
      expect.objectContaining({ from: "PaymentService", to: "Database", basis: "contract", door: { name: "dbo.usp_PostPayment", kind: "procedure" } })
    );
    // And the order the folders were added in changes nothing of the graph.
    const reversed = await hydrateEstate([...three.scans].reverse());
    expect(JSON.stringify(reversed.bundle.graph)).toBe(JSON.stringify(three.bundle.graph));
    expect(reversed.joined).toEqual(three.joined);
  });

  it("says the names several folders answer, as the command line's join does, where the old page dropped them", async () => {
    const contract = (name: string): Scan => ({
      head: { root: ".live-documentation", scanner: "test", leftOut: [] },
      files: [{ codePath: `${name}.cs`, authored: "", entries: [], dependencies: [], symbols: [{ name: "{urn:x}IShared", slug: "symbol-ishared", kind: "service-contract", flags: [], references: [], sections: [], documentation: [] }] }]
    });
    const client: Scan = {
      head: { root: ".live-documentation", scanner: "test", leftOut: [] },
      files: [{ codePath: "Client.cs", authored: "", entries: [], symbols: [], dependencies: [{ label: "{urn:x}IShared", qualifiers: ["contract", "service-contract"] }] }]
    };
    const estate = await hydrateEstate([
      { folderName: "Client", bytes: await encodeScan(client) },
      { folderName: "One", bytes: await encodeScan(contract("One")) },
      { folderName: "Two", bytes: await encodeScan(contract("Two")) }
    ]);
    expect(estate.unjoined).toEqual([{ file: "Client/Client.cs", label: "{urn:x}IShared", opening: "service-contract", candidates: ["One/One.cs", "Two/Two.cs"] }]);
    expect(estate.joined).toEqual([]);
    expect(estate.bundle.graph.files["Client/Client.cs"].edges).toEqual([{ kind: "import", label: "{urn:x}IShared", basis: "contract", opening: "service-contract" }]);
  });

  it("makes each folder's name one safe path segment, tells same names apart without regard to case, and names them the same way again", async () => {
    const distinct = async (text: string): Promise<Uint8Array> => encodeScan({ ...makeSampleScan(), head: { ...makeSampleScan().head, scanner: text } });
    const estate = await hydrateEstate([
      { folderName: "App", bytes: await distinct("one") },
      { folderName: "app", bytes: await distinct("two") },
      { folderName: "My Service (v2)", bytes: await distinct("three") },
      { folderName: "../../etc", bytes: await distinct("four") },
      { folderName: "a/b\\c", bytes: await distinct("five") },
      { folderName: "..", bytes: await distinct("six") },
      { folderName: "tick`‮override\u0007bell", bytes: await distinct("seven") },
      { folderName: "__proto__", bytes: await distinct("eight") },
      { folderName: "constructor", bytes: await distinct("nine") }
    ]);
    const names = estate.scans.map((scan) => scan.folderName);
    expect(names).toEqual(["App", "app-2", "My Service (v2)", "..-..-etc", "a-b-c", "folder", "tickoverridebell", "__proto__", "constructor"]);
    // No name climbs, holds a separator, or is anything but the first segment of its own files' paths.
    // A separator, a backtick, a control character, or one that turns the direction of the text around it.
    const unsafe = (name: string): boolean => [...name].some((char) => {
      const code = char.codePointAt(0)!;
      return "/\\`".includes(char) || code < 0x20 || code === 0x7f || (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069);
    });
    expect(unsafe("a/b")).toBe(true);
    expect(unsafe("tick\u202eoverride")).toBe(true);
    for (const name of names) {
      expect(unsafe(name), name).toBe(false);
      expect([".", ".."]).not.toContain(name);
    }
    const files = estate.bundle.graph.files;
    expect(Object.getPrototypeOf(files)).toBeNull();
    expect(Object.keys(files).every((file) => names.some((name) => file.startsWith(`${name}/`)))).toBe(true);
    expect(Object.keys(files).filter((file) => file.startsWith("__proto__/"))).toHaveLength(2);
    expect(({} as Record<string, unknown>)["src/app.ts"]).toBeUndefined();

    const parsedBoard = parseBoard(estate.bundle.board!.text);
    expect(lintBoard(parsedBoard)).toEqual([]);
    expect(parsedBoard.things.slice(0, 3).map((t) => ({ name: t.name, from: t.from }))).toEqual([
      { name: "App", from: "App" },
      { name: "app-2", from: "app-2" },
      { name: "My-Service-v2", from: "My Service (v2)" }
    ]);
    expect(deriveBoardGraph(parsedBoard, estate.bundle.graph, "board.md").things.every((entry) => entry.files.length === 2)).toBe(true);

    // The names it gave back, given again, are the names it gives: a saved copy opens as it was saved.
    const again = await hydrateEstate(estate.scans);
    expect(again.scans.map((scan) => scan.folderName)).toEqual(names);
    expect(JSON.stringify(again.bundle.graph)).toBe(JSON.stringify(estate.bundle.graph));
  });

  it("refuses the same scan twice, by the name a scan computes from its own contents, and says which it is the same as", async () => {
    const bytes = await encodeScan(makeSampleScan());
    const attempt = hydrateEstate([{ folderName: "First", bytes }, { folderName: "Other", bytes: await encodeScan(makeDatabaseScan()) }, { folderName: "Again", bytes: bytes.slice() }]);
    await expect(attempt).rejects.toBeInstanceOf(DuplicateFolderScanError);
    await expect(attempt).rejects.toBeInstanceOf(ExplorerRefusal);
    await expect(attempt).rejects.toMatchObject({ folderName: "Again", sameAs: "First", message: "Again is the same scan as First. It was not added." });
    // The same files scanned by another tool are another scan: its head says who made it.
    const other = await encodeScan({ ...makeSampleScan(), head: { ...makeSampleScan().head, scanner: "another scanner" } });
    await expect(hydrateEstate([{ folderName: "First", bytes }, { folderName: "Again", bytes: other }])).resolves.toBeDefined();
  });

  it("opens one folder with its own paths, its name, and a board of one piece that comes from the folder itself", async () => {
    const bytes = await encodeScan(makeSampleScan());
    const estate = await hydrateEstate([{ folderName: "pay/ments‮", bytes }]);
    expect(Object.keys(estate.bundle.graph.files).sort()).toEqual(["src/app.ts", "src/config.ts"]);
    expect(JSON.stringify(estate.bundle.graph)).toBe(JSON.stringify(graphOf(makeSampleScan())));
    expect(estate.scans).toEqual([{ folderName: "pay-ments", bytes }]);
    expect(estate.bundle.folderName).toBe("pay-ments");
    expect(estate.bundle.scans).toEqual([{ folder: "", files: 2, scanner: "live-documentation 0.0.0", leftOut: [{ reason: "version control", count: 1, detail: ".git/" }] }]);
    expect(estate.joined).toEqual([]);
    expect(estate.unjoined).toEqual([]);

    const board = parseBoard(estate.bundle.board!.text);
    expect(lintBoard(board)).toEqual([]);
    expect(board.things.map((thing) => ({ name: thing.name, from: thing.from }))).toEqual([{ name: "pay-ments", from: "." }]);
    const [piece] = deriveBoardGraph(board, estate.bundle.graph, estate.bundle.board!.path).things;
    expect(piece.files).toEqual(["src/app.ts", "src/config.ts"]);
    // The same board, asked for by itself; and a folder with no name known still has its piece.
    expect(synthesizeBoard(["pay-ments"], estate.bundle.graph)).toEqual(board);
    const nameless = await hydrateEstate([{ folderName: "", bytes }]);
    expect(nameless.bundle.folderName).toBeUndefined();
    expect(parseBoard(nameless.bundle.board!.text).things.map((thing) => thing.from)).toEqual(["."]);
  });

  it("says a scan that cannot be read by its folder's name, and says there is nothing to open when there is none", async () => {
    const good = await encodeScan(makeSampleScan());
    const bad = good.slice(0, good.byteLength - 7);
    await expect(hydrateEstate([{ folderName: "Good", bytes: good }, { folderName: "Broken", bytes: bad }])).rejects.toThrow(/^The scan for Broken could not be read: /u);
    await expect(hydrateEstate([{ folderName: "Broken", bytes: bad }])).rejects.toThrow(/^The saved scan could not be opened: /u);
    await expect(hydrateEstate([])).rejects.toThrow("There is no scan to open.");
  });

  it("says its work as it goes, the share done never falling back, over several scans", async () => {
    const steps: Array<[number, number]> = [];
    let clock = 0;
    const now = vi.spyOn(performance, "now").mockImplementation(() => (clock += 60));
    try {
      await hydrateEstate([
        { folderName: "Portal", bytes: await encodeScan(makePortalScan()) },
        { folderName: "PaymentService", bytes: await encodeScan(makePaymentServiceScan()) },
        { folderName: "Database", bytes: await encodeScan(makeDatabaseScan()) }
      ], { step: (done, total) => void steps.push([done, total]) });
    } finally {
      now.mockRestore();
    }
    expect(steps.length).toBeGreaterThan(4);
    expect(steps[0][0]).toBe(0);
    expect(steps[steps.length - 1][0]).toBe(steps[steps.length - 1][1]);
    expect(new Set(steps.map(([, total]) => total)).size).toBe(1);
    for (let index = 1; index < steps.length; index += 1) {
      expect(steps[index][0]).toBeGreaterThanOrEqual(steps[index - 1][0]);
    }
  });
});

describe("a saved copy of several folders", () => {
  const scanOf = async (scanner: string, files: StoredFile[]): Promise<Uint8Array> => {
    const written = await writeScan({ head: { root: ".live-documentation", scanner, leftOut: [] }, files });
    if (!written.ok) throw new Error(written.reason);
    return written.value;
  };
  const file = (codePath: string, dependencies: StoredFile["dependencies"] = [], symbols: StoredFile["symbols"] = []): StoredFile => ({ codePath, authored: "", entries: [], symbols, dependencies });
  const sha256 = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
  /** A page as text: the blocks a scanning page has, before its script, which holds a look-alike of a block in its own text. */
  const page = `<!DOCTYPE html>\n<html><head><title>Live Documentation</title></head><body><div id="scanner-shell"></div>`
    + `<script id="${STORED_SCAN_ELEMENT_ID}" type="application/octet-stream"></script><script id="${SCAN_META_ELEMENT_ID}" type="application/json"></script>`
    + `<script>const lookalike='<script id="${STORED_SCAN_ELEMENT_ID}" type="application/octet-stream">x<\\/script>';run("$&", "$1")</script></body></html>`;

  it("holds each folder's scan in a block of its own, bytes unchanged, none mixed into another, and opens as it was saved", async () => {
    const client = await scanOf("one", [file("Client.cs", [{ label: "POST api/pay", qualifiers: ["contract", "route"] }])]);
    const server = await scanOf("two", [file("Server.cs", [], [{ name: "POST api/pay", slug: "symbol-post", kind: "route", flags: [], references: [], sections: [], documentation: [] }])]);
    const estate = await hydrateEstate([{ folderName: "Client", bytes: client }, { folderName: "Server", bytes: server }]);
    expect(estate.joined).toHaveLength(1);

    const meta: EmbeddedScanMeta = { folderName: "Client + Server", folders: estate.scans.map((scan) => scan.folderName), source: "saved" };
    const html = fillCopyScans(page, estate.scans, meta);
    const blocks = [...html.matchAll(/<script id="(live-docs-stored-scan(?:-\d+)?)" type="application\/octet-stream">([^<]*)<\/script>/gu)].map((match) => [match[1], match[2]]);
    expect(blocks.map(([id]) => id)).toEqual([STORED_SCAN_ELEMENT_ID, storedScanBlockId(1)]);
    // Each block is its folder's scan, to the byte.
    expect(blocks.map(([, text]) => sha256(base64ToBytes(text)))).toEqual([sha256(client), sha256(server)]);
    // The page's script is untouched, look-alike and all, and nothing put in was read as a pattern.
    expect(html.slice(html.indexOf("<script>const lookalike"))).toBe(page.slice(page.indexOf("<script>const lookalike")));
    expect(JSON.parse(/<script id="live-docs-scan-meta" type="application\/json">([^<]*)<\/script>/u.exec(html)![1])).toEqual(meta);

    // No scan holds a path of another's, and none holds a link the join made: a match is never written into a scan.
    for (const [index, [, text]] of blocks.entries()) {
      const read = await readScan(base64ToBytes(text));
      if (!read.ok) throw new Error(read.reason);
      const other = meta.folders![1 - index];
      expect(read.value.files.every((each) => !each.codePath.startsWith(`${other}/`) && !each.codePath.startsWith(`${meta.folders![index]}/`))).toBe(true);
      for (const each of read.value.files) {
        expect(each.dependencies.every((dependency) => dependency.to === undefined || read.value.files.some((held) => held.codePath === dependency.to))).toBe(true);
      }
    }
    expect((await readScan(client)).ok && (await readScan(base64ToBytes(blocks[0][1]))).ok).toBe(true);
    const clientRead = await readScan(base64ToBytes(blocks[0][1]));
    if (!clientRead.ok) throw new Error(clientRead.reason);
    expect(clientRead.value.files[0].dependencies).toEqual([{ label: "POST api/pay", qualifiers: ["contract", "route"] }]);

    // Opened again from its blocks, it is the estate that was saved.
    const reopened = await hydrateEstate(blocks.map(([, text], index) => ({ folderName: meta.folders![index], bytes: base64ToBytes(text) })));
    expect(JSON.stringify(reopened.bundle.graph)).toBe(JSON.stringify(estate.bundle.graph));
    expect(reopened.joined).toEqual(estate.joined);
    expect(reopened.unjoined).toEqual(estate.unjoined);

    // Filled again with one scan, or with none, a page keeps no block of the scans it held.
    const one = fillCopyScans(html, [estate.scans[1]], { folderName: "Server" });
    expect(one).not.toContain(storedScanBlockId(1));
    expect(one).not.toContain(bytesToBase64(client));
    expect(one).toContain(`<script id="${STORED_SCAN_ELEMENT_ID}" type="application/octet-stream">${bytesToBase64(server)}</script>`);
    const blank = fillCopyScans(html, [], {});
    expect(blank).toBe(page);
    expect(() => fillCopyScans("<html><body></body></html>", estate.scans, meta)).toThrow("no place for a scan");
  });

  it("keeps the places somebody gave the folders on the board, and leaves the rest to find one", async () => {
    const bytes = [await scanOf("one", [file("a.ts")]), await scanOf("two", [file("b.ts")]), await scanOf("three", [file("c.ts")])], named = ["shop one", "till", "till"].map((folderName, i) => ({ folderName, bytes: bytes[i] }));
    const layoutOf = (estate: Awaited<ReturnType<typeof hydrateEstate>>): unknown => { const board = parseBoard(estate.bundle.board!.text); expect(lintBoard(board)).toEqual([]); return board.layout; };
    // The newest is known by its place before it has a name; a place for a building that is not there is passed over.
    const estate = await hydrateEstate(named, { stands: { layout: [{ name: "shop-one", x: 1, y: 2.5 }, { name: "gone", x: 9, y: 9 }], newest: { x: -3.25, y: 7 } } });
    expect(layoutOf(estate)).toEqual([{ name: "shop-one", x: 1, y: 2.5 }, { name: "till-2", x: -3.25, y: 7 }]);
    // A saved copy carries them, and only what is a place.
    const meta = { folders: ["shop one", "till", "till-2"], layout: [...layoutOf(estate) as object[], { name: "till", x: "1", y: 2 }, { x: 1, y: 2 }, null] }, doc = createMiniDocument("run()", bytesToBase64(bytes[0]), JSON.stringify(meta));
    for (const i of [1, 2]) { const block = doc.createElement("script"); block.id = storedScanBlockId(i); block.textContent = bytesToBase64(bytes[i]); doc.documentElement.querySelector("body")!.append(block); }
    const read = readEmbeddedScans(doc as unknown as Document)!; expect(read.meta.layout).toEqual(layoutOf(estate));
    expect(layoutOf(await hydrateEstate(named, { stands: { layout: read.meta.layout! } }))).toEqual(layoutOf(estate));
  });

  it("tags the bundle by the scans it read: one scan by its own name, several by their folders' names and their names", async () => {
    const one = await scanOf("one", [file("a.ts")]);
    const two = await scanOf("two", [file("b.ts")]);
    const nameOf = async (bytes: Uint8Array): Promise<string> => {
      const read = await readScan(bytes);
      if (!read.ok) throw new Error(read.reason);
      return read.value.name;
    };
    // A lone folder's paths start at its own root, so its tag is the first 8 characters of its scan's name, whatever the folder is called.
    expect((await hydrateEstate([{ folderName: "A", bytes: one }])).bundle.scanHash).toBe((await nameOf(one)).slice(0, 8));
    expect((await hydrateEstate([{ folderName: "Renamed", bytes: one }])).bundle.scanHash).toBe((await nameOf(one)).slice(0, 8));
    // Several: the engine's one rule over the names the graph's paths begin with, in any order of adding.
    const both = await hydrateEstate([{ folderName: "A", bytes: one }, { folderName: "B", bytes: two }]);
    expect(both.bundle.scanHash).toBe(scanTagOf([{ folder: "A", name: await nameOf(one) }, { folder: "B", name: await nameOf(two) }]));
    expect((await hydrateEstate([{ folderName: "B", bytes: two }, { folderName: "A", bytes: one }])).bundle.scanHash).toBe(both.bundle.scanHash);
    // Other names are other addresses, and so another tag; and none of these is the lone scan's.
    const renamed = await hydrateEstate([{ folderName: "A", bytes: one }, { folderName: "C", bytes: two }]);
    expect(new Set([both.bundle.scanHash, renamed.bundle.scanHash, (await nameOf(one)).slice(0, 8), (await nameOf(two)).slice(0, 8)]).size).toBe(4);
  });

  it("carries no fingerprint of anything: the keys a copy's metadata and a bundle's scans may hold are these and no others", async () => {
    const bytes = await scanOf("one", [file("a.ts")]);
    const estate = await hydrateEstate([{ folderName: "A", bytes }, { folderName: "B", bytes: await scanOf("two", [file("b.ts")]) }]);
    // What a bundle says of each scan: where it stands, how many files, who made it, counts of what it left out.
    for (const entry of estate.bundle.scans!) {
      expect(Object.keys(entry).sort()).toEqual(["files", "folder", "leftOut", "scanner"]);
    }
    const bundleKeys: Array<keyof StaticExplorerData> = ["board", "graph", "leftOut", "scanHash", "scans"];
    expect(Object.keys(estate.bundle).sort()).toEqual(bundleKeys);
    // The one thing that comes of a hash: the copy's tag, 8 characters and no more. Neither scan's own name is anywhere.
    expect(estate.bundle.scanHash).toMatch(/^[0-9a-f]{8}$/u);
    for (const scan of estate.scans) {
      const read = await readScan(scan.bytes);
      if (!read.ok) throw new Error(read.reason);
      expect(JSON.stringify(estate)).not.toContain(read.value.name);
      expect(JSON.stringify(estate)).not.toContain(read.value.name.slice(0, 16));
    }
    expect(Object.keys(estate).sort()).toEqual(["bundle", "joined", "scans", "unjoined"]);
    for (const scan of estate.scans) {
      expect(Object.keys(scan).sort()).toEqual(["bytes", "folderName"]);
    }
    // What a copy's metadata keeps when read back: every other key written into the block is dropped on reading.
    const meta = { folderName: "A + B", folders: ["A", "B"], scannedAt: "2026-12-16T00:00:00.000Z", ignoreCase: false, scanner: "s", source: "saved", readOnly: true, sha256: "0".repeat(64), contentHash: "x", fingerprint: "y", scanHash: "deadbeef" };
    const doc = createMiniDocument("run()", bytesToBase64(bytes), JSON.stringify(meta));
    const second = doc.createElement("script");
    second.id = storedScanBlockId(1);
    second.textContent = bytesToBase64(estate.scans[1].bytes);
    doc.documentElement.querySelector("body")!.append(second);
    const read = readEmbeddedScans(doc as unknown as Document)!;
    expect(Object.keys(read.meta).sort()).toEqual(["folderName", "folders", "ignoreCase", "readOnly", "scannedAt", "scanner", "source"]);
    // And nothing in the joined graph or the board is named for a hash, the tag aside.
    const { scanHash: _tag, ...untagged } = estate.bundle;
    void _tag;
    expect(JSON.stringify(untagged)).not.toMatch(/"(?:[a-z]*[Hh]ash|sha\d*|digest|fingerprint)[A-Za-z]*":/u);
  });

  it("propagates nestedRepositories and prefixes paths by scan folder on multi-scan estates", async () => {
    const sha = "a".repeat(40);
    const makeBytes = async (codePath: string, nestedRepositories: Scan["head"]["nestedRepositories"]): Promise<Uint8Array> => {
      const written = await writeScan({
        head: { root: ".live-documentation", scanner: "s", leftOut: [], ...(nestedRepositories ? { nestedRepositories } : {}) },
        files: [{ codePath, entries: [], authored: "", symbols: [], dependencies: [] }]
      });
      if (!written.ok) throw new Error(written.reason);
      return written.value;
    };
    const one = await makeBytes("a.ts", [{ path: "libs/auth", kind: "submodule", state: "initialized", pinnedSha: sha }]);
    const two = await makeBytes("b.ts", [{ path: "vendor/plain", kind: "nested", state: "initialized" }]);
    const lone = await hydrateEstate([{ folderName: "App", bytes: one }]);
    expect(lone.bundle.nestedRepositories).toEqual([{ path: "libs/auth", kind: "submodule", state: "initialized", pinnedSha: sha }]);
    expect(lone.bundle.scans?.[0].nestedRepositories).toEqual([{ path: "libs/auth", kind: "submodule", state: "initialized", pinnedSha: sha }]);
    const both = await hydrateEstate([{ folderName: "App", bytes: one }, { folderName: "Worker", bytes: two }]);
    expect(both.bundle.nestedRepositories).toEqual([
      { path: "App/libs/auth", kind: "submodule", state: "initialized", pinnedSha: sha },
      { path: "Worker/vendor/plain", kind: "nested", state: "initialized" }
    ]);
  });
});

describe("the page has one join, the engine's", () => {
  it("keeps none of the code that combined scans into one, and writes a scan nowhere", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const source = readFileSync(join(__dirname, "stored-scan.ts"), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//gu, "").replace(/^\s*\/\/.*$/gmu, "");
    for (const retired of [
      "mergeStoredScans",
      "rewriteStoredFile",
      "linkCrossFolderDependencies",
      "mergeLeftOutEntries",
      "matchCrossScanTargets",
      "indexCrossScanTargets",
      "landingKey",
      "writeScan",
      "readEmbeddedScan",
      "hydrateStoredScan",
      "scanEntry"
    ]) {
      expect(code, retired).not.toMatch(new RegExp(`\\b${retired}\\b`, "u"));
    }
    const storedScanExports = await import("./stored-scan.js");
    for (const retired of ["readEmbeddedScan", "hydrateStoredScan", "scanEntry"]) {
      expect(retired in storedScanExports, `retired export ${retired}`).toBe(false);
    }
    expect(code).toContain("deriveEstateGraph(");
    // Nor does any other module of the page combine scans or write one: a fresh scan is written by the scanning worker's engine alone.
    const { readdirSync } = await import("node:fs");
    const client = join(__dirname);
    const writers: string[] = [];
    const visit = (folder: string): void => {
      for (const entry of readdirSync(folder, { withFileTypes: true })) {
        const full = join(folder, entry.name);
        if (entry.isDirectory()) visit(full);
        else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") && /(?<![.\w$])(?:writeScan|mergeStoredScans)\s*\(/u.test(readFileSync(full, "utf8"))) writers.push(full.slice(client.length + 1).replace(/\\/gu, "/"));
      }
    };
    visit(client);
    expect(writers).toEqual([]);
  });
});
