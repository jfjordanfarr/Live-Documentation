/**
 * Joins folders generated as separate scans, as a board's estate does (`deriveEstateGraph`), and counts the lines that
 * cross from one scan into another, by basis and the kind a kept name said. Run from the repository root:
 *   npx tsx --tsconfig ./tsconfig.base.json join-scans.mts <scanned folder> <scanned folder> ... [--lines]
 * Each folder must have been generated alone (`scripts/live-docs/generate.ts --workspace <folder>`).
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const engine = (module: string) => import(pathToFileURL(path.join(process.cwd(), "packages/engine/src/live-docs", module)).href);
const { parseLiveDoc } = await engine("document.ts");
const { deriveLiveDocGraph } = await engine("graph.ts");
const { deriveEstateGraph } = await engine("estateGraph.ts");
const location = { root: ".live-documentation", baseLayer: "source", extension: ".md" };

const walk = (dir: string, out: string[] = []): string[] => {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".md")) out.push(full);
  }
  return out;
};

const folders = process.argv.slice(2).filter((argument) => !argument.startsWith("--"));
const scans = folders.map((folder) => {
  const docs = walk(path.join(folder, location.root, location.baseLayer)).map((file) => ({ docPath: path.relative(folder, file).split(path.sep).join("/"), doc: parseLiveDoc(fs.readFileSync(file, "utf8")) }));
  return { folder: path.basename(folder), graph: deriveLiveDocGraph(docs, location) };
});
const estate = deriveEstateGraph(scans, location);
const tally = new Map<string, number>();
const lines: string[] = [];
let kept = 0;
for (const file of Object.values<{ codePath: string; edges: Array<{ to?: string; label: string; basis?: string; opening?: string }> }>(estate.files)) {
  const scan = file.codePath.split("/")[0];
  for (const edge of file.edges) {
    if (edge.basis === undefined) continue;
    if (edge.to === undefined) { kept += 1; continue; }
    if (edge.to.split("/")[0] === scan) continue;
    const key = `${edge.basis}${edge.opening ? `, ${edge.opening}` : ""}`;
    tally.set(key, (tally.get(key) ?? 0) + 1);
    lines.push(`${file.codePath} -> ${edge.to}  ${edge.label}`);
  }
}
console.log(JSON.stringify({ scans: folders.map((folder) => path.basename(folder)), crossing: Object.fromEntries(tally), keptUnjoined: kept }, null, 1));
if (process.argv.includes("--lines")) for (const line of lines.sort()) console.log(line);
