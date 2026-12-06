import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { CHUNK, graphOf, readScan, writeScan, type Scan } from "@live-documentation/stored-form";

import { explorerGraphOf, STEPS_A_FILE } from "../shared/graph";
import { ExplorerRefusal } from "./errors";
import {
  base64ToBytes,
  bytesToBase64,
  hydrateStoredScan,
  readEmbeddedScan,
  SCAN_META_ELEMENT_ID,
  serializeSelfContainedHtml,
  STORED_SCAN_ELEMENT_ID,
  type EmbeddedScanMeta
} from "./stored-scan";

function makeSampleScan(): Scan {
  return {
    head: {
      location: { root: ".live-documentation", baseLayer: "source", extension: ".md" },
      scanner: "live-documentation 0.0.0",
      leftOut: [{ reason: "version control", count: 1, detail: ".git/" }]
    },
    files: [
      {
        codePath: "src/app.ts",
        layer: 4,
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
              { role: "Returns", types: [{ name: "Config", link: "./config.ts.md#symbol-config" }] }
            ],
            sections: [{ title: "Summary", body: ["Starts the application."] }],
            documentation: []
          }
        ],
        dependencies: [
          { label: "./config", link: "./config.ts.md", symbols: ["loadConfig"], qualifiers: [] }
        ]
      },
      {
        codePath: "src/config.ts",
        layer: 4,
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

/** Minimal pure-JS DOM fixture exercising cloneNode, querySelector, getElementById, and raw-<script> outerHTML. */
interface MiniElement {
  tagName: string;
  id: string;
  attrs: Map<string, string>;
  textContent: string;
  children: MiniElement[];
  ownerDocument: MiniDocument;
  setAttribute(name: string, value: string): void;
  append(...nodes: MiniElement[]): void;
  querySelector(selector: string): MiniElement | null;
  cloneNode(deep?: boolean): MiniElement;
  readonly outerHTML: string;
}

interface MiniDocument {
  documentElement: MiniElement;
  getElementById(id: string): MiniElement | null;
  createElement(tag: string): MiniElement;
}

function createMiniDocument(executableScript: string, initialData = "", initialMeta = ""): MiniDocument {
  const doc: MiniDocument = {
    documentElement: null as unknown as MiniElement,
    getElementById(id: string): MiniElement | null {
      return doc.documentElement.querySelector(`#${id}`);
    },
    createElement(tag: string): MiniElement {
      return makeNode(tag);
    }
  };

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
      ownerDocument: doc,
      setAttribute(name: string, value: string): void {
        attrMap.set(name, value);
      },
      append(...nodes: MiniElement[]): void {
        children.push(...nodes);
      },
      querySelector(selector: string): MiniElement | null {
        const matches = (candidate: MiniElement): boolean => {
          if (selector.startsWith("#")) return candidate.id === selector.slice(1);
          return candidate.tagName === selector.toLowerCase();
        };
        const walk = (current: MiniElement): MiniElement | null => {
          for (const child of current.children) {
            if (matches(child)) return child;
            const nested = walk(child);
            if (nested) return nested;
          }
          return null;
        };
        return walk(node);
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
    return node;
  }

  const head = makeNode("head", {}, "", [makeNode("title", {}, "Live Documentation")]);
  const body = makeNode("body", { "data-scanner-page": "true" }, "", [
    makeNode("div", { id: "scanner-shell" }),
    makeNode("script", { id: STORED_SCAN_ELEMENT_ID, type: "application/octet-stream" }, initialData),
    makeNode("script", { id: SCAN_META_ELEMENT_ID, type: "application/json" }, initialMeta),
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
    expect(hydrated.data.graph.baseLayer).toBe(expectedGraph.baseLayer);
    expect(hydrated.data.graph.extension).toBe(expectedGraph.extension);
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
      layer: 4,
      entries: [],
      authored: "### Purpose\nA file.",
      symbols: [],
      dependencies: i + 1 < count ? [{ label: `./f${String(i + 1).padStart(3, "0")}`, link: `f${String(i + 1).padStart(3, "0")}.ts.md`, qualifiers: [] }] : []
    }));
    const written = await writeScan({ head: { location: { root: ".live-documentation", baseLayer: "source", extension: ".md" }, scanner: "live-documentation 0.0.0", leftOut: [] }, files });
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
        location: { root: ".live-documentation", baseLayer: "source", extension: ".md" },
        scanner: "live-documentation 0.0.0",
        leftOut: []
      },
      files: [
        {
          codePath: "Contracts/IPaymentHub.cs",
          layer: 4,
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
          layer: 4,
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
  it("returns null when #live-docs-stored-scan is empty and parses bytes + metadata when populated", () => {
    const emptyDoc = createMiniDocument("console.log('ok');");
    expect(readEmbeddedScan(emptyDoc as unknown as Document)).toBeNull();

    const payload = new Uint8Array([0x89, 0x46, 0x50, 0x4b, 1, 2, 3, 4]);
    const meta: EmbeddedScanMeta = {
      folderName: "demo-repo",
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
      JSON.stringify({ ...meta, leaveOutList: "clients/Acme/\n" })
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
});
