/**
 * C# to the stored procedures it names by a bare name: the made fixture `programs/csharp/procedures` generated, and
 * every C# file's lines to a `.sql` file, and the names it keeps with no wire, held to `expected/procedure-edges.json`,
 * which was written by hand from the files. Each form the by-name rule joins is there (a procedure's name as a plain
 * string where a command's text is set, or as the whole value of a string constant), what it misses (an expected
 * failure), and each trap; `Database/dbo.Traps.sql` creates a procedure for every trap's name, so that a trap read would
 * show as a line to it. The rule and its measurement: AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md, section 12.
 */
import * as fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { generateLiveDocs } from "@live-documentation/generator/generator";

import { copyFixture } from "../../../scripts/oracle/fixture";

const FIXTURE = path.resolve(__dirname, "../programs/csharp/procedures");

interface Expected {
  files: Record<string, {
    joins?: Array<{ to: string; why: string }>;
    names?: Array<{ name: string; why: string }>;
    traps?: string[];
    /** What the procedure rules of 2026-12-03 joined, or kept as a name, and the by-name rule does not: each a known miss. */
    missedByTheByNameRule?: Array<{ to?: string; name?: string; why: string }>;
    /** Lines the by-name rule draws that are false even of the text: each an expected failure. */
    knownFaults?: Array<{ to: string; why: string }>;
  }>;
}

const quiet = { info: () => undefined, warn: () => undefined, error: (message: string) => console.error(message) };

describe("C# to the stored procedures it names", () => {
  let workDir: string;
  let graph: LiveDocGraph;
  const expected = JSON.parse(fs.readFileSync(path.join(FIXTURE, "expected", "procedure-edges.json"), "utf8")) as Expected;

  beforeAll(async () => {
    workDir = copyFixture(FIXTURE, "procedures-");
    const config = normalizeLiveDocumentationConfig();
    await generateLiveDocs({ workspaceRoot: workDir, config, logger: quiet });
    graph = await readLiveDocGraph({ workspaceRoot: workDir, config });
  }, 120_000);

  afterAll(() => {
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  const csharpFiles = (): string[] => Object.keys(graph.files).filter((file) => file.endsWith(".cs")).sort();

  it("reads every C# file of the fixture", () => {
    expect(csharpFiles()).toEqual(Object.keys(expected.files).concat(["App/Logging/Logger.cs", "App/Security/PermissionsBase.cs"]).sort());
  });

  // A known fault's line is held by its own expected failure below, not here.
  it("joins each C# file to the procedures it names, and to no other .sql file", () => {
    const faults = (file: string) => new Set((expected.files[file]?.knownFaults ?? []).map((fault) => fault.to));
    const joined = Object.fromEntries(csharpFiles().map((file) => [file, [...new Set(graph.files[file].edges.filter((edge) => edge.to?.endsWith(".sql") && !faults(file).has(edge.to)).map((edge) => edge.to))].sort()]));
    const wanted = Object.fromEntries(csharpFiles().map((file) => [file, (expected.files[file]?.joins ?? []).map((join) => join.to).sort()]));
    expect(joined).toEqual(wanted);
  });

  it("keeps a procedure no script creates as a name with no wire, and keeps no other name", () => {
    const names = Object.fromEntries(csharpFiles().map((file) => [file, graph.files[file].edges.filter((edge) => edge.basis === "contract" && edge.to === undefined).map((edge) => edge.label).sort()]));
    const wanted = Object.fromEntries(csharpFiles().map((file) => [file, (expected.files[file]?.names ?? []).map((entry) => entry.name).sort()]));
    expect(names).toEqual(wanted);
  });

  // A known fault of the by-name rule: `Logger.Write(CommandType.StoredProcedure, "Saving")` in PriceClient.cs gives
  // "Saving" where the rule takes a command's text to stand, though the logger sets none. Traps.cs's line to the traps'
  // script is true of the text (a command's text in a member that writes `CommandType.StoredProcedure`).
  it.fails("a known fault: draws no line to the procedures only a trap names, but for those a command's text gives", () => {
    const toTraps = Object.values(graph.files).filter((file) => file.edges.some((edge) => edge.to === "Database/dbo.Traps.sql")).map((file) => file.codePath);
    expect(toTraps).toEqual(["App/Traps/Traps.cs"]);
  });

  // Each line the by-name rule does not draw is an expected failure, so that the run fails on the day a design draws it
  // and the case is moved to `joins` or `names`.
  for (const [file, entry] of Object.entries(expected.files)) {
    for (const miss of entry.missedByTheByNameRule ?? []) {
      it.fails(`a known miss: ${file} ${miss.to ? `to ${miss.to}` : `keeps ${miss.name}`} (${miss.why})`, () => {
        const edges = graph.files[file].edges;
        if (miss.to) expect(edges.some((edge) => edge.to === miss.to)).toBe(true);
        else expect(edges.some((edge) => edge.basis === "contract" && edge.to === undefined && edge.label === miss.name)).toBe(true);
      });
    }
  }

  it("marks each procedure a C# file joins as the contract's, observed and not read from source", () => {
    for (const file of csharpFiles()) {
      for (const edge of graph.files[file].edges.filter((candidate) => candidate.to?.endsWith(".sql"))) {
        expect(edge.basis, `${file} to ${edge.to}`).toBe("contract");
      }
    }
  });
});
