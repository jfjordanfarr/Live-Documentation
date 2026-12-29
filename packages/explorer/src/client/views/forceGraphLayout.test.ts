/** Check how the 3D map places files and how the picture moves when its membership or forces change. */
import { forceLink, forceSimulation } from "d3-force-3d";
import { describe, expect, it, vi } from "vitest";

import { applyLayoutPreset } from "../layout-presets";
import { getDefaultTuning } from "../persistence/local-storage";
import type { ForceGraphTuning } from "../types";
import { ARRIVED_PACE, ARRIVING_CEILING, ARRIVING_FRAMES, arrivingBudget, motionFrameBudget, COLLISION_STIFFNESS, dampingDrag, easeSpatialLayout, FILTER_AHEAD_MS, FILTER_RETURN_STEPS, FILTER_STAYING_DAMPING, FILTER_STAYING_TETHER, FilterPoseCache, folderGathers, HAND_TICKS, linkPulls, MAX_DIRECTED_CURVATURE, MOTION, motionForce, placeNewSpheres, QUIET_TICKS, seededDirection, shellMass, SHELL_SOFTNESS, spatialFieldOf, spatialLinkDistance, spatialNodeRadius, spatialNodeValue, springStrength, symbolCountOf, TAIL_TICKS, type PlaceableNode, type SpatialLink, type SpatialNode } from "./forceGraphLayout";
import { SPATIAL_FRAME_FORWARD } from "./forceGraphLayoutVariants";
import { diagonalOf, SpatialMotion } from "./forceGraphPhysics";
import { DEFAULT_DOOR_PULL, FLOW_POLARITY_PRESETS, MAX_DOOR_PULL, type SpatialNodePolarity } from "./forceGraphPolarity";

const node = (id: string, symbols: number): SpatialNode => ({ id, publicSymbols: Array.from({ length: symbols }, (_, index) => `symbol${index}`) });
const separation = (nodes: SpatialNode[]): number => Math.hypot(nodes[0].x! - nodes[1].x!, nodes[0].y! - nodes[1].y!, nodes[0].z! - nodes[1].z!);
const distance = (a: { x?: number; y?: number; z?: number }, b: { x?: number; y?: number; z?: number }): number => Math.hypot(a.x! - b.x!, a.y! - b.y!, a.z! - b.z!);
const placesOf = (nodes: readonly SpatialNode[]): number[][] => nodes.map(file => [file.x!, file.y!, file.z!]);
const sizeOf = (nodes: readonly SpatialNode[]): number => diagonalOf(Float64Array.from(placesOf(nodes).flat()));

/** Two clusters that never reference each other, a test file in each. */
const files = ["a/one", "a/two", "a/one.test", "b/three", "b/four", "b/three.test"].map(id => node(id, 1));
const links: SpatialLink[] = [
  { source: "a/one", target: "a/two", count: 1 }, { source: "a/one.test", target: "a/one", count: 1 },
  { source: "b/three", target: "b/four", count: 1 }, { source: "b/three.test", target: "b/three", count: 1 }
];
const isTest = (file: SpatialNode): boolean => file.id.endsWith(".test");
const untested = links.filter(link => !String(link.source).endsWith(".test"));

describe("spatial layout grammar", () => {
  it("maps exposed symbols to volume, with visible zero-symbol files and stable sizes between packing presets", () => {
    const relaxed = getDefaultTuning();
    const compact = applyLayoutPreset(relaxed, "compact");
    expect(spatialNodeRadius(node("zero", 0), relaxed.forceGraph)).toBe(4);
    expect(spatialNodeRadius(node("seven", 7), relaxed.forceGraph)).toBe(8);
    expect(spatialNodeRadius(node("many", 63), relaxed.forceGraph)).toBe(16);
    expect(spatialNodeRadius(node("many", 63), compact.forceGraph)).toBe(16);
  });

  it("keeps every directory junction the same size across depth, symbol counts and packing presets", () => {
    const tuning = getDefaultTuning().forceGraph;
    for (const directoryPath of ["", "src", "src/deep/nested"]) {
      const hub: SpatialNode = { id: `directory:${directoryPath}`, directoryPath, publicSymbols: [], symbolCount: 10000 };
      expect(spatialNodeValue(hub, tuning)).toBe(4);
      expect(spatialNodeRadius(hub, tuning)).toBeCloseTo(4 * Math.cbrt(4));
      expect(spatialNodeRadius(hub, { ...tuning, symbolScale: 0 })).toBe(spatialNodeRadius(hub, tuning));
      expect(spatialNodeRadius(hub, applyLayoutPreset(getDefaultTuning(), "compact").forceGraph)).toBe(spatialNodeRadius(hub, tuning));
    }
    expect(spatialNodeRadius(node("file", 63), tuning)).toBe(16);
  });

  it("draws every document at the folders' size, whatever symbols a payload names, and a file with none at its own least size (2026-11-27)", () => {
    const tuning = getDefaultTuning().forceGraph;
    const hub: SpatialNode = { id: "directory:src", directoryPath: "src", publicSymbols: [] };
    for (const symbols of [0, 1, 40]) {
      const document: SpatialNode = { ...node(`related:docs/${symbols}.md`, symbols), archetype: "related-doc" };
      expect(spatialNodeValue(document, tuning)).toBe(4);
      expect(spatialNodeRadius(document, tuning)).toBe(spatialNodeRadius(hub, tuning));
      expect(spatialNodeRadius(document, { ...tuning, symbolScale: 0 })).toBe(spatialNodeRadius(document, tuning));
    }
    // A file with no symbols keeps the least size; only a document is lifted to the folders'.
    expect(spatialNodeRadius({ ...node("empty.ts", 0), archetype: "implementation" }, tuning)).toBe(tuning.nodeSize);
    expect(spatialNodeRadius(hub, tuning)).toBeGreaterThan(tuning.nodeSize);
  });

  it("sizes a sphere whose count cannot be read as one with no symbols, so that a bad history file cannot stop the motion", () => {
    // The no-network spec feeds the page a history whose count is markup; the field refuses a radius that is not a number.
    const tuning = getDefaultTuning().forceGraph;
    for (const bad of [Number.NaN, -3, Number.POSITIVE_INFINITY, "<b>3</b>" as unknown as number]) {
      expect(symbolCountOf({ publicSymbols: ["a"], symbolCount: bad })).toBe(0);
      expect(spatialNodeRadius({ id: "x", publicSymbols: [], symbolCount: bad }, tuning)).toBe(tuning.nodeSize);
    }
    expect(symbolCountOf({ publicSymbols: ["a", "b"] })).toBe(2);
    expect(symbolCountOf({ publicSymbols: [], symbolCount: 5 })).toBe(5);
  });

  it("uses a diminishing surface gap and incorporates both endpoint radii", () => {
    const tuning = getDefaultTuning().forceGraph;
    const source = node("a", 0), target = node("b", 7);
    const distance = (count: number) => spatialLinkDistance({ source, target, count }, tuning);
    expect(distance(1)).toBe(12 + tuning.linkGap);
    expect(distance(2)).toBeCloseTo(12 + tuning.linkGap / (1 + tuning.coupling), 9);
    expect(distance(4)).toBeCloseTo(12 + tuning.linkGap / (1 + 2 * tuning.coupling), 9);
    expect(spatialLinkDistance({ source, target, count: 2 }, { ...tuning, coupling: 1 })).toBe(12 + tuning.linkGap / 2);
    expect(spatialLinkDistance({ source, target, count: 4 }, { ...tuning, coupling: 1 })).toBe(12 + tuning.linkGap / 3);
    expect(distance(2) - distance(4)).toBeLessThan(distance(1) - distance(2));
    expect(spatialLinkDistance({ source, target, count: 50 }, { ...tuning, coupling: 0 })).toBe(distance(1));
    expect(spatialLinkDistance({ source, target, count: 500 }, { ...tuning, linkGap: 8, coupling: 3, collisionGap: 20 })).toBe(32);
    // A structure spoke that carries its hub's packing keeps that length (2026-11-08); a length that is no length does not count.
    expect(spatialLinkDistance({ source, target, count: 1, rest: 432.5 }, tuning)).toBe(432.5);
    expect(spatialLinkDistance({ source, target, count: 1, rest: 0 }, tuning)).toBe(distance(1));
    expect(spatialLinkDistance({ source, target, count: 1, rest: Number.NaN }, tuning)).toBe(distance(1));
  });

  it("builds a spoke's spring at the rest length it carries, and every other link as before", () => {
    const tuning = getDefaultTuning().forceGraph;
    const nodes = [{ ...node("directory:", 0), directoryPath: "" }, node("a.ts", 3), node("b.ts", 1)];
    const links: SpatialLink<SpatialNode>[] = [{ source: "directory:", target: "a.ts", count: 1, kind: "containment", rest: 250 }, { source: "directory:", target: "b.ts", count: 1, kind: "containment" }];
    const field = spatialFieldOf(nodes, links, tuning, "structure");
    const plain = spatialFieldOf(nodes, links.map(({ rest, ...link }) => { void rest; return link; }), tuning, "structure");
    expect(field.springs.map(spring => spring.rest)).toEqual([250, plain.springs[1].rest]);
    expect(field.springs[1]).toEqual(plain.springs[1]);
  });

  it("bears a child of the structure layout where its hub's packing holds it, once its hub is placed, and the rest as before", () => {
    const tuning = getDefaultTuning().forceGraph;
    const nodes: PlaceableNode[] = [{ ...node("directory:", 0), directoryPath: "", x: 10, y: 20, z: 30 }, { ...node("directory:a", 0), directoryPath: "a" },
      { ...node("a/x.ts", 1), codeRelativePath: "a/x.ts" }, { ...node("b.ts", 2), codeRelativePath: "b.ts" }];
    const links: SpatialLink<PlaceableNode>[] = [{ source: "directory:", target: "directory:a", count: 1, kind: "containment" },
      { source: "directory:a", target: "a/x.ts", count: 1, kind: "containment" }, { source: "directory:", target: "b.ts", count: 1, kind: "containment" }];
    const spokes = new Map([["directory:a", { hub: "directory:", at: { x: 100, y: 0, z: 0 } }], ["a/x.ts", { hub: "directory:a", at: { x: 0, y: -7, z: 0 } }]]);
    const starts = placeNewSpheres(nodes, links, tuning, "structure", id => spokes.get(id));
    // The bubble's hub where the root's packing holds it, and its file beside it where its own packing does.
    expect(starts.get("directory:a")).toEqual({ x: 110, y: 20, z: 30 });
    expect(starts.get("a/x.ts")).toEqual({ x: 110, y: 13, z: 30 });
    // A child the packing does not name is born as before.
    expect(starts.get("b.ts")).toEqual(placeNewSpheres(nodes, links, tuning, "structure").get("b.ts"));
  });

  it("pulls by the links that pull in a layout alone, and still ends every link on its two spheres", () => {
    const containment: SpatialLink[] = [
      { source: "directory:", target: "a", count: 1, kind: "containment" },
      { source: "directory:", target: "b", count: 1, kind: "containment" }
    ];
    const reference: SpatialLink = { source: "a", target: "b", count: 50, kind: "dependency" };
    const all = [...containment, reference];
    expect(all.map(link => linkPulls(link, "structure"))).toEqual([true, true, false]);
    expect(all.map(link => linkPulls(link, "flow"))).toEqual([false, false, true]);
    const tuning = getDefaultTuning().forceGraph;
    const nodes: SpatialNode[] = [{ id: "directory:", directoryPath: "", publicSymbols: [] }, node("a", 3), node("b", 7)];
    const declared = easeSpatialLayout(nodes, all, tuning, "structure");
    // A reference drawn on demand in the structure layout moves nothing...
    expect(declared.nodes).toEqual(easeSpatialLayout(nodes, containment, tuning, "structure").nodes);
    // ...and runs between its two spheres, since three-forcegraph draws no line whose ends are still ids (2026-10-16).
    expect(declared.links.every(link => typeof link.source !== "string" && typeof link.target !== "string")).toBe(true);
    const analyzed = easeSpatialLayout(nodes, all, tuning, "flow");
    expect(separation(analyzed.nodes.slice(1))).toBeLessThan(separation(declared.nodes.slice(1)));
    expect(nodes.every(file => file.x === undefined)).toBe(true);
  });

  it("keeps today's defaults compact and preserves the October 21 gravity-off counterexample", () => {
    // A type toggle twenty times over. Test today's defaults independently from the dated counterexample: the October
    // 24 spring and tether changes alter how far an unconfined picture grows in twenty cycles, not gravity's role.
    const extent = (nodes: readonly SpatialNode[]): number => {
      const centroid = { x: 0, y: 0, z: 0 };
      for (const point of nodes) { centroid.x += point.x! / nodes.length; centroid.y += point.y! / nodes.length; centroid.z += point.z! / nodes.length; }
      return Math.sqrt(nodes.reduce((sum, point) => sum + (point.x! - centroid.x) ** 2 + (point.y! - centroid.y) ** 2 + (point.z! - centroid.z) ** 2, 0) / nodes.length);
    };
    /** The extent after each of twenty toggle cycles, over the first picture's. */
    const growth = (forces: ForceGraphTuning): number[] => {
      // The first picture whole as one piece: the measure is of the forces over the cycles, not of the reveal.
      let placed = easeSpatialLayout(files, links, forces, "flow", { reveal: { asked: new Set(files.map(file => file.id)) } }).nodes;
      const start = extent(placed);
      const series: number[] = [];
      for (let cycle = 1; cycle <= 20; cycle++) {
        const reduced = easeSpatialLayout(placed.filter(file => !isTest(file)), untested, forces, "flow", { start: "hold" }).nodes;
        placed = easeSpatialLayout([...reduced, ...placed.filter(isTest)], links, forces, "flow", { start: "hold" }).nodes;
        series.push(extent(placed) / start);
      }
      return series;
    };
    const tuning = getDefaultTuning().forceGraph;
    const shipped = growth(tuning);
    expect(shipped[19]).toBeLessThan(1.1);
    expect(Math.abs(shipped[19] / shipped[9] - 1)).toBeLessThan(0.05);
    // The original paired control, measured October 21: with gravity the extent remains about .97 of its start;
    // without it the tenth/twentieth cycles are 1.75/2.26, still growing. Keep its forces and thresholds together, the
    // exact repulsion it was measured with included.
    const historical = { ...tuning, linkGap: 60, charge: 60, collisionGap: 5, coupling: 1, nodeSize: 4, symbolScale: 1,
      gravity: .01, componentSeparation: 0, chargeRange: 0, approximation: 0, linkStrength: .25, updateEnergy: 1, tether: .01, settleHold: 0, citedByPull: 1 };
    const held = growth(historical);
    expect(held[19]).toBeLessThan(1.1);
    expect(Math.abs(held[19] / held[9] - 1)).toBeLessThan(0.05);
    const lax = growth({ ...historical, gravity: 0 });
    expect(lax[19]).toBeGreaterThan(2);
    expect(lax[19] / lax[9]).toBeGreaterThan(1.2);
  });

  it("actually settles more strongly coupled pairs closer, and Compact tighter, using the shared engine", () => {
    const relaxed = getDefaultTuning().forceGraph;
    const compact = applyLayoutPreset(getDefaultTuning(), "compact").forceGraph;
    const nodes = [node("a", 3), node("b", 7)];
    const run = (count: number, tuning = relaxed) => easeSpatialLayout(nodes, [{ source: "a", target: "b", count }], tuning, "flow");
    expect(separation(run(8).nodes)).toBeLessThan(separation(run(1).nodes));
    expect(separation(run(8, compact).nodes)).toBeLessThan(separation(run(8).nodes));
    expect(run(8)).toEqual(run(8));
    expect(nodes.every(file => file.x === undefined)).toBe(true);
  });

  it("keeps unequal-size spheres apart even from coincident positions and high coupling", () => {
    const tuning = { ...getDefaultTuning().forceGraph, linkGap: 8, coupling: 3 };
    const nodes = [node("a", 0), node("b", 63)].map(file => ({ ...file, x: 0, y: 0, z: 0 }));
    const result = easeSpatialLayout(nodes, [{ source: "a", target: "b", count: 500 }], tuning, "flow");
    const clearance = spatialNodeRadius(nodes[0], tuning) + spatialNodeRadius(nodes[1], tuning) + tuning.collisionGap;
    expect(result.still).toBe(true);
    expect(separation(result.nodes)).toBeGreaterThanOrEqual(clearance - 0.01);
    expect(result.nodes.every(file => [file.x, file.y, file.z].every(Number.isFinite))).toBe(true);
    expect(() => easeSpatialLayout(nodes, [], tuning, "flow", { maxTicks: -1 })).toThrow("nonnegative integer");
  });

  it("rejects non-finite supplied positions and velocities instead of reseeding them or reporting stillness", () => {
    const tuning = getDefaultTuning().forceGraph;
    for (const invalid of [{ x: NaN }, { z: Infinity }, { vx: NaN }, { fx: Infinity }]) {
      expect(() => easeSpatialLayout([{ ...node("broken", 1), ...invalid }], [], tuning, "flow")).toThrow("finite coordinates and velocities");
    }
  });
});

