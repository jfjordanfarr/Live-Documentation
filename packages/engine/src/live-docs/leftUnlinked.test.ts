import { describe, expect, it } from "vitest";

import { leftUnlinkedByReason } from "./leftUnlinked";

describe("what a scan's files left unlinked, counted by reason", () => {
  const SEVERAL = "names several scripts create, left unlinked";
  const OUTSIDE = "type names declared only outside the project's reach, left unlinked";

  it("counts each reason's names across the files, the reason holding most first, each with its files in path order", () => {
    expect(leftUnlinkedByReason([
      { codePath: "b/Orders.cs", leftUnlinked: [{ reason: SEVERAL, names: ["dbo.A"] }, { reason: OUTSIDE, names: ["X", "Y"] }] },
      { codePath: "a/Ledger.cs", leftUnlinked: [{ reason: OUTSIDE, names: ["Z"] }] },
      { codePath: "c/None.cs" }
    ])).toEqual([
      { reason: OUTSIDE, names: 3, files: [{ path: "a/Ledger.cs", names: ["Z"] }, { path: "b/Orders.cs", names: ["X", "Y"] }] },
      { reason: SEVERAL, names: 1, files: [{ path: "b/Orders.cs", names: ["dbo.A"] }] }
    ]);
  });

  it("orders reasons of one count by their words, and gives nothing for a scan with nothing left unlinked", () => {
    expect(leftUnlinkedByReason([{ codePath: "x", leftUnlinked: [{ reason: SEVERAL, names: ["a"] }, { reason: OUTSIDE, names: ["b"] }] }]).map((entry) => entry.reason)).toEqual([SEVERAL, OUTSIDE]);
    expect(leftUnlinkedByReason([{ codePath: "x" }])).toEqual([]);
  });
});
