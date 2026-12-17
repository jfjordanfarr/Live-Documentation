/**
 * Builds the single self-contained HTML scanning page (blank or pre-filled with a stored-form scan).
 *
 * @remarks
 * Combines:
 * - Explorer's `template.html` body markup (single source of truth; zero duplicated markup),
 * - Explorer's palette stylesheet + `styles.css` (with `@import`s inlined in exact cascade order) + `styles/scanner.css`,
 * - All 9 tree-sitter WebAssembly payloads (runtime + PowerShell + 7 bundled language grammars) gzipped and base64-encoded
 *   inside non-executable `<script type="application/octet-stream" data-grammar="...">` blocks, each verified before
 *   compilation against its SHA-256 baked into the page's own script (`worker-block.ts`),
 * - Non-executable `#live-docs-stored-scan` and `#live-docs-scan-meta` data blocks (empty for a blank scanner, populated
 *   when `embedScan` is supplied), and
 * - The scan's worker script, an IIFE bundle of `client/scan-worker-entry.ts` (the engine and TypeScript), gzipped and
 *   base64-encoded in a non-executable `<script id="live-docs-scan-worker" type="application/octet-stream">` block that
 *   the page makes into its scan's worker when a scan begins, after checking it against the SHA-256 its own script
 *   carries (`worker-block.ts`), and
 * - One IIFE browser bundle of `client/scanner-entry.ts` built by esbuild with ZERO Node builtins under `packages/`,
 *   pinned by its exact SHA-256 hash in the page's strict `Content-Security-Policy` meta tag (`connect-src 'none'`),
 *   with the hashes of the worker script and every grammar block written into it.
 *
 * Because the executable `<script>` never varies with embedded scan data, blank and pre-filled HTML files (and every
 * later self-saved copy generated in the browser) keep the exact same SHA-256 CSP hash. Until 2026-12-04 the worker
 * was made from the page's own script, which so held the engine; the page's thread compiled and started it before its
 * first screen (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/the-page.md`).
 *
 * @module scannerBuilder
 */

import { build, type Metafile, type Plugin } from "esbuild";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import * as fs from "node:fs/promises";
import { createRequire, isBuiltin } from "node:module";
import * as path from "node:path";
import { gzipSync } from "node:zlib";

import type { HistoryPackHead } from "@live-documentation/stored-form/history";

import { DEFAULT_PALETTE, PALETTES, paletteStylesheet } from "../client/palette";
import { bundleLayoutWorkerScript, spatialVariantDefines } from "./buildAssets";
import {
  escapeJsonForScript,
  type BundledMarkdownTreeNode,
  type EmbeddedScanMeta,
  type RelatedDocLink
} from "./staticExplorerData";

/** The id of the block carrying the scan's worker script, as the page's script reads it (`SCAN_WORKER_ELEMENT_ID`, `client/worker-block.ts`). */
const SCAN_WORKER_ELEMENT_ID = "live-docs-scan-worker";

/** The hash-table key for the worker script block (`WORKER_BLOCK`, `client/worker-block.ts`). */
const WORKER_BLOCK = "worker";

/** Namespace prefix for WebAssembly grammar blocks (`GRAMMAR_BLOCK_PREFIX`, `client/worker-block.ts`). */
const GRAMMAR_BLOCK_PREFIX = "grammar:";

/** Embedded Markdown documents payload carried inside `#live-docs-bundled-docs` for offline single-file copies. */
export interface EmbeddedBundledDocsPayload {
  bundledMarkdown: Record<string, string>;
  bundledMarkdownTree?: BundledMarkdownTreeNode;
  relatedDocLinks?: RelatedDocLink[];
}