describe("the update energy, the constant strength of a change's motion (ticket C2)", () => {
  it("seeds a born sphere's direction by its id, the same everywhere and of unit length", () => {
    const direction = seededDirection("packages/engine/src/live-docs/graph.ts");
    expect(Math.hypot(direction.x, direction.y, direction.z)).toBeCloseTo(1, 12);
    expect(seededDirection("packages/engine/src/live-docs/graph.ts")).toEqual(direction);
    expect(seededDirection("packages/engine/src/live-docs/document.ts")).not.toEqual(direction);
  });

  it("starts a new sphere beside what holds it: a hub at its placed members' centroid, a file at its hub's rest length, a chain one after another, and a partnerless sphere on the outside", () => {
    const tuning = getDefaultTuning().forceGraph;
    const hub = (path: string): PlaceableNode => ({ id: `directory:${path}`, publicSymbols: [], directoryPath: path, codeRelativePath: path });
    const file = (path: string, symbols: number, at?: { x: number; y: number; z: number }): PlaceableNode => ({ ...node(path, symbols), codeRelativePath: path, ...at });
    const nodes: PlaceableNode[] = [
      { ...hub(""), x: 0, y: 0, z: 0 },
      hub("a"),
      file("a/one.ts", 1, { x: 100, y: 0, z: 0 }), file("a/two.ts", 1, { x: 100, y: 20, z: 0 }),
      file("a/born.ts", 1),
      hub("b"), file("b/new.ts", 1),
      file("alone.ts", 1)
    ];
    const containment = (parent: string, child: string): SpatialLink<PlaceableNode> => ({ source: parent, target: child, count: 1, kind: "containment" });
    const links = [containment("directory:", "directory:a"), containment("directory:a", "a/one.ts"), containment("directory:a", "a/two.ts"), containment("directory:a", "a/born.ts"),
      containment("directory:", "directory:b"), containment("directory:b", "b/new.ts"), containment("directory:", "alone.ts")];
    const starts = placeNewSpheres(nodes, links, tuning, "structure");
    // The hub of a: the centroid of its two placed files.
    expect(starts.get("directory:a")).toEqual({ x: 100, y: 10, z: 0 });
    // The born file: beside its hub, at the containment spring's rest length, in its seeded direction.
    const born = starts.get("a/born.ts")!;
    const rest = spatialLinkDistance({ source: nodes[1], target: nodes[4], count: 1 }, tuning);
    expect(distance(born, starts.get("directory:a")!)).toBeCloseTo(rest, 9);
    const direction = seededDirection("a/born.ts");
    expect(born).toEqual({ x: 100 + rest * direction.x, y: 10 + rest * direction.y, z: rest * direction.z });
    // A new directory with a new file: the hub beside the root, the file beside the hub.
    expect(distance(starts.get("directory:b")!, { x: 0, y: 0, z: 0 })).toBeCloseTo(spatialLinkDistance({ source: nodes[0], target: nodes[5], count: 1 }, tuning), 9);
    expect(distance(starts.get("b/new.ts")!, starts.get("directory:b")!)).toBeCloseTo(spatialLinkDistance({ source: nodes[5], target: nodes[6], count: 1 }, tuning), 9);
    // A file of the root hangs from the root.
    expect(distance(starts.get("alone.ts")!, { x: 0, y: 0, z: 0 })).toBeCloseTo(spatialLinkDistance({ source: nodes[0], target: nodes[7], count: 1 }, tuning), 9);
    expect([...starts.keys()].sort()).toEqual(["a/born.ts", "alone.ts", "b/new.ts", "directory:a", "directory:b"]);
    // Nothing placed is moved, and the nodes themselves are untouched.
    expect(nodes[2]).toMatchObject({ x: 100, y: 0, z: 0 });
    expect(nodes[4].x).toBeUndefined();
    // In the connections layout a born file starts beside the files it references; an island wired to nothing placed is
    // born on the outside of the mass (2026-11-02): its most connected sphere a spring's length beyond the farthest
    // placed sphere that has a placed partner, in its seeded direction, and its members beside it.
    const network = [file("x.ts", 1, { x: 0, y: 0, z: 0 }), file("y.ts", 1, { x: 60, y: 0, z: 0 }), file("z.ts", 1), file("island.ts", 1), file("w.ts", 1), file("far.ts", 1, { x: -500, y: 0, z: 0 })];
    const references: SpatialLink<PlaceableNode>[] = [{ source: "z.ts", target: "x.ts", count: 1, kind: "dependency" }, { source: "y.ts", target: "z.ts", count: 3, kind: "dependency" }, { source: "island.ts", target: "w.ts", count: 1, kind: "dependency" }];
    const beside = placeNewSpheres(network, references, tuning, "flow");
    const reach = (spatialLinkDistance({ source: network[2], target: network[0], count: 1 }, tuning) + spatialLinkDistance({ source: network[2], target: network[1], count: 3 }, tuning)) / 2;
    expect(distance(beside.get("z.ts")!, { x: 30, y: 0, z: 0 })).toBeCloseTo(reach, 9);
    // far.ts stands 500 units out but has no partner, so the mass it does not belong to ends at the farthest partnered sphere.
    const massEnd = Math.max(60, distance(beside.get("z.ts")!, { x: 0, y: 0, z: 0 }));
    const seed = beside.get("island.ts")!, outward = seededDirection("island.ts"), shell = massEnd + tuning.linkGap + 2 * spatialNodeRadius(network[3], tuning);
    expect(seed).toEqual({ x: shell * outward.x, y: shell * outward.y, z: shell * outward.z });
    expect(distance(beside.get("w.ts")!, seed)).toBeCloseTo(spatialLinkDistance({ source: network[3], target: network[4], count: 1 }, tuning), 9);
    expect([...beside.keys()]).toEqual(["z.ts", "island.ts", "w.ts"]);
    // Containment pulls nothing in the connections layout, so nothing is placed by it there: the hub's centroid needs no
    // link, and the rest, partnerless, is born on the outside of a mass that has no partnered sphere, a spring's length
    // from the origin.
    const unpulled = placeNewSpheres(nodes, links, tuning, "flow");
    expect([...unpulled.keys()].sort()).toEqual(["a/born.ts", "alone.ts", "b/new.ts", "directory:a", "directory:b"]);
    expect(distance(unpulled.get("alone.ts")!, { x: 0, y: 0, z: 0 })).toBeCloseTo(tuning.linkGap + 2 * spatialNodeRadius(nodes[7], tuning), 9);
  });

  it("eases a change headlessly as the page does: held where it stands, more gently and for longer at a lower strength, and not at all at zero", () => {
    const tuning = getDefaultTuning().forceGraph;
    const settled = easeSpatialLayout(files, links, tuning, "flow").nodes;
    const reduced = easeSpatialLayout(settled.filter(file => !isTest(file)), untested, tuning, "flow", { start: "hold" }).nodes;
    // The test files come back where they stood; the others carry their reduced places.
    const restored = [...reduced, ...settled.filter(isTest)];
    const given = JSON.stringify(placesOf(restored));
    const ease = (strength: number, maxTicks?: number) => easeSpatialLayout(restored, links, tuning, "flow", { start: "hold", strength, maxTicks });
    const full = ease(1), tenth = ease(0.1), none = ease(0);
    expect(full.still).toBe(true);
    expect(tenth.still).toBe(true);
    expect(tenth.ticks).toBeGreaterThan(full.ticks);
    expect(none).toMatchObject({ ticks: 0, still: false });
    expect(placesOf(none.nodes)).toEqual(placesOf(restored));
    // The first tick of a motion from rest moves in proportion to the strength.
    const firstMove = (strength: number): number => Math.max(...ease(strength, 1).nodes.map((file, i) => distance(file, restored[i])));
    expect(firstMove(1)).toBeGreaterThan(0);
    expect(firstMove(0.1)).toBeCloseTo(firstMove(1) / 10, 9);
    expect(JSON.stringify(placesOf(restored))).toBe(given);
  });

  it("keeps the spheres a change leaves alone nearer where they stood with the tether than without it", () => {
    const tuning = getDefaultTuning().forceGraph;
    const moveOfUnchanged = (forces: ForceGraphTuning): number => {
      const settled = easeSpatialLayout(files, links, forces, "flow").nodes;
      const reduced = easeSpatialLayout(settled.filter(file => !isTest(file)), untested, forces, "flow", { start: "hold" }).nodes;
      return reduced.reduce((sum, file) => sum + distance(file, settled.find(other => other.id === file.id)!), 0) / reduced.length;
    };
    // Measured 2026-10-21: a mean of 17.8 units held by the shipped tether, 32.1 without it.
    expect(moveOfUnchanged(tuning)).toBeLessThan(0.75 * moveOfUnchanged({ ...tuning, tether: 0 }));
  });
});

describe("a sphere's clearance, the room a wrapped group's seed keeps (2026-11-05)", () => {
  it("is its own radius unless more is asked, and a larger clearance pushes apart a pair that would otherwise rest touching", () => {
    const pair: SpatialNode[] = [node("a", 1), node("b", 1)];
    const tuning = { ...getDefaultTuning().forceGraph, charge: 0, gravity: 0, tether: 0 };
    const own = spatialFieldOf(pair, [], tuning, "flow");
    expect(Array.from(spatialFieldOf(pair, [], tuning, "flow", () => undefined).radii)).toEqual(Array.from(own.radii));
    expect(Array.from(spatialFieldOf(pair, [], tuning, "flow", () => 1).radii), "a smaller clearance keeps the sphere's own").toEqual(Array.from(own.radii));
    const roomy = spatialFieldOf(pair, [], tuning, "flow", item => item.id === "a" ? 80 : undefined);
    expect(roomy.radii[0]).toBe(80);
    expect(roomy.radii[1]).toBe(own.radii[1]);
    const at = Float64Array.from([-20, 0, 0, 20, 0, 0]);
    const plain = new Float64Array(6), wrapped = new Float64Array(6);
    own.forces(at, plain); roomy.forces(at, wrapped);
    expect(plain[0]).toBe(0);
    expect(wrapped[0], "the wrapped seed is pushed away from its neighbour").toBeLessThan(0);
  });
});

describe("a directory shell in the field (2026-11-06)", () => {
  const tuning = { ...getDefaultTuning().forceGraph, charge: 0, gravity: 0, tether: 0 };
  const shell = (id: string, files: number): SpatialNode => ({ id, publicSymbols: [], shellFiles: files });

  it("is soft: a sphere closer than their clearance is pushed back by its share of the collision, its stiffness less, and a picture without shells is the field it was", () => {
    const files: SpatialNode[] = [node("a", 1), node("b", 1)];
    const plain = spatialFieldOf(files, [], tuning, "flow");
    expect(plain.softness, "no shell, no softness").toBeUndefined();
    const radius = spatialNodeRadius(shell("shell:s", 20), tuning);
    const soft = spatialFieldOf([shell("shell:s", 20), node("b", 1)], [], tuning, "flow");
    expect(Array.from(soft.softness!)).toEqual([SHELL_SOFTNESS, 1]);
    // Two files and a file against the shell, each pair one unit inside its clearance.
    const gap = tuning.collisionGap, r = spatialNodeRadius(node("b", 1), tuning);
    const between = (field: typeof plain, apart: number) => { const out = new Float64Array(6); const reading = field.forces(Float64Array.from([0, 0, 0, apart, 0, 0]), out); return { push: out[3], stiffness: reading.stiffness }; };
    const hard = between(plain, 2 * r + gap - 1), gentle = between(soft, radius + r + gap - 1);
    expect(hard.push).toBeCloseTo(COLLISION_STIFFNESS, 9);
    expect(gentle.push).toBeCloseTo(COLLISION_STIFFNESS * SHELL_SOFTNESS, 9);
    expect(gentle.stiffness).toBeLessThan(hard.stiffness);
  });

  it("weighs the cube root of the files it holds, a file one, and a picture without shells weighs nothing extra (third round)", () => {
    expect(spatialFieldOf([node("a", 1), node("b", 1)], [], tuning, "flow").mass, "no shell, no weights").toBeUndefined();
    const field = spatialFieldOf([shell("shell:s", 64), node("b", 1), shell("shell:t", 1)], [], tuning, "flow");
    expect(Array.from(field.mass!)).toEqual([4, 1, 1]);
    expect(shellMass(1000)).toBeCloseTo(10, 12);
  });

  it("is born outside the placed mass, on the side of the files it is wired to, clear of the farthest sphere that way", () => {
    const mass: Array<SpatialNode & PlaceableNode> = [-60, -30, 0, 30, 60].map((x, i) => ({ ...node(`m${i}`, 0), x, y: 0, z: 0 }));
    const born = shell("shell:s", 30);
    const links: SpatialLink[] = [{ source: "m3", target: "shell:s", count: 4 }, { source: "m4", target: "shell:s", count: 1 }];
    const start = placeNewSpheres([...mass, born], links, tuning, "flow").get("shell:s")!;
    // The mass's centroid is the origin, its wired files to the right: the shell stands on the x axis beyond the farthest file.
    expect(start.y).toBeCloseTo(0, 9); expect(start.z).toBeCloseTo(0, 9);
    expect(start.x).toBeCloseTo(60 + spatialNodeRadius(mass[4], tuning) + tuning.collisionGap + spatialNodeRadius(born, tuning), 9);
    // A file in its place is born beside what it is wired to, as before.
    const file = { ...node("f", 0) };
    const beside = placeNewSpheres([...mass, file], links.map(link => ({ ...link, target: "f" })), tuning, "flow").get("f")!;
    expect(distance(beside, { x: 45, y: 0, z: 0 })).toBeLessThan(80);
  });

  it("is born round the files with the shells of its piece, clear of each, not each beyond the last in a line (third round)", () => {
    // A ball of files, and twelve shells wired to the same two files and each to the one before, as sibling packages are.
    const files: Array<SpatialNode & PlaceableNode> = Array.from({ length: 30 }, (_, i) => {
      const h = 1 - 2 * (i + 0.5) / 30, ring = Math.sqrt(1 - h * h), turn = i * 2.39996;
      return { ...node(`f${i}`, 0), x: 60 * ring * Math.cos(turn), y: 60 * h, z: 60 * ring * Math.sin(turn) };
    });
    const shells = Array.from({ length: 12 }, (_, i) => shell(`shell:s${String(i).padStart(2, "0")}`, 10 + 15 * i));
    const links: SpatialLink[] = shells.flatMap((born, i) => [{ source: "f0", target: born.id, count: 2 }, { source: "f7", target: born.id, count: 1 },
      ...(i ? [{ source: shells[i - 1].id, target: born.id, count: 1 }] : [])]);
    const starts = placeNewSpheres([...files, ...shells], links, tuning, "flow");
    const at = shells.map(born => ({ ...starts.get(born.id)!, radius: spatialNodeRadius(born, tuning) }));
    for (let i = 0; i < at.length; i++) {
      for (const file of files) expect(distance(at[i], file), `${shells[i].id} outside ${file.id}`).toBeGreaterThanOrEqual(at[i].radius + spatialNodeRadius(file, tuning) + tuning.collisionGap - 1e-9);
      for (let j = i + 1; j < at.length; j++) expect(distance(at[i], at[j]), `${shells[i].id} clear of ${shells[j].id}`).toBeGreaterThanOrEqual(at[i].radius + at[j].radius + tuning.collisionGap - 1e-9);
    }
    // Round the files rather than strung out: the shells reach less than a quarter as far as their diameters laid end to end
    // (each born beyond the last, they reached past them all, 1,348 units against 1,225; with collisionGap 8, ~292).
    const reach = Math.max(...at.map(place => Math.hypot(place.x, place.y, place.z) + place.radius)), diameters = at.reduce((sum, place) => sum + 2 * place.radius, 0);
    expect(reach).toBeLessThan(diameters / 4);
  });
});

