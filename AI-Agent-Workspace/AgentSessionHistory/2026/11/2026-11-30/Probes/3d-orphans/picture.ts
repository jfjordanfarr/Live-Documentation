/**
 * The 3D Local Map's picture in the Connections layout with a wrapper on, composed from the page's own pure modules in
 * the order `render()` in `forceGraphView.ts` composes it (lines 1628 to 1913 at `5851e80b2`): the filters, what was
 * asked about, the scope, the horizon, the shells, the lone files, the wires drawn. Positions, the reveal and the
 * simulation are left out; nothing here decides what stands or what is wired that the page does not decide the same way.
 *
 * A probe of 2026-12-01 (filed with the dev day of 2026-11-30), historical. Run from the repository root with
 * `npx tsx --tsconfig ./tsconfig.base.json <this folder>/probe.ts`.
 */
import * as fs from "node:fs";
import { getDefaultTuning } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { spatialGraphOf } from "../../../../../../../packages/explorer/src/client/views/forceGraphData";
import { linkPulls } from "../../../../../../../packages/explorer/src/client/views/forceGraphLayout";
import { hopsDrawn, pinnedDirectories, spatialScope, wiresFromAsked, withoutUnreachedSeeds } from "../../../../../../../packages/explorer/src/client/views/forceGraphScope";
import { nextStepFiles, shellPicture } from "../../../../../../../packages/explorer/src/client/views/forceGraphShells";
import { documentsBesideAsked } from "../../../../../../../packages/explorer/src/client/views/forceGraphDocuments";
import { wrappedSeeds } from "../../../../../../../packages/explorer/src/client/views/forceGraphWrappers";
import { under } from "../../../../../../../packages/explorer/src/client/views/localView/directory-state";
import { explorerGraphOf } from "../../../../../../../packages/explorer/src/shared/graph";
import type { StaticExplorerData } from "../../../../../../../packages/explorer/src/shared/staticExplorerData";
import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../../../../../../packages/explorer/src/shared/types";

export function loadGraph(file = "dist/explorer/explorer-data.json"): ExplorerGraphPayload {
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as StaticExplorerData;
  return explorerGraphOf(data.graph);
}

export interface Question {
  pins: readonly string[];
  directories: readonly string[];
  hops: number;
  showTests?: boolean;
  showAssets?: boolean;
  /** Shells popped by a press, the only part of the picture the page keeps from the way taken (`popped`, line 375). */
  popped?: readonly string[];
  /** The pops of a pinned directory's bubble and the bubbles inside it, kept apart (`pinnedPopped`, line 384). */
  pinnedPopped?: readonly string[];
  /** A form a mend could take, for counting it; absent for the page's own rule. */
  form?: "released-asked" | "edge-from-asked";
  /** Count the wires the zero-hop rule keeps before the rule of rest hides the ones no end of which was asked about. */
  ignoreRestRule?: boolean;
  /** Count the opened directory's standing files as asked about for the rule of rest (a form, not the page's rule). */
  membersAsked?: boolean;
}

