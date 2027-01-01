/** Verify the portable scanner carries the same build as its hosted viewer and vouches for each executable block. */
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import { isBuiltin } from "node:module";
import * as os from "node:os";
import * as path from "node:path";
import { gunzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { writeScan, type Scan } from "@live-documentation/stored-form";

import { resolveExplorerAssetsDir, withExplorerAssets } from "./buildAssets";
import { buildScannerHtml, hasHtmlScriptEscapeHazard, SCANNER_GRAMMARS, scannerCspForHash, type BuildScannerHtmlResult } from "./scannerBuilder";

const EXPECTED_GRAMMAR_KEYS = ["c-sharp", "cpp", "go", "java", "powershell", "python", "ruby", "runtime", "rust"];

function makeSyntheticScan(): Scan {
  return {
    head: {
      root: ".live-documentation",
      scanner: "live-documentation 0.0.0",
      leftOut: []
    },
    files: [
      {
        codePath: "src/index.ts",
        archetype: "implementation",
        entries: [{ reason: "module" }],
        generatedAt: "2026-11-25T00:00:00.000Z",
        authored: "### Purpose\nSynthetic entry file.\n",
        symbols: [
          {
            name: "greet",
            slug: "symbol-greet",
            kind: "function",
            flags: [],
            references: [],
            sections: [{ title: "Summary", body: ["Greets the caller."] }],
            documentation: []
          }
        ],
        dependencies: []
      }
    ]
  };
}

function extractExecutableScript(html: string): string {
  const matches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gu)];
  if (matches.length !== 1) {
    throw new Error(`Expected exactly 1 executable <script> block, found ${matches.length}.`);
  }
  return matches[0][1];
}

