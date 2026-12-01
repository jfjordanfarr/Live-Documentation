/**
 * Why the 3D Local Map draws some files with no line to anything: the owner's picture of 2026-12-01, the same state
 * reached step by step, four ordinary states, and the forms a mend could take, counted. Run from the repository root
 * after `npm run live-docs:visualize`:
 *
 *   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/3d-orphans/probe.ts
 *
 * It prints its findings and writes `probe-output.json` beside itself. Historical, 2026-12-01.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { decompressSnapshot } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";
import { spatialGraphOf } from "../../../../../../../packages/explorer/src/client/views/forceGraphData";
import { linkPulls } from "../../../../../../../packages/explorer/src/client/views/forceGraphLayout";
import { connectedNeighbours } from "../../../../../../../packages/explorer/src/client/views/forceGraphScope";
import { loadGraph, picture, type Question } from "./picture";

const here = path.dirname(new URL(import.meta.url).pathname);
const link = fs.readFileSync(path.join(here, "owner-link.txt"), "utf8").trim();
const snapshot = decompressSnapshot(new URL(link).searchParams.get("s")!);
const graph = loadGraph();
const out: Record<string, unknown> = {};
const log = (...args: unknown[]): void => console.log(...args);

const ownerPins = snapshot.pinSet.entries.map(entry => entry.nodeId);
const ownerDirectories = [...snapshot.openDirectories];
log(`Graph: ${graph.nodes.length} files, ${graph.links.length} links.`);
log("Decoded link:", JSON.stringify({ pins: ownerPins, directories: ownerDirectories, retentionOrder: snapshot.retentionOrder,
  filters: snapshot.filters, hops: snapshot.layout?.forceGraph?.hops, groupWrappers: snapshot.layout?.forceGraph?.groupWrappers }));
const link0: Question = { pins: ownerPins, directories: ownerDirectories, hops: snapshot.layout?.forceGraph?.hops ?? 0,
  showTests: snapshot.filters.showTests, showAssets: snapshot.filters.showAssets };
/**
 * The owner's page: the link's state and three pops the link does not carry, which live in the view's memory (`popped`
 * and `pinnedPopped`, forceGraphView.ts lines 375 and 384). Inferred by `search-pops.ts`: of every set of up to three
 * pops, this is the one whose picture has the owner's 43 files and the shells their picture names ("engine/src · 18",
 * "generator/src · 6", "explorer/src · 24"); the three opened directories' chips ("live-docs", "inspect", "history") are
 * in the picture as the chips a pop leaves (lines 1068 to 1109).
 */
const POPS = { popped: ["scripts/live-docs", "scripts/live-docs/inspect"], pinnedPopped: ["packages/engine/src/live-docs/history"] };
const ownerPage: Question = { ...link0, ...POPS };

const everything = spatialGraphOf(graph, () => true, [], "connections");
const allBeside = connectedNeighbours(everything.nodes, everything.links, l => linkPulls(l, "connections"));
const archetypeOf = new Map(graph.nodes.map(node => [node.id, node.archetype]));
const id = (e: string | { id: string }): string => typeof e === "string" ? e : e.id;
const uses = new Set(graph.links.filter(l => l.kind !== "containment").map(l => `${id(l.source)}\0${id(l.target)}`));

const isFile = (p: ReturnType<typeof picture>, node: string): boolean => p.data.nodes.some(n => n.id === node && n.directoryPath === undefined && n.archetype !== "related-doc");

