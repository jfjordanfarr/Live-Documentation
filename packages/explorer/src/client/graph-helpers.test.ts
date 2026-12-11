import { describe, expect, it } from "vitest";

import type { RelatedDocLink } from "../shared/staticExplorerData";
import type { ExplorerNodePayload } from "../shared/types";
import {
  buildDocCoverageMap,
  buildTestCoverageMap,
  filePathOf,
  isRelatedDocId,
  projectRelatedDocuments,
  relatedDocNodeId,
  relatedDocPathOf,
  resolveLinkEndpoint,
  withRelatedDocuments
} from "./graph-helpers";

describe("buildDocCoverageMap", () => {
  it("returns an empty map for undefined or empty relatedDocLinks", () => {
    expect(buildDocCoverageMap(undefined).size).toBe(0);
    expect(buildDocCoverageMap([]).size).toBe(0);
  });

  it("collects both cites and cited-by links keyed by sourceId", () => {
    const links: RelatedDocLink[] = [
      { sourceId: "src/palette.ts", targetPath: "docs/colour-pass.md", direction: "cites" },
      { sourceId: "src/palette.ts", targetPath: "docs/design-system.md", direction: "cited-by" },
      { sourceId: "src/index.ts", targetPath: "README.md", direction: "cited-by" }
    ];

    const map = buildDocCoverageMap(links);
    expect(map.size).toBe(2);
    expect(map.get("src/palette.ts")).toEqual([
      { path: "docs/colour-pass.md", direction: "cites" },
      { path: "docs/design-system.md", direction: "cited-by" }
    ]);
    expect(map.get("src/index.ts")).toEqual([
      { path: "README.md", direction: "cited-by" }
    ]);
  });

  it("deduplicates identical (path, direction) entries while preserving distinct directions for the same doc", () => {
    const links: RelatedDocLink[] = [
      { sourceId: "src/app.ts", targetPath: "docs/guide.md", direction: "cites" },
      { sourceId: "src/app.ts", targetPath: "docs/guide.md", direction: "cites" },
      { sourceId: "src/app.ts", targetPath: "docs/guide.md", direction: "cited-by" }
    ];

    const map = buildDocCoverageMap(links);
    expect(map.get("src/app.ts")).toEqual([
      { path: "docs/guide.md", direction: "cites" },
      { path: "docs/guide.md", direction: "cited-by" }
    ]);
  });

  it("skips entries with empty sourceId or targetPath", () => {
    const links: RelatedDocLink[] = [
      { sourceId: "", targetPath: "docs/a.md", direction: "cites" },
      { sourceId: "src/a.ts", targetPath: "", direction: "cited-by" },
      { sourceId: "src/a.ts", targetPath: "docs/valid.md", direction: "cites" }
    ];

    const map = buildDocCoverageMap(links);
    expect(map.size).toBe(1);
    expect(map.get("src/a.ts")).toEqual([{ path: "docs/valid.md", direction: "cites" }]);
  });
});

