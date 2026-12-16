/**
 * Measures, without a browser, what a weak pull between files that share a folder does to the 3D Local Map's Flow
 * picture: how far files move when Structure is switched to Flow, how long the wires become, who each file's nearest
 * neighbour is, and how far the files that stay move when tests are hidden.
 *
 * The pull is the one the visual prototype stages (`AI-Agent-Workspace/tmp/team-2026-12-16/prototypes/gravity.mjs`,
 * not committed): inside one connected group of the Flow picture, every folder level two or more files share pulls each
 * of them toward the mean place of the files it holds, with a strength split evenly over the levels so that the file
 * under the most shared levels feels `gain` in all and no file feels more. It is added to the shipped field in memory
 * (`SpatialField.begin` on one instance), with its stiffness counted; no product file is changed.
 *
 * The pictures are eased with the shipped field, start placement and motion, by the page's own rule for a layout switch:
 * let go from where the spheres stand, held once calm, ended when still. A whole scan is eased as loose files, with no
 * folder shells, no reveal in pieces and no related documents, so it is a controlled comparison between strengths and
 * not the picture a person sees on opening the page.
 *
 * Each strength is run several times from starts a fraction of a radius apart, because one easing is one of several
 * arrangements the same forces allow; a difference between strengths smaller than the spread between such runs is not
 * a finding.
 *
 * Usage: npx tsx --tsconfig ./tsconfig.base.json folder-pull.mts <scan.fpk> <out.json> [--max-ticks N] [--replicates N]
 *        [--hide tests|assets|docs|unsupported|none] [--no-return] [--gains 0,0.1,0.5]
 */
import * as fs from "node:fs";
import process from "node:process";

import { graphOf, readScan } from "@live-documentation/stored-form";

import { getDefaultTuning } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { fileAllowedByFilters, type ForceGraphTuning, type SpatialLayout } from "../../../../../../../packages/explorer/src/client/types";
import { spatialGraphOf, type SpatialGraphNode } from "../../../../../../../packages/explorer/src/client/views/forceGraphData";
import { linkPulls, MOTION, placeNewSpheres, QUIET_TICKS, spatialFieldOf, spatialLinkDistance, STILL_FRACTION, UNFOLDED_FRACTION, type SpatialLink } from "../../../../../../../packages/explorer/src/client/views/forceGraphLayout";
import { diagonalOf, SpatialMotion, type FieldSpring, type SpatialField } from "../../../../../../../packages/explorer/src/client/views/forceGraphPhysics";
import { computeFilePolarities, FLOW_POLARITY_PRESETS } from "../../../../../../../packages/explorer/src/client/views/forceGraphPolarity";
import { explorerGraphOf } from "../../../../../../../packages/explorer/src/shared/graph";
import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../../../../../../packages/explorer/src/shared/types";

/** The strengths the team agreed to try; `--gains` asks for others, to see what a stronger pull would do. */
const GAINS: readonly number[] = [0, 0.005, 0.02];
/** Read from `forceGraphMembraneSdf.ts`: about how many radii apart two unlinked files' centres are when the skin joins them. */
const SKIN_JOINS_WITHIN_RADII = 4.9;
/** How many nearest files stand for a file's surroundings. */
const NEIGHBOURS = 5;
/** How far a replicate's start is shaken, as a share of the median radius, each way on each axis. */
const JITTER = 0.25;

interface Term { ids: number[]; k: number }
interface Picture { nodes: SpatialGraphNode[]; links: SpatialLink[]; positions: Float64Array; radii: Float64Array; ticks: number; still: boolean; seconds: number; springs: readonly FieldSpring[] }

const isFile = (node: SpatialGraphNode): boolean => node.directoryPath === undefined && node.shellFiles === undefined && !node.id.startsWith("related:");
const foldersOf = (node: SpatialGraphNode): string[] => {
  const names = (node.codeRelativePath ?? node.id).split("/").slice(0, -1);
  return names.map((_, depth) => names.slice(0, depth + 1).join("/"));
};
const folderOf = (node: SpatialGraphNode): string => (node.codeRelativePath ?? node.id).split("/").slice(0, -1).join("/");

