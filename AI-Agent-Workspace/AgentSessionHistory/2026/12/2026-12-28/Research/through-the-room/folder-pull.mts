/**
 * How hard the files of one folder must draw together in 3D Flow for the skins round folders to be read, and what that
 * costs the lines. Eases what the page eases, headlessly, for files held together and what they are joined to.
 *
 *   npx tsx --tsconfig ./tsconfig.base.json <this file> <pull,pull,…> <scan.fpk>
 */
import { getDefaultTuning } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { spatialGraphOf } from "../../../../../../../packages/explorer/src/client/views/forceGraphData";
import { easeSpatialLayout, spatialNodeRadius } from "../../../../../../../packages/explorer/src/client/views/forceGraphLayout";
import { folderSkins, groupFieldParams } from "../../../../../../../packages/explorer/src/client/views/forceGraphMembraneSdf";
import { parentDirectory } from "../../../../../../../packages/explorer/src/client/views/localView/directory-bands";
import { explorerGraphOf } from "../../../../../../../packages/explorer/src/shared/graph";
import { readStoredFormGraph } from "../../../../../../../scripts/live-documentation/storedFormCli";

const [pulls, scan] = process.argv.slice(2), HELD = [2, 4, 8], EACH = 4;
type Point = { x: number; y: number; z: number };
const id = (end: string | { id: string }): string => typeof end === "string" ? end : end.id;
const far = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const between = (a: Point, b: Point, t: number): Point => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), z: a.z + t * (b.z - a.z) });
let seed = 7;
const random = (): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const tallies = pulls.split(",").map(pull => ({ pull: Number(pull), skins: 0, held: 0, tube: 0, crossed: 0, wire: 0, wires: 0, ticks: 0, still: 0, pictures: 0 }));
const graph = explorerGraphOf((await readStoredFormGraph(scan)).graph as never);
const data = spatialGraphOf(graph, node => node.archetype !== "document" && node.archetype !== "test", [], "flow");
const beside = new Map(data.nodes.map(node => [node.id, new Set<string>()]));
for (const { source, target } of data.links) { beside.get(id(source))?.add(id(target)); beside.get(id(target))?.add(id(source)); }
const joined = [...beside].filter(([, near]) => near.size > 1 && near.size < 12).map(([file]) => file).sort();
for (const count of HELD) for (let i = 0; i < EACH; i++) {
  // As a person goes: from a file to one that it is joined to, and on.
  const held = new Set([joined[Math.floor(random() * joined.length)]]);
  for (let step = 0; held.size < count && step < 60; step++) { const from = [...held][Math.floor(random() * held.size)], near = [...beside.get(from)!].filter(file => beside.get(file)!.size < 12); if (near.length) held.add(near[Math.floor(random() * near.length)]); }
  const shown = new Set([...held].flatMap(file => [file, ...beside.get(file)!]));
  const nodes = data.nodes.filter(node => shown.has(node.id)), links = data.links.filter(link => (held.has(id(link.source)) || held.has(id(link.target))) && shown.has(id(link.source)) && shown.has(id(link.target)));
  for (const tally of tallies) {
    const tuning = { ...getDefaultTuning().forceGraph, folderPull: tally.pull };
    const eased = easeSpatialLayout(nodes, links, tuning, "flow", { hops: 0, maxTicks: 1500 });
    tally.pictures++; tally.ticks += eased.ticks; tally.still += Number(eased.still);
    for (const link of eased.links) { tally.wire += far(link.source as Point, link.target as Point); tally.wires++; }
    const skins = folderSkins(eased.nodes.map(node => ({ id: node.id, folder: parentDirectory(node.id), node: { id: node.id, x: node.x!, y: node.y!, z: node.z!, radius: spatialNodeRadius(node, tuning), weight: 1 } })));
    for (const skin of skins) {
      tally.skins++; tally.held += skin.nodes.length;
      for (const { a, b } of skin.edges) tally.tube += far(skin.nodes[a], skin.nodes[b]) - skin.nodes[a].radius - skin.nodes[b].radius;
    }
    // Two skins, neither in the other, whose tubes run through each other.
    for (const [n, skin] of skins.entries()) for (const other of skins.slice(n + 1)) {
      const own = new Set(skin.nodes.map(node => node.id)); if (other.nodes.some(node => own.has(node.id))) continue;
      const reach = groupFieldParams(skin.nodes).neck + groupFieldParams(other.nodes).neck, steps = [0, .125, .25, .375, .5, .625, .75, .875, 1];
      if (skin.edges.some(e => other.edges.some(o => steps.some(t => steps.some(u => far(between(skin.nodes[e.a], skin.nodes[e.b], t), between(other.nodes[o.a], other.nodes[o.b], u)) < reach))))) tally.crossed++;
    }
  }
}
const base = tallies[0];
console.log("pull | bare tube a member, first = 1 | pairs of skins that run through each other | length of a line, first = 1 | ticks, first = 1 | came to rest");
for (const t of tallies) console.log([t.pull, (t.tube / t.held / (base.tube / base.held)).toFixed(2), `${t.crossed} (${t.skins} skins)`, (t.wire / t.wires / (base.wire / base.wires)).toFixed(3), (t.ticks / base.ticks).toFixed(2), `${t.still} of ${t.pictures}`].join(" | "));
