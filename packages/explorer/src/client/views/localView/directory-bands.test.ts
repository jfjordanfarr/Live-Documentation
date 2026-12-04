import { describe, it, expect } from "vitest";

import { parentDirectory, computeDirectoryBands } from "./directory-bands";

describe("parentDirectory", () => {
  it("returns parent path for nested file", () => {
    expect(parentDirectory("packages/engine/types.ts")).toBe("packages/engine");
  });

  it("returns empty string for root-level file", () => {
    expect(parentDirectory("index.ts")).toBe("");
  });

  it("handles deeply nested paths", () => {
    expect(parentDirectory("a/b/c/d.ts")).toBe("a/b/c");
  });
});

describe("computeDirectoryBands", () => {
  function makeFlowNode(id: string, column: number, directory: string) {
    return { id, column, directory };
  }

  it("returns empty for no nodes", () => {
    expect(computeDirectoryBands(new Map())).toEqual([]);
  });

  it("produces a single band for nodes in one directory", () => {
    const nodes = new Map([
      ["a.ts", makeFlowNode("a.ts", 0, "src")],
      ["b.ts", makeFlowNode("b.ts", 1, "src")],
    ]);
    const bands = computeDirectoryBands(nodes);
    expect(bands).toHaveLength(1);
    expect(bands[0].directory).toBe("src");
    expect(bands[0].minColumn).toBe(0);
    expect(bands[0].maxColumn).toBe(1);
    expect(bands[0].bandRow).toBe(0);
    expect(bands[0].allNodeIds).toEqual(["a.ts", "b.ts"]);
  });

  it("non-overlapping directories share the same band row", () => {
    // dir "lib" spans col 0, dir "views" spans col 2 → no overlap → same row
    const nodes = new Map([
      ["lib/a.ts", makeFlowNode("lib/a.ts", 0, "lib")],
      ["views/c.ts", makeFlowNode("views/c.ts", 2, "views")],
    ]);
    const bands = computeDirectoryBands(nodes);
    expect(bands).toHaveLength(2);
    const libBand = bands.find(b => b.directory === "lib")!;
    const viewsBand = bands.find(b => b.directory === "views")!;
    expect(libBand.bandRow).toBe(viewsBand.bandRow);
  });

  it("overlapping directories get different band rows", () => {
    // dir "src" spans cols 0-2, dir "lib" spans cols 1-3 → overlap → different rows
    const nodes = new Map([
      ["src/a.ts", makeFlowNode("src/a.ts", 0, "src")],
      ["src/b.ts", makeFlowNode("src/b.ts", 2, "src")],
      ["lib/c.ts", makeFlowNode("lib/c.ts", 1, "lib")],
      ["lib/d.ts", makeFlowNode("lib/d.ts", 3, "lib")],
    ]);
    const bands = computeDirectoryBands(nodes);
    expect(bands).toHaveLength(2);
    const srcBand = bands.find(b => b.directory === "src")!;
    const libBand = bands.find(b => b.directory === "lib")!;
    expect(srcBand.bandRow).not.toBe(libBand.bandRow);
  });

  it("builds correct nodesByColumn map", () => {
    const nodes = new Map([
      ["src/a.ts", makeFlowNode("src/a.ts", 0, "src")],
      ["src/b.ts", makeFlowNode("src/b.ts", 0, "src")],
      ["src/c.ts", makeFlowNode("src/c.ts", 2, "src")],
    ]);
    const bands = computeDirectoryBands(nodes);
    expect(bands).toHaveLength(1);
    const band = bands[0];
    expect(band.nodesByColumn.get(0)).toEqual(["src/a.ts", "src/b.ts"]);
    expect(band.nodesByColumn.get(2)).toEqual(["src/c.ts"]);
    expect(band.nodesByColumn.has(1)).toBe(false);
  });

  it("three directories: two share a row, third stacked", () => {
    // "alpha" at col 0, "beta" at col 2, "gamma" at cols 0-2
    // alpha and beta don't overlap → row 0
    // gamma overlaps both → row 1
    const nodes = new Map([
      ["alpha/a.ts", makeFlowNode("alpha/a.ts", 0, "alpha")],
      ["beta/b.ts", makeFlowNode("beta/b.ts", 2, "beta")],
      ["gamma/c.ts", makeFlowNode("gamma/c.ts", 0, "gamma")],
      ["gamma/d.ts", makeFlowNode("gamma/d.ts", 2, "gamma")],
    ]);
    const bands = computeDirectoryBands(nodes);
    expect(bands).toHaveLength(3);
    // gamma spans 0-2 (widest, sorted first), gets row 0
    const gamma = bands.find(b => b.directory === "gamma")!;
    const alpha = bands.find(b => b.directory === "alpha")!;
    const beta = bands.find(b => b.directory === "beta")!;
    // gamma is wider, placed first at row 0; alpha overlaps gamma → row 1
    expect(gamma.bandRow).toBe(0);
    expect(alpha.bandRow).toBe(1);
    // beta at col 2 also overlaps gamma → different row from gamma
    expect(beta.bandRow).not.toBe(gamma.bandRow);
    // alpha and beta don't overlap each other → can share a row
    expect(alpha.bandRow).toBe(beta.bandRow);
  });

  describe("hierarchical nesting (Strategy C)", () => {
    it("creates parent band for sibling directories sharing a prefix", () => {
      const nodes = new Map([
        ["pkg/src/config/a.ts", makeFlowNode("pkg/src/config/a.ts", 0, "pkg/src/config")],
        ["pkg/src/models/b.ts", makeFlowNode("pkg/src/models/b.ts", 1, "pkg/src/models")],
      ]);
      const bands = computeDirectoryBands(nodes, "pkg");

      expect(bands).toHaveLength(1);
      const parent = bands[0];
      expect(parent.directory).toBe("pkg/src");
      expect(parent.children).toHaveLength(2);
      expect(parent.minColumn).toBe(0);
      expect(parent.maxColumn).toBe(1);
      expect(parent.allNodeIds).toContain("pkg/src/config/a.ts");
      expect(parent.allNodeIds).toContain("pkg/src/models/b.ts");

      const configBand = parent.children.find(b => b.directory === "pkg/src/config")!;
      const modelsBand = parent.children.find(b => b.directory === "pkg/src/models")!;
      expect(configBand).toBeDefined();
      expect(modelsBand).toBeDefined();
      expect(configBand.children).toEqual([]);
      expect(modelsBand.children).toEqual([]);
    });

    it("does not create parent band for a single child directory", () => {
      const nodes = new Map([
        ["pkg/src/config/a.ts", makeFlowNode("pkg/src/config/a.ts", 0, "pkg/src/config")],
      ]);
      const bands = computeDirectoryBands(nodes, "pkg");

      expect(bands).toHaveLength(1);
      expect(bands[0].directory).toBe("pkg/src/config");
      expect(bands[0].children).toEqual([]);
    });

    it("reproduces the screenshot scenario: shared/src wraps config + live-docs", () => {
      const nodes = new Map([
        ["scripts/fixture-tools/manifest.ts", makeFlowNode("scripts/fixture-tools/manifest.ts", 0, "scripts/fixture-tools")],
        ["scripts/fixture-tools/doc.ts", makeFlowNode("scripts/fixture-tools/doc.ts", 1, "scripts/fixture-tools")],
        ["packages/engine/src/config/config.ts", makeFlowNode("packages/engine/src/config/config.ts", 0, "packages/engine/src/config")],
        ["packages/engine/src/live-docs/archetype.ts", makeFlowNode("packages/engine/src/live-docs/archetype.ts", 1, "packages/engine/src/live-docs")],
        ["packages/engine/src/live-docs/schema.ts", makeFlowNode("packages/engine/src/live-docs/schema.ts", 1, "packages/engine/src/live-docs")],
        ["packages/server/src/features/live-docs/generator.ts", makeFlowNode("packages/server/src/features/live-docs/generator.ts", 1, "packages/server/src/features/live-docs")],
      ]);
      const bands = computeDirectoryBands(nodes, "");

      // Top level: scripts/fixture-tools (leaf) + packages (parent wrapping shared + server)
      expect(bands).toHaveLength(2);

      const scriptsBand = bands.find(b => b.directory === "scripts/fixture-tools")!;
      expect(scriptsBand).toBeDefined();
      expect(scriptsBand.children).toEqual([]);

      const pkgBand = bands.find(b => b.directory === "packages")!;
      expect(pkgBand).toBeDefined();
      expect(pkgBand.children.length).toBe(2);

      // Inside packages: shared/src (parent) + server/src/features/live-docs (leaf)
      const sharedSrc = pkgBand.children.find(b => b.directory === "packages/engine/src")!;
      const serverLeaf = pkgBand.children.find(b => b.directory === "packages/server/src/features/live-docs")!;
      expect(sharedSrc).toBeDefined();
      expect(serverLeaf).toBeDefined();
      expect(serverLeaf.children).toEqual([]);

      // Inside shared/src: config (leaf) + live-docs (leaf)
      expect(sharedSrc.children).toHaveLength(2);
      const configBand = sharedSrc.children.find(b => b.directory === "packages/engine/src/config")!;
      const liveDocsBand = sharedSrc.children.find(b => b.directory === "packages/engine/src/live-docs")!;
      expect(configBand).toBeDefined();
      expect(liveDocsBand).toBeDefined();
      expect(configBand.allNodeIds).toEqual(["packages/engine/src/config/config.ts"]);
      expect(liveDocsBand.allNodeIds).toEqual([
        "packages/engine/src/live-docs/archetype.ts",
        "packages/engine/src/live-docs/schema.ts",
      ]);
    });

    it("collapses single-child chains in the trie", () => {
      // a/b/c/x and a/b/d/y → the "a/b" chain collapses, branching at b
      const nodes = new Map([
        ["a/b/c/x.ts", makeFlowNode("a/b/c/x.ts", 0, "a/b/c")],
        ["a/b/d/y.ts", makeFlowNode("a/b/d/y.ts", 1, "a/b/d")],
      ]);
      const bands = computeDirectoryBands(nodes, "");

      // "a/b" should be the parent, containing "a/b/c" and "a/b/d"
      expect(bands).toHaveLength(1);
      expect(bands[0].directory).toBe("a/b");
      expect(bands[0].children).toHaveLength(2);
    });

    // The shelf sample's fold (2026-12-04): `src/commands` holds no card of its own, only `core`, and its handle counts
    // the seventeen commands among its cells. Collapsed into `core`, it said them nowhere.
    it("keeps a kept directory as a band of its own around its only child, collapsed neither into it nor through it", () => {
      const nodes = new Map([
        ["src/commands/core/registry.ts", makeFlowNode("src/commands/core/registry.ts", 0, "src/commands/core")],
        ["src/commands/core/help.ts", makeFlowNode("src/commands/core/help.ts", 1, "src/commands/core")],
        ["src/cli", makeFlowNode("src/cli", 1, "src")],
      ]);
      const collapsed = computeDirectoryBands(nodes, "");
      expect(collapsed[0].directory).toBe("src");
      expect(collapsed[0].children.map(band => band.directory).sort()).toEqual(["src", "src/commands/core"]);
      const kept = computeDirectoryBands(nodes, "", new Set(["src/commands"]));
      expect(kept[0].children.map(band => band.directory).sort()).toEqual(["src", "src/commands"]);
      const commands = kept[0].children.find(band => band.directory === "src/commands")!;
      expect(commands.children.map(band => band.directory)).toEqual(["src/commands/core"]);
      expect(commands.allNodeIds).toEqual(["src/commands/core/help.ts", "src/commands/core/registry.ts"]);
      expect([commands.minColumn, commands.maxColumn]).toEqual([0, 1]);
      // A kept directory at the head of a chain: `a` alone above `a/b`, kept, alone above `a/b/c`.
      const chain = computeDirectoryBands(new Map([["a/b/c/x.ts", makeFlowNode("a/b/c/x.ts", 0, "a/b/c")]]), "", new Set(["a/b"]));
      expect(chain.map(band => band.directory)).toEqual(["a/b"]);
      expect(chain[0].children.map(band => band.directory)).toEqual(["a/b/c"]);
    });

    it("assigns child band rows via interval scheduling", () => {
      // Parent with 3 children at interleaving columns
      const nodes = new Map([
        ["p/a/x.ts", makeFlowNode("p/a/x.ts", 0, "p/a")],
        ["p/b/y.ts", makeFlowNode("p/b/y.ts", 1, "p/b")],
        ["p/c/z.ts", makeFlowNode("p/c/z.ts", 2, "p/c")],
      ]);
      const bands = computeDirectoryBands(nodes, "");

      expect(bands).toHaveLength(1);
      const parent = bands[0];
      expect(parent.children).toHaveLength(3);
      // All 3 children span single non-overlapping columns → can share one row
      const rows = new Set(parent.children.map(c => c.bandRow));
      expect(rows.size).toBe(1);
    });

    it("root-level files (in LCA directory) get a band with directory === LCA", () => {
      // Simulates: LCA = "pkg/src", with treeSitter/ subdir files + a root-level file
      const nodes = new Map([
        ["pkg/src/treeSitter/extractor.ts", makeFlowNode("pkg/src/treeSitter/extractor.ts", 0, "pkg/src/treeSitter")],
        ["pkg/src/treeSitter/loader.ts", makeFlowNode("pkg/src/treeSitter/loader.ts", 0, "pkg/src/treeSitter")],
        ["pkg/src/types.ts", makeFlowNode("pkg/src/types.ts", 0, "pkg/src")],
      ]);
      const bands = computeDirectoryBands(nodes, "pkg/src");

      // Should produce 2 bands: treeSitter subdir + root-level files
      expect(bands).toHaveLength(2);
      const treeSitterBand = bands.find(b => b.directory === "pkg/src/treeSitter");
      const rootBand = bands.find(b => b.directory === "pkg/src");
      expect(treeSitterBand).toBeDefined();
      expect(rootBand).toBeDefined();
      // Root band's directory matches LCA — renderer should not membrane-wrap it
      expect(rootBand!.directory).toBe("pkg/src");
      expect(rootBand!.allNodeIds).toEqual(["pkg/src/types.ts"]);
      expect(rootBand!.children).toHaveLength(0);
    });
  });
});
