#!/usr/bin/env node
/**
 * Compiles the 5-verb `live-documentation` CLI entrypoint (`scripts/live-documentation/bin.ts`)
 * into a Node CommonJS executable (`dist/cli/live-documentation.cjs`) that runs from a built checkout
 * without `tsx` at runtime.
 *
 * Workspace packages (`@live-documentation/*`) and heavy runtime dependencies (`esbuild`, `lz-string`,
 * `web-tree-sitter`, `typescript`) remain external so `@live-documentation/explorer` preserves its exact
 * package `__dirname` when locating `src/client/`, `template.html`, and Tree-sitter WASM grammars.
 */
import { build } from "esbuild";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

/** Entry point for the 5-verb CLI binary. */
export const CLI_ENTRY = path.join(repoRoot, "scripts", "live-documentation", "bin.ts");

/** Compiled executable output path referenced by root `package.json` `"bin"`. */
export const CLI_OUTFILE = path.join(repoRoot, "dist", "cli", "live-documentation.cjs");

/** Runtime dependencies kept external so workspace package paths and native loaders stay intact. */
export const CLI_EXTERNAL = [
  "@live-documentation/stored-form",
  "@live-documentation/stored-form/*",
  "@live-documentation/engine",
  "@live-documentation/engine/*",
  "@live-documentation/generator",
  "@live-documentation/generator/*",
  "@live-documentation/explorer",
  "@live-documentation/explorer/*",
  "esbuild",
  "lz-string",
  "web-tree-sitter",
  "typescript"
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

/** Compiles `entry` into `outfile` with executable permissions (`0o755`). */
export async function buildCliBinary(options = {}) {
  const entry = options.entry ?? CLI_ENTRY;
  const outfile = options.outfile ?? CLI_OUTFILE;
  const packageVersions = await readPackageVersions();
  await fs.mkdir(path.dirname(outfile), { recursive: true });
  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node26",
    sourcemap: true,
    define: {
      __LIVE_DOCS_CLI_BUNDLE__: "true",
      __LIVE_DOCS_PACKAGE_VERSIONS__: JSON.stringify(packageVersions)
    },
    tsconfig: path.join(repoRoot, "tsconfig.base.json"),
    external: CLI_EXTERNAL,
    logLevel: "warning"
  });
  await fs.chmod(outfile, 0o755);
  return { entry, outfile };
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  buildCliBinary().catch((error) => {
    console.error(`build-cli failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
