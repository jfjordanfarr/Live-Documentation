import { expect, it } from "vitest";

import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../shared/types";
import { fileAllowedByFilters, isCodeArchetype } from "../types";
import { directoryNodeId, labelNamesOf, spatialGraphOf, type LabelledNode } from "./forceGraphData";

const node = (id: string, symbols = 0): ExplorerNodePayload => ({ id, name: id, codePath: id, codeRelativePath: id,
  archetype: "implementation", publicSymbols: Array.from({ length: symbols }, (_, index) => `s${index}`),
  dependencies: [], dependents: [], missingDependencies: [] });
const graph = (): ExplorerGraphPayload => ({ nodes: [node("a"), node("b")], links: [
  { source: "a", target: "b", kind: "dependency", referenceCount: 3 },
  { source: { id: "b" }, target: { id: "a" }, kind: "type-reference", referenceCount: 2 }
], stats: { nodes: 2, links: 2, references: 2, dependenciesOutsideScan: 0 } });

it("shares one counted relationship for parallel and reciprocal facts without mutating the input graph", () => {
  const input = graph(), before = JSON.stringify(input);
  const data = spatialGraphOf(input, () => true);
  expect(data.links).toEqual([{ source: "a", target: "b", kind: "dependency", count: 5, forward: 3, backward: 2 }]);
  expect(data.nodes.every(file => file.directoryPath === undefined)).toBe(true);
  data.nodes[0].name = "changed copy";
  expect(JSON.stringify(input)).toBe(before);
});

it("includes authored documentation links while excluding hidden code sources and dangling sources", () => {
  const data = spatialGraphOf(graph(), file => file.id === "a", [
    { sourceId: "a", targetPath: "README.md", direction: "cites" }, { sourceId: "a", targetPath: "README.md", direction: "cites" },
    { sourceId: "related:README.md", targetPath: "design.md", direction: "cites" },
    { sourceId: "b", targetPath: "hidden.md", direction: "cites" }, { sourceId: "missing", targetPath: "dangling.md", direction: "cites" }
  ]);
  expect(data.nodes.map(file => file.id)).toEqual(["a", "related:README.md", "related:design.md"]);
  expect(data.nodes[1]).toMatchObject({ archetype: "related-doc", publicSymbols: [], codePath: "README.md" });
  expect(data.links).toEqual([
    { source: "a", target: "related:README.md", kind: "related-doc", count: 2, forward: 2, backward: 0 },
    { source: "related:README.md", target: "related:design.md", kind: "related-doc", count: 1, forward: 1, backward: 0 }
  ]);
});

it("draws a document's citation of a file from the document, apart from the file's citation of the document, each counted on its own", () => {
  const data = spatialGraphOf(graph(), () => true, [
    { sourceId: "a", targetPath: "docs/design.md", direction: "cites" },
    { sourceId: "a", targetPath: "docs/design.md", direction: "cited-by" }, { sourceId: "a", targetPath: "docs/design.md", direction: "cited-by" },
    { sourceId: "b", targetPath: "README.md", direction: "cited-by" },
    { sourceId: "missing", targetPath: "README.md", direction: "cited-by" }
  ]);
  expect(data.nodes.map(file => file.id)).toEqual(["a", "b", "related:docs/design.md", "related:README.md"]);
  expect(data.links).toEqual([
    { source: "a", target: "b", kind: "dependency", count: 5, forward: 3, backward: 2 },
    { source: "a", target: "related:docs/design.md", kind: "related-doc", count: 1, forward: 1, backward: 0 },
    { source: "related:docs/design.md", target: "a", kind: "cited-by", count: 2, forward: 2, backward: 0 },
    { source: "related:README.md", target: "b", kind: "cited-by", count: 1, forward: 1, backward: 0 }
  ]);
});

