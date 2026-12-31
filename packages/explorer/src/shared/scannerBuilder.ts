/**
 * Assembles the single self-contained HTML scanning page (blank, pre-filled with a stored-form scan,
 * or read-only snapshot) purely from the pre-built assets emitted by `scripts/build-explorer-assets.mjs`.
 *
 * @remarks
 * Combines:
 * - Explorer's `template.html` body markup (single source of truth; zero duplicated markup),
 * - Explorer's palette stylesheet + `styles.css` (with `@import`s inlined in exact cascade order) + `styles/scanner.css`,
 * - All 9 shared tree-sitter WebAssembly payloads (`assets/grammars/*.wasm.gz`: runtime + PowerShell + C# + 6 bundled
 *   language grammars) base64-encoded inside non-executable `<script type="application/octet-stream" data-grammar="...">`
 *   blocks, each verified against `manifest.json` and against the SHA-256 baked into the page's own script (`worker-block.ts`),
 * - Non-executable `#live-docs-stored-scan` and `#live-docs-scan-meta` data blocks (empty for a blank scanner, populated
 *   when `embedScan` / `embedScans` is supplied),
 * - The pre-built gzipped scan worker (`assets/scanner/worker.js.gz`), base64-encoded inside
 *   `<script id="live-docs-scan-worker" type="application/octet-stream">` (omitted for `readOnly`), and
 * - The pre-built classic IIFE page script (`assets/scanner/page.js` or `page-readonly.js`), pinned by its exact SHA-256
 *   hash in the page's strict `Content-Security-Policy` meta tag (`connect-src 'none'`).
 *
 * Because the executable `<script>` never varies with embedded scan data, blank and pre-filled HTML files (and every
 * later self-saved copy generated in the browser) keep the exact same SHA-256 CSP hash, and zero bundling runs at CLI
 * runtime.
 *
 * @module scannerBuilder
 */

import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { gzipSync } from "node:zlib";

import { BUNDLED_GRAMMAR_LANGUAGES, isBundledCli } from "@live-documentation/engine/tooling/cliBundle";
import { writeFileAtomically } from "@live-documentation/engine/tooling/nodeHost";
import type { HistoryPackHead } from "@live-documentation/stored-form/history";

import { readExplorerManifest, resolveExplorerAssetsDir } from "./buildAssets";
import {
  escapeJsonForScript,
  type BundledMarkdownTreeNode,
  type EmbeddedScanMeta,
  type RelatedDocLink
} from "./staticExplorerData";

/** The id of the block carrying the scan's worker script, as the page's script reads it (`SCAN_WORKER_ELEMENT_ID`, `client/worker-block.ts`). */
const SCAN_WORKER_ELEMENT_ID = "live-docs-scan-worker";

/** Minimal pruned esbuild metafile shape written by `scripts/build-explorer-assets.mjs` for bundle-boundary verification. */
export interface ScannerBundleMetafile {
  inputs: Record<string, { bytes: number; imports: ReadonlyArray<{ path: string; kind: string; original?: string }> }>;
  outputs: Record<string, unknown>;
}

interface ManifestGrammarEntry {
  key: string;
  file: string;
  base64Sha256: string;
}

interface ExplorerAssetsManifest {
  version: number;
  grammars: readonly ManifestGrammarEntry[];
  scanner: {
    workerFile: string;
    workerBase64Sha256: string;
    blockHashes: Record<string, string>;
    pageFile: string;
    pageScriptHash: string;
    readOnlyPageFile: string;
    readOnlyScriptHash: string;
    metafileFile: string;
  };
}