describe("buildTestCoverageMap", () => {
  const makeNode = (id: string, name: string, archetype: string): ExplorerNodePayload => ({
    id,
    name,
    codePath: id,
    codeRelativePath: id,
    archetype,
    dependencies: [],
    dependents: [],
    missingDependencies: [],
    publicSymbols: []
  });

  it("maps test -> implementation links and skips test -> test links", () => {
    const impl = makeNode("src/a.ts", "a.ts", "implementation");
    const testA = makeNode("src/a.test.ts", "a.test.ts", "test");
    const testB = makeNode("src/b.test.ts", "b.test.ts", "test");
    const nodesById = new Map([impl, testA, testB].map(n => [n.id, n]));

    const coverage = buildTestCoverageMap(
      {
        nodes: [impl, testA, testB],
        links: [
          { source: testA.id, target: impl.id, kind: "dependency" },
          { source: testA.id, target: impl.id, kind: "dependency" },
          { source: testA.id, target: testB.id, kind: "dependency" }
        ],
        stats: { nodes: 3, links: 3, references: 3 }
      },
      resolveLinkEndpoint,
      nodesById
    );

    expect(coverage.get(impl.id)).toEqual([testA]);
    expect(coverage.has(testB.id)).toBe(false);
  });

  it("does not grant Test-backed coverage from non-code config manifests like tests/tsconfig.json while letting code tests back JSON targets", () => {
    const baseConfig = makeNode("tsconfig.base.json", "tsconfig.base.json", "asset");
    const testConfig = makeNode("tests/tsconfig.json", "tsconfig.json", "test");
    const schema = makeNode("src/schema.json", "schema.json", "asset");
    const schemaTest = makeNode("tests/schema.test.ts", "schema.test.ts", "test");
    const nodesById = new Map([baseConfig, testConfig, schema, schemaTest].map(n => [n.id, n]));

    const coverage = buildTestCoverageMap(
      {
        nodes: [baseConfig, testConfig, schema, schemaTest],
        links: [
          { source: testConfig.id, target: baseConfig.id, kind: "dependency" },
          { source: schemaTest.id, target: schema.id, kind: "dependency" }
        ],
        stats: { nodes: 4, links: 2, references: 2 }
      },
      resolveLinkEndpoint,
      nodesById
    );

    expect(coverage.has(baseConfig.id)).toBe(false);
    expect(coverage.get(schema.id)).toEqual([schemaTest]);
  });
});