it("in the structure layout, hangs everything drawn from its directory and every directory from its parent, and collapses a hub that holds only one child", () => {
  const input: ExplorerGraphPayload = {
    nodes: [node("a/one.ts", 2), node("a/nested/two.ts", 5), node("ab/hidden.ts", 9), node("root.ts"), node("deep/chain/leaf.ts", 1)],
    links: [{ source: "a/one.ts", target: "a/nested/two.ts", kind: "dependency", referenceCount: 7 }],
    stats: { nodes: 5, links: 1, references: 1, dependenciesOutsideScan: 0 }
  };
  const before = JSON.stringify(input);
  const include = (file: ExplorerNodePayload): boolean => !file.id.startsWith("ab/");
  const docs = [{ sourceId: "a/one.ts", targetPath: "docs/readme.md", direction: "cites" as const }];
  const data = spatialGraphOf(input, include, docs, "structure");
  const hub = (path: string) => data.nodes.find(file => file.id === directoryNodeId(path));
  expect(data.nodes.filter(file => file.directoryPath !== undefined).map(file => file.directoryPath).sort()).toEqual(["", "a", "a/nested", "deep/chain", "docs"]);
  expect(hub("deep")).toBeUndefined();
  expect(hub("deep/chain")).toMatchObject({ name: "deep/chain", directoryFileCount: 1 });
  expect(hub("")).toMatchObject({ name: ".", directoryFileCount: 4 });
  // The document hangs from its own directory, but is not counted as a source file.
  expect(hub("a")!.directoryFileCount).toBe(2);
  expect(hub("docs")).toMatchObject({ directoryFileCount: 0 });
  // The references stay in the data, counted as in the connections layout; containment is one tree over everything drawn.
  expect(data.links.filter(link => link.kind !== "containment")).toEqual(spatialGraphOf(input, include, docs).links);
  const membership = data.links.filter(link => link.kind === "containment");
  expect(membership).toHaveLength(data.nodes.length - 1);
  expect(new Set(membership.map(link => link.target)).size).toBe(membership.length);
  expect(membership).toContainEqual({ source: directoryNodeId(""), target: directoryNodeId("deep/chain"), kind: "containment", count: 1, forward: 1, backward: 0 });
  expect(membership).toContainEqual({ source: directoryNodeId("a"), target: directoryNodeId("a/nested"), kind: "containment", count: 1, forward: 1, backward: 0 });
  expect(membership).toContainEqual({ source: directoryNodeId("docs"), target: "related:docs/readme.md", kind: "containment", count: 1, forward: 1, backward: 0 });
  expect(membership).not.toContainEqual(expect.objectContaining({ source: directoryNodeId(""), target: "a/nested/two.ts" }));
  expect(JSON.stringify(input)).toBe(before);
  expect(spatialGraphOf(input, () => false, [], "structure")).toEqual({ nodes: [], links: [] });
  expect(spatialGraphOf(input, include).nodes.every(file => file.directoryPath === undefined)).toBe(true);
});

it("keeps a scan root that holds only one directory, so that the tree always has its root", () => {
  const input: ExplorerGraphPayload = {
    nodes: [node("src/a.ts"), node("src/b.ts")], links: [], stats: { nodes: 2, links: 0, references: 0, dependenciesOutsideScan: 0 }
  };
  const data = spatialGraphOf(input, () => true, [], "structure");
  expect(data.nodes.map(file => file.id)).toEqual(["src/a.ts", "src/b.ts", directoryNodeId("src"), directoryNodeId("")]);
  expect(data.links).toEqual([
    { source: directoryNodeId("src"), target: "src/a.ts", kind: "containment", count: 1, forward: 1, backward: 0 },
    { source: directoryNodeId("src"), target: "src/b.ts", kind: "containment", count: 1, forward: 1, backward: 0 },
    { source: directoryNodeId(""), target: directoryNodeId("src"), kind: "containment", count: 1, forward: 1, backward: 0 }
  ]);
});

const file = (path: string): LabelledNode => ({ id: path, name: path.slice(path.lastIndexOf("/") + 1), codeRelativePath: path });
const hub = (directory: string): LabelledNode => ({ id: directoryNodeId(directory), name: directory.slice(directory.lastIndexOf("/") + 1), codeRelativePath: directory, directoryPath: directory });
const labels = (...nodes: LabelledNode[]): string[] => nodes.map(node => labelNamesOf(nodes).get(node.id)!);

it("names a file by its name alone when no other node shares it", () => {
  expect(labels(file("src/index.ts"), file("src/views/map.ts"), file("README.md"))).toEqual(["index.ts", "map.ts", "README.md"]);
});

it("names files that share a name by the shortest ending of their paths that tells them apart, up to the whole path", () => {
  expect(labels(file("a/x/index.ts"), file("b/x/index.ts"), file("c/index.ts"), file("a/x/other.ts")))
    .toEqual(["a/x/index.ts", "b/x/index.ts", "c/index.ts", "other.ts"]);
  expect(labels(file("index.ts"), file("lib/index.ts"), file("lib/deep/index.ts"))).toEqual(["index.ts", "lib/index.ts", "deep/index.ts"]);

  // Disambiguates visible files against a wider full-scan universe even when the colliding copy is hidden,
  // while leaving unique basenames untouched and ignoring hidden directory hubs.
  const universe = [
    file("Gateway/Controllers/PaymentsController.cs"),
    file("Portal/Controllers/PaymentsController.cs"),
    file("Gateway/Program.cs"),
    hub("Program.cs")
  ];
  const visible = [file("Gateway/Controllers/PaymentsController.cs"), file("Gateway/Program.cs")];
  const named = labelNamesOf(visible, undefined, universe);
  expect(named.get("Gateway/Controllers/PaymentsController.cs")).toBe("Gateway/Controllers/PaymentsController.cs");
  expect(named.get("Gateway/Program.cs")).toBe("Program.cs");
});

