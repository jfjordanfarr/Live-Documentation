/** Check which file and symbol pairs the 2D map can draw on a path or a self-loop. */
import { describe, expect, it } from "vitest";

import type { ExplorerNodePayload, ExplorerPublicSymbol, ExplorerTypeReference } from "../../../shared/types";
import { buildSelfLoopEdges, pathSteps } from "./subgraph-builder";

describe("subgraph-builder", () => {
  /**
   * Creates a minimal node for testing.
   */
  function createNode(id: string, overrides: Partial<ExplorerNodePayload> = {}): ExplorerNodePayload {
    return {
      id,
      name: id,
      codePath: `/${id}`,
      codeRelativePath: id,
      archetype: "implementation",
      dependencies: [],
      dependents: [],
      missingDependencies: [],
      publicSymbols: [],
      ...overrides
    };
  }

  /**
   * Creates a public symbol with optional type references.
   */
  function createSymbol(
    name: string,
    typeReferences?: Array<{ typeName: string; isResolved: boolean; targetId?: string }>
  ): ExplorerPublicSymbol {
    return {
      name,
      typeReferences: typeReferences?.map((ref): ExplorerTypeReference => ({
        typeName: ref.typeName,
        role: "return", // Default role for testing
        isResolved: ref.isResolved,
        targetId: ref.targetId
      }))
    };
  }

  describe("buildSelfLoopEdges", () => {
    it("returns empty array when node has no publicSymbolsExtended", () => {
      const node = createNode("test");
      const edges = buildSelfLoopEdges(node);
      expect(edges).toHaveLength(0);
    });

    it("returns empty array when symbols have no type references", () => {
      const node = createNode("test", {
        publicSymbolsExtended: [createSymbol("foo")]
      });
      const edges = buildSelfLoopEdges(node);
      expect(edges).toHaveLength(0);
    });

    it("creates self-loop edge for intra-file type reference (same file symbols)", () => {
      const node = createNode("test", {
        publicSymbolsExtended: [
          createSymbol("Config"),
          createSymbol("createConfig", [{ typeName: "Config", isResolved: false }])
        ]
      });

      const edges = buildSelfLoopEdges(node);

      expect(edges).toHaveLength(1);
      expect(edges[0].sourceId).toBe("test");
      expect(edges[0].targetId).toBe("test");
      expect(edges[0].kind).toBe("type-reference");
      expect(edges[0].sourceSymbol).toBe("createConfig");
      expect(edges[0].targetSymbol).toBe("Config");
    });

    it("creates self-loop edge for resolved intra-file reference", () => {
      const node = createNode("test", {
        publicSymbolsExtended: [
          createSymbol("Config"),
          createSymbol("createConfig", [{ typeName: "Config", isResolved: true, targetId: "test" }])
        ]
      });

      const edges = buildSelfLoopEdges(node);

      expect(edges).toHaveLength(1);
      expect(edges[0].sourceSymbol).toBe("createConfig");
      expect(edges[0].targetSymbol).toBe("Config");
    });

    it("does not create edge for external type reference", () => {
      const node = createNode("test", {
        publicSymbolsExtended: [
          createSymbol("doSomething", [{ typeName: "ExternalType", isResolved: true, targetId: "other-file" }])
        ]
      });

      const edges = buildSelfLoopEdges(node);
      expect(edges).toHaveLength(0);
    });

    it("deduplicates identical self-loop edges", () => {
      const node = createNode("test", {
        publicSymbolsExtended: [
          createSymbol("Config"),
          createSymbol("createConfig", [
            { typeName: "Config", isResolved: false },
            { typeName: "Config", isResolved: false } // Duplicate
          ])
        ]
      });

      const edges = buildSelfLoopEdges(node);
      expect(edges).toHaveLength(1);
    });

    it("creates multiple edges for different type references", () => {
      const node = createNode("test", {
        publicSymbolsExtended: [
          createSymbol("ConfigA"),
          createSymbol("ConfigB"),
          createSymbol("initialize", [
            { typeName: "ConfigA", isResolved: false },
            { typeName: "ConfigB", isResolved: false }
          ])
        ]
      });

      const edges = buildSelfLoopEdges(node);
      expect(edges).toHaveLength(2);
      expect(edges.map((e) => e.targetSymbol).sort()).toEqual(["ConfigA", "ConfigB"]);
    });
  });

  describe("pathSteps", () => {
    const nodes = new Map(["a", "b", "c"].map(id => [id, createNode(id)]));

    it("requires at least two files and every file present", () => {
      for (const nodeIds of [[], ["a"], ["a", "missing"]]) expect(pathSteps({ nodeIds }, nodes)).toBeNull();
    });

    it("accepts only dependencies on the preceding file, including any named rows on a file path", () => {
      const path = pathSteps({ nodeIds: ["a", "b", "c"] }, nodes)!;
      expect(path.center).toBe(nodes.get("a"));
      expect(path.follows("b", "a", "uses", "exported")).toBe(true);
      expect(path.follows("c", "b")).toBe(true);
      expect(path.follows("a", "b")).toBe(false);
      expect(path.follows("c", "a")).toBe(false);
    });

    it("follows each visit to a file through its own row, including a return in the opposite direction", () => {
      const path = pathSteps({ nodeIds: ["a", "b", "a", "c"], rows: ["one", "middle", "two", "end"] }, nodes)!;
      expect(path.follows("b", "a", "middle", "one")).toBe(true);
      expect(path.follows("a", "b", "two", "middle")).toBe(true);
      expect(path.follows("c", "a", "end", "two")).toBe(true);
      expect(path.follows("a", "b", "one", "middle")).toBe(false);
      expect(path.follows("c", "a", "end", "one")).toBe(false);
      expect(path.follows("c", "a", undefined, "two")).toBe(false);
    });
  });
});
