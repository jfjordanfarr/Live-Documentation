import { describe, expect, it } from "vitest";

import type { RelatedDocLink } from "../shared/staticExplorerData";
import type { ExplorerNodePayload } from "../shared/types";
import { buildDocCoverageMap, buildTestCoverageMap, resolveLinkEndpoint } from "./graph-helpers";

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
    docPath: `${id}.md`,
    docRelativePath: `${id}.md`,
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
});
