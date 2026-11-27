import { describe, expect, it } from "vitest";

import { getDefaultTuning } from "../persistence/local-storage";
import { linkPulls, spatialNodeRadius, type SpatialLink } from "./forceGraphLayout";
import { connectedNeighbours, spatialScope, startHops, startOf, type StartableNode } from "./forceGraphScope";
import { bodyShape, shellPicture } from "./forceGraphShells";
import { burstProgress, GROUP_WRAPPERS, hullExit, mergeWrappers, ringedSpheres, wrappedSeeds, wrapperAt, wrapperHull, wrapperPadding, type GroupShape,
  type WrapperHull } from "./forceGraphWrappers";

const tuning = getDefaultTuning().forceGraph;
const file = (id: string, symbols = 0): StartableNode => ({ id, publicSymbols: Array.from({ length: symbols }, (_, i) => `s${i}`), codeRelativePath: id });
const link = (source: string, target: string, count = 1): SpatialLink => ({ source, target, count, kind: "dependency" });

/** Three groups of several files, a pair, and two lone files: an archipelago with every kind of island. */
function archipelago(): { nodes: StartableNode[]; links: SpatialLink[] } {
  const nodes = ["a/hub.ts", "a/one.ts", "a/two.ts", "a/three.ts", "a/four.ts", "b/x.ts", "b/y.ts", "b/z.ts", "c/p.ts", "c/q.ts", "lone.ts", "other.ts"]
    .map((id, i) => file(id, i % 4));
  const links = [link("a/hub.ts", "a/one.ts", 3), link("a/hub.ts", "a/two.ts"), link("a/hub.ts", "a/three.ts", 2), link("a/three.ts", "a/four.ts"),
    link("b/x.ts", "b/y.ts"), link("b/y.ts", "b/z.ts"), link("c/p.ts", "c/q.ts")];
  return { nodes, links };
}

const pulls = (value: { kind?: string }): boolean => linkPulls(value, "connections");

/** The signed distance of a point beyond each of the hull's triangle planes, the largest of them; within the hull it is at most zero. */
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

describe("which groups are wrapped", () => {
  it("is every group the scope shows only by its seed, of two files or more, at the archipelago and beside a pin", () => {
    const { nodes, links } = archipelago();
    const start = spatialScope(nodes, links, startOf(nodes, links, "connections", pulls), startHops("connections", tuning.hops), pulls);
    expect(wrappedSeeds(start.groups)).toEqual([...start.groups].filter(([, files]) => files >= 2).map(([seed]) => seed).sort());
    expect(wrappedSeeds(start.groups)).toEqual(["a/hub.ts", "b/y.ts", "c/p.ts"]);
    // The scope names each group's files with its count: what a wrapper is drawn around.
    expect([...start.groupFiles.keys()].sort()).toEqual([...start.groups.keys()].sort());
    for (const [seed, files] of start.groupFiles) expect(files.length, seed).toBe(start.groups.get(seed));
    expect(start.groupFiles.get("a/hub.ts")).toEqual(["a/four.ts", "a/hub.ts", "a/one.ts", "a/three.ts", "a/two.ts"]);
    // Pinned, a group grown by its hops is no longer wrapped; the groups the hops do not reach stay wrapped, a lone file never is.
    const pinned = spatialScope(nodes, links, new Set(["a/hub.ts"]), 1, pulls);
    expect(wrappedSeeds(pinned.groups)).toEqual(["b/y.ts", "c/p.ts"]);
    expect(pinned.groups.get("lone.ts")).toBe(1);
    // At the default of zero hops (since 2026-11-27) a pinned seed stands for itself, its group not wrapped about it.
    expect(wrappedSeeds(spatialScope(nodes, links, new Set(["a/hub.ts"]), tuning.hops, pulls, { question: true }).groups)).toEqual(["b/y.ts", "c/p.ts"]);
  });
});

