// What the scanning page's one script is made of: its bytes in the bundle by package, from esbuild's metafile.
import { buildScannerHtml } from "@live-documentation/explorer/shared/scannerBuilder";
const result = await buildScannerHtml({ outputFile: process.argv[2], minify: true });
const outputs = Object.values(result.metafile.outputs);
const by = new Map<string, number>();
for (const out of outputs) for (const [input, { bytesInOutput }] of Object.entries(out.inputs)) {
  const m = /node_modules\/((?:@[^/]+\/)?[^/]+)/u.exec(input);
  const key = m ? m[1] : input.split("/").slice(0, 4).join("/");
  by.set(key, (by.get(key) ?? 0) + bytesInOutput);
}
const total = [...by.values()].reduce((a, b) => a + b, 0);
console.log(`page ${(result.sizeBytes / 1048576).toFixed(2)} MB; script ${(total / 1048576).toFixed(2)} MB`);
for (const [k, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`${(v / 1048576).toFixed(2).padStart(7)} MB  ${k}`);
