/**
 * The blocks of code the scanning page carries and does not run itself, checked before they are run: the scan's worker
 * script, and the grammars the worker compiles.
 *
 * @remarks
 * The page's policy vouches for its one executable script by hash; a worker made from a `blob:` it allows by its
 * source alone, and a grammar's WebAssembly by `'wasm-unsafe-eval'`, whatever its bytes. So each such block is run only
 * when it is the block the page was built with: the page's own script carries every block's SHA-256, put there by the
 * build (`scannerBuilder.ts`), and hands them here at its start ({@link vouchForBlocks}); a block that does not match
 * its hash, or is missing, is refused in words ({@link BlockRefusedError}). What runs as the worker, and what it
 * compiles, is then exactly what the build made, as the page's own script is (2026-12-04, when the engine moved out of
 * the page's script into the worker's block, `scan-worker-entry.ts`).
 *
 * Each block is gzipped and written in base64, as the grammars always were: text no HTML parser reads differently
 * from how it was written, where a script's own text could hold `<!--` and `<script`, which put the parser in a state in
 * which a block swallows the page's script after it (an independent review, 2026-12-04).
 *
 * @module worker-block
 */
import { sha256 } from "@live-documentation/stored-form";

/** The id of the block that carries the scan's worker script. */
export const SCAN_WORKER_ELEMENT_ID = "live-docs-scan-worker";

/** The hash-table key for the worker's block; grammar blocks live in a separate `grammar:` namespace. */
export const WORKER_BLOCK = "worker";

/** Namespace prefix for WebAssembly grammar blocks so grammar keys can never collide with {@link WORKER_BLOCK}. */
export const GRAMMAR_BLOCK_PREFIX = "grammar:";

/** Hash-table key for a tree-sitter WebAssembly grammar block (`"runtime"` or language grammar name). */
export function grammarBlockKey(name: string): string {
  return `${GRAMMAR_BLOCK_PREFIX}${name}`;
}

/** What a person is told when a block is not the one this page was built with. */
export const BLOCK_REFUSED = "This page's scanner is not the one it was built with, so it will not run it. Open a copy of the page as it was made.";

/** Distinct refusal error thrown when any worker or WebAssembly grammar block fails its built-in SHA-256 check. */
export class BlockRefusedError extends Error {
  constructor(message = BLOCK_REFUSED) {
    super(message);
    this.name = "BlockRefusedError";
  }
}

let built: ReadonlyMap<string, string> = new Map();

/** The hashes of the page's blocks, as its build wrote them into its script: called once, at its start. */
export function vouchForBlocks(hashes: Readonly<Record<string, string>>): void {
  built = new Map(Object.entries(hashes));
}

/** The base64 SHA-256 of a text's UTF-8 bytes, as the build writes it (works without `crypto.subtle`). */
export async function sha256Base64(text: string): Promise<string> {
  const digest = await sha256(new TextEncoder().encode(text));
  let binary = "";
  for (const byte of digest) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** A block's text, when it is the block named `name` the page was built with; otherwise throws {@link BlockRefusedError}. */
export async function checkedBlock(name: string, text: string | null | undefined): Promise<string> {
  const expected = built.get(name);
  if (!expected || !text || (await sha256Base64(text)) !== expected) throw new BlockRefusedError();
  return text;
}

/** The bytes a block holds: its base64 decoded and ungzipped. */
export async function unpackedBlock(text: string): Promise<Uint8Array> {
  const binary = atob(text);
  const packed = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) packed[i] = binary.charCodeAt(i);
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The code of a script that runs beside the page, whether the build wrote it as text or packed it (gzip, in base64). */
export async function codeOf(script: string): Promise<string> {
  return script.startsWith("H4sI") ? new TextDecoder().decode(await unpackedBlock(script)) : script;
}

/** Selector for a tree-sitter WebAssembly grammar block element, safe in both browser and test runtimes. */
export function grammarBlockSelector(name: string): string {
  const escaped =
    typeof CSS !== "undefined" && typeof CSS.escape === "function"
      ? CSS.escape(name)
      : name.replace(/\\/gu, "\\\\").replace(/"/gu, '\\"');
  return `script[type="application/octet-stream"][data-grammar="${escaped}"]`;
}

/**
 * Verifies every vouched block in `doc` (the worker block and every vouched WebAssembly grammar block) before a scan
 * starts, without decompressing any grammar. Throws {@link BlockRefusedError} if any block is missing or modified.
 */
export async function verifyAllBlocks(doc: Pick<Document, "getElementById" | "querySelector"> = document): Promise<string> {
  const workerText = await checkedBlock(WORKER_BLOCK, doc.getElementById(SCAN_WORKER_ELEMENT_ID)?.textContent);
  for (const key of built.keys()) {
    if (!key.startsWith(GRAMMAR_BLOCK_PREFIX)) continue;
    const grammarName = key.slice(GRAMMAR_BLOCK_PREFIX.length);
    const node = doc.querySelector(grammarBlockSelector(grammarName));
    await checkedBlock(key, node?.textContent);
  }
  return workerText;
}

/**
 * Verifies the worker block and every vouched grammar block carried in the page, then unpacks and returns the worker's
 * JavaScript source; refuses with {@link BlockRefusedError} if any block is missing or altered.
 */
export async function verifiedWorkerScript(doc: Pick<Document, "getElementById" | "querySelector"> = document): Promise<string> {
  const text = await verifyAllBlocks(doc);
  return new TextDecoder().decode(await unpackedBlock(text));
}