/** The connected groups of a field: spheres joined by a spring that pulls. */
function componentsOf(count: number, springs: readonly FieldSpring[]): Int32Array {
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const root = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (const { a, b, strength } of springs) if (strength > 0) parent[root(a)] = root(b);
  return Int32Array.from({ length: count }, (_, i) => root(i));
}

/**
 * The pull's terms for the spheres of a picture. `membership` says which files count as sharing a folder level and what
 * each level's strength is: the picture's own files (as the prototype does), or a fixed list made once from every file
 * of the scan, so that hiding a kind of file changes neither which levels exist nor how hard each pulls.
 */
function folderTerms(nodes: readonly SpatialGraphNode[], springs: readonly FieldSpring[], gain: number, fixed?: FixedMembership): Term[] {
  if (gain === 0) return [];
  if (fixed) {
    const index = new Map(nodes.map((node, i) => [node.id, i]));
    return fixed.groups.flatMap((group) => {
      const ids = group.files.flatMap((id) => index.get(id) ?? []);
      return ids.length > 1 ? [{ ids, k: gain / group.levels }] : [];
    });
  }
  const component = componentsOf(nodes.length, springs);
  const groups = new Map<string, number[]>();
  nodes.forEach((node, i) => {
    if (!isFile(node)) return;
    for (const folder of foldersOf(node)) {
      const key = `${component[i]}\0${folder}`;
      groups.set(key, [...(groups.get(key) ?? []), i]);
    }
  });
  const shared = [...groups].filter(([, ids]) => ids.length > 1);
  const depth = new Int32Array(nodes.length), deepest = new Map<number, number>();
  for (const [, ids] of shared) for (const i of ids) deepest.set(component[i], Math.max(deepest.get(component[i]) ?? 0, ++depth[i]));
  return shared.map(([, ids]) => ({ ids, k: gain / deepest.get(component[ids[0]])! }));
}

/** Folder levels and their share of the strength, made once from a picture of every file. */
interface FixedMembership { groups: Array<{ files: string[]; levels: number }> }
function fixedMembership(nodes: readonly SpatialGraphNode[], springs: readonly FieldSpring[]): FixedMembership {
  return { groups: folderTerms(nodes, springs, 1).map((term) => ({ files: term.ids.map((i) => nodes[i].id), levels: 1 / term.k })) };
}

function addTerms(terms: readonly Term[], x: Float64Array, out: Float64Array): number {
  let energy = 0;
  for (const { ids, k } of terms) {
    for (let axis = 0; axis < 3; axis++) {
      let sum = 0;
      for (const i of ids) sum += x[3 * i + axis];
      const mean = sum / ids.length;
      for (const i of ids) { const d = mean - x[3 * i + axis]; out[3 * i + axis] += k * d; energy += 0.5 * k * d * d; }
    }
  }
  return energy;
}

/** Adds the pull to one field in memory: its forces after the field's own, its energy, and its stiffness in the reading. */
function applyPull(field: SpatialField, terms: readonly Term[], gain: number): void {
  if (gain === 0 || terms.length === 0) return;
  const begin = field.begin.bind(field);
  field.begin = (x, out, ...rest) => {
    const base = begin(x, out, ...rest);
    return {
      step: (from, to) => base.step(from, to),
      finish: () => { const reading = base.finish(); return { ...reading, stiffness: reading.stiffness + gain, energy: reading.energy + addTerms(terms, x, out) }; }
    };
  };
}

/** Ease a field from these positions as the page does: `unfold` lets go until calm and holds from there; `hold` holds from the start. */
function ease(field: SpatialField, positions: Float64Array, start: "unfold" | "hold", maxTicks: number): { ticks: number; still: boolean } {
  const motion = new SpatialMotion(field, positions, MOTION);
  let holding = start === "hold", quiet = 0, ticks = 0;
  if (!holding) motion.release();
  while (ticks < maxTicks) {
    const tick = motion.tick(1);
    ticks++;
    const diagonal = diagonalOf(motion.positions, field.radii);
    if (!holding && tick.moveMax <= UNFOLDED_FRACTION * diagonal) { motion.anchorHere(); holding = true; }
    quiet = holding && tick.moveMax <= STILL_FRACTION * diagonal ? quiet + 1 : 0;
    if (quiet >= QUIET_TICKS) return { ticks, still: true };
  }
  return { ticks, still: false };
}

