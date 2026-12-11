/**
 * Node's side of the standing check that the engine runs in a page: the generator, under Node as the command line
 * runs it, over a folder. Prints one line of JSON: how long `generateLiveDocs` took, the files it processed and those
 * it could not map. The folder must lie outside every git repository, so that Node takes the way for no git that a page takes.
 *
 *   tsx --tsconfig tsconfig.base.json tests/page-scan/node-scan.ts <folder>
 *   tsx --tsconfig tsconfig.base.json tests/page-scan/node-scan.ts --stdio   (reads one folder per line, writes one JSON line each)
 */
import * as readline from "node:readline";

import { generateLiveDocs } from "@live-documentation/generator/generator";

async function scanFolder(folder: string): Promise<{
  ms: number;
  processed: number;
  failed: Array<{ sourcePath: string; reason: string }>;
  warnings: string[];
}> {
  const warnings: string[] = [];
  const started = performance.now();
  const result = await generateLiveDocs({
    workspaceRoot: folder,
    cache: false,
    storedForm: { scanner: "page-scan" },
    logger: { info: () => undefined, warn: (message) => warnings.push(message), error: (message) => warnings.push(message) }
  });
  const ms = performance.now() - started;
  return {
    ms,
    processed: result.processed,
    failed: result.failed.map((entry) => ({ sourcePath: entry.sourcePath, reason: entry.reason })),
    warnings
  };
}

async function main(): Promise<void> {
  const [arg] = process.argv.slice(2);
  if (!arg) throw new Error("Usage: node-scan.ts <folder> | --stdio");
  if (arg === "--stdio") {
    const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
    for await (const line of rl) {
      const folder = line.trim();
      if (!folder) continue;
      try {
        const outcome = await scanFolder(folder);
        process.stdout.write(`${JSON.stringify({ ok: true, ...outcome })}\n`);
      } catch (error: unknown) {
        const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
        process.stdout.write(`${JSON.stringify({ ok: false, error: message })}\n`);
      }
    }
    return;
  }
  console.log(JSON.stringify(await scanFolder(arg)));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack : String(error));
  process.exitCode = 1;
});
