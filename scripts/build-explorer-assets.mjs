#!/usr/bin/env node
/**
 * Single build-time producer for all pre-built Explorer and single-file scanner assets.
 *
 * Emits into `packages/explorer/dist/assets/`:
 * - `explorer/static/` — minified classic IIFE `index.js` (no `.map`), `styles.css`, `styles/*.css`,
 *   and generated `styles/palette.css`
 * - `explorer/template.html` — shared HTML shell template
 * - `grammars/` — the 9 gzipped Tree-sitter WebAssembly files (`web-tree-sitter.wasm.gz` plus the
 *   8 language grammars, preferring `packages/engine/grammars/<name>/` over `@vscode/tree-sitter-wasm`)
 * - `scanner/` — inlined `styles.css`, extracted `body.html`, `worker.js.gz`, `page.js` (full
 *   scanner), `page-readonly.js` (read-only snapshot), and pruned `metafile.json`
 * - `manifest.json` — SHA-256 digests and filenames read by `buildAssets.ts`, `scannerBuilder.ts`,
 *   and bundled CLI identity fingerprinting (`cliBundle.ts`)
 *
 * Uses `esbuild` strictly at build time (never at CLI runtime). Wired into
 * `packages/explorer/package.json`'s `build` script right after `tsc` so `palette.js`,
 * `scannerBuilder.js`, and `cliBundle.js` are already compiled.
 */
import { build, transform } from "esbuild";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import * as fs from "node:fs/promises";
import { createRequire, isBuiltin } from "node:module";
import * as path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const explorerPackageRoot = path.join(repoRoot, "packages", "explorer");
const clientRoot = path.join(explorerPackageRoot, "src", "client");
const sharedRoot = path.join(explorerPackageRoot, "src", "shared");
const clientTsconfig = path.join(clientRoot, "tsconfig.json");
const requireFromHere = createRequire(import.meta.url);

/** Output directory for pre-built Explorer and scanner assets. */
export const EXPLORER_ASSETS_DIR = path.join(explorerPackageRoot, "dist", "assets");

const WORKER_BLOCK = "worker";
const GRAMMAR_BLOCK_PREFIX = "grammar:";

function loadCompiledHelpers() {
  const paletteFile = path.join(explorerPackageRoot, "dist", "client", "palette.js");
  const scannerBuilderFile = path.join(explorerPackageRoot, "dist", "shared", "scannerBuilder.js");
  const cliBundleFile = path.join(repoRoot, "packages", "engine", "dist", "tooling", "cliBundle.js");
  for (const required of [cliBundleFile, paletteFile, scannerBuilderFile]) {
    if (!existsSync(required)) {
      throw new Error(
        `Missing compiled helper ${path.relative(repoRoot, required)}. Run "npm run build" (or compile engine and explorer with tsc) before running build-explorer-assets.mjs.`
      );
    }
  }
  const { DEFAULT_PALETTE, PALETTES, paletteStylesheet } = requireFromHere(paletteFile);
  const { hasHtmlScriptEscapeHazard } = requireFromHere(scannerBuilderFile);
  const { BUNDLED_GRAMMAR_LANGUAGES } = requireFromHere(cliBundleFile);
  return { DEFAULT_PALETTE, PALETTES, paletteStylesheet, hasHtmlScriptEscapeHazard, BUNDLED_GRAMMAR_LANGUAGES };
}

function sha256Base64(data) {
  return createHash("sha256").update(data).digest("base64");
}

function sha256Hex(data) {
  return createHash("sha256").update(data).digest("hex");
}