function picture(source: ExplorerGraphPayload, tuning: ForceGraphTuning, layout: SpatialLayout, include: (node: ExplorerNodePayload) => boolean,
  from: ReadonlyMap<string, [number, number, number]>, start: "unfold" | "hold", gain: number, maxTicks: number, fixed?: FixedMembership): Picture {
  const data = spatialGraphOf(source, include, [], layout);
  const nodes = data.nodes.map((node) => { const at = from.get(node.id); return at ? { ...node, x: at[0], y: at[1], z: at[2] } : { ...node }; });
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const idOf = (end: string | { id: string }): string => typeof end === "string" ? end : end.id;
  // Resolved to the spheres themselves, as the page resolves them before it places what is new.
  const links = (data.links as SpatialLink[]).flatMap((link) => {
    const source = byId.get(idOf(link.source)), target = byId.get(idOf(link.target));
    return source && target ? [{ ...link, source, target } as SpatialLink] : [];
  });
  for (const [id, at] of placeNewSpheres(nodes, links, tuning, layout)) { const node = byId.get(id)!; node.x = at.x; node.y = at.y; node.z = at.z; }
  const polarities = layout === "flow" ? computeFilePolarities(source.nodes, source.links) : undefined;
  const field = spatialFieldOf(nodes, links, tuning, layout, undefined, [], undefined,
    polarities ? { of: (node) => polarities.get(node.id), settings: { ...FLOW_POLARITY_PRESETS[tuning.flowPolarity ?? "hyphae"], doorPull: tuning.doorPull } } : undefined);
  if (layout === "flow") applyPull(field, folderTerms(nodes, field.springs, gain, fixed), gain);
  const positions = Float64Array.from(nodes.flatMap((node) => [node.x!, node.y!, node.z!]));
  const started = Date.now();
  const result = ease(field, positions, start, maxTicks);
  return { nodes, links, positions, radii: field.radii, springs: field.springs, ...result, seconds: (Date.now() - started) / 1000 };
}

const placesOf = (made: Picture): Map<string, [number, number, number]> =>
  new Map(made.nodes.map((node, i) => [node.id, [made.positions[3 * i], made.positions[3 * i + 1], made.positions[3 * i + 2]]]));
const quantile = (sorted: readonly number[], q: number): number => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : 0;
const summary = (values: number[]): { n: number; median: number; mean: number; p90: number; max: number } => {
  const sorted = [...values].sort((a, b) => a - b);
  return { n: sorted.length, median: quantile(sorted, 0.5), mean: sorted.reduce((sum, value) => sum + value, 0) / Math.max(1, sorted.length), p90: quantile(sorted, 0.9), max: sorted.at(-1) ?? 0 };
};

/** How far each file present in both pictures stands from where it stood, in layout units. */
function moves(before: Picture, after: Picture): number[] {
  const was = placesOf(before);
  return after.nodes.flatMap((node, i) => {
    const at = was.get(node.id);
    return at && isFile(node) ? [Math.hypot(after.positions[3 * i] - at[0], after.positions[3 * i + 1] - at[1], after.positions[3 * i + 2] - at[2])] : [];
  });
}

/** Each file's `k` nearest files, by index into the picture's nodes, found by comparing every pair. */
function nearestFiles(made: Picture, k: number): Map<string, string[]> {
  const files = made.nodes.flatMap((node, i) => (isFile(node) ? [i] : []));
  const x = made.positions, found = new Map<string, string[]>();
  for (const i of files) {
    const best: Array<[number, number]> = [];
    for (const j of files) {
      if (j === i) continue;
      const d = (x[3 * i] - x[3 * j]) ** 2 + (x[3 * i + 1] - x[3 * j + 1]) ** 2 + (x[3 * i + 2] - x[3 * j + 2]) ** 2;
      if (best.length < k || d < best[best.length - 1][0]) {
        let at = best.length;
        while (at > 0 && best[at - 1][0] > d) at--;
        best.splice(at, 0, [d, j]);
        if (best.length > k) best.pop();
      }
    }
    found.set(made.nodes[i].id, best.map(([, j]) => made.nodes[j].id));
  }
  return found;
}

