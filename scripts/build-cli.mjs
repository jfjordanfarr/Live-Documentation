#!/usr/bin/env node
/**
 * Compiles the standalone 5-verb `live-documentation` CLI folder (`dist/cli/`):
 * `live-documentation.cjs` (all workspace packages and pure-JS runtime dependencies bundled)
 * beside its sibling `assets/` directory copied from `packages/explorer/dist/assets/`.
 *
 * The resulting `dist/cli/` folder runs anywhere with Node 26 alone—zero `tsx` and zero
 * `node_modules/`. Keep `live-documentation.cjs` and `assets/` together when copying.
 * Browser-only packages (`three`, `jszip`, `d3-force-3d`), `esbuild`, `tsx`, and
 * `@vscode/tree-sitter-wasm` are verified absent from the compiled CLI bundle.
 */
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import * as fs from "node:fs/promises";
import { createRequire, isBuiltin } from "node:module";
import * as path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const requireFromHere = createRequire(import.meta.url);

/** Entry point for the 5-verb CLI binary. */
export const CLI_ENTRY = path.join(repoRoot, "scripts", "live-documentation", "bin.ts");

/** Compiled executable output path referenced by root `package.json` `"bin"`. */
export const CLI_OUTFILE = path.join(repoRoot, "dist", "cli", "live-documentation.cjs");

/** Pre-built Explorer/scanner/grammar assets produced by `scripts/build-explorer-assets.mjs`. */
export const SOURCE_ASSETS_DIR = path.join(repoRoot, "packages", "explorer", "dist", "assets");

/** Unbundled-only `require.resolve` specifiers guarded behind `!isBundledCli()` (never executed in the bundle). */
export const CLI_EXTERNAL = [
  "tsx",
  "@vscode/tree-sitter-wasm/package.json",
  "web-tree-sitter/web-tree-sitter.wasm"
];

/** Packages that must never be bundled into `live-documentation.cjs`. */
const FORBIDDEN_CLI_PACKAGES = [
  "esbuild",
  "three",
  "jszip",
  "d3-force-3d",
  "tsx",
  "@vscode/tree-sitter-wasm"
];

async function readPackageVersions() {
  const names = ["engine", "generator", "explorer", "stored-form"];
  const entries = await Promise.all(
    names.map(async (name) => {
      const raw = await fs.readFile(path.join(repoRoot, "packages", name, "package.json"), "utf8");
      const { version } = JSON.parse(raw);
      return [name, version];
    })
  );
  return Object.fromEntries(entries);
}

function assertCleanBundle(metafile) {
  const forbiddenHits = [];
  for (const input of Object.keys(metafile.inputs)) {
    const normalized = input.replace(/\\/gu, "/");
    for (const pkg of FORBIDDEN_CLI_PACKAGES) {
      if (normalized.includes(`node_modules/${pkg}/`)) {
        forbiddenHits.push(`${pkg} (${normalized})`);
      }
    }
  }
  if (forbiddenHits.length > 0) {
    throw new Error(`CLI bundle unexpectedly included forbidden package(s): ${forbiddenHits.slice(0, 10).join(", ")}`);
  }

  const unexpectedExternals = [];
  for (const output of Object.values(metafile.outputs)) {
    for (const imp of output.imports) {
      if (!imp.external) continue;
      if (isBuiltin(imp.path)) continue;
      if (imp.kind === "require-resolve" && CLI_EXTERNAL.includes(imp.path)) continue;
      unexpectedExternals.push(`${imp.path} (${imp.kind})`);
    }
  }
  if (unexpectedExternals.length > 0) {
    throw new Error(`CLI bundle left unexpected external dependency import(s): ${[...new Set(unexpectedExternals)].join(", ")}`);
  }
}

/** What stands in the bundle where the digests of {@link nameReadingCode} go. */
const READING_CODE_SEATS = { summary: "summary-code-goes-here".padEnd(64, "."), sequence: "sequence-code-goes-here".padEnd(64, ".") };

/**
 * Writes into the bundle which code reads a folder (`bundledReadingCode` of `cliBundle.ts`): a digest of the files of the
 * three packages that do, by the rule the checkout itself goes by, of the packages of others that came along, and of the
 * grammars. The Explorer and the commands' own words are in the bundle and not in the digest.
 */
