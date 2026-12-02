import { describe, expect, it } from "vitest";

import { LAYOUT_RANGES, readLayoutSettings } from "../layout-presets";
import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT } from "../persistence/compressed-url-state";
import { getDefaultTuning } from "../persistence/local-storage";
import { GROUP_WRAPPERS, type GroupWrappers, type SpatialLayout } from "../types";
import type { FileConnection } from "./fileConnections";
import { easeSpatialLayout, linkPulls } from "./forceGraphLayout";
import { connectedNeighbours, hopsDrawn, isConnectionsReferenceVisibleAtRest, leastHopsDrawn, pinnedDirectories, spatialScope, startHops, startOf, wiresFromAsked, withoutUnreachedSeeds, type StartableNode } from "./forceGraphScope";
import { shellPicture, type PinnedDirectory } from "./forceGraphShells";

/**
 * Zero hops, a trial (2026-11-27): what was asked about drawn as itself, what is one step away as a bubble for each
 * directory at the Shell Depth or a lone file, one wire to each, nothing else; a directory asked about is one bubble of
 * its files. The pictures are composed as the 3D view composes them (the scope, the horizon, the shells) and every
 * expectation below is written out by hand from the small graph drawn here, not computed by the functions under test.
 *
 *   app/core/hub.ts ── app/core/util.ts ── app/core/sub/deep.ts ── app/core/sub/deeper.ts
 *     │ ├── app/ui/view.ts ── app/ui/panel.ts (and hub ── panel)
 *     │ ├── lib/a.ts ── lib/c.ts
 *     │ ├── lib/b.ts (and view ── b)
 *     │ └── tools/one.ts (and one ── panel)
 *   far/x.ts ── far/y.ts, an island
 *
 * The hub is the most connected file, so the seed of the main group.
 */
type File = StartableNode & { codeRelativePath: string };
const file = (id: string): File => ({ id, publicSymbols: [], codeRelativePath: id });
const HUB = "app/core/hub.ts", UTIL = "app/core/util.ts", DEEP = "app/core/sub/deep.ts", DEEPER = "app/core/sub/deeper.ts";
const VIEW = "app/ui/view.ts", PANEL = "app/ui/panel.ts", A = "lib/a.ts", B = "lib/b.ts", C = "lib/c.ts", ONE = "tools/one.ts", X = "far/x.ts", Y = "far/y.ts";
const nodes = [HUB, UTIL, DEEP, DEEPER, VIEW, PANEL, A, B, C, ONE, X, Y].map(file);
const pair = (source: string, target: string): FileConnection & { kind: string } => ({ source, target, kind: "dependency", count: 1, forward: 1, backward: 0 });
const links = [pair(HUB, UTIL), pair(HUB, VIEW), pair(HUB, PANEL), pair(HUB, A), pair(HUB, B), pair(HUB, ONE),
  pair(UTIL, DEEP), pair(DEEP, DEEPER), pair(VIEW, PANEL), pair(A, C), pair(VIEW, B), pair(ONE, PANEL), pair(X, Y)];
const tuning = getDefaultTuning().forceGraph;
const pulls = (link: { kind?: string }): boolean => linkPulls(link, "connections", tuning);
const DEPTH = 1;

