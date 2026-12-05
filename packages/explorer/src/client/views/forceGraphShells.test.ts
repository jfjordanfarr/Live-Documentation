import { describe, expect, it } from "vitest";

import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../shared/types";
import { getDefaultTuning } from "../persistence/local-storage";
import type { FileConnection } from "./fileConnections";
import { directoryNodeId, spatialGraphOf } from "./forceGraphData";
import { bodyChanges } from "./forceGraphEmphasis";
import { framedOffset, linkPulls, shellRadiusOf, spatialNodeRadius, type SpatialLink } from "./forceGraphLayout";
import { connectedNeighbours, spatialScope, type StartableNode } from "./forceGraphScope";
import { bodyGaps, bodyShape, bodySteps, directoryAt, DRAWN_FILES, HAND_OPENING, innerShape, nextStepFiles, packBall, packHand, packPlate, partitionHidden, pictureVeils, PLATE_GAP_SHARE, poppedAfter, releaseOf, shellDirectory, shellId, shellPicture,
  structureCells, structureSpokes, VEILED_BAG_DEPTH, VEILED_MAX_BAGS, VEILED_MIN_COVERED_SHARE, VEILED_MIN_RADIUS_SHARE, veiledUnits, type ShellPartition } from "./forceGraphShells";
import { wrapperHull, type WrapperHull } from "./forceGraphWrappers";

const tuning = getDefaultTuning().forceGraph;
const file = (id: string, symbols = 0): StartableNode => ({ id, publicSymbols: Array.from({ length: symbols }, (_, i) => `s${i}`), codeRelativePath: id });

/** Ten hidden files over a small tree: a deep pair, a directory's own file and a lone subdirectory file, a pair elsewhere, lone files. */
const HIDDEN = ["packages/explorer/src/a.ts", "packages/explorer/src/b.ts", "packages/explorer/views/c.ts", "packages/explorer/d.ts",
  "packages/cli/e.ts", "packages/cli/f.ts", "packages/engine/g.ts", "tests/x.ts", "tests/y.ts", "root.ts"];
const hidden = HIDDEN.map(id => ({ id, path: id }));

const shellsOf = (partition: ShellPartition): Record<string, readonly string[]> => Object.fromEntries(partition.shells.map(shell => [shell.directory, shell.files]));
const namesOf = (partition: ShellPartition): string[] => partition.shells.map(shell => shell.name);
/** Every file beyond the hops is held, released or lone, and once only: a partition loses nothing. */
function accountsForAll(partition: ShellPartition, files: readonly string[]): void {
  const counted = [...partition.shells.flatMap(shell => shell.files), ...partition.released, ...partition.lone].sort();
  expect(counted).toEqual([...files].sort());
}

describe("the shells' partition of the hidden files by directory", () => {
  it("holds each directory's files beyond the hops at the Shell Depth, two files or more to a shell, the rest lone", () => {
    const two = partitionHidden(hidden, 2, new Set());
    expect(shellsOf(two)).toEqual({
      "packages/cli": ["packages/cli/e.ts", "packages/cli/f.ts"],
      "packages/explorer": ["packages/explorer/d.ts", "packages/explorer/src/a.ts", "packages/explorer/src/b.ts", "packages/explorer/views/c.ts"],
      // A directory shallower than the depth holds its own files.
      tests: ["tests/x.ts", "tests/y.ts"]
    });
    expect(two.lone).toEqual(["packages/engine/g.ts", "root.ts"]);
    expect(two.released).toEqual([]);
    expect(two.shells.map(shell => shell.id)).toEqual(["shell:packages/cli", "shell:packages/explorer", "shell:tests"]);
    expect(namesOf(two)).toEqual(["cli", "explorer", "tests"]);
    accountsForAll(two, HIDDEN);
  });

  it("holds more in fewer shells at depth 1, and fewer in more at depth 3", () => {
    const one = partitionHidden(hidden, 1, new Set());
    expect(shellsOf(one)).toEqual({ packages: HIDDEN.filter(id => id.startsWith("packages/")).sort(), tests: ["tests/x.ts", "tests/y.ts"] });
    expect(one.lone).toEqual(["root.ts"]);
    const three = partitionHidden(hidden, 3, new Set());
    expect(shellsOf(three)).toEqual({ "packages/cli": ["packages/cli/e.ts", "packages/cli/f.ts"],
      "packages/explorer/src": ["packages/explorer/src/a.ts", "packages/explorer/src/b.ts"], tests: ["tests/x.ts", "tests/y.ts"] });
    expect(three.lone).toEqual(["packages/engine/g.ts", "packages/explorer/d.ts", "packages/explorer/views/c.ts", "root.ts"]);
    for (const partition of [one, three]) accountsForAll(partition, HIDDEN);
  });

  it("gives the scan root's own files a shell of their own, and refuses a depth that is not a whole number of directories", () => {
    const rooted = partitionHidden([{ id: "a.ts", path: "a.ts" }, { id: "b.ts", path: "b.ts" }], 2, new Set());
    expect(rooted.shells).toEqual([{ id: shellId(""), directory: "", name: "Scan root", files: ["a.ts", "b.ts"] }]);
    expect(shellDirectory(shellId(""))).toBe("");
    expect(shellDirectory("a.ts")).toBeUndefined();
    expect(directoryAt("packages/explorer/src", 2)).toBe("packages/explorer");
    expect(directoryAt("tests", 2)).toBe("tests");
    expect(() => partitionHidden(hidden, 0, new Set())).toThrow(/depth/);
    expect(() => partitionHidden(hidden, 1.5, new Set())).toThrow(/depth/);
  });
});

describe("a shell over a chain of directories", () => {
  const chain = ["lib/core/src/x.ts", "lib/core/src/y.ts", "lib/core/src/deep/z.ts", "lib/core/src/deep/w.ts", "lib/core/src/one/v.ts"].map(id => ({ id, path: id }));

  it("stands for the deepest directory holding all its files, named by the chain from its cut", () => {
    const partition = partitionHidden(chain, 2, new Set());
    expect(partition.shells.map(({ id, directory, name }) => ({ id, directory, name }))).toEqual([{ id: "shell:lib/core/src", directory: "lib/core/src", name: "core/src" }]);
  });

  it("opens onto its own files and its subdirectories when popped, the chain above it with it", () => {
    const partition = partitionHidden(chain, 2, poppedAfter(new Set(), "lib/core/src", true));
    expect(partition.released).toEqual(["lib/core/src/one/v.ts", "lib/core/src/x.ts", "lib/core/src/y.ts"]);
    expect(shellsOf(partition)).toEqual({ "lib/core/src/deep": ["lib/core/src/deep/w.ts", "lib/core/src/deep/z.ts"] });
    accountsForAll(partition, chain.map(file => file.id));
    // A pop below the cut opens nothing above it: the scan root's own files keep their shell.
    const rooted = [...chain, { id: "a.ts", path: "a.ts" }, { id: "b.ts", path: "b.ts" }];
    expect(partitionHidden(rooted, 2, poppedAfter(new Set(), "lib/core/src", true)).shells.map(shell => shell.directory)).toEqual(["", "lib/core/src/deep"]);
    // Wrapped again, it is the one shell it was.
    expect(partitionHidden(chain, 2, poppedAfter(poppedAfter(new Set(), "lib/core/src", true), "lib/core/src", false))).toEqual(partitionHidden(chain, 2, new Set()));
  });
});

describe("a pop", () => {
  it("shows a popped directory's own files, makes its subdirectories shells, and loses nothing it held", () => {
    const before = partitionHidden(hidden, 2, new Set());
    const held = before.shells.find(shell => shell.directory === "packages/explorer")!.files;
    const after = partitionHidden(hidden, 2, poppedAfter(new Set(), "packages/explorer", true));
    // Its own file enters, and so does the lone file of a subdirectory the pop opened, which no shell would hold.
    expect(after.released).toEqual(["packages/explorer/d.ts", "packages/explorer/views/c.ts"]);
    expect(shellsOf(after)).toEqual({ "packages/cli": ["packages/cli/e.ts", "packages/cli/f.ts"],
      "packages/explorer/src": ["packages/explorer/src/a.ts", "packages/explorer/src/b.ts"], tests: ["tests/x.ts", "tests/y.ts"] });
    for (const id of held) expect(after.released.includes(id) || after.shells.some(shell => shell.files.includes(id)), id).toBe(true);
    // The other shells and the lone files are as they were.
    expect(after.lone).toEqual(before.lone);
    accountsForAll(after, HIDDEN);
  });

  it("opens a shell within a popped one, and wraps both again with the outer one", () => {
    const outer = poppedAfter(new Set(), "packages/explorer", true), both = poppedAfter(outer, "packages/explorer/src", true);
    const inner = partitionHidden(hidden, 2, both);
    expect(inner.released).toEqual(["packages/explorer/d.ts", "packages/explorer/src/a.ts", "packages/explorer/src/b.ts", "packages/explorer/views/c.ts"]);
    expect(inner.shells.map(shell => shell.directory)).toEqual(["packages/cli", "tests"]);
    accountsForAll(inner, HIDDEN);
    const wrapped = poppedAfter(both, "packages/explorer", false);
    expect([...wrapped]).toEqual([]);
    expect(partitionHidden(hidden, 2, wrapped)).toEqual(partitionHidden(hidden, 2, new Set()));
    // Wrapping the scan root again wraps everything; another directory's pop is not touched by a sibling's.
    expect([...poppedAfter(both, "", false)]).toEqual([]);
    expect([...poppedAfter(new Set(["packages/cli", "packages/explorer"]), "packages/explorer", false)]).toEqual(["packages/cli"]);
  });
});

