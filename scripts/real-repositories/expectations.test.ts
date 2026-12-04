import { describe, expect, it } from "vitest";

import type { StoredFile } from "@live-documentation/stored-form";

import { checkLines, checkProcedures, resolveDocLink, strictFindings, type LineOracle, type ProcedureOracle } from "./expectations";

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

describe("strictFindings", () => {
  it("finds a broken place or a true line lost, and no known miss", () => {
    const verdict = (broken: number) => ({ places: 3, joined: 1, leftAlone: 0, knownMisses: 1, knownMissesJoined: [], broken: Array.from({ length: broken }, (_, at) => ({ id: `made-00${at}`, file: "A.cs", line: 1, wanted: "joined", found: "not joined" })) });
    const lines = { lines: 2, held: 1, falseDrawn: 0, falseUndrawn: 0, expectedMissing: 1, outOfDate: [], broken: [{ from: "a", to: "b", at: "a:1" }] };
    expect(strictFindings([{ name: "held", procedures: verdict(0) }])).toEqual([]);
    expect(strictFindings([{ name: "made", procedures: verdict(2), lines }])).toEqual([
      "made: 2 places read by hand broken (made-000, made-001)",
      "made: 1 true lines read by hand no longer drawn"
    ]);
  });
});

describe("checkLines", () => {
  const lines: LineOracle = {
    repository: "made",
    sampled: "by hand",
    lines: [
      { from: "Web/Page.aspx", to: "Web/Page.aspx.cs", truth: "true", at: "Web/Page.aspx:1 CodeBehind" },
      { from: "Web/Page.aspx.cs", to: "Lib/Orders.cs", truth: "true", at: "Web/Page.aspx.cs:12 new Orders()" },
      { from: "Db/Setup.sql", to: "Db/Old/Setup.sql", truth: "false", at: "Db/Setup.sql:3 creates its own Orders", why: "both create Orders" },
      { from: "Db/Upgrade.sql", to: "Db/Old/Setup.sql", truth: "false", at: "Db/Upgrade.sql:1" },
      { from: "Lib/Orders.cs", to: "Svc/Orders.asmx.cs", truth: "expected", at: "Lib/Orders.cs:9 the SOAP proxy", why: "a proxy to its service" },
      { from: "Lib/Orders.cs", to: "Db/Setup.sql", truth: "expected", at: "Lib/Orders.cs:20", why: "a prefixed procedure name" }
    ]
  };

  it("counts true lines held, false lines still drawn and no longer drawn, and expected lines still missing, and breaks a true line gone", () => {
    const verdict = checkLines(lines, [
      file("Web/Page.aspx", [{ label: "Page.aspx", link: "Page.aspx.cs.md" }]),
      file("Web/Page.aspx.cs", [{ label: "Orders" }]),
      file("Db/Setup.sql", [{ label: "Setup.Orders", link: "Old/Setup.sql.md#symbol-orders" }]),
      file("Db/Upgrade.sql", []),
      file("Lib/Orders.cs", [{ label: "Setup.GetOrder", link: "../Db/Setup.sql.md#symbol-getorder" }])
    ]);
    expect(verdict).toEqual({
      lines: 6,
      held: 1,
      falseDrawn: 1,
      falseUndrawn: 1,
      expectedMissing: 1,
      outOfDate: [
        { from: "Lib/Orders.cs", to: "Db/Setup.sql", truth: "expected" }
      ],
      broken: [{ from: "Web/Page.aspx.cs", to: "Lib/Orders.cs", at: "Web/Page.aspx.cs:12 new Orders()" }]
    });
  });

  it("does not take a line to another file of the same name in another folder for the line read", () => {
    const verdict = checkLines({ ...lines, lines: [lines.lines[1]] }, [file("Web/Page.aspx.cs", [{ label: "Orders", link: "../Other/Orders.cs.md" }])]);
    expect(verdict.broken).toHaveLength(1);
  });
});