/** Options controlling {@link buildScannerHtml}. */
export interface BuildScannerHtmlOptions {
  /** Path of the output `.html` file to write. */
  outputFile: string;
  /** Optional stored-form `.fpk` bytes and metadata to embed directly (single-scan pre-filled HTML). */
  embedScan?: { bytes: Uint8Array; meta: EmbeddedScanMeta };
  /** Optional multi-folder stored-form `.fpk` scans and metadata to embed directly (one data block per scan). */
  embedScans?: { scans: ReadonlyArray<{ folderName: string; bytes: Uint8Array }>; meta: EmbeddedScanMeta };
  /** Optional carried workspace Markdown documents to embed inside `#live-docs-bundled-docs`. */
  embedBundledDocs?: EmbeddedBundledDocsPayload;
  /** Optional binary `history.fpk` companion and head metadata to embed lazily inside `#live-docs-history`. */
  embedHistory?: { bytes: Uint8Array; head: HistoryPackHead };
  /**
   * When true, omits the scan worker and all tree-sitter WebAssembly grammar blocks to emit a lightweight (~2.3 MB)
   * read-only share HTML snapshot suitable for SharePoint/Teams. Requires `embedScan`.
   */
  readOnly?: boolean;
  /** Whether to minify the bundled browser script (defaults to `true`). */
  minify?: boolean;
  /** Optional progress logger. */
  logger?: Pick<Console, "log" | "error">;
}

/** Result returned by {@link buildScannerHtml}. */
export interface BuildScannerHtmlResult {
  /** Absolute path to the written HTML file. */
  outputFile: string;
  /** Exact UTF-8 byte size of the written HTML file. */
  sizeBytes: number;
  /** Base64-encoded SHA-256 digest of the single executable `<script>` block (matching the CSP header). */
  scriptHash: string;
  /** Number of tree-sitter `.wasm` grammar payloads inlined into the page. */
  grammarCount: number;
  /** esbuild metafile of both scripts, for verifying zero Node builtin imports in `packages/`. */
  metafile: Metafile;
  /** esbuild metafile of the page's own script alone, for what its thread compiles and starts. */
  pageMetafile: Metafile;
  /** Base64-encoded SHA-256 of the packed worker script block, which the page's script carries and checks. */
  workerHash: string;
  /** Base64-encoded SHA-256 of every non-executable code block (worker + all 9 grammars), baked into the page's script. */
  blockHashes: Readonly<Record<string, string>>;
}

// Works identically whether executed from `packages/explorer/src/shared` (tsx) or `packages/explorer/dist/shared` (node).
const explorerPackageRoot = path.resolve(__dirname, "..", "..");
const repoRoot = path.resolve(explorerPackageRoot, "..", "..");

/** Node's own resolution of a package's file, as the rest of the build finds its packages: a worktree has no `node_modules` of its own. */
const resolvePackage = createRequire(__filename).resolve;

/**
 * The 9 `.wasm` files inlined as gzipped base64 `<script data-grammar="...">` payloads, as absolute paths: the
 * tree-sitter runtime and the 8 language grammars the readers name (`readTree("<grammar>", …)`), each the engine's
 * own build under `packages/engine/grammars/<grammar>/` where there is one (PowerShell's since 2026-10-16, C#'s since
 * 2026-12-04), as the command line's host prefers it (`nodeGrammars.ts`), and otherwise `@vscode/tree-sitter-wasm`'s.
 * The packages' files are found by Node's resolution; until 2026-11-30 they were read from a `node_modules` under the
 * checkout, which a git worktree does not have, so the scanning page could not be built there
 * (`tests/page-scan/build-page.mjs` was mended the same way that afternoon).
 */
export const SCANNER_GRAMMARS: readonly string[] = [
  resolvePackage("web-tree-sitter/web-tree-sitter.wasm"),
  ...["powershell", "c-sharp", "cpp", "go", "java", "python", "ruby", "rust"].map((grammar) => {
    const own = path.join(repoRoot, "packages/engine/grammars", grammar, `tree-sitter-${grammar}.wasm`);
    return existsSync(own) ? own : resolvePackage(`@vscode/tree-sitter-wasm/wasm/tree-sitter-${grammar}.wasm`);
  })
];
const clientRoot = path.join(explorerPackageRoot, "src", "client");
const sharedRoot = path.join(explorerPackageRoot, "src", "shared");

