/**
 * Builds the single self-contained HTML scanning page (blank or pre-filled with a stored-form scan).
 *
 * @remarks
 * Combines:
 * - Explorer's `template.html` body markup (single source of truth; zero duplicated markup),
 * - Explorer's palette stylesheet + `styles.css` (with `@import`s inlined in exact cascade order) + `styles/scanner.css`,
 * - All 9 tree-sitter WebAssembly payloads (runtime + PowerShell + 7 bundled language grammars) gzipped and base64-encoded
 *   inside non-executable `<script type="application/octet-stream" data-grammar="...">` blocks,
 * - Non-executable `#live-docs-stored-scan` and `#live-docs-scan-meta` data blocks (empty for a blank scanner, populated
 *   when `embedScan` is supplied), and
 * - One IIFE browser bundle of `client/scanner-entry.ts` built by esbuild with ZERO Node builtins under `packages/`,
 *   pinned by its exact SHA-256 hash in the page's strict `Content-Security-Policy` meta tag (`connect-src 'none'`).
 *
 * Because the executable `<script>` never varies with embedded scan data, blank and pre-filled HTML files (and every
 * later self-saved copy generated in the browser) keep the exact same SHA-256 CSP hash.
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

import { DEFAULT_PALETTE, PALETTES, paletteStylesheet } from "../client/palette";

/** Metadata embedded alongside a stored-form scan inside `#live-docs-scan-meta`. */
export interface ScannerEmbeddedMeta {
  /** Display name of the scanned folder. */
  folderName?: string;
  /** ISO timestamp when the scan was performed. */
  scannedAt?: string;
  /** Whether the leave-out list matched names without case. */
  ignoreCase?: boolean;
  /** Scanner identity recorded in the stored-form head. */
  scanner?: string;
  /** Provenance label: `"scanned"` or `"saved"`. */
  source?: "scanned" | "saved";
}

/** Options controlling {@link buildScannerHtml}. */
export interface BuildScannerHtmlOptions {
  /** Path of the output `.html` file to write. */
  outputFile: string;
  /** Optional stored-form `.fpk` bytes and metadata to embed directly (pre-filled single-file HTML). */
  embedScan?: { bytes: Uint8Array; meta: ScannerEmbeddedMeta };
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
  /** esbuild metafile for verifying zero Node builtin imports in `packages/`. */
  metafile: Metafile;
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
export function scannerCspForHash(scriptHash: string): string {
  return `default-src 'none'; script-src 'sha256-${scriptHash}' 'wasm-unsafe-eval'; worker-src blob:; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'`;
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;");
}

function escapeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/<\//gu, "<\\/")
    .replace(/<!--/gu, "<\\!--")
    .replace(/\u2028/gu, "\\u2028")
    .replace(/\u2029/gu, "\\u2029");
}

function isInsideFolder(file: string, folder: string): boolean {
  const rel = path.relative(path.join(repoRoot, folder), file);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

/**
 * Bundles `packages/explorer/src/client/scanner-entry.ts` as a browser IIFE with zero Node stand-ins: any module
 * under `packages/` importing a Node builtin fails the build immediately.
 */
async function bundleScannerScript(minify: boolean): Promise<{ script: string; metafile: Metafile }> {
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
    entryPoints: [path.join(clientRoot, "scanner-entry.ts")],
    bundle: true,
    write: false,
    metafile: true,
    minify,
    format: "iife",
    platform: "browser",
    target: "es2022",
    absWorkingDir: repoRoot,
    tsconfig: path.join(clientRoot, "tsconfig.json"),
    plugins: [zeroNodeBuiltins],
    logLevel: "silent"
  });

  const rawScript = result.outputFiles[0].text;
  // Prevent any literal `</script` sequence inside string literals from prematurely terminating the HTML <script> tag.
  const safeScript = rawScript.replace(/<\/(script)/giu, "<\\/$1");
  return { script: safeScript, metafile: result.metafile };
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
async function buildGrammarBlocks(): Promise<{ html: string; count: number }> {
  const blocks = await Promise.all(
    SCANNER_GRAMMARS.map(async (file) => {
      const bytes = await fs.readFile(file);
      const packed = gzipSync(bytes, { level: 9 }).toString("base64");
      return `<script type="application/octet-stream" data-grammar="${grammarKeyOf(file)}">${packed}</script>`;
    })
  );
  return { html: blocks.join("\n"), count: blocks.length };
}

/**
 * Builds the single self-contained HTML scanning page and writes it to `options.outputFile`.
 */
export async function buildScannerHtml(options: BuildScannerHtmlOptions): Promise<BuildScannerHtmlResult> {
  const { outputFile, embedScan, minify = true, logger } = options;
  const resolvedOutput = path.resolve(outputFile);

  logger?.log("Bundling single-file browser scanner...");
  const [{ script, metafile }, css, explorerBody, grammars] = await Promise.all([
    bundleScannerScript(minify),
    buildInlinedStylesheet(),
    extractExplorerBodyMarkup(),
    buildGrammarBlocks()
  ]);

  const scriptHash = createHash("sha256").update(script, "utf8").digest("base64");
  const csp = scannerCspForHash(scriptHash);

  const embeddedScanBase64 = embedScan ? Buffer.from(embedScan.bytes).toString("base64") : "";
  const embeddedMetaJson = embedScan
    ? escapeJsonForScript({ source: "saved", ...embedScan.meta })
    : "";
  const title = embedScan?.meta.folderName
    ? `${embedScan.meta.folderName} \u2014 Live Documentation`
    : "Live Documentation";

  const html = [
    "<!DOCTYPE html>",
    "<html lang=\"en\">",
    "<head>",
    "  <meta charset=\"UTF-8\" />",
    `  <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
    "  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />",
    `  <title>${escapeHtmlText(title)}</title>`,
    `  <style>${css}</style>`,
    "</head>",
    "<body data-scanner-page=\"true\" data-scanner-mode=\"shell\">",
    "  <div id=\"scanner-shell\" class=\"scanner-shell\"></div>",
    explorerBody,
    `  <script id="live-docs-stored-scan" type="application/octet-stream">${embeddedScanBase64}</script>`,
    `  <script id="live-docs-scan-meta" type="application/json">${embeddedMetaJson}</script>`,
    grammars.html,
    `  <script>${script}</script>`,
    "</body>",
    "</html>",
    ""
  ].join("\n");

  await fs.mkdir(path.dirname(resolvedOutput), { recursive: true });
  await fs.writeFile(resolvedOutput, html, "utf8");
  const sizeBytes = Buffer.byteLength(html, "utf8");

  logger?.log(`Wrote ${resolvedOutput} (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB, ${grammars.count} grammars, sha256-${scriptHash})`);

  return {
    outputFile: resolvedOutput,
    sizeBytes,
    scriptHash,
    grammarCount: grammars.count,
    metafile
  };
}
