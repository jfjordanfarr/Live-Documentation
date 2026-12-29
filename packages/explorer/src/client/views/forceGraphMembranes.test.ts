import { Mesh, PerspectiveCamera, Raycaster, Scene, ShaderMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { GRAPHITE_VIVID, groundKey, PALETTES, PAPER } from "../palette";
import { createSpatialLightingUniforms } from "./forceGraphLighting";
import {
  bakeBodySdf,
  buildMembraneGeometry,
  collectMembraneGroups,
  createSpatialMembranes,
  groupFieldParams,
  MAX_MEMBRANE_GROUPS,
  MAX_MEMBRANE_VERTICES,
  membranePaletteTokens,
  openMembranePads,
  outerSkinFillScale,
  projectedSphereAreaFraction,
  type MembraneCollectNode,
  type MembraneGroup
} from "./forceGraphMembranes";

describe("3D electron-density membranes (2026-12-14)", () => {
  it("extracts outward-wound Surface Nets triangles with outward analytic normals and full sphere containment", () => {
    const dumbbell: MembraneGroup = {
      id: "flow:dumbbell",
      nodes: [
        { id: "a", x: -24, y: 0, z: 0, radius: 7 },
        { id: "b", x: 24, y: 0, z: 0, radius: 7 }
      ],
      edges: [{ a: 0, b: 1, refCount: 2 }],
      alphaMemberIds: ["a", "b"]
    };

    const built = buildMembraneGeometry([dumbbell], 28);
    expect(built.ranges).toHaveLength(1);
    const vCount = built.positions.length / 3;
    const tCount = built.indices.length / 3;
    expect(vCount).toBeGreaterThan(200);
    expect(tCount).toBeGreaterThan(400);

    // 1. Every analytic normal is unit length and points strictly outward from the dumbbell spine [-24..24, 0, 0].
    for (let v = 0; v < vCount; v++) {
      const px = built.positions[v * 3];
      const py = built.positions[v * 3 + 1];
      const pz = built.positions[v * 3 + 2];
      const nx = built.normals[v * 3];
      const ny = built.normals[v * 3 + 1];
      const nz = built.normals[v * 3 + 2];
      expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 3);

      const spineX = Math.max(-24, Math.min(24, px));
      const outDot = (px - spineX) * nx + py * ny + pz * nz;
      expect(outDot, `vertex ${v} analytic normal points outward`).toBeGreaterThan(0);

      // 2. Every surface vertex clears both enclosed sphere radii (zero clipping into spheres).
      expect(Math.hypot(px + 24, py, pz)).toBeGreaterThan(7);
      expect(Math.hypot(px - 24, py, pz)).toBeGreaterThan(7);
    }

    // 3. Every triangle's geometric winding `(v1 - v0) x (v2 - v0)` matches outward analytic normals (`gl_FrontFacing` outward).
    let outwardTriangles = 0;
    for (let t = 0; t < tCount; t++) {
      const i0 = built.indices[t * 3] * 3;
      const i1 = built.indices[t * 3 + 1] * 3;
      const i2 = built.indices[t * 3 + 2] * 3;
      const e1x = built.positions[i1] - built.positions[i0];
      const e1y = built.positions[i1 + 1] - built.positions[i0 + 1];
      const e1z = built.positions[i1 + 2] - built.positions[i0 + 2];
      const e2x = built.positions[i2] - built.positions[i0];
      const e2y = built.positions[i2 + 1] - built.positions[i0 + 1];
      const e2z = built.positions[i2 + 2] - built.positions[i0 + 2];
      const fx = e1y * e2z - e1z * e2y;
      const fy = e1z * e2x - e1x * e2z;
      const fz = e1x * e2y - e1y * e2x;
      const avgNx = built.normals[i0] + built.normals[i1] + built.normals[i2];
      const avgNy = built.normals[i0 + 1] + built.normals[i1 + 1] + built.normals[i2 + 1];
      const avgNz = built.normals[i0 + 2] + built.normals[i1 + 2] + built.normals[i2 + 2];
      if (fx * avgNx + fy * avgNy + fz * avgNz > 0) outwardTriangles++;
    }
    expect(outwardTriangles).toBe(tCount);
  });

  it("keeps disconnected groups in strictly separate AABB meshes even when placed close together", () => {
    const groupA: MembraneGroup = {
      id: "flow:depot",
      nodes: [
        { id: "d1", x: -12, y: 0, z: 0, radius: 5 },
        { id: "d2", x: -12, y: 18, z: 0, radius: 5 }
      ],
      edges: [{ a: 0, b: 1 }],
      alphaMemberIds: ["d1", "d2"]
    };
    const groupB: MembraneGroup = {
      id: "flow:rosetta",
      nodes: [
        { id: "r1", x: 12, y: 0, z: 0, radius: 5 },
        { id: "r2", x: 12, y: 18, z: 0, radius: 5 }
      ],
      edges: [{ a: 0, b: 1 }],
      alphaMemberIds: ["r1", "r2"]
    };

    const built = buildMembraneGeometry([groupA, groupB], 24);
    expect(built.ranges).toHaveLength(2);
    const [rA, rB] = built.ranges;

    // Zero shared vertices or triangles across the two groups, and group indices stay strictly separated.
    for (let i = rA.indexStart; i < rA.indexStart + rA.indexCount; i++) {
      const v = built.indices[i];
      expect(v).toBeGreaterThanOrEqual(rA.vertexStart);
      expect(v).toBeLessThan(rA.vertexStart + rA.vertexCount);
      expect(built.groups[v]).toBe(0);
    }
    for (let i = rB.indexStart; i < rB.indexStart + rB.indexCount; i++) {
      const v = built.indices[i];
      expect(v).toBeGreaterThanOrEqual(rB.vertexStart);
      expect(v).toBeLessThan(rB.vertexStart + rB.vertexCount);
      expect(built.groups[v]).toBe(1);
    }
  });

  it("supports continuous primitive weights in [0, 1] for future History and morph transitions", () => {
    const full = buildMembraneGeometry([{
      id: "flow:w",
      nodes: [
        { id: "a", x: -26, y: 0, z: 0, radius: 6, weight: 1 },
        { id: "b", x: 26, y: 0, z: 0, radius: 6, weight: 1 }
      ],
      edges: [{ a: 0, b: 1, weight: 1, refCount: 2 }],
      alphaMemberIds: ["a", "b"]
    }], 24);

    const budding = buildMembraneGeometry([{
      id: "flow:w",
      nodes: [
        { id: "a", x: -26, y: 0, z: 0, radius: 6, weight: 1 },
        { id: "b", x: 26, y: 0, z: 0, radius: 6, weight: 0.4 }
      ],
      edges: [{ a: 0, b: 1, weight: 0, refCount: 2 }],
      alphaMemberIds: ["a", "b"]
    }], 24);

    // Zero-weight bridge produces strictly fewer triangles/extent around the midpoint than full weight.
    let fullNearMid = 0;
    let buddingNearMid = 0;
    for (let v = 0; v < full.positions.length; v += 3) {
      if (Math.abs(full.positions[v]) < 5) fullNearMid++;
    }
    for (let v = 0; v < budding.positions.length; v += 3) {
      if (Math.abs(budding.positions[v]) < 5) buddingNearMid++;
    }
    expect(fullNearMid).toBeGreaterThan(0);
    expect(buddingNearMid).toBe(0);
  });

  it("draws one skin round each folder in Flow, one in another as the plan's outlines are, whatever uses what", () => {
    const at = (path: string, x: number, more: Partial<MembraneCollectNode> = {}): MembraneCollectNode => ({ id: path, x, y: 0, z: 0, radius: 5, codeRelativePath: path, enabled: true, ...more });
    const nodes = [
      at("src/a.ts", 0), at("src/b.ts", 20), at("src/view/c.ts", 60), at("src/view/d.ts", 80), at("docs/deep/e.md", 200), at("solo.ts", -80), at("src/hidden.ts", 40, { enabled: false }),
      // The rest of a folder, drawn closed, stands in it.
      { ...at("src/lib", 120, { shellFiles: 12, radius: 18 }), id: "shell:src/lib" }
    ];
    const groups = collectMembraneGroups({ mode: "flow", wrappedSeeds: new Set(["shell:src/lib"]), nodes });
    expect(groups.map(({ directoryPath, nodes }) => [directoryPath, nodes.map(({ id }) => id)])).toEqual([
      ["src", ["shell:src/lib", "src/a.ts", "src/b.ts", "src/view/c.ts", "src/view/d.ts"]], ["src/view", ["src/view/c.ts", "src/view/d.ts"]]
    ]);
    const [src, view] = groups;
    expect(src.edges).toHaveLength(4);
    // The outer skin leaves room for the inner one, and stands off a wide closed folder as it does off a ball.
    const own = groupFieldParams(src.nodes).padOf, pads = new Map(src.nodes.map(node => [node.id, own(node)]));
    expect(pads.get("src/view/c.ts")).toBeGreaterThan(1.5 * pads.get("src/a.ts")!);
    expect(pads.get("shell:src/lib")).toBe(pads.get("src/a.ts"));
    expect(view.nodes.every(({ within }) => within === 0)).toBe(true);
    // What stands for files that use one another has files of these folders too, so that none of them is all here.
    for (const seed of [at("src/seed.ts", 300), { ...at("src/x.ts", 330, { shellFiles: 9, radius: 30 }), id: "community:hub" }])
      expect(collectMembraneGroups({ mode: "flow", wrappedSeeds: new Set(["shell:src/lib", seed.id]), nodes: [...nodes, seed] })).toEqual([]);
    // A folder that holds everything here is the room, and one file makes no skin.
    expect(collectMembraneGroups({ mode: "flow", wrappedSeeds: new Set(), nodes: [at("src/a.ts", 0), at("src/b.ts", 20)] })).toEqual([]);
  });

  it("goes round a folder's hub and its own files in Structure, never round the room, and is as bright as those files, not as the hub", () => {
    const nodes: MembraneCollectNode[] = [
      // Root directory with 2 direct files and root hub -> suppressed in Structure (spokes/chamber remain).
      { id: "directory:", x: 0, y: 0, z: 0, radius: 6, codeRelativePath: "", directoryPath: "", enabled: true },
      { id: "README.md", x: -20, y: 10, z: 0, radius: 5, codeRelativePath: "README.md", enabled: true },
      { id: "package.json", x: 20, y: 10, z: 0, radius: 5, codeRelativePath: "package.json", enabled: true },
      // Parent directory with 1 direct file + 1 single-file subfolder -> MUST NOT wrap!
      { id: "directory:mixed", x: 100, y: 0, z: 0, radius: 6, codeRelativePath: "mixed", directoryPath: "mixed", enabled: true },
      { id: "mixed/direct.ts", x: 90, y: 15, z: 0, radius: 5, codeRelativePath: "mixed/direct.ts", enabled: true },
      { id: "mixed/sub/only.ts", x: 115, y: 15, z: 0, radius: 5, codeRelativePath: "mixed/sub/only.ts", enabled: true },
      // Open nested directory with 2 direct files (one changed).
      { id: "directory:packages/app", x: -100, y: 40, z: 0, radius: 6, codeRelativePath: "packages/app", directoryPath: "packages/app", enabled: true },
      { id: "packages/app/a.ts", x: -115, y: 55, z: 0, radius: 5, codeRelativePath: "packages/app/a.ts", enabled: true },
      { id: "packages/app/b.ts", x: -85, y: 55, z: 0, radius: 5, codeRelativePath: "packages/app/b.ts", enabled: true },
      // Second open nested directory with 2 untouched direct files whose hub is ancestor-marked in History.
      { id: "directory:packages/shared", x: 0, y: -80, z: 0, radius: 6, codeRelativePath: "packages/shared", directoryPath: "packages/shared", enabled: true },
      { id: "packages/shared/x.ts", x: -15, y: -65, z: 0, radius: 5, codeRelativePath: "packages/shared/x.ts", enabled: true },
      { id: "packages/shared/y.ts", x: 15, y: -65, z: 0, radius: 5, codeRelativePath: "packages/shared/y.ts", enabled: true }
    ];

    const groups = collectMembraneGroups({
      mode: "structure",
      nodes,
      wrappedSeeds: new Set(),
      askedHubIds: new Set(),
      directDeletedDirs: new Set()
    });

    // The root holds everything here, which is the room itself; `mixed` has only 1 direct file -> excluded!
    expect(groups.map(g => g.id)).toEqual(["folder:packages/app", "folder:packages/shared"]);
    // So does a folder that one stands in alone.
    expect(collectMembraneGroups({ mode: "structure", nodes: nodes.filter(({ id }) => id.includes("packages/app")), wrappedSeeds: new Set() })).toEqual([]);
    const shared = groups[1];
    // Non-root groups include their hub in SDF geometry (`[hub, ...directFiles]`) for containment spoke bridging.
    expect(shared.nodes.map(n => n.id)).toEqual(["directory:packages/shared", "packages/shared/x.ts", "packages/shared/y.ts"]);
    expect(shared.edges).toEqual([{ a: 0, b: 1, weight: 1 }, { a: 0, b: 2, weight: 1 }]);
    // Ancestor-hub guard: hub is NOT in alphaMemberIds unless explicitly asked/hovered or direct deletion parent!
    expect(shared.alphaMemberIds).toEqual(["packages/shared/x.ts", "packages/shared/y.ts"]);

    // Verify zero-rebuild alpha sync dims untouched `packages/shared` even when its hub carries alpha = 1.0!
    const scene = new Scene();
    const membranes = createSpatialMembranes(scene);
    membranes.syncGeometry({ enabled: true, mode: "structure", groups });
    const mesh = scene.getObjectByName("Spatial membranes") as Mesh;
    const mat = mesh.material as ShaderMaterial;
    const alphas = mat.uniforms.uGroupAlpha.value as Float32Array;
    const doubleRules = mat.uniforms.uGroupDoubleRule.value as Float32Array;
    expect(doubleRules[0]).toBe(0);
    expect(doubleRules[1]).toBe(0);
    expect(membranes.setDoubleRuleDirs(new Set(["packages/shared"]))).toBe(true);
    expect(doubleRules[0]).toBe(0);
    expect(doubleRules[1]).toBe(1);
    expect(membranes.getState().drawCalls).toBe(1);
    // Flow mode never draws a nested-repository double contour even when the same directory is flagged.
    membranes.syncGeometry({ enabled: true, mode: "flow", groups });
    expect(doubleRules[1]).toBe(0);
    membranes.syncGeometry({ enabled: true, mode: "structure", groups });
    expect(doubleRules[1]).toBe(1);

    const changed = membranes.syncAlphas(id => {
      if (id === "directory:packages/shared" || id === "directory:packages/app" || id === "packages/app/a.ts") return 1.0;
      return 0.2;
    });
    expect(changed).toBe(true);
    // Second call with identical alphas reports no change (protects 0 redraws at rest!).
    expect(membranes.syncAlphas(id => (id === "directory:packages/shared" || id === "directory:packages/app" || id === "packages/app/a.ts") ? 1.0 : 0.2)).toBe(false);
    // `packages/app` has a changed file (`a.ts` at 1.0), so its membrane stays strong (`0.35 * 0.6 + 0.65 * 1.0 = 0.86`).
    expect(alphas[0]).toBeCloseTo(0.86, 3);
    // `packages/shared` dims cleanly to 0.20 (NOT dragged to >= 0.72 by `directory:packages/shared` ancestor hub!).
    expect(alphas[1]).toBeCloseTo(0.2, 3);

    // Explicit `directDeletedDirs` on a non-root directory DOES allow its hub to hold its membrane un-dimmed.
    const withDeletion = collectMembraneGroups({
      mode: "structure",
      nodes,
      wrappedSeeds: new Set(),
      directDeletedDirs: new Set(["packages/shared"])
    });
    expect(withDeletion.find(g => g.id === "folder:packages/shared")?.alphaMemberIds).toContain("directory:packages/shared");

    membranes.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it("deterministically keeps the largest MAX_MEMBRANE_GROUPS groups and stays under MAX_MEMBRANE_VERTICES on a 500-node stress scene", () => {
    // 30 folders of varying sizes (2..31) shuffled in reverse order.
    const collectNodes: MembraneCollectNode[] = [];
    for (let g = 0; g < 30; g++) {
      const size = g + 2;
      for (let i = 0; i < size; i++) {
        const id = `g${String(g).padStart(2, "0")}/f${String(i).padStart(2, "0")}.ts`;
        collectNodes.push({
          id,
          x: g * 140 + (i % 5) * 18,
          y: Math.floor(i / 5) * 18,
          z: (i % 3) * 14,
          radius: 5,
          codeRelativePath: id,
          enabled: true
        });
      }
    }

    const forward = collectMembraneGroups({ mode: "flow", nodes: collectNodes, wrappedSeeds: new Set() });
    const reversed = collectMembraneGroups({
      mode: "flow",
      nodes: collectNodes.slice().reverse(),
      wrappedSeeds: new Set()
    });
    expect(forward).toHaveLength(MAX_MEMBRANE_GROUPS);
    expect(forward.map(g => g.id)).toEqual(reversed.map(g => g.id));
    // Largest group (31 nodes) is first; smallest kept group has 8 nodes (groups 6..29).
    expect(forward[0].nodes).toHaveLength(31);
    expect(forward[MAX_MEMBRANE_GROUPS - 1].nodes).toHaveLength(8);

    // Build all 24 groups (~468 nodes total) and enforce strict deterministic budget invariants plus runaway-hang guard.
    const built = buildMembraneGeometry(forward);
    expect(built.positions.length / 3).toBeLessThanOrEqual(MAX_MEMBRANE_VERTICES);
    expect(built.ranges).toHaveLength(MAX_MEMBRANE_GROUPS);
    expect(Number.isFinite(built.buildMs) && built.buildMs >= 0).toBe(true);
    expect(built.buildMs).toBeLessThan(5_000);
  });

  it("keeps a skin whole between two balls however far apart they stand", () => {
    const wide = buildMembraneGeometry([
      {
        id: "folder:wide",
        nodes: [
          { id: "a", x: -500, y: 0, z: 0, radius: 6, weight: 1 },
          { id: "b", x: 500, y: 0, z: 0, radius: 6, weight: 1 }
        ],
        edges: [{ a: 0, b: 1, weight: 1 }],
        alphaMemberIds: ["a", "b"]
      }
    ]);
    let bridgeVerts = 0;
    for (let i = 0; i < wide.positions.length; i += 3) {
      if (Math.abs(wide.positions[i]) < 150) bridgeVerts++;
    }
    expect(bridgeVerts).toBeGreaterThan(20);
  });

  it("caps redundant interior chords on a 1,400-node / 4,800-edge Whole mega-component without stalling", () => {
    const nodes = Array.from({ length: 1_400 }, (_, i) => {
      const ring = Math.floor(i / 40);
      const angle = (i % 40) * ((Math.PI * 2) / 40);
      return {
        id: `f${i}.ts`,
        x: Math.cos(angle) * (80 + ring * 24),
        y: (ring - 17) * 32,
        z: Math.sin(angle) * (80 + ring * 24),
        radius: 5,
        weight: 1
      };
    });
    const edges: Array<{ a: number; b: number; weight: number }> = [];
    for (let i = 0; i < 1_399; i++) edges.push({ a: i, b: i + 1, weight: 1 });
    for (let i = 0; i < 3_401; i++) {
      edges.push({ a: (i * 13) % 1_400, b: (i * 37 + 19) % 1_400, weight: 1 });
    }
    const built = buildMembraneGeometry([{ id: "folder:whole", nodes, edges, alphaMemberIds: nodes.map(n => n.id) }]);
    expect(built.ranges).toHaveLength(1);
    expect(built.positions.length / 3).toBeGreaterThan(100);
    expect(built.positions.length / 3).toBeLessThanOrEqual(MAX_MEMBRANE_VERTICES);
    expect(built.buildMs).toBeLessThan(2_000);
  });

  it("derives all colours strictly from active palettes and isolates its 1-draw-call mesh from raycasting", () => {
    const hex = /^#[0-9a-f]{6}$/;
    for (const [name, palette] of Object.entries(PALETTES)) {
      const tokens = membranePaletteTokens(palette);
      expect(tokens.lightGround, name).toBe(groundKey(palette) === "light");
      expect(tokens.bodyColor, name).toMatch(hex);
      expect(tokens.rimColor, name).toMatch(hex);
      expect(tokens.specColor, name).toMatch(hex);
    }
    expect(membranePaletteTokens(PAPER).rimColor).not.toBe(membranePaletteTokens(GRAPHITE_VIVID).rimColor);

    const scene = new Scene();
    const membranes = createSpatialMembranes(scene);
    expect(scene.children).toHaveLength(1);
    const mesh = scene.getObjectByName("Spatial membranes") as Mesh;
    expect(mesh.isMesh).toBe(true);
    expect(mesh.renderOrder).toBe(12);
    expect(mesh.userData.spatialBatch).toEqual({ kind: "membrane", entries: [] });
    expect(membranes.getState()).toMatchObject({ visible: false, groupCount: 0, vertexCount: 0, triangleCount: 0, drawCalls: 0 });

    membranes.syncGeometry({
      enabled: true,
      mode: "flow",
      groups: [{
        id: "flow:pair",
        nodes: [
          { id: "a", x: -16, y: 0, z: 0, radius: 5 },
          { id: "b", x: 16, y: 0, z: 0, radius: 5 }
        ],
        edges: [{ a: 0, b: 1 }],
        alphaMemberIds: ["a", "b"]
      }]
    });
    const activeState = membranes.getState();
    expect(activeState.visible).toBe(true);
    expect(activeState.groupCount).toBe(1);
    expect(activeState.vertexCount).toBeGreaterThan(100);
    expect(activeState.triangleCount).toBeGreaterThan(200);
    expect(activeState.drawCalls).toBe(1);

    // Raycast is a strict no-op (spheres and wrappers always win picking).
    const hits: unknown[] = [];
    mesh.raycast(new Raycaster(new Vector3(0, 0, 200), new Vector3(0, 0, -1)), hits as never);
    expect(hits).toEqual([]);

    // Disabling (`GroupWrappers === "off"`) hides the mesh and drops drawCalls to 0.
    membranes.syncGeometry({ enabled: false, mode: "flow", groups: [] });
    expect(membranes.getState()).toMatchObject({ visible: false, groupCount: 0, drawCalls: 0 });

    membranes.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it("tapers capsules between mixed-size children in bakeBodySdf so tiny siblings do not balloon the outer radius", () => {
    // Mirrors shell:packages/explorer: one large nested chamber (`r = 180`) beside a tiny root config file (`r = 8`).
    const nodes = [
      { x: -12, y: 0, z: 0, radius: 180 },
      { x: 183, y: 0, z: 0, radius: 8 }
    ];
    const margin = 4;
    const expectedExtent = 183 + 8 + margin;
    const baked = bakeBodySdf(nodes, { margin, maxGridAxis: 18 });
    expect(baked.positions.length).toBeGreaterThan(0);
    // Outermost radius stays snug to the children's true extent (no +50% capsule-radius bulge on the small sibling).
    expect(baked.radius).toBeGreaterThanOrEqual(expectedExtent);
    expect(baked.radius).toBeLessThan(expectedExtent * 1.18);
    // Every vertex normal still points strictly outward from the surface.
    let outwardNormals = 0;
    const vCount = baked.positions.length / 3;
    for (let i = 0; i < vCount; i++) {
      const px = baked.positions[i * 3];
      const py = baked.positions[i * 3 + 1];
      const pz = baked.positions[i * 3 + 2];
      const nx = baked.normals[i * 3];
      const ny = baked.normals[i * 3 + 1];
      const nz = baked.normals[i * 3 + 2];
      // Nearest node centre determines local outward vector.
      const d0 = Math.hypot(px - nodes[0].x, py, pz) - nodes[0].radius;
      const d1 = Math.hypot(px - nodes[1].x, py, pz) - nodes[1].radius;
      const cx = d0 <= d1 ? nodes[0].x : nodes[1].x;
      if ((px - cx) * nx + py * ny + pz * nz > 0) outwardNormals++;
    }
    expect(outwardNormals / vCount).toBeGreaterThan(0.95);
  });

  it("guarantees 100% outward triangle winding and watertight closed shells under tight maxRadius scaling in bakeBodySdf", () => {
    for (const axis of [10, 12]) {
      for (let trial = 0; trial < 40; trial++) {
        const n = 2 + (trial % 11);
        const maxR = 12 + (trial % 5) * 8;
        const nodes = Array.from({ length: n }, (_, i) => {
          const a = i * 2.39996 + trial;
          const z = 1 - 2 * (i + 0.5) / n;
          const r = Math.sqrt(Math.max(0, 1 - z * z));
          const dist = maxR * (0.3 + 0.55 * ((i * 7 + trial) % 10) / 10);
          return {
            x: dist * r * Math.cos(a),
            y: dist * z,
            z: dist * r * Math.sin(a),
            radius: maxR * (0.12 + 0.25 * ((i + trial) % 4) / 3)
          };
        });
        const cap = maxR * 0.992;
        const baked = bakeBodySdf(nodes, { margin: maxR * 0.14, maxGridAxis: axis, maxRadius: cap });
        const tCount = baked.triangles.length / 3;
        expect(tCount, `axis=${axis} trial=${trial} emits triangles`).toBeGreaterThan(0);
        expect(baked.radius, `axis=${axis} trial=${trial} respects maxRadius`).toBeLessThanOrEqual(cap + 1e-6);

        let inverted = 0;
        const edgeCounts = new Map<string, number>();
        for (let t = 0; t < tCount; t++) {
          const a = baked.triangles[t * 3];
          const b = baked.triangles[t * 3 + 1];
          const c = baked.triangles[t * 3 + 2];
          for (const [u, v] of [[a, b], [b, c], [c, a]]) {
            const key = u < v ? `${u},${v}` : `${v},${u}`;
            edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
          }
          const i0 = a * 3, i1 = b * 3, i2 = c * 3;
          const e1x = baked.positions[i1] - baked.positions[i0];
          const e1y = baked.positions[i1 + 1] - baked.positions[i0 + 1];
          const e1z = baked.positions[i1 + 2] - baked.positions[i0 + 2];
          const e2x = baked.positions[i2] - baked.positions[i0];
          const e2y = baked.positions[i2 + 1] - baked.positions[i0 + 1];
          const e2z = baked.positions[i2 + 2] - baked.positions[i0 + 2];
          const fx = e1y * e2z - e1z * e2y;
          const fy = e1z * e2x - e1x * e2z;
          const fz = e1x * e2y - e1y * e2x;
          const nx = baked.normals[i0] + baked.normals[i1] + baked.normals[i2];
          const ny = baked.normals[i0 + 1] + baked.normals[i1 + 1] + baked.normals[i2 + 1];
          const nz = baked.normals[i0 + 2] + baked.normals[i1 + 2] + baked.normals[i2 + 2];
          if (fx * nx + fy * ny + fz * nz < 0) inverted++;
        }
        const openBoundaryEdges = [...edgeCounts.values()].filter(count => count === 1).length;
        expect(inverted, `axis=${axis} trial=${trial} has zero inverted triangles`).toBe(0);
        expect(openBoundaryEdges, `axis=${axis} trial=${trial} is watertight`).toBe(0);
      }
    }
  });

  it("shares the room's light by reference with no draw call of its own", () => {
    const scene = new Scene();
    const shared = createSpatialLightingUniforms();
    const membranes = createSpatialMembranes(scene, shared);
    const mesh = scene.getObjectByName("Spatial membranes") as Mesh;
    const mat = mesh.material as ShaderMaterial;

    expect(mat.uniforms.uRoomLit).toBe(shared.uRoomLit);
    expect(mat.uniforms.uRoomFill).toBe(shared.uRoomFill);
    expect(mat.uniforms.uRoomLean).toBe(shared.uRoomLean);
    expect(mat.vertexShader).toContain("roomAt(position)");
    expect(mat.fragmentShader).toContain("roomLight(");
    expect(scene.children).toHaveLength(1);

    membranes.dispose();
  });

  it("attenuates outer-skin interior fill as projected viewport coverage grows while preserving silhouette rim strength", () => {
    expect(outerSkinFillScale(0)).toBe(1);
    expect(outerSkinFillScale(0.08)).toBe(1);
    expect(outerSkinFillScale(0.25)).toBeLessThan(0.85);
    expect(outerSkinFillScale(0.25)).toBeGreaterThan(0.45);
    expect(outerSkinFillScale(0.50)).toBeCloseTo(0.28, 6);
    expect(outerSkinFillScale(1.2)).toBeCloseTo(0.28, 6);

    const scene = new Scene();
    const membranes = createSpatialMembranes(scene);
    membranes.syncGeometry({
      enabled: true,
      mode: "flow",
      groups: [{
        id: "folder:wide",
        nodes: [
          { id: "a", x: -40, y: 0, z: 0, radius: 10 },
          { id: "b", x: 40, y: 0, z: 0, radius: 10 }
        ],
        edges: [{ a: 0, b: 1, weight: 1 }],
        alphaMemberIds: ["a", "b"]
      }]
    });
    const mesh = scene.getObjectByName("Spatial membranes") as Mesh;
    const mat = mesh.material as ShaderMaterial;
    const scales = mat.uniforms.uGroupFillScale.value as Float32Array;
    const farCam = new PerspectiveCamera(50, 16 / 9, 1, 5000);
    farCam.position.set(0, 0, 1200);
    farCam.lookAt(0, 0, 0);
    farCam.updateMatrixWorld();
    membranes.syncAlphas(() => 1, undefined, farCam);
    expect(scales[0]).toBe(1);

    const closeCam = new PerspectiveCamera(50, 16 / 9, 1, 5000);
    closeCam.position.set(0, 0, 160);
    closeCam.lookAt(0, 0, 0);
    closeCam.updateMatrixWorld();
    const changed = membranes.syncAlphas(() => 1, undefined, closeCam);
    expect(changed).toBe(true);
    expect(scales[0]).toBeLessThan(0.55);
    expect(scales[0]).toBeGreaterThanOrEqual(0.28);
    expect(projectedSphereAreaFraction(10, 100, 1, 1)).toBeCloseTo(Math.PI * 0.01 * 0.25, 6);
    expect(mat.fragmentShader).toContain("* vFillScale + 0.34 * edge;");

    membranes.dispose();
  });

  it("computes openMembranePads from groupFieldParams with smooth-max overshoot only when siblings are within reach", () => {
    // Single-node groups never render an open membrane and receive zero framing pad.
    expect(openMembranePads([{ id: "structure:lone", nodes: [{ id: "only", x: 0, y: 0, z: 0, radius: 10 }], edges: [], alphaMemberIds: ["only"] }]).size).toBe(0);

    // Close 3-file directory: each member lies within rA + rB + k, so pad includes padOf + 0.25 * k.
    const closeNodes = [
      { id: "a", x: 0, y: 0, z: 0, radius: 10 },
      { id: "b", x: 24, y: 0, z: 0, radius: 10 },
      { id: "c", x: 12, y: 20, z: 0, radius: 12 }
    ];
    const closeParams = groupFieldParams(closeNodes);
    const closePads = openMembranePads([{ id: "structure:libs/shared-auth", nodes: closeNodes, edges: [], alphaMemberIds: ["a", "b", "c"] }]);
    expect(closePads.get("a")).toBeCloseTo(closeParams.padOf({ radius: 10 }) + 0.25 * closeParams.k, 6);
    expect(closePads.get("c")).toBeCloseTo(closeParams.padOf({ radius: 12 }) + 0.25 * closeParams.k, 6);

    // Distant pair well beyond rA + rB + k gets padOf alone (no smooth-max overshoot).
    const farNodes = [
      { id: "x", x: 0, y: 0, z: 0, radius: 10 },
      { id: "y", x: 500, y: 0, z: 0, radius: 10 },
      { id: "z", x: 0, y: 0, z: 500, radius: 10, weight: 0 }
    ];
    const farParams = groupFieldParams(farNodes);
    const farPads = openMembranePads([{ id: "folder:far", nodes: farNodes, edges: [], alphaMemberIds: ["x", "y"] }]);
    expect(farPads.get("x")).toBeCloseTo(farParams.padOf({ radius: 10 }), 6);
    expect(farPads.has("z")).toBe(false);
  });
});
