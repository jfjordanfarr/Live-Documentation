#!/usr/bin/env node
// Builds the scanning page of the standing check that the engine runs in a browser page: the engine and generator core
// as they stand, bundled by esbuild for a browser with ZERO Node stand-ins (Step 9 of
// `.mdmd/layer-3/engine-and-hosts.mdmd.md`), the grammars the readers load inlined as gzip in base64 keyed by
// `data-grammar`, and one inline script admitted by its hash. The page is test scaffolding, opened from disk by
// `tests/e2e/page-scan.spec.ts`; nothing here is the product.
//
//   node tests/page-scan/build-page.mjs --out <folder>      writes page.html and inputs.json there
//
// `npm run e2e:bundles` runs it into `dist/page-scan`. `bundleScanner` is also the first level of the check, which
// needs no browser (`node-needs.test.ts`): the bundle must build, and esbuild's own account of it (its metafile) says
// which modules of the engine it holds and which of Node's modules each imports.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire, isBuiltin } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const here = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(here, "..", "..");

/**
 * The stand-in that answers in the page for each of Node's modules the scan's path still imports. A module of the
 * engine or the generator that imports any other of Node's modules stops the build, naming both: that is a new
 * dependence on Node, to be given a stand-in and listed. A package from `node_modules` may import others (TypeScript
 * does, for its command line's file system, which `createSourceFile` never touches); they are left unresolved, so
 * that a call of one throws in the page, and `node-needs.json` lists them.
 */
export const STAND_INS = {};

/** Node's own resolution of a package's file, as the rest of the build finds its packages: a worktree has no `node_modules` of its own. */
const resolvePackage = createRequire(import.meta.url).resolve;

/**
 * The `.wasm` files the readers load, as absolute paths: the tree-sitter runtime and the grammars the readers name
 * (`readTree("<grammar>", …)`), each the engine's own build under `packages/engine/grammars/<grammar>/` where there is
 * one (PowerShell's and C#'s), as the Node host prefers it, and otherwise the bundled one. The page inflates each into
 * `PAGE_GRAMMARS` by its `data-grammar` key (`"runtime"` or `<grammar>`). The packages' files are found by Node's
 * resolution; until 2026-11-30 they were read from a `node_modules` under the checkout, which a git worktree does not
 * have, and the suite's bundles could not be built there.
 */
export const GRAMMARS = [
  resolvePackage("web-tree-sitter/web-tree-sitter.wasm"),
  ...["powershell", "c-sharp", "cpp", "go", "java", "python", "ruby", "rust"].map((grammar) => {
    const own = path.join(REPO, "packages/engine/grammars", grammar, `tree-sitter-${grammar}.wasm`);
    return fs.existsSync(own) ? own : resolvePackage(`@vscode/tree-sitter-wasm/wasm/tree-sitter-${grammar}.wasm`);
  })
];

/** A file's path from the repository's root, with forward slashes, as `inputs.json` names the files a page was built from. */
const fromRepo = (file) => path.relative(REPO, file).split(path.sep).join("/");

const grammarKey = (file) => /tree-sitter-([^/\\]+)\.wasm$/u.exec(file)?.[1] ?? "runtime";

const standIn = (name) => path.join(here, "stand-ins", name);
const inside = (file, folder) => !path.relative(path.join(REPO, folder), file).startsWith("..");

/** The plugin that puts the stand-ins in place of Node's modules, and refuses a new dependence on Node. */
const standIns = {
  name: "stand-ins",
  setup(builder) {
    builder.onResolve({ filter: /.*/ }, (args) => {
      if (!isBuiltin(args.path)) return undefined;
      const name = args.path.replace(/^node:/u, "");
      if (STAND_INS[name]) return { path: standIn(STAND_INS[name]) };
      if (inside(args.importer, "packages")) {
        return { errors: [{ text: `${path.relative(REPO, args.importer)} imports ${args.path}, which the scanning page has no stand-in for: write one in tests/page-scan/stand-ins, name it in STAND_INS, and list it in tests/page-scan/node-needs.json` }] };
      }
      return { path: args.path, external: true };
    });
  }
};

/** The bundle of the page's script, built in memory: its text and esbuild's metafile. */
export async function bundleScanner({ minify = true } = {}) {
  const result = await build({
    entryPoints: [path.join(here, "page-entry.mjs")],
    bundle: true,
    write: false,
    metafile: true,
    minify,
    format: "iife",
    platform: "browser",
    target: "es2022",
    absWorkingDir: REPO,
    plugins: [standIns],
    logLevel: "silent"
  });
  return { script: result.outputFiles[0].text, metafile: result.metafile };
}

/**
 * The files a bundle was built from, repository-relative, each with the digest of its bytes, to tell a page built
 * from other sources. Esbuild also names inputs that are no file (`(disabled):source-map-support`, a module a
 * package's `browser` field turns off), which are left out.
 */
export function bundleInputs(metafile) {
  return Object.fromEntries(Object.keys(metafile.inputs).filter((input) => !/^\([a-z-]+\):/u.test(input)).sort().map((input) => [input, createHash("sha256").update(fs.readFileSync(path.join(REPO, input))).digest("hex")]));
}

/** Writes `page.html` and `inputs.json` into `out`; returns the page's path. */
export async function buildScanPage(out) {
  const { script, metafile } = await bundleScanner();
  const blocks = GRAMMARS.map((file) => {
    const packed = gzipSync(fs.readFileSync(file), { level: 9 }).toString("base64");
    return `<script type="application/octet-stream" data-grammar="${grammarKey(file)}">${packed}</script>`;
  }).join("\n");
  const hash = createHash("sha256").update(script).digest("base64");
  const policy = `default-src 'none'; script-src 'sha256-${hash}' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<title>Scanning page</title>
<style>body{font:14px system-ui;margin:16px}#log{white-space:pre-wrap;font:12px monospace}</style>
</head><body>
<p><label>Choose a folder to scan: <input id="folder" type="file" webkitdirectory></label></p>
<pre id="log"></pre>
${blocks}
<script>${script}</script>
</body></html>
`;
  fs.mkdirSync(out, { recursive: true });
  const page = path.join(out, "page.html");
  fs.writeFileSync(page, html);
  fs.writeFileSync(path.join(out, "inputs.json"), `${JSON.stringify({ grammars: Object.fromEntries(GRAMMARS.map((file) => [fromRepo(file), createHash("sha256").update(fs.readFileSync(file)).digest("hex")])), script: bundleInputs(metafile) }, null, 2)}\n`);
  return page;
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const flag = process.argv.indexOf("--out");
  if (flag === -1 || !process.argv[flag + 1]) {
    console.error("Usage: node tests/page-scan/build-page.mjs --out <folder>");
    process.exit(2);
  }
  try {
    console.log(`Wrote ${path.relative(REPO, await buildScanPage(path.resolve(process.argv[flag + 1])))}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