describe("the springs' strength, the lever on the pull between connected neighbours (2026-10-18)", () => {
  /** The spring's pull on one of a pair 200 units apart, at the given lever, with every other force away. */
  const pull = (linkStrength: number): number => {
    const pair: SpatialNode[] = [node("a", 1), node("b", 1)];
    const tuning = { ...getDefaultTuning().forceGraph, charge: 0, gravity: 0, tether: 0, linkStrength };
    const force = new Float64Array(6);
    spatialFieldOf(pair, [{ source: "a", target: "b", count: 1 }], tuning, "flow").forces(Float64Array.from([-100, 0, 0, 100, 0, 0]), force);
    return force[0];
  };

  it("pulls a pair as the library's rule does at one, half as hard at a half, and not at all at zero", () => {
    expect(pull(1)).toBeGreaterThan(0);
    expect(pull(0.5)).toBeCloseTo(pull(1) / 2, 9);
    expect(pull(2)).toBeCloseTo(pull(1) * 2, 9);
    expect(pull(0)).toBe(0);
  });

  it("uses count-weighted sub-linear degree normalization inside the lever so strong multi-reference partners out-pull weak leaves (2026-11-25)", () => {
    const strength = springStrength<SpatialNode, SpatialLink>(1);
    const a = node("a", 1), b = node("b", 1), c = node("c", 1), d = node("d", 1);
    const square: SpatialLink[] = [{ source: a, target: b, count: 1 }, { source: b, target: c, count: 1 }, { source: c, target: d, count: 1 }, { source: d, target: a, count: 1 }];
    expect(strength(square[0], 0, square)).toBeCloseTo(1 / Math.pow(2, 0.65), 12);
    const pair: SpatialLink[] = [{ source: a, target: b, count: 1 }];
    expect(strength(pair[0], 0, pair)).toBe(1);
    // A hub of three leaves: each 1-reference wire has minDegree = 1, while a 4-reference partner pulls 2.6× stronger.
    const hub = node("hub", 1);
    const star: SpatialLink[] = [{ source: hub, target: a, count: 1 }, { source: hub, target: b, count: 1 }, { source: hub, target: c, count: 4 }];
    expect(strength(star[1], 1, star)).toBe(1);
    expect(strength(star[2], 2, star)).toBeCloseTo(1 + 0.8 * Math.log2(4), 12);
    expect(springStrength<SpatialNode, SpatialLink>(0.25)(square[2], 2, square)).toBeCloseTo(0.25 / Math.pow(2, 0.65), 12);
  });
});

describe("the easing: one motion through a conservative field, until the spheres are still (2026-10-21)", () => {
  const tuning = getDefaultTuning().forceGraph;

  it("lets a single isolated file settle using its physical extent, even though its centers-only diagonal is zero", () => {
    const result = easeSpatialLayout([node("isolated", 0)], [], tuning, "flow", { maxTicks: 1500 });
    expect(result.still).toBe(true);
    expect(result.nodes).toHaveLength(1);
    expect(Math.hypot(result.nodes[0].x!, result.nodes[0].y!, result.nodes[0].z!)).toBeLessThan(tuning.nodeSize);
  });

  it("reports a picture change only when a paced call moves positions", () => {
    const nodes: SpatialNode[] = Array.from({ length: 512 }, (_, index) => ({
      ...node(`paced-${index}`, index % 4), x: (index % 16) * 30, y: Math.floor(index / 16) * 30, z: index % 7
    }));
    const simulation = forceSimulation(nodes, 3).stop();
    const motion = motionForce<SpatialNode>({
      tuning: () => tuning, layout: () => "flow", links: () => [], strength: () => 1, budget: () => .001
    });
    simulation.force("motion", motion);
    let changed = 0, unchanged = 0;
    for (let call = 0; call < 32; call++) {
      const before = placesOf(nodes), revision = motion.revision;
      simulation.tick();
      const moved = nodes.some((node, i) => node.x !== before[i][0] || node.y !== before[i][1] || node.z !== before[i][2]);
      expect(motion.revision - revision).toBe(moved ? 1 : 0);
      if (moved) changed++; else unchanged++;
    }
    expect(changed).toBeGreaterThan(0);
    expect(unchanged).toBeGreaterThan(0); // Force evaluation alone must not cause a redraw of the same positions.
  });

  it("takes as many of a tick's substeps in a paced call as its budget holds, and never more than the tick (2026-11-19)", () => {
    // A crowd of overlapping spheres: its contacts are stiff, so that a tick takes several substeps of the field.
    const crowd = (): SpatialNode[] => Array.from({ length: 300 }, (_, index) => ({
      ...node(`crowd-${index}`, index % 4), x: (index % 10) * 3, y: Math.floor(index / 10) % 10 * 3, z: Math.floor(index / 100) * 3
    }));
    const run = (budget?: number): { calls: number; places: number[][]; still: boolean; evaluations: number } => {
      const nodes = crowd(), simulation = forceSimulation(nodes, 3).stop();
      const motion = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => [], strength: () => 1,
        ...(budget === undefined ? {} : { budget: () => budget }) });
      simulation.force("motion", motion);
      let calls = 0;
      while (!motion.still && calls < 50_000) { simulation.tick(); calls++; }
      return { calls, places: placesOf(nodes), still: motion.still, evaluations: motion.evaluations };
    };
    const whole = run(), generous = run(1e9);
    expect(whole.still).toBe(true);
    // The numbers are the whole ticks', however divided; a budget that holds a whole tick takes one a call, after the
    // first call's single evaluation measures the rate. Held to one evaluation a call, it took a call a substep.
    expect(generous.places).toEqual(whole.places);
    expect(generous.calls).toBeLessThanOrEqual(whole.calls + 1);
    // The motion says how many substeps it took, the same however they were divided between calls: a settle's measure.
    expect(generous.evaluations).toBeCloseTo(whole.evaluations, 6);
    expect(whole.evaluations).toBeGreaterThan(whole.calls);
  });

  it("holds a paced call to one evaluation of the field while the picture still enters, and lets it reach further once all is in (2026-11-19)", () => {
    // The page enters a piece a frame: a call that reached through several substeps would meet each piece at another
    // moment of the motion and change every path after it, so the reach waits for the last piece.
    const crowd: SpatialNode[] = Array.from({ length: 300 }, (_, index) => ({
      ...node(`crowd-${index}`, index % 4), x: (index % 10) * 3, y: Math.floor(index / 10) % 10 * 3, z: Math.floor(index / 100) * 3
    }));
    let shown = 60;
    const simulation = forceSimulation(crowd.slice(0, shown), 3).stop();
    const motion = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => [], strength: () => 1,
      budget: () => 1e9, readyToAnchor: () => shown >= crowd.length });
    simulation.force("motion", motion);
    const calls: Array<{ entering: boolean; evaluated: number; count: number }> = [];
    const advance = SpatialMotion.prototype.advance;
    const spy = vi.spyOn(SpatialMotion.prototype, "advance").mockImplementation(function (this: SpatialMotion, ...args) {
      const result = advance.apply(this, args);
      calls.push({ entering: shown < crowd.length, evaluated: this.evaluated, count: this.field.count });
      return result;
    });
    try {
      for (let call = 0; call < 2000 && !motion.still; call++) {
        simulation.tick();
        if (shown < crowd.length) { shown += 60; simulation.nodes(crowd.slice(0, shown)); motion.stir(); }
      }
    } finally {
      spy.mockRestore();
    }
    expect(motion.still).toBe(true);
    const entering = calls.filter(call => call.entering), after = calls.filter(call => !call.entering);
    expect(entering.length).toBeGreaterThan(0);
    expect(entering.every(call => call.evaluated <= call.count), "one evaluation a call while the picture enters").toBe(true);
    // The last piece is drawn first where it was placed: its first call reads the field and goes no further.
    expect(after[0].evaluated, "the last piece's first call").toBeLessThanOrEqual(after[0].count);
    expect(after.some(call => call.evaluated > call.count), "several substeps a call once it is all in").toBe(true);
  });

  it("lets a paced call reach through a tick's substeps while a hand carries a sphere, and holds it to one after a carry of the picture (2026-11-22)", () => {
    // The owner: "the one place I would want that responsiveness back is when I'm clicking and dragging an item and
    // swinging the graph around with me". A hand moves its sphere at every frame; held to one evaluation a call for
    // that, a stiff picture trailed the hand a substep a frame.
    const crowd: SpatialNode[] = Array.from({ length: 300 }, (_, index) => ({
      ...node(`crowd-${index}`, index % 4), x: (index % 10) * 3, y: Math.floor(index / 10) % 10 * 3, z: Math.floor(index / 100) * 3
    }));
    const simulation = forceSimulation(crowd, 3).stop();
    const motion = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => [], strength: () => 1, budget: () => 1e9 });
    simulation.force("motion", motion);
    const evaluated: Array<{ evaluated: number; count: number; whole: boolean }> = [];
    const advance = SpatialMotion.prototype.advance;
    const spy = vi.spyOn(SpatialMotion.prototype, "advance").mockImplementation(function (this: SpatialMotion, ...args) {
      const result = advance.apply(this, args);
      evaluated.push({ evaluated: this.evaluated, count: this.field.count, whole: result !== null });
      return result;
    });
    try {
      // The first calls measure the rate; then a hand takes a sphere and moves it at every call.
      for (let call = 0; call < 5; call++) simulation.tick();
      const held = crowd[0];
      held.fx = held.x; held.fy = held.y; held.fz = held.z;
      evaluated.length = 0;
      for (let call = 0; call < 40; call++) { held.fx! += 2; simulation.tick(); }
      expect([held.x, held.y, held.z]).toEqual([held.fx, held.fy, held.fz]);
      expect(motion.still, "a picture with a sphere in a hand is never still").toBe(false);
      expect(evaluated.filter(call => call.evaluated > call.count).length, "calls that took several substeps while the hand moved").toBeGreaterThan(20);
      // More than that: while a hand holds a sphere a call goes on through as many whole ticks as its budget holds, up
      // to `HAND_TICKS`, so that the picture keeps up with the hand however long a frame takes to draw.
      expect(evaluated.filter(call => call.whole).length, "whole ticks taken in the hand's forty calls").toBe(40 * HAND_TICKS);
      // A sphere moved from outside that no hand holds, as a change of the picture carries one, is met as before: the
      // call after it reads the field once and goes no further.
      delete held.fx; delete held.fy; delete held.fz;
      for (let call = 0; call < 5; call++) simulation.tick();
      evaluated.length = 0;
      crowd[1].x! += 5;
      simulation.tick();
      expect(evaluated[0].evaluated, "the call after a carry").toBeLessThanOrEqual(evaluated[0].count);
      expect(evaluated.length, "and is one part of a tick, no more").toBe(1);
    } finally {
      spy.mockRestore();
    }
  });

  it("rests a grown group sooner under a Settle Hold, and as it did without one (2026-11-19)", () => {
    // A seed with twenty spokes and a leaf on each, a few leaves wired across: settled alone, then grown by two hops,
    // held from where it stood, as a click on a seed grows its group. Its new spheres go on rearranging after it calms.
    const group = [node("seed", 3), ...Array.from({ length: 20 }, (_, i) => node(`spoke-${i}`, i % 5)), ...Array.from({ length: 20 }, (_, i) => node(`leaf-${i}`, 1))];
    const wires: SpatialLink[] = Array.from({ length: 20 }, (_, i) => [{ source: "seed", target: `spoke-${i}`, count: 1 + (i % 3) }, { source: `spoke-${i}`, target: `leaf-${i}`, count: 1 },
      ...(i % 4 === 0 ? [{ source: `leaf-${i}`, target: `spoke-${(i + 7) % 20}`, count: 1 }] : [])]).flat();
    const alone = easeSpatialLayout(group, wires, tuning, "flow", { reveal: { asked: new Set(["seed"]) } });
    const placed = new Map(alone.nodes.map(file => [file.id, file]));
    const carried = group.map(file => ({ ...file, ...placed.get(file.id) }));
    const grow = (settleHold: number) => easeSpatialLayout(carried, wires, { ...tuning, settleHold }, "flow", { start: "hold", hops: 2, reveal: { asked: new Set(["seed"]) } });
    const glides = grow(0), held = grow(0.02);
    expect(glides.still && held.still).toBe(true);
    expect(glides.nodes).toHaveLength(41);
    // Measured when written: 305 ticks gliding, 156 held.
    expect(held.ticks).toBeLessThan(0.7 * glides.ticks);
    // Since 2026-11-25, Settle Hold defaults to 0.02 so overdamped repulsive transverse modes settle cleanly above critical damping.
    expect(tuning.settleHold).toBe(0.02);
    expect(easeSpatialLayout(carried, wires, tuning, "flow", { start: "hold", hops: 2, reveal: { asked: new Set(["seed"]) } })).toEqual(held);
  });

  it("engages Settle Hold 0.02 with zero initial force discontinuity and settles a dense repulsive cluster well under 1,000 substeps (2026-11-25)", () => {
    // 1. Verify exact zero initial force discontinuity when `settleHere(0.02)` engages on moved spheres.
    const pair = [node("a", 2), node("b", 2)];
    const pairField = spatialFieldOf(pair, [{ source: "a", target: "b", count: 1 }], tuning, "flow");
    const initialPos = Float64Array.from([-50, 0, 0, 50, 0, 0]);
    const pairMotion = new SpatialMotion(pairField, initialPos.slice(), { step: 0.5, drag: 0.2 });
    pairMotion.anchorHere();
    // Move spheres away from their anchors so tether is actively pulling before settleHere engages.
    pairMotion.positions[0] = -80; pairMotion.positions[3] = 95;
    pairMotion.refresh();
    const forceBefore = new Float64Array(6);
    pairField.forces(pairMotion.positions, forceBefore, pairMotion.anchor, pairField.settings.tether);
    pairMotion.settleHere(0.02);
    const forceAfter = new Float64Array(6);
    pairField.forces(pairMotion.positions, forceAfter, pairMotion.anchor, pairField.settings.tether + 0.02);
    for (let k = 0; k < 6; k++) expect(forceAfter[k]).toBeCloseTo(forceBefore[k], 12);
    // Subsequent displacement is resisted harder (by the additional 0.02 stiffness).
    const shifted = pairMotion.positions.slice();
    shifted[0] -= 10;
    const forceShiftedPlain = new Float64Array(6), forceShiftedHeld = new Float64Array(6);
    pairField.forces(shifted, forceShiftedPlain, initialPos, pairField.settings.tether);
    pairField.forces(shifted, forceShiftedHeld, pairMotion.anchor, pairField.settings.tether + 0.02);
    expect(forceShiftedHeld[0] - forceShiftedPlain[0]).toBeCloseTo(0.02 * 10, 12);

    // 2. Dense repulsive cluster grown from a seed settles well under 1,000 substeps at settleHold = 0.02.
    const denseNodes: SpatialNode[] = [node("hub", 5), ...Array.from({ length: 80 }, (_, i) => node(`m-${i}`, i % 6))];
    const denseLinks: SpatialLink[] = Array.from({ length: 80 }, (_, i) => [
      { source: "hub", target: `m-${i}`, count: 1 },
      ...(i < 40 ? [{ source: `m-${i}`, target: `m-${(i + 13) % 80}`, count: 1 }] : [])
    ]).flat();
    const runSubsteps = (settleHold: number, maxTicks = 1500): { still: boolean; evaluations: number } => {
      const cloned = denseNodes.map((n, i) => {
        if (i === 0) return { ...n, x: 0, y: 0, z: 0 };
        const h = 1 - 2 * (i - 0.5) / 80, ring = Math.sqrt(Math.max(0, 1 - h * h)), turn = i * 2.39996;
        return { ...n, x: 110 * ring * Math.cos(turn), y: 110 * h, z: 110 * ring * Math.sin(turn) };
      });
      const sim = forceSimulation(cloned, 3).stop();
      const m = motionForce<SpatialNode>({
        tuning: () => ({ ...tuning, settleHold }),
        layout: () => "flow",
        links: () => denseLinks,
        strength: () => 1
      });
      m.wake("hold");
      sim.force("motion", m);
      for (let tick = 0; tick < maxTicks && !m.still; tick++) sim.tick();
      return { still: m.still, evaluations: m.evaluations };
    };
    const heldRun = runSubsteps(0.02);
    const glideRun = runSubsteps(0);
    expect(heldRun.still).toBe(true);
    expect(heldRun.evaluations).toBeLessThan(1000);
    expect(heldRun.evaluations).toBeLessThan(glideRun.evaluations);
  });

  it("comes to rest headlessly, the same way every time, and stays put when eased again from there", () => {
    // The whole toy as one piece: the physics is measured, not the reveal, which has its own tests below.
    const whole = { reveal: { asked: new Set(files.map(file => file.id)) } };
    const first = easeSpatialLayout(files, links, tuning, "flow", whole);
    expect(first.still).toBe(true);
    expect(first.ticks).toBeGreaterThan(QUIET_TICKS);
    expect(easeSpatialLayout(files, links, tuning, "flow", whole)).toEqual(first);
    // Held where it stands, a still picture is let only a little further toward the field's own rest.
    const again = easeSpatialLayout(first.nodes, links, tuning, "flow", { start: "hold" });
    expect(again.still).toBe(true);
    expect(Math.max(...again.nodes.map((file, i) => distance(file, first.nodes[i])))).toBeLessThan(0.01 * sizeOf(first.nodes));
    expect(files.every(file => file.x === undefined)).toBe(true);
  });

  // The whole toy as one piece, so that the easing is measured and not the reveal.
  const whole = { reveal: { asked: new Set(files.map(file => file.id)) } };

  it("unfolds a first picture freely to the forces' own size, where a picture held from its seed stays near the seed", () => {
    const unfolded = easeSpatialLayout(files, links, tuning, "flow", whole);
    const held = easeSpatialLayout(files, links, tuning, "flow", { ...whole, start: "hold" });
    expect(unfolded.still && held.still).toBe(true);
    // The seed is where the spheres are born (2026-11-02: the first on the outside of an empty mass, the rest beside
    // their partners), and a picture held there is kept near it by the tether, while the unfolded one is let go to
    // the forces' own size: without the tether the forces alone shape it, within a few percent of the unfolded.
    const seed = placeNewSpheres(files, links.map(link => ({ ...link })), tuning, "flow");
    const seeded = files.map(file => ({ ...file, ...seed.get(file.id)! }));
    expect(seeded.every(file => Number.isFinite(file.x))).toBe(true);
    expect(Math.abs(sizeOf(held.nodes) / sizeOf(seeded) - 1)).toBeLessThan(0.25);
    const free = easeSpatialLayout(files, links, { ...tuning, tether: 0 }, "flow", whole);
    expect(Math.abs(sizeOf(unfolded.nodes) / sizeOf(free.nodes) - 1)).toBeLessThan(0.05);
    expect(sizeOf(held.nodes)).not.toBeCloseTo(sizeOf(unfolded.nodes), 0);
  });

  it("ticks nothing at zero strength, and stops at the bound it is given", () => {
    const placed = easeSpatialLayout(files, links, tuning, "flow").nodes;
    const none = easeSpatialLayout(placed, links, tuning, "flow", { strength: 0 });
    expect(none.ticks).toBe(0);
    expect(placesOf(none.nodes)).toEqual(placesOf(placed));
    const bounded = easeSpatialLayout(files, links, tuning, "flow", { maxTicks: 5 });
    expect(bounded).toMatchObject({ ticks: 5, still: false });
  });

  it("carries each sphere's velocity and anchor through a rebuilt field, so that the motion goes on as if nothing were rebuilt", () => {
    const settled = easeSpatialLayout(files, links, tuning, "flow").nodes;
    const run = (rebuildAt: number | null): number[][] => {
      const nodes = settled.map(file => ({ ...file }));
      nodes[0].x! += 60;
      const simulation = forceSimulation(nodes, 3).stop().force("link", forceLink<SpatialNode, SpatialLink>(links.map(link => ({ ...link }))).id(file => file.id).strength(0));
      const motion = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => links, strength: () => 1 });
      motion.wake("hold");
      simulation.force("motion", motion);
      for (let tick = 0; tick < 200; tick++) { if (tick === rebuildAt) motion.invalidate(); simulation.tick(); }
      return placesOf(nodes);
    };
    expect(run(40)).toEqual(run(null));
  });

  it("lets what is tied to a held sphere let go of where it stood and swing after the hand, however strong the tether (2026-11-23)", () => {
    // The owner: "swinging the graph around with me". A chain of eight files, each tied to the next; a hand carries the
    // chain's first file far to the side. The tied files let go of where they stood, so the tether pulls them nowhere and
    // only their ties and the picture's gravity move them: they come as far as in a picture with no tether at all, at
    // the default tether and at five times it. Until 2026-11-23 Tuning's Drag also offered holding every file toward
    // where it stood; on this chain that left the next four files 44 to 74 of the hand's 600 short of the untethered
    // picture at the default tether, and the owner chose the swing ("I like \"Swings\" a little bettter").
    const WAY = 600;
    const step = tuning.linkGap + 2 * spatialNodeRadius(node("chain/f0", 1), tuning);
    const carried = (tether: number): number[] => {
      const chain: SpatialNode[] = Array.from({ length: 8 }, (_, i) => ({ ...node(`chain/f${i}`, 1), x: 0, y: (i - 3.5) * step, z: 0 }));
      const ties: SpatialLink[] = chain.slice(1).map((file, i) => ({ source: chain[i].id, target: file.id, count: 1 }));
      const simulation = forceSimulation(chain, 3).stop();
      const motion = motionForce<SpatialNode>({ tuning: () => ({ ...tuning, tether }), layout: () => "flow", links: () => ties, strength: () => 1 });
      motion.wake("hold");
      simulation.force("motion", motion);
      // The picture comes to rest held where it stands, as a picture a person drags in has.
      for (let tick = 0; tick < 3000 && !motion.still; tick++) simulation.tick();
      const from = chain.map(file => file.x!);
      motion.wake("hold");
      chain[0].fx = chain[0].x! + WAY; chain[0].fy = chain[0].y; chain[0].fz = chain[0].z;
      for (let tick = 0; tick < 3000; tick++) simulation.tick();
      return chain.map((file, i) => file.x! - from[i]);
    };
    const untethered = carried(0);
    for (const tether of [tuning.tether, 5 * tuning.tether]) {
      const swung = carried(tether);
      expect(swung[0]).toBeCloseTo(WAY, 6);
      // The four files next along the chain each come within a sixtieth of the hand's way of where no tether would leave them.
      for (const link of [1, 2, 3, 4]) expect(Math.abs(swung[link] - untethered[link]), `the file ${link} links from the hand, tether ${tether}`).toBeLessThan(WAY / 60);
      // Nor is the chain carried whole: gravity holds the far end near where it was.
      expect(Math.abs(swung[7])).toBeLessThan(WAY / 10);
    }
    // And the tied files really are carried: the next file comes most of the hand's way.
    expect(untethered[1]).toBeGreaterThan(WAY / 2);
  });

  it("holds a sphere a hand has fixed, falls still once and wakes again", () => {
    const nodes = easeSpatialLayout(files, links, tuning, "flow", whole).nodes.map(file => ({ ...file }));
    const held = nodes[0], partner = nodes[1];
    const partnerFrom = { ...partner }, apart = distance(held, partner);
    // Stretch the actual spring by half its length. An arbitrary +X drag can instead swing around the partner and
    // barely stretch it after a different layout, so it cannot establish whether the partner follows the hand.
    held.fx = held.x! + (held.x! - partner.x!) / 2;
    held.fy = held.y! + (held.y! - partner.y!) / 2;
    held.fz = held.z! + (held.z! - partner.z!) / 2;
    const simulation = forceSimulation(nodes, 3).stop().force("link", forceLink<SpatialNode, SpatialLink>(links.map(link => ({ ...link }))).id(file => file.id).strength(0));
    let stillCalls = 0;
    const motion = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => links, strength: () => 1, onStill: () => { stillCalls++; } });
    motion.wake("hold");
    simulation.force("motion", motion);
    for (let tick = 0; tick < 400; tick++) simulation.tick();
    expect([held.x, held.y, held.z]).toEqual([held.fx, held.fy, held.fz]);
    // A held sphere is a hand at work: the picture never counts as still while it holds one.
    expect(motion.still).toBe(false);
    expect(stillCalls).toBe(0);
    // The partner must actually follow the outward stretch and keep the pair's distance close to its settled length.
    expect(Math.abs(distance(held, partner) - apart)).toBeLessThan(0.1 * apart);
    expect(distance(partner, partnerFrom)).toBeGreaterThan(10);
    delete held.fx; delete held.fy; delete held.fz;
    motion.wake("hold");
    while (!motion.still) simulation.tick();
    expect(stillCalls).toBe(1);
    motion.wake();
    expect(motion.still).toBe(false);
  });
});