function summarise(name: string, q: Question, detail = false) {
  const p = picture(graph, q);
  const shellOf = new Map<string, string>();
  for (const shell of p.shells) for (const file of shell.files) shellOf.set(file, shell.id);
  const statusOf = (other: string): string => {
    if (p.scopeHops.get(other) === 0) return p.asked.has(other) ? "asked about (pinned), a sphere at hop 0" : "asked about (a file of the opened directory, standing after its pop), a sphere at hop 0";
    if (shellOf.has(other)) return `a cell of ${shellOf.get(other)}${p.held.pinned.shells.some(s => s.id === shellOf.get(other)) ? ", the opened directory's bubble at hop 0" : ", a shell one step away"}`;
    if (p.held.lone.includes(other)) return "a lone file, a sphere at hop 1";
    if (p.held.released.includes(other)) return "released by a pop, a sphere at hop 1";
    if (!p.data.nodes.some(n => n.id === other)) return `of a kind switched off (${archetypeOf.get(other)})`;
    return "not drawn";
  };
  const beforeRest = new Set(p.linksBeforeRest.flatMap(l => [id(l.source), id(l.target)]));
  // The chain that brought each sphere to the edge (`nextStepFiles`): from what was asked about (hop 0), through files a
  // pop released, which stand and reach a step further; a lone file reaches nothing.
  const released = new Set(p.held.released);
  const chainTo = new Map<string, string[]>();
  let ring = [...p.scopeHops].filter(([, hop]) => hop === 0).map(([at]) => at);
  for (const at of ring) chainTo.set(at, [at]);
  while (ring.length) {
    const next: string[] = [];
    for (const at of ring) {
      if (p.scopeHops.get(at) !== 0 && !released.has(at)) continue;
      for (const other of [...(p.scope.beside.get(at) ?? [])].sort()) {
        if (chainTo.has(other) || !(released.has(other) || p.held.lone.includes(other))) continue;
        chainTo.set(other, [...chainTo.get(at)!, other]);
        next.push(other);
      }
    }
    ring = next;
  }
  const orphans = p.orphans.map(o => {
    const incident = p.shownLinks.filter(l => id(l.source) === o || id(l.target) === o).map(l => (id(l.source) === o ? id(l.target) : id(l.source)));
    return { id: o, as: p.held.lone.includes(o) ? "lone" : p.held.released.includes(o) ? "released" : `hop ${p.scopeHops.get(o)}`,
      broughtBy: chainTo.get(o) ?? [],
      hiddenBy: !(p.scope.beside.get(o)?.size) ? "nothing: it has no connection of a kind shown (a group of one)" : beforeRest.has(o) ? "the rule of rest (its wire is in the picture; a hover shows it)" : "the zero-hop cut (no wire in the picture; a hover shows none)",
      named: p.held.lone.includes(o), more: p.held.beyond.get(o) ?? 0, wiresBeforeTheZeroHopCut: incident.sort(),
      neighbours: [...(allBeside.get(o) ?? [])].sort().map(other => ({ id: other,
        how: [uses.has(`${o}\0${other}`) ? "uses it" : "", uses.has(`${other}\0${o}`) ? "is used by it" : ""].filter(Boolean).join(" and "), is: statusOf(other) })) };
  });
  const fileSpheres = p.spheres.filter(s => isFile(p, s));
  // The forms, in this state.
  const lone = p.held.lone;
  const ancestorShell = lone.filter(l => p.held.shells.some(s => l.startsWith(`${s.directory}/`)));
  const s = { name, question: q, hopsShown: p.hopsShown, fileSpheres: fileSpheres.length, shells: p.held.shells.map(x => `${x.name} · ${x.files.length}`),
    pinnedShells: p.held.pinned.shells.map(x => `${x.name} · ${x.files.length}`), lone: lone.length, released: p.held.released.length,
    wiresDrawn: p.links.length, wiresBeforeTheRuleOfRest: p.linksBeforeRest.length, wiresBeforeTheZeroHopCut: p.shownLinks.length, orphans: orphans.length,
    orphansByTheCut: orphans.filter(o => o.hiddenBy.startsWith("the zero-hop cut")).length, orphansByTheRuleOfRest: orphans.filter(o => beforeRest.has(o.id)).length,
    orphansWithNoConnection: orphans.filter(o => o.hiddenBy.startsWith("nothing")).length,
    orphansLone: orphans.filter(o => o.as === "lone").length, orphansReleased: orphans.filter(o => o.as === "released").length,
    floatingShells: p.floatingShells,
    formA: { wiresAdded: orphans.filter(o => o.wiresBeforeTheZeroHopCut.length).length, everyCutWireToThem: new Set(p.shownLinks.filter(l => p.orphans.includes(id(l.source)) || p.orphans.includes(id(l.target))).map(l => `${id(l.source)}\0${id(l.target)}`)).size,
      orphansWithNoWireToGive: orphans.filter(o => !o.wiresBeforeTheZeroHopCut.length).map(o => o.id) },
    formB: { spheresRemoved: lone.length, orphansLeft: orphans.filter(o => o.as !== "lone").length },
    formC: { loneWithADrawnAncestorShell: ancestorShell },
    orphanList: orphans };
  log(`\n## ${name}\n  file spheres ${s.fileSpheres}; shells ${s.shells.join(", ") || "none"}; opened directory's bubbles ${s.pinnedShells.join(", ") || "none"}; lone ${s.lone}, released ${s.released}; wires drawn at rest ${s.wiresDrawn} (${s.wiresBeforeTheRuleOfRest} before the rule of rest, ${s.wiresBeforeTheZeroHopCut} before the zero-hop cut)`);
  log(`  spheres with no drawn wire and no wrapper: ${s.orphans} (lone ${s.orphansLone}, released ${s.orphansReleased}; ${s.orphansByTheCut} by the zero-hop cut, ${s.orphansByTheRuleOfRest} by the rule of rest, ${s.orphansWithNoConnection} with no connection at all); shells no drawn wire reaches: ${s.floatingShells.length}`);
  if (detail) for (const o of orphans) {
    log(`  - ${o.id}: ${o.as}${o.named ? ", named at rest" : ", unnamed at rest"}${o.more ? `, title says ${o.more} more connected` : ""}; hidden by ${o.hiddenBy}; brought by ${o.broughtBy.join(" → ") || "nothing: asked about, or a group alone"}; wires before the zero-hop cut: ${o.wiresBeforeTheZeroHopCut.join(", ") || "none"}`);
    for (const n of o.neighbours) log(`      ${(n.how || "?").padEnd(28)} ${n.id}: ${n.is}`);
  } else if (orphans.length) log(`  ${orphans.map(o => o.id).join(", ")}`);
  out[name] = s;
  return s;
}

