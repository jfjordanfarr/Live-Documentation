/** Unit tests for shared nested-repository glyph, status wording, and piece-ownership helpers. */
import { describe, expect, it } from "vitest";

import {
  assignEmptyNestedReposToContainers,
  assignNestedReposToPieces,
  emptyNestedReposByParent,
  formatNestedRepoHistoryNote,
  formatNestedRepoStatus,
  indexNestedReposByPath,
  leafRepoName,
  nestedRepoGlyphMarkup,
  parentRepoPath,
  type NestedRepository
} from "./nested-repos";

describe("nested-repos shared helpers", () => {
  it("formats exact honest status wording for every nested repository state and kind", () => {
    expect(formatNestedRepoStatus({ path: "vendor/foo", kind: "submodule", state: "empty" }, "App"))
      .toBe("Not checked out");
    expect(formatNestedRepoStatus({ path: "vendor/foo", kind: "submodule", state: "empty", pinnedSha: "deadbeef1234567890" }, "App"))
      .toBe("Not checked out · pinned deadbeef");
    expect(formatNestedRepoStatus({ path: "libs/auth", kind: "submodule", state: "initialized", pinnedSha: "abcdef0123456789" }, "App"))
      .toBe("Pinned by App · abcdef01 · working copy not diffed");
    expect(formatNestedRepoStatus({ path: "libs/auth", kind: "submodule", state: "initialized" }, "App"))
      .toBe("Submodule · working copy not diffed");
    expect(formatNestedRepoStatus({ path: "tools/other", kind: "nested", state: "initialized" }, "App"))
      .toBe("Separate repository · working copy not diffed");
  });

  it("formats singular and plural history notes and returns empty string for 0", () => {
    expect(formatNestedRepoHistoryNote(0)).toBe("");
    expect(formatNestedRepoHistoryNote(1)).toBe("1 nested repository folder follows a separate history — not replayed here");
    expect(formatNestedRepoHistoryNote(3)).toBe("3 nested repository folders follow separate histories — not replayed here");
  });

  it("assigns nested repositories strictly to their deepest owning World Map piece", () => {
    const repos: NestedRepository[] = [
      { path: "libs/shared-auth", kind: "submodule", state: "initialized", pinnedSha: "11111111aaaaaaaa" },
      { path: "Gateway/vendor/sdk", kind: "submodule", state: "empty" },
      { path: "GatewayExtra/nested", kind: "nested", state: "initialized" }
    ];
    const singleRoot = assignNestedReposToPieces([{ name: "repo", folder: "." }], repos);
    expect(singleRoot.get("repo")?.map((r) => r.path)).toEqual([
      "libs/shared-auth",
      "Gateway/vendor/sdk",
      "GatewayExtra/nested"
    ]);

    const carved = assignNestedReposToPieces([
      { name: "repo", folder: "." },
      { name: "gateway", folder: "Gateway" },
      { name: "imagined" }
    ], repos);
    expect(carved.get("gateway")?.map((r) => r.path)).toEqual(["Gateway/vendor/sdk"]);
    expect(carved.get("repo")?.map((r) => r.path)).toEqual(["libs/shared-auth", "GatewayExtra/nested"]);
    expect(carved.has("imagined")).toBe(false);
    expect(assignNestedReposToPieces([{ name: "repo", folder: "." }], undefined).size).toBe(0);
    expect(assignNestedReposToPieces([{ name: "repo", folder: "." }], []).size).toBe(0);
  });

  it("indexes paths, groups empty submodules by parent directory, and emits decorative currentColor glyph SVG", () => {
    const repos: NestedRepository[] = [
      { path: "libs/auth", kind: "submodule", state: "initialized" },
      { path: "vendor/foo", kind: "submodule", state: "empty" },
      { path: "vendor/bar", kind: "submodule", state: "empty" },
      { path: "top-empty", kind: "nested", state: "empty" }
    ];
    const byPath = indexNestedReposByPath(repos);
    expect(byPath.get("libs/auth")?.kind).toBe("submodule");
    expect(indexNestedReposByPath(undefined).size).toBe(0);

    const empty = emptyNestedReposByParent(repos);
    expect(empty.get("vendor")?.map((r) => r.path)).toEqual(["vendor/foo", "vendor/bar"]);
    expect(empty.get("")?.map((r) => r.path)).toEqual(["top-empty"]);
    expect(empty.has("libs")).toBe(false);
    expect(parentRepoPath("vendor/foo")).toBe("vendor");
    expect(parentRepoPath("top-empty")).toBe("");
    expect(leafRepoName("vendor/foo")).toBe("foo");

    const svg = nestedRepoGlyphMarkup("test-glyph");
    expect(svg).toContain('class="test-glyph"');
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain("currentColor");
  });

  it("assigns empty submodules to the deepest rendered ancestor directory with relative labels", () => {
    const repos: NestedRepository[] = [
      { path: "libs/auth", kind: "submodule", state: "initialized" },
      { path: "vendor/missing-sdk", kind: "submodule", state: "empty" },
      { path: "packages/sub/empty-lib", kind: "submodule", state: "empty" },
      { path: "src/plugins/uninit", kind: "nested", state: "empty" },
      { path: "top-empty", kind: "submodule", state: "empty" }
    ];
    const hosted = assignEmptyNestedReposToContainers(repos, new Set(["packages", "src", "src/plugins"]));
    expect(hosted.get("")?.map((item) => item.label)).toEqual(["vendor/missing-sdk", "top-empty"]);
    expect(hosted.get("packages")?.map((item) => item.label)).toEqual(["sub/empty-lib"]);
    expect(hosted.get("src/plugins")?.map((item) => item.label)).toEqual(["uninit"]);
    expect(hosted.has("vendor")).toBe(false);
    expect(hosted.has("libs")).toBe(false);

    const hostedWithVendor = assignEmptyNestedReposToContainers(repos, new Set(["vendor"]));
    expect(hostedWithVendor.get("vendor")?.map((item) => item.label)).toEqual(["missing-sdk"]);
    expect(assignEmptyNestedReposToContainers(undefined, new Set(["vendor"])).size).toBe(0);
    expect(assignEmptyNestedReposToContainers([], new Set(["vendor"])).size).toBe(0);
  });
});