describe("the reveal of a picture", () => {
  const crowd = Array.from({ length: 24 }, (_, index) => node(`n${index}`, 1));
  const ring: SpatialLink[] = crowd.map((file, index) => ({ source: file.id, target: crowd[(index + 1) % crowd.length].id, count: 1 }));
  const tuning = getDefaultTuning().forceGraph;

  it("eases a picture asked about whole as one piece, the same at any pace, since nothing is left to enter", () => {
    const asked = new Set(crowd.map(file => file.id));
    const quick = easeSpatialLayout(crowd, ring, { ...tuning, revealFrames: 1 }, "flow", { maxTicks: 400, reveal: { asked } });
    const slow = easeSpatialLayout(crowd, ring, { ...tuning, revealFrames: 240 }, "flow", { maxTicks: 400, reveal: { asked } });
    expect(placesOf(slow.nodes)).toEqual(placesOf(quick.nodes));
    expect(slow.ticks).toBe(quick.ticks);
    expect(slow.nodes.length).toBe(24);
  });

  it("enters the rest a share of the whole at a tick after the first piece's hidden ticks, places every sphere and comes to rest", () => {
    // The ring is twelve hops across: twelve hops around n5 show it whole, and six frames enter four spheres a tick.
    const result = easeSpatialLayout(crowd, ring, { ...tuning, revealFrames: 6 }, "flow", { maxTicks: 4000, hops: 12, reveal: { asked: new Set(["n5"]), warmup: 3 } });
    expect(result.still).toBe(true);
    expect(result.nodes.every(file => Number.isFinite(file.x) && Number.isFinite(file.y) && Number.isFinite(file.z))).toBe(true);
    // Pieces of 1, 5, 9, 13, 17, 21 and 24 spheres: six entries after the third tick, then the easing to stillness.
    expect(result.ticks).toBeGreaterThan(3 + 6 + QUIET_TICKS);
    expect(result.nodes.map(file => file.id)).toEqual(crowd.map(file => file.id));
  });

  it("shows the tuning's hops around what was asked about, the archipelago when nothing in the picture was, and the whole when asked for as members", () => {
    const around = easeSpatialLayout(crowd, ring, tuning, "flow", { maxTicks: 400, hops: 1, reveal: { asked: new Set(["n5"]) } });
    expect(around.nodes.map(file => file.id)).toEqual(["n4", "n5", "n6"]);
    expect(around.links.length, "the wires among the spheres shown at one hop").toBe(2);
    // At the default of zero hops (since 2026-11-27) what was asked about stands alone.
    expect(easeSpatialLayout(crowd, ring, tuning, "flow", { maxTicks: 400, reveal: { asked: new Set(["n5"]) } }).nodes.map(file => file.id)).toEqual(["n5"]);
    // The ring is one group: its seed alone, nothing grown (2026-11-02); every sphere has two neighbours, ties by id.
    const start = easeSpatialLayout(crowd, ring, tuning, "flow", { maxTicks: 400, reveal: { asked: new Set(["elsewhere"]) } });
    expect(start.nodes.map(file => file.id)).toEqual(["n0"]);
    const whole = easeSpatialLayout(crowd, ring, tuning, "flow", { maxTicks: 400, reveal: { asked: new Set(), members: new Set(crowd.map(file => file.id)) } });
    expect(whole.nodes.length).toBe(24);
  });

  it("counts stillness afresh when stirred and finds the same rest again", () => {
    const pair = [node("a", 1), node("b", 1)].map(file => ({ ...file }));
    const spring: SpatialLink[] = [{ source: "a", target: "b", count: 1 }];
    const simulation = forceSimulation(pair, 3).stop().force("link", forceLink<SpatialNode, SpatialLink>(spring).id(file => file.id).strength(0));
    const motion = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => spring, strength: () => 1 });
    motion.wake("unfold");
    simulation.force("motion", motion);
    let ticks = 0;
    while (!motion.still && ticks < 4000) { simulation.tick(); ticks++; }
    expect(motion.still).toBe(true);
    const rest = placesOf(pair);
    motion.stir();
    expect(motion.still).toBe(false);
    for (let i = 0; i < QUIET_TICKS - 1; i++) simulation.tick();
    expect(motion.still).toBe(false);
    simulation.tick();
    expect(motion.still).toBe(true);
    expect(Math.max(...placesOf(pair).flat().map((value, i) => Math.abs(value - rest.flat()[i])))).toBeLessThan(1e-3 * sizeOf(pair));
  });
});

describe("a folder draws its own together in Flow (2026-12-28)", () => {
  const tuning = getDefaultTuning().forceGraph;
  const things: SpatialNode[] = [...["src/a.ts", "src/b.ts", "src/view/c.ts", "src/view/d.ts", "docs/e.md"].map(id => ({ id, publicSymbols: [] })),
    { id: "shell:docs", codeRelativePath: "docs", publicSymbols: [], shellFiles: 9 }] as SpatialNode[];
  const radii = things.map(node => spatialNodeRadius(node, tuning));

  it("gathers what each folder holds, a closed folder with the files beside it", () => {
    const gathers = folderGathers(things, radii, tuning);
    expect(gathers.map(({ members }) => members.map(i => things[i].id))).toEqual([["docs/e.md", "shell:docs"], ["src/a.ts", "src/b.ts", "src/view/c.ts", "src/view/d.ts"], ["src/view/c.ts", "src/view/d.ts"]]);
    // It lets them stand as wide as the ball that they would fill.
    for (const { members, reach } of gathers) expect(reach).toBeGreaterThan(Math.max(...members.map(i => radii[i])));
    expect(spatialFieldOf(things, [], tuning, "flow").gathers).toHaveLength(3);
    expect(spatialFieldOf(things, [], tuning, "structure").gathers).toHaveLength(0);
    // Without skins there is nothing to gather them for.
    expect(spatialFieldOf(things, [], { ...tuning, groupWrappers: "off" }, "flow").gathers).toHaveLength(0);
  });

  it("gathers no folder where something stands for a group of files that use one another, whose files are of these folders too", () => {
    expect(spatialFieldOf(things, [], tuning, "flow", node => node.id === "src/view/d.ts" ? 40 : undefined).gathers).toHaveLength(0);
    expect(spatialFieldOf([...things, { id: "community:x", codeRelativePath: "src/a.ts", publicSymbols: [], shellFiles: 9 } as SpatialNode], [], tuning, "flow").gathers).toHaveLength(0);
  });

  it("brings files of one folder nearer that nothing joins", () => {
    const link = (source: string, target: string): SpatialLink => ({ source, target, count: 1, kind: "dependency" });
    // A chain that goes from the one folder to the other and back.
    const chain = ["one/a", "two/a", "one/b", "two/b", "one/c", "two/c"], links = chain.slice(1).map((id, i) => link(chain[i], id));
    const spread = (folder: (id: string) => string): number => {
      const { nodes, still } = easeSpatialLayout(chain.map(id => ({ id: folder(id), publicSymbols: [] })), links.map(each => ({ ...each, source: folder(each.source as string), target: folder(each.target as string) })), tuning, "flow");
      expect(still).toBe(true);
      const [a, , , , c] = nodes;
      return Math.hypot(a.x! - c.x!, a.y! - c.y!, a.z! - c.z!);
    };
    expect(spread(id => id)).toBeLessThan(.95 * spread(id => id.replace("/", "-")));
  });
});