// Question 1 to 3: the owner's page.
summarise("the link alone, opened fresh (no pops)", link0);
const owner = summarise("the owner's page: the link and its three pops", ownerPage, true);

// The forms that change the rule, counted in the owner's page.
log("\n# Forms that change a rule, in the owner's page");
summarise("form: the zero-hop cut as it is, the rule of rest lifted", { ...ownerPage, ignoreRestRule: true });
summarise("form: the opened directory's standing files count as asked about at rest", { ...ownerPage, membersAsked: true });
for (const form of ["released-asked", "edge-from-asked"] as const) {
  summarise(`form: ${form}`, { ...ownerPage, form });
  summarise(`form: ${form}, and the opened directory's standing files count as asked about at rest`, { ...ownerPage, form, membersAsked: true }, form === "edge-from-asked");
  summarise(`form: ${form}, the rule of rest lifted`, { ...ownerPage, form, ignoreRestRule: true });
}

// Question 4: the same state reached by presses, in the link's retention order, then the pops.
log("\n# Arrival: the archipelago, the retention order's steps, then the pops");
const order = (snapshot.retentionOrder ?? []).map(key => JSON.parse(key) as [string, string]);
const arrival: Array<{ step: string; orphans: number }> = [];
let pins: string[] = [], dirs: string[] = [];
const step = (label: string, q: Question) => { const s = summarise(`arrival: ${label}`, q); arrival.push({ step: label, orphans: s.orphans }); return s; };
step("the archipelago, nothing asked", { ...link0, pins: [], directories: [] });
for (const [kind, what] of order) {
  if (kind === "pin") pins = [...pins, what]; else dirs = [...dirs, what];
  step(`+ ${kind} ${what}`, { ...link0, pins, directories: dirs });
}
const checks: Array<[number, ReturnType<typeof summarise>]> = [[0, arrivalLast()]];
function arrivalLast() { return summarise("arrival: the link's state, as the page opens it", { ...link0, pins, directories: dirs }); }
checks.push([1, step("+ pop of the opened directory history", { ...link0, pins, directories: dirs, pinnedPopped: POPS.pinnedPopped })]);
checks.push([2, step("+ pop of the shell scripts/live-docs", { ...link0, pins, directories: dirs, pinnedPopped: POPS.pinnedPopped, popped: ["scripts/live-docs"] })]);
const last = step("+ pop of the shell scripts/live-docs/inspect", ownerPage);
checks.push([3, last]);
// Against the page's own buffers, read by `browser.ts` through the lane at the same steps.
const browserFile = path.join(here, "browser-output.json");
if (fs.existsSync(browserFile)) {
  const rows = JSON.parse(fs.readFileSync(browserFile, "utf8")) as Array<{ label: string; spheres: number; lineless: string[] }>;
  const agree = checks.map(([index, s]) => ({ page: rows[index].label, pageSpheres: rows[index].spheres, probeSpheres: s.fileSpheres,
    sameLineless: JSON.stringify(rows[index].lineless) === JSON.stringify(s.orphanList.map(o => o.id)) }));
  out.agreesWithThePage = agree;
  log("\n# Against the page's buffers");
  for (const row of agree) log(`  ${row.page}: page ${row.pageSpheres} file spheres, probe ${row.probeSpheres}; the same line-less spheres: ${row.sameLineless}`);
}
out.arrivalEqualsFresh = JSON.stringify(last.orphanList.map(o => o.id)) === JSON.stringify(owner.orphanList.map(o => o.id));
out.arrival = arrival;
log(`\nThe arrival's last picture has the same line-less spheres as the owner's page computed fresh: ${out.arrivalEqualsFresh}`);
log("\n# Pops kept, pins released one at a time");
for (const pin of ownerPins) summarise(`pops kept, without ${pin}`, { ...ownerPage, pins: ownerPins.filter(p => p !== pin) });
summarise("pops kept, no pins (the directory alone)", { ...ownerPage, pins: [] });
summarise("pins kept, the pop of scripts/live-docs wrapped again", { ...ownerPage, popped: [] });