async function nameReadingCode(outfile, inputs, assetsDir) {
  const { keysTheLens, readsSummaries } = requireFromHere("../packages/generator/dist/history/generatorIdentity.js");
  const others = inputs.filter((input) => input.includes("node_modules/"));
  const grammarsDir = path.join(assetsDir, "grammars");
  const grammars = (await fs.readdir(grammarsDir)).sort().map((name) => path.join(grammarsDir, name));
  let text = await fs.readFile(outfile, "utf8");
  for (const [part, counts] of [["summary", keysTheLens], ["sequence", readsSummaries]]) {
    const hash = createHash("sha256");
    for (const file of [...inputs.filter((input) => counts(input)), ...others].sort()) {
      hash.update(`${file}\0`).update(await fs.readFile(path.resolve(repoRoot, file)));
    }
    for (const file of grammars) {
      hash.update(`${path.basename(file)}\0`).update(await fs.readFile(file));
    }
    if (text.split(READING_CODE_SEATS[part]).length !== 2) {
      throw new Error(`The bundle has not exactly one seat for the digest of its ${part} code.`);
    }
    text = text.replace(READING_CODE_SEATS[part], hash.digest("hex"));
  }
  await fs.writeFile(outfile, text);
}

/** Compiles `entry` into `outfile` (`0o755`) and copies pre-built `assets/` beside it. */
export async function buildCliBinary(options = {}) {
  const entry = options.entry ?? CLI_ENTRY;
  const outfile = options.outfile ?? CLI_OUTFILE;
  const sourceAssetsDir = options.assetsDir ?? SOURCE_ASSETS_DIR;
  const outDir = path.dirname(outfile);
  const targetAssetsDir = path.join(outDir, "assets");

  if (!existsSync(path.join(sourceAssetsDir, "manifest.json"))) {
    throw new Error(
      `Pre-built Explorer assets are missing at ${sourceAssetsDir}. Run "npm run build -w packages/explorer" before running scripts/build-cli.mjs.`
    );
  }

  const packageVersions = await readPackageVersions();
  // Resolve the bare `web-tree-sitter` specifier via Node's CJS `"require"` condition (`web-tree-sitter.cjs`)
  // so esbuild does not pick the ESM entry whose `createRequire(import.meta.url)` becomes `undefined` in CJS.
  // Use an exact-match plugin rather than `alias` so `web-tree-sitter/web-tree-sitter.wasm` is not rewritten.
  const webTreeSitterCjs = requireFromHere.resolve("web-tree-sitter");
  const webTreeSitterCjsPlugin = {
    name: "web-tree-sitter-cjs",
    setup(builder) {
      builder.onResolve({ filter: /^web-tree-sitter$/ }, () => ({ path: webTreeSitterCjs }));
      // TypeScript's `tryEnableSourceMapsForHost()` probes `require("source-map-support").install()` inside a
      // `try/catch`. Intercept it solely for `node_modules/typescript/` so the bundle contains zero external
      // non-builtin `require()` calls and cannot load a stray package from a scanned directory's ancestors.
      builder.onResolve({ filter: /^source-map-support$/ }, (args) => {
        if (args.importer.replace(/\\/gu, "/").includes("node_modules/typescript/")) {
          return { path: "source-map-support", namespace: "absent-optional" };
        }
        return undefined;
      });
      builder.onLoad({ filter: /.*/, namespace: "absent-optional" }, () => ({
        contents: "throw Object.assign(new Error(\"Cannot find module 'source-map-support'\"), { code: 'MODULE_NOT_FOUND' });",
        loader: "js"
      }));
    }
  };

  await fs.mkdir(outDir, { recursive: true });
  const result = await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    minify: true,
    metafile: true,
    platform: "node",
    format: "cjs",
    target: "node26",
    sourcemap: false,
    absWorkingDir: repoRoot,
    plugins: [webTreeSitterCjsPlugin],
    define: {
      __LIVE_DOCS_CLI_BUNDLE__: "true",
      __LIVE_DOCS_PACKAGE_VERSIONS__: JSON.stringify(packageVersions),
      __LIVE_DOCS_READING_CODE__: JSON.stringify(READING_CODE_SEATS)
    },
    tsconfig: path.join(repoRoot, "tsconfig.base.json"),
    external: CLI_EXTERNAL,
    logLevel: "warning"
  });

  assertCleanBundle(result.metafile);
  await nameReadingCode(outfile, Object.keys(result.metafile.inputs), sourceAssetsDir);
  await fs.rm(`${outfile}.map`, { force: true });
  await fs.chmod(outfile, 0o755);

  await fs.rm(targetAssetsDir, { recursive: true, force: true });
  await fs.cp(sourceAssetsDir, targetAssetsDir, { recursive: true });
  await fs.chmod(targetAssetsDir, 0o755);

  return { entry, outfile, assetsDir: targetAssetsDir, metafile: result.metafile };
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  buildCliBinary().catch((error) => {
    console.error(`build-cli failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
