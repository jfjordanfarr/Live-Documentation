/**
 * The blocks of code the scanning page carries and does not run itself, checked before they are run: the scan's worker
 * script, and the grammars the worker compiles.
 *
 * @remarks
 * The page's policy vouches for its one executable script by hash; a worker made from a `blob:` it allows by its
 * source alone, and a grammar's WebAssembly by `'wasm-unsafe-eval'`, whatever its bytes. So each such block is run only
 * when it is the block the page was built with: the page's own script carries every block's SHA-256, put there by the
 * build (`scannerBuilder.ts`), and hands them here at its start ({@link vouchForBlocks}); a block that does not match
 * its hash, or is missing, is refused in words. What runs as the worker, and what it compiles, is then exactly what the
 * build made, as the page's own script is (2026-12-04, when the engine moved out of the page's script into the worker's
 * block, `scan-worker-entry.ts`).
 *
 * Each block is gzipped and written in base64, as the grammars always were: text no HTML parser reads differently
 * from how it was written, where a script's own text could hold `<!--` and `<script`, which put the parser in a state in
 * which a block swallows the page's script after it (an independent review, 2026-12-04).
 *
 * @module worker-block
 */

/** The id of the block that carries the scan's worker script. */
export const SCAN_WORKER_ELEMENT_ID = "live-docs-scan-worker";

/** The name of the worker's block among the blocks' hashes; a grammar's is its grammar's name (`runtime` for tree-sitter's). */
export const WORKER_BLOCK = "worker";

/** What a person is told when a block is not the one this page was built with. */
export const BLOCK_REFUSED = "This page's scanner is not the one it was built with, so it will not run it. Open a copy of the page as it was made.";

let built: Readonly<Record<string, string>> = {};

/** The hashes of the page's blocks, as its build wrote them into its script: called once, at its start. */
export function vouchForBlocks(hashes: Readonly<Record<string, string>>): void {
  built = hashes;
}

/** The base64 SHA-256 of a text's UTF-8 bytes, as the build writes it. */
export async function sha256Base64(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  let binary = "";
  for (const byte of digest) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** A block's text, when it is the block named `name` the page was built with; otherwise a refusal. */
export async function checkedBlock(name: string, text: string | null | undefined): Promise<string> {
  const expected = built[name];
  if (!expected || !text || (await sha256Base64(text)) !== expected) throw new Error(BLOCK_REFUSED);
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

/** The worker's script from the page's block, when it is the block the page was built with; otherwise a refusal. */
export async function verifiedWorkerScript(doc: Pick<Document, "getElementById"> = document): Promise<string> {
  const text = await checkedBlock(WORKER_BLOCK, doc.getElementById(SCAN_WORKER_ELEMENT_ID)?.textContent);
  return new TextDecoder().decode(await unpackedBlock(text));
}