/** The picture at zero hops, as the view draws it: free spheres and bubbles each with its hop, and the wires drawn. */
function zeroHops(asked: readonly string[], pinned: readonly string[] = [], pinnedPopped: readonly string[] = [], popped: readonly string[] = []) {
  const members = nodes.filter(node => pinned.some(directory => node.id.startsWith(`${directory}/`))).map(node => node.id);
  const scope = withoutUnreachedSeeds(spatialScope(nodes, links, new Set([...asked, ...members]), 0, pulls, { question: true }), 0);
  const directories: PinnedDirectory[] = pinnedDirectories(pinned).map(directory => ({ directory, files: members.filter(id => !asked.includes(id) && id.startsWith(`${directory}/`)).sort() }));
  const held = shellPicture({ nodes, links, shown: new Set(scope.hops.keys()), hidden: scope.hidden, depth: DEPTH, popped: new Set(popped), beside: scope.beside,
    reach: "next-step", expandPops: false, bundles: link => pulls(link), pinned: directories, pinnedPopped: new Set(pinnedPopped) });
  const hops = new Map(scope.hops);
  for (const id of [...held.released, ...held.lone]) hops.set(id, 1);
  for (const shell of held.shells) hops.set(shell.id, 1);
  for (const shell of held.pinned.shells) { for (const id of shell.files) hops.delete(id); hops.set(shell.id, 0); }
  const shown = [...links.filter(link => hops.has(link.source) && hops.has(link.target)), ...held.wires];
  const bubbles = new Map([...held.shells, ...held.pinned.shells].map(shell => [shell.id, shell.files]));
  const free = new Map([...hops].filter(([id]) => !bubbles.has(id)));
  const wire = (link: { source: string; target: string; count: number }): string => `${[link.source, link.target].sort().join(" — ")} ×${link.count}`;
  return { scope, held, free, bubbles, hops, before: shown.map(wire).sort(), wires: wiresFromAsked(shown, hops).map(wire).sort(), rawWires: wiresFromAsked(shown, hops) };
}

describe("zero hops: a file", () => {
  it("draws the file, a lone dimmed file for each directory with one neighbour, and one wire to each", () => {
    const picture = zeroHops([A]);
    expect(picture.free).toEqual(new Map([[A, 0], [HUB, 1], [C, 1]]));
    expect(picture.bubbles.size).toBe(0);
    expect(picture.wires).toEqual([`${HUB} — ${A} ×1`, `${A} — ${C} ×1`].sort());
  });

  it("gathers a directory's neighbours into one bubble at the Shell Depth, wired once with their count", () => {
    const picture = zeroHops([VIEW]);
    // The view's three neighbours stand one step away: the hub and the panel in app, as one bubble; b, alone of lib, as itself.
    expect(picture.free).toEqual(new Map([[VIEW, 0], [B, 1]]));
    expect([...picture.bubbles]).toEqual([["shell:app", [HUB, PANEL]]]);
    expect(picture.wires).toEqual([`${VIEW} — shell:app ×2`, `${VIEW} — ${B} ×1`].sort());
  });
});

describe("zero hops: a file that is its group's seed", () => {
  it("is drawn as any file is, never as the bubble of its whole group", () => {
    // As a layout's start, the seed alone stands for its group: named by its size and wrapped whole.
    const start = spatialScope(nodes, links, new Set([HUB]), 0, pulls);
    expect(start.groups.get(HUB)).toBe(10);
    // Asked about, it stands for itself, and its group's other files are left out, to be held one step at a time.
    const picture = zeroHops([HUB]);
    expect(picture.scope.groups.size).toBe(0);
    expect(picture.scope.hidden).toEqual([UTIL, DEEP, DEEPER, PANEL, VIEW, A, B, C, ONE].sort());
    expect(picture.free).toEqual(new Map([[HUB, 0], [ONE, 1]]));
    expect([...picture.bubbles]).toEqual([["shell:app", [UTIL, PANEL, VIEW].sort()], ["shell:lib", [A, B]]]);
    expect(picture.wires).toEqual([`${HUB} — shell:app ×3`, `${HUB} — shell:lib ×2`, `${HUB} — ${ONE} ×1`].sort());
  });

  it("leaves out the wires among the neighbours, which answer no question asked", () => {
    const picture = zeroHops([HUB]);
    expect(picture.before).toEqual([`${HUB} — shell:app ×3`, `${HUB} — shell:lib ×2`, `${HUB} — ${ONE} ×1`, "shell:app — shell:lib ×1", `shell:app — ${ONE} ×1`].sort());
    expect(picture.before.filter(wire => !picture.wires.includes(wire))).toEqual(["shell:app — shell:lib ×1", `shell:app — ${ONE} ×1`].sort());
  });
});