it("shortens a folder landmark only when the two ends still identify the file in the whole picture", () => {
  const nodes = ["c", "cpp", "go"].map(language => file(`programs/${language}/rosetta/expected/compiler-edges.json`));
  const landmarks = new Set(nodes.slice(0, 2).map(n => n.id));
  const names = labelNamesOf([...nodes, file("tools/c/tests/compiler-edges.json")], landmarks);
  expect(names.get(nodes[0].id)).toBe("c/rosetta/expected/compiler-edges.json");
  expect(names.get(nodes[1].id)).toBe("cpp/…/compiler-edges.json");
  expect(names.get(nodes[2].id)).toBe("go/rosetta/expected/compiler-edges.json");
});

it("names a directory hub by its path and the scan root by name, counting hubs among the names a file must differ from", () => {
  expect(labels(hub(""), hub("src/views"), file("src/views/map.ts"))).toEqual([".", "src/views", "map.ts"]);
  expect(labels(hub("docs/notes"), file("docs/notes"), file("other/docs/notes"))).toEqual(["docs/notes", "docs/notes", "other/docs/notes"]);
});

it("names every node once, the same as asking every node about every other, without touching the nodes", () => {
  const nodes = Array.from({ length: 300 }, (_, index) => file(`${["app", "lib", "app/lib"][index % 3]}/${index % 7}/${index % 5 ? "mod" : "index"}.ts`));
  const before = JSON.stringify(nodes);
  const named = labelNamesOf(nodes);
  const expected = new Map(nodes.map(node => {
    let name = node.name;
    if (nodes.some(other => other.id !== node.id && other.name === name)) {
      const parts = node.codeRelativePath.split("/");
      for (let count = 2; count <= parts.length; count++) {
        name = parts.slice(-count).join("/");
        if (!nodes.some(other => other.id !== node.id && (other.codeRelativePath === name || other.codeRelativePath.endsWith("/" + name)))) break;
      }
    }
    return [node.id, name];
  }));
  expect(named.size).toBe(new Set(nodes.map(node => node.id)).size);
  expect(named).toEqual(expected);
  expect(JSON.stringify(nodes)).toBe(before);
});

it("surfaces documentation nodes and doc-to-doc links in docs-only mode when every source file is filtered out, without dangling edges (2026-12-05)", () => {
  const relatedDocLinks = [
    { sourceId: "a", targetPath: "README.md", direction: "cites" as const },
    { sourceId: "b", targetPath: "docs/guide.md", direction: "cited-by" as const },
    { sourceId: "related:README.md", targetPath: "docs/guide.md", direction: "cites" as const },
    { sourceId: "missing", targetPath: "dangling.md", direction: "cites" as const }
  ];
  const flow = spatialGraphOf(graph(), () => false, relatedDocLinks, "flow");
  expect(flow.nodes.map(file => file.id).sort()).toEqual(["related:README.md", "related:docs/guide.md"]);
  expect(flow.nodes.every(file => file.archetype === "related-doc")).toBe(true);
  // Only the doc-to-doc link survives; no dangling edges to hidden source files `a` or `b`.
  expect(flow.links).toEqual([
    { source: "related:README.md", target: "related:docs/guide.md", kind: "related-doc", count: 1, forward: 1, backward: 0 }
  ]);

  // In Structure layout, standalone docs hang from their directory hubs and the scan root cleanly.
  const structure = spatialGraphOf(graph(), () => false, relatedDocLinks, "structure");
  expect(structure.nodes.filter(file => file.archetype === "related-doc").map(file => file.id).sort())
    .toEqual(["related:README.md", "related:docs/guide.md"]);
  expect(structure.nodes.filter(file => file.directoryPath !== undefined).map(file => file.directoryPath).sort())
    .toEqual(["", "docs"]);
  expect(structure.links).toContainEqual({ source: directoryNodeId(""), target: "related:README.md", kind: "containment", count: 1, forward: 1, backward: 0 });
  expect(structure.links).toContainEqual({ source: directoryNodeId("docs"), target: "related:docs/guide.md", kind: "containment", count: 1, forward: 1, backward: 0 });
  expect(structure.links).toContainEqual({ source: "related:README.md", target: "related:docs/guide.md", kind: "related-doc", count: 1, forward: 1, backward: 0 });
});