describe("pure Display filter toggle motion cure (2026-12-01)", () => {
  const tuning = getDefaultTuning().forceGraph;

  it("caches settled poses per (scopeKey, filterKey) with bounded LRU eviction and explicit clear", () => {
    const cache = new FilterPoseCache(2);
    cache.set("scopeA", "1:0:0:0", [{ id: "a", x: 1, y: 2, z: 3 }, { id: "bad", x: NaN, y: 0, z: 0 }]);
    cache.set("scopeA", "0:0:0:0", [{ id: "a", x: 4, y: 5, z: 6 }]);
    expect(cache.size).toBe(2);
    expect(cache.get("scopeA", "1:0:0:0")?.get("a")).toEqual({ x: 1, y: 2, z: 3 });
    expect(cache.get("scopeA", "1:0:0:0")?.has("bad")).toBe(false);
    // Reading "1:0:0:0" refreshed its recency, so inserting a third entry evicts "0:0:0:0".
    cache.set("scopeA", "1:1:0:0", [{ id: "a", x: 7, y: 8, z: 9 }]);
    expect(cache.size).toBe(2);
    expect(cache.get("scopeA", "0:0:0:0")).toBeUndefined();
    expect(cache.get("scopeA", "1:0:0:0")?.get("a")).toEqual({ x: 1, y: 2, z: 3 });
    cache.clear();
    expect(cache.size).toBe(0);
  });

  /**
   * A synthetic multi-kind one-hop hub neighbourhood modelled on `types.ts`: 1 hub, 55 staying implementation files, 3
   * directory shells, 25 test files and 6 related documents, settled with Show Tests on (no documents).
   */
  const typesScene = () => {
    const hub = node("src/types.ts", 20);
    const impls = Array.from({ length: 55 }, (_, i) => node(`src/impl-${String(i).padStart(2, "0")}.ts`, 1 + (i % 7)));
    const shells: SpatialNode[] = [
      { id: "shell:engine/src", publicSymbols: [], shellFiles: 10 },
      { id: "shell:explorer/src", publicSymbols: [], shellFiles: 22 },
      { id: "shell:scripts", publicSymbols: [], shellFiles: 14 }
    ];
    const tests = Array.from({ length: 25 }, (_, i) => node(`src/impl-${String(i).padStart(2, "0")}.test.ts`, 0));
    const docs: SpatialNode[] = Array.from({ length: 6 }, (_, i) => ({ ...node(`related:docs/doc-${i}.md`, 0), archetype: "related-doc" }));
    const allNodes: SpatialNode[] = [hub, ...impls, ...shells, ...tests, ...docs];
    const allLinks: SpatialLink[] = [
      ...impls.map((f, i) => ({ source: hub.id, target: f.id, count: 1 + (i % 4), kind: "dependency" })),
      ...impls.slice(0, 30).map((f, i) => ({ source: f.id, target: impls[(i + 7) % 55].id, count: 1, kind: "dependency" })),
      { source: hub.id, target: "shell:engine/src", count: 8, kind: "dependency" },
      { source: impls[2].id, target: "shell:engine/src", count: 3, kind: "dependency" },
      { source: hub.id, target: "shell:explorer/src", count: 6, kind: "dependency" },
      { source: impls[12].id, target: "shell:explorer/src", count: 2, kind: "dependency" },
      { source: hub.id, target: "shell:scripts", count: 4, kind: "dependency" },
      ...tests.flatMap((t, i) => [
        { source: t.id, target: hub.id, count: 2, kind: "dependency" },
        { source: t.id, target: impls[i].id, count: 3, kind: "dependency" }
      ]),
      ...docs.map((d, i) => ({ source: impls[i * 5].id, target: d.id, count: 1, kind: "related-doc" }))
    ];
    const linksFor = (visible: ReadonlySet<string>): SpatialLink[] =>
      allLinks.filter(l => visible.has(String(l.source)) && visible.has(String(l.target))).map(l => ({ ...l }));
    const onIds = new Set([hub, ...impls, ...shells, ...tests].map(n => n.id));
    const offIds = new Set([hub, ...impls, ...shells].map(n => n.id));
    const settledOn = easeSpatialLayout(allNodes.filter(n => onIds.has(n.id)), linksFor(onIds), tuning, "flow", { reveal: { asked: onIds } });
    return { hub, impls, tests, docs, linksFor, onIds, offIds, settledOn };
  };
  const snapshotPos = (nodes: readonly SpatialNode[]): Map<string, { x: number; y: number; z: number }> =>
    new Map(nodes.map(n => [n.id, { x: n.x!, y: n.y!, z: n.z! }]));

  it("opens Connected group by gliding to the freely settled positions, even when its files arrive in pieces", () => {
    const run = (mode: "hold" | "unfold" | "glide") => {
      const nodes = files.map((n, i) => ({ ...n, x: 4 * i, y: i % 2, z: 0 }));
      const sim = forceSimulation(nodes.slice(0, 1), 3).stop();
      const motion = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => links,
        strength: () => 1, readyToAnchor: () => sim.nodes().length === nodes.length });
      sim.force("motion", motion);
      if (mode === "glide") {
        motion.wakeFilterToggle(null);
        sim.tick();
        expect(nodes[0].x).toBe(0);
      } else motion.wake(mode);
      sim.nodes(nodes);
      let ticks = 0;
      while (!motion.still && ticks < 600) { sim.tick(); ticks++; }
      expect(motion.still).toBe(true);
      return { ticks, positions: placesOf(nodes) };
    };
    const glide = run("glide");
    expect(glide.ticks).toBe(FILTER_RETURN_STEPS);
    expect(glide.positions).toEqual(run("unfold").positions);
    expect(glide.positions).not.toEqual(run("hold").positions);
  });

  it("holds neighbours while a directory opens, then lets go even when the glide starts before they calm", () => {
    // A stretched spring with no other pull must return to its own length once the temporary hold ends.
    const spring = { source: "a", target: "b", count: 1, rest: 80 };
    const run = (releaseAtCalm: boolean) => {
      const nodes = [{ ...node("a", 1), x: -100, y: 0, z: 0 }, { ...node("b", 1), x: 100, y: 0, z: 0 }];
      const sim = forceSimulation(nodes, 3).stop();
      let clock = 0, step = 0.01;
      const now = vi.spyOn(performance, "now").mockImplementation(() => (clock += step));
      try {
        const force = motionForce<SpatialNode>({
          tuning: () => ({ ...tuning, gravity: 0, charge: 0, tether: 0, settleHold: 0 }),
          layout: () => "flow", links: () => [spring], strength: () => 1, budget: () => 1e-9
        });
        sim.force("motion", force);
        const options = { steps: 1, releaseAtCalm };
        force.wakeFilterToggle(new Set(["a", "b"]), options);
        sim.tick(3);
        expect(separation(nodes)).toBe(200);
        // Simulate spending the remaining cumulative physics CPU budget on the next frame so `ahead` cuts short.
        step = FILTER_AHEAD_MS;
        sim.tick();
        step = 0.01;
        const first = separation(nodes);
        expect(first).toBeLessThan(200);
        expect(force.still).toBe(false);
        for (let i = 0; i < 1000 && !force.still; i++) sim.tick();
        expect(force.still).toBe(true);
        return { first, final: separation(nodes) };
      } finally {
        now.mockRestore();
      }
    };
    const display = run(false), directory = run(true);
    expect(directory.first).toBe(display.first);
    // Each end keeps half the extension times the spring strength in balance with its own tether.
    const extension = (200 - spring.rest) * FILTER_STAYING_TETHER / (FILTER_STAYING_TETHER + tuning.linkStrength);
    expect(display.final).toBeCloseTo(spring.rest + extension, 1);
    expect(directory.final).toBeCloseTo(spring.rest, 1);
  });

  it("eliminates the staying-sphere earthquake on Show Tests OFF, returns with zero drift on OFF -> ON, reveals new kinds without freeze-then-explode, and preserves Swings drag", () => {
    const { hub, impls, tests, docs, linksFor, onIds, offIds, settledOn } = typesScene();
    const median = (values: number[]): number => {
      const sorted = [...values].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    };

    // 1. Settle initial scene with Show Tests ON (no docs).
    expect(settledOn.still).toBe(true);
    const baselinePos = snapshotPos(settledOn.nodes);

    // 2. BEFORE baseline: ordinary `wake("hold")` on Show Tests OFF, then ordinary `wake("hold")` on Show Tests ON.
    const runLegacy = () => {
      let currentLinks = linksFor(offIds);
      const offNodes = settledOn.nodes.filter(n => offIds.has(n.id)).map(n => ({ ...n }));
      const sim = forceSimulation(offNodes, 3).stop();
      const m = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => currentLinks, strength: () => tuning.updateEnergy });
      m.wake("hold");
      sim.force("motion", m);
      let maxStepOff = 0;
      for (let tick = 0; tick < 2000 && !m.still; tick++) {
        const prev = snapshotPos(offNodes);
        sim.tick();
        for (const n of offNodes) maxStepOff = Math.max(maxStepOff, distance(n, prev.get(n.id)!));
      }
      const offDisps = offNodes.map(n => distance(n, baselinePos.get(n.id)!));
      // Toggle back ON: newly revealed tests placed beside staying partners, ordinary wake("hold").
      const onAgain: SpatialNode[] = [...offNodes.map(n => ({ ...n })), ...tests.map(t => ({ ...t }))];
      currentLinks = linksFor(onIds);
      for (const [id, at] of placeNewSpheres(onAgain, currentLinks, tuning, "flow")) {
        const n = onAgain.find(item => item.id === id)!;
        n.x = at.x; n.y = at.y; n.z = at.z;
      }
      sim.nodes(onAgain);
      m.wake("hold");
      let maxStepOn = 0;
      for (let tick = 0; tick < 2000 && !m.still; tick++) {
        const prev = snapshotPos(onAgain);
        sim.tick();
        for (const n of onAgain) if (offIds.has(n.id)) maxStepOn = Math.max(maxStepOn, distance(n, prev.get(n.id)!));
      }
      const roundTrip = onAgain.filter(n => offIds.has(n.id)).map(n => distance(n, baselinePos.get(n.id)!));
      // Uncached doc reveal baseline: all 6 docs enter at once, ordinary wake("hold").
      const withDocsIds = new Set([...onIds, ...docs.map(d => d.id)]);
      const beforeDocs = snapshotPos(settledOn.nodes);
      const withDocsNodes: SpatialNode[] = [...settledOn.nodes.map(n => ({ ...n })), ...docs.map(d => ({ ...d }))];
      currentLinks = linksFor(withDocsIds);
      for (const [id, at] of placeNewSpheres(withDocsNodes, currentLinks, tuning, "flow")) {
        const n = withDocsNodes.find(item => item.id === id)!;
        n.x = at.x; n.y = at.y; n.z = at.z;
      }
      sim.nodes(withDocsNodes);
      m.wake("hold");
      let maxStepDocs = 0;
      for (let tick = 0; tick < 2000 && !m.still; tick++) {
        const prev = snapshotPos(withDocsNodes);
        sim.tick();
        for (const n of withDocsNodes) if (onIds.has(n.id)) maxStepDocs = Math.max(maxStepDocs, distance(n, prev.get(n.id)!));
      }
      const docsStayingMove = withDocsNodes.filter(n => onIds.has(n.id)).map(n => distance(n, beforeDocs.get(n.id)!));
      return {
        medianOff: median(offDisps),
        maxOff: Math.max(...offDisps),
        maxStepOff,
        maxStepOn,
        medianRoundTrip: median(roundTrip),
        maxRoundTrip: Math.max(...roundTrip),
        medianDocsStaying: median(docsStayingMove),
        maxDocsStaying: Math.max(...docsStayingMove),
        maxStepDocs
      };
    };

    // 3. AFTER cure: FilterPoseCache + wakeFilterToggle on OFF + wakeFilterReturn on OFF -> ON + uncached reveal of docs.
    const runCured = () => {
      const cache = new FilterPoseCache();
      cache.set("scope", "1:0:0:0", settledOn.nodes);
      let currentLinks = linksFor(offIds);
      const offNodes = settledOn.nodes.filter(n => offIds.has(n.id)).map(n => ({ ...n }));
      const sim = forceSimulation(offNodes, 3).stop();
      const m = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => currentLinks, strength: () => tuning.updateEnergy });
      sim.force("motion", m);
      m.wakeFilterToggle(offIds);
      let maxStepOff = 0, ticksOff = 0;
      for (; ticksOff < 2000 && !m.still; ticksOff++) {
        const prev = snapshotPos(offNodes);
        sim.tick();
        for (const n of offNodes) maxStepOff = Math.max(maxStepOff, distance(n, prev.get(n.id)!));
      }
      expect(m.still).toBe(true);
      cache.set("scope", "0:0:0:0", offNodes);
      const offDisps = offNodes.map(n => distance(n, baselinePos.get(n.id)!));

      // Toggle Show Tests back ON: cached pose hits -> immediate entry + smooth glide to exact equilibrium.
      const cachedOn = cache.get("scope", "1:0:0:0")!;
      const onAgain: SpatialNode[] = [
        ...offNodes.map(n => ({ ...n })),
        ...tests.map(t => ({ ...t, ...cachedOn.get(t.id)! }))
      ];
      currentLinks = linksFor(onIds);
      sim.nodes(onAgain);
      m.wakeFilterReturn(cachedOn, FILTER_RETURN_STEPS);
      let maxStepOn = 0, ticksOn = 0;
      for (; ticksOn < 100 && !m.still; ticksOn++) {
        const prev = snapshotPos(onAgain);
        sim.tick();
        for (const n of onAgain) if (offIds.has(n.id)) maxStepOn = Math.max(maxStepOn, distance(n, prev.get(n.id)!));
      }
      expect(m.still).toBe(true);
      expect(ticksOn).toBe(FILTER_RETURN_STEPS);
      const roundTrip = onAgain.filter(n => offIds.has(n.id)).map(n => distance(n, baselinePos.get(n.id)!));

      // Uncached reveal of a new kind (Related Docs ON): all 6 docs enter at once, staying spheres stay calm.
      const withDocsIds = new Set([...onIds, ...docs.map(d => d.id)]);
      const withDocsNodes: SpatialNode[] = [...onAgain.map(n => ({ ...n })), ...docs.map(d => ({ ...d }))];
      currentLinks = linksFor(withDocsIds);
      for (const [id, at] of placeNewSpheres(withDocsNodes, currentLinks, tuning, "flow")) {
        const n = withDocsNodes.find(item => item.id === id)!;
        n.x = at.x; n.y = at.y; n.z = at.z;
      }
      const beforeDocs = snapshotPos(onAgain);
      sim.nodes(withDocsNodes);
      m.wakeFilterToggle(onIds);
      let maxStepDocs = 0;
      for (let tick = 0; tick < 2000 && !m.still; tick++) {
        const prev = snapshotPos(withDocsNodes);
        sim.tick();
        for (const n of withDocsNodes) if (onIds.has(n.id)) maxStepDocs = Math.max(maxStepDocs, distance(n, prev.get(n.id)!));
      }
      expect(m.still).toBe(true);
      const docsStayingMove = withDocsNodes.filter(n => onIds.has(n.id)).map(n => distance(n, beforeDocs.get(n.id)!));

      // Swings drag after a filter toggle still responds freely at full strength!
      const dragged = withDocsNodes.find(n => n.id === hub.id)!;
      const partner = withDocsNodes.find(n => n.id === impls[0].id)!;
      const partnerBefore = { x: partner.x!, y: partner.y!, z: partner.z! };
      dragged.fx = dragged.x! + 250; dragged.fy = dragged.y!; dragged.fz = dragged.z!;
      for (let tick = 0; tick < 200; tick++) sim.tick();
      expect(distance(partner, partnerBefore)).toBeGreaterThan(80);
      delete dragged.fx; delete dragged.fy; delete dragged.fz;

      return {
        medianOff: median(offDisps),
        maxOff: Math.max(...offDisps),
        maxStepOff,
        maxStepOn,
        medianRoundTrip: median(roundTrip),
        maxRoundTrip: Math.max(...roundTrip),
        medianDocsStaying: median(docsStayingMove),
        maxDocsStaying: Math.max(...docsStayingMove),
        maxStepDocs
      };
    };

    const legacy = runLegacy();
    const cured = runCured();

    // Staying spheres move dramatically less on Show Tests OFF and experience no single-frame jolt.
    expect(cured.medianOff).toBeLessThan(legacy.medianOff * 0.2);
    expect(cured.maxOff).toBeLessThan(legacy.maxOff * 0.25);
    expect(cured.maxStepOff).toBeLessThan(legacy.maxStepOff * 0.25);
    // Toggling Show Tests OFF -> ON glides back smoothly with exact zero round-trip drift.
    expect(cured.maxStepOn).toBeLessThan(legacy.maxStepOn * 0.1);
    expect(cured.maxRoundTrip).toBeLessThan(1e-9);
    expect(legacy.maxRoundTrip).toBeGreaterThan(1);
    // Uncached doc reveal keeps staying spheres far calmer and smoother than ordinary wake("hold").
    expect(cured.medianDocsStaying).toBeLessThan(legacy.medianDocsStaying * 0.1);
    expect(cured.maxDocsStaying).toBeLessThan(legacy.maxDocsStaying * 0.15);
    expect(cured.maxStepDocs).toBeLessThan(legacy.maxStepDocs * 0.3);
  });

  /**
   * The owner, 2026-12-02: "no earthquake when _enabling_ a checkbox file tests, but the earthquake remains when unchecking
   * that same checkbox". ON glides back to the arrangement cached for its switches; OFF, with nothing cached, ran the
   * motion on screen, each staying sphere held by a tether of 1.5 against a drag of 0.2, and overshot and rang. Measured
   * on this scene at the code of 2026-12-01: OFF's largest step 2.31, 2.7 times ON's 0.86, and 99 ticks to still
   * against ON's 16. Both press the same spheres the same distance, one way and back, so ON is the measure OFF is held to.
   */
  it("presses Show Tests OFF as calmly as ON: no larger a step, no longer, no overshoot, to the arrangement the motion rests at (2026-12-02)", () => {
    const { linksFor, onIds, offIds, settledOn, tests } = typesScene();
    const baseline = snapshotPos(settledOn.nodes);
    const press = (nodes: SpatialNode[], wakeUp: (force: ReturnType<typeof motionForce<SpatialNode>>) => void, links: SpatialLink[]) => {
      const sim = forceSimulation(nodes, 3).stop();
      const force = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => links, strength: () => tuning.updateEnergy });
      sim.force("motion", force);
      wakeUp(force);
      const started = snapshotPos(nodes);
      let largest = 0, overshoot = 0, ticks = 0;
      const trail: Array<Map<string, { x: number; y: number; z: number }>> = [];
      for (let previous = started; ticks < 2000 && !force.still; ticks++) {
        sim.tick();
        const now = snapshotPos(nodes);
        for (const id of offIds) largest = Math.max(largest, distance(now.get(id)!, previous.get(id)!));
        trail.push(now);
        previous = now;
      }
      const end = trail[trail.length - 1];
      // How far a staying sphere ever stood beyond where it ended, from where it started: a ring overshoots.
      for (const now of trail) for (const id of offIds) overshoot = Math.max(overshoot, distance(now.get(id)!, started.get(id)!) - distance(end.get(id)!, started.get(id)!));
      return { force, sim, largest, overshoot, ticks, end };
    };

    // OFF, with nothing cached: the motion finds the arrangement for the switches, and the spheres go there.
    const offNodes = settledOn.nodes.filter(n => offIds.has(n.id)).map(n => ({ ...n }));
    const off = press(offNodes, force => force.wakeFilterToggle(offIds), linksFor(offIds));
    expect(off.force.still).toBe(true);
    // ON, the arrangement OFF left behind cached: the tests come back where they stood and the rest glides back.
    const cachedOn = snapshotPos(settledOn.nodes);
    const onNodes = [...offNodes.map(n => ({ ...n })), ...tests.map(t => ({ ...t, ...cachedOn.get(t.id)! }))];
    const on = press(onNodes, force => force.wakeFilterReturn(cachedOn, FILTER_RETURN_STEPS), linksFor(onIds));
    expect(on.force.still).toBe(true);
    for (const id of offIds) expect(distance(on.end.get(id)!, baseline.get(id)!), id).toBeLessThan(1e-9);

    // The same spheres went the same way and back: OFF's largest step and its length are ON's, and neither overshoots.
    // A thousandth over ON's step is the rounding of two glides through the same points in opposite directions.
    expect(off.largest).toBeLessThanOrEqual(on.largest * 1.001);
    expect(off.ticks).toBeLessThanOrEqual(on.ticks);
    expect(off.overshoot).toBeLessThan(1e-9);
    expect(on.overshoot).toBeLessThan(1e-9);

    // Where OFF arrived is where the motion rests with the tests gone, not where the spheres stood with holes: they
    // moved, and the same motion, let run on from there, moves them no further than its own stillness allows.
    const moved = Math.max(...[...offIds].map(id => distance(off.end.get(id)!, baseline.get(id)!)));
    expect(moved).toBeGreaterThan(1);
    off.force.stir();
    const resting = snapshotPos(offNodes);
    for (let tick = 0; tick < QUIET_TICKS; tick++) off.sim.tick();
    const diagonal = sizeOf(offNodes);
    for (const n of offNodes) expect(distance(n, resting.get(n.id)!), n.id).toBeLessThan(QUIET_TICKS * 3e-5 * diagonal);
  });

  it("finds a Display switch's arrangement ahead of the drawing a part at a frame, draws nothing until then, and gives way to a hand (2026-12-02)", () => {
    const { linksFor, offIds, settledOn } = typesScene();
    const offNodes = settledOn.nodes.filter(n => offIds.has(n.id)).map(n => ({ ...n }));
    const links = linksFor(offIds);
    // A clock that moves on a hundredth of a millisecond at each reading, so that the motion ahead is never cut short by
    // the time this machine takes: what is tested is the order of things, not the machine's pace.
    let clock = 0;
    const now = vi.spyOn(performance, "now").mockImplementation(() => (clock += 0.01));
    const run = (hand: boolean) => {
      const nodes = offNodes.map(n => ({ ...n }));
      const sim = forceSimulation(nodes, 3).stop();
      // A budget too small for a second tick: each call takes one whole tick ahead, as a slow frame would.
      const force = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => links, strength: () => 1, budget: () => 1e-9 });
      sim.force("motion", force);
      force.wakeFilterToggle(offIds);
      const drawn = snapshotPos(nodes);
      let calls = 0;
      for (; calls < 3; calls++) {
        sim.tick();
        for (const n of nodes) expect(snapshotPos([n]).get(n.id), `${n.id} is drawn where it stood while the motion runs ahead`).toEqual(drawn.get(n.id));
      }
      if (hand) {
        // A hand takes a sphere while the motion runs ahead: what is drawn is where the picture moves on from.
        const held = nodes[0];
        held.fx = held.x; held.fy = held.y; held.fz = held.z;
        sim.tick();
        const largest = Math.max(...nodes.map(n => distance(n, drawn.get(n.id)!)));
        return { calls, largest, force, nodes };
      }
      let moving = 0;
      for (; calls < 2000 && !force.still; calls++) {
        const before = snapshotPos(nodes);
        sim.tick();
        if (nodes.some(n => distance(n, before.get(n.id)!) > 0)) moving++;
      }
      return { calls, largest: 0, force, nodes, moving };
    };
    const calm = run(false);
    expect(calm.force.still).toBe(true);
    // Every call before the glide was one tick ahead and drew nothing; the glide drew a step at each call.
    expect(calm.moving).toBe(FILTER_RETURN_STEPS);
    expect(calm.calls).toBeGreaterThan(FILTER_RETURN_STEPS + QUIET_TICKS);
    // A hand three calls in: the motion goes on from what is drawn, one tick's move, not a jump to where it had got.
    const grabbed = run(true);
    now.mockRestore();
    expect(grabbed.largest).toBeLessThan(0.5);
  });

  /**
   * The coordinator, 2026-12-02, second round: a press followed by seconds in which nothing the person sees moves is a
   * worse fault than the ringing, so the motion ahead is cut at `FILTER_AHEAD_MS`, the spheres glide to where it got and
   * the rest plays on screen; and the staying spheres are damped critically on their tether, so that what plays on
   * screen cannot ring. Measured on this scene with frames 50 ms apart, as a large picture's are: at the first round's
   * code nothing moved for as long as the motion took to be still ahead.
   */
  it("moves the spheres within FILTER_AHEAD_MS of a Display switch's press however long the motion takes, plays the rest on screen without overshoot, and rests where the motion rests (2026-12-02)", () => {
    const { linksFor, offIds, settledOn } = typesScene();
    const offNodes = settledOn.nodes.filter(n => offIds.has(n.id)).map(n => ({ ...n }));
    const links = linksFor(offIds);
    // Where the motion rests headlessly, ahead of the drawing until it is still.
    const restNodes = offNodes.map(n => ({ ...n }));
    const restSim = forceSimulation(restNodes, 3).stop();
    const restForce = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => links, strength: () => 1 });
    restSim.force("motion", restForce);
    restForce.wakeFilterToggle(offIds);
    for (let tick = 0; tick < 2000 && !restForce.still; tick++) restSim.tick();
    expect(restForce.still).toBe(true);
    const rest = snapshotPos(restNodes);

    // A frame every 50 ms of idle gap, with each single-tick ahead call spending 25 ms of physics CPU time.
    const tickCpu = 25;
    let clock = 0, step = tickCpu, cpuSpent = 0;
    const now = vi.spyOn(performance, "now").mockImplementation(() => {
      clock += step;
      return clock;
    });
    const nodes = offNodes.map(n => ({ ...n }));
    const sim = forceSimulation(nodes, 3).stop();
    const force = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => links, strength: () => 1, budget: () => 1e-9 });
    sim.force("motion", force);
    force.wakeFilterToggle(offIds);
    const started = snapshotPos(nodes);
    const trail: Array<Map<string, { x: number; y: number; z: number }>> = [];
    let firstMoveCpu: number | null = null;
    for (let call = 0; call < 4000 && !force.still; call++) {
      clock += 50;
      const before = snapshotPos(nodes);
      step = firstMoveCpu === null ? tickCpu : 0.01;
      sim.tick();
      if (firstMoveCpu === null) cpuSpent += tickCpu;
      const after = snapshotPos(nodes);
      if (firstMoveCpu === null && nodes.some(n => distance(after.get(n.id)!, before.get(n.id)!) > 0)) firstMoveCpu = cpuSpent;
      trail.push(after);
    }
    now.mockRestore();
    expect(force.still).toBe(true);
    // Moving once cumulative physics CPU time reaches `FILTER_AHEAD_MS` (ignoring the 50 ms idle gaps between frames).
    expect(firstMoveCpu).not.toBeNull();
    expect(firstMoveCpu!).toBeGreaterThanOrEqual(FILTER_AHEAD_MS);
    expect(firstMoveCpu!).toBeLessThanOrEqual(FILTER_AHEAD_MS + tickCpu);
    // No staying sphere ever stood beyond where it came to rest, seen from where it began: no ring, on screen included.
    const end = trail[trail.length - 1], diagonal = sizeOf(nodes);
    let overshoot = 0;
    for (const at of trail) for (const id of offIds) overshoot = Math.max(overshoot, distance(at.get(id)!, started.get(id)!) - distance(end.get(id)!, started.get(id)!));
    expect(overshoot).toBeLessThan(1e-4 * diagonal);
    // And where it came to rest is where the motion rests ahead: the path changed, the balance did not.
    for (const id of offIds) expect(distance(end.get(id)!, rest.get(id)!), id).toBeLessThan(1e-3 * diagonal);
  });

  it("damps a staying sphere critically on its tether, which changes the path and not where the forces balance (2026-12-02)", () => {
    const { linksFor, offIds, settledOn } = typesScene();
    const offNodes = settledOn.nodes.filter(n => offIds.has(n.id)).map(n => ({ ...n }));
    const field = spatialFieldOf(offNodes, linksFor(offIds), tuning, "flow");
    const start = Float64Array.from(placesOf(offNodes).flat());
    const tethers = Float64Array.from(offNodes.map((_, i) => FILTER_STAYING_TETHER * (field.mass?.[i] ?? 1)));
    // Each sphere damped for its tether and its springs together, as the page damps it.
    const springs = new Float64Array(offNodes.length);
    for (const spring of field.springs) { springs[spring.a] += spring.strength; springs[spring.b] += spring.strength; }
    const settle = (ratio: number | "light") => {
      const motion = new SpatialMotion(field, Float64Array.from(start), MOTION);
      motion.anchorWithTethers(tethers, Float64Array.from(offNodes.map((_, i) => ratio === "light" ? MOTION.drag
        : dampingDrag(FILTER_STAYING_TETHER + springs[i] / (field.mass?.[i] ?? 1), 1, ratio))));
      let overshoot = 0;
      const path: Float64Array[] = [];
      for (let tick = 0; tick < 3000; tick++) {
        const { moveMax } = motion.tick(1);
        path.push(Float64Array.from(motion.positions));
        if (moveMax < 1e-9) break;
      }
      const end = path[path.length - 1];
      const from = (at: Float64Array, i: number): number => Math.hypot(at[3 * i] - start[3 * i], at[3 * i + 1] - start[3 * i + 1], at[3 * i + 2] - start[3 * i + 2]);
      for (const at of path) for (let i = 0; i < offNodes.length; i++) overshoot = Math.max(overshoot, from(at, i) - from(end, i));
      return { end, ticks: path.length, overshoot };
    };
    // The motion's own drag is a damping ratio near 0.08 on this tether: the bell of the first round.
    expect(MOTION.drag / dampingDrag(FILTER_STAYING_TETHER, 1, 1)).toBeCloseTo(0.082, 2);
    const bell = settle("light");
    const damped = settle(FILTER_STAYING_DAMPING);
    const diagonal = diagonalOf(start);
    expect(bell.overshoot).toBeGreaterThan(1e-3 * diagonal);
    // Critical for each sphere's own pulls, the coupled whole may still pass by a hair: under a ten-thousandth of its size.
    expect(damped.overshoot).toBeLessThan(1e-4 * diagonal);
    expect(damped.ticks).toBeLessThan(bell.ticks);
    for (let k = 0; k < start.length; k++) expect(Math.abs(damped.end[k] - bell.end[k])).toBeLessThan(1e-6 * diagonal);
  });
});

