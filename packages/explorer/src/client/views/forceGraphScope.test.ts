import { describe, expect, it } from "vitest";

import { getDefaultTuning } from "../persistence/local-storage";
import { linkPulls, type SpatialLink } from "./forceGraphLayout";
import { canExpandConnected, communityShellId, componentLandmarks, componentMembers, connectedNeighbours, directoryHubOf, directoryMembersWithinHops, discoveredDirectoryMembers, emergentCommunities, isCommunityShellId, spatialScope, startHops, startOf, structureSeeds, subCommunityShellId, withoutUnreachedSeeds, type StartableNode } from "./forceGraphScope";

const node = (id: string, more: Partial<StartableNode> = {}): StartableNode => ({ id, publicSymbols: [], ...more });
const link = (source: string, target: string, kind = "dependency"): SpatialLink<StartableNode> => ({ source, target, count: 1, kind });
const tuning = getDefaultTuning().forceGraph;
const flow = (edge: SpatialLink<StartableNode>): boolean => linkPulls(edge, "flow", tuning);
const structure = (edge: SpatialLink<StartableNode>): boolean => linkPulls(edge, "structure", tuning);

// a - b - c - d - e, with f hanging off c and g an island.
const chain = ["a", "b", "c", "d", "e", "f", "g"].map(id => node(id));
const chainLinks = [link("a", "b"), link("b", "c"), link("c", "d"), link("d", "e"), link("c", "f")];

describe("the horizon's scope (a trial, 2026-11-18)", () => {
  it("offers the connected group on a local Flow question, outside Whole and path views", () => {
    const state = { view: "map", perspective: "3d", spatialLayout: "flow", selectedNode: null, inspection: null } as const;
    const pin = { ...state, pins: { entries: [{ nodeId: "a", symbol: "*" }] } };
    expect(canExpandConnected(state)).toBe(false);
    expect(canExpandConnected(pin)).toBe(true);
    expect(canExpandConnected({ ...state, openDirectories: new Set(["src"]) })).toBe(true);
    expect(canExpandConnected({ ...state, discovery: { kind: "file", nodeId: "a" } })).toBe(true);
    expect(canExpandConnected({ ...pin, openDirectories: new Set([""]) })).toBe(false);
    expect(canExpandConnected({ ...pin, destination: { kind: "file", nodeId: "c" } })).toBe(false);
    expect(canExpandConnected({ ...pin, spatialLayout: "structure" })).toBe(false);
    expect(canExpandConnected({ ...pin, perspective: "2d" })).toBe(false);
  });

  it("exposes whole connected groups through the shown graph, with no other groups or frontier", () => {
    const graph = [...chain, node("x"), node("y")], links = [...chainLinks, link("x", "y"), link("y", "g", "containment")];
    const scope = spatialScope(graph, links, new Set(["d", "y", "absent"]), "connected", flow);
    expect(scope.hops).toEqual(new Map(["a", "b", "c", "d", "e", "f", "x", "y"].map(id => [id, 0])));
    expect(scope.groups.size + scope.groupFiles.size + scope.hidden.length + scope.beyond.size).toBe(0);
    // With c hidden there is no way from d to a or f. An absent pin cannot seed a different component.
    expect(spatialScope(graph.filter(n => n.id !== "c"), links, new Set(["d"]), "connected", flow).hops)
      .toEqual(new Map([["d", 0], ["e", 0]]));
    expect(spatialScope(graph, links, new Set(["absent"]), "connected", flow).hops.size).toBe(0);
  });

  it("leaves out the seeds of the groups the hops do not reach, and keeps everything else", () => {
    // Asked about a, one hop: b shown, the island g and the pair x-y stand by their seeds one past the hops.
    const graph = [...chain, node("x"), node("y")], links = [...chainLinks, link("x", "y")];
    const scope = spatialScope(graph, links, new Set(["a"]), 1, flow);
    expect([...scope.hops].filter(([, hop]) => hop > 1).map(([id]) => id).sort()).toEqual(["g", "x"]);
    const horizon = withoutUnreachedSeeds(scope, 1);
    expect([...horizon.hops.keys()].sort()).toEqual(["a", "b"]);
    expect([...horizon.groups.keys()]).toEqual([]);
    expect([...horizon.groupFiles.keys()]).toEqual([]);
    expect(horizon.hidden).toEqual(scope.hidden);
    expect(horizon.beside).toBe(scope.beside);
    expect(horizon.beyond.get("b")).toBe(scope.beyond.get("b"));
    // A group shown by its seed alone because it was asked about stays, as its wrapper does.
    const asked = spatialScope(graph, links, new Set(["x"]), 0, flow);
    expect(withoutUnreachedSeeds(asked, 0).groups.get("x")).toBe(2);
  });
});