/** A connected picture: two shown files at the root, the hidden files above wired to them, to each other, and within a shell. */
function connected(): { nodes: Array<StartableNode & { codeRelativePath: string }>; links: FileConnection[] } {
  const nodes = ["s1.ts", "s2.ts", ...HIDDEN].map(id => ({ ...file(id), codeRelativePath: id }));
  const pair = (source: string, target: string, forward: number, backward: number, kind = "dependency"): FileConnection => {
    if (!(source < target)) throw new Error("A file pair's ends are in path order.");
    return { source, target, kind, count: forward + backward, forward, backward };
  };
  const links = [
    pair("packages/explorer/src/a.ts", "s1.ts", 2, 1), // a uses s1 twice, s1 uses a once
    pair("packages/explorer/d.ts", "s1.ts", 3, 0),
    pair("packages/cli/e.ts", "s2.ts", 0, 4), // s2 uses e
    pair("packages/cli/f.ts", "packages/explorer/src/b.ts", 1, 2), // between two shells
    pair("packages/explorer/src/a.ts", "packages/explorer/src/b.ts", 5, 0), // within one shell
    pair("s1.ts", "s2.ts", 1, 0), // the picture's own wire
    pair("packages/engine/g.ts", "s1.ts", 1, 0), // to a lone file
    pair("tests/x.ts", "tests/y.ts", 1, 0, "containment") // never bundled
  ];
  return { nodes, links };
}

describe("a shell's wires", () => {
  const { nodes, links } = connected();
  const pulls = (link: { kind?: string }): boolean => linkPulls(link, "flow");
  const picture = (popped: ReadonlySet<string>) => shellPicture({ nodes, links, shown: new Set(["s1.ts", "s2.ts"]), hidden: HIDDEN, depth: 2, popped,
    beside: connectedNeighbours(nodes, links, pulls), bundles: link => link.kind !== "containment" });

  it("bundle each pair's references into one wire with its count, both directions kept, shell to shell as to a file", () => {
    const shells = picture(new Set());
    expect(shells.wires).toEqual([
      // In id order: s1 uses the explorer's shell once (a), and the shell's files use s1 five times (a twice, d three).
      { source: "s1.ts", target: "shell:packages/explorer", kind: "dependency", count: 6, forward: 1, backward: 5 },
      { source: "s2.ts", target: "shell:packages/cli", kind: "dependency", count: 4, forward: 4, backward: 0 },
      { source: "shell:packages/cli", target: "shell:packages/explorer", kind: "dependency", count: 3, forward: 1, backward: 2 }
    ]);
    expect(shells.shells.find(shell => shell.id === "shell:packages/explorer")!.files).toContain("packages/explorer/src/b.ts");
    expect(shells.lone).toEqual(["packages/engine/g.ts", "root.ts"]);
    // Nothing is left out: every connected file is shown, held by a shell or stands lone. Until 2026-11-18 s1's lone
    // neighbour g was not drawn and s1 wore a ring for it beside the shells.
    expect([...shells.beyond]).toEqual([]);
  });

  it("stand a lone file for itself: its wire to a shown file is the picture's own, and its references to a shell's files are bundled to the shell", () => {
    const doc = { ...file("related:notes.md"), codeRelativePath: "notes.md", archetype: "related-doc" };
    const more: FileConnection[] = [...links,
      { source: "packages/cli/e.ts", target: "packages/engine/g.ts", kind: "dependency", count: 2, forward: 2, backward: 0 },
      { source: "packages/engine/g.ts", target: "related:notes.md", kind: "cited-by", count: 1, forward: 0, backward: 1 }];
    const all = [...nodes, doc];
    const held = shellPicture({ nodes: all, links: more, shown: new Set(["s1.ts", "s2.ts"]), hidden: [...HIDDEN, doc.id], depth: 2, popped: new Set(),
      beside: connectedNeighbours(all, more, pulls), bundles: link => link.kind !== "containment" && link.kind !== "cited-by" });
    // A document is never held nor lone: a shell holds files.
    expect(held.lone).toEqual(["packages/engine/g.ts", "root.ts"]);
    expect(held.wires.filter(wire => wire.source === "packages/engine/g.ts" || wire.target === "packages/engine/g.ts")).toEqual([
      { source: "packages/engine/g.ts", target: "shell:packages/cli", kind: "dependency", count: 2, forward: 0, backward: 2 }
    ]);
    expect(held.wires.some(wire => wire.source === "packages/engine/g.ts" && wire.target === "s1.ts"), "g's wire to s1 is the picture's own").toBe(false);
    // What is left out is the document alone, counted on the lone file that it cites, for the name's title.
    expect([...held.beyond]).toEqual([["packages/engine/g.ts", 1]]);
  });

  it("resolve into the files' own wires when a pop releases them", () => {
    const popped = picture(poppedAfter(new Set(), "packages/explorer", true));
    expect(popped.released).toEqual(["packages/explorer/d.ts", "packages/explorer/views/c.ts"]);
    // d now stands: its wire to s1 is the picture's own. a, in the src shell, still wires s1 through it, and b's to the cli shell.
    expect(popped.wires).toEqual([
      { source: "s1.ts", target: "shell:packages/explorer/src", kind: "dependency", count: 3, forward: 1, backward: 2 },
      { source: "s2.ts", target: "shell:packages/cli", kind: "dependency", count: 4, forward: 4, backward: 0 },
      { source: "shell:packages/cli", target: "shell:packages/explorer/src", kind: "dependency", count: 3, forward: 1, backward: 2 }
    ]);
  });

  it("are read from the scope's hidden files: the rest of a group shown in part, never a group shown only by its seed", () => {
    const island = [file("z/p.ts"), file("z/q.ts")];
    const all = [...nodes, ...island];
    const both: SpatialLink[] = [...links, { source: "z/p.ts", target: "z/q.ts", count: 1, kind: "dependency" }];
    const scope = spatialScope(all, both, new Set(["s2.ts"]), 1, pulls);
    expect(scope.groups.get("z/p.ts") ?? scope.groups.get("z/q.ts")).toBe(2);
    expect(scope.hidden.some(id => id.startsWith("z/"))).toBe(false);
    // s2's hop shows s1 and e; the rest of their group is hidden, never the files no reference reaches, each a group of its own.
    const alone = ["packages/explorer/views/c.ts", "root.ts", "tests/x.ts", "tests/y.ts"];
    expect(scope.hidden.sort()).toEqual(HIDDEN.filter(id => id !== "packages/cli/e.ts" && !alone.includes(id)).sort());
  });
});

/** The signed distance of a point beyond the hull's farthest triangle plane; within the hull it is at most zero. */
function farthestBeyond(hull: WrapperHull, x: number, y: number, z: number): number {
  let worst = -Infinity;
  const p = hull.positions;
  for (let i = 0; i < hull.triangles.length; i += 3) {
    const a = 3 * hull.triangles[i], b = 3 * hull.triangles[i + 1], c = 3 * hull.triangles[i + 2];
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) continue;
    worst = Math.max(worst, (nx * (x - p[a]) + ny * (y - p[a + 1]) + nz * (z - p[a + 2])) / length);
  }
  return worst;
}

/**
 * Beyond the Hops at the next step, the horizon (a trial, 2026-11-18): a shown file `app/s.ts` beside a directory of two
 * files (`x`) and the only such file of another (`w`); past `x`, a directory of two (`y`), and past `y` one file (`z`).
 * One directory deep, so that each directory is its own shell.
 */