describe("zero hops: a directory", () => {
  it("is one bubble of every file under it, wired once to each bubble and lone file one step away, with no wire among its cells", () => {
    const picture = zeroHops([], ["app/core"]);
    // The directory's four files are its cells, not spheres of their own; c, two steps from it, is not held.
    expect([...picture.bubbles]).toEqual([["shell:app/ui", [PANEL, VIEW].sort()], ["shell:lib", [A, B]], ["shell:app/core", [HUB, UTIL, DEEP, DEEPER].sort()]]);
    expect(picture.hops.get("shell:app/core")).toBe(0);
    expect(picture.free).toEqual(new Map([[ONE, 1]]));
    expect(picture.held.shells.find(shell => shell.id === "shell:app/core")).toBeUndefined();
    expect(picture.held.pinned.shells.map(shell => [shell.id, shell.name])).toEqual([["shell:app/core", "core"]]);
    expect(picture.wires).toEqual(["shell:app/core — shell:app/ui ×2", "shell:app/core — shell:lib ×2", `shell:app/core — ${ONE} ×1`].sort());
    // Its cells wear no count of more: they are not spheres of their own.
    for (const id of [HUB, UTIL, DEEP, DEEPER]) expect(picture.held.beyond.has(id)).toBe(false);
  });

  it("opens one level when popped: its own files stand with their wires, its subdirectory stays a bubble", () => {
    const picture = zeroHops([], ["app/core"], ["app/core"]);
    expect(picture.held.pinned.standing).toEqual([HUB, UTIL]);
    expect(picture.held.pinned.shells.map(shell => [shell.id, shell.files])).toEqual([["shell:app/core/sub", [DEEP, DEEPER].sort()]]);
    expect(picture.free).toEqual(new Map([[HUB, 0], [UTIL, 0], [ONE, 1]]));
    // The pop opens what was asked about and nothing around it: the neighbours' bubbles are as before.
    expect(picture.held.shells.map(shell => shell.id)).toEqual(["shell:app/ui", "shell:lib"]);
    expect(picture.wires).toEqual([`${HUB} — ${UTIL} ×1`, `${UTIL} — shell:app/core/sub ×1`, `${HUB} — shell:app/ui ×2`, `${HUB} — shell:lib ×2`, `${HUB} — ${ONE} ×1`].sort());
  });

  it("keeps a file asked about directly out of the bubble, standing for itself", () => {
    const picture = zeroHops([UTIL], ["app/core"]);
    expect(picture.bubbles.get("shell:app/core")).toEqual([HUB, DEEP, DEEPER].sort());
    expect(picture.free.get(UTIL)).toBe(0);
    expect(picture.wires).toContain(`${UTIL} — shell:app/core ×2`);
  });

  it("draws a directory inside another asked about within the outer bubble, and never the scan root as one", () => {
    expect(pinnedDirectories(["app/core", "app", "lib", "app/core/sub", "lib"])).toEqual(["app", "lib"]);
    // The scan root opened (Whole) asks for every file: no directory inside it is a bubble of its own.
    expect(pinnedDirectories([""])).toEqual([]);
    expect(pinnedDirectories(["", "app/core", "lib"])).toEqual([]);
  });

  it("releases only what a popped neighbour shell held at zero hops, leaving zero line-less spheres and zero unwired shells (2026-12-01)", () => {
    const degreeOf = (picture: ReturnType<typeof zeroHops>): Map<string, number> => {
      const counts = new Map<string, number>();
      for (const id of picture.hops.keys()) counts.set(id, 0);
      for (const link of picture.rawWires) {
        counts.set(link.source, (counts.get(link.source) ?? 0) + 1);
        counts.set(link.target, (counts.get(link.target) ?? 0) + 1);
      }
      return counts;
    };
    // Popping lib around hub releases a.ts and b.ts, NOT 2-hop neighbour c.ts.
    const poppedLib = zeroHops([HUB], [], [], ["lib"]);
    expect(poppedLib.held.released).toEqual([A, B]);
    expect(poppedLib.hops.has(C)).toBe(false);
    expect([...poppedLib.bubbles.keys()]).toEqual(["shell:app"]);
    expect([...degreeOf(poppedLib).values()].every(degree => degree > 0)).toBe(true);

    // Popping app around hub releases util.ts and inner sub-shell app/ui (panel, view), NOT 2-hop deep.ts or deeper.ts.
    const poppedApp = zeroHops([HUB], [], [], ["app"]);
    expect(poppedApp.held.released).toEqual([UTIL]);
    expect(poppedApp.hops.has(DEEP)).toBe(false);
    expect(poppedApp.hops.has(DEEPER)).toBe(false);
    expect([...poppedApp.bubbles.keys()].sort()).toEqual(["shell:app/ui", "shell:lib"]);
    expect([...degreeOf(poppedApp).values()].every(degree => degree > 0)).toBe(true);

    // Popping the inner sub-shell app/ui too leaves every sphere wired directly to hub, with zero orphans.
    const poppedUi = zeroHops([HUB], [], [], ["app", "app/ui"]);
    expect(poppedUi.held.released).toEqual([UTIL, PANEL, VIEW].sort());
    expect(poppedUi.hops.has(DEEP)).toBe(false);
    expect([...degreeOf(poppedUi).values()].every(degree => degree > 0)).toBe(true);

    // Opening a pinned directory AND popping a neighbour shell keeps every released sphere wired and shows
    // internal hop-0 chords at rest via isConnectionsReferenceVisibleAtRest even when askedAbout names only the directory.
    const both = zeroHops([], ["app/core"], ["app/core"], ["lib"]);
    expect(both.held.released).toEqual([A, B]);
    expect(both.hops.has(C)).toBe(false);
    expect([...degreeOf(both).values()].every(degree => degree > 0)).toBe(true);
    const context = { askedAbout: new Set(["shell:app/core"]), scopeHops: both.hops, shells: new Set(both.bubbles.keys()), hovered: null, hasPath: false };
    expect(isConnectionsReferenceVisibleAtRest(HUB, UTIL, context)).toBe(true);
    expect(isConnectionsReferenceVisibleAtRest(UTIL, "shell:app/core/sub", context)).toBe(true);
    expect(isConnectionsReferenceVisibleAtRest(HUB, A, context)).toBe(true);
    // Peer-to-peer file chords among hop-1 neighbours remain hidden at rest.
    expect(isConnectionsReferenceVisibleAtRest(A, B, context)).toBe(false);
    expect(isConnectionsReferenceVisibleAtRest(ONE, A, context)).toBe(false);
  });

  it("draws a lone file's wires at rest as its shell's would be drawn, so that no sphere stands with none (2026-12-02)", () => {
    // Pinned `types.ts` at one hop, `parity-ledger.json` stood alone with no wire drawn: the only hidden file of its
    // directory, it stands where a shell would, and its one reference runs to `pathfind.ts`, a file one hop out, so
    // the wire is a chord between two files beyond what was asked about, hidden at rest; a shell there keeps its wire.
    const asked = "src/types.ts", partner = "src/pathfind.ts", lone = "tests/ledger.json";
    const context = { askedAbout: new Set([asked]), scopeHops: new Map([[asked, 0], [partner, 1], [lone, 2]]), shells: new Set<string>(), hovered: null, hasPath: false };
    expect(isConnectionsReferenceVisibleAtRest(lone, partner, { ...context, lone: new Set([lone]) })).toBe(true);
    expect(isConnectionsReferenceVisibleAtRest(partner, lone, { ...context, lone: new Set([lone]) })).toBe(true);
    // A shell in its place keeps the same wire; a chord between two files beyond the subject stays hidden.
    expect(isConnectionsReferenceVisibleAtRest("shell:tests", partner, { ...context, shells: new Set(["shell:tests"]) })).toBe(true);
    expect(isConnectionsReferenceVisibleAtRest(lone, partner, context)).toBe(false);
  });
});