function isInsideFolder(file, folder) {
  const rel = path.relative(path.join(repoRoot, folder), file);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

/** Rejects any Node builtin imported by repository source modules (`packages/`) in browser bundles. */
function zeroNodeBuiltinsPlugin() {
  return {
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
}

/** Keeps the input file list and repository-module imports without bloating `assets/` with third-party import edges. */
function pruneMetafile(metafile) {
  const inputs = {};
  for (const [input, info] of Object.entries(metafile.inputs)) {
    const normalized = input.replace(/\\/gu, "/");
    inputs[normalized] = {
      bytes: info.bytes,
      imports: normalized.startsWith("packages/")
        ? info.imports.map((imp) => ({
            path: imp.path,
            kind: imp.kind,
            ...(imp.original !== undefined ? { original: imp.original } : {})
          }))
        : []
    };
  }
  return { inputs, outputs: {} };
}

/** A script that runs beside the page, as text: the page makes a worker of it. */
async function bundleBeside(...entry) {
  const result = await build({
    entryPoints: [path.join(clientRoot, ...entry)],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: "es2022",
    minify: true,
    tsconfig: clientTsconfig,
    logLevel: "silent",
    loader: { ".ts": "ts" }
  });
  return result.outputFiles[0].text;
}

/** All scripts that run beside the page, by the names under which the client has them. */
async function bundleAllBeside() {
  const scripts = { LAYOUT_WORKER_SCRIPT: ["views", "localView", "layout-worker-entry.ts"], PLACER: ["scene", "placer.ts"], SKINS: ["scene", "skins.ts"], TUNER: ["scene", "sound", "tuner.ts"], STRIPS: ["scene", "sound", "strips.ts"] };
  // The two large ones are packed, and unpacked when first asked for (`codeOf` in client/worker-block.ts): every copy of a map carries them.
  const packed = new Set(["PLACER", "LAYOUT_WORKER_SCRIPT"]);
  return Object.fromEntries(await Promise.all(Object.entries(scripts).map(async ([name, entry]) => { const text = await bundleBeside(...entry); return [name, JSON.stringify(packed.has(name) ? gzipSync(Buffer.from(text, "utf8"), { level: 9 }).toString("base64") : text)]; })));
}

async function bundleExplorerClient(beside) {
  const result = await build({
    entryPoints: [path.join(clientRoot, "index.ts")],
    bundle: true,
    write: false,
    // Classic IIFE so a page opened directly over `file:` executes long enough to print its refusal message.
    format: "iife",
    sourcemap: false,
    minify: true,
    define: beside,
    platform: "browser",
    target: "es2022",
    tsconfig: clientTsconfig,
    logLevel: "silent",
    loader: { ".ts": "ts" }
  });
  return result.outputFiles[0].text;
}

async function bundleScannerScript(entry, hasHtmlScriptEscapeHazard, options = {}) {
  const { define = {}, inlineInHtml = false } = options;
  const result = await build({
    entryPoints: [path.join(clientRoot, entry)],
    bundle: true,
    write: false,
    metafile: true,
    minify: true,
    define,
    format: "iife",
    platform: "browser",
    target: "es2022",
    absWorkingDir: repoRoot,
    tsconfig: clientTsconfig,
    plugins: [zeroNodeBuiltinsPlugin()],
    logLevel: "silent"
  });
  const rawScript = result.outputFiles[0].text;
  // Where a page's script holds the beginning of an HTML comment, the parser may take the end of the script for its text.
  // Written with an escape it is the same string, pattern or template to JavaScript.
  const script = inlineInHtml ? rawScript.replace(/<\/(script)/giu, "<\\/$1").replace(/<!--/gu, "\\x3C!--") : rawScript;
  if (inlineInHtml && hasHtmlScriptEscapeHazard(script)) {
    throw new Error(`Bundled inline script "${entry}" contains an unsafe HTML5 script-escape sequence.`);
  }
  return { script, metafile: pruneMetafile(result.metafile) };
}

async function buildInlinedScannerStylesheet(defaultPaletteCss) {
  const parts = [defaultPaletteCss];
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
  // Every rule as it was written, without its comments and its spaces: every copy of a map carries them.
  const { code } = await transform(parts.join("\n"), { loader: "css", minifyWhitespace: true });
  return code.replace(/<\/(style)/giu, "<\\/$1");
}

function extractExplorerBodyMarkup(templateHtml) {
  const match = /<body\b[^>]*>([\s\S]*)<\/body>/iu.exec(templateHtml);
  if (!match) {
    throw new Error("Could not extract <body> content from packages/explorer/src/shared/template.html.");
  }
  return match[1]
    .replace(/<script\b[^>]*\bsrc\s*=\s*["'][^"']+["'][^>]*>\s*<\/script>/giu, "")
    .trim();
}

async function compressGrammars(languages) {
  const specs = [
    {
      key: "runtime",
      file: "web-tree-sitter.wasm.gz",
      source: requireFromHere.resolve("web-tree-sitter/web-tree-sitter.wasm")
    },
    ...languages.map((grammar) => {
      const own = path.join(repoRoot, "packages", "engine", "grammars", grammar, `tree-sitter-${grammar}.wasm`);
      return {
        key: grammar,
        file: `tree-sitter-${grammar}.wasm.gz`,
        source: existsSync(own) ? own : requireFromHere.resolve(`@vscode/tree-sitter-wasm/wasm/tree-sitter-${grammar}.wasm`)
      };
    })
  ];
  return Promise.all(
    specs.map(async (spec) => {
      const raw = await fs.readFile(spec.source);
      const gz = gzipSync(raw, { level: 9 });
      const base64 = gz.toString("base64");
      return {
        key: spec.key,
        file: spec.file,
        gz,
        base64Sha256: sha256Base64(Buffer.from(base64, "utf8"))
      };
    })
  );
}

/** Builds all pre-built Explorer and scanner assets into `outDir` (default: `packages/explorer/dist/assets`). */
export async function buildExplorerAssets(options = {}) {
  const outDir = options.outDir ?? EXPLORER_ASSETS_DIR;
  const { DEFAULT_PALETTE, PALETTES, paletteStylesheet, hasHtmlScriptEscapeHazard, BUNDLED_GRAMMAR_LANGUAGES } = loadCompiledHelpers();
  const defaultPaletteCss = paletteStylesheet(PALETTES[DEFAULT_PALETTE]);

  const beside = await bundleAllBeside();

  const [explorerIndexJs, worker, grammars, scannerCss, templateHtml, rawClientStylesCss] = await Promise.all([
    bundleExplorerClient(beside),
    bundleScannerScript("scan-worker-entry.ts", hasHtmlScriptEscapeHazard),
    compressGrammars(BUNDLED_GRAMMAR_LANGUAGES),
    buildInlinedScannerStylesheet(defaultPaletteCss),
    fs.readFile(path.join(sharedRoot, "template.html"), "utf8"),
    fs.readFile(path.join(clientRoot, "styles.css"), "utf8")
  ]);

  const workerGz = gzipSync(Buffer.from(worker.script, "utf8"), { level: 9 });
  const workerBase64Sha256 = sha256Base64(Buffer.from(workerGz.toString("base64"), "utf8"));

  const blockHashes = { [WORKER_BLOCK]: workerBase64Sha256 };
  for (const grammar of grammars) {
    blockHashes[`${GRAMMAR_BLOCK_PREFIX}${grammar.key}`] = grammar.base64Sha256;
  }

  const [page, readOnlyPage] = await Promise.all([
    bundleScannerScript("scanner-entry.ts", hasHtmlScriptEscapeHazard, {
      define: {
        SCAN_BLOCK_HASHES: JSON.stringify(blockHashes),
        ...beside
      },
      inlineInHtml: true
    }),
    bundleScannerScript("scanner-entry.ts", hasHtmlScriptEscapeHazard, {
      define: {
        SCAN_BLOCK_HASHES: "{}",
        ...beside
      },
      inlineInHtml: true
    })
  ]);

  const scannerBody = extractExplorerBodyMarkup(templateHtml);
  const pageScriptHash = sha256Base64(Buffer.from(page.script, "utf8"));
  const readOnlyScriptHash = sha256Base64(Buffer.from(readOnlyPage.script, "utf8"));

  const manifest = {
    version: 1,
    grammars: grammars.map(({ key, file, base64Sha256 }) => ({ key, file, base64Sha256 })),
    explorer: {
      scriptSha256: sha256Hex(Buffer.from(explorerIndexJs, "utf8")),
      templateSha256: sha256Hex(Buffer.from(templateHtml, "utf8"))
    },
    scanner: {
      workerFile: "worker.js.gz",
      workerBase64Sha256,
      blockHashes,
      pageFile: "page.js",
      pageScriptHash,
      readOnlyPageFile: "page-readonly.js",
      readOnlyScriptHash,
      stylesSha256: sha256Hex(Buffer.from(scannerCss, "utf8")),
      bodySha256: sha256Hex(Buffer.from(scannerBody, "utf8")),
      metafileFile: "metafile.json"
    }
  };

  const metafilePayload = JSON.stringify({
    worker: worker.metafile,
    page: page.metafile,
    readOnlyPage: readOnlyPage.metafile
  });

  // Stage into a sibling temporary directory and swap into place so a failed write never leaves partial assets.
  const parentDir = path.dirname(outDir);
  await fs.mkdir(parentDir, { recursive: true });
  const stageDir = await fs.mkdtemp(path.join(parentDir, ".assets-stage-"));
  try {
    const explorerStaticDir = path.join(stageDir, "explorer", "static");
    const explorerStylesDir = path.join(explorerStaticDir, "styles");
    const grammarsDir = path.join(stageDir, "grammars");
    const scannerDir = path.join(stageDir, "scanner");
    await Promise.all([
      fs.mkdir(explorerStylesDir, { recursive: true }),
      fs.mkdir(grammarsDir, { recursive: true }),
      fs.mkdir(scannerDir, { recursive: true })
    ]);

    const styleEntries = await fs.readdir(path.join(clientRoot, "styles"));
    await Promise.all([
      fs.writeFile(path.join(explorerStaticDir, "index.js"), explorerIndexJs, "utf8"),
      fs.writeFile(path.join(explorerStaticDir, "styles.css"), `@import url("./styles/palette.css");\n${rawClientStylesCss}`, "utf8"),
      fs.writeFile(path.join(explorerStylesDir, "palette.css"), defaultPaletteCss, "utf8"),
      ...styleEntries
        .filter((entry) => entry.endsWith(".css"))
        .map((entry) => fs.copyFile(path.join(clientRoot, "styles", entry), path.join(explorerStylesDir, entry))),
      fs.writeFile(path.join(stageDir, "explorer", "template.html"), templateHtml, "utf8"),
      ...grammars.map((grammar) => fs.writeFile(path.join(grammarsDir, grammar.file), grammar.gz)),
      fs.writeFile(path.join(scannerDir, "styles.css"), scannerCss, "utf8"),
      fs.writeFile(path.join(scannerDir, "body.html"), scannerBody, "utf8"),
      fs.writeFile(path.join(scannerDir, "worker.js.gz"), workerGz),
      fs.writeFile(path.join(scannerDir, "page.js"), page.script, "utf8"),
      fs.writeFile(path.join(scannerDir, "page-readonly.js"), readOnlyPage.script, "utf8"),
      fs.writeFile(path.join(scannerDir, "metafile.json"), metafilePayload, "utf8"),
      fs.writeFile(path.join(stageDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8")
    ]);

    // `fs.mkdtemp` creates `0o700`; restore `0o755` so global installs and shared CI copies are readable.
    await fs.chmod(stageDir, 0o755);
    await fs.rm(outDir, { recursive: true, force: true });
    await fs.rename(stageDir, outDir);
  } catch (error) {
    await fs.rm(stageDir, { recursive: true, force: true });
    throw error;
  }

  return { outDir, manifest };
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  buildExplorerAssets().catch((error) => {
    console.error(`build-explorer-assets failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