describe("the horizon", () => {
  const ids = ["app/s.ts", "x/a1.ts", "x/a2.ts", "y/b1.ts", "y/b2.ts", "z/c1.ts", "w/d1.ts"];
  const nodes = ids.map(id => ({ ...file(id), codeRelativePath: id }));
  const doc = { ...file("related:notes.md"), codeRelativePath: "notes.md", archetype: "related-doc" };
  const pair = (source: string, target: string, kind = "dependency"): FileConnection => ({ source, target, kind, count: 1, forward: 1, backward: 0 });
  const links = [pair("app/s.ts", "x/a1.ts"), pair("app/s.ts", "x/a2.ts"), pair("x/a1.ts", "y/b1.ts"), pair("x/a2.ts", "y/b2.ts"),
    pair("y/b1.ts", "z/c1.ts"), pair("app/s.ts", "w/d1.ts"), pair("app/s.ts", "related:notes.md", "cited-by")];
  const all = [...nodes, doc];
  const pulls = (link: { kind?: string }): boolean => linkPulls(link, "flow");
  const beside = connectedNeighbours(all, links, pulls);
  const hidden = [...ids.slice(1), doc.id];
  const shown = new Set(["app/s.ts"]);
  const pathOf = (id: string): string | undefined => (id === doc.id ? undefined : id);
  const picture = (reach: "everything" | "next-step", popped: readonly string[] = [], expandPops = true) => shellPicture({ nodes: all, links, shown, hidden, depth: 1,
    popped: new Set(popped), beside, reach, expandPops, bundles: link => link.kind !== "cited-by" });

  it("holds only the files one step past what is shown: a ring forms, and nothing two steps away is held", () => {
    expect(nextStepFiles(hidden, shown, beside, pathOf, 1, new Set())).toEqual(["x/a1.ts", "x/a2.ts", "w/d1.ts"]);
    const ring = picture("next-step");
    expect(shellsOf(ring)).toEqual({ x: ["x/a1.ts", "x/a2.ts"] });
    expect(ring.lone).toEqual(["w/d1.ts"]);
    // y and z are not held, and no wire leads to them: the shell of x is wired to s alone.
    expect(ring.wires).toEqual([{ source: "app/s.ts", target: "shell:x", kind: "dependency", count: 2, forward: 2, backward: 0 }]);
  });

  it("breaks a shell at its pop and forms the ring beyond it", () => {
    const after = picture("next-step", ["x"]);
    expect(after.released).toEqual(["x/a1.ts", "x/a2.ts"]);
    expect(shellsOf(after)).toEqual({ y: ["y/b1.ts", "y/b2.ts"] });
    expect(after.lone).toEqual(["w/d1.ts"]);
    expect(after.wires.map(wire => [wire.source, wire.target])).toEqual([["shell:y", "x/a1.ts"], ["shell:y", "x/a2.ts"]]);
  });

  it("forms the next ring again at a second pop, a lone file where one file is reached", () => {
    const after = picture("next-step", ["x", "y"]);
    expect(after.released).toEqual(["x/a1.ts", "x/a2.ts", "y/b1.ts", "y/b2.ts"]);
    expect(after.shells).toEqual([]);
    expect(after.lone).toEqual(["w/d1.ts", "z/c1.ts"]);
  });

  it("is today's partition exactly with everything beyond the hops", () => {
    const everything = picture("everything");
    const today = shellPicture({ nodes: all, links, shown, hidden, depth: 1, popped: new Set(), beside, bundles: link => link.kind !== "cited-by" });
    expect(everything).toEqual(today);
    expect(shellsOf(everything)).toEqual({ x: ["x/a1.ts", "x/a2.ts"], y: ["y/b1.ts", "y/b2.ts"] });
    expect(everything.lone).toEqual(["w/d1.ts", "z/c1.ts"]);
    // A directory popped beyond the horizon opens nothing under it: what is not at the edge is not held, popped or not.
    expect(shellsOf(picture("next-step", ["y"]))).toEqual({ x: ["x/a1.ts", "x/a2.ts"] });
  });

  it("releases only the direct horizon when expandPops is false (zero-hop mode), pulling no 2-hop shells or unwired spheres (2026-12-01)", () => {
    expect(nextStepFiles(hidden, shown, beside, pathOf, 1, new Set(["x"]), false)).toEqual(["x/a1.ts", "x/a2.ts", "w/d1.ts"]);
    const popped = picture("next-step", ["x"], false);
    expect(popped.released).toEqual(["x/a1.ts", "x/a2.ts"]);
    expect(popped.shells).toEqual([]);
    expect(popped.lone).toEqual(["w/d1.ts"]);
    // No 2-hop shell y is pulled in, so every released file still has its direct wire to app/s.ts and zero unwired bodies appear.
    expect(popped.wires).toEqual([]);
    // Deeper pop of an unreached directory beyond the direct horizon still releases nothing.
    const deeper = picture("next-step", ["x", "y"], false);
    expect(deeper.released).toEqual(["x/a1.ts", "x/a2.ts"]);
    expect(deeper.shells).toEqual([]);
    expect(deeper.lone).toEqual(["w/d1.ts"]);
  });
});

describe("a ball of spheres packed apart (2026-11-06, second round)", () => {
  const spheres = (count: number, big = 0): Array<{ id: string; radius: number }> =>
    Array.from({ length: count }, (_, i) => ({ id: `u${String(i).padStart(4, "0")}`, radius: i < big ? 30 + 7 * i : 4 + ((i * 7919) % 13) * 0.7 }));
  const shortfall = (units: ReadonlyArray<{ id: string; radius: number }>, places: Map<string, { x: number; y: number; z: number }>, gap: number): number => {
    let worst = 0;
    for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
      const a = places.get(units[i].id)!, b = places.get(units[j].id)!;
      worst = Math.max(worst, units[i].radius + units[j].radius + gap - Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));
    }
    return worst;
  };

  for (const [count, big] of [[1, 0], [2, 2], [7, 3], [40, 2], [120, 0]] as const) {
    it(`keeps ${count} spheres apart by the gap, held by its extent, the same whatever their order`, () => {
      const units = spheres(count, big), { places, extent } = packBall(units, 5);
      expect(shortfall(units, places, 5)).toBeLessThanOrEqual(5 / 100);
      for (const unit of units) { const at = places.get(unit.id)!; expect(Math.hypot(at.x, at.y, at.z) + unit.radius).toBeLessThanOrEqual(extent + 1e-9); }
      expect(packBall([...units].reverse(), 5)).toEqual({ places, extent });
    });
  }

  it("is compact: spheres of mixed sizes fill a good share of the ball, and a small one stands beside a large one, not around it", () => {
    const units = spheres(120), { extent } = packBall(units, 5);
    const volume = units.reduce((sum, unit) => sum + (unit.radius + 2.5) ** 3, 0);
    expect(volume / extent ** 3).toBeGreaterThan(0.35);
    // One large and one small: the ball that holds them is no larger than the two side by side.
    const pair = packBall([{ id: "large", radius: 40 }, { id: "small", radius: 10 }], 5);
    expect(pair.extent).toBeLessThanOrEqual((40 + 10 + 2.5) * 1.002);
  });

  it("stands a sphere named the centre at the origin", () => {
    const units = spheres(30), { places } = packBall(units, 5, units[7].id);
    expect(places.get(units[7].id)).toEqual({ x: 0, y: 0, z: 0 });
    expect(shortfall(units, places, 5)).toBeLessThanOrEqual(5 / 100);
  });

  // The places of the second round's packing, read from the bundle of the commit that built it (91e39276): the third
  // round made the placing of up to 48 spheres faster and must not move one of them. "Not moved" is held to a relative
  // error of `SAME_PLACE` of the ball's extent, not to the last digit: the packing raises numbers to powers, and
  // `Math.pow` is not the same to its last bit in every engine (`7 ** 1.5` ends …132 under Node 22 and …136 under
  // Node 26; the page runs on the browser's arithmetic, which is neither's promise), so the last digit never held for
  // the product. Under Node 26 the three stand 1.3e-16 to 3.0e-16 of the ball's extent from the recorded places
  // (measured 2026-11-19). The tolerance, a trillionth of the ball, is some thousands of times that, and tens of
  // billions of times smaller than the smallest sphere packed: a sphere placed elsewhere, or two spheres exchanged,
  // still fails by ten orders of magnitude.
  const SAME_PLACE = 1e-12;
  it.each([
    { count: 40, big: 2, centre: undefined, extent: 69.66072742143449, u0005: { x: -35.17827648034135, y: 22.27322594823353, z: -7.4679226803478995 } },
    { count: 48, big: 3, centre: undefined, extent: 84.7259685602468, u0005: { x: 43.197412938641186, y: 13.143343621580868, z: -36.939108066666044 } },
    { count: 30, big: 0, centre: "u0007", extent: 44.64521176492018, u0005: { x: -1.8784805951251422, y: -19.703846248464377, z: -6.068110632687518 } }
  ])("places $count spheres, $big large, where the second round did, to a trillionth of the ball", ({ count, big, centre, extent, u0005 }) => {
    const packed = packBall(spheres(count, big), 5, centre), at = packed.places.get("u0005")!;
    expect(Math.abs(packed.extent - extent) / extent).toBeLessThanOrEqual(SAME_PLACE);
    expect(Math.hypot(at.x - u0005.x, at.y - u0005.y, at.z - u0005.z) / extent).toBeLessThanOrEqual(SAME_PLACE);
  });
});

