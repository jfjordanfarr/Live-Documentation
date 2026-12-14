import { describe, expect, it } from "vitest";

import { getDefaultTuning } from "../persistence/local-storage";
import { linkPulls, spatialNodeRadius, type SpatialLink } from "./forceGraphLayout";
import { connectedNeighbours, defaultHops, spatialScope, startHops, startOf, type StartableNode } from "./forceGraphScope";
import { bodyShape, shellPicture, type BodyFlowEdge } from "./forceGraphShells";
import { burstProgress, computeKindWeights, GROUP_WRAPPERS, hullExit, mergeWrappers, ringedSpheres, unitChamberSdf, wrappedSeeds, wrapperAt, wrapperHull, wrapperPadding, type GroupShape,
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

const pulls = (value: { kind?: string }): boolean => linkPulls(value, "flow");

/** Verify a point `(x, y, z)` lies strictly inside closed surface `hull` via odd ray-crossing parity AND clears every vertex by `radius`. */
function enclosesSphere(hull: WrapperHull, cx: number, cy: number, cz: number, radius: number): { inside: boolean; minClearance: number } {
  const p = hull.positions;
  let minClearance = Infinity;
  for (let i = 0; i < p.length; i += 3) {
    const d = Math.hypot(p[i] - cx, p[i + 1] - cy, p[i + 2] - cz) - radius;
    if (d < minClearance) minClearance = d;
  }
  // Cast a slightly tilted ray from `(cx, cy, cz)` to avoid grazing grid-aligned edges; odd crossings => strictly inside.
  const dx = 0.8731, dy = 0.3917, dz = 0.2903;
  let crossings = 0;
  for (let i = 0; i < hull.triangles.length; i += 3) {
    const a = 3 * hull.triangles[i], b = 3 * hull.triangles[i + 1], c = 3 * hull.triangles[i + 2];
    const e1x = p[b] - p[a], e1y = p[b + 1] - p[a + 1], e1z = p[b + 2] - p[a + 2];
    const e2x = p[c] - p[a], e2y = p[c + 1] - p[a + 1], e2z = p[c + 2] - p[a + 2];
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det;
    const tx = cx - p[a], ty = cy - p[a + 1], tz = cz - p[a + 2];
    const u = (tx * px + ty * py + tz * pz) * inv;
    if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inv;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
    if (t > 0) crossings++;
  }
  return { inside: crossings % 2 === 1, minClearance };
}

describe("which groups are wrapped", () => {
  it("is every group the scope shows only by its seed, of two files or more, at the archipelago and beside a pin", () => {
    const { nodes, links } = archipelago();
    const start = spatialScope(nodes, links, startOf(nodes, links, "flow", pulls), startHops("flow"), pulls);
    expect(wrappedSeeds(start.groups)).toEqual([...start.groups].filter(([, files]) => files >= 2).map(([seed]) => seed).sort());
    expect(wrappedSeeds(start.groups)).toEqual(["a/hub.ts", "b/y.ts", "c/p.ts"]);
    expect([...start.groupFiles.keys()].sort()).toEqual([...start.groups.keys()].sort());
    for (const [seed, files] of start.groupFiles) expect(files.length, seed).toBe(start.groups.get(seed));
    expect(start.groupFiles.get("a/hub.ts")).toEqual(["a/four.ts", "a/hub.ts", "a/one.ts", "a/three.ts", "a/two.ts"]);
    const pinned = spatialScope(nodes, links, new Set(["a/hub.ts"]), 1, pulls);
    expect(wrappedSeeds(pinned.groups)).toEqual(["b/y.ts", "c/p.ts"]);
    expect(pinned.groups.get("lone.ts")).toBe(1);
    expect(wrappedSeeds(spatialScope(nodes, links, new Set(["a/hub.ts"]), defaultHops("flow", tuning.groupWrappers), pulls, { question: true }).groups)).toEqual(["b/y.ts", "c/p.ts"]);
  });
});

describe("which spheres wear a ring", () => {
  function picture(): { nodes: Array<StartableNode & { codeRelativePath: string }>; links: SpatialLink[] } {
    const nodes = ["app/main.ts", "app/util.ts", "lib/x/a.ts", "lib/x/b.ts", "solo/c.ts"].map(id => ({ ...file(id), codeRelativePath: id }));
    const doc = { ...file("related:docs/readme.md"), codeRelativePath: "docs/readme.md", archetype: "related-doc" };
    const links: SpatialLink[] = [link("app/main.ts", "app/util.ts"), link("app/util.ts", "lib/x/a.ts"), link("app/util.ts", "lib/x/b.ts"),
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
    expect(scope.beyond.get("app/util.ts")).toBe(4);
    expect([...ringedSpheres(scope.beyond, "off")]).toEqual(["app/util.ts"]);
    expect([...ringedSpheres(new Map([["a.ts", 0]]), "off")], "a count of none is no ring").toEqual([]);
  });

  it("is none with Skin on, though a document beyond the hops is still left out (2026-11-18)", () => {
    const { held } = shown();
    expect(held.shells.map(shell => shell.files)).toEqual([["lib/x/a.ts", "lib/x/b.ts"]]);
    expect(held.lone).toEqual(["solo/c.ts"]);
    expect([...held.beyond]).toEqual([["app/util.ts", 1]]);
    expect(GROUP_WRAPPERS).toEqual(["off", "skin"]);
    for (const look of GROUP_WRAPPERS.filter(each => each !== "off")) expect([...ringedSpheres(held.beyond, look)], look).toEqual([]);
  });
});

describe("a group's concave electron-density SDF hull (2026-12-14)", () => {
  const { nodes } = archipelago();
  const padding = wrapperPadding(tuning);
  const shape = bodyShape("a/hub.ts", nodes.filter(node => node.id.startsWith("a/")), tuning, "a/hub.ts");
  const hull = wrapperHull(shape, padding);

  it("strictly encloses every member's sphere with zero clipping", () => {
    for (const member of shape.members) {
      const check = enclosesSphere(hull, member.x, member.y, member.z, member.radius);
      expect(check.inside, `${member.id} stands strictly inside the concave SDF skin`).toBe(true);
      expect(check.minClearance, `${member.id} clears the skin surface`).toBeGreaterThan(0);
      expect(Math.hypot(member.x, member.y, member.z) + member.radius, `${member.id} fits inside hull.radius`).toBeLessThanOrEqual(hull.radius + 1e-3);
    }
  });

  it("is a closed manifold surface with outward-wound triangles and unit analytic normals", () => {
    const vertices = hull.positions.length / 3, triangles = hull.triangles.length / 3;
    expect(vertices).toBeGreaterThan(30);
    expect(triangles).toBeGreaterThan(60);
    // Every directed edge has an exact opposite partner (closed watertight manifold).
    const edges = new Map<string, number>();
    for (let i = 0; i < hull.triangles.length; i += 3) for (let k = 0; k < 3; k++) {
      const key = `${hull.triangles[i + k]}>${hull.triangles[i + (k + 1) % 3]}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    for (const [key, count] of edges) {
      const [a, b] = key.split(">");
      expect(count, key).toBe(1);
      expect(edges.get(`${b}>${a}`), key).toBe(1);
    }
    for (let i = 0; i < hull.positions.length; i += 3) {
      expect(Math.hypot(hull.normals[i], hull.normals[i + 1], hull.normals[i + 2])).toBeCloseTo(1, 4);
    }
    // Every triangle's geometric winding aligns with its outward analytic normals.
    let outward = 0;
    for (let i = 0; i < hull.triangles.length; i += 3) {
      const a = 3 * hull.triangles[i], b = 3 * hull.triangles[i + 1], c = 3 * hull.triangles[i + 2];
      const ux = hull.positions[b] - hull.positions[a], uy = hull.positions[b + 1] - hull.positions[a + 1], uz = hull.positions[b + 2] - hull.positions[a + 2];
      const vx = hull.positions[c] - hull.positions[a], vy = hull.positions[c + 1] - hull.positions[a + 1], vz = hull.positions[c + 2] - hull.positions[a + 2];
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
      const nx = hull.normals[a] + hull.normals[b] + hull.normals[c];
      const ny = hull.normals[a + 1] + hull.normals[b + 1] + hull.normals[c + 1];
      const nz = hull.normals[a + 2] + hull.normals[b + 2] + hull.normals[c + 2];
      if (fx * nx + fy * ny + fz * nz > 0) outward++;
    }
    expect(outward).toBe(triangles);
    expect(Math.max(...Array.from({ length: vertices }, (_, i) => Math.hypot(hull.positions[3 * i], hull.positions[3 * i + 1], hull.positions[3 * i + 2])))).toBe(hull.radius);
  });

  it("caches and returns the exact same hull for the same shape and padding", () => {
    expect(wrapperHull(shape, padding)).toBe(hull);
  });

  it("encloses every protruding member on huge flat or lopsided bodies via directional extrema preservation", () => {
    const many = Array.from({ length: 300 }, (_, i) => file(`m/${String(i).padStart(3, "0")}.ts`, i % 9));
    const body = bodyShape("m", many, tuning);
    const wrapped = wrapperHull(body, padding);
    expect(wrapped.radius).toBeGreaterThan(0);
    for (const member of body.members) {
      expect(Math.hypot(member.x, member.y, member.z) + member.radius, member.id).toBeLessThanOrEqual(wrapped.radius + 1e-3);
    }
    // A lopsided ring of 70 spheres plus 1 far Z protrusion at rank > 64 still strictly encloses the Z protrusion.
    const lopsided: GroupShape = {
      seed: "o",
      members: [
        ...Array.from({ length: 70 }, (_, i) => ({ id: `r${i}`, x: 40 * Math.cos(i), y: 40 * Math.sin(i), z: (i % 7) - 3, radius: 4 })),
        { id: "far", x: 0, y: 0, z: 30, radius: 2 }
      ]
    };
    const held = wrapperHull(lopsided, 2);
    const check = enclosesSphere(held, 0, 0, 30, 2);
    expect(check.inside, "far Z protrusion is strictly enclosed").toBe(true);
    expect(check.minClearance).toBeGreaterThan(0);
  });

  it("wraps a lone pair and a single sphere whole, sculpting a true concave waist on a separated pair", () => {
    const pair: GroupShape = { seed: "p", members: [{ id: "p", x: -24, y: 0, z: 0, radius: 5 }, { id: "q", x: 24, y: 0, z: 0, radius: 5 }] };
    const wrapped = wrapperHull(pair, 3);
    expect(enclosesSphere(wrapped, -24, 0, 0, 5).inside).toBe(true);
    expect(enclosesSphere(wrapped, 24, 0, 0, 5).inside).toBe(true);
    // Concavity counterfactual: a convex hull around (-24,0,0) and (24,0,0) with r=8 has midpoint waist >= 8;
    // our concave SDF pinches cleanly inward at x=0 relative to the sphere ends, and hullExit lands on the waist.
    const waist = hullExit(wrapped, 0, 1, 0)!;
    const endReach = hullExit(wrapped, 1, 0, 0)!;
    expect(waist).toBeGreaterThan(0);
    expect(endReach).toBeGreaterThan(waist * 2);

    const single: GroupShape = { seed: "s", members: [{ id: "s", x: 0, y: 0, z: 0, radius: 6 }] };
    const singleHull = wrapperHull(single, 2);
    expect(enclosesSphere(singleHull, 0, 0, 0, 6).inside).toBe(true);
    expect(() => wrapperHull(pair, -1)).toThrow(/padding/);
  });

  it("uses 2-stage component-aware Flow packing to separate disconnected sub-components cleanly inside one collapsed body", () => {
    const compFiles = [
      file("p/a1.ts"), file("p/a2.ts"), file("p/a3.ts"),
      file("p/b1.ts"), file("p/b2.ts"), file("p/b3.ts")
    ];
    const flowEdges: BodyFlowEdge[] = [
      { source: "p/a1.ts", target: "p/a2.ts", count: 6 },
      { source: "p/a2.ts", target: "p/a3.ts", count: 4 },
      { source: "p/b1.ts", target: "p/b2.ts", count: 5 },
      { source: "p/b2.ts", target: "p/b3.ts", count: 3 }
    ];
    const shaped = bodyShape("shell:p", compFiles, tuning, undefined, "p", undefined, flowEdges);
    expect(shaped.outlineEdges?.length).toBe(4);
    const byId = new Map(shaped.members.map(m => [m.id, m]));
    const meanPos = (ids: string[]) => ({
      x: ids.reduce((s, id) => s + byId.get(id)!.x, 0) / ids.length,
      y: ids.reduce((s, id) => s + byId.get(id)!.y, 0) / ids.length,
      z: ids.reduce((s, id) => s + byId.get(id)!.z, 0) / ids.length
    });
    const cA = meanPos(["p/a1.ts", "p/a2.ts", "p/a3.ts"]);
    const cB = meanPos(["p/b1.ts", "p/b2.ts", "p/b3.ts"]);
    const centroidDist = Math.hypot(cA.x - cB.x, cA.y - cB.y, cA.z - cB.z);
    // Intra-component distances are strictly tighter than cross-component separation.
    const maxIntraA = Math.max(...["p/a1.ts", "p/a2.ts", "p/a3.ts"].map(id => Math.hypot(byId.get(id)!.x - cA.x, byId.get(id)!.y - cA.y, byId.get(id)!.z - cA.z)));
    expect(centroidDist).toBeGreaterThan(maxIntraA * 1.3);
    // Baked concave hull encloses all 6 members cleanly.
    const baked = wrapperHull(shaped, shaped.margin ?? 4);
    for (const m of shaped.members) expect(enclosesSphere(baked, m.x, m.y, m.z, m.radius).inside).toBe(true);
  });
});

describe("where a wire meets a concave skin (2026-11-27; concave 2026-12-14)", () => {
  /** A box from -4 to 4 along x and -1 to 1 along y and z, about `at`, its twelve triangles wound outward. */
  const box = (at = { x: 0, y: 0, z: 0 }): WrapperHull => {
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(bits => [bits & 1 ? 4 : -4, bits & 2 ? 1 : -1, bits & 4 ? 1 : -1]);
    const quads = [[0, 2, 6, 4], [1, 5, 7, 3], [0, 4, 5, 1], [2, 3, 7, 6], [0, 1, 3, 2], [4, 6, 7, 5]];
    const triangles: number[] = [];
    for (const [a, b, c, d] of quads) for (const [p, q, r] of [[a, b, c], [a, c, d]]) {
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
    expect(hullExit(hull, 1, 1, 0)).toBeCloseTo(Math.SQRT2, 9);
    expect(hull.radius / hullExit(hull, 0, 1, 0)!).toBeGreaterThan(4);
  });

  it("is unknown for no direction, or when the centre stands outside the hull", () => {
    expect(hullExit(box(), 0, 0, 0)).toBeUndefined();
    expect(hullExit(box({ x: 10, y: 0, z: 0 }), 1, 0, 0)).toBeUndefined();
  });

  it("lands strictly on the outer triangle surface of a concave SDF hull, shorter than the holding sphere at a waist", () => {
    const planeDistAt = (hull: WrapperHull, dx: number, dy: number, dz: number, t: number): number => {
      const length = Math.hypot(dx, dy, dz);
      const px = dx / length * t, py = dy / length * t, pz = dz / length * t;
      let minPlaneDist = Infinity;
      for (let i = 0; i < hull.triangles.length; i += 3) {
        const a = 3 * hull.triangles[i], b = 3 * hull.triangles[i + 1], c = 3 * hull.triangles[i + 2];
        const ux = hull.positions[b] - hull.positions[a], uy = hull.positions[b + 1] - hull.positions[a + 1], uz = hull.positions[b + 2] - hull.positions[a + 2];
        const vx = hull.positions[c] - hull.positions[a], vy = hull.positions[c + 1] - hull.positions[a + 1], vz = hull.positions[c + 2] - hull.positions[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const norm = Math.hypot(nx, ny, nz);
        if (!norm) continue;
        const dist = Math.abs(nx * (px - hull.positions[a]) + ny * (py - hull.positions[a + 1]) + nz * (pz - hull.positions[a + 2])) / norm;
        if (dist < minPlaneDist) minPlaneDist = dist;
      }
      return minPlaneDist;
    };
    // 1. Centered dumbbell whose waist wraps the origin: every direction strikes a surface triangle and the waist is narrower than hull.radius.
    const dumbbell = wrapperHull({
      seed: "d",
      members: [
        { id: "d1", x: -18, y: 0, z: 0, radius: 6 },
        { id: "d2", x: 18, y: 0, z: 0, radius: 6 }
      ]
    }, 2);
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0.3, -0.7, 0.2], [-0.5, 0.5, -0.5]]) {
      const t = hullExit(dumbbell, dx, dy, dz)!;
      expect(t, `${[dx, dy, dz]} hits dumbbell skin`).toBeGreaterThan(0);
      expect(t).toBeLessThanOrEqual(dumbbell.radius + 1e-6);
      expect(planeDistAt(dumbbell, dx, dy, dz, t), `${[dx, dy, dz]}`).toBeLessThan(1e-5);
    }
    expect(hullExit(dumbbell, 0, 1, 0)!).toBeLessThan(dumbbell.radius * 0.5);

    // 2. Concave V-arch whose origin sits in the notch below the arch:
    //    - Looking downward along (0, -1, 0), the underside sits in +Y, so the signed exit is negative and lands flush on the underside.
    //    - Looking along (0, 0, 1), the line passes through open air under the arch, so hullExit truthfully returns undefined.
    const arch = wrapperHull({
      seed: "p",
      members: [
        { id: "p", x: -24, y: 0, z: 0, radius: 5 },
        { id: "q", x: 24, y: 4, z: -2, radius: 6 },
        { id: "r", x: 0, y: 20, z: 4, radius: 4 }
      ]
    }, 2);
    const notchHit = hullExit(arch, 0, -1, 0)!;
    expect(notchHit).toBeLessThan(0);
    expect(planeDistAt(arch, 0, -1, 0, notchHit)).toBeLessThan(1e-5);
    expect(hullExit(arch, 0, 0, 1)).toBeUndefined();
  });
});

describe("the merged local-space wrappers and local-frame picking", () => {
  const { nodes, links } = archipelago();
  const padding = wrapperPadding(tuning);
  const start = spatialScope(nodes, links, startOf(nodes, links, "flow", pulls), startHops("flow"), pulls);
  const seeds = wrappedSeeds(start.groups);
  const groupOf = (seed: string): StartableNode[] => nodes.filter(node => node.id.split("/")[0] === seed.split("/")[0]);
  const hulls = new Map(seeds.map(seed => [seed, wrapperHull(bodyShape(seed, groupOf(seed), tuning, seed), padding)]));
  const centres = new Map(seeds.map((seed, i) => [seed, { x: 400 * i, y: -50 * i, z: 10 }]));
  const geometry = mergeWrappers(seeds, seed => hulls.get(seed), seed => centres.get(seed));

  it("holds local-space vertices per group paired with live range centre and scale", () => {
    expect(geometry.ranges.map(range => range.seed)).toEqual(seeds);
    for (const range of geometry.ranges) {
      const hull = hulls.get(range.seed)!, centre = centres.get(range.seed)!;
      expect(range.vertexCount).toBe(hull.positions.length / 3);
      expect(range.centre).toEqual(centre);
      expect(range.scale).toBe(1);
      for (let v = range.vertexStart; v < range.vertexStart + range.vertexCount; v++) {
        expect(geometry.groups[v]).toBe(range.group);
        const from = 3 * (v - range.vertexStart);
        expect(geometry.positions[3 * v]).toBeCloseTo(hull.positions[from], 4);
        expect(geometry.positions[3 * v + 2]).toBeCloseTo(hull.positions[from + 2], 4);
      }
      for (let i = range.indexStart; i < range.indexStart + range.indexCount; i++) {
        expect(geometry.indices[i]).toBeGreaterThanOrEqual(range.vertexStart);
        expect(geometry.indices[i]).toBeLessThan(range.vertexStart + range.vertexCount);
      }
    }
  });

  it("is the same for the same groups and positions, and leaves out a seed with no hull or no position yet", () => {
    expect(mergeWrappers(seeds, seed => hulls.get(seed), seed => centres.get(seed))).toEqual(geometry);
    const partial = mergeWrappers(seeds, seed => seed === seeds[0] ? undefined : hulls.get(seed), seed => seed === seeds[2] ? { x: NaN, y: 0, z: 0 } : centres.get(seed));
    expect(partial.ranges.map(range => range.seed)).toEqual([seeds[1]]);
    expect(partial.ranges[0].group).toBe(0);
  });

  it("records scale on a bursting range without mutating local vertex positions", () => {
    const grown = mergeWrappers(seeds, seed => hulls.get(seed), seed => centres.get(seed), seed => seed === seeds[1] ? 1.1 : 1);
    expect(grown.ranges[1].scale).toBe(1.1);
    expect(grown.ranges[1].radius).toBeCloseTo(hulls.get(seeds[1])!.radius * 1.1, 6);
    const v = grown.ranges[1].vertexStart;
    expect(grown.positions[3 * v]).toBeCloseTo(geometry.positions[3 * v], 5);
  });

  it("is picked in world space via each range's local (centre, scale) transform, nearest first, and missed beside it", () => {
    const [first, second] = geometry.ranges;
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
    // Scaled wrapper picks at its grown radius cleanly.
    const grown = mergeWrappers(seeds, seed => hulls.get(seed), seed => centres.get(seed), seed => seed === first.seed ? 1.5 : 1);
    const scaledHit = wrapperAt(grown, ray, { x: 1, y: 0, z: 0 })!;
    expect(scaledHit.seed).toBe(first.seed);
    expect(scaledHit.distance).toBeLessThan(hit!.distance);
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

describe("3D spatially localized veiled leaf kind weights and unit SDF chamber fallback", () => {
  it("separates a 50/50 split code+test leaf into distinct opposing lobes rather than averaging to muddy gray", () => {
    const unit = unitChamberSdf();
    expect(unit.radius).toBe(1);
    expect(unit.indices.length).toBeGreaterThan(100);
    expect(unit.positions.length).toBe(unit.normals.length);
    const weights = computeKindWeights(unit.positions, 1, {
      archetypes: { implementation: 2, test: 2 },
      total: 4,
      dots: [
        { x: -0.65, y: 0, z: 0, r: 0.2, archetype: "implementation" },
        { x: -0.55, y: 0.15, z: 0, r: 0.2, archetype: "implementation" },
        { x: 0.65, y: 0, z: 0, r: 0.2, archetype: "test" },
        { x: 0.55, y: -0.15, z: 0, r: 0.2, archetype: "test" }
      ]
    });
    let leftImpl = 0, leftN = 0, rightTest = 0, rightN = 0;
    for (let v = 0; v < unit.positions.length / 3; v++) {
      const sum = weights[4 * v] + weights[4 * v + 1] + weights[4 * v + 2] + weights[4 * v + 3];
      expect(sum).toBeCloseTo(1, 5);
      if (unit.positions[3 * v] < -0.6) { leftImpl += weights[4 * v]; leftN++; }
      if (unit.positions[3 * v] > 0.6) { rightTest += weights[4 * v + 1]; rightN++; }
    }
    expect(leftImpl / Math.max(1, leftN)).toBeGreaterThan(0.85);
    expect(rightTest / Math.max(1, rightN)).toBeGreaterThan(0.85);
  });
});