describe("which spheres wear a ring", () => {
  /**
   * A pinned file and its one hop, `app/util.ts`, which reaches a directory of two files beyond the hops (a shell), the only
   * such file of another directory (a lone file) and a document that cites it, every kind switched on: every source of a ring the shells left.
   */
  function picture(): { nodes: Array<StartableNode & { codeRelativePath: string }>; links: SpatialLink[] } {
    const nodes = ["app/main.ts", "app/util.ts", "lib/x/a.ts", "lib/x/b.ts", "solo/c.ts"].map(id => ({ ...file(id), codeRelativePath: id }));
    const doc = { ...file("related:docs/readme.md"), codeRelativePath: "docs/readme.md", archetype: "related-doc" };
    const links: SpatialLink[] = [link("app/main.ts", "app/util.ts"), link("app/util.ts", "lib/x/a.ts"), link("lib/x/a.ts", "lib/x/b.ts"),
      link("app/util.ts", "solo/c.ts"), { source: "related:docs/readme.md", target: "app/util.ts", count: 1, kind: "cited-by" }];
    return { nodes: [...nodes, doc], links };
  }
  const shown = (): { scope: ReturnType<typeof spatialScope>; held: ReturnType<typeof shellPicture> } => {
    const { nodes, links } = picture();
    const scope = spatialScope(nodes, links, new Set(["app/main.ts"]), 1, pulls);
    const held = shellPicture({ nodes, links: links.map(each => ({ source: String(each.source), target: String(each.target), kind: each.kind ?? "dependency", count: each.count, forward: each.count, backward: 0 })),
      shown: new Set(scope.hops.keys()), hidden: scope.hidden, depth: 2, popped: new Set(), beside: connectedNeighbours(nodes, links, pulls),
      bundles: each => pulls(each) && each.kind !== "cited-by" });
    return { scope, held };
  };

  it("is every sphere with connections left out when the wrappers are Off: the ring is that picture's only sign", () => {
    const { scope } = shown();
    // Off draws no shell, so the page reads the scope's own counts: the hop's file has a shell's files, a lone file and a document behind it.
    expect(scope.beyond.get("app/util.ts")).toBe(3);
    expect([...ringedSpheres(scope.beyond, "off")]).toEqual(["app/util.ts"]);
    expect([...ringedSpheres(new Map([["a.ts", 0]]), "off")], "a count of none is no ring").toEqual([]);
  });

  it("is none with any wrapper on, though a document beyond the hops is still left out (2026-11-18)", () => {
    const { held } = shown();
    // The shell holds two files and the lone file stands for itself; the document alone is left out, and its count stays
    // for the name's title. Until November 18 it drew a ring beside the membranes: the owner's two signs for one act.
    expect(held.shells.map(shell => shell.files)).toEqual([["lib/x/a.ts", "lib/x/b.ts"]]);
    expect(held.lone).toEqual(["solo/c.ts"]);
    expect([...held.beyond]).toEqual([["app/util.ts", 1]]);
    for (const look of GROUP_WRAPPERS.filter(each => each !== "off")) expect([...ringedSpheres(held.beyond, look)], look).toEqual([]);
  });
});