describe("a body built from the leaves (2026-11-06, second round)", () => {
  const gaps = bodyGaps(tuning);
  /** A shell over a small tree: own files, a leaf directory, a chain of single directories, a lone file, and a nest two deep. */
  const files = [file("p/own.ts", 4), file("p/other.ts"),
    ...Array.from({ length: 5 }, (_, i) => file(`p/models/m${i}.ts`, i)),
    file("p/chain/a/b/x.ts", 2), file("p/chain/a/b/y.ts"), file("p/chain/a/b/deep/z.ts"), file("p/chain/a/b/deep/w.ts", 9),
    file("p/lone/only.ts", 3),
    ...Array.from({ length: 3 }, (_, i) => file(`p/nest/inner/f${i}.ts`)), file("p/nest/n.ts", 1)];
  const shape = bodyShape("shell:p", files, tuning, undefined, "p");
  const units = new Map(shape.units!.map(unit => [unit.id, unit]));
  const at = (id: string) => units.get(id)!;

  it("places every file exactly once, and the result does not depend on the order the files are given in", () => {
    expect(shape.members.map(member => member.id).sort()).toEqual(files.map(node => node.id).sort());
    expect(shape.files).toBe(files.length);
    const reversed = bodyShape("shell:p", [...files].reverse(), tuning, undefined, "p");
    expect(reversed).toEqual(shape);
  });

  it("draws every file inside its innermost bubble, a lone subdirectory's file as that file, and collapses a chain into what it holds", () => {
    expect(shape.units!.filter(unit => unit.kind === "file").map(unit => unit.id).sort()).toEqual(files.map(node => node.id).sort());
    expect([...units.values()].filter(unit => unit.kind === "directory").map(unit => unit.id).sort())
      .toEqual(["p/chain/a/b", "p/chain/a/b/deep", "p/models", "p/nest", "p/nest/inner"]);
    expect(at("p/lone/only.ts")).toMatchObject({ kind: "file", depth: 0, parent: undefined });
    expect(at("p/models/m3.ts")).toMatchObject({ parent: "p/models", depth: 1 });
    expect(at("p/chain/a/b/deep/z.ts")).toMatchObject({ parent: "p/chain/a/b/deep", depth: 2 });
    expect(at("p/nest/inner/f1.ts")).toMatchObject({ parent: "p/nest/inner", depth: 2 });
    expect(at("p/nest")).toMatchObject({ files: 4, depth: 0 });
  });

  it("stands every unit inside its bubble, the bubble's units apart by the gap, and the body as large as holds them", () => {
    const parentOf = (id: string) => at(id).parent;
    for (const unit of units.values()) {
      const parent = unit.parent === undefined ? { x: 0, y: 0, z: 0, radius: shape.radius! } : at(unit.parent);
      expect(Math.hypot(unit.x - parent.x, unit.y - parent.y, unit.z - parent.z) + unit.radius + gaps.margin, unit.id).toBeLessThanOrEqual(parent.radius + 1e-6);
    }
    const all = [...units.values()];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (parentOf(a.id) !== parentOf(b.id)) continue;
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), `${a.id} ${b.id}`).toBeGreaterThanOrEqual(a.radius + b.radius + gaps.gap - gaps.gap / 100);
    }
    // As large as holds them: some unit of the body's own reaches its skin less the margin.
    const reach = Math.max(...all.filter(unit => unit.parent === undefined).map(unit => Math.hypot(unit.x, unit.y, unit.z) + unit.radius + gaps.margin));
    expect(reach).toBeCloseTo(shape.radius!, 6);
    // The skin, the hull over the body's own units padded by the margin, holds each of them whole.
    const hull = wrapperHull(shape, shape.margin!);
    for (const unit of all.filter(item => item.parent === undefined)) expect(farthestBeyond(hull, unit.x, unit.y, unit.z) + unit.radius, unit.id).toBeLessThanOrEqual(1e-6);
  });

  it("makes each bubble the body its directory's shell has when a pop releases it: the same size and the same places within", () => {
    const nest = at("p/nest"), inner = files.filter(node => node.id.startsWith("p/nest/"));
    const shell = bodyShape("shell:p/nest", inner, tuning, undefined, "p/nest");
    expect(shell.radius).toBeCloseTo(nest.radius, 9);
    for (const member of shell.members) {
      const placed = shape.members.find(other => other.id === member.id)!;
      expect(placed.x - nest.x).toBeCloseTo(member.x, 6); expect(placed.y - nest.y).toBeCloseTo(member.y, 6); expect(placed.z - nest.z).toBeCloseTo(member.z, 6);
    }
  });

  it("takes a released bubble's body from the popped body's packing, exactly the body packing its files builds (third round)", () => {
    const inner = files.filter(node => node.id.startsWith("p/nest/"));
    expect(innerShape(shape, "p/nest")).toEqual(bodyShape("shell:p/nest", inner, tuning, undefined, "p/nest"));
    const chain = files.filter(node => node.id.startsWith("p/chain/"));
    expect(innerShape(shape, "p/chain/a/b")).toEqual(bodyShape("shell:p/chain/a/b", chain, tuning, undefined, "p/chain/a/b"));
    // Only a bubble directly inside the body, and never a file.
    expect(innerShape(shape, "p/nest/inner")).toBeUndefined();
    expect(innerShape(shape, "p/own.ts")).toBeUndefined();
  });

  it("is built a bubble at a time, to the same body (third round)", () => {
    const steps = bodySteps("shell:p", files, tuning, undefined, "p");
    let paused = 0, step = steps.next();
    for (; !step.done; step = steps.next()) paused++;
    // One pause after each bubble packed: the five within and the body's own.
    expect(paused).toBe(6);
    expect(step.value).toEqual(shape);
  });

  it(`veils a bubble whose files would pass ${DRAWN_FILES}, keeping its count, and a body whose own files would`, () => {
    const many = [...Array.from({ length: DRAWN_FILES - 2 }, (_, i) => file(`q/a/f${String(i).padStart(4, "0")}.ts`)), ...Array.from({ length: 5 }, (_, i) => file(`q/b/g${i}.ts`)), file("q/own.ts")];
    const body = bodyShape("shell:q", many, tuning, undefined, "q");
    expect(body.veiled).toBe(false);
    const drawn = body.units!.filter(unit => unit.kind === "file").length, veiled = body.units!.filter(unit => unit.veiled);
    expect(drawn).toBeLessThanOrEqual(DRAWN_FILES);
    expect(veiled.map(unit => ({ id: unit.id, files: unit.files }))).toEqual([{ id: "q/a", files: DRAWN_FILES - 2 }]);
    expect(body.units!.some(unit => unit.parent === "q/a")).toBe(false);
    expect(body.members).toHaveLength(many.length);
    const flat = bodyShape("shell:r", Array.from({ length: DRAWN_FILES + 1 }, (_, i) => file(`r/f${String(i).padStart(4, "0")}.ts`)), tuning, undefined, "r");
    expect(flat.veiled).toBe(true);
    expect(flat.units).toEqual([expect.objectContaining({ kind: "directory", veiled: true, files: DRAWN_FILES + 1, depth: -1 })]);
    // Two bodies of over a thousand files each, packed whole: some seconds under the coverage run.
  }, 30_000);

  it("packs a wrapped group about its seed, every member drawn but the seed, which stands at the centre", () => {
    const group = [file("g/seed.ts", 6), ...Array.from({ length: 12 }, (_, i) => file(`g/x/m${i}.ts`, i % 4))];
    const island = bodyShape("g/seed.ts", group, tuning, "g/seed.ts");
    expect(island.members.find(member => member.id === "g/seed.ts")).toEqual({ id: "g/seed.ts", x: 0, y: 0, z: 0, radius: spatialNodeRadius(group[0], tuning) });
    expect(island.units!.map(unit => unit.id).sort()).toEqual(group.slice(1).map(node => node.id).sort());
    expect(island.units!.every(unit => unit.kind === "file" && unit.depth === 0)).toBe(true);
    for (const unit of island.units!) expect(Math.hypot(unit.x, unit.y, unit.z) + unit.radius + gaps.margin).toBeLessThanOrEqual(island.radius! + 1e-6);
  });
});