describe("buildScannerHtml", () => {
  let tempDir: string;
  let blankResult: BuildScannerHtmlResult;
  let blankHtml: string;
  let filledResult: BuildScannerHtmlResult;
  let filledHtml: string;
  let syntheticBytes: Uint8Array;

  beforeAll(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "live-docs-scanner-builder-"));
    const written = await writeScan(makeSyntheticScan());
    if (!written.ok) {
      throw new Error(`Synthetic writeScan failed: ${written.reason}`);
    }
    syntheticBytes = written.value;

    blankResult = await buildScannerHtml({
      outputFile: path.join(tempDir, "blank.html")
    });
    blankHtml = await fs.readFile(blankResult.outputFile, "utf8");

    filledResult = await buildScannerHtml({
      outputFile: path.join(tempDir, "filled.html"),
      embedScan: {
        bytes: syntheticBytes,
        meta: {
          folderName: "synthetic-project",
          scannedAt: "2026-11-25T06:00:00.000Z",
          scanner: "live-documentation 0.0.0",
          source: "saved"
        }
      }
    });
    filledHtml = await fs.readFile(filledResult.outputFile, "utf8");
  }, 90_000);

  afterAll(async () => {
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it("bundles with zero Node builtins imported by any module under packages/", () => {
    const violations: string[] = [];
    for (const [input, info] of Object.entries(blankResult.metafile.inputs)) {
      if (!input.startsWith("packages/")) continue;
      for (const imp of info.imports) {
        const spec = imp.original ?? imp.path;
        if (isBuiltin(spec)) {
          violations.push(`${input} imports ${spec}`);
        }
      }
    }
    expect(violations).toEqual([]);
    expect(Object.keys(blankResult.metafile.inputs).some((input) => input.startsWith("packages/engine/src/"))).toBe(true);
    expect(Object.keys(blankResult.metafile.inputs).some((input) => input.startsWith("packages/generator/src/"))).toBe(true);
    expect(Object.keys(blankResult.metafile.inputs).some((input) => input.startsWith("packages/explorer/src/client/"))).toBe(true);
  });

  it("carries the engine in a gzipped base64 worker block, vouches for it and every grammar by hash, and keeps the engine out of the page's script", () => {
    const blockMatch = /<script id="live-docs-scan-worker" type="application\/octet-stream">([A-Za-z0-9+/=]+)<\/script>/u.exec(blankHtml);
    expect(blockMatch).not.toBeNull();
    const block = blockMatch![1];
    const unpackedWorker = gunzipSync(Buffer.from(block, "base64")).toString("utf8");
    expect(unpackedWorker.length).toBeGreaterThan(1_000_000);
    const blockHash = createHash("sha256").update(block, "utf8").digest("base64");
    expect(blockHash).toBe(blankResult.workerHash);
    expect(blankResult.blockHashes.worker).toBe(blockHash);
    // The page's script carries the worker hash and every grammar block's namespaced hash, and has no HTML5 script-escape hazard.
    const executable = extractExecutableScript(blankHtml);
    expect(hasHtmlScriptEscapeHazard(executable)).toBe(false);
    expect(hasHtmlScriptEscapeHazard("const a = '<!--'; const b = '<script>';")).toBe(true);
    expect(hasHtmlScriptEscapeHazard("const a = '</script>';")).toBe(true);
    expect(executable).toContain(JSON.stringify(blockHash));
    expect(/<script id="live-docs-scan-worker" type="application\/octet-stream">([A-Za-z0-9+/=]+)<\/script>/u.exec(filledHtml)?.[1]).toBe(block);
    for (const match of blankHtml.matchAll(/<script type="application\/octet-stream" data-grammar="([^"]+)">([A-Za-z0-9+/=]+)<\/script>/gu)) {
      const [, key, payload] = match;
      const actualGrammarHash = createHash("sha256").update(payload, "utf8").digest("base64");
      expect(blankResult.blockHashes[`grammar:${key}`]).toBe(actualGrammarHash);
      expect(executable).toContain(JSON.stringify(actualGrammarHash));
    }
    // The page's own script holds none of the engine's readers, its generator or TypeScript: the worker's does.
    const pageInputs = Object.keys(blankResult.pageMetafile.inputs);
    expect(pageInputs.filter((input) => /node_modules\/typescript\/|packages\/generator\/src\/|packages\/engine\/src\/live-docs\/adapters\//u.test(input))).toEqual([]);
    expect(Object.keys(blankResult.metafile.inputs).some((input) => input.includes("node_modules/typescript/"))).toBe(true);
  });

  it("emits the strict file:// CSP matching the exact SHA-256 hash of the executable <script>", () => {
    const executable = extractExecutableScript(blankHtml);
    const actualHash = createHash("sha256").update(executable, "utf8").digest("base64");
    expect(actualHash).toBe(blankResult.scriptHash);

    const cspMatch = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"\s*\/>/u.exec(blankHtml);
    expect(cspMatch).not.toBeNull();
    expect(cspMatch?.[1]).toBe(scannerCspForHash(actualHash));
    expect(cspMatch?.[1]).toContain("connect-src 'none'");
    expect(cspMatch?.[1]).toContain("'wasm-unsafe-eval'");
    expect(cspMatch?.[1]).toContain("worker-src blob:");
  });

  it("identifies the same Explorer assets across the site and blank or populated scanners", async () => {
    const manifest = await fs.readFile(path.join(resolveExplorerAssetsDir(), "manifest.json"));
    const id = createHash("sha256").update(manifest).digest("hex");
    const tag = `<meta name="generator" content="Live Documentation Explorer ${id}" />`;
    await withExplorerAssets(async ({ htmlTemplate }) => {
      for (const html of [htmlTemplate, blankHtml, filledHtml]) {
        expect(html.slice(0, html.indexOf("</head>"))).toContain(tag);
      }
    });
  });

  it("inlines all 9 gzipped tree-sitter blocks and counts the 8 language grammars separately from the runtime", () => {
    expect(SCANNER_GRAMMARS).toHaveLength(9);
    expect(blankResult.grammarCount).toBe(8);
    const foundKeys = [...blankHtml.matchAll(/<script type="application\/octet-stream" data-grammar="([^"]+)">([A-Za-z0-9+/=]+)<\/script>/gu)]
      .map((match) => match[1])
      .sort();
    expect(foundKeys).toEqual(EXPECTED_GRAMMAR_KEYS);
  });

  it("embeds base64 .fpk bytes in pre-filled HTML while keeping the exact same executable <script> hash as blank HTML", () => {
    expect(filledResult.scriptHash).toBe(blankResult.scriptHash);
    expect(extractExecutableScript(filledHtml)).toBe(extractExecutableScript(blankHtml));

    const dataMatch = /<script id="live-docs-stored-scan" type="application\/octet-stream">([\s\S]*?)<\/script>/u.exec(filledHtml);
    expect(dataMatch?.[1]).toBe(Buffer.from(syntheticBytes).toString("base64"));

    const metaMatch = /<script id="live-docs-scan-meta" type="application\/json">([\s\S]*?)<\/script>/u.exec(filledHtml);
    expect(metaMatch).not.toBeNull();
    const parsedMeta = JSON.parse(metaMatch![1]) as Record<string, unknown>;
    expect(parsedMeta.folderName).toBe("synthetic-project");
    expect(parsedMeta.source).toBe("saved");

    const blankDataMatch = /<script id="live-docs-stored-scan" type="application\/octet-stream">([\s\S]*?)<\/script>/u.exec(blankHtml);
    expect(blankDataMatch?.[1]).toBe("");
  });

  it("builds a lightweight read-only share HTML omitting worker and grammars while enforcing strict CSP", async () => {
    await expect(
      buildScannerHtml({
        outputFile: path.join(tempDir, "invalid-readonly.html"),
        readOnly: true
      })
    ).rejects.toThrow(/readOnly requires embedScan/u);

    const readOnlyResult = await buildScannerHtml({
      outputFile: path.join(tempDir, "readonly-share.html"),
      readOnly: true,
      embedScan: {
        bytes: syntheticBytes,
        meta: {
          folderName: "Portal + PaymentService",
          folders: ["Portal", "PaymentService"],
          scanner: "live-documentation 0.0.0",
          source: "saved"
        }
      }
    });
    const readOnlyHtml = await fs.readFile(readOnlyResult.outputFile, "utf8");

    expect(readOnlyResult.grammarCount).toBe(0);
    expect(readOnlyResult.workerHash).toBe("");
    expect(readOnlyResult.blockHashes).toEqual({});
    expect(readOnlyHtml).not.toMatch(/<script\b[^>]*\bid="live-docs-scan-worker"/u);
    expect(readOnlyHtml).not.toMatch(/<script\b[^>]*\bdata-grammar=/u);
    expect(readOnlyHtml).toContain('data-read-only-share="true"');

    // Smaller than the scanning page by all of the worker and the nine grammars, written in base64: 3.7 MB. What share of a page that is hangs on how
    // large the Explorer itself is, which both of them carry; until January 1, 2027 a half was asked for here.
    const assets = resolveExplorerAssetsDir("test"), stripped = [path.join(assets, "scanner", "worker.js.gz"), ...(await fs.readdir(path.join(assets, "grammars"))).map((name) => path.join(assets, "grammars", name))];
    const saved = (await Promise.all(stripped.map(async (file) => 4 * Math.ceil((await fs.stat(file)).size / 3)))).reduce((sum, size) => sum + size, 0);
    expect(stripped).toHaveLength(10);
    expect(saved).toBeGreaterThan(3_000_000);
    expect(filledResult.sizeBytes - readOnlyResult.sizeBytes).toBeGreaterThanOrEqual(saved);

    // Strict CSP matching exact script SHA-256 hash (covering the inlined layout Blob Worker), zero WASM allowances, connect-src 'none'.
    const executable = extractExecutableScript(readOnlyHtml);
    const actualHash = createHash("sha256").update(executable, "utf8").digest("base64");
    expect(actualHash).toBe(readOnlyResult.scriptHash);
    const cspMatch = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"\s*\/>/u.exec(readOnlyHtml);
    expect(cspMatch?.[1]).toBe(scannerCspForHash(actualHash, true));
    expect(cspMatch?.[1]).toContain("connect-src 'none'");
    expect(cspMatch?.[1]).toContain("worker-src blob:");
    expect(cspMatch?.[1]).not.toContain("wasm-unsafe-eval");

    // Embedded scan metadata records readOnly: true and preserves folders.
    const metaMatch = /<script id="live-docs-scan-meta" type="application\/json">([\s\S]*?)<\/script>/u.exec(readOnlyHtml);
    expect(metaMatch).not.toBeNull();
    const parsedMeta = JSON.parse(metaMatch![1]) as Record<string, unknown>;
    expect(parsedMeta.readOnly).toBe(true);
    expect(parsedMeta.source).toBe("saved");
    expect(parsedMeta.folders).toEqual(["Portal", "PaymentService"]);
  }, 60_000);

  it("embeds multiple scans via embedScans and escapes bundled Markdown docs in #live-docs-bundled-docs", async () => {
    const secondWritten = await writeScan({
      head: { root: ".live-documentation", scanner: "live-documentation 0.0.0", leftOut: [] },
      files: []
    });
    if (!secondWritten.ok) throw new Error(secondWritten.reason);

    const multiResult = await buildScannerHtml({
      outputFile: path.join(tempDir, "multi-readonly.html"),
      readOnly: true,
      embedScans: {
        scans: [
          { folderName: "Portal", bytes: syntheticBytes },
          { folderName: "Gateway", bytes: secondWritten.value }
        ],
        meta: {
          folderName: "Portal + Gateway",
          folders: ["Portal", "Gateway"],
          source: "saved"
        }
      },
      embedBundledDocs: {
        bundledMarkdown: {
          "Portal/docs/guide.md": "# Guide\n\nSafe body <!-- </script><script>alert(1)</script> -->."
        },
        bundledMarkdownTree: {
          name: "",
          path: "",
          type: "folder",
          children: [{ name: "guide.md", path: "Portal/docs/guide.md", type: "file" }]
        },
        relatedDocLinks: [{ sourceId: "Portal/src/index.ts", targetPath: "Portal/docs/guide.md", direction: "cites" }]
      }
    });
    const html = await fs.readFile(multiResult.outputFile, "utf8");

    expect(html).toContain("<title>Portal + Gateway \u2014 Live Documentation</title>");
    const scan1 = /<script id="live-docs-stored-scan" type="application\/octet-stream">([\s\S]*?)<\/script>/u.exec(html);
    const scan2 = /<script id="live-docs-stored-scan-2" type="application\/octet-stream">([\s\S]*?)<\/script>/u.exec(html);
    expect(scan1?.[1]).toBe(Buffer.from(syntheticBytes).toString("base64"));
    expect(scan2?.[1]).toBe(Buffer.from(secondWritten.value).toString("base64"));

    const docsMatch = /<script id="live-docs-bundled-docs" type="application\/json">([\s\S]*?)<\/script>/u.exec(html);
    expect(docsMatch).not.toBeNull();
    expect(docsMatch![1]).not.toContain("<");
    expect(JSON.parse(docsMatch![1])).toEqual({
      bundledMarkdown: {
        "Portal/docs/guide.md": "# Guide\n\nSafe body <!-- </script><script>alert(1)</script> -->."
      },
      bundledMarkdownTree: {
        name: "",
        path: "",
        type: "folder",
        children: [{ name: "guide.md", path: "Portal/docs/guide.md", type: "file" }]
      },
      relatedDocLinks: [{ sourceId: "Portal/src/index.ts", targetPath: "Portal/docs/guide.md", direction: "cites" }]
    });

    const executable = extractExecutableScript(html);
    expect(hasHtmlScriptEscapeHazard(executable)).toBe(false);
    expect(createHash("sha256").update(executable, "utf8").digest("base64")).toBe(multiResult.scriptHash);
  }, 60_000);
});