interface ScannerMetafiles {
  worker: ScannerBundleMetafile;
  page: ScannerBundleMetafile;
  readOnlyPage: ScannerBundleMetafile;
}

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
  /** Optional one scene, prepared ahead with its past and its sound, to embed gzipped inside `#live-docs-scene`. The page then opens on it. */
  embedScene?: unknown;
  /**
   * When true, omits the scan worker and all tree-sitter WebAssembly grammar blocks to emit a smaller
   * read-only share HTML snapshot suitable for SharePoint/Teams. Requires `embedScan` or `embedScans`.
   */
  readOnly?: boolean;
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
  /** Number of language grammars inlined into the page, excluding the tree-sitter runtime. */
  grammarCount: number;
  /** Build-time bundle metafile of both scripts (or page only for `readOnly`), for verifying zero Node builtin imports in `packages/`. */
  metafile: ScannerBundleMetafile;
  /** Build-time bundle metafile of the page's own script alone, for what its thread compiles and starts. */
  pageMetafile: ScannerBundleMetafile;
  /** Base64-encoded SHA-256 of the packed worker script block, which the page's script carries and checks. */
  workerHash: string;
  /** Base64-encoded SHA-256 of every non-executable code block (worker, runtime and grammars), baked into the page's script. */
  blockHashes: Readonly<Record<string, string>>;
}

/**
 * The 9 canonical `.wasm` payloads carried in `assets/grammars/` (gzipped) and shared between the standalone
 * Node CLI (`nodeGrammars.ts`) and the single-file browser scanning page: the tree-sitter runtime plus the
 * 8 language grammars named by the readers (`readTree("<grammar>", ...)`).
 */
export const SCANNER_GRAMMARS: readonly string[] = [
  "web-tree-sitter.wasm",
  ...BUNDLED_GRAMMAR_LANGUAGES.map((grammar) => `tree-sitter-${grammar}.wasm`)
];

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

function sha256Base64Utf8(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("base64");
}

function mergedMetafile(page: ScannerBundleMetafile, worker: ScannerBundleMetafile): ScannerBundleMetafile {
  return { inputs: { ...worker.inputs, ...page.inputs }, outputs: { ...worker.outputs, ...page.outputs } };
}

const repairAssets = isBundledCli()
  ? "Reinstall the package or copy the entire dist/cli/ folder again."
  : 'Rebuild with "npm run build".';

/** Reads and validates the pre-built `assets/manifest.json` emitted by `scripts/build-explorer-assets.mjs`. */
async function readManifest(assetsDir: string): Promise<{ manifest: ExplorerAssetsManifest; generatorTag: string }> {
  const manifestPath = path.join(assetsDir, "manifest.json");
  const { text, generatorTag } = await readExplorerManifest(assetsDir);
  const parsed = JSON.parse(text) as Partial<ExplorerAssetsManifest>;
  if (parsed.version !== 1 || !Array.isArray(parsed.grammars) || !parsed.scanner) {
    throw new Error(`Unsupported or corrupt Explorer assets manifest at ${manifestPath}. ${repairAssets}`);
  }
  return { manifest: parsed as ExplorerAssetsManifest, generatorTag };
}

/** The non-executable data blocks for a blank or filled scanner, independent of the application bundle. */
export function scannerDataBlocks(
  { embedScan, embedScans, embedBundledDocs, embedHistory, embedScene, readOnly }: Pick<
    BuildScannerHtmlOptions,
    "embedScan" | "embedScans" | "embedBundledDocs" | "embedHistory" | "embedScene" | "readOnly"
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
  if (embedScene !== undefined) {
    lines.push(`  <script id="live-docs-scene" type="application/octet-stream">${gzipSync(JSON.stringify(embedScene), { level: 9 }).toString("base64")}</script>`);
  }
  return lines;
}

/**
 * Assembles the single self-contained HTML scanning page (or lightweight read-only share snapshot when `readOnly` is true)
 * from pre-built assets and writes it to `options.outputFile`.
 */