describe("the motion's part of a frame while the picture arrives", () => {
  const FRAME = 10;
  it("keeps a quick card's picture at the arriving frames a second, and never under its own budget", () => {
    // A card that draws in 18 ms: the motion takes the rest of a frame at fifteen a second.
    expect(arrivingBudget(18, FRAME)).toBeCloseTo(1000 / ARRIVING_FRAMES - 18, 9);
    expect(18 + arrivingBudget(18, FRAME)).toBeCloseTo(1000 / ARRIVING_FRAMES, 9);
    // A drawing that already takes a whole frame at that rate leaves the motion as much again, never less than its budget.
    expect(arrivingBudget(70, FRAME)).toBe(70);
    expect(arrivingBudget(1, FRAME)).toBeCloseTo(1000 / ARRIVING_FRAMES - 1, 9);
  });

  it("gives a slow drawing as much again, up to the ceiling, so that the frames a second at most halve", () => {
    // Software WebGL, some 660 ms a frame on this machine (2026-12-03): the motion takes the ceiling.
    expect(arrivingBudget(300, FRAME)).toBe(300);
    expect(arrivingBudget(660, FRAME)).toBe(ARRIVING_CEILING);
    for (const drawing of [5, 18, 40, 66, 120, 300, 470, 660, 2000]) {
      const budget = arrivingBudget(drawing, FRAME);
      expect(budget).toBeGreaterThanOrEqual(FRAME);
      expect(budget).toBeLessThanOrEqual(ARRIVING_CEILING);
      // The frames a second never fall below half of what the drawing alone would allow, or the arriving rate.
      expect(1000 / (drawing + budget)).toBeGreaterThanOrEqual(Math.min(ARRIVING_FRAMES, 1000 / drawing / 2) - 1e-9);
    }
  });

  it("gives a hand on the picture, a sphere held or the camera turned, the frame budget even while the picture arrives", () => {
    expect(motionFrameBudget(true, false, 18, FRAME)).toBe(arrivingBudget(18, FRAME));
    expect(motionFrameBudget(true, true, 18, FRAME)).toBe(FRAME);
    expect(motionFrameBudget(false, false, 18, FRAME)).toBe(FRAME);
    expect(motionFrameBudget(false, true, 660, FRAME)).toBe(FRAME);
  });

  it("falls back to the frame budget when the drawing has not been measured", () => {
    expect(arrivingBudget(Number.NaN, FRAME)).toBe(FRAME);
    expect(arrivingBudget(-1, FRAME)).toBe(FRAME);
    expect(ARRIVED_PACE).toBeGreaterThan(0);
  });

  it("reads the pace of the last tick, infinite until the motion has ticked again after a wake", () => {
    const nodes: SpatialNode[] = [{ ...node("a", 0), x: 0, y: 0, z: 0 }, { ...node("b", 0), x: 4, y: 0, z: 0 }];
    const tuning = getDefaultTuning().forceGraph;
    const simulation = forceSimulation(nodes, 3).stop();
    const force = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => "flow", links: () => [], strength: () => 1 });
    simulation.force("motion", force);
    expect(force.pace).toBe(Infinity);
    force.wake("unfold");
    for (let tick = 0; tick < 5; tick++) simulation.tick();
    expect(Number.isFinite(force.pace)).toBe(true);
    expect(force.pace).toBeGreaterThanOrEqual(0);
    force.wake("hold");
    expect(force.pace).toBe(Infinity);
  });
});

describe("Scan-root Flow macro shell spacing, cold-start placement, and weighted field hooks", () => {
  const tuning = getDefaultTuning().forceGraph;

  it("gives shell-to-shell wires proportional surface air while pulling higher reference counts closer", () => {
    const a: SpatialNode = { ...node("shell:a", 0), shellFiles: 200, shellBody: 80 };
    const b: SpatialNode = { ...node("shell:b", 0), shellFiles: 200, shellBody: 80 };
    const weak = spatialLinkDistance({ source: a, target: b, count: 1 }, tuning);
    const strong = spatialLinkDistance({ source: a, target: b, count: 256 }, tuning);
    expect(weak).toBeGreaterThan(strong);
    expect(strong - (a.shellBody! + b.shellBody!)).toBeGreaterThanOrEqual(76);
    const fileNode = node("f.ts", 2);
    const fileToShell = spatialLinkDistance({ source: fileNode, target: a, count: 50 }, tuning);
    expect(fileToShell).toBeCloseTo(spatialNodeRadius(fileNode, tuning) + a.shellBody! + Math.max(tuning.collisionGap, tuning.linkGap * 1.35), 9);

    const strengthOf = springStrength(tuning.linkStrength);
    const links: SpatialLink[] = [
      { source: a, target: b, count: 1 },
      { source: a, target: b, count: 64 }
    ];
    expect(strengthOf(links[1], 1, links)).toBeGreaterThan(strengthOf(links[0], 0, links));
  });

  it("seats the primary component at the origin on a cold start with radiusOf and places outer islands clear of its body", () => {
    const big: PlaceableNode = { ...node("main", 0), shellFiles: 500, shellBody: 180 };
    const speckA: PlaceableNode = node("speck-a", 0);
    const speckB: PlaceableNode = node("speck-b", 0);
    const radiusOf = (n: PlaceableNode): number => n.shellBody ?? spatialNodeRadius(n, tuning);
    const starts = placeNewSpheres([speckA, big, speckB], [], tuning, "flow", undefined, radiusOf);
    expect(starts.get("main")).toEqual({ x: 0, y: 0, z: 0 });
    for (const id of ["speck-a", "speck-b"]) {
      const p = starts.get(id)!;
      expect(Math.hypot(p.x, p.y, p.z)).toBeGreaterThan(180 * 1.3);
    }
  });

  it("forwards per-sphere charge, gravity, and file weights into SpatialField", () => {
    const a: SpatialNode = node("a", 1);
    const b: SpatialNode = node("b", 1);
    const field = spatialFieldOf([a, b], [], tuning, "flow", undefined, [], n =>
      n.id === "a" ? { charge: 8, gravity: 2.5, files: 100 } : { charge: 0.2, gravity: 0.3, files: 1 }
    );
    expect(field.mass?.[0]).toBeGreaterThan(field.mass?.[1] ?? 0);
    expect(field.softness?.[0]).toBe(SHELL_SOFTNESS);
    expect(field.softness?.[1]).toBe(1);
    const x = Float64Array.from([100, 0, 0, -100, 0, 0]);
    const f = new Float64Array(6);
    field.forces(x, f);
    expect(Math.abs(f[0])).toBeGreaterThan(Math.abs(f[3]));
  });
});