/** The wires of a Flow picture, each file's nearest file and what relates the two, and who stands around each file. */
function readFlow(made: Picture, tuning: ForceGraphTuning, structureNeighbours: ReadonlyMap<string, string[]>) {
  const index = new Map(made.nodes.map((node, i) => [node.id, i]));
  const idOf = (end: string | { id: string }): string => typeof end === "string" ? end : end.id;
  const x = made.positions;
  const distance = (i: number, j: number): number => Math.hypot(x[3 * i] - x[3 * j], x[3 * i + 1] - x[3 * j + 1], x[3 * i + 2] - x[3 * j + 2]);
  const wired = new Set<string>();
  const lengths: number[] = [], stretches: number[] = [];
  for (const link of made.links) {
    if (!linkPulls(link, "flow", tuning)) continue;
    const a = index.get(idOf(link.source)), b = index.get(idOf(link.target));
    if (a === undefined || b === undefined || a === b) continue;
    wired.add(a < b ? `${a}:${b}` : `${b}:${a}`);
    const length = distance(a, b);
    lengths.push(length);
    stretches.push(length / spatialLinkDistance(link, tuning));
  }
  const component = componentsOf(made.nodes.length, made.springs);
  const files = made.nodes.flatMap((node, i) => (isFile(node) ? [i] : []));
  const nearest = { files: 0, wired: 0, sameFolderUnwired: 0, otherFolderUnwired: 0, ofThoseInAnotherGroup: 0 };
  const near = { unwiredPairsWithinSkinReach: 0, ofThoseSameFolder: 0, ofThoseOtherFolder: 0 };
  const gaps: number[] = [];
  for (const i of files) {
    let best = -1, bestDistance = Infinity;
    for (const j of files) {
      if (j === i) continue;
      const d = distance(i, j);
      if (d < bestDistance) { bestDistance = d; best = j; }
      if (j > i && d <= SKIN_JOINS_WITHIN_RADII * (made.radii[i] + made.radii[j]) / 2 && !wired.has(`${i}:${j}`)) {
        near.unwiredPairsWithinSkinReach++;
        if (folderOf(made.nodes[i]) === folderOf(made.nodes[j])) near.ofThoseSameFolder++; else near.ofThoseOtherFolder++;
      }
    }
    if (best < 0) continue;
    nearest.files++;
    gaps.push(bestDistance);
    if (wired.has(i < best ? `${i}:${best}` : `${best}:${i}`)) nearest.wired++;
    else if (folderOf(made.nodes[i]) === folderOf(made.nodes[best])) nearest.sameFolderUnwired++;
    else { nearest.otherFolderUnwired++; if (component[i] !== component[best]) nearest.ofThoseInAnotherGroup++; }
  }
  // Around each file: how many of its five nearest files in Structure are still among its five nearest here, and how many of its five nearest here share its folder.
  const around = nearestFiles(made, NEIGHBOURS);
  let kept = 0, folderMates = 0, slots = 0;
  for (const [id, here] of around) {
    const before = new Set(structureNeighbours.get(id) ?? []);
    const folder = folderOf(made.nodes[index.get(id)!]);
    for (const other of here) { slots++; if (before.has(other)) kept++; if (folderOf(made.nodes[index.get(other)!]) === folder) folderMates++; }
  }
  return { wires: lengths.length, wireLength: summary(lengths), wireTotal: lengths.reduce((sum, value) => sum + value, 0), wireOverRest: summary(stretches), nearest, nearestDistance: summary(gaps), near,
    structureNeighboursKept: slots ? kept / slots : 0, neighboursSharingTheFolder: slots ? folderMates / slots : 0, diagonal: diagonalOf(made.positions, made.radii) };
}