describe("the control", () => {
  it("offers zero first and as the default (the owner's word, 2026-11-27), and a saved state or a shared link carrying zero comes back as zero", () => {
    expect(LAYOUT_RANGES.forceGraph.hops).toEqual([0, 4, 1]);
    expect(getDefaultTuning().forceGraph.hops).toBe(0);
    // A shared link carrying one, as every link written while one was the default does, still opens at one.
    expect(decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: { forceGraph: { hops: 1 } } })).layout?.forceGraph?.hops).toBe(1);
    // A saved tuning and a link's layout are both read through the ranges.
    expect(readLayoutSettings({ forceGraph: { hops: 0 } })?.forceGraph?.hops).toBe(0);
    expect(readLayoutSettings({ forceGraph: { hops: -3 } })?.forceGraph?.hops).toBe(0);
    expect(decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: { forceGraph: { hops: 0 } } })).layout?.forceGraph?.hops).toBe(0);
  });
});

describe("the start at the default of zero hops", () => {
  it("in Structure is still the root with its children, at least one level, and in Connections the archipelago", () => {
    const tree: StartableNode[] = [{ id: "directory:", publicSymbols: [], directoryPath: "" }, { id: "directory:src", publicSymbols: [], directoryPath: "src" },
      { id: "src/a.ts", publicSymbols: [], codeRelativePath: "src/a.ts" }, { id: "readme.md", publicSymbols: [], codeRelativePath: "readme.md" }];
    const contains = (source: string, target: string) => ({ source, target, count: 1, kind: "containment" });
    const containment = [contains("directory:", "directory:src"), contains("directory:src", "src/a.ts"), contains("directory:", "readme.md")];
    const structure = (link: { kind?: string }): boolean => linkPulls(link, "structure", tuning);
    const defaults = getDefaultTuning().forceGraph;
    expect(defaults.hops).toBe(0);
    for (const groupWrappers of GROUP_WRAPPERS) {
      const start = spatialScope(tree, containment, startOf(tree, containment, "structure", structure), startHops("structure", { ...defaults, groupWrappers }), structure);
      // The root and its children, never the root alone; the grandchild waits for a raised lever.
      expect(new Set(start.hops.keys()), groupWrappers).toEqual(new Set(["directory:", "directory:src", "readme.md"]));
      expect(startHops("structure", { hops: 3, groupWrappers })).toBe(3);
      expect(startHops("connections", { ...defaults, groupWrappers })).toBe(0);
      expect(startHops("connections", { hops: 3, groupWrappers })).toBe(0);
    }
  });
});