describe("3D Flow polarity integration in spatialFieldOf and easeSpatialLayout (2026-12-07)", () => {
  const tuning = getDefaultTuning().forceGraph;

  it("leaves Structure mode and default zero-polarity Flow fields completely untouched", () => {
    const tree: SpatialNode[] = [
      { ...node("directory:", 0), directoryPath: "" },
      node("door.cs", 4),
      node("base.cs", 4)
    ];
    const treeLinks: SpatialLink[] = [
      { source: "directory:", target: "door.cs", count: 1, kind: "containment" },
      { source: "directory:", target: "base.cs", count: 1, kind: "containment" }
    ];
    const polMap = new Map<string, SpatialNodePolarity>([
      ["door.cs", { vertical: 1, outward: 1, door: 1 }],
      ["base.cs", { vertical: -0.9, outward: 0, door: 0 }]
    ]);
    const structField = spatialFieldOf(tree, treeLinks, tuning, "structure", undefined, [], undefined, {
      of: n => polMap.get(n.id),
      settings: FLOW_POLARITY_PRESETS.hyphae
    });
    expect(structField.polarity).toBeUndefined();

    const offField = spatialFieldOf(tree.slice(1), [{ source: "door.cs", target: "base.cs", count: 2 }], tuning, "flow", undefined, [], undefined, {
      of: n => polMap.get(n.id),
      settings: { ...FLOW_POLARITY_PRESETS.off, doorPull: 0 }
    });
    expect(offField.polarity).toBeUndefined();

    // Door Pull works independently even when Flow Polarity is "off" (via settings.doorPull OR tuning.doorPull).
    const offWithPull = spatialFieldOf(
      tree.slice(1),
      [{ source: "door.cs", target: "base.cs", count: 2 }],
      { ...tuning, doorPull: DEFAULT_DOOR_PULL } as ForceGraphTuning,
      "flow",
      undefined,
      [],
      undefined,
      { of: n => polMap.get(n.id), settings: FLOW_POLARITY_PRESETS.off }
    );
    expect(offWithPull.polarity).toBeDefined();
    expect(offWithPull.polarity!.verticalStiffness).toBe(0);
    expect(offWithPull.polarity!.gravityYScale).toBe(1);
    expect(offWithPull.polarity!.outwardCoeff).toBeGreaterThan(0);

    // doorPull === 0 completely disables outward door tug even under hyphae/outward presets.
    const hyphaeNoDoorPull = spatialFieldOf(
      tree.slice(1),
      [{ source: "door.cs", target: "base.cs", count: 2 }],
      { ...tuning, doorPull: 0 } as ForceGraphTuning,
      "flow",
      undefined,
      [],
      undefined,
      { of: n => polMap.get(n.id), settings: FLOW_POLARITY_PRESETS.outward }
    );
    expect(hyphaeNoDoorPull.polarity).toBeDefined();
    expect(hyphaeNoDoorPull.polarity!.verticalStiffness).toBeGreaterThan(0);
    expect(hyphaeNoDoorPull.polarity!.outwardCoeff).toBe(0);
  });

  it("stratifies a Flow graph vertically and pushes doors outward while settling cleanly to still === true", () => {
    const chainNodes: SpatialNode[] = [
      node("doorA.cs", 3),
      node("doorB.cs", 3),
      node("svcA.cs", 3),
      node("svcB.cs", 3),
      node("baseA.cs", 3),
      node("baseB.cs", 3)
    ];
    const chainLinks: SpatialLink[] = [
      { source: "doorA.cs", target: "svcA.cs", count: 2 },
      { source: "doorB.cs", target: "svcB.cs", count: 2 },
      { source: "svcA.cs", target: "svcB.cs", count: 1 },
      { source: "svcA.cs", target: "baseA.cs", count: 2 },
      { source: "svcB.cs", target: "baseA.cs", count: 2 },
      { source: "svcA.cs", target: "baseB.cs", count: 2 },
      { source: "svcB.cs", target: "baseB.cs", count: 2 }
    ];
    const polMap = new Map<string, SpatialNodePolarity>([
      ["doorA.cs", { vertical: 1, outward: 1, door: 1 }],
      ["doorB.cs", { vertical: 1, outward: 1, door: 1 }],
      ["svcA.cs", { vertical: 0, outward: 0, door: 0 }],
      ["svcB.cs", { vertical: 0, outward: 0, door: 0 }],
      ["baseA.cs", { vertical: -0.9, outward: 0, door: 0 }],
      ["baseB.cs", { vertical: -0.9, outward: 0, door: 0 }]
    ]);
    const whole = { reveal: { asked: new Set(chainNodes.map(n => n.id)) } };
    const settled = easeSpatialLayout(chainNodes, chainLinks, tuning, "flow", {
      ...whole,
      polarity: { of: n => polMap.get(n.id), settings: FLOW_POLARITY_PRESETS.hyphae }
    });
    expect(settled.still).toBe(true);
    const byId = new Map(settled.nodes.map(n => [n.id, n]));
    const yDoors = (byId.get("doorA.cs")!.y! + byId.get("doorB.cs")!.y!) / 2;
    const yBase = (byId.get("baseA.cs")!.y! + byId.get("baseB.cs")!.y!) / 2;
    expect(yDoors - yBase).toBeGreaterThan(75);
  });

  it("scales polarity per connected component so tiny satellites stay calm beside large graphs and neutral tests never drift downward", () => {
    // Large 25-node main component + tiny 2-node satellite + neutral tests wired to apical doors.
    const mainNodes: SpatialNode[] = [
      node("trunk.ts", 20),
      ...Array.from({ length: 12 }, (_, i) => node(`mid-${i}.ts`, 3)),
      ...Array.from({ length: 8 }, (_, i) => node(`door-${i}.ts`, 2)),
      ...Array.from({ length: 4 }, (_, i) => ({ ...node(`door-${i}.test.ts`, 0), archetype: "test" }))
    ];
    const satNodes: SpatialNode[] = [node("sat-top.ts", 2), node("sat-base.ts", 2)];
    const allNodes = [...mainNodes, ...satNodes];
    const allLinks: SpatialLink[] = [
      ...Array.from({ length: 12 }, (_, i) => ({ source: `mid-${i}.ts`, target: "trunk.ts", count: 2 })),
      ...Array.from({ length: 8 }, (_, i) => ({ source: `door-${i}.ts`, target: `mid-${i % 12}.ts`, count: 2 })),
      ...Array.from({ length: 8 }, (_, i) => ({ source: `door-${i}.ts`, target: "trunk.ts", count: 1 })),
      ...Array.from({ length: 4 }, (_, i) => ({ source: `door-${i}.test.ts`, target: `door-${i}.ts`, count: 2 })),
      { source: "sat-top.ts", target: "sat-base.ts", count: 1 }
    ];
    const polMap = new Map<string, SpatialNodePolarity>([
      ["trunk.ts", { vertical: -0.95, outward: 0, door: 0 }],
      ...Array.from({ length: 12 }, (_, i): [string, SpatialNodePolarity] => [`mid-${i}.ts`, { vertical: 0.1, outward: 0, door: 0 }]),
      ...Array.from({ length: 8 }, (_, i): [string, SpatialNodePolarity] => [`door-${i}.ts`, { vertical: 0.9, outward: 0.85, door: 0.85 }]),
      ["sat-top.ts", { vertical: 0.6, outward: 0.3, door: 0 }],
      ["sat-base.ts", { vertical: -0.6, outward: 0, door: 0 }]
    ]);

    const field = spatialFieldOf(allNodes, allLinks, tuning, "flow", undefined, [], undefined, {
      of: n => polMap.get(n.id),
      settings: FLOW_POLARITY_PRESETS.hyphae
    });
    const fp = field.polarity!;
    const trunkIdx = 0;
    const satIdx = allNodes.length - 2;
    // Per-component scale: 2-node satellite gets a dramatically smaller verticalSpan and isotropic Y gravity (1.0).
    expect(fp.verticalSpans![satIdx]).toBeLessThan(fp.verticalSpans![trunkIdx] * 0.4);
    expect(fp.gravityYScales![satIdx]).toBe(1);
    expect(fp.gravityYScales![trunkIdx]).toBeLessThan(1);
    // High-fan-in trunk receives higher vertical structural weight than a 1-edge satellite leaf.
    expect(fp.verticalWeights![trunkIdx]).toBeGreaterThan(fp.verticalWeights![satIdx] * 3);

    const settled = easeSpatialLayout(allNodes, allLinks, tuning, "flow", {
      reveal: { asked: new Set(allNodes.map(n => n.id)) },
      polarity: { of: n => polMap.get(n.id), settings: FLOW_POLARITY_PRESETS.hyphae }
    });
    expect(settled.still).toBe(true);
    const byId = new Map(settled.nodes.map(n => [n.id, n]));
    // 2-node satellite stays calm (total Y span under 200 units, never stretched into a giant skewer).
    const satDY = Math.abs(byId.get("sat-top.ts")!.y! - byId.get("sat-base.ts")!.y!);
    expect(satDY).toBeLessThan(200);
    // Neutral tests stay near their tested apical doors (never shoved straight down toward the basal trunk).
    const trunkY = byId.get("trunk.ts")!.y!;
    let meanTestY = 0;
    let meanDoorY = 0;
    for (let i = 0; i < 4; i++) {
      meanTestY += byId.get(`door-${i}.test.ts`)!.y! / 4;
      meanDoorY += byId.get(`door-${i}.ts`)!.y! / 4;
    }
    expect(meanDoorY).toBeGreaterThan(trunkY + 60);
    expect(Math.abs(meanTestY - meanDoorY)).toBeLessThan(120);
    expect(meanTestY).toBeGreaterThan(trunkY + 40);
  });

  it("spreads doors and dependency arms monotonically as Door Pull rises from 0 to 6, works with Flow Polarity off, and supports motionForce doorPull callback", () => {
    // 20-node multi-tier graph: 6 exterior doors -> 8 services -> 6 basal foundations.
    const nodes: SpatialNode[] = [
      ...Array.from({ length: 6 }, (_, i) => node(`door-${i}.ts`, 3)),
      ...Array.from({ length: 8 }, (_, i) => node(`svc-${i}.ts`, 4)),
      ...Array.from({ length: 6 }, (_, i) => node(`base-${i}.ts`, 6))
    ];
    const edges: SpatialLink[] = [
      ...Array.from({ length: 6 }, (_, i) => ({ source: `door-${i}.ts`, target: `svc-${i % 8}.ts`, count: 2 })),
      ...Array.from({ length: 6 }, (_, i) => ({ source: `door-${i}.ts`, target: `svc-${(i + 2) % 8}.ts`, count: 1 })),
      ...Array.from({ length: 8 }, (_, i) => ({ source: `svc-${i}.ts`, target: `base-${i % 6}.ts`, count: 2 })),
      ...Array.from({ length: 8 }, (_, i) => ({ source: `svc-${i}.ts`, target: `base-${(i + 1) % 6}.ts`, count: 2 }))
    ];
    const polMap = new Map<string, SpatialNodePolarity>([
      ...Array.from({ length: 6 }, (_, i): [string, SpatialNodePolarity] => [`door-${i}.ts`, { vertical: 0.9, outward: 0.95, door: 1 }]),
      ...Array.from({ length: 8 }, (_, i): [string, SpatialNodePolarity] => [`svc-${i}.ts`, { vertical: 0.05, outward: 0, door: 0 }]),
      ...Array.from({ length: 6 }, (_, i): [string, SpatialNodePolarity] => [`base-${i}.ts`, { vertical: -0.9, outward: 0, door: 0 }])
    ]);

    const measure = (preset: keyof typeof FLOW_POLARITY_PRESETS, dp: number) => {
      const settled = easeSpatialLayout(nodes, edges, tuning, "flow", {
        reveal: { asked: new Set(nodes.map(n => n.id)) },
        polarity: { of: n => polMap.get(n.id), settings: { ...FLOW_POLARITY_PRESETS[preset], doorPull: dp } }
      });
      expect(settled.still).toBe(true);
      const cx = settled.nodes.reduce((s, n) => s + n.x!, 0) / settled.nodes.length;
      const cz = settled.nodes.reduce((s, n) => s + n.z!, 0) / settled.nodes.length;
      let diamXZ = 0;
      for (let i = 0; i < settled.nodes.length; i++) {
        for (let j = i + 1; j < settled.nodes.length; j++) {
          diamXZ = Math.max(diamXZ, Math.hypot(settled.nodes[i].x! - settled.nodes[j].x!, settled.nodes[i].z! - settled.nodes[j].z!));
        }
      }
      const rAll = settled.nodes.reduce((s, n) => s + Math.hypot(n.x! - cx, n.z! - cz), 0) / settled.nodes.length;
      const rDoor = settled.nodes.slice(0, 6).reduce((s, n) => s + Math.hypot(n.x! - cx, n.z! - cz), 0) / 6;
      return { diamXZ, rRatio: rDoor / rAll };
    };

    const hyphaeRuns = [0, 1.5, DEFAULT_DOOR_PULL, MAX_DOOR_PULL].map(dp => measure("hyphae", dp));
    expect(hyphaeRuns[1].diamXZ).toBeGreaterThan(hyphaeRuns[0].diamXZ * 1.1);
    expect(hyphaeRuns[2].diamXZ).toBeGreaterThan(hyphaeRuns[1].diamXZ * 1.1);
    expect(hyphaeRuns[3].diamXZ).toBeGreaterThan(hyphaeRuns[2].diamXZ * 1.05);
    expect(hyphaeRuns[1].rRatio).toBeGreaterThan(hyphaeRuns[0].rRatio + 0.12);
    expect(hyphaeRuns[2].rRatio).toBeGreaterThan(hyphaeRuns[1].rRatio);
    expect(hyphaeRuns[3].rRatio).toBeGreaterThanOrEqual(hyphaeRuns[2].rRatio - 0.02);

    // Flow Polarity "off" still spreads strongly when doorPull > 0!
    const offZero = measure("off", 0);
    const offStrong = measure("off", DEFAULT_DOOR_PULL);
    expect(offStrong.diamXZ).toBeGreaterThan(offZero.diamXZ * 1.2);
    expect(offStrong.rRatio).toBeGreaterThan(offZero.rRatio + 0.15);

    // motionForce accepts doorPull callback independently even when polaritySettings returns "off".
    const liveNodes = nodes.map(n => ({ ...n }));
    const liveLinks = edges.map(l => ({ ...l }));
    const sim = forceSimulation(liveNodes, 3).stop();
    let livePull = 0;
    const mf = motionForce<SpatialNode>({
      tuning: () => tuning,
      layout: () => "flow",
      links: () => liveLinks,
      strength: () => 1,
      polarity: n => polMap.get(n.id),
      polaritySettings: () => FLOW_POLARITY_PRESETS.off,
      doorPull: () => livePull
    });
    sim.force("motion", mf);
    mf.wake("unfold");
    for (let t = 0; t < 1500 && !mf.still; t++) sim.tick();
    const spanAtZero = sizeOf(liveNodes);
    livePull = DEFAULT_DOOR_PULL;
    mf.invalidate();
    mf.wake("unfold");
    for (let t = 0; t < 1500 && !mf.still; t++) sim.tick();
    expect(mf.still).toBe(true);
    expect(sizeOf(liveNodes)).toBeGreaterThan(spanAtZero * 1.2);
  });

  it("anchors disconnected build-manifest clusters beneath runtime controllers and keeps directed chain stretch compact", () => {
    const nodes: SpatialNode[] = [
      node("Estate.sln", 0),
      node("Contracts.csproj", 1),
      node("Gateway.csproj", 1),
      node("Controller.cs", 3),
      node("Service.cs", 3),
      node("Model.cs", 3)
    ];
    const links: SpatialLink[] = [
      { source: "Estate.sln", target: "Contracts.csproj", count: 1, forward: 1, backward: 0 },
      { source: "Estate.sln", target: "Gateway.csproj", count: 1, forward: 1, backward: 0 },
      { source: "Gateway.csproj", target: "Contracts.csproj", count: 1, forward: 1, backward: 0 },
      { source: "Controller.cs", target: "Service.cs", count: 2, forward: 2, backward: 0 },
      { source: "Service.cs", target: "Model.cs", count: 2, forward: 2, backward: 0 }
    ];
    const polMap = new Map<string, SpatialNodePolarity>([
      ["Estate.sln", { vertical: -0.85, outward: 0, door: 0, buildFoundation: true }],
      ["Contracts.csproj", { vertical: -0.85, outward: 0, door: 0, buildFoundation: true }],
      ["Gateway.csproj", { vertical: -0.85, outward: 0, door: 0, buildFoundation: true }],
      ["Controller.cs", { vertical: 0.95, outward: 0.9, door: 1 }],
      ["Service.cs", { vertical: 0.1, outward: 0, door: 0 }],
      ["Model.cs", { vertical: -0.75, outward: 0, door: 0 }]
    ]);
    const settled = easeSpatialLayout(nodes, links, tuning, "flow", {
      reveal: { asked: new Set(nodes.map(n => n.id)) },
      polarity: { of: n => polMap.get(n.id), settings: FLOW_POLARITY_PRESETS.hyphae }
    });
    expect(settled.still).toBe(true);
    const byId = new Map(settled.nodes.map(n => [n.id, n]));
    // Runtime chain rises monotonically upward: Model < Service < Controller
    expect(byId.get("Controller.cs")!.y!).toBeGreaterThan(byId.get("Service.cs")!.y!);
    expect(byId.get("Service.cs")!.y!).toBeGreaterThan(byId.get("Model.cs")!.y!);
    // Disconnected build-manifest cluster sits well below the runtime controller (never floating overhead!)
    expect(byId.get("Estate.sln")!.y!).toBeLessThan(byId.get("Controller.cs")!.y! - 70);
    expect(byId.get("Estate.sln")!.y!).toBeLessThan(byId.get("Service.cs")!.y!);
    // Compact wire stretch on the runtime chain (directed hinges do not blow up wire lengths)
    const d1 = Math.hypot(
      byId.get("Controller.cs")!.x! - byId.get("Service.cs")!.x!,
      byId.get("Controller.cs")!.y! - byId.get("Service.cs")!.y!,
      byId.get("Controller.cs")!.z! - byId.get("Service.cs")!.z!
    );
    const rest1 = spatialLinkDistance({ source: byId.get("Controller.cs")!, target: byId.get("Service.cs")!, count: 2 }, tuning);
    expect(d1 / rest1).toBeLessThan(2.2);
  });

  it("caps per-node directed-hinge curvature on high-degree hubs without starving normal-degree chains", () => {
    const leafCount = 60;
    const hub = node("shared/types.ts", 20);
    const leaves = Array.from({ length: leafCount }, (_, i) => node(`caller-${i}.ts`, 2));
    // A 3-tier chain hanging off one caller verifies that capping the 60-leaf hub preserves full directed
    // strength on ordinary edges elsewhere in the same component.
    const chainTop = node("api/handler.ts", 6);
    const chainMid = node("domain/service.ts", 6);
    const starNodes: SpatialNode[] = [hub, ...leaves, chainMid, chainTop];
    const starLinks: SpatialLink[] = [
      ...leaves.map(leaf => ({ source: leaf.id, target: hub.id, count: 2, forward: 2, backward: 0 })),
      { source: chainTop.id, target: chainMid.id, count: 2, forward: 2, backward: 0 },
      { source: chainMid.id, target: leaves[0].id, count: 2, forward: 2, backward: 0 }
    ];
    const polMap = new Map<string, SpatialNodePolarity>([
      [hub.id, { vertical: -0.95, outward: 0, door: 0 }],
      ...leaves.map((leaf): [string, SpatialNodePolarity] => [leaf.id, { vertical: 0.4, outward: 0, door: 0 }]),
      [chainMid.id, { vertical: 0.2, outward: 0, door: 0 }],
      [chainTop.id, { vertical: 0.9, outward: 0, door: 0 }]
    ]);
    const field = spatialFieldOf(starNodes, starLinks, tuning, "flow", undefined, [], undefined, {
      of: n => polMap.get(n.id),
      settings: FLOW_POLARITY_PRESETS.hyphae
    });
    const dirEdges = field.polarity?.directedEdges ?? [];
    expect(dirEdges).toHaveLength(leafCount + 2);
    // Total incident directed-hinge curvature on the 60-leaf hub stays bounded by MAX_DIRECTED_CURVATURE.
    const curvByNode = new Float64Array(starNodes.length);
    for (const edge of dirEdges) {
      curvByNode[edge.up] += 2 * edge.strength;
      curvByNode[edge.down] += 2 * edge.strength;
    }
    for (let i = 0; i < starNodes.length; i++) {
      expect(curvByNode[i]).toBeLessThanOrEqual(MAX_DIRECTED_CURVATURE + 1e-9);
    }
    expect(curvByNode[0]).toBeCloseTo(MAX_DIRECTED_CURVATURE, 6);
    // The chain edge away from the hub keeps its full uncapped directed strength.
    const topIdx = starNodes.length - 1;
    const midIdx = starNodes.length - 2;
    const chainEdge = dirEdges.find(edge => edge.up === topIdx && edge.down === midIdx)!;
    const chainSpring = field.springs.find(s => (s.a === topIdx && s.b === midIdx) || (s.a === midIdx && s.b === topIdx))!;
    expect(chainEdge.strength).toBeCloseTo(chainSpring.strength * FLOW_POLARITY_PRESETS.hyphae.directedStrength, 6);
    // The graph settles rapidly without Verlet substep blowup, keeping the hub below its callers and the chain ordered.
    const settled = easeSpatialLayout(starNodes, starLinks, tuning, "flow", {
      reveal: { asked: new Set(starNodes.map(n => n.id)) },
      polarity: { of: n => polMap.get(n.id), settings: FLOW_POLARITY_PRESETS.hyphae }
    });
    expect(settled.still).toBe(true);
    expect(settled.ticks).toBeLessThan(250);
    // Settled field stiffness stays within MAX_DIRECTED_CURVATURE of the undirected baseline
    // (uncapped 60-leaf directed hinges would add > 100 extra curvature on the hub).
    const x = Float64Array.from(starNodes.flatMap(n => {
      const placed = settled.nodes.find(p => p.id === n.id)!;
      return [placed.x!, placed.y!, placed.z!];
    }));
    const baselineField = spatialFieldOf(starNodes, starLinks, tuning, "flow", undefined, [], undefined, {
      of: n => polMap.get(n.id),
      settings: { ...FLOW_POLARITY_PRESETS.hyphae, directedStrength: 0 }
    });
    const settledReading = field.forces(x, new Float64Array(x.length));
    const baselineReading = baselineField.forces(x, new Float64Array(x.length));
    expect(settledReading.stiffness - baselineReading.stiffness).toBeLessThanOrEqual(MAX_DIRECTED_CURVATURE + 1e-6);
    const byId = new Map(settled.nodes.map(n => [n.id, n]));
    const hubY = byId.get(hub.id)!.y!;
    const leafYs = leaves.map(leaf => byId.get(leaf.id)!.y!);
    const meanLeafY = leafYs.reduce((sum, y) => sum + y, 0) / leafYs.length;
    expect(meanLeafY).toBeGreaterThan(hubY + 10);
    expect(leafYs.filter(y => y > hubY).length).toBeGreaterThan(leafCount / 2);
    expect(byId.get(chainTop.id)!.y!).toBeGreaterThan(byId.get(chainMid.id)!.y!);
    expect(byId.get(chainMid.id)!.y!).toBeGreaterThan(hubY);
  });
});