export function picture(graph: ExplorerGraphPayload, q: Question) {
  const tuning = { ...getDefaultTuning().forceGraph, hops: q.hops, groupWrappers: "skin" as const };
  const layout = "connections" as const;
  // includeNode, lines 1628 to 1640: a pinned file always; tests and assets by their switches.
  const includeNode = (node: ExplorerNodePayload): boolean => {
    if (q.pins.includes(node.id)) return true;
    const archetype = (node.archetype || "").toLowerCase();
    if (archetype === "test" && !q.showTests) return false;
    if (archetype === "asset" && !q.showAssets) return false;
    return true;
  };
  // Related and citing docs off: no document links.
  const data = spatialGraphOf(graph, includeNode, [], layout);
  const pulls = (link: { kind?: string }): boolean => linkPulls(link, layout);
  const asked = new Set<string>(q.pins);
  const hops = hopsDrawn(tuning, layout);
  const directories = [...q.directories].map(directoryAt0).sort();
  // Lines 1686 to 1689 (not the structure layout's cells): an open directory's files and hubs are asked about as a set.
  const members = new Set<string>();
  for (const node of data.nodes) {
    if (node.directoryPath === undefined ? directories.some(d => under(node.id, d))
      : directories.some(d => node.directoryPath === d || under(node.directoryPath!, d))) members.add(node.id);
  }
  const inPicture = new Set(data.nodes.map(node => node.id));
  for (const id of asked) if (!inPicture.has(id)) asked.delete(id);
  const hasQuestion = q.pins.length > 0 || directories.length > 0;
  const hopsShown = hops;
  const horizon = hasQuestion && tuning.beyondHops === "next-step";
  const reached = spatialScope(data.nodes, data.links, new Set([...asked, ...members]), hopsShown, pulls, { question: hasQuestion });
  const pinnedRoots = hasQuestion && hopsShown === 0 ? pinnedDirectories(directories) : [];
  const scope = horizon ? withoutUnreachedSeeds(reached, hopsShown) : reached;
  const byId = new Map(data.nodes.map(node => [node.id, node]));
  // Form "edge-from-asked" (not the page's rule): the edge is reckoned from what stands without the pops, so that a pop
  // releases only what was already one step from what was asked about and brings nothing further.
  const pathOf = (id: string): string | undefined => { const node = byId.get(id); return node && node.archetype !== "related-doc" ? node.codeRelativePath : undefined; };
  const edgeFromAsked = q.form === "edge-from-asked" && horizon;
  const hidden = edgeFromAsked ? nextStepFiles(scope.hidden, new Set(scope.hops.keys()), scope.beside, pathOf, tuning.shellDepth, new Set()) : scope.hidden;
  const held = shellPicture({ nodes: byId, links: data.links, shown: new Set(scope.hops.keys()), hidden,
    depth: tuning.shellDepth, popped: new Set(q.popped ?? []), beside: scope.beside, reach: horizon && !edgeFromAsked ? "next-step" : "everything",
    bundles: link => pulls(link) && link.kind !== "related-doc" && link.kind !== "cited-by",
    pinned: pinnedRoots.map(directory => ({ directory, files: [...members].filter(id => !asked.has(id) && under(id, directory)).sort() })), pinnedPopped: new Set(q.pinnedPopped ?? []) });
  // Lines 1802 to 1832.
  const scopeHops = new Map(scope.hops);
  for (const id of [...held.released, ...held.lone]) scopeHops.set(id, hopsShown + 1);
  const pinnedShells = new Set(held.pinned.shells.map(shell => shell.id));
  for (const shell of held.pinned.shells) for (const file of shell.files) scopeHops.delete(file);
  const isDocument = (id: string): boolean => byId.get(id)?.archetype === "related-doc";
  if (hasQuestion && hopsShown === 0) {
    const documents = documentsBesideAsked({ hops: scopeHops, beyond: held.beyond }, scope.beside, isDocument);
    for (const id of documents.documents) scopeHops.set(id, hopsShown + 1);
  }
  const shells = [...held.shells, ...held.pinned.shells];
  for (const shell of shells) scopeHops.set(shell.id, pinnedShells.has(shell.id) ? 0 : hopsShown + 1);
  // Lines 1909 to 1913: the wires drawn.
  const shownLinks = [...data.links.filter(link => scopeHops.has(link.source as string) && scopeHops.has(link.target as string)), ...held.wires];
  // Form "released-asked" (not the page's rule): at zero hops a wire is kept when an end was asked about or released by a pop.
  const releasedSet = new Set(held.released);
  const end = (e: string | { id: string }): string => typeof e === "string" ? e : e.id;
  const links = !(hasQuestion && hopsShown === 0) ? shownLinks
    : q.form === "released-asked" ? shownLinks.filter(link => [end(link.source), end(link.target)].some(id => scopeHops.get(id) === 0 || releasedSet.has(id)))
    : wiresFromAsked(shownLinks, scopeHops);
  const groups = wrappedSeeds(scope.groups);
  const shellIds = new Set(shells.map(shell => shell.id));
  const spheres = [...scopeHops.keys()].filter(id => !shellIds.has(id));
  // `isReferenceVisible`, lines 2210 to 2222 (2026-11-25): at rest, with something asked about, a reference wire is shown
  // only when an end was asked about (`askedAbout`: the pins and a pinned directory's bubble, line 1695 and 1864) or is a
  // shell; the rest wait for a hover. Containment and documents' wires are not references.
  const askedAbout = new Set(hasQuestion ? [...asked, ...pinnedShells] : []);
  // Form "membersAsked" (not the page's rule): the files of an opened directory standing after its bubble's pop, at hop 0, count as asked about at rest.
  if (q.membersAsked && hasQuestion) for (const [at, hop] of scopeHops) if (hop === 0) askedAbout.add(at);
  const isReference = (link: { kind?: string }): boolean => link.kind !== "containment" && link.kind !== "related-doc" && link.kind !== "cited-by";
  const atRest = (link: { source: string | { id: string }; target: string | { id: string }; kind?: string }): boolean => {
    if (!(isReference(link) && askedAbout.size > 0)) return true;
    const a = end(link.source), b = end(link.target);
    return askedAbout.has(a) || askedAbout.has(b) || shellIds.has(a) || shellIds.has(b);
  };
  const linksBeforeRest = links;
  const linksAtRest = links.filter(atRest);
  const wired = new Set<string>();
  for (const link of (q.ignoreRestRule ? linksBeforeRest : linksAtRest)) { wired.add(end(link.source)); wired.add(end(link.target)); }
  // A sphere is drawn alone when no drawn wire ends on it and no wrapper is drawn around it (a wrapped group's seed has its group's skin).
  const orphans = spheres.filter(id => !wired.has(id) && !groups.includes(id)).sort();
  // A shell one step away that no drawn wire reaches.
  const floatingShells = held.shells.map(shell => shell.id).filter(id => !wired.has(id)).sort();
  return { data, scope, held, scopeHops, links: q.ignoreRestRule ? linksBeforeRest : linksAtRest, linksBeforeRest, shownLinks, spheres, shells, groups, orphans, floatingShells, asked, members, pinnedRoots, hopsShown, tuning };
}

/** The view's `directoryAt` (line 609) is the identity outside a moment of the history. */
const directoryAt0 = (directory: string): string => directory;