/** A small seeded random number generator (mulberry32), so that a replicate is the same on every machine. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => { state = (state + 0x6D2B79F5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const spread = (values: number[]): { mean: number; low: number; high: number } => ({ mean: values.reduce((sum, value) => sum + value, 0) / values.length, low: Math.min(...values), high: Math.max(...values) });

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const [scanFile, outFile] = args;
  if (!scanFile || !outFile) { console.error("Usage: folder-pull.mts <scan.fpk> <out.json> [--max-ticks N] [--replicates N] [--hide tests|assets|docs|unsupported|none] [--no-return]"); process.exit(2); }
  const option = (name: string, fallback: string): string => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
  const maxTicks = Number(option("--max-ticks", "20000")), replicates = Number(option("--replicates", "5")), hide = option("--hide", "tests"), comeBack = !args.includes("--no-return");
  const read = await readScan(new Uint8Array(fs.readFileSync(scanFile)));
  if (!read.ok) throw new Error(`cannot read ${scanFile}`);
  const source = explorerGraphOf(graphOf(read.value));
  const tuning = getDefaultTuning().forceGraph;
  const everything = (): boolean => true;
  const filters = { showTests: hide !== "tests", showAssets: hide !== "assets", showDocs: hide !== "docs", showUnsupported: hide !== "unsupported" };
  const shownAfterHiding = (node: ExplorerNodePayload): boolean => fileAllowedByFilters(node.archetype, filters);
  const hiddenFiles = source.nodes.filter((node) => !shownAfterHiding(node)).length;
  const nothing = new Map<string, [number, number, number]>();

  const structure = picture(source, tuning, "structure", everything, nothing, "unfold", 0, maxTicks);
  const files = structure.nodes.filter(isFile).length;
  const diagonal = diagonalOf(structure.positions, structure.radii);
  const medianRadius = quantile([...structure.radii].sort((a, b) => a - b), 0.5);
  const structureNeighbours = nearestFiles(structure, NEIGHBOURS);
  const structureMates = [...structureNeighbours].reduce((sum, [id, near]) => sum + near.filter((other) => folderOf(structure.nodes.find((node) => node.id === other)!) === folderOf(structure.nodes.find((node) => node.id === id)!)).length, 0) / Math.max(1, NEIGHBOURS * structureNeighbours.size);
  console.log(`${scanFile}: ${source.nodes.length} files, ${source.links.length} links; Structure ${structure.nodes.length} spheres, ${structure.ticks} ticks, ${structure.still ? "still" : "NOT still"}, ${structure.seconds.toFixed(1)} s, diagonal ${diagonal.toFixed(0)}, median radius ${medianRadius.toFixed(1)}; in Structure ${(100 * structureMates).toFixed(0)}% of a file's ${NEIGHBOURS} nearest share its folder`);
  const runs = [];
  let membership: FixedMembership | undefined;
  const gains = args.includes("--gains") ? option("--gains", "").split(",").map(Number) : GAINS;
  for (const gain of gains) {
    const made = [];
    let first: Picture | undefined, terms: Term[] = [];
    for (let replicate = 0; replicate < replicates; replicate++) {
      // Replicate 0 starts exactly where Structure rested; the others a fraction of a radius away, to show how much of a difference is the arrangement's own chance.
      const random = seeded(1000 + replicate);
      const from = new Map([...placesOf(structure)].map(([id, at]) => [id, (replicate === 0 ? at : at.map((value) => value + (random() - 0.5) * JITTER * medianRadius)) as [number, number, number]]));
      const flow = picture(source, tuning, "flow", everything, from, "unfold", gain, maxTicks);
      if (replicate === 0) { first = flow; membership ??= fixedMembership(flow.nodes, flow.springs); terms = folderTerms(flow.nodes, flow.springs, gain); }
      made.push({ ticks: flow.ticks, still: flow.still, seconds: flow.seconds, structureToFlow: summary(moves(structure, flow)), ...readFlow(flow, tuning, structureNeighbours) });
    }
    const across = (pick: (one: typeof made[number]) => number) => spread(made.map(pick));
    const run: Record<string, unknown> = { gain, foldersPulling: terms.length, filesPulled: new Set(terms.flatMap((term) => term.ids)).size, replicates: made,
      across: { ticks: across((one) => one.ticks), allStill: made.every((one) => one.still), moveMedian: across((one) => one.structureToFlow.median), moveMean: across((one) => one.structureToFlow.mean), moveP90: across((one) => one.structureToFlow.p90),
        wireMean: across((one) => one.wireLength.mean), wireTotal: across((one) => one.wireTotal), nearestWired: across((one) => one.nearest.wired), nearestSameFolderUnwired: across((one) => one.nearest.sameFolderUnwired),
        nearestOtherFolderUnwired: across((one) => one.nearest.otherFolderUnwired), structureNeighboursKept: across((one) => one.structureNeighboursKept), neighboursSharingTheFolder: across((one) => one.neighboursSharingTheFolder),
        unwiredPairsWithinSkinReach: across((one) => one.near.unwiredPairsWithinSkinReach), nearestDistanceMedian: across((one) => one.nearestDistance.median) } };
    const a = run.across as Record<string, { mean: number; low: number; high: number }>;
    const show = (value: { mean: number; low: number; high: number }, digits = 1): string => `${value.mean.toFixed(digits)} [${value.low.toFixed(digits)}–${value.high.toFixed(digits)}]`;
    console.log(`gain ${gain} (${replicates} runs, ${terms.length} folder levels pull ${run.filesPulled} files): ticks ${show(a.ticks, 0)}${a.allStill ? "" : " NOT ALL STILL"}; Structure→Flow move median ${show(a.moveMedian)} mean ${show(a.moveMean)}; wire mean ${show(a.wireMean)}; nearest file wired ${show(a.nearestWired, 0)}, same folder unwired ${show(a.nearestSameFolderUnwired, 0)}, other folder unwired ${show(a.nearestOtherFolderUnwired, 0)}; of 5 nearest: in Structure's 5 ${show({ mean: 100 * a.structureNeighboursKept.mean, low: 100 * a.structureNeighboursKept.low, high: 100 * a.structureNeighboursKept.high })}%, sharing the folder ${show({ mean: 100 * a.neighboursSharingTheFolder.mean, low: 100 * a.neighboursSharingTheFolder.low, high: 100 * a.neighboursSharingTheFolder.high })}%; unwired pairs within skin reach ${show(a.unwiredPairsWithinSkinReach, 0)}; nearest-file distance median ${show(a.nearestDistanceMedian)}`);
    const flow = first!;
    if (comeBack) {
      // The way back: Structure again from where Flow left the files; the folder hubs, which Flow does not show, enter anew.
      const back = picture(source, tuning, "structure", everything, placesOf(flow), "unfold", 0, maxTicks);
      run.backToStructure = { ...summary(moves(structure, back)), ticks: back.ticks, still: back.still };
      console.log(`   back in Structure: median ${(run.backToStructure as { median: number }).median.toFixed(1)} from where each file began`);
    }
    if (hide !== "none") {
      // What moves with nothing hidden: a picture that is still by its speed has not finished creeping, and that is the floor under the numbers that follow.
      const creep = picture(source, tuning, "flow", everything, placesOf(flow), "hold", gain, maxTicks);
      const toggles: Record<string, unknown> = { nothingHidden: { ...summary(moves(flow, creep)), ticks: creep.ticks } };
      console.log(`   eased again with nothing hidden: move median ${summary(moves(flow, creep)).median.toFixed(2)} p90 ${summary(moves(flow, creep)).p90.toFixed(2)}`);
      const variants: Array<[string, FixedMembership | undefined]> = gain === 0 ? [["no pull", undefined]] : [["levels from the files shown", undefined], ["levels fixed from every file", membership]];
      for (const [name, fixed] of variants) {
        const hidden = picture(source, tuning, "flow", shownAfterHiding, placesOf(flow), "hold", gain, maxTicks, fixed);
        const shift = summary(moves(flow, hidden));
        const shown = picture(source, tuning, "flow", everything, placesOf(hidden), "hold", gain, maxTicks, fixed);
        const round = summary(moves(flow, shown));
        toggles[name] = { filesStaying: shift.n, hidden: { ...shift, ticks: hidden.ticks, still: hidden.still }, shownAgain: { ...round, ticks: shown.ticks, still: shown.still } };
        console.log(`   ${hide} hidden (${hiddenFiles} files; ${name}): ${shift.n} files stay, move median ${shift.median.toFixed(2)} mean ${shift.mean.toFixed(2)} p90 ${shift.p90.toFixed(2)}; shown again, median ${round.median.toFixed(2)} p90 ${round.p90.toFixed(2)} from where they began`);
      }
      run.displayToggle = toggles;
    }
    runs.push(run);
  }
  fs.writeFileSync(outFile, `${JSON.stringify({ scan: scanFile, files, spheresInStructure: structure.nodes.length, links: source.links.length, hide, hiddenFiles, replicates, jitterInRadii: JITTER,
    structure: { ticks: structure.ticks, still: structure.still, seconds: structure.seconds, diagonal, neighboursSharingTheFolder: structureMates }, medianRadius, tuning, runs }, null, 1)}\n`);
}

main().catch((error: unknown) => { console.error(error); process.exit(1); });