describe("what the picture shows around what was asked about", () => {
  it("carries a directory's bounded file neighborhood into Flow and resolves collapsed chains", () => {
    const nodes = [node("directory:", { directoryPath: "" }), node("directory:src", { directoryPath: "src" }),
      node("directory:src/deep", { directoryPath: "src/deep" }), node("directory:src/deep/deeper", { directoryPath: "src/deep/deeper" }),
      node("src/direct"), node("src/deep/child"), node("src/deep/deeper/leaf"), node("outside")];
    const links = [link("directory:", "directory:src", "containment"), link("directory:", "outside", "containment"),
      link("directory:src", "src/direct", "containment"), link("directory:src", "directory:src/deep", "containment"),
      link("directory:src/deep", "src/deep/child", "containment"), link("directory:src/deep", "directory:src/deep/deeper", "containment"),
      link("directory:src/deep/deeper", "src/deep/deeper/leaf", "containment")];
    expect(directoryMembersWithinHops(nodes, links, "src", 1)).toEqual(new Set(["src/direct"]));
    expect(directoryMembersWithinHops(nodes, links, "src", 2)).toEqual(new Set(["src/direct", "src/deep/child"]));
    const collapsed = [nodes[0], node("directory:src/deep", { directoryPath: "src/deep" }), node("src/deep/child")];
    expect(directoryHubOf(collapsed, "src")).toBe("directory:src/deep");
    expect(directoryHubOf(collapsed, "missing")).toBeUndefined();
    expect(directoryHubOf([...collapsed, node("src/direct")], "src")).toBeUndefined();
    expect(directoryMembersWithinHops(collapsed, [link("directory:src/deep", "src/deep/child", "containment")], "src", 1))
      .toEqual(new Set(["src/deep/child"]));
    // When direct files exist within hops, discoveredDirectoryMembers stays bounded and never opens deeper subtrees.
    expect(discoveredDirectoryMembers(nodes, links, "src", 1)).toEqual(new Set(["src/direct"]));
    // When a container directory holds only subfolders at 1 hop (e.g. Database/ -> Oracle/, SqlServer/), it descends
    // to the shallowest depth holding files without opening deeper subtrees.
    const nested = [
      node("directory:", { directoryPath: "" }),
      node("directory:Database", { directoryPath: "Database" }),
      node("directory:Database/Oracle", { directoryPath: "Database/Oracle" }),
      node("directory:Database/SqlServer", { directoryPath: "Database/SqlServer" }),
      node("directory:Database/SqlServer/Archive", { directoryPath: "Database/SqlServer/Archive" }),
      node("Database/Oracle/CENTRAL.ACCOUNT.sql"),
      node("Database/SqlServer/dbo.usp_PostPayment.sql"),
      node("Database/SqlServer/Archive/old.sql"),
      node("Estate.sln")
    ];
    const nestedLinks = [
      link("directory:", "directory:Database", "containment"),
      link("directory:", "Estate.sln", "containment"),
      link("directory:Database", "directory:Database/Oracle", "containment"),
      link("directory:Database", "directory:Database/SqlServer", "containment"),
      link("directory:Database/Oracle", "Database/Oracle/CENTRAL.ACCOUNT.sql", "containment"),
      link("directory:Database/SqlServer", "Database/SqlServer/dbo.usp_PostPayment.sql", "containment"),
      link("directory:Database/SqlServer", "directory:Database/SqlServer/Archive", "containment"),
      link("directory:Database/SqlServer/Archive", "Database/SqlServer/Archive/old.sql", "containment")
    ];
    expect(discoveredDirectoryMembers(nested, nestedLinks, "Database", 1))
      .toEqual(new Set(["Database/Oracle/CENTRAL.ACCOUNT.sql", "Database/SqlServer/dbo.usp_PostPayment.sql"]));
    expect(discoveredDirectoryMembers(nested, nestedLinks, "missing", 1)).toEqual(new Set());
  });

  it("names every disconnected group and isolated file, choosing the most connected member deterministically", () => {
    const graph = [...chain, node("x"), node("y")], links = [...chainLinks, link("x", "y")];
    expect(componentLandmarks(connectedNeighbours(graph, links, flow))).toEqual(new Map([["c", 6], ["g", 1], ["x", 2]]));
    expect(componentLandmarks(connectedNeighbours([...graph].reverse(), [...links].reverse(), flow))).toEqual(new Map([["c", 6], ["g", 1], ["x", 2]]));
    expect(componentMembers(connectedNeighbours(graph, links, flow)).get("c")).toEqual(["a", "b", "c", "d", "e", "f"]);
    // A seed must be allowed to seed: barred from c, the group is seeded by its next most connected member; barred from every member, by its most connected.
    expect([...componentMembers(connectedNeighbours(graph, links, flow), id => id !== "c").keys()]).toEqual(["b", "g", "x"]);
    expect([...componentMembers(connectedNeighbours(graph, links, flow), () => false).keys()]).toEqual(["c", "g", "x"]);
  });

  it("shows the attention set, then a hop at a time up to the hops asked, each sphere at its nearest hop, and every unreached group's seed one hop past the last", () => {
    const scope = spatialScope(chain, chainLinks, new Set(["c"]), 2, flow);
    expect([...scope.hops]).toEqual([["c", 0], ["b", 1], ["d", 1], ["f", 1], ["a", 2], ["e", 2], ["g", 3]]);
    expect(scope.groups, "the island g stands by its seed, a group of one").toEqual(new Map([["g", 1]]));
    expect(spatialScope(chain, chainLinks, new Set(["a"]), 1, flow).hops).toEqual(new Map([["a", 0], ["b", 1], ["g", 2]]));
    expect(spatialScope(chain, chainLinks, new Set(["a", "e"]), 0, flow).hops).toEqual(new Map([["a", 0], ["e", 0], ["g", 1]]));
    // Reached from two sides, c stands at the nearer hop.
    expect(spatialScope(chain, chainLinks, new Set(["b", "e"]), 2, flow).hops.get("c")).toBe(1);
  });

  it("names a group by its seed while nothing else of it is shown, and stops once the group grows", () => {
    const graph = [...chain, node("x"), node("y")], links = [...chainLinks, link("x", "y")];
    // The archipelago: every seed asked about, nothing grown; the groups of more than one file are named by their size.
    const archipelago = spatialScope(graph, links, startOf(graph, links, "flow", flow), startHops("flow"), flow);
    expect(archipelago.hops).toEqual(new Map([["c", 0], ["g", 0], ["x", 0]]));
    expect(archipelago.groups).toEqual(new Map([["c", 6], ["x", 2]]));
    // The pin on c grows its group; x's group stands by its dimmed seed and g by itself.
    const pinned = spatialScope(graph, links, new Set(["c"]), 1, flow);
    expect(pinned.hops).toEqual(new Map([["c", 0], ["b", 1], ["d", 1], ["f", 1], ["g", 2], ["x", 2]]));
    expect(pinned.groups).toEqual(new Map([["g", 1], ["x", 2]]));
    expect(pinned.beyond.get("x"), "a seed's count beyond is its own connections, not shown").toBe(1);
  });

  it("counts, for the spheres shown, the connected spheres the picture leaves out", () => {
    const scope = spatialScope(chain, chainLinks, new Set(["a"]), 1, flow);
    expect(scope.beyond).toEqual(new Map([["b", 1]]));
    const whole = spatialScope(chain, chainLinks, new Set(["c"]), 2, flow);
    expect(whole.beyond.size, "nothing connected is left out of the whole island").toBe(0);
    expect(spatialScope(chain, chainLinks, new Set(["c"]), 1, flow).beyond).toEqual(new Map([["b", 1], ["d", 1]]));
  });

  it("ignores attention that is not in the picture, counts a pair once however many links join it, and refuses a hop count that is not whole", () => {
    const doubled = [...chainLinks, link("a", "b", "type-reference"), link("b", "a")];
    const scope = spatialScope(chain, doubled, new Set(["a", "missing"]), 1, flow);
    expect(scope.hops).toEqual(new Map([["a", 0], ["b", 1], ["g", 2]]));
    expect(scope.beyond).toEqual(new Map([["b", 1]]));
    expect(() => spatialScope(chain, chainLinks, new Set(["a"]), 1.5, flow)).toThrow(/whole/);
    expect(() => spatialScope(chain, chainLinks, new Set(["a"]), -1, flow)).toThrow(/nonnegative/);
  });

  it("reaches only over the links that connect in the layout: references in flow, containment in structure", () => {
    const nodes = [node("directory:", { directoryPath: "" }), node("directory:src", { directoryPath: "src" }), node("src/a"), node("src/b"), node("lib/c")];
    const links = [link("directory:", "directory:src", "containment"), link("directory:src", "src/a", "containment"), link("directory:src", "src/b", "containment"), link("src/a", "lib/c")];
    // Over the references src/b is a group of its own, so its seed stands past the last hop; the hubs, joined by nothing
    // here, are the tree's and never a group of the picture.
    expect(spatialScope(nodes, links, new Set(["src/a"]), 2, flow).hops).toEqual(new Map([["src/a", 0], ["lib/c", 1], ["src/b", 3]]));
    // Over containment lib/c, which no directory holds in this fixture, is the group the hops cannot reach.
    expect(spatialScope(nodes, links, new Set(["src/a"]), 2, structure).hops).toEqual(new Map([["src/a", 0], ["directory:src", 1], ["directory:", 2], ["src/b", 2], ["lib/c", 3]]));
    // The root with its children in full and its grandchildren one hop further: the structure start.
    expect(spatialScope(nodes, links, new Set(["directory:"]), 2, structure).hops).toEqual(new Map([["directory:", 0], ["directory:src", 1], ["src/a", 2], ["src/b", 2], ["lib/c", 3]]));
  });

  it("expands file seeds in Structure to their immediate parent hub so 1 hop reaches siblings and child folders", () => {
    const nodes = [
      node("directory:", { directoryPath: "" }),
      node("directory:PaymentService", { directoryPath: "PaymentService" }),
      node("directory:PaymentService/Data", { directoryPath: "PaymentService/Data" }),
      node("PaymentService/PaymentService.cs"),
      node("PaymentService/App.config"),
      node("PaymentService/Data/Payment.cs")
    ];
    const links = [
      link("directory:", "directory:PaymentService", "containment"),
      link("directory:PaymentService", "PaymentService/PaymentService.cs", "containment"),
      link("directory:PaymentService", "PaymentService/App.config", "containment"),
      link("directory:PaymentService", "directory:PaymentService/Data", "containment"),
      link("directory:PaymentService/Data", "PaymentService/Data/Payment.cs", "containment")
    ];
    const seeds = structureSeeds(nodes, links, new Set(["PaymentService/PaymentService.cs"]));
    expect([...seeds].sort()).toEqual(["PaymentService/PaymentService.cs", "directory:PaymentService"]);
    const oneHop = spatialScope(nodes, links, seeds, 1, structure);
    expect([...oneHop.hops.keys()].sort()).toEqual([
      "PaymentService/App.config",
      "PaymentService/PaymentService.cs",
      "directory:",
      "directory:PaymentService",
      "directory:PaymentService/Data"
    ]);
    // Multi-file path seeds in Structure likewise expand to their parent hubs so siblings and the shared parent
    // folder enter at 1 containment hop while distant branches stay excluded.
    const pathNodes = [
      node("directory:", { directoryPath: "" }),
      node("directory:src", { directoryPath: "src" }),
      node("directory:src/core", { directoryPath: "src/core" }),
      node("directory:src/app", { directoryPath: "src/app" }),
      node("directory:lib", { directoryPath: "lib" }),
      node("src/core/model.ts"),
      node("src/core/util.ts"),
      node("src/app/view.ts"),
      node("lib/legacy.ts")
    ];
    const pathLinks = [
      link("directory:", "directory:src", "containment"),
      link("directory:", "directory:lib", "containment"),
      link("directory:src", "directory:src/core", "containment"),
      link("directory:src", "directory:src/app", "containment"),
      link("directory:src/core", "src/core/model.ts", "containment"),
      link("directory:src/core", "src/core/util.ts", "containment"),
      link("directory:src/app", "src/app/view.ts", "containment"),
      link("directory:lib", "lib/legacy.ts", "containment")
    ];
    const pathExpanded = structureSeeds(pathNodes, pathLinks, new Set(["src/core/model.ts", "src/app/view.ts"]));
    const pathScope = spatialScope(pathNodes, pathLinks, pathExpanded, 1, structure);
    expect(pathScope.hops.has("src/core/util.ts")).toBe(true);
    expect(pathScope.hops.has("directory:src")).toBe(true);
    expect(pathScope.hops.has("lib/legacy.ts")).toBe(false);
  });

  it("stands a tree by its top hub when the hops reach nothing of it, as a group stands by its seed", () => {
    const nodes = [node("directory:", { directoryPath: "" }), node("directory:src", { directoryPath: "src" }), node("src/a"), node("src/b"), node("readme")];
    const links = [link("directory:", "directory:src", "containment"), link("directory:", "readme", "containment"),
      link("directory:src", "src/a", "containment"), link("directory:src", "src/b", "containment")];
    // Asked about a file the picture does not hold, as at a moment before its birth: the root alone, one past the hops,
    // named by the tree's three files; before, the tree was seeded by its first file by id, a handle of nothing.
    const absent = spatialScope(nodes, links, new Set(["src/born-later"]), 2, structure);
    expect(absent.hops).toEqual(new Map([["directory:", 3]]));
    expect(absent.groups).toEqual(new Map([["directory:", 3]]));
    // Reached, the tree needs no handle; a root asked about alone is named by its files.
    expect(spatialScope(nodes, links, new Set(["src/a"]), 1, structure).groups.size).toBe(0);
    expect(spatialScope(nodes, links, new Set(["directory:"]), 0, structure).groups).toEqual(new Map([["directory:", 3]]));
    // In Connections the same files are three lone seeds, and the hubs, joined by no reference, are no group of the picture's.
    expect(spatialScope(nodes, links, new Set(["src/born-later"]), 2, flow).hops).toEqual(new Map([["src/a", 3], ["src/b", 3], ["readme", 3]]));
  });
});

