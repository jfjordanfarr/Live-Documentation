/**
 * The board report's `--files` lists (2026-11-22, after the parity probe found a wire's evidence and a thing's files
 * only in the World Map's panels): each list is cut at {@link LISTED} with the number left out said.
 */
import { describe, expect, it } from "vitest";

import type { BoardGraph } from "@live-documentation/engine/live-docs/boardGraph";

import { LISTED, renderBoardReport } from "./board";

const files = Array.from({ length: LISTED + 5 }, (_, index) => `big/file${String(index).padStart(2, "0")}.ts`);
const derived = {
  things: [{ thing: { name: "big", kind: "service", holds: [] }, folder: "big", files, doors: [], standsOn: [], ghosts: [] }],
  wires: [{ from: "big", to: "small", basis: "source", edges: LISTED + 1,
    lines: Array.from({ length: LISTED + 1 }, (_, index) => ({ from: `big/file${String(index).padStart(2, "0")}.ts`, to: "small/a.ts", label: "a" })) }],
  issues: []
} as unknown as BoardGraph;

/** The workspace's own scan, as the join accounts for it. */
const ONE_SCAN = [{ folder: "", files: LISTED + 5 }];

describe("renderBoardReport with files", () => {
  it("lists a thing's files and a wire's edges, each at most LISTED, and counts the rest", () => {
    const lines = renderBoardReport("board.md", "A board", ONE_SCAN, 0, derived, [], true);
    expect(lines).toContain(`    files (${LISTED + 5}):`);
    expect(lines).toContain("      big/file00.ts uses small/a.ts (a)");
    expect(lines).toContain("      … and 5 more, not listed");
    expect(lines).toContain("      … and 1 more, not listed");
    expect(lines.filter((line) => line.startsWith("      big/file")).length).toBe(LISTED * 2);
  });

  it("says each scan with how many files it holds, and how many links the join made between scans", () => {
    const lines = renderBoardReport("board.md", "A board", [{ folder: "Gateway", files: 3 }, { folder: "Hub", files: 1 }], 2, derived, []);
    expect(lines).toContain("Scans (2): Gateway (3 files), Hub (1 file)");
    expect(lines).toContain("Joined between scans: 2 links");
    expect(renderBoardReport("board.md", "A board", ONE_SCAN, 1, derived, [])).toContain("Joined between scans: 1 link");
    expect(renderBoardReport("board.md", "A board", ONE_SCAN, 0, derived, [])).toContain(`Scans (1): the workspace root (${LISTED + 5} files)`);
  });

  it("lists neither without it", () => {
    const lines = renderBoardReport("board.md", "A board", ONE_SCAN, 0, derived, []);
    expect(lines.some((line) => line.startsWith("    files"))).toBe(false);
    expect(lines.some((line) => line.includes(" uses "))).toBe(false);
  });

  it("names the serving file when two files in a thing serve the same (kind, name) door", () => {
    const dupDerived = {
      things: [{
        thing: { name: "svc", kind: "service", holds: [] },
        folder: "svc",
        files: ["svc/a.cs", "svc/b.cs"],
        doors: [
          { name: "POST api/items", kind: "route", file: "svc/a.cs" },
          { name: "POST api/items", kind: "route", file: "svc/b.cs" },
          { name: "GET api/health", kind: "route", file: "svc/a.cs" }
        ],
        standsOn: [],
        ghosts: []
      }],
      wires: [],
      issues: []
    } as unknown as BoardGraph;
    const lines = renderBoardReport("board.md", "A board", ONE_SCAN, 0, dupDerived, []);
    expect(lines).toContain("    serves POST api/items (route) in svc/a.cs");
    expect(lines).toContain("    serves POST api/items (route) in svc/b.cs");
    expect(lines).toContain("    serves GET api/health (route)");
  });
});
