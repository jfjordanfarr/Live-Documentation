/**
 * The Node host's provider of tree-sitter WebAssembly bytes ({@link GrammarHost}): reads the `web-tree-sitter` runtime
 * and each language's `.wasm` grammar from disk, preferring the engine's own patched build under
 * `packages/engine/grammars/<name>/` over `@vscode/tree-sitter-wasm`.
 *
 * @remarks
 * Written 2026-11-24 for Step 7 of the road to one engine for a page and a command line
 * (`docs/architecture/engine-and-hosts.md`, section 6). Keeps Node path resolution (`__dirname`, `require.resolve`)
 * and disk reads (`node:fs/promises`) completely out of `adapters/treeSitter.ts` and out of the browser scan bundle.
 *
 * @module
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

import { setGrammarHost } from "../live-docs/adapters/treeSitter";
import { bundledAssetsDir, isBundledCli } from "./cliBundle";
import { throwIfMachineFailure } from "./sourceText";
import type { GrammarHost } from "./workspaceFiles";

const VALID_GRAMMAR_NAME = /^[a-z0-9-]+$/u;

interface UnbundledGrammarPaths {
  ownGrammars: string;
  bundledGrammars: string;
  runtimeWasm: string;
}

let cachedUnbundledPaths: UnbundledGrammarPaths | undefined;

/** Resolves checkout / `node_modules` grammar locations lazily so the bundled CLI never invokes `require.resolve`. */
function unbundledGrammarPaths(): UnbundledGrammarPaths {
  if (cachedUnbundledPaths !== undefined) {
    return cachedUnbundledPaths;
  }
  // This module lies two folders down, in `src/tooling` or `dist/tooling`.
  const ownGrammars = path.resolve(__dirname, "..", "..", "grammars");
  const bundledGrammars = path.join(path.dirname(require.resolve("@vscode/tree-sitter-wasm/package.json")), "wasm");
  const runtimeWasm = require.resolve("web-tree-sitter/web-tree-sitter.wasm");
  cachedUnbundledPaths = { ownGrammars, bundledGrammars, runtimeWasm };
  return cachedUnbundledPaths;
}

async function readBundledGzippedWasm(fileName: string): Promise<Uint8Array> {
  const filePath = path.join(bundledAssetsDir("scan"), "grammars", fileName);
  const compressed = await fs.readFile(filePath);
  return gunzipSync(compressed);
}

/** Reads the `web-tree-sitter` runtime `.wasm` bytes from `assets/grammars/` when bundled, else from `node_modules`. */
async function readRuntimeBytes(): Promise<Uint8Array> {
  if (isBundledCli()) {
    return readBundledGzippedWasm("web-tree-sitter.wasm.gz");
  }
  return fs.readFile(unbundledGrammarPaths().runtimeWasm);
}

/**
 * Reads the engine's own grammar build when present, falling back to `@vscode/tree-sitter-wasm` (or inflating the
 * shared `assets/grammars/tree-sitter-<name>.wasm.gz` payload inside the compiled standalone CLI). A read of the
 * engine's own build that fails for a cause of the machine's (such as `EMFILE` or `EACCES`) throws rather than
 * silently loading an unpatched bundled grammar.
 */
async function readGrammarBytes(name: string): Promise<Uint8Array> {
  if (!VALID_GRAMMAR_NAME.test(name)) {
    throw new Error(`Invalid tree-sitter grammar name: ${name}`);
  }
  if (isBundledCli()) {
    return readBundledGzippedWasm(`tree-sitter-${name}.wasm.gz`);
  }
  const { ownGrammars, bundledGrammars } = unbundledGrammarPaths();
  const own = path.join(ownGrammars, name, `tree-sitter-${name}.wasm`);
  try {
    return await fs.readFile(own);
  } catch (error) {
    throwIfMachineFailure(error);
  }
  return fs.readFile(path.join(bundledGrammars, `tree-sitter-${name}.wasm`));
}

/** The Node disk {@link GrammarHost}: supplies `web-tree-sitter.wasm` and grammar `.wasm` files as bytes. */
export const NODE_GRAMMAR_HOST: GrammarHost = {
  runtime: readRuntimeBytes,
  grammar: readGrammarBytes
};

/** Registers {@link NODE_GRAMMAR_HOST} as the active tree-sitter grammar host for the current Node process. */
export function registerNodeGrammars(): void {
  setGrammarHost(NODE_GRAMMAR_HOST);
}