// Question 5: how common, with no pop and with each one shell popped in turn.
log("\n# Other states: no pop, then each shell of the picture popped alone");
const five = ["packages/engine/src/live-docs/archetype.ts", "packages/explorer/src/client/views/forceGraphView.ts", "packages/stored-form/src/storedForm.ts",
  "scripts/live-docs/inspect.ts", "packages/generator/src/generator.ts"];
for (const file of five) if (!graph.nodes.some(node => node.id === file)) throw new Error(`No ${file}`);
const states: Array<[string, Question]> = [
  ["one file pinned: packages/explorer/src/shared/staticBuilder.ts", { pins: ["packages/explorer/src/shared/staticBuilder.ts"], directories: [], hops: 0 }],
  ["one directory retained: packages/engine/src/live-docs", { pins: [], directories: ["packages/engine/src/live-docs"], hops: 0 }],
  [`five files pinned: ${five.join(", ")}`, { pins: five, directories: [], hops: 0 }],
  ["the link with Show Tests on", { ...link0, showTests: true }],
  ["the link at Hops 1", { ...link0, hops: 1 }],
  ["one directory retained at Hops 1: packages/engine/src/live-docs", { pins: [], directories: ["packages/engine/src/live-docs"], hops: 1 }],
  ["one file pinned at Hops 1: packages/explorer/src/shared/staticBuilder.ts", { pins: ["packages/explorer/src/shared/staticBuilder.ts"], directories: [], hops: 1 }],
  ["the owner's page with Show Tests on", { ...ownerPage, showTests: true }],
  ["the owner's page at Hops 1", { ...ownerPage, hops: 1 }]
];
const common: Record<string, unknown> = {};
for (const [name, q] of states) {
  const base = summarise(name, q);
  const p = picture(graph, q);
  const sweep = p.held.shells.filter(shell => !(q.popped ?? []).includes(shell.directory)).map(shell => {
    const s = picture(graph, { ...q, popped: [...(q.popped ?? []), shell.directory] });
    return { pop: shell.directory, files: shell.files.length, released: s.held.released.length, orphans: s.orphans.length, floatingShells: s.floatingShells.length };
  });
  log(`  each shell popped alone: ${sweep.map(x => `${x.pop} (${x.files}) → ${x.orphans} line-less${x.floatingShells ? `, ${x.floatingShells} shells unwired` : ""}`).join("; ") || "no shell"}`);
  common[name] = { orphans: base.orphans, floatingShells: base.floatingShells.length, sweep };
}
out.common = common;

fs.writeFileSync(path.join(here, "probe-output.json"), `${JSON.stringify(out, null, 1)}\n`);