describe("where a picture starts with nothing asked about", () => {
  const nodes = [node("src/main.ts"), node("src/style.css"), node("src/hub.ts"),
    node("src/a.ts"), node("src/b.ts"), node("related:README.md", { archetype: "related-doc" }), node("directory:", { directoryPath: "" }), node("directory:src", { directoryPath: "src" })];
  const links = [link("src/hub.ts", "src/a.ts"), link("src/hub.ts", "src/b.ts"), link("src/hub.ts", "src/main.ts"), link("src/a.ts", "related:README.md", "related-doc"),
    link("src/b.ts", "related:README.md", "related-doc"), link("src/main.ts", "related:README.md", "related-doc"), link("src/hub.ts", "related:README.md", "related-doc"),
    link("directory:", "directory:src", "containment"), link("directory:src", "src/main.ts", "containment")];

  it("starts the structure layout at the scan root's hub, with one hop around it", () => {
    expect(startOf(nodes, links, "structure", structure)).toEqual(new Set(["directory:"]));
    expect(startHops("structure")).toBe(1);
  });

  it("starts the flow layout at the archipelago: every group's most connected file, a lone file its own seed, and nothing grown", () => {
    // The document is cited by four files and the hub file connects to four: the file seeds the group, since a
    // document or a hub seeds nothing a file is in; the stylesheet, wired to nothing, is a group of one.
    expect(startOf(nodes, links, "flow", flow)).toEqual(new Set(["src/hub.ts", "src/style.css"]));
    expect(startHops("flow")).toBe(0);
    // A document alone in the picture is a group of one, seeded by itself.
    expect(startOf([...nodes, node("related:LONE.md", { archetype: "related-doc" })], links, "flow", flow))
      .toEqual(new Set(["src/hub.ts", "src/style.css", "related:LONE.md"]));
  });

  it("seeds a group by its most connected file, ties by id, and has no start for an empty picture", () => {
    expect(startOf([node("z"), node("y")], [link("z", "y")], "flow", flow)).toEqual(new Set(["y"]));
    expect(startOf([node("z"), node("y"), node("x")], [link("z", "y"), link("z", "x")], "flow", flow)).toEqual(new Set(["z"]));
    expect(startOf([], [], "flow", flow)).toEqual(new Set());
    // A structure picture without a root hub (none built yet) starts as the flow one would.
    expect(startOf([node("lone")], [], "structure", structure)).toEqual(new Set(["lone"]));
  });
});