describe("nested directory cell bags inside veiled bodies (2026-12-05)", () => {
  const gaps = bodyGaps(tuning);

  it("shows subdirectories as nested cell bags when veiled, with translucent containers and veiled leaves inside exact packed bounds", () => {
    const tree = [
      ...Array.from({ length: 24 }, (_, i) => file(`app/core/engine/e${i}.ts`)),
      ...Array.from({ length: 20 }, (_, i) => file(`app/core/parser/p${i}.ts`)),
      ...Array.from({ length: 18 }, (_, i) => file(`app/ui/views/v${i}.ts`)),
      ...Array.from({ length: 16 }, (_, i) => file(`app/ui/widgets/w${i}.ts`)),
      ...Array.from({ length: 14 }, (_, i) => file(`app/cli/c${i}.ts`)),
      file("app/root.ts")
    ];
    const shape = bodyShape("directory:app", tree, tuning, undefined, "app");
    const bags = veiledUnits(shape);
    expect(bags.length).toBeGreaterThan(2);
    expect(bags.every(unit => unit.kind === "directory" && unit.depth >= 0)).toBe(true);
    // Container vs leaf bijection: every container holding visible children is translucent (veiled: false), every leaf is veiled.
    const byId = new Map(bags.map(unit => [unit.id, unit]));
    for (const bag of bags) {
      const hasChild = bags.some(other => other.parent === bag.id);
      expect(bag.veiled, `${bag.id} veiled=${bag.veiled} hasChild=${hasChild}`).toBe(!hasChild);
      expect(bag.radius).toBeGreaterThanOrEqual(shape.radius! * VEILED_MIN_RADIUS_SHARE);
      const parent = bag.parent === undefined ? { x: 0, y: 0, z: 0, radius: shape.radius! } : byId.get(bag.parent)!;
      expect(Math.hypot(bag.x - parent.x, bag.y - parent.y, bag.z - parent.z) + bag.radius + gaps.margin, bag.id).toBeLessThanOrEqual(parent.radius + 1e-6);
    }
    expect(byId.get("app/core")?.veiled).toBe(false);
    expect(byId.get("app/core/engine")?.veiled).toBe(true);
    expect(byId.get("app/ui")?.veiled).toBe(false);
    expect(byId.get("app/cli")?.veiled).toBe(true);
    // Deterministic regardless of input file order.
    const reversed = bodyShape("directory:app", [...tree].reverse(), tuning, undefined, "app");
    expect(veiledUnits(reversed)).toEqual(bags);
    // History emphasis lights the innermost nested cell bag for a changed file and holds its container ancestor.
    const members = new Set(shape.members.map(member => member.id));
    const changes = bodyChanges(bags, members, shape.seed, ["app/core/engine/e0.ts"], []);
    expect([...changes.lit]).toEqual(["app/core/engine"]);
    expect([...changes.holding].sort()).toEqual(["app/core", "app/core/engine"]);
    expect(changes.skin).toBe(false);
  });

  it(`stops recursion at VEILED_BAG_DEPTH (${VEILED_BAG_DEPTH}) and skips subdirectories below VEILED_MIN_RADIUS_SHARE (${VEILED_MIN_RADIUS_SHARE})`, () => {
    // Five nested levels with a sibling at every level so bubbleOf keeps every level distinct, plus a tiny 2-file sibling at root.
    const deep = [
      ...Array.from({ length: 40 }, (_, i) => file(`d/l0/l1/l2/l3/l4/a${i}.ts`)),
      ...Array.from({ length: 30 }, (_, i) => file(`d/l0/l1/l2/l3/b/b${i}.ts`)),
      ...Array.from({ length: 20 }, (_, i) => file(`d/l0/l1/l2/s2/s${i}.ts`)),
      ...Array.from({ length: 20 }, (_, i) => file(`d/l0/l1/s1/s${i}.ts`)),
      ...Array.from({ length: 20 }, (_, i) => file(`d/l0/s0/s${i}.ts`)),
      ...Array.from({ length: 20 }, (_, i) => file(`d/peer/p${i}.ts`)),
      file("d/tiny/t0.ts"), file("d/tiny/t1.ts")
    ];
    const shape = bodyShape("directory:d", deep, tuning, undefined, "d");
    const bags = veiledUnits(shape);
    expect(Math.max(...bags.map(bag => bag.depth))).toBe(VEILED_BAG_DEPTH - 1);
    expect(bags.every(bag => bag.depth < VEILED_BAG_DEPTH)).toBe(true);
    expect(bags.every(bag => bag.radius >= shape.radius! * VEILED_MIN_RADIUS_SHARE)).toBe(true);
    // The 2-file folder is far too small beside 150 files to read from outside, and depth-4 children stay folded in depth-3 leaves.
    expect(bags.some(bag => bag.id === "d/tiny")).toBe(false);
    expect(bags.some(bag => bag.id === "d/l0/l1/l2/l3/l4")).toBe(false);
    expect(bags.find(bag => bag.id === "d/l0/l1/l2/l3")?.veiled).toBe(true);
  });

  it(`bounds veiled bodies to VEILED_MAX_BAGS (${VEILED_MAX_BAGS}), prioritizing the largest chambers first`, () => {
    const wide = Array.from({ length: VEILED_MAX_BAGS + 15 }, (_, d) =>
      Array.from({ length: 10 + d }, (_, f) => file(`w/sub${String(d).padStart(2, "0")}/f${f}.ts`))
    ).flat();
    const shape = bodyShape("directory:w", wide, tuning, undefined, "w");
    const bags = veiledUnits(shape);
    expect(bags).toHaveLength(VEILED_MAX_BAGS);
    expect(bags.every(bag => bag.depth === 0 && bag.veiled === true)).toBe(true);
    // The largest subdirectory is always admitted; the smallest ones are dropped once the cap is reached.
    const largestId = `w/sub${String(VEILED_MAX_BAGS + 14).padStart(2, "0")}`;
    expect(bags.some(bag => bag.id === largestId)).toBe(true);
    expect(bags.some(bag => bag.id === "w/sub00")).toBe(false);
  });

  it("falls back to one depth -1 veiled sphere for flat folders, emergent groups, unregistered shapes, and mostly-flat folders", () => {
    // Emergent Flow group (no directory tree even though files span multiple folders).
    const group = [file("g/seed.ts", 6), ...Array.from({ length: 10 }, (_, i) => file(`g/a/a${i}.ts`)), ...Array.from({ length: 10 }, (_, i) => file(`g/b/b${i}.ts`))];
    const island = bodyShape("g/seed.ts", group, tuning, "g/seed.ts");
    expect(veiledUnits(island)).toEqual([expect.objectContaining({ id: "g/seed.ts", kind: "directory", depth: -1, veiled: true, files: group.length })]);

    // Unregistered synthetic shape (not created by bodyShape).
    expect(veiledUnits({ seed: "synthetic", radius: 50, margin: 5, files: 100 }))
      .toEqual([{ id: "synthetic", kind: "directory", x: 0, y: 0, z: 0, radius: 45, reach: 50, files: 100, depth: -1, veiled: true }]);

    // Mostly-flat folder whose one small subdirectory covers less than VEILED_MIN_COVERED_SHARE of its files.
    const mostlyFlat = [
      ...Array.from({ length: 100 }, (_, i) => file(`m/direct${String(i).padStart(3, "0")}.ts`)),
      ...Array.from({ length: 5 }, (_, i) => file(`m/tiny/t${i}.ts`))
    ];
    expect(5 / mostlyFlat.length).toBeLessThan(VEILED_MIN_COVERED_SHARE);
    const flatish = bodyShape("directory:m", mostlyFlat, tuning, undefined, "m");
    expect(veiledUnits(flatish)).toEqual([expect.objectContaining({ id: "directory:m", kind: "directory", depth: -1, veiled: true, files: mostlyFlat.length })]);
  });

  it("reveals nested directory cell bags both when a body's own direct files exceed DRAWN_FILES and when a child directory cannot open its files", () => {
    // Case 2a: root has > DRAWN_FILES direct files, plus two huge subdirectories covering > VEILED_MIN_COVERED_SHARE.
    const overRoot = [
      ...Array.from({ length: DRAWN_FILES + 5 }, (_, i) => file(`big/own${String(i).padStart(4, "0")}.ts`)),
      ...Array.from({ length: 500 }, (_, i) => file(`big/alpha/a${String(i).padStart(3, "0")}.ts`)),
      ...Array.from({ length: 500 }, (_, i) => file(`big/beta/b${String(i).padStart(3, "0")}.ts`))
    ];
    const bigBody = bodyShape("shell:big", overRoot, tuning, undefined, "big");
    expect(bigBody.veiled).toBe(true);
    expect(bigBody.units!.filter(unit => unit.kind === "file")).toEqual([]);
    expect(bigBody.units!.map(unit => ({ id: unit.id, depth: unit.depth, veiled: unit.veiled })).sort((a, b) => a.id.localeCompare(b.id)))
      .toEqual([{ id: "big/alpha", depth: 0, veiled: true }, { id: "big/beta", depth: 0, veiled: true }]);
    // Popping it releases alpha and beta right where their nested cell bags stood.
    const { born } = releaseOf(bigBody, { x: 10, y: 20, z: 30 });
    const alpha = bigBody.units!.find(unit => unit.id === "big/alpha")!;
    expect(born.get("shell:big/alpha")).toEqual({ x: 10 + alpha.x, y: 20 + alpha.y, z: 30 + alpha.z });

    // Case 2b: unveiled body whose child `huge` cannot open its own files (> DRAWN_FILES) yet has large visible subdirectories.
    const overChild = [
      file("p/own.ts"),
      ...Array.from({ length: 4 }, (_, i) => file(`p/small/s${i}.ts`)),
      ...Array.from({ length: DRAWN_FILES }, (_, i) => file(`p/huge/d${String(i).padStart(4, "0")}.ts`)),
      ...Array.from({ length: 500 }, (_, i) => file(`p/huge/east/e${String(i).padStart(3, "0")}.ts`)),
      ...Array.from({ length: 500 }, (_, i) => file(`p/huge/west/w${String(i).padStart(3, "0")}.ts`))
    ];
    const body = bodyShape("shell:p", overChild, tuning, undefined, "p");
    expect(body.veiled).toBe(false);
    expect(body.units!.filter(unit => unit.kind === "file").length).toBeLessThanOrEqual(DRAWN_FILES);
    expect(body.units!.some(unit => unit.kind === "file" && unit.id.startsWith("p/huge/"))).toBe(false);
    const byId = new Map(body.units!.map(unit => [unit.id, unit]));
    // `p/huge` becomes a translucent container holding its veiled leaf subdirectories `east` and `west`.
    expect(byId.get("p/huge")).toMatchObject({ kind: "directory", depth: 0, veiled: false });
    expect(byId.get("p/huge/east")).toMatchObject({ kind: "directory", depth: 1, parent: "p/huge", veiled: true });
    expect(byId.get("p/huge/west")).toMatchObject({ kind: "directory", depth: 1, parent: "p/huge", veiled: true });
  }, 60_000);
});