describe("shared related-document projection for 2D and 3D (Show Docs)", () => {
  const makeNode = (id: string, archetype = "implementation"): ExplorerNodePayload => ({
    id,
    name: id.split("/").pop() ?? id,
    codePath: id,
    codeRelativePath: id,
    archetype,
    dependencies: [],
    dependents: [],
    missingDependencies: [],
    publicSymbols: ["run"]
  });

  it("identifies and strips the related: prefix uniformly", () => {
    const id = relatedDocNodeId("docs/architecture.md");
    expect(id).toBe("related:docs/architecture.md");
    expect(isRelatedDocId(id)).toBe(true);
    expect(isRelatedDocId("src/app.ts")).toBe(false);
    expect(relatedDocPathOf(id)).toBe("docs/architecture.md");
    expect(relatedDocPathOf("src/app.ts")).toBeNull();
    expect(filePathOf(id)).toBe("docs/architecture.md");
    expect(filePathOf("src/app.ts")).toBe("src/app.ts");
  });

  it("projects cites and cited-by links into one shared document graph and respects allowedSources", () => {
    const base = {
      nodes: [makeNode("src/a.ts"), makeNode("src/b.ts")],
      links: [{ source: "src/a.ts", target: "src/b.ts", kind: "dependency", referenceCount: 1 }],
      stats: { nodes: 2, links: 1, references: 1 }
    };
    const docLinks: RelatedDocLink[] = [
      { sourceId: "src/a.ts", targetPath: "docs/guide.md", direction: "cites" },
      { sourceId: "src/a.ts", targetPath: "docs/guide.md", direction: "cited-by" },
      { sourceId: "src/b.ts", targetPath: "README.md", direction: "cited-by" },
      { sourceId: "related:README.md", targetPath: "docs/guide.md", direction: "cites" },
      // Dangling source is ignored.
      { sourceId: "src/missing.ts", targetPath: "docs/orphan.md", direction: "cites" }
    ];

    const projected = projectRelatedDocuments(base, docLinks);
    expect(projected.nodes.map(n => n.id).sort()).toEqual(["related:README.md", "related:docs/guide.md"]);
    const guide = projected.nodes.find(n => n.id === "related:docs/guide.md")!;
    expect(guide).toMatchObject({
      archetype: "related-doc",
      name: "guide.md",
      codePath: "docs/guide.md",
      codeRelativePath: "docs/guide.md",
      publicSymbols: []
    });
    expect(projected.links).toEqual([
      { source: "src/a.ts", target: "related:docs/guide.md", kind: "related-doc", referenceCount: 1 },
      { source: "related:docs/guide.md", target: "src/a.ts", kind: "cited-by", referenceCount: 1 },
      { source: "related:README.md", target: "src/b.ts", kind: "cited-by", referenceCount: 1 },
      { source: "related:README.md", target: "related:docs/guide.md", kind: "related-doc", referenceCount: 1 }
    ]);

    // withRelatedDocuments appends projected nodes and links cleanly without mutating the source graph.
    const merged = withRelatedDocuments(base, docLinks);
    expect(base.nodes).toHaveLength(2);
    expect(merged.nodes.map(n => n.id).sort()).toEqual(["related:README.md", "related:docs/guide.md", "src/a.ts", "src/b.ts"]);
    expect(merged.links).toHaveLength(5);
    expect(withRelatedDocuments(base, undefined)).toBe(base);

    // Docs-only mode (empty allowedSources): documents and doc->doc edges survive without dangling edges to hidden files.
    const docsOnly = projectRelatedDocuments(base, docLinks, { allowedSources: new Set() });
    expect(docsOnly.nodes.map(n => n.id).sort()).toEqual(["related:README.md", "related:docs/guide.md"]);
    expect(docsOnly.links).toEqual([
      { source: "related:README.md", target: "related:docs/guide.md", kind: "related-doc", referenceCount: 1 }
    ]);
  });

  it("derives Documented backing marks directly from graph.links for first-class document nodes without relatedDocLinks", () => {
    const impl = makeNode("src/app.ts", "implementation");
    const readme = makeNode("README.md", "document");
    const guide = makeNode("docs/guide.md", "document");
    const nodesById = new Map([impl, readme, guide].map(n => [n.id, n]));

    const coverage = buildDocCoverageMap(
      {
        links: [
          { source: "README.md", target: "src/app.ts", kind: "cited-by", referenceCount: 1 },
          { source: "src/app.ts", target: "docs/guide.md", kind: "related-doc", referenceCount: 1 },
          { source: "README.md", target: "docs/guide.md", kind: "related-doc", referenceCount: 1 }
        ]
      },
      resolveLinkEndpoint,
      nodesById
    );

    expect(coverage.get("src/app.ts")).toEqual([
      { path: "README.md", direction: "cited-by" },
      { path: "docs/guide.md", direction: "cites" }
    ]);
    // Doc -> doc links do not mark documents as documented code files.
    expect(coverage.has("README.md")).toBe(false);
    expect(coverage.has("docs/guide.md")).toBe(false);
  });

  it("never synthesizes duplicate related: nodes when target documents already exist as first-class document nodes", () => {
    const base = {
      nodes: [makeNode("src/a.ts", "implementation"), makeNode("README.md", "document")],
      links: [],
      stats: { nodes: 2, links: 0, references: 0 }
    };
    const docLinks: RelatedDocLink[] = [
      { sourceId: "src/a.ts", targetPath: "README.md", direction: "cites" },
      { sourceId: "src/a.ts", targetPath: "archive/legacy.md", direction: "cites" }
    ];

    const projected = projectRelatedDocuments(base, docLinks);
    expect(projected.nodes.map(n => n.id)).toEqual(["related:archive/legacy.md"]);
    expect(projected.links).toEqual([
      { source: "src/a.ts", target: "README.md", kind: "related-doc", referenceCount: 1 },
      { source: "src/a.ts", target: "related:archive/legacy.md", kind: "related-doc", referenceCount: 1 }
    ]);

    // Docs-only mode where allowedSources contains only first-class document nodes still surfaces legacy related docs.
    const docsOnly = projectRelatedDocuments(base, docLinks, { allowedSources: new Set(["README.md"]) });
    expect(docsOnly.nodes.map(n => n.id)).toEqual(["related:archive/legacy.md"]);
    expect(docsOnly.links).toEqual([]);
  });
});
