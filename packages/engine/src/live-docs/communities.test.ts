import { describe, expect, it } from "vitest";

import {
  computeModularity,
  DEFAULT_MIN_MODULARITY,
  graphCommunities,
  partitionCommunities,
  type CommunityEdgeInput
} from "./communities";
import { graphFilesByPath, type GraphFile, type LiveDocGraph } from "./graph";

/** Independent BFS oracle verifying that `subset` induces a single connected component under `links`. */
function isInternallyConnected(subset: readonly string[], links: readonly CommunityEdgeInput[]): boolean {
  if (subset.length <= 1) return true;
  const set = new Set(subset);
  const adj = new Map<string, string[]>(subset.map(id => [id, []]));
  for (const link of links) {
    if (set.has(link.source) && set.has(link.target) && link.source !== link.target) {
      adj.get(link.source)!.push(link.target);
      adj.get(link.target)!.push(link.source);
    }
  }
  const seen = new Set<string>([subset[0]]);
  const queue = [subset[0]];
  for (let i = 0; i < queue.length; i++) {
    for (const next of adj.get(queue[i])!) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen.size === subset.length;
}

/** Deterministic Mulberry32 PRNG for reproducible shuffles and synthetic Erdős-Rényi negative controls. */
function prng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], seed: number): T[] {
  const copy = [...items];
  const rand = prng(seed);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

describe("deterministic Leiden emergent communities (packages/engine)", () => {
  it("positive control: cleanly recovers distinct multi-vertical subsystems separated by sparse cross-links, independent of directory paths", () => {
    // Four genuine architectural verticals (Engine, Explorer, Generator, StoredForm) with dense internal
    // coupling and sparse cross-vertical bridges — plus colliding basenames (`index.ts`) and flat scrambled paths.
    const verticals = [
      { name: "engine", hub: "engine/analyzer.ts", peers: ["engine/index.ts", "engine/parser.ts", "engine/graph.ts", "engine/pathfind.ts", "engine/symbols.ts", "engine/document.ts"] },
      { name: "explorer", hub: "explorer/renderer.ts", peers: ["explorer/index.ts", "explorer/layout.ts", "explorer/camera.ts", "explorer/labels.ts", "explorer/palette.ts", "explorer/tuning.ts"] },
      { name: "generator", hub: "generator/pipeline.ts", peers: ["generator/index.ts", "generator/writer.ts", "generator/manifest.ts", "generator/cache.ts", "generator/diff.ts", "generator/format.ts"] },
      { name: "stored", hub: "stored/codec.ts", peers: ["stored/index.ts", "stored/header.ts", "stored/blocks.ts", "stored/checksum.ts", "stored/stream.ts", "stored/schema.ts"] }
    ];

    const members: string[] = [];
    const links: CommunityEdgeInput[] = [];
    for (const v of verticals) {
      const files = [v.hub, ...v.peers];
      members.push(...files);
      for (let i = 0; i < files.length; i++) {
        for (let j = i + 1; j < files.length; j++) {
          links.push({ source: files[i], target: files[j], count: i === 0 ? 5 : 2 });
        }
      }
    }
    // Sparse cross-vertical pipeline dependencies.
    links.push(
      { source: "generator/pipeline.ts", target: "engine/analyzer.ts", count: 1 },
      { source: "explorer/renderer.ts", target: "engine/graph.ts", count: 1 },
      { source: "stored/codec.ts", target: "engine/document.ts", count: 1 },
      { source: "explorer/renderer.ts", target: "stored/codec.ts", count: 1 }
    );

    const result = partitionCommunities(members, links);
    expect(result.partitioned).toBe(true);
    expect(result.modularity).toBeGreaterThan(0.5);
    // Genuine 4-vertical structure stays 4 cohesive communities (cohesive cliques are not artificially torn apart to reach 5).
    expect(result.communities).toHaveLength(4);

    const recoveredSets = result.communities.map(c => [...c.files]).sort((a, b) => a[0].localeCompare(b[0]));
    const expectedSets = verticals.map(v => [v.hub, ...v.peers].sort()).sort((a, b) => a[0].localeCompare(b[0]));
    expect(recoveredSets).toEqual(expectedSets);

    // Every community is internally connected, >= 2 files, named after its real internal hub (zero synthetic cluster IDs).
    for (const comm of result.communities) {
      expect(comm.files.length).toBe(7);
      expect(isInternallyConnected(comm.files, links)).toBe(true);
      expect(comm.name).not.toMatch(/^cluster\d+/i);
    }
    expect(result.communities.map(c => c.name).sort()).toEqual(["analyzer.ts", "codec.ts", "pipeline.ts", "renderer.ts"]);

    // Directory independence: scrambling every file into one flat `Sources/` path produces the exact same clusters.
    const flatMembers = members.map(id => `Sources/${id.replace("/", "_")}`);
    const flatLinks = links.map(l => ({
      source: `Sources/${l.source.replace("/", "_")}`,
      target: `Sources/${l.target.replace("/", "_")}`,
      count: l.count
    }));
    const flatResult = partitionCommunities(flatMembers, flatLinks);
    expect(flatResult.partitioned).toBe(true);
    expect(flatResult.communities).toHaveLength(4);
    expect(flatResult.modularity).toBeCloseTo(result.modularity, 10);
  });

  it("negative control: refuses to split a flat complete clique or uniform dense Erdős-Rényi graph below the modularity floor", () => {
    // 1. Complete clique K_24: every split has Newman-Girvan Q < 0.
    const cliqueMembers = Array.from({ length: 24 }, (_, i) => `clique/f${String(i).padStart(2, "0")}.ts`);
    const cliqueLinks: CommunityEdgeInput[] = [];
    for (let i = 0; i < cliqueMembers.length; i++) {
      for (let j = i + 1; j < cliqueMembers.length; j++) {
        cliqueLinks.push({ source: cliqueMembers[i], target: cliqueMembers[j], count: 1 });
      }
    }
    const cliqueResult = partitionCommunities(cliqueMembers, cliqueLinks);
    expect(cliqueResult.partitioned).toBe(false);
    expect(cliqueResult.communities).toEqual([]);
    expect(cliqueResult.modularity).toBeLessThan(DEFAULT_MIN_MODULARITY);

    // 2. Dense Erdős-Rényi random graph G(36, p = 0.55): flat tangled cobweb without genuine modular seams.
    const rand = prng(20261206);
    const erMembers = Array.from({ length: 36 }, (_, i) => `tangle/m${String(i).padStart(2, "0")}.ts`);
    const erLinks: CommunityEdgeInput[] = [];
    for (let i = 0; i < erMembers.length; i++) {
      for (let j = i + 1; j < erMembers.length; j++) {
        if (rand() < 0.55) erLinks.push({ source: erMembers[i], target: erMembers[j], count: 1 });
      }
    }
    const erResult = partitionCommunities(erMembers, erLinks);
    expect(erResult.partitioned).toBe(false);
    expect(erResult.communities).toEqual([]);
    expect(erResult.modularity).toBeLessThan(DEFAULT_MIN_MODULARITY);

    // 3. Too small or edgeless.
    expect(partitionCommunities(["a.ts", "b.ts", "c.ts"], [{ source: "a.ts", target: "b.ts" }])).toMatchObject({
      partitioned: false,
      reason: "too-small",
      communities: []
    });
    expect(partitionCommunities(
      ["a.ts", "b.ts", "c.ts", "d.ts", "e.ts", "f.ts"],
      [{ source: "a.ts", target: "b.ts" }, { source: "b.ts", target: "c.ts" }, { source: "c.ts", target: "d.ts" }, { source: "d.ts", target: "e.ts" }, { source: "e.ts", target: "f.ts" }]
    )).toMatchObject({
      partitioned: false,
      reason: "too-small",
      communities: []
    });
    expect(partitionCommunities(Array.from({ length: 12 }, (_, i) => `f${i}.ts`), [])).toMatchObject({
      partitioned: false,
      reason: "no-edges",
      communities: []
    });
  });

  it("internal-centrality hub naming prevents a globally-connected utility file from hijacking a domain cluster", () => {
    // Cluster A (`billing`) has a genuine domain hub `billing/ledger.ts` tightly wired to 7 billing files,
    // plus a shared utility `shared/types.ts` with only 2 light edges inside `billing` (so it stays in billing
    // via a strong tie to one helper, or wait: ensure it lands in billing by 2 ties vs 1 tie to each of 15 other files
    // spread across 5 other clusters so it stays in billing while having massive global degree!).
    const members: string[] = [];
    const links: CommunityEdgeInput[] = [];

    // Cluster 0: billing (8 files + shared/types.ts)
    const billingCore = [
      "billing/ledger.ts",
      "billing/invoice.ts",
      "billing/tax.ts",
      "billing/charge.ts",
      "billing/refund.ts",
      "billing/receipt.ts",
      "billing/currency.ts",
      "billing/audit.ts"
    ];
    members.push(...billingCore, "shared/types.ts");
    // Dense billing core with `billing/ledger.ts` connected to all 7 peers with count=4.
    for (let i = 0; i < billingCore.length; i++) {
      for (let j = i + 1; j < billingCore.length; j++) {
        links.push({ source: billingCore[i], target: billingCore[j], count: i === 0 ? 4 : 2 });
      }
    }
    // `shared/types.ts` has 3 moderate ties inside billing so Leiden places it in billing,
    // while ALSO having 1 edge to 2 files in each of 5 OTHER clusters (global degree 13 > ledger's 7, global refs >> ledger!).
    links.push(
      { source: "shared/types.ts", target: "billing/invoice.ts", count: 3 },
      { source: "shared/types.ts", target: "billing/tax.ts", count: 3 },
      { source: "shared/types.ts", target: "billing/currency.ts", count: 3 }
    );

    const others = ["auth", "search", "storage", "metrics", "notify"];
    for (const domain of others) {
      const group = Array.from({ length: 7 }, (_, i) => `${domain}/f${i}.ts`);
      members.push(...group);
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          links.push({ source: group[i], target: group[j], count: i === 0 ? 4 : 2 });
        }
      }
      // Each outside domain imports `shared/types.ts` heavily via 2 files, inflating `shared/types.ts` global degree.
      links.push(
        { source: group[1], target: "shared/types.ts", count: 1 },
        { source: group[2], target: "shared/types.ts", count: 1 }
      );
    }

    const result = partitionCommunities(members, links);
    expect(result.partitioned).toBe(true);
    const billingComm = result.communities.find(c => c.files.includes("billing/ledger.ts"));
    expect(billingComm).toBeDefined();
    expect(billingComm!.files).toContain("shared/types.ts");
    // Internal centrality strictly inside billing selects `billing/ledger.ts`, NOT globally-connected `shared/types.ts`.
    expect(billingComm!.hub).toBe("billing/ledger.ts");
    expect(billingComm!.name).toBe("ledger.ts");
  });

  it("coarsens recursive sub-partitions to ~6-12 children, guarantees Leiden internal connectivity, and emits zero 1-cell embryos", () => {
    // Construct a large modular codebase:
    // - Macro A ("monolith"): 180 files in 20 tight 9-file pockets grouped into 8 sub-verticals, plus 6 dangling leaf tendrils.
    // - Macro B & C: two 24-file companion subsystems sparsely linked to Macro A.
    const members: string[] = [];
    const links: CommunityEdgeInput[] = [];

    for (let sv = 0; sv < 8; sv++) {
      const pockets = sv < 4 ? 3 : 2; // 4*3 + 4*2 = 20 pockets = 180 files
      const svHubs: string[] = [];
      for (let p = 0; p < pockets; p++) {
        const prefix = `mono/sv${sv}_p${p}`;
        const files = Array.from({ length: 9 }, (_, i) => `${prefix}/f${i}.ts`);
        members.push(...files);
        svHubs.push(files[0]);
        for (let i = 0; i < files.length; i++) {
          for (let j = i + 1; j < files.length; j++) {
            links.push({ source: files[i], target: files[j], count: i === 0 ? 6 : 3 });
          }
        }
      }
      // Wire pockets inside the same sub-vertical moderately.
      for (let p = 0; p < svHubs.length - 1; p++) {
        links.push({ source: svHubs[p], target: svHubs[p + 1], count: 4 });
      }
      // Wire sub-verticals in a loose ring inside Macro A.
      const nextSv = (sv + 1) % 8;
      links.push({ source: `mono/sv${sv}_p0/f0.ts`, target: `mono/sv${nextSv}_p0/f0.ts`, count: 2 });
    }
    // Add 6 dangling 1-file leaf tendrils hanging off different pockets in Macro A.
    for (let t = 0; t < 6; t++) {
      const leaf = `mono/tendril_${t}.ts`;
      members.push(leaf);
      links.push({ source: leaf, target: `mono/sv${t}_p0/f1.ts`, count: 1 });
    }

    for (const side of ["sideB", "sideC"]) {
      const files = Array.from({ length: 24 }, (_, i) => `${side}/m${i}.ts`);
      members.push(...files);
      for (let i = 0; i < files.length; i++) {
        for (let j = i + 1; j < files.length; j++) {
          links.push({ source: files[i], target: files[j], count: i === 0 ? 5 : 2 });
        }
      }
      links.push({ source: files[0], target: "mono/sv0_p0/f0.ts", count: 1 });
    }

    const result = partitionCommunities(members, links, {
      maxCommunities: 8,
      minCommunities: 3,
      maxSubCommunities: 10,
      minSubCommunities: 6
    });
    expect(result.partitioned).toBe(true);
    expect(result.modularity).toBeGreaterThan(0.35);

    const allAssigned = new Set<string>();
    for (const comm of result.communities) {
      // Zero 1-cell embryos at macro level.
      expect(comm.files.length).toBeGreaterThanOrEqual(2);
      // Leiden internal connectivity guarantee on every macro community.
      expect(isInternallyConnected(comm.files, links), `macro ${comm.name} internally connected`).toBe(true);
      for (const f of comm.files) allAssigned.add(f);

      // Zero 1-cell embryos & coarsened child bound (~6-12) at sub-community level.
      expect(comm.subCommunities.length).toBeLessThanOrEqual(10);
      for (const sub of comm.subCommunities) {
        expect(sub.files.length, `sub ${sub.name} has >= 2 files (no 1-cell embryos)`).toBeGreaterThanOrEqual(2);
        expect(isInternallyConnected(sub.files, links), `sub ${sub.name} internally connected`).toBe(true);
      }
    }
    expect(allAssigned.size).toBe(members.length);

    // At least one large community sub-partitions into 2..10 cohesive sub-communities (never exploding to 20+).
    const withSubs = result.communities.filter(c => c.subCommunities.length >= 2);
    expect(withSubs.length).toBeGreaterThanOrEqual(1);
    for (const c of withSubs) {
      expect(c.subCommunities.length).toBeGreaterThanOrEqual(2);
      expect(c.subCommunities.length).toBeLessThanOrEqual(10);
    }
  });

  it("is bit-for-bit deterministic across shuffled member orders, shuffled edge orders, and directed vs merged undirected edges", () => {
    const groups = ["alpha", "beta", "gamma", "delta", "epsilon", "zeta"];
    const members: string[] = [];
    const directedLinks: CommunityEdgeInput[] = [];
    for (const g of groups) {
      const files = Array.from({ length: 8 }, (_, i) => `${g}/${i === 0 ? "index" : `f${i}`}.ts`);
      members.push(...files);
      for (let i = 0; i < files.length; i++) {
        for (let j = i + 1; j < files.length; j++) {
          directedLinks.push({ source: files[i], target: files[j], count: 2 });
          directedLinks.push({ source: files[j], target: files[i], count: i === 0 ? 3 : 1 });
        }
      }
    }
    for (let g = 0; g < groups.length; g++) {
      directedLinks.push({ source: `${groups[g]}/index.ts`, target: `${groups[(g + 1) % groups.length]}/index.ts`, count: 1 });
    }

    const baseline = partitionCommunities(members, directedLinks);
    expect(baseline.partitioned).toBe(true);
    expect(baseline.communities).toHaveLength(6);
    // Colliding `index.ts` basenames are cleanly disambiguated by trailing folder.
    expect(baseline.communities.map(c => c.name).sort()).toEqual(groups.map(g => `${g}/index.ts`).sort());

    for (const seed of [1, 7, 42, 999]) {
      const run = partitionCommunities(shuffled(members, seed), shuffled(directedLinks, seed * 13));
      expect(run).toEqual(baseline);
    }

    // Pre-merged undirected edges (as Explorer `fileConnections` supplies) yield the exact same partition as directed edges.
    const mergedMap = new Map<string, CommunityEdgeInput>();
    for (const e of directedLinks) {
      const u = e.source < e.target ? e.source : e.target;
      const v = e.source < e.target ? e.target : e.source;
      const key = `${u}\0${v}`;
      const prev = mergedMap.get(key);
      if (prev) prev.count = (prev.count ?? 1) + (e.count ?? 1);
      else mergedMap.set(key, { source: u, target: v, count: e.count ?? 1 });
    }
    expect(partitionCommunities(members, [...mergedMap.values()])).toEqual(baseline);
  });

  it("computes exact modularity Q and matches graphCommunities(graph) over a LiveDocGraph with cross-links and disconnected islands", () => {
    // Direct sanity check on computeModularity: two disjoint K4 cliques -> Q = 0.5 exactly.
    const k4Pairs: Array<{ a: number; b: number; w: number }> = [];
    for (const off of [0, 4]) {
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) k4Pairs.push({ a: off + i, b: off + j, w: 1 });
    }
    expect(computeModularity(8, k4Pairs, Int32Array.from([0, 0, 0, 0, 1, 1, 1, 1]))).toBeCloseTo(0.5, 10);
    expect(computeModularity(8, k4Pairs, Int32Array.from([0, 0, 0, 0, 0, 0, 0, 0]))).toBeCloseTo(0, 10);

    // Build a synthetic LiveDocGraph with 3 connected verticals in the main component + 1 secondary island + 1 lone file.
    const makeFile = (codePath: string, targets: string[]): GraphFile => ({
      codePath,
      docPath: `.mdmd/layer-4/${codePath}.mdmd.md`,
      layer: 4,
      archetype: "implementation",
      entries: [],
      authored: "",
      symbols: [],
      dependencies: [],
      edges: targets.map(to => ({ kind: "import", label: to, to })),
      outbound: [...new Set(targets)].sort(),
      inbound: []
    });

    const filesList: GraphFile[] = [];
    const groups = ["core", "web", "cli"];
    for (const g of groups) {
      const ids = Array.from({ length: 6 }, (_, i) => `src/${g}/f${i}.ts`);
      for (let i = 0; i < ids.length; i++) {
        const targets = ids.filter((_, j) => j !== i);
        if (i === 0) {
          const nextG = groups[(groups.indexOf(g) + 1) % groups.length];
          targets.push(`src/${nextG}/f0.ts`);
        }
        filesList.push(makeFile(ids[i], targets));
      }
    }
    filesList.push(
      makeFile("island/a.ts", ["island/b.ts"]),
      makeFile("island/b.ts", ["island/a.ts"]),
      makeFile("lone/orphan.ts", [])
    );
    const filesTable = graphFilesByPath();
    for (const file of filesList) filesTable[file.codePath] = file;
    const graph: LiveDocGraph = {
      root: ".mdmd",
      baseLayer: "layer-4",
      extension: ".mdmd.md",
      files: filesTable
    };

    const summary = graphCommunities(graph);
    expect(summary.files).toBe(21);
    expect(summary.mainComponent.memberCount).toBe(18);
    expect(summary.mainComponent.partitioned).toBe(true);
    expect(summary.mainComponent.communities).toHaveLength(3);
    expect(summary.crossLinks).toHaveLength(3);
    expect(summary.otherGroups).toHaveLength(1);
    expect(summary.otherGroups[0].size).toBe(2);
    expect(summary.alone).toEqual(["lone/orphan.ts"]);
  });

  it("Leiden bridge counterexample: detaching a bridge node never leaves behind a disconnected community", () => {
    // Two small wings (`wingL`, `wingR`) joined ONLY through a single bridge node `bridge.ts`,
    // while `bridge.ts` is ALSO heavily connected to a third dense core (`core`), plus a fourth
    // counterweight cluster (`peer`) so `Q` stays well above the modularity floor.
    // Raw Louvain can pull `bridge.ts` into `core` while leaving `wingL` and `wingR` stranded in one disconnected label;
    // Leiden refinement + connectivity enforcement guarantees every returned community induces a connected subgraph.
    const members: string[] = ["bridge.ts"];
    const links: CommunityEdgeInput[] = [];

    const addClique = (prefix: string, size: number, weight = 3): string[] => {
      const ids = Array.from({ length: size }, (_, i) => `${prefix}/f${i}.ts`);
      members.push(...ids);
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          links.push({ source: ids[i], target: ids[j], count: weight });
        }
      }
      return ids;
    };

    const wingL = addClique("wingL", 4, 2);
    const wingR = addClique("wingR", 4, 2);
    const core = addClique("core", 8, 5);
    const peer = addClique("peer", 8, 5);

    for (const w of [wingL[0], wingL[1], wingR[0], wingR[1]]) {
      links.push({ source: "bridge.ts", target: w, count: 2 });
    }
    for (let i = 0; i < 6; i++) {
      links.push({ source: "bridge.ts", target: core[i], count: 4 });
    }
    links.push({ source: core[0], target: peer[0], count: 1 });

    const result = partitionCommunities(members, links, { maxCommunities: 8, minCommunities: 3 });
    expect(result.partitioned).toBe(true);
    for (const comm of result.communities) {
      expect(comm.files.length).toBeGreaterThanOrEqual(2);
      expect(isInternallyConnected(comm.files, links), `${comm.name} must be internally connected`).toBe(true);
    }
  });

  it("never collapses connected communities when isolated detached nodes push raw cluster count above maxCommunities", () => {
    const members: string[] = [];
    const links: CommunityEdgeInput[] = [];
    for (const group of ["a", "b", "c", "d"]) {
      const files = Array.from({ length: 8 }, (_, i) => `${group}/f${i}.ts`);
      members.push(...files);
      for (let i = 0; i < files.length; i++) {
        for (let j = i + 1; j < files.length; j++) {
          links.push({ source: files[i], target: files[j], count: 4 });
        }
      }
    }
    links.push({ source: "a/f0.ts", target: "b/f0.ts", count: 1 });
    links.push({ source: "b/f0.ts", target: "c/f0.ts", count: 1 });
    links.push({ source: "c/f0.ts", target: "d/f0.ts", count: 1 });
    links.push({ source: "d/f0.ts", target: "a/f0.ts", count: 1 });
    // Add 15 detached isolated nodes (as happens under edge-perturbation or filtered subgraphs).
    for (let i = 0; i < 15; i++) members.push(`detached/orphan${i}.ts`);

    const result = partitionCommunities(members, links, { maxCommunities: 6, minCommunities: 3 });
    expect(result.partitioned).toBe(true);
    expect(result.modularity).toBeGreaterThan(0.6);
    const connectedComms = result.communities.filter(c => c.files.length >= 2);
    expect(connectedComms).toHaveLength(4);
  });

  it("ignores document-archetype files and edges when partitioning code communities so a README never glues unrelated code groups into the main component", () => {
    const makeFile = (codePath: string, targets: string[], archetype = "implementation"): GraphFile => ({
      codePath,
      docPath: `.mdmd/layer-4/${codePath}.mdmd.md`,
      layer: 4,
      archetype,
      entries: [],
      authored: "",
      symbols: [],
      dependencies: [],
      edges: targets.map(to => ({ kind: "import", label: to, to })),
      outbound: [...new Set(targets)].sort(),
      inbound: []
    });

    const filesTable = graphFilesByPath();
    const alpha = Array.from({ length: 6 }, (_, i) => `src/alpha/a${i}.ts`);
    const beta = Array.from({ length: 6 }, (_, i) => `src/beta/b${i}.ts`);
    for (const group of [alpha, beta]) {
      for (let i = 0; i < group.length; i++) {
        const peers = group.filter((_, j) => j !== i);
        // One real code dependency bridges the two subsystems into a single codebase.
        if (group[i] === alpha[0]) peers.push(beta[0]);
        filesTable[group[i]] = makeFile(group[i], peers);
      }
    }
    // An unrelated 2-file helper script with zero code edges to alpha/beta, cited only by README.md.
    filesTable["scripts/helper.ts"] = makeFile("scripts/helper.ts", []);
    filesTable["scripts/helper.test.ts"] = makeFile("scripts/helper.test.ts", ["scripts/helper.ts"], "test");

    // Two heavily cross-linking documents cite every file in BOTH subsystems AND the unrelated script.
    filesTable["README.md"] = makeFile("README.md", [...alpha, ...beta, "scripts/helper.ts", "docs/guide.md"], "document");
    filesTable["docs/guide.md"] = makeFile("docs/guide.md", [...alpha, ...beta, "scripts/helper.test.ts", "README.md"], "document");

    const graph: LiveDocGraph = {
      root: ".mdmd",
      baseLayer: "layer-4",
      extension: ".mdmd.md",
      files: filesTable
    };

    const summary = graphCommunities(graph);
    expect(summary.mainComponent.partitioned).toBe(true);
    expect(summary.mainComponent.memberCount).toBe(12);
    expect(summary.mainComponent.communities).toHaveLength(2);
    expect(summary.mainComponent.modularity).toBeGreaterThan(0.45);
    const sets = summary.mainComponent.communities.map(c => [...c.files]).sort((a, b) => a[0].localeCompare(b[0]));
    expect(sets).toEqual([alpha, beta]);
    for (const comm of summary.mainComponent.communities) {
      expect(comm.hub).not.toBe("README.md");
      expect(comm.hub).not.toBe("docs/guide.md");
    }
    // The unrelated helper script stays in otherGroups rather than getting glued into mainComponent by README.md.
    expect(summary.otherGroups.map(g => g.members)).toContainEqual(["scripts/helper.test.ts", "scripts/helper.ts"]);
  });

  it("partitions a docs-only graph over its document cross-links when no code-to-code edges exist", () => {
    const makeDoc = (codePath: string, targets: string[]): GraphFile => ({
      codePath,
      docPath: `.mdmd/layer-4/${codePath}.mdmd.md`,
      layer: 4,
      archetype: "document",
      entries: [],
      authored: "",
      symbols: [],
      dependencies: [],
      edges: targets.map(to => ({ kind: "import", label: to, to })),
      outbound: [...new Set(targets)].sort(),
      inbound: []
    });

    const filesTable = graphFilesByPath();
    const guides = Array.from({ length: 6 }, (_, i) => `docs/guides/g${i}.md`);
    const specs = Array.from({ length: 6 }, (_, i) => `docs/specs/s${i}.md`);
    for (const group of [guides, specs]) {
      for (let i = 0; i < group.length; i++) {
        const peers = group.filter((_, j) => j !== i);
        if (group[i] === guides[0]) peers.push(specs[0]);
        filesTable[group[i]] = makeDoc(group[i], peers);
      }
    }

    const summary = graphCommunities({
      root: ".mdmd",
      baseLayer: "layer-4",
      extension: ".mdmd.md",
      files: filesTable
    });
    expect(summary.mainComponent.partitioned).toBe(true);
    expect(summary.mainComponent.communities).toHaveLength(2);
    const sets = summary.mainComponent.communities.map(c => [...c.files]).sort((a, b) => a[0].localeCompare(b[0]));
    expect(sets).toEqual([guides, specs]);
  });
});