describe("the picture's budget of files drawn within skins (2026-11-07, third round)", () => {
  const body = (id: string, files: number, drawn = files) => ({ id, files, drawn });

  it("veils nothing while the picture draws within the limit", () => {
    expect(pictureVeils([body("a", 600), body("b", 424)], 1024)).toEqual(new Set());
  });

  it("keeps the start's main body to the last, and veils the largest of the rest first (2026-11-22)", () => {
    const group = (id: string, files: number, hop = 0) => ({ id, files, drawn: files - 1, hop, whole: true });
    // The archipelago with nothing asked: every group as far as every other, 1,139 files drawn against 1,024.
    const start = [group("main", 697), group("second", 201), group("third", 120), group("fourth", 60), group("fifth", 40), group("pair-a", 2), group("pair-b", 2),
      ...Array.from({ length: 12 }, (_, i) => group(`trio-${String(i).padStart(2, "0")}`, 3))];
    expect(start.reduce((sum, body) => sum + body.drawn, 0)).toBe(1139);
    // One veil, the largest group but the main body, where the largest first veiled the main body itself.
    expect(pictureVeils(start, 1024)).toEqual(new Set(["second"]));
    expect(pictureVeils([...start].reverse(), 1024)).toEqual(new Set(["second"]));
    // The main body goes only when every other group has gone and the picture still passes the limit.
    expect(pictureVeils(start, 722)).toEqual(new Set(["second", "third", "fourth", "fifth"]));
    const all = pictureVeils(start, 300);
    expect(all.size).toBe(start.length);
    // Round a pin nothing is kept back: no whole group stands at what was asked about, and the largest far body goes.
    const shell = (id: string, files: number, hop: number) => ({ id, files, drawn: files, hop });
    expect(pictureVeils([shell("shell-large", 300, 2), shell("shell-small", 50, 2), group("island", 500, 2), group("islet", 400, 2)], 1000)).toEqual(new Set(["island"]));
    // The hop still decides first: the main body at the start outlasts nothing nearer, and a far small group goes before it.
    expect(pictureVeils([group("near", 900, 0), group("far", 200, 1)], 1024)).toEqual(new Set(["far"]));
  });

  it("veils the farthest bodies first, and among bodies as far the largest, until the rest draw within the limit, whatever order they come in", () => {
    const near = (id: string, files: number, hop: number, drawn = files) => ({ ...body(id, files, drawn), hop });
    // 1,326 drawn: the giant beside the pin stands over the middling body two hops out; the far ones go first.
    const bodies = [near("giant", 2000, 0, 1000), near("middle", 300, 2), near("small", 20, 1), near("tiny", 3, 1), body("adrift", 3)];
    const veiled = pictureVeils(bodies, 1024);
    expect(veiled).toEqual(new Set(["adrift", "middle"]));
    expect(pictureVeils([...bodies].reverse(), 1024)).toEqual(veiled);
    // Bodies as far as one another: the largest is veiled first, so that the more of them stay open.
    expect(pictureVeils([near("a", 600, 1), near("b", 500, 1), near("c", 400, 1)], 1024)).toEqual(new Set(["a"]));
    expect(pictureVeils([near("a", 600, 1), near("b", 500, 1), near("c", 400, 1)], 900)).toEqual(new Set(["a"]));
    expect(pictureVeils([near("a", 600, 1), near("b", 500, 1), near("c", 400, 1)], 300)).toEqual(new Set(["a", "b", "c"]));
    // The hop decides before the size: a giant at the pin outlasts a small body a hop farther.
    expect(pictureVeils([near("giant", 2000, 0, 1000), near("small", 100, 1)], 1024)).toEqual(new Set(["small"]));
  });

  it("passes over a body that draws nothing within its skin, and veils one that alone would pass the limit", () => {
    // Neither wired to a shown file, so the larger goes first and the small one stays.
    expect(pictureVeils([body("veiled", 5000, 0), body("a", 10), body("b", 1020)], 1024)).toEqual(new Set(["b"]));
    expect(pictureVeils([body("alone", 1500, 1500)], 1024)).toEqual(new Set(["alone"]));
  });
});

describe("a shell's radius told only its count", () => {
  it("is so many symbol-less files' padded volume, for a node whose body is not yet known", () => {
    expect(spatialNodeRadius({ id: "shell:x", publicSymbols: [], shellFiles: 64 }, tuning)).toBeCloseTo(shellRadiusOf(Array.from({ length: 64 }, () => tuning.nodeSize), tuning), 9);
    expect(spatialNodeRadius({ id: "shell:x", publicSymbols: [], shellFiles: 3, shellBody: 42 }, tuning)).toBe(42);
  });
});