describe("Scan-root Flow emergent Leiden communities adapter", () => {
  it("delegates cleanly to the shared engine with shell ids, disambiguated hub names, directory independence, and modularity floor", () => {
    expect(isCommunityShellId(communityShellId("src/a.ts"))).toBe(true);
    expect(isCommunityShellId(subCommunityShellId("src/a.ts"))).toBe(true);
    expect(isCommunityShellId("shell:src")).toBe(false);

    // Five tightly connected cliques joined sparsely in a ring, with colliding hub basenames (`index.ts`).
    const cliques = ["alpha", "beta", "gamma", "delta", "epsilon"];
    const nodes: StartableNode[] = [];
    const links: SpatialLink<StartableNode>[] = [];
    for (const name of cliques) {
      const ids = [`${name}/index.ts`, `${name}/a.ts`, `${name}/b.ts`, `${name}/c.ts`, `${name}/d.ts`, `${name}/e.ts`];
      for (const id of ids) nodes.push(node(id, { codeRelativePath: id }));
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
        links.push({ source: ids[i], target: ids[j], count: i === 0 ? 4 : 2, kind: "dependency" });
      }
    }
    for (let c = 0; c < cliques.length; c++) {
      links.push({ source: `${cliques[c]}/index.ts`, target: `${cliques[(c + 1) % cliques.length]}/index.ts`, count: 1, kind: "dependency" });
    }
    const members = nodes.map(n => n.id);
    const comms = emergentCommunities(nodes, links, members, flow, { maxCommunities: 8, minCommunities: 5 });
    expect(comms).toHaveLength(5);
    for (const comm of comms) {
      const prefix = comm.hub.split("/")[0];
      expect(comm.files).toHaveLength(6);
      expect(comm.files.every(id => id.startsWith(`${prefix}/`))).toBe(true);
      expect(comm.name).toBe(`${prefix}/index.ts`);
      expect(isCommunityShellId(comm.id)).toBe(true);
      // Cohesive 6-file clique produces zero fake sub-communities and zero 1-cell embryos.
      expect(comm.subCommunities).toEqual([]);
    }
    // Identical partition when input arrays are reversed or directory paths scrambled.
    const reversed = emergentCommunities([...nodes].reverse(), [...links].reverse(), [...members].reverse(), flow, { maxCommunities: 8, minCommunities: 5 });
    expect(reversed).toEqual(comms);
    const scrambledNodes = nodes.map(n => ({ ...n, codeRelativePath: `flat/${n.id.replace("/", "_")}` }));
    const scrambled = emergentCommunities(scrambledNodes, links, members, flow, { maxCommunities: 8, minCommunities: 5 });
    expect(scrambled.map(c => c.files)).toEqual(comms.map(c => c.files));

    // Flat complete clique refuses to split (modularity floor guard).
    const cliqueNodes = Array.from({ length: 16 }, (_, i) => node(`c/f${i}.ts`, { codeRelativePath: `c/f${i}.ts` }));
    const cliqueLinks: SpatialLink<StartableNode>[] = [];
    for (let i = 0; i < cliqueNodes.length; i++) for (let j = i + 1; j < cliqueNodes.length; j++) {
      cliqueLinks.push({ source: cliqueNodes[i].id, target: cliqueNodes[j].id, count: 1, kind: "dependency" });
    }
    expect(emergentCommunities(cliqueNodes, cliqueLinks, cliqueNodes.map(n => n.id), flow)).toEqual([]);
  });

  it("preserves emergent code communities and code hub names when Show Docs adds cross-cutting related-doc nodes", () => {
    const cliques = ["alpha", "beta", "gamma", "delta", "epsilon"];
    const codeNodes: StartableNode[] = [];
    const codeLinks: SpatialLink<StartableNode>[] = [];
    for (const name of cliques) {
      const ids = [`${name}/index.ts`, `${name}/a.ts`, `${name}/b.ts`, `${name}/c.ts`, `${name}/d.ts`, `${name}/e.ts`];
      for (const id of ids) codeNodes.push(node(id, { codeRelativePath: id, archetype: "implementation" }));
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
        codeLinks.push({ source: ids[i], target: ids[j], count: i === 0 ? 4 : 2, kind: "dependency" });
      }
    }
    for (let c = 0; c < cliques.length; c++) {
      codeLinks.push({ source: `${cliques[c]}/index.ts`, target: `${cliques[(c + 1) % cliques.length]}/index.ts`, count: 1, kind: "dependency" });
    }
    const pureCode = emergentCommunities(codeNodes, codeLinks, codeNodes.map(n => n.id), flow, { maxCommunities: 8, minCommunities: 5 });

    // Add a doc citing mostly alpha plus a cross-cutting session log citing all 5 cliques, plus a doc->doc chain.
    const docNodes: StartableNode[] = [
      node("related:docs/alpha.md", { codeRelativePath: "docs/alpha.md", archetype: "related-doc" }),
      node("related:docs/alpha-notes.md", { codeRelativePath: "docs/alpha-notes.md", archetype: "related-doc" }),
      node("related:docs/session-log.md", { codeRelativePath: "docs/session-log.md", archetype: "related-doc" })
    ];
    const docLinks: SpatialLink<StartableNode>[] = [
      { source: "related:docs/alpha.md", target: "alpha/index.ts", count: 3, kind: "cited-by" },
      { source: "related:docs/alpha.md", target: "alpha/a.ts", count: 2, kind: "cited-by" },
      { source: "related:docs/alpha-notes.md", target: "related:docs/alpha.md", count: 1, kind: "related-doc" },
      ...cliques.map(name => ({ source: "related:docs/session-log.md", target: `${name}/index.ts`, count: 1, kind: "cited-by" as const })),
      { source: "related:docs/session-log.md", target: "beta/a.ts", count: 2, kind: "cited-by" }
    ];

    const withDocsNodes = [...codeNodes, ...docNodes];
    const withDocsLinks = [...codeLinks, ...docLinks];
    const withDocs = emergentCommunities(withDocsNodes, withDocsLinks, withDocsNodes.map(n => n.id), flow, { maxCommunities: 8, minCommunities: 5 });

    // Same 5 macro code communities and code hubs — docs never collapse or rename code hubs.
    expect(withDocs.map(c => ({ id: c.id, hub: c.hub, name: c.name }))).toEqual(pureCode.map(c => ({ id: c.id, hub: c.hub, name: c.name })));
    // Every code file stays in its identical code community.
    for (let i = 0; i < pureCode.length; i++) {
      expect(withDocs[i].files.filter(id => !id.startsWith("related:"))).toEqual(pureCode[i].files);
    }
    // Docs attach deterministically to their strongest-linked code community (and doc->doc chains follow).
    const alphaComm = withDocs.find(c => c.hub === "alpha/index.ts")!;
    const betaComm = withDocs.find(c => c.hub === "beta/index.ts")!;
    expect(alphaComm.files).toContain("related:docs/alpha.md");
    expect(alphaComm.files).toContain("related:docs/alpha-notes.md");
    expect(betaComm.files).toContain("related:docs/session-log.md");
  });
});
