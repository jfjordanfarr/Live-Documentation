// What reading a designer file costs: each reader's own reading (no binding) timed on the files given, best of five,
// and on each file's storage or data-source part repeated until the text is about 8 MB, to see how the cost grows.
// Usage: npx tsx --tsconfig ./tsconfig.base.json cost.mts <file>...
import fs from "node:fs";
import { performance } from "node:perf_hooks";
import { readEntityModel, readLinqToSql, readTypedDataSet } from "../../../../../../../packages/engine/src/live-docs/adapters/designers";

const readers: Record<string, (text: string) => { symbols: unknown[]; uses: unknown[] }> = { ".xsd": readTypedDataSet, ".dbml": readLinqToSql, ".edmx": readEntityModel };
const time = (read: (text: string) => { symbols: unknown[]; uses: unknown[] }, text: string) => {
  let best = Infinity;
  let reading = read(text);
  for (let round = 0; round < 5; round += 1) {
    const start = performance.now();
    reading = read(text);
    best = Math.min(best, performance.now() - start);
  }
  return { ms: best, symbols: reading.symbols.length, uses: reading.uses.length };
};
for (const file of process.argv.slice(2)) {
  const extension = file.slice(file.lastIndexOf(".")).toLowerCase();
  const read = readers[extension];
  let text = fs.readFileSync(file, "utf8");
  if (text.includes("\u0000")) text = fs.readFileSync(file, "utf16le");
  const real = time(read, text);
  // The file's elements repeated inside its own root, so that the reader meets the same forms many times over.
  const open = text.indexOf(">", text.indexOf("<", text.indexOf("?>") + 2)) + 1;
  const close = text.lastIndexOf("</");
  const body = text.slice(open, close);
  const times = Math.max(1, Math.round(8_000_000 / Math.max(1, body.length)));
  const big = text.slice(0, open) + body.repeat(times) + text.slice(close);
  const grown = time(read, big);
  console.log(`${file.split("/").slice(-2).join("/")} | ${(text.length / 1024).toFixed(0)} KB | ${real.ms.toFixed(1)} ms | ${real.symbols} symbols, ${real.uses} uses | x${times}: ${(big.length / 1_048_576).toFixed(1)} MB in ${grown.ms.toFixed(0)} ms (${(grown.ms / (big.length / 1_048_576)).toFixed(0)} ms per MB)`);
}