describe("the structure layout's bubbles (2026-11-07, the bag of cells)", () => {
  const payload = (id: string, symbols = 0): ExplorerNodePayload => ({ id, name: id.split("/").pop()!, codePath: id, codeRelativePath: id, docPath: `docs/${id}.md`,
    docRelativePath: `docs/${id}.md`, archetype: "implementation", publicSymbols: Array.from({ length: symbols }, (_, i) => `s${i}`), dependencies: [], dependents: [], missingDependencies: [] });
  const FILES = ["root.ts", "packages/explorer/src/a.ts", "packages/explorer/src/b.ts", "packages/explorer/views/c.ts", "packages/explorer/d.ts",
    "packages/cli/e.ts", "packages/cli/f.ts", "packages/engine/src/core/g.ts", "tests/x.ts", "tests/y.ts"];
  const graph: ExplorerGraphPayload = { nodes: FILES.map((id, i) => payload(id, i % 4)), links: [], stats: { nodes: FILES.length, links: 0, references: 0, dependenciesOutsideScan: 0 } };
  const tree = spatialGraphOf(graph, () => true, [], "structure");
  const pulls = (link: { kind?: string }): boolean => linkPulls(link, "structure");
  /** The picture's shown ids as the page scopes them: the start, the root, with the opened directories' hubs and the hops. */
  const shownOf = (opened: readonly string[], hops = 1, extra: readonly string[] = []): Set<string> =>
    new Set(spatialScope(tree.nodes, tree.links, new Set([directoryNodeId(""), ...opened.map(directoryNodeId), ...extra]), hops, pulls).hops.keys());
  const cellsOf = (shown: ReadonlySet<string>): Record<string, readonly string[]> => Object.fromEntries(structureCells(tree.nodes, tree.links, shown).cells.map(cell => [cell.directory, cell.files]));
  const loneOf = (shown: ReadonlySet<string>) => structureCells(tree.nodes, tree.links, shown).lone;
  const filesOf = (directory: string) => tree.nodes.filter(node => node.directoryPath === undefined && node.id.startsWith(`${directory}/`));
  const CORE = { hub: directoryNodeId("packages/engine/src/core"), file: "packages/engine/src/core/g.ts", parent: directoryNodeId("packages") };

  it("draws each hub at the frontier as a bubble of everything under it, and the root with its own files as a hub", () => {
    expect(cellsOf(shownOf([]))).toEqual({
      packages: ["packages/cli/e.ts", "packages/cli/f.ts", "packages/engine/src/core/g.ts", "packages/explorer/d.ts", "packages/explorer/src/a.ts", "packages/explorer/src/b.ts", "packages/explorer/views/c.ts"],
      tests: ["tests/x.ts", "tests/y.ts"]
    });
    expect(structureCells(tree.nodes, tree.links, shownOf([])).cells.map(cell => cell.id)).toEqual([directoryNodeId("packages"), directoryNodeId("tests")]);
    expect(loneOf(shownOf([]))).toEqual([]);
    // Two hops show the top level's children: its hubs with their spokes, and the next level's bubbles; the engine's
    // chain of one file is no bubble of one cell, but that file in its hub's place, on the wire to packages.
    expect(Object.keys(cellsOf(shownOf([], 2)))).toEqual(["packages/cli", "packages/explorer"]);
    expect(loneOf(shownOf([], 2))).toEqual([CORE]);
  });

  it("opens a bubble into its hub with its files and its subdirectories' bubbles, a chain collapsed, and closing wraps it again", () => {
    const start = cellsOf(shownOf([]));
    expect(cellsOf(shownOf(["packages"]))).toEqual({
      "packages/cli": ["packages/cli/e.ts", "packages/cli/f.ts"],
      "packages/explorer": ["packages/explorer/d.ts", "packages/explorer/src/a.ts", "packages/explorer/src/b.ts", "packages/explorer/views/c.ts"],
      tests: ["tests/x.ts", "tests/y.ts"]
    });
    expect(loneOf(shownOf(["packages"]))).toEqual([CORE]);
    expect(cellsOf(shownOf(["packages", "packages/explorer"]))).toEqual({
      "packages/cli": ["packages/cli/e.ts", "packages/cli/f.ts"],
      "packages/explorer/src": ["packages/explorer/src/a.ts", "packages/explorer/src/b.ts"],
      tests: ["tests/x.ts", "tests/y.ts"]
    });
    expect(loneOf(shownOf(["packages", "packages/explorer"]))).toEqual([CORE,
      { hub: directoryNodeId("packages/explorer/views"), file: "packages/explorer/views/c.ts", parent: directoryNodeId("packages/explorer") }]);
    // Closed again, the picture is the start's.
    expect(cellsOf(shownOf([]))).toEqual(start);
  });

  it("holds every file once: what the picture shows stays out of a bubble, a pinned file far under a frontier hub among it", () => {
    const pinned = shownOf([], 1, ["packages/explorer/src/a.ts"]);
    expect(pinned.has("packages/explorer/src/a.ts")).toBe(true);
    expect(cellsOf(pinned).packages).not.toContain("packages/explorer/src/a.ts");
    const files = tree.nodes.filter(node => node.directoryPath === undefined).map(node => node.id);
    for (const shown of [shownOf([]), shownOf(["packages"]), shownOf(["packages", "packages/explorer"]), shownOf([], 2)]) {
      const { cells, lone } = structureCells(tree.nodes, tree.links, shown);
      const held = [...cells.flatMap(cell => cell.files), ...lone.map(item => item.file)];
      expect(new Set(held).size).toBe(held.length);
      expect([...held, ...files.filter(id => shown.has(id))].sort()).toEqual([...files].sort());
      // No bubble of one cell.
      for (const cell of cells) expect(cell.files.length, cell.directory).toBeGreaterThan(1);
    }
    // Beside the pin its hub stands with that one spoke; its other file is hidden behind the hub's ring, as when Off,
    // not held by the bubble beyond.
    const held = structureCells(tree.nodes, tree.links, pinned).cells.flatMap(cell => cell.files);
    expect(held.filter(id => pinned.has(id))).toEqual([]);
    expect(pinned.has(directoryNodeId("packages/explorer/src"))).toBe(true);
    expect(held).not.toContain("packages/explorer/src/b.ts");
    // A hub with a child shown is no bubble.
    expect(structureCells(tree.nodes, tree.links, new Set([directoryNodeId(""), "root.ts"]))).toEqual({ cells: [], lone: [] });
  });

  it("pops a bubble where its skin showed its files and its subdirectories' bubbles, each the body its hub's bubble then has", () => {
    const packages = bodyShape(directoryNodeId("packages"), filesOf("packages"), tuning, undefined, "packages");
    const place = { x: 100, y: -20, z: 7 };
    const { born, bodies } = releaseOf(packages, place, directoryNodeId);
    // Every file where the packing held it, about the place the bubble stood.
    for (const member of packages.members) expect(born.get(member.id)).toEqual({ x: place.x + member.x, y: place.y + member.y, z: place.z + member.z });
    // The bubbles of its own skin, as the hubs they are once it is open; the engine's chain of one file is that file,
    // which stands in its hub's place once open, born where the packing held it.
    const opened = structureCells(tree.nodes, tree.links, shownOf(["packages"]));
    expect([...bodies.keys()].sort()).toEqual([directoryNodeId("packages/cli"), directoryNodeId("packages/explorer")]);
    for (const [id, body] of bodies) {
      const cell = opened.cells.find(item => item.id === id)!;
      expect(body.members.map(member => member.id).sort()).toEqual(cell.files);
      expect(body).toEqual(bodyShape(id, filesOf(cell.directory), tuning, undefined, cell.directory));
      const unit = packages.units!.find(item => item.kind === "directory" && directoryNodeId(item.id) === id)!;
      expect(born.get(id)).toEqual({ x: place.x + unit.x, y: place.y + unit.y, z: place.z + unit.z });
    }
    expect(born.has(CORE.hub)).toBe(false);
    expect(opened.lone.map(item => item.file)).toEqual([CORE.file]);
    expect(born.has(CORE.file)).toBe(true);
    // A shell's pop names its bubbles as shells, as before.
    expect([...releaseOf(packages, place).bodies.keys()].sort()).toEqual(["shell:packages/cli", "shell:packages/explorer"]);
  });

  // The packing of a bubble of the structure layout to the last digit, as this round built it (2026-11-07, at
  // collisionGap 5): what changes the packing algorithm changes every picture of the bag of cells.
  it("packs the bubble of packages exactly as this round did", () => {
    const shape = bodyShape(directoryNodeId("packages"), filesOf("packages"), { ...tuning, collisionGap: 5 }, undefined, "packages");
    expect(shape.radius).toBe(47.975410505491055);
    expect(shape.members.find(member => member.id === "packages/cli/e.ts"))
      .toEqual({ id: "packages/cli/e.ts", x: 6.681185644246753, y: 37.34275147404498, z: 0.0006963861667658722, radius: 5.039684199579493 });
    expect(shape.members.find(member => member.id === "packages/explorer/views/c.ts"))
      .toEqual({ id: "packages/explorer/views/c.ts", x: 0.009503998292009985, y: -0.0011222831954853518, z: 0.018237244513121025, radius: 6.349604207872798 });
  });

  // The spokes (2026-11-08): each open hub packed with its children about it, the hub the fixed centre.
  /** The picture as the page draws it with `packages` opened at one hop: the bubbles, a hub of one file as that file. */
  const opened = (() => {
    const shown = shownOf(["packages"]), { cells, lone } = structureCells(tree.nodes, tree.links, shown);
    const links: Array<{ source: string; target: string; kind: string }> = tree.links.map(link => ({ source: link.source, target: link.target, kind: link.kind }));
    for (const { hub, file, parent } of lone) { shown.delete(hub); shown.add(file); if (parent) links.push({ source: parent, target: file, kind: "containment" }); }
    const bodies = new Map(cells.map(cell => [cell.id, bodyShape(cell.id, filesOf(cell.directory), tuning, undefined, cell.directory).radius!]));
    const radiusOf = (id: string): number => bodies.get(id) ?? spatialNodeRadius(tree.nodes.find(node => node.id === id)!, tuning);
    return { shown, links, radiusOf, spokes: structureSpokes(links, shown, radiusOf, tuning.linkGap) };
  })();

  it("hangs every shown child of an open hub on a spoke as long as the hub's packing holds it, apart from its hub and its siblings", () => {
    const { shown, radiusOf, spokes } = opened, gap = tuning.linkGap;
    // The root's own file, its bubble of tests, packages opened with its bubbles, the engine's file of one in its hub's place.
    expect([...spokes.keys()].sort()).toEqual([...shown].filter(id => id !== directoryNodeId("")).sort());
    expect(spokes.get("packages/engine/src/core/g.ts")!.hub).toBe(directoryNodeId("packages"));
    expect(spokes.get(directoryNodeId("packages"))!.hub).toBe(directoryNodeId(""));
    const siblings = new Map<string, string[]>();
    for (const [id, spoke] of spokes) {
      expect(spoke.rest).toBeCloseTo(Math.hypot(spoke.at.x, spoke.at.y, spoke.at.z), 12);
      (siblings.get(spoke.hub) ?? siblings.set(spoke.hub, []).get(spoke.hub)!).push(id);
    }
    // Where each stands in the picture, the root at the origin and every hub where its spoke holds it.
    const placed = (id: string): { x: number; y: number; z: number } => {
      const spoke = spokes.get(id);
      if (!spoke) return { x: 0, y: 0, z: 0 };
      const hub = placed(spoke.hub);
      return { x: hub.x + spoke.at.x, y: hub.y + spoke.at.y, z: hub.z + spoke.at.z };
    };
    // Nothing overlaps: every pair of the picture's spheres, hubs, files and bubbles, stands apart by the gap, the bubbles
    // of packages clear of the root's bubble of tests and of its file.
    const spheres = [...shown];
    for (const [i, a] of spheres.entries()) for (const b of spheres.slice(i + 1)) {
      const p = placed(a), q = placed(b);
      expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z), `${a} apart from ${b}`).toBeGreaterThanOrEqual(radiusOf(a) + radiusOf(b) + gap - gap / 50);
    }
  });

  it("does not depend on the order the links come in", () => {
    const again = structureSpokes([...opened.links].reverse(), opened.shown, opened.radiusOf, tuning.linkGap);
    expect(again).toEqual(opened.spokes);
  });
});

