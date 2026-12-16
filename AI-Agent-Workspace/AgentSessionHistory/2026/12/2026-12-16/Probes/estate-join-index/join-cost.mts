// Probe, 2026-12-16: the cost of the join's matching of names to doors, before (every name held against every door,
// as committed at 0afa2aeab) and after (doors indexed by kind and name). Three inputs: the estate sample scanned folder
// by folder; the cached scans of public repositories joined as folders of one estate; two made scans of N names each.
import { deriveEstateGraph, type EstateScan, type JoinMeasure } from "@live-documentation/engine/live-docs/estateGraph";
import { parseLiveDoc, renderLiveDoc } from "@live-documentation/engine/live-docs/document";
import { deriveLiveDocGraph, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { generateLiveDocs } from "@live-documentation/generator/generator";
import { graphOf, readScan } from "@live-documentation/stored-form";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { performance } from "node:perf_hooks";
import { deriveEstateGraph as before } from "./estateGraph.before.ts";

const repo = process.cwd();
const config = { root: ".live-documentation" };
const quiet = { info() {}, warn() {}, error() {} };

async function graphAt(file: string): Promise<LiveDocGraph> {
  const scan = await readScan(new Uint8Array(fs.readFileSync(file)));
  if (!scan.ok) throw new Error(`${file}: ${scan.reason}`);
  return graphOf(scan.value);
}

/** The median of `runs` timings of `work`, in milliseconds. */
function timed(work: () => unknown, runs: number): number {
  const times: number[] = [];
  for (let i = 0; i < runs; i += 1) {
    const start = performance.now();
    work();
    times.push(performance.now() - start);
  }
  return times.sort((a, b) => a - b)[Math.floor(times.length / 2)];
}

function report(name: string, scans: EstateScan[], runs: number): void {
  const files = scans.reduce((sum, scan) => sum + Object.keys(scan.graph.files).length, 0);
  const indexed: JoinMeasure = { compared: 0 };
  const whole: JoinMeasure = { compared: 0 };
  const after = deriveEstateGraph(scans, config, { measure: indexed });
  const plain = deriveEstateGraph(scans, config, { measure: whole, withoutIndex: true });
  const old = before(scans as never, config);
  const edgesOf = (graph: { files: Record<string, { edges: Array<{ to?: string; label: string; toSymbol?: string }> }> }): string =>
    JSON.stringify(Object.keys(graph.files).sort().map((key) => [key, graph.files[key].edges.map((edge) => [edge.label, edge.to, edge.toSymbol])]));
  const same = edgesOf(after) === edgesOf(plain) && edgesOf(after) === edgesOf(old as never);
  const msAfter = timed(() => deriveEstateGraph(scans, config), runs);
  const msBefore = timed(() => before(scans as never, config), runs);
  console.log(`${name}: ${scans.length} scans, ${files} files, joined ${after.joined?.length ?? 0}, unjoined ${after.unjoined?.length ?? 0}`);
  console.log(`   names held against doors: every door ${whole.compared.toLocaleString("en-US")}; indexed ${indexed.compared.toLocaleString("en-US")}`);
  console.log(`   whole join, median of ${runs}: before ${msBefore.toFixed(1)} ms; after ${msAfter.toFixed(1)} ms; same links as before: ${same}`);
}

// 1. The estate sample, each of its seven folders scanned alone.
const top = fs.mkdtempSync(path.join(os.tmpdir(), "ld-w2b-cost-"));
try {
  fs.cpSync(path.join(repo, "tests/integration/programs/csharp/estate"), top, { recursive: true, filter: (source) => !/(^|\/)(expected|bin|obj)$/u.test(source) });
  const folders = ["Contracts", "Database/Oracle", "Database/SqlServer", "Gateway", "Hub", "PaymentService", "Portal"];
  const scans: EstateScan[] = [];
  for (const folder of folders) scans.push({ folder, graph: graphOf((await readScan((await generateLiveDocs({ workspaceRoot: path.join(top, folder), logger: quiet })).storedFormBytes) as { ok: true; value: never }).value) });
  report("the estate sample", scans, 21);
} finally {
  fs.rmSync(top, { recursive: true, force: true });
}

// 2. Public repositories, each scanned afresh into REAL (a folder of `<name>.fpk`), joined as the folders of one estate.
const runs = process.env.REAL ?? "";
const real: EstateScan[] = [];
for (const entry of runs && fs.existsSync(runs) ? fs.readdirSync(runs).sort() : []) {
  if (!entry.endsWith(".fpk")) continue;
  const name = entry.slice(0, -4);
  const file = path.join(runs, entry);
  try {
    real.push({ folder: name, graph: await graphAt(file) });
  } catch (error) {
    console.log(`   (not read: ${name}: ${(error as Error).message.slice(0, 120)})`);
  }
}
if (real.length > 1) report(`public repositories (${real.map((scan) => scan.folder).join(", ")})`, real, 3);

// 3. Two made scans, as the unit test makes them: N names kept in one (half contracts, half route calls), N doors in the other.
const location = { root: ".live-documentation", extension: ".md" };
const made = (codePath: string, parts: object) => ({
  docPath: `${location.root}/${codePath}${location.extension}`,
  doc: parseLiveDoc(renderLiveDoc({ codePath, layer: 4, archetype: "implementation", entries: [], authored: "### Purpose\nX.\n\n### Notes\nNone.", symbols: [], dependencies: [], ...parts } as never))
});
for (const names of [500, 1000, 2000, 4000]) {
  const kept = deriveLiveDocGraph([made("Names.cs", { dependencies: Array.from({ length: names }, (_unused, at) => (at % 2 === 0 ? { label: `{urn:estate}IContract${at}`, qualifiers: ["contract", "service-contract"] } : { label: `GET api/thing${at}/{id}`, qualifiers: ["contract", "route"] })) })], location);
  const doors = deriveLiveDocGraph([made("Doors.cs", { symbols: Array.from({ length: names }, (_unused, at) => ({ name: at % 2 === 0 ? `{urn:estate}IContract${at}` : `GET api/thing${at}/{id}`, slug: `symbol-${at}`, kind: at % 2 === 0 ? "service-contract" : "route", flags: [], references: [], sections: [] })) })], location);
  report(`two made scans of ${names} names`, [{ folder: "Names", graph: kept }, { folder: "Doors", graph: doors }], names > 1000 ? 3 : 7);
}