describe("a group's hull", () => {
  const { nodes } = archipelago();
  const padding = wrapperPadding(tuning);
  // A group's wrapper is drawn over the phantom packing of its files about its seed (2026-11-05), no longer a hidden layout.
  const shape = bodyShape("a/hub.ts", nodes.filter(node => node.id.startsWith("a/")), tuning, "a/hub.ts");
  const hull = wrapperHull(shape, padding);

  it("encloses every member's sphere with its padding", () => {
    for (const member of shape.members) {
      // A sphere lies within a convex hull when its centre is at least its radius inside every face's plane.
      expect(farthestBeyond(hull, member.x, member.y, member.z) + member.radius + padding, member.id).toBeLessThanOrEqual(1e-6);
    }
  });

  it("is a closed convex surface of at most 2V − 4 triangles, wound outward, with unit normals pointing out", () => {
    const vertices = hull.positions.length / 3, triangles = hull.triangles.length / 3;
    expect(vertices).toBeGreaterThanOrEqual(4);
    expect(triangles).toBeLessThanOrEqual(2 * vertices - 4);
    // A closed triangulated sphere has every edge in two triangles, once each way.
    const edges = new Map<string, number>();
    for (let i = 0; i < hull.triangles.length; i += 3) for (let k = 0; k < 3; k++) {
      const key = `${hull.triangles[i + k]}>${hull.triangles[i + (k + 1) % 3]}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    for (const [key, count] of edges) { const [a, b] = key.split(">"); expect(count, key).toBe(1); expect(edges.get(`${b}>${a}`), key).toBe(1); }
    let cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < hull.positions.length; i += 3) { cx += hull.positions[i]; cy += hull.positions[i + 1]; cz += hull.positions[i + 2]; }
    cx /= vertices; cy /= vertices; cz /= vertices;
    for (let i = 0; i < hull.positions.length; i += 3) {
      expect(Math.hypot(hull.normals[i], hull.normals[i + 1], hull.normals[i + 2])).toBeCloseTo(1, 9);
      expect(hull.normals[i] * (hull.positions[i] - cx) + hull.normals[i + 1] * (hull.positions[i + 1] - cy) + hull.normals[i + 2] * (hull.positions[i + 2] - cz)).toBeGreaterThan(0);
    }
    // The radius about the seed holds every vertex, and no more than the farthest.
    expect(Math.max(...Array.from({ length: vertices }, (_, i) => Math.hypot(hull.positions[3 * i], hull.positions[3 * i + 1], hull.positions[3 * i + 2])))).toBe(hull.radius);
  });

  it("is the same for the same shape", () => {
    expect(wrapperHull(shape, padding)).toEqual(hull);
  });

  it("is the hull of every member, though it is first taken over the outer ones alone", () => {
    // A body of 300 members, more than the first take: every member's padded sphere lies within the hull built.
    const many = Array.from({ length: 300 }, (_, i) => file(`m/${String(i).padStart(3, "0")}.ts`, i % 9));
    const body = bodyShape("m", many, tuning);
    const wrapped = wrapperHull(body, padding);
    for (const member of body.members) expect(farthestBeyond(wrapped, member.x, member.y, member.z) + member.radius + padding, member.id).toBeLessThanOrEqual(1e-6);
    // A shape whose outer members leave room inside still holds a member that reaches past the first take's hull.
    const lopsided: GroupShape = { seed: "o", members: [...Array.from({ length: 70 }, (_, i) => ({ id: `r${i}`, x: 40 * Math.cos(i), y: 40 * Math.sin(i), z: (i % 7) - 3, radius: 4 })),
      { id: "far", x: 0, y: 0, z: 30, radius: 2 }] };
    const held = wrapperHull(lopsided, 2);
    expect(farthestBeyond(held, 0, 0, 30) + 2 + 2).toBeLessThanOrEqual(1e-6);
  });

  it("wraps a lone pair, and a single sphere, whole", () => {
    const pair: GroupShape = { seed: "p", members: [{ id: "p", x: 0, y: 0, z: 0, radius: 4 }, { id: "q", x: 30, y: 0, z: 0, radius: 6 }] };
    const wrapped = wrapperHull(pair, 2);
    expect(farthestBeyond(wrapped, 0, 0, 0) + 6).toBeLessThanOrEqual(1e-6);
    expect(farthestBeyond(wrapped, 30, 0, 0) + 8).toBeLessThanOrEqual(1e-6);
    expect(wrapped.triangles.length / 3).toBeLessThanOrEqual(2 * wrapped.positions.length / 3 - 4);
    expect(() => wrapperHull(pair, -1)).toThrow(/padding/);
  });
});

describe("where a wire meets a skin (2026-11-27)", () => {
  /** A box from -4 to 4 along x and -1 to 1 along y and z, about `at`, its twelve triangles wound outward. */
  const box = (at = { x: 0, y: 0, z: 0 }): WrapperHull => {
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(bits => [bits & 1 ? 4 : -4, bits & 2 ? 1 : -1, bits & 4 ? 1 : -1]);
    const quads = [[0, 2, 6, 4], [1, 5, 7, 3], [0, 4, 5, 1], [2, 3, 7, 6], [0, 1, 3, 2], [4, 6, 7, 5]];
    const triangles: number[] = [];
    for (const [a, b, c, d] of quads) for (const [p, q, r] of [[a, b, c], [a, c, d]]) {
      // Wound outward: the face's normal points away from the box's middle.
      const u = [0, 1, 2].map(k => corners[q][k] - corners[p][k]), v = [0, 1, 2].map(k => corners[r][k] - corners[p][k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      triangles.push(...(n[0] * corners[p][0] + n[1] * corners[p][1] + n[2] * corners[p][2] > 0 ? [p, q, r] : [p, r, q]));
    }
    const positions = Float64Array.from(corners.flatMap(([x, y, z]) => [x + at.x, y + at.y, z + at.z]));
    return { seed: "box", positions, normals: new Float64Array(positions.length), triangles: Uint32Array.from(triangles), radius: Math.hypot(4, 1, 1) };
  };

  it("is where the ray from the centre leaves the hull, short of the sphere that holds it where the hull is narrow", () => {
    const hull = box();
    expect(hullExit(hull, 1, 0, 0)).toBeCloseTo(4, 9);
    expect(hullExit(hull, 0, -3, 0)).toBeCloseTo(1, 9);
    expect(hullExit(hull, 0, 0, 0.5)).toBeCloseTo(1, 9);
    // Along the diagonal of x and y the ray meets the face y = 1 first, at x = 1.
    expect(hullExit(hull, 1, 1, 0)).toBeCloseTo(Math.SQRT2, 9);
    // The holding sphere stands a little beyond the skin along the long axis, and over four times as far across it.
    expect(hull.radius / hullExit(hull, 0, 1, 0)!).toBeGreaterThan(4);
  });

  it("is unknown for no direction, or when the centre stands outside the hull", () => {
    expect(hullExit(box(), 0, 0, 0)).toBeUndefined();
    expect(hullExit(box({ x: 10, y: 0, z: 0 }), 1, 0, 0)).toBeUndefined();
  });

  it("lies on the skin of a body's own hull, never outside it, along every direction", () => {
    const shape: GroupShape = { seed: "p", members: [{ id: "p", x: -12, y: 0, z: 0, radius: 4 }, { id: "q", x: 14, y: 3, z: -2, radius: 6 }, { id: "r", x: 1, y: 9, z: 4, radius: 3 }] };
    const hull = wrapperHull(shape, 2);
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0.3, -0.7, 0.2], [-0.5, 0.5, -0.5]]) {
      const t = hullExit(hull, dx, dy, dz)!, length = Math.hypot(dx, dy, dz);
      const point = [dx / length * t, dy / length * t, dz / length * t];
      // On the skin: inside or on every face's plane, and on one of them.
      let nearest = Infinity;
      for (let i = 0; i < hull.triangles.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map(k => 3 * hull.triangles[i + k]);
        const u = [0, 1, 2].map(k => hull.positions[b + k] - hull.positions[a + k]), v = [0, 1, 2].map(k => hull.positions[c + k] - hull.positions[a + k]);
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], norm = Math.hypot(n[0], n[1], n[2]);
        if (!norm) continue;
        const above = (n[0] * (point[0] - hull.positions[a]) + n[1] * (point[1] - hull.positions[a + 1]) + n[2] * (point[2] - hull.positions[a + 2])) / norm;
        expect(above, `${[dx, dy, dz]}`).toBeLessThanOrEqual(1e-6);
        nearest = Math.min(nearest, Math.abs(above));
      }
      expect(nearest, `${[dx, dy, dz]}`).toBeLessThan(1e-6);
      expect(t).toBeLessThanOrEqual(hull.radius + 1e-9);
    }
  });
});

describe("the merged wrappers", () => {
  const { nodes, links } = archipelago();
  const padding = wrapperPadding(tuning);
  const start = spatialScope(nodes, links, startOf(nodes, links, "connections", pulls), startHops("connections", tuning.hops), pulls);
  const seeds = wrappedSeeds(start.groups);
  const groupOf = (seed: string): StartableNode[] => nodes.filter(node => node.id.split("/")[0] === seed.split("/")[0]);
  const hulls = new Map(seeds.map(seed => [seed, wrapperHull(bodyShape(seed, groupOf(seed), tuning, seed), padding)]));
  const centres = new Map(seeds.map((seed, i) => [seed, { x: 400 * i, y: -50 * i, z: 10 }]));
  const geometry = mergeWrappers(seeds, seed => hulls.get(seed), seed => centres.get(seed));

  it("holds one group per wrapped seed, each vertex carrying its group, each hull centred on its seed's live position", () => {
    expect(geometry.ranges.map(range => range.seed)).toEqual(seeds);
    for (const range of geometry.ranges) {
      const hull = hulls.get(range.seed)!, centre = centres.get(range.seed)!;
      expect(range.vertexCount).toBe(hull.positions.length / 3);
      for (let v = range.vertexStart; v < range.vertexStart + range.vertexCount; v++) {
        expect(geometry.groups[v]).toBe(range.group);
        const from = 3 * (v - range.vertexStart);
        expect(geometry.positions[3 * v]).toBeCloseTo(centre.x + hull.positions[from], 3);
        expect(geometry.positions[3 * v + 2]).toBeCloseTo(centre.z + hull.positions[from + 2], 3);
        expect(geometry.local[3 * v]).toBeCloseTo(hull.positions[from] / hull.radius, 5);
        expect(Math.hypot(geometry.local[3 * v], geometry.local[3 * v + 1], geometry.local[3 * v + 2])).toBeLessThanOrEqual(1 + 1e-6);
      }
      for (let i = range.indexStart; i < range.indexStart + range.indexCount; i++) {
        expect(geometry.indices[i]).toBeGreaterThanOrEqual(range.vertexStart);
        expect(geometry.indices[i]).toBeLessThan(range.vertexStart + range.vertexCount);
      }
    }
    const triangles = geometry.indices.length / 3, vertices = geometry.positions.length / 3;
    expect(triangles).toBeLessThanOrEqual(2 * vertices - 4 * seeds.length);
  });

  it("is the same for the same groups and positions, and leaves out a seed with no hull or no position yet", () => {
    expect(mergeWrappers(seeds, seed => hulls.get(seed), seed => centres.get(seed))).toEqual(geometry);
    const partial = mergeWrappers(seeds, seed => seed === seeds[0] ? undefined : hulls.get(seed), seed => seed === seeds[2] ? { x: NaN, y: 0, z: 0 } : centres.get(seed));
    expect(partial.ranges.map(range => range.seed)).toEqual([seeds[1]]);
    expect(partial.ranges[0].group).toBe(0);
  });

  it("grows a bursting hull about its seed", () => {
    const grown = mergeWrappers(seeds, seed => hulls.get(seed), seed => centres.get(seed), seed => seed === seeds[1] ? 1.1 : 1);
    expect(grown.ranges[1].radius).toBeCloseTo(hulls.get(seeds[1])!.radius * 1.1, 6);
    const v = grown.ranges[1].vertexStart, centre = centres.get(seeds[1])!;
    expect(grown.positions[3 * v] - centre.x).toBeCloseTo(1.1 * (geometry.positions[3 * v] - centre.x), 2);
  });

  it("is picked where a ray meets it, nearest first, and missed beside it", () => {
    const [first, second] = geometry.ranges;
    // Looking down the x axis from far off: the first wrapper is met before the second, which lies beyond it on no common line.
    const ray = { x: first.centre.x - 2000, y: first.centre.y, z: first.centre.z };
    const hit = wrapperAt(geometry, ray, { x: 1, y: 0, z: 0 });
    expect(hit?.seed).toBe(first.seed);
    expect(hit!.distance).toBeGreaterThan(2000 - first.radius);
    expect(hit!.distance).toBeLessThan(2000);
    expect(wrapperAt(geometry, ray, { x: 1, y: 0, z: 0 }, seed => seed === first.seed)?.seed).not.toBe(first.seed);
    expect(wrapperAt(geometry, { x: second.centre.x, y: second.centre.y + 5000, z: second.centre.z }, { x: 0, y: -1, z: 0 })?.seed).toBe(second.seed);
    expect(wrapperAt(geometry, { x: 0, y: 99999, z: 0 }, { x: 1, y: 0, z: 0 })).toBeNull();
    // From inside a wrapper the ray meets its far side.
    expect(wrapperAt(geometry, first.centre, { x: 0, y: 0, z: 1 })?.seed).toBe(first.seed);
  });
});

describe("a burst", () => {
  it("runs from nothing to whole over its duration, and is whole at once under reduced motion", () => {
    expect(burstProgress(0, 250, false)).toBe(0);
    expect(burstProgress(125, 250, false)).toBeGreaterThan(0.5);
    expect(burstProgress(250, 250, false)).toBe(1);
    expect(burstProgress(900, 250, false)).toBe(1);
    expect(burstProgress(0, 250, true)).toBe(1);
  });
});

it("pads by the size of a file with no symbols", () => {
  expect(wrapperPadding(tuning)).toBe(1.5 * spatialNodeRadius(file("x"), { ...tuning, symbolScale: 0 }));
});