describe("with Group Wrappers Off, and in the structure layout, the smallest picture is one hop (2026-11-27)", () => {
  // Written out by hand: Off has no bubble to stand for what is one step away, and in Structure zero around a file is the
  // file and its folder's hub with nothing to open, so zero is drawn at one hop in either; in Connections with any
  // wrapper on, and at one to four hops whatever the layout and the wrappers, the hops are drawn as chosen.
  const drawn: Record<SpatialLayout, Record<GroupWrappers, readonly number[]>> = {
    connections: { "off": [1, 1, 2, 3, 4], "skin": [0, 1, 2, 3, 4], "cloud": [0, 1, 2, 3, 4], "cloud-rim": [0, 1, 2, 3, 4] },
    structure: { "off": [1, 1, 2, 3, 4], "skin": [1, 1, 2, 3, 4], "cloud": [1, 1, 2, 3, 4], "cloud-rim": [1, 1, 2, 3, 4] }
  };
  const fewest: Record<SpatialLayout, Record<GroupWrappers, number>> = {
    connections: { "off": 1, "skin": 0, "cloud": 0, "cloud-rim": 0 },
    structure: { "off": 1, "skin": 1, "cloud": 1, "cloud-rim": 1 }
  };
  const layouts: readonly SpatialLayout[] = ["connections", "structure"];

  it("draws each choice of Hops Shown under each layout and each choice of Group Wrappers", () => {
    for (const layout of layouts) expect(Object.keys(drawn[layout]).sort()).toEqual([...GROUP_WRAPPERS].sort());
    for (const layout of layouts) for (const groupWrappers of GROUP_WRAPPERS) for (let hops = 0; hops <= 4; hops++) {
      expect(hopsDrawn({ hops, groupWrappers }, layout), `${layout}, ${groupWrappers} at ${hops}`).toBe(drawn[layout][groupWrappers][hops]);
    }
  });

  it("offers zero only in Connections with a wrapper on, and one at the least otherwise", () => {
    for (const layout of layouts) for (const groupWrappers of GROUP_WRAPPERS) {
      expect(leastHopsDrawn(groupWrappers, layout), `${layout}, ${groupWrappers}`).toBe(fewest[layout][groupWrappers]);
    }
  });

  it("eases headlessly, as the page draws, the one-hop picture for zero chosen with the wrappers Off", () => {
    const shown = (hops: number, groupWrappers: GroupWrappers): string[] =>
      easeSpatialLayout(nodes, links, { ...tuning, hops, groupWrappers }, "connections", { maxTicks: 0, reveal: { asked: new Set([A]) } }).nodes.map(node => node.id).sort();
    // A, its neighbours the hub and c, and the island's seed one past the hops.
    expect(shown(0, "off")).toEqual([A, C, HUB, X].sort());
    expect(shown(0, "off")).toEqual(shown(1, "off"));
    // With a wrapper on, zero is zero: a, and the island's seed.
    expect(shown(0, "skin")).toEqual([A, X].sort());
  });

  it("eases headlessly, as the page draws, the one-level picture for zero chosen in the structure layout, a wrapper on", () => {
    // A file asked about in Structure stands with its folder's hub; at one level the folder's other children and its
    // parent's hub stand around them. Written out by hand for a small tree.
    const tree: StartableNode[] = [{ id: "directory:", publicSymbols: [], directoryPath: "" }, { id: "directory:src", publicSymbols: [], directoryPath: "src" },
      { id: "directory:src/lib", publicSymbols: [], directoryPath: "src/lib" }, { id: "src/a.ts", publicSymbols: [], codeRelativePath: "src/a.ts" },
      { id: "src/b.ts", publicSymbols: [], codeRelativePath: "src/b.ts" }, { id: "src/lib/c.ts", publicSymbols: [], codeRelativePath: "src/lib/c.ts" },
      { id: "readme.md", publicSymbols: [], codeRelativePath: "readme.md" }];
    const contains = (source: string, target: string) => ({ source, target, count: 1, kind: "containment" });
    const containment = [contains("directory:", "directory:src"), contains("directory:", "readme.md"), contains("directory:src", "src/a.ts"),
      contains("directory:src", "src/b.ts"), contains("directory:src", "directory:src/lib"), contains("directory:src/lib", "src/lib/c.ts")];
    const shown = (hops: number): string[] =>
      easeSpatialLayout(tree, containment, { ...tuning, hops, groupWrappers: "skin" }, "structure", { maxTicks: 0, reveal: { asked: new Set(["src/a.ts", "directory:src"]) } }).nodes.map(node => node.id).sort();
    expect(shown(0)).toEqual(["directory:", "directory:src", "directory:src/lib", "src/a.ts", "src/b.ts"]);
    expect(shown(0)).toEqual(shown(1));
  });
});

describe("one hop and more are as before", () => {
  it("a question's scope at one to four hops is the start's, for every file asked about", () => {
    for (const id of nodes.map(node => node.id)) for (let hops = 1; hops <= 4; hops++) {
      expect(spatialScope(nodes, links, new Set([id]), hops, pulls, { question: true }), `${id} at ${hops}`).toEqual(spatialScope(nodes, links, new Set([id]), hops, pulls));
    }
  });

  it("draws every wire at one hop, the neighbours' among them", () => {
    const scope = spatialScope(nodes, links, new Set([HUB]), 1, pulls, { question: true });
    expect(new Set(scope.hops.keys())).toEqual(new Set([HUB, UTIL, VIEW, PANEL, A, B, ONE, X]));
    expect(connectedNeighbours(nodes, links, pulls).get(VIEW)).toEqual(new Set([HUB, PANEL, B]));
  });
});