it("applies one identical exclusion rule across all five Display switches: Show Code, Show Tests, Show Assets, Show Docs, and Show Unsupported Files (2026-12-06)", () => {
  for (const codeKind of ["implementation", "component", "interaction", "data-model", "workflow", "integration", "stub", "", undefined]) {
    expect(isCodeArchetype(codeKind), String(codeKind)).toBe(true);
    expect(fileAllowedByFilters(codeKind, { showCode: false, showTests: true, showAssets: true, showDocs: true, showUnsupported: true })).toBe(false);
    expect(fileAllowedByFilters(codeKind, { showCode: true, showTests: false, showAssets: false, showDocs: false, showUnsupported: false })).toBe(true);
  }
  for (const nonCode of ["test", "asset", "unsupported", "related-doc", "document", "directory", "shell", "root-unsupported"]) {
    expect(isCodeArchetype(nonCode), nonCode).toBe(false);
  }
  const allOn = { showCode: true, showTests: true, showAssets: true, showDocs: true, showUnsupported: true };
  // Each of the five Display checkboxes controls only its own archetype with identical exclusion semantics in 2D and 3D.
  const cases = [
    ["implementation", "showCode"],
    ["test", "showTests"],
    ["asset", "showAssets"],
    ["related-doc", "showDocs"],
    ["unsupported", "showUnsupported"]
  ] as const;
  for (const [archetype, key] of cases) {
    expect(fileAllowedByFilters(archetype, allOn), `${archetype} allowed when all on`).toBe(true);
    expect(fileAllowedByFilters(archetype, { ...allOn, [key]: false }), `${archetype} excluded when ${key} off`).toBe(false);
    for (const [otherArchetype, otherKey] of cases) {
      if (otherKey === key) continue;
      expect(fileAllowedByFilters(otherArchetype, { ...allOn, [key]: false }), `${otherArchetype} unaffected when ${key} off`).toBe(true);
    }
  }
  expect(fileAllowedByFilters("document", { ...allOn, showDocs: false })).toBe(false);
  expect(fileAllowedByFilters("document", allOn)).toBe(true);
});

it("preserves direction and kind for first-class document links without flipping endpoints alphabetically or duplicating related: nodes", () => {
  const input: ExplorerGraphPayload = {
    nodes: [
      node("src/a.ts", 2),
      { ...node("README.md", 3), archetype: "document" },
      { ...node("docs/api.md", 2), archetype: "document" }
    ],
    links: [
      { source: "README.md", target: "src/a.ts", kind: "cited-by", referenceCount: 2 },
      { source: "README.md", target: "docs/api.md", kind: "related-doc", referenceCount: 1 },
      { source: "src/a.ts", target: "docs/api.md", kind: "related-doc", referenceCount: 1 }
    ],
    stats: { nodes: 3, links: 3, references: 4, dependenciesOutsideScan: 0 }
  };
  // Even if relatedDocLinks also mentions README.md, no duplicate `related:README.md` is created.
  const data = spatialGraphOf(input, () => true, [
    { sourceId: "src/a.ts", targetPath: "README.md", direction: "cites" }
  ], "structure");
  expect(data.nodes.some(n => n.id.startsWith("related:"))).toBe(false);
  const docLinks = data.links.filter(l => l.kind === "cited-by" || l.kind === "related-doc");
  expect(docLinks).toEqual([
    { source: "README.md", target: "src/a.ts", kind: "cited-by", count: 2, forward: 2, backward: 0 },
    { source: "README.md", target: "docs/api.md", kind: "related-doc", count: 1, forward: 1, backward: 0 },
    { source: "src/a.ts", target: "docs/api.md", kind: "related-doc", count: 1, forward: 1, backward: 0 },
    { source: "src/a.ts", target: "README.md", kind: "related-doc", count: 1, forward: 1, backward: 0 }
  ]);
  // Directory hubs do not count first-class `document` files as code files.
  const docsHub = data.nodes.find(n => n.id === directoryNodeId("docs"));
  const rootHub = data.nodes.find(n => n.id === directoryNodeId(""));
  expect(docsHub?.directoryFileCount).toBe(0);
  expect(docsHub?.directoryDocCount).toBe(1);
  expect(rootHub?.directoryFileCount).toBe(1);
  expect(rootHub?.directoryDocCount).toBe(2);
});

it("names the root without changing its directory address", () => {
  const data = spatialGraphOf(graph(), () => true, [], "structure", "Portal");
  expect(labelNamesOf(data.nodes).get(directoryNodeId(""))).toBe("Portal");
  expect(data.nodes.find(n => n.directoryPath === "")?.codeRelativePath).toBe("");
});
