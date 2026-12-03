import { describe, expect, it } from "vitest";

import type { StoredFile } from "@live-documentation/stored-form";

import { checkProcedures, resolveDocLink, type ProcedureOracle } from "./expectations";

function file(codePath: string, dependencies: Array<{ label: string; link?: string; symbols?: string[] }>): StoredFile {
  return { codePath, layer: 4, entries: [], authored: "", symbols: [], dependencies: dependencies.map((dependency) => ({ qualifiers: [], ...dependency })) };
}

const oracle: ProcedureOracle = {
  repository: "made",
  sample: [
    { id: "made-001", file: "App/Data.cs", line: 3, form: "constructor", expression: "\"GetOrder\"", truth: { kind: "call", procedure: "GetOrder", definedAt: [{ file: "Db/dbo.GetOrder.sql", line: 1 }] } },
    { id: "made-002", file: "App/Data.cs", line: 9, form: "constructor", expression: "\"SaveOrder\"", truth: { kind: "call", procedure: "SaveOrder", definedAt: [{ file: "Db/dbo.SaveOrder.sql", line: 1 }] } },
    { id: "made-003", file: "App/Keys.cs", line: 4, form: "a state key", expression: "\"OrderState\"", truth: { kind: "not-a-call", procedure: null, definedAt: [] } },
    { id: "made-004", file: "App/Data.cs", line: 12, form: "constructor", expression: "\"Gone\"", truth: { kind: "call", procedure: "Gone", definedAt: [] } }
  ]
};

describe("checkProcedures", () => {
  it("resolves a doc's link from the file's folder to the target's code path", () => {
    expect(resolveDocLink("App/Orders", "../../Db/dbo.GetOrder.sql.md#symbol-dbogetorder")).toBe("Db/dbo.GetOrder.sql");
    expect(resolveDocLink("", "Db/My%20Proc.sql.md")).toBe("Db/My Proc.sql");
  });

  it("counts a call joined by name to a file that creates it, and breaks one that is not", () => {
    const verdict = checkProcedures(oracle, [
      file("App/Data.cs", [{ label: "Db/dbo.GetOrder.sql", link: "../Db/dbo.GetOrder.sql.md#symbol-dbogetorder", symbols: ["dbo.GetOrder"] }, { label: "Gone", symbols: [] }]),
      file("App/Keys.cs", [])
    ]);
    expect(verdict).toMatchObject({ places: 4, joined: 1, leftAlone: 2, knownMisses: 0 });
    expect(verdict.broken).toEqual([{ id: "made-002", file: "App/Data.cs", line: 9, wanted: "joined to Db/dbo.SaveOrder.sql", found: "not joined" }]);
  });

  it("breaks a join for a string that names no procedure", () => {
    const keyed: ProcedureOracle = { repository: "made", sample: [oracle.sample[2]] };
    const verdict = checkProcedures(keyed, [file("App/Keys.cs", [{ label: "Db/Traps.sql", link: "../Db/Traps.sql.md", symbols: ["dbo.OrderState"] }])]);
    expect(verdict.broken.map((place) => place.found)).toEqual(["joined to Db/Traps.sql"]);
  });

  it("says a known miss as a miss, and says when a known miss is joined", () => {
    const missed: ProcedureOracle = { ...oracle, sample: oracle.sample.slice(0, 2), knownMisses: [{ why: "through a lambda", ids: "all" }] };
    const verdict = checkProcedures(missed, [file("App/Data.cs", [{ label: "x", link: "../Db/dbo.GetOrder.sql.md", symbols: ["GetOrder"] }])]);
    expect(verdict).toMatchObject({ joined: 1, knownMisses: 1, knownMissesJoined: ["made-001"], broken: [], knownMissWhy: "through a lambda" });
  });
});