/** Derives the `data-grammar` key (`"runtime"` or language grammar name) from a `.wasm` file path. */
function grammarKeyOf(file: string): string {
  return /tree-sitter-([^/\\]+)\.wasm$/u.exec(file)?.[1] ?? "runtime";
}

/** Formats the strict `file://`-verified Content-Security-Policy header for a given script SHA-256 hash. */
export function scannerCspForHash(scriptHash: string, readOnly = false): string {
  if (readOnly) {
    return `default-src 'none'; script-src 'sha256-${scriptHash}'; worker-src blob:; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'`;
  }
  return `default-src 'none'; script-src 'sha256-${scriptHash}' 'wasm-unsafe-eval'; worker-src blob:; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'`;
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;");
}

/**
 * Simulates the HTML5 script-data tokenizer over an inline `<script>` body and reports whether it would prematurely
 * terminate on `</script` or end in `script data double escaped state` (where the real closing `</script>` tag would
 * be swallowed as script text).
 */
export function hasHtmlScriptEscapeHazard(script: string): boolean {
  const isTagTerminator = (ch: string | undefined): boolean =>
    ch === undefined || ch === "\t" || ch === "\n" || ch === "\f" || ch === " " || ch === "/" || ch === ">";
  let state: "data" | "escaped" | "double-escaped" = "data";
  for (let i = 0; i < script.length; i += 1) {
    if (state === "data") {
      if (script.startsWith("<!--", i)) {
        state = "escaped";
        i += 3;
      } else if (/^<\/script/iu.test(script.slice(i, i + 9)) && isTagTerminator(script[i + 8])) {
        return true;
      }
    } else if (state === "escaped") {
      if (script.startsWith("-->", i)) {
        state = "data";
        i += 2;
      } else if (/^<script/iu.test(script.slice(i, i + 8)) && isTagTerminator(script[i + 7])) {
        state = "double-escaped";
        i += 6;
      } else if (/^<\/script/iu.test(script.slice(i, i + 9)) && isTagTerminator(script[i + 8])) {
        return true;
      }
    } else {
      if (script.startsWith("-->", i)) {
        state = "data";
        i += 2;
      } else if (/^<\/script/iu.test(script.slice(i, i + 9)) && isTagTerminator(script[i + 8])) {
        state = "escaped";
        i += 7;
      }
    }
  }
  return state === "double-escaped";
}