// Structure Members (a trial of 2026-12-02): a hub's members as a hand or a plate, in front of it, away from its parent.
describe("a hand and a plate of a hub's members", () => {
  const GAP = tuning.linkGap, HUB = 5;
  /** Files of mixed sizes, as a directory's are: radii from 4 to 9 by a seeded spread. */
  const filesOfCount = (count: number, prefix = "f"): Array<{ id: string; radius: number }> =>
    Array.from({ length: count }, (_, i) => ({ id: `${prefix}${String(i).padStart(3, "0")}.ts`, radius: 4 + ((i * 37) % 11) / 2 }));
  const distance = (p: { x: number; y: number; z: number }, q: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 }): number => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
  /** Every member in front of the hub's plane, clear of the hub, and every two clear of each other, by their sizes and the gap. */
  function standsApart(units: ReadonlyArray<{ id: string; radius: number }>, places: ReadonlyMap<string, { x: number; y: number; z: number }>, gap: number): void {
    expect(places.size).toBe(units.length);
    for (const [i, a] of units.entries()) {
      const p = places.get(a.id)!;
      expect(p.z, `${a.id} behind the hub's plane`).toBeGreaterThanOrEqual(0);
      expect(distance(p), `${a.id} clear of the hub`).toBeGreaterThanOrEqual(HUB + a.radius + gap - 1e-6);
      for (const b of units.slice(i + 1)) expect(distance(p, places.get(b.id)!), `${a.id} apart from ${b.id}`).toBeGreaterThanOrEqual(a.radius + b.radius + gap - 1e-6);
    }
  }

  it("stands a hand's members in front of the hub, apart, for one, five and 128", () => {
    for (const count of [1, 5, 128]) {
      const units = filesOfCount(count), { places, extent } = packHand(units, HUB, GAP);
      standsApart(units, places, GAP);
      for (const unit of units) expect(distance(places.get(unit.id)!) + unit.radius).toBeLessThanOrEqual(extent + 1e-9);
    }
    // One member stands straight out, on the axis away from the parent.
    const [only] = filesOfCount(1), one = packHand([only], HUB, GAP).places.get(only.id)!;
    expect(one).toEqual({ x: 0, y: 0, z: HUB + only.radius + GAP });
  });

  it("fills a hand's nearest tier first, and stands farther out only as the count grows", () => {
    const same = (count: number): Array<{ id: string; radius: number }> => Array.from({ length: count }, (_, i) => ({ id: `m${i}`, radius: 5 }));
    const nearest = HUB + 5 + GAP;
    // Five fit in the nearest tier: none stands farther.
    for (const place of packHand(same(5), HUB, GAP).places.values()) expect(distance(place)).toBeCloseTo(nearest, 9);
    // 128 do not; the nearest tier is full of as many as five did, and the others stand farther, never nearer.
    const many = [...packHand(same(128), HUB, GAP).places.values()].map(place => distance(place)).sort((a, b) => a - b);
    const first = many.filter(reach => reach < nearest + 1e-6).length;
    expect(many[0]).toBeCloseTo(nearest, 9);
    expect(first).toBeGreaterThanOrEqual(5);
    expect(many[many.length - 1]).toBeGreaterThan(2 * nearest);
    // Grown one member at a time, the farthest member never comes nearer.
    let farthest = 0;
    for (const count of [1, 2, 4, 8, 16, 32, 64, 128]) {
      const reach = Math.max(...[...packHand(same(count), HUB, GAP).places.values()].map(place => distance(place)));
      expect(reach).toBeGreaterThanOrEqual(farthest - 1e-9);
      farthest = reach;
    }
  });

  it("packs a plate close on a dish in front of the hub, apart, its open hubs at its rim", () => {
    const gap = GAP * PLATE_GAP_SHARE;
    for (const count of [1, 5, 128]) {
      const units = filesOfCount(count), { places, extent } = packPlate(units, HUB, gap);
      standsApart(units, places, gap);
      for (const unit of units) expect(distance(places.get(unit.id)!) + unit.radius).toBeLessThanOrEqual(extent + 1e-9);
      // Dished: the farther a member stands from the plate's middle, the higher it stands above the hub's plane.
      const byOut = [...places.values()].sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y));
      for (let i = 1; i < byOut.length; i++) expect(byOut[i].z).toBeGreaterThanOrEqual(byOut[i - 1].z - 1e-9);
    }
    // A plate is close: its 128 members reach less far from the hub than a hand's do.
    const units = filesOfCount(128);
    expect(packPlate(units, HUB, gap).extent).toBeLessThan(packHand(units, HUB, GAP).extent);
    // Edge-on it is an arc: its rim stands a quarter of its radius beyond its middle.
    const flat = [...packPlate(units, HUB, gap).places.values()], rim = Math.max(...flat.map(p => Math.hypot(p.x, p.y)));
    expect(Math.max(...flat.map(p => p.z)) - Math.min(...flat.map(p => p.z))).toBeGreaterThan(0.2 * rim);
    // A subdirectory standing open with its own members stands at the rim, beyond every file.
    const withOpen = [...filesOfCount(20), { id: "sub", radius: 60, open: true }], placed = packPlate(withOpen, HUB, gap).places;
    standsApart(withOpen, placed, gap);
    const out = (id: string): number => Math.hypot(placed.get(id)!.x, placed.get(id)!.y);
    for (const unit of filesOfCount(20)) expect(out("sub")).toBeGreaterThan(out(unit.id));
  });

  it("packs a hand and a plate the same for the same members, whatever their order", () => {
    const units = filesOfCount(40), reversed = [...units].reverse();
    expect(packHand(reversed, HUB, GAP)).toEqual(packHand(units, HUB, GAP));
    expect(packPlate(reversed, HUB, GAP / 4)).toEqual(packPlate(units, HUB, GAP / 4));
  });

  /** A tree: the root, its hub `a` holding 128 files and its open subdirectory `a/b` of five, and the root's own file. */
  const tree = (() => {
    const links: Array<{ source: string; target: string; kind: string }> = [{ source: "root", target: "a", kind: "containment" }, { source: "root", target: "r.ts", kind: "containment" },
      { source: "a", target: "a/b", kind: "containment" }];
    for (const { id } of filesOfCount(128, "a/")) links.push({ source: "a", target: id, kind: "containment" });
    for (const { id } of filesOfCount(5, "a/b/")) links.push({ source: "a/b", target: id, kind: "containment" });
    const radii = new Map([...filesOfCount(128, "a/"), ...filesOfCount(5, "a/b/"), { id: "r.ts", radius: 5 }].map(unit => [unit.id, unit.radius]));
    const shown = new Set(["root", "a", "a/b", ...radii.keys()]);
    return { links, shown, radiusOf: (id: string): number => radii.get(id) ?? HUB };
  })();

  it("opens a hand no farther than 75 degrees from the axis, so that its rim stands in front of the hub", () => {
    const { places } = packHand(filesOfCount(128), HUB, GAP);
    for (const [id, at] of places) expect(at.z / distance(at), id).toBeGreaterThanOrEqual(Math.cos(HAND_OPENING) - 1e-9);
  });

  it("faces each member of a hand or a plate away from its hub's parent, and leaves the root's own children in the ball", () => {
    for (const members of ["hand", "plate"] as const) {
      const spokes = structureSpokes(tree.links, tree.shown, tree.radiusOf, GAP, members);
      // The root has no parent shown: its children keep the ball, facing nothing.
      expect(spokes.get("a")!.away).toBeUndefined();
      expect(spokes.get("r.ts")!.away).toBeUndefined();
      for (const [id, spoke] of spokes) {
        if (spoke.hub === "root") continue;
        expect(spoke.away, id).toBe(spoke.hub === "a" ? "root" : "a");
        expect(spoke.rest).toBeCloseTo(distance(spoke.at), 12);
        expect(spoke.at.z, `${id} behind its hub's plane`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("stands every member of a subdirectory opened inside a hand in front of its own hub, away from the outer hub, in the picture's frame", () => {
    for (const members of ["hand", "plate"] as const) {
      const spokes = structureSpokes(tree.links, tree.shown, tree.radiusOf, GAP, members);
      // Where each stands, the root at the origin, each place turned into the frame of its hub and that hub's parent.
      const placed = new Map<string, { x: number; y: number; z: number }>([["root", { x: 0, y: 0, z: 0 }]]);
      const place = (id: string): { x: number; y: number; z: number } => {
        const known = placed.get(id);
        if (known) return known;
        const spoke = spokes.get(id)!, hub = place(spoke.hub);
        const turned = spoke.away !== undefined ? framedOffset(spoke.at, hub, place(spoke.away)) : spoke.at;
        const at = { x: hub.x + turned.x, y: hub.y + turned.y, z: hub.z + turned.z };
        placed.set(id, at);
        return at;
      };
      const a = place("a"), b = place("a/b"), root = place("root");
      // In front of each hub's plane, facing away from its parent, at the height and distance the packing gave it.
      const facing = (id: string, hub: { x: number; y: number; z: number }, parent: { x: number; y: number; z: number }): void => {
        const p = place(id), away = { x: hub.x - parent.x, y: hub.y - parent.y, z: hub.z - parent.z }, length = distance(away);
        const height = ((p.x - hub.x) * away.x + (p.y - hub.y) * away.y + (p.z - hub.z) * away.z) / length;
        expect(height, `${id} in front of its hub`).toBeGreaterThanOrEqual(0);
        expect(height).toBeCloseTo(spokes.get(id)!.at.z, 6);
        expect(distance(p, hub)).toBeCloseTo(spokes.get(id)!.rest, 6);
      };
      for (const { id } of filesOfCount(5, "a/b/")) facing(id, b, a);
      for (const { id } of filesOfCount(128, "a/")) facing(id, a, root);
    }
  });

  it("keeps the ball when the members stand around, as before", () => {
    const around = structureSpokes(tree.links, tree.shown, tree.radiusOf, GAP, "around");
    expect(around).toEqual(structureSpokes(tree.links, tree.shown, tree.radiusOf, GAP));
    expect([...around.values()].some(spoke => spoke.away !== undefined)).toBe(false);
    expect([...around.values()].some(spoke => spoke.hub === "a" && spoke.at.z < 0)).toBe(true);
  });
});