export async function buildScannerHtml(options: BuildScannerHtmlOptions): Promise<BuildScannerHtmlResult> {
  const { outputFile, embedScan, embedScans, readOnly = false, logger } = options;
  const hasEmbeddedScan = Boolean(embedScan || (embedScans && embedScans.scans.length > 0));
  if (readOnly && !hasEmbeddedScan) {
    throw new Error("buildScannerHtml: readOnly requires embedScan.");
  }
  const assetsDir = resolveExplorerAssetsDir("pack");
  const scannerDir = path.join(assetsDir, "scanner");
  const grammarsDir = path.join(assetsDir, "grammars");
  const resolvedOutput = path.resolve(outputFile);

  logger?.log(readOnly ? "Assembling lightweight read-only share HTML..." : "Assembling single-file browser scanner...");

  const { manifest, generatorTag } = await readManifest(assetsDir);
  const pageFile = readOnly ? manifest.scanner.readOnlyPageFile : manifest.scanner.pageFile;
  const expectedScriptHash = readOnly ? manifest.scanner.readOnlyScriptHash : manifest.scanner.pageScriptHash;

  const [css, explorerBody, script, rawMetafiles] = await Promise.all([
    fs.readFile(path.join(scannerDir, "styles.css"), "utf8"),
    fs.readFile(path.join(scannerDir, "body.html"), "utf8"),
    fs.readFile(path.join(scannerDir, pageFile), "utf8"),
    fs.readFile(path.join(scannerDir, manifest.scanner.metafileFile), "utf8")
  ]);

  const scriptHash = sha256Base64Utf8(script);
  if (scriptHash !== expectedScriptHash) {
    throw new Error(
      `Pre-built scanner script "${pageFile}" failed integrity check against ${path.join(assetsDir, "manifest.json")}. ${repairAssets}`
    );
  }
  const metafiles = JSON.parse(rawMetafiles) as ScannerMetafiles;

  let workerHash = "";
  let packedWorker = "";
  let grammarsHtml = "";
  let grammarCount = 0;
  let blockHashes: Record<string, string> = {};
  let pageMetafile: ScannerBundleMetafile;
  let metafile: ScannerBundleMetafile;

  if (readOnly) {
    pageMetafile = metafiles.readOnlyPage;
    metafile = metafiles.readOnlyPage;
  } else {
    const [workerGz, grammarTags] = await Promise.all([
      fs.readFile(path.join(scannerDir, manifest.scanner.workerFile)),
      Promise.all(
        manifest.grammars.map(async (entry) => {
          const gz = await fs.readFile(path.join(grammarsDir, entry.file));
          const packed = gz.toString("base64");
          if (sha256Base64Utf8(packed) !== entry.base64Sha256) {
            throw new Error(
              `Pre-built grammar "${entry.file}" failed integrity check against ${path.join(assetsDir, "manifest.json")}. ${repairAssets}`
            );
          }
          return `<script type="application/octet-stream" data-grammar="${entry.key}">${packed}</script>`;
        })
      )
    ]);
    packedWorker = workerGz.toString("base64");
    workerHash = sha256Base64Utf8(packedWorker);
    if (workerHash !== manifest.scanner.workerBase64Sha256) {
      throw new Error(
        `Pre-built scan worker "${manifest.scanner.workerFile}" failed integrity check against ${path.join(assetsDir, "manifest.json")}. ${repairAssets}`
      );
    }
    grammarsHtml = grammarTags.join("\n");
    grammarCount = manifest.grammars.filter(entry => entry.key !== "runtime").length;
    blockHashes = { ...manifest.scanner.blockHashes };
    pageMetafile = metafiles.page;
    metafile = mergedMetafile(metafiles.page, metafiles.worker);
  }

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
    `  ${generatorTag}`,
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
  await writeFileAtomically(resolvedOutput, html);
  const sizeBytes = Buffer.byteLength(html, "utf8");

  logger?.log(`Wrote ${resolvedOutput} (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB, ${grammarCount} grammars, sha256-${scriptHash})`);

  return {
    outputFile: resolvedOutput,
    sizeBytes,
    scriptHash,
    grammarCount,
    metafile,
    pageMetafile,
    workerHash,
    blockHashes
  };
}