function isInsideFolder(file: string, folder: string): boolean {
  const rel = path.relative(path.join(repoRoot, folder), file);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

/**
 * Bundles one of the page's two scripts (`client/scanner-entry.ts`, the page's; `client/scan-worker-entry.ts`, the
 * worker's) as a browser IIFE with zero Node stand-ins: any module under `packages/` importing a Node builtin fails the
 * build immediately. `define` writes constants into the script, as the worker's hash into the page's.
 */
async function bundleScannerScript(
  entry: string,
  minify: boolean,
  options: { define?: Record<string, string>; inlineInHtml?: boolean } = {}
): Promise<{ script: string; metafile: Metafile }> {
  const { define = {}, inlineInHtml = false } = options;
  const zeroNodeBuiltins: Plugin = {
    name: "zero-node-builtins",
    setup(builder) {
      builder.onResolve({ filter: /.*/ }, (args) => {
        if (!isBuiltin(args.path)) return undefined;
        if (isInsideFolder(args.importer, "packages")) {
          return {
            errors: [
              {
                text: `${path.relative(repoRoot, args.importer)} imports Node builtin "${args.path}", which is forbidden in the single-file browser scanner.`
              }
            ]
          };
        }
        return { path: args.path, external: true };
      });
    }
  };

  const result = await build({
    entryPoints: [path.join(clientRoot, entry)],
    bundle: true,
    write: false,
    metafile: true,
    minify,
    define,
    format: "iife",
    platform: "browser",
    target: "es2022",
    absWorkingDir: repoRoot,
    tsconfig: path.join(clientRoot, "tsconfig.json"),
    plugins: [zeroNodeBuiltins],
    logLevel: "silent"
  });

  const rawScript = result.outputFiles[0].text;
  // Prevent any literal `</script` sequence inside string literals from prematurely terminating an inline HTML <script> tag.
  const script = inlineInHtml ? rawScript.replace(/<\/(script)/giu, "<\\/$1") : rawScript;
  if (inlineInHtml && hasHtmlScriptEscapeHazard(script)) {
    throw new Error(`Bundled inline script "${entry}" contains an unsafe HTML5 script-escape sequence.`);
  }
  return { script, metafile: result.metafile };
}

/** The two bundles' accounts as one: every input either script holds, and both outputs. */
function mergedMetafile(page: Metafile, worker: Metafile): Metafile {
  return { inputs: { ...worker.inputs, ...page.inputs }, outputs: { ...worker.outputs, ...page.outputs } };
}

/** Inlines the default palette, `styles.css` (resolving every `@import` in exact cascade order), and `styles/scanner.css`. */
async function buildInlinedStylesheet(): Promise<string> {
  const parts: string[] = [paletteStylesheet(PALETTES[DEFAULT_PALETTE])];
  const stylesIndex = await fs.readFile(path.join(clientRoot, "styles.css"), "utf8");
  const importPattern = /@import\s+url\(\s*["']([^"']+)["']\s*\)\s*;/gu;

  let cursor = 0;
  for (const match of stylesIndex.matchAll(importPattern)) {
    const start = match.index;
    const before = stylesIndex.slice(cursor, start).trim();
    if (before) parts.push(before);
    const importedPath = path.resolve(clientRoot, match[1]);
    parts.push(await fs.readFile(importedPath, "utf8"));
    cursor = start + match[0].length;
  }
  const trailing = stylesIndex.slice(cursor).trim();
  if (trailing) parts.push(trailing);

  parts.push(await fs.readFile(path.join(clientRoot, "styles", "scanner.css"), "utf8"));
  return parts.join("\n").replace(/<\/(style)/giu, "<\\/$1");
}

/** Extracts the Explorer `<body>` markup from `template.html` and strips external `<script src=...>` tags. */
async function extractExplorerBodyMarkup(): Promise<string> {
  const template = await fs.readFile(path.join(sharedRoot, "template.html"), "utf8");
  const match = /<body\b[^>]*>([\s\S]*)<\/body>/iu.exec(template);
  if (!match) {
    throw new Error("Could not extract <body> content from packages/explorer/src/shared/template.html.");
  }
  return match[1]
    .replace(/<script\b[^>]*\bsrc\s*=\s*["'][^"']+["'][^>]*>\s*<\/script>/giu, "")
    .trim();
}

/** Reads and gzip-compresses all 9 tree-sitter `.wasm` files into non-executable base64 `<script>` data blocks. */
async function buildGrammarBlocks(): Promise<{ html: string; count: number; hashes: Record<string, string> }> {
  const entries = await Promise.all(
    SCANNER_GRAMMARS.map(async (file) => {
      const key = grammarKeyOf(file);
      const bytes = await fs.readFile(file);
      const packed = gzipSync(bytes, { level: 9 }).toString("base64");
      const hash = createHash("sha256").update(packed, "utf8").digest("base64");
      return {
        key,
        hash,
        tag: `<script type="application/octet-stream" data-grammar="${key}">${packed}</script>`
      };
    })
  );
  const hashes: Record<string, string> = {};
  for (const entry of entries) {
    hashes[`${GRAMMAR_BLOCK_PREFIX}${entry.key}`] = entry.hash;
  }
  return { html: entries.map((entry) => entry.tag).join("\n"), count: entries.length, hashes };
}

/** The non-executable data blocks for a blank or filled scanner, independent of the application bundle. */
export function scannerDataBlocks(
  { embedScan, embedScans, embedBundledDocs, embedHistory, readOnly }: Pick<
    BuildScannerHtmlOptions,
    "embedScan" | "embedScans" | "embedBundledDocs" | "embedHistory" | "readOnly"
  >
): string[] {
  const scans = embedScans && embedScans.scans.length > 0
    ? embedScans.scans
    : embedScan
      ? [{ folderName: embedScan.meta.folderName ?? "", bytes: embedScan.bytes }]
      : [];
  const metaInput = embedScans && embedScans.scans.length > 0 ? embedScans.meta : embedScan?.meta;

  const embeddedScanBase64 = scans.length > 0 ? Buffer.from(scans[0].bytes).toString("base64") : "";
  const extraScanBlocks = scans.slice(1).map((scan, index) =>
    `  <script id="live-docs-stored-scan-${index + 2}" type="application/octet-stream">${Buffer.from(scan.bytes).toString("base64")}</script>`
  );
  const embeddedMetaJson = scans.length > 0 && metaInput
    ? escapeJsonForScript({
        source: "saved",
        ...metaInput,
        ...(scans.length >= 2 ? { folders: metaInput.folders ?? scans.map((scan) => scan.folderName) } : {}),
        ...(readOnly ? { readOnly: true } : {})
      })
    : "";
  const hasBundledDocs = Boolean(embedBundledDocs && Object.keys(embedBundledDocs.bundledMarkdown).length > 0);
  const embeddedHistoryBase64 = embedHistory ? Buffer.from(embedHistory.bytes).toString("base64") : "";
  const embeddedHistoryHeadJson = embedHistory ? escapeJsonForScript(embedHistory.head) : "";
  const lines = [
    `  <script id="live-docs-stored-scan" type="application/octet-stream">${embeddedScanBase64}</script>`,
    ...extraScanBlocks,
    `  <script id="live-docs-scan-meta" type="application/json">${embeddedMetaJson}</script>`
  ];
  if (hasBundledDocs && embedBundledDocs) {
    lines.push(`  <script id="live-docs-bundled-docs" type="application/json">${escapeJsonForScript(embedBundledDocs)}</script>`);
  }
  if (embedHistory) {
    lines.push(
      `  <script id="live-docs-history" type="application/octet-stream">${embeddedHistoryBase64}</script>`,
      `  <script id="live-docs-history-head" type="application/json">${embeddedHistoryHeadJson}</script>`
    );
  }
  return lines;
}

/**
 * Builds the single self-contained HTML scanning page (or lightweight read-only share snapshot when `readOnly` is true)
 * and writes it to `options.outputFile`.
 */
export async function buildScannerHtml(options: BuildScannerHtmlOptions): Promise<BuildScannerHtmlResult> {
  const { outputFile, embedScan, embedScans, readOnly = false, minify = true, logger } = options;
  const hasEmbeddedScan = Boolean(embedScan || (embedScans && embedScans.scans.length > 0));
  if (readOnly && !hasEmbeddedScan) {
    throw new Error("buildScannerHtml: readOnly requires embedScan.");
  }
  const resolvedOutput = path.resolve(outputFile);

  logger?.log(readOnly ? "Bundling lightweight read-only share HTML..." : "Bundling single-file browser scanner...");

  let workerHash = "";
  let packedWorker = "";
  let grammarsHtml = "";
  let grammarCount = 0;
  let blockHashes: Record<string, string> = {};
  let css: string;
  let explorerBody: string;
  let page: { script: string; metafile: Metafile };
  let metafile: Metafile;

  const layoutWorkerScript = await bundleLayoutWorkerScript(minify);

  if (readOnly) {
    [css, explorerBody, page] = await Promise.all([
      buildInlinedStylesheet(),
      extractExplorerBodyMarkup(),
      bundleScannerScript("scanner-entry.ts", minify, {
        define: {
          SCAN_BLOCK_HASHES: "{}",
          LAYOUT_WORKER_SCRIPT: JSON.stringify(layoutWorkerScript),
          ...spatialVariantDefines()
        },
        inlineInHtml: true
      })
    ]);
    metafile = page.metafile;
  } else {
    // Bundle the worker and pack all 9 grammars first so the page's executable script can carry every block's SHA-256
    // hash; the page runs the worker and compiles each grammar only after checking its block against those hashes.
    const [worker, builtCss, builtBody, grammars] = await Promise.all([
      bundleScannerScript("scan-worker-entry.ts", minify),
      buildInlinedStylesheet(),
      extractExplorerBodyMarkup(),
      buildGrammarBlocks()
    ]);
    css = builtCss;
    explorerBody = builtBody;
    packedWorker = gzipSync(Buffer.from(worker.script, "utf8"), { level: 9 }).toString("base64");
    workerHash = createHash("sha256").update(packedWorker, "utf8").digest("base64");
    grammarsHtml = grammars.html;
    grammarCount = grammars.count;
    blockHashes = {
      [WORKER_BLOCK]: workerHash,
      ...grammars.hashes
    };
    page = await bundleScannerScript("scanner-entry.ts", minify, {
      define: {
        SCAN_BLOCK_HASHES: JSON.stringify(blockHashes),
        LAYOUT_WORKER_SCRIPT: JSON.stringify(layoutWorkerScript),
        ...spatialVariantDefines()
      },
      inlineInHtml: true
    });
    metafile = mergedMetafile(page.metafile, worker.metafile);
  }

  const script = page.script;
  const scriptHash = createHash("sha256").update(script, "utf8").digest("base64");
  const csp = scannerCspForHash(scriptHash, readOnly);

  const titleFolderName = embedScans?.meta.folderName ?? embedScan?.meta.folderName;
  const title = titleFolderName
    ? `${titleFolderName} \u2014 Live Documentation`
    : "Live Documentation";

  const bodyAttrs = readOnly
    ? 'data-scanner-page="true" data-scanner-mode="shell" data-read-only-share="true"'
    : 'data-scanner-page="true" data-scanner-mode="shell"';

  const lines = [
    "<!DOCTYPE html>",
    "<html lang=\"en\">",
    "<head>",
    "  <meta charset=\"UTF-8\" />",
    `  <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
    "  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />",
    `  <title>${escapeHtmlText(title)}</title>`,
    `  <style>${css}</style>`,
    "</head>",
    `<body ${bodyAttrs}>`,
    "  <div id=\"scanner-shell\" class=\"scanner-shell\"></div>",
    explorerBody,
    ...scannerDataBlocks(options)
  ];
  if (!readOnly) {
    lines.push(grammarsHtml);
    lines.push(`  <script id="${SCAN_WORKER_ELEMENT_ID}" type="application/octet-stream">${packedWorker}</script>`);
  }
  lines.push(`  <script>${script}</script>`, "</body>", "</html>", "");
  const html = lines.join("\n");

  await fs.mkdir(path.dirname(resolvedOutput), { recursive: true });
  await fs.writeFile(resolvedOutput, html, "utf8");
  const sizeBytes = Buffer.byteLength(html, "utf8");

  logger?.log(`Wrote ${resolvedOutput} (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB, ${grammarCount} grammars, sha256-${scriptHash})`);

  return {
    outputFile: resolvedOutput,
    sizeBytes,
    scriptHash,
    grammarCount,
    metafile,
    pageMetafile: page.metafile,
    workerHash,
    blockHashes
  };
}