describe("Flow and Structure placement", () => {
  const tuning = getDefaultTuning().forceGraph;
  const nodes = [..."abc"].map(id => node(id,0));
  const chain = [{ source: "a", target: "b", count: 1 }, { source: "b", target: "c", count: 2 }];

  it("forms a broad belt around a connected mass without collapsing into a plane", () => {
    const stars = Array.from({length: 100}, (_,i) => node(String(i),0));
    const bodies = [node("main", 0), ...stars];
    const field = spatialFieldOf(bodies, [], { ...tuning, gravity: .01, charge: 60, approximation: 0, componentSeparation: 0 }, "flow",
      undefined, [], n => n.id === "main" ? { charge: 3, gravity: 8 } : { charge: .05, gravity: .03, isolate: true });
    const positions = new Float64Array(3*bodies.length);
    stars.forEach((_,i) => {
      const y = (2*i+1)/100 - 1, r = Math.sqrt(1-y*y), angle = i*2.4;
      positions.set([240*r*Math.cos(angle),240*y,240*r*Math.sin(angle)],3*i+3);
    });
    const motion = new SpatialMotion(field, positions, MOTION);
    motion.release();
    for (let i=0;i<6000;i++) motion.tick(1);
    const latitude = stars.map((_,i) => Math.abs(positions[3*i+4])/Math.hypot(...positions.subarray(3*i+3,3*i+6))).sort((a,b)=>a-b);
    expect(latitude[50]).toBeGreaterThan(.20);
    expect(latitude[50]).toBeLessThan(.28);
  });

  it("preserves Flow seed positions and forces exactly", () => {
    const starts = placeNewSpheres(nodes,chain,tuning,"flow");
    expect([...starts]).toEqual([
      ["b", { x: 30.091626130840112, y: 63.19960303808835, z: 94.996337890625 }],
      ["a", { x: 69.20672678066134, y: 125.54945869823766, z: 187.22705078125 }],
      ["c", { x: 44.19637465863672, y: 90.09419736755402, z: 135.10370342548077 }]
    ]);
    const field = spatialFieldOf(nodes,chain,tuning,"flow");
    const out = new Float64Array(9);
    expect(field.forces(Float64Array.from([1,2,3,30,10,6,-5,4,1]),out)).toEqual({
      energy: -675.7149615812164, stiffness: 14.076560865262266, overlaps: 1, worstOverlap: 9.3667504192892
    });
    expect([...out]).toEqual([29.541774063627837,-20.643421156943223,13.878715808278692,
      25.442643405386967,6.149281121335013,2.9174991515576676,-55.296417469014806,14.302140035608208,-16.916214959836356]);
  });

  it("carries a transverse bearing through the coordinate-axis tie without flipping a hand", () => {
    const place = (offset: number) => {
      const spokes = new Map([
        ["b", { hub: "a", at: { x: 1 + offset, y: 1, z: 2 } }],
        ["c", { hub: "b", away: "a", at: { x: 10, y: 0, z: 1 } }]
      ]);
      const at = placeNewSpheres([...nodes].reverse(),chain.map(l => ({ ...l, kind: "containment" })),
        tuning,"structure",id => spokes.get(id));
      return at.get("c")!;
    };
    expect(distance(place(-1e-6),place(1e-6))).toBeLessThan(1e-4);
  });

  it("batches up to TAIL_TICKS whole ticks per frame in the sub-pixel settle tail without changing stillness or running when inactive", () => {
    const makePair = (): SpatialNode[] => [
      { ...node("a", 2), x: -55, y: 0, z: 0 },
      { ...node("b", 2), x: 55, y: 0, z: 0 }
    ];
    const links: SpatialLink<SpatialNode>[] = [{ source: "a", target: "b", count: 1 }];
    const run = (tailEnabled: boolean) => {
      const pair = makePair();
      const sim = forceSimulation(pair, 3).stop();
      let tail = false;
      let capturedOnStill: number[] | null = null;
      const motion = motionForce<SpatialNode>({
        tuning: () => tuning,
        layout: () => "flow",
        links: () => links,
        strength: () => 1,
        budget: () => 1e9,
        inSubpixelTail: () => tailEnabled && tail,
        onStill: () => { capturedOnStill = pair.map(n => n.x!); }
      });
      sim.force("motion", motion);
      let frames = 0;
      let tailFrames = 0;
      while (!motion.still && frames < 2000) {
        if (motion.pace < ARRIVED_PACE) { tail = true; tailFrames++; }
        sim.tick();
        frames++;
      }
      return { frames, tailFrames, evaluations: motion.evaluations, xs: pair.map(n => n.x!), capturedOnStill, still: motion.still };
    };
    const baseline = run(false);
    const batched = run(true);
    expect(baseline.still).toBe(true);
    expect(batched.still).toBe(true);
    expect(TAIL_TICKS).toBeGreaterThan(HAND_TICKS);
    expect(baseline.tailFrames).toBeGreaterThan(QUIET_TICKS);
    expect(batched.tailFrames).toBeLessThan(baseline.tailFrames);
    // `STILL_FRACTION` and `QUIET_TICKS` remain identical: total field evaluations and final positions match.
    expect(batched.evaluations).toBeCloseTo(baseline.evaluations, 6);
    expect(batched.xs[0]).toBeCloseTo(baseline.xs[0], 9);
    expect(batched.capturedOnStill).toEqual(batched.xs);
  });

  it("restrains containment depth independently of Flow polarity", () => {
    const field = spatialFieldOf(nodes, chain.map(l => ({ ...l, kind: "containment" })), tuning,"structure");
    expect(field.settings.depthAxis).toEqual(SPATIAL_FRAME_FORWARD);
    expect(field.settings.depthStiffness).toBe(2*tuning.gravity);
    expect(field.polarity).toBeUndefined();
  });

  it("reports gliding true only during filter/layout ahead-of-draw solves and deterministic glides, never during ordinary settle tails", () => {
    const pair = [{ id: "a", x: 0, y: 0, z: 0, publicSymbols: [] as string[] }, { id: "b", x: 200, y: 0, z: 0, publicSymbols: [] as string[] }];
    const links = [{ source: "a", target: "b", kind: "import" as const, count: 1, forward: 1, backward: 0 }];
    const sim = forceSimulation(pair).stop();
    const motion = motionForce({
      tuning: () => tuning,
      layout: () => "flow",
      links: () => links,
      strength: () => 1
    });
    sim.force("motion", motion);
    expect(motion.gliding).toBe(false);

    // Ordinary wake and its slow settle tail never mark `gliding`.
    motion.wake("unfold");
    expect(motion.gliding).toBe(false);
    sim.tick();
    expect(motion.gliding).toBe(false);

    // `wakeFilterToggle` keeps `gliding` true through the ahead solve and glide steps, then clears once done.
    motion.wakeFilterToggle(null, { steps: 3, releaseAtCalm: true });
    expect(motion.gliding).toBe(true);
    sim.tick(); // completes ahead solve (unbudgeted) and executes glide step 1 of 3
    expect(motion.gliding).toBe(true);
    sim.tick(); // step 2 of 3
    expect(motion.gliding).toBe(true);
    sim.tick(); // step 3 of 3 -> finished
    expect(motion.gliding).toBe(false);

    // `wakeFilterReturn` keeps `gliding` true during its deterministic return steps and clears on completion or `wake()`.
    const targets = new Map([["a", { x: -10, y: 0, z: 0 }], ["b", { x: 10, y: 0, z: 0 }]]);
    motion.wakeFilterReturn(targets, 2);
    expect(motion.gliding).toBe(true);
    sim.tick(); // step 1 of 2
    expect(motion.gliding).toBe(true);
    sim.tick(); // step 2 of 2
    expect(motion.gliding).toBe(false);

    motion.wakeFilterReturn(targets, 4);
    expect(motion.gliding).toBe(true);
    motion.wake("hold");
    expect(motion.gliding).toBe(false);
  });

  it("budgets wakeFilterToggle ahead-of-draw solves by cumulative physics CPU time (ignoring frame gaps) and honors custom aheadMs", () => {
    const runWithCap = (aheadMs?: number) => {
      const pair = [{ id: "a", x: -400, y: 0, z: 0, publicSymbols: [] as string[] }, { id: "b", x: 400, y: 0, z: 0, publicSymbols: [] as string[] }];
      const links = [{ source: "a", target: "b", kind: "import" as const, count: 1, forward: 1, backward: 0, rest: 40 }];
      const sim = forceSimulation(pair, 3).stop();
      let clock = 0;
      const now = vi.spyOn(performance, "now").mockImplementation(() => (clock += 20));
      try {
        const motion = motionForce<SpatialNode>({
          tuning: () => ({ ...tuning, gravity: 0, charge: 0, tether: 0, settleHold: 0 }),
          layout: () => "flow",
          links: () => links,
          strength: () => 1,
          budget: () => 1e-9 // 1 ahead tick per frame, each consuming 20 ms of simulated physics CPU
        });
        sim.force("motion", motion);
        motion.wakeFilterToggle(null, { steps: 1, aheadMs });
        let calls = 0;
        while (calls < 100 && pair[0].x === -400) {
          clock += 500; // Large inter-frame wall-clock gap (must not count against physics CPU budget).
          sim.tick();
          calls++;
        }
        return calls;
      } finally {
        now.mockRestore();
      }
    };
    expect(runWithCap(undefined)).toBe(Math.ceil(FILTER_AHEAD_MS / 20)); // 150 / 20 -> 8 calls despite 4,000 ms of idle gaps
    expect(runWithCap(60)).toBe(3); // 3 * 20 = 60 ms
    expect(runWithCap(120)).toBe(6); // 6 * 20 = 120 ms
  });
});
