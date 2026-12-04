/**
 * PowerShell to the procedures, tables and views a string of SQL names: the made fixture
 * `programs/powershell/sql-strings` generated, and every script's lines to a `.sql` file held to
 * `expected/sql-lines.json`, written by hand from the files. The rule, in one sentence: a PowerShell script is joined to
 * a procedure, table or view when a string of its own holds SQL with a verb naming it. Its forms are modelled on the
 * real places of AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md,
 * section 13; a known fault is an expected failure.
 */
import * as fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { generateLiveDocs } from "@live-documentation/generator/generator";

import { copyFixture } from "../../../scripts/oracle/fixture";

const FIXTURE = path.resolve(__dirname, "../programs/powershell/sql-strings");

interface Expected {
  files: Record<string, { joins: Array<{ to: string; why: string }>; names?: Array<{ name: string; why: string }>; why?: string }>;
  knownFaults: Record<string, { mustNotJoin: string; why: string }>;
}

const quiet = { info: () => undefined, warn: () => undefined, error: (message: string) => console.error(message) };
const expected = JSON.parse(fs.readFileSync(path.join(FIXTURE, "expected", "sql-lines.json"), "utf8")) as Expected;

describe("PowerShell to the SQL objects its strings name", () => {
  let workDir: string;
  let graph: LiveDocGraph;

  beforeAll(async () => {
    workDir = copyFixture(FIXTURE, "powershell-sql-");
    const config = normalizeLiveDocumentationConfig();
    await generateLiveDocs({ workspaceRoot: workDir, config, logger: quiet });
    graph = await readLiveDocGraph({ workspaceRoot: workDir, config });
  }, 120_000);

  afterAll(() => {
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  const joined = (file: string): string[] => {
    const doc = graph.files[file];
    if (!doc) throw new Error(`${file} was not read`);
    return [...new Set(doc.edges.filter((edge) => edge.to?.endsWith(".sql")).map((edge) => edge.to!))].sort();
  };

  for (const [file, entry] of Object.entries(expected.files)) {
    it(`${file} joins ${entry.joins.length === 0 ? "no script" : entry.joins.map((join) => join.to).join(", ")}${entry.why ? ` (${entry.why})` : ""}`, () => {
      expect(joined(file)).toEqual(entry.joins.map((join) => join.to).sort());
    });
  }

  // A procedure named where the code says outright that it runs one, and created by no script of the scan, is kept as
  // written, a contract by name, so that a map of several scans can match it; no other name is kept, a string of SQL's
  // least of all, since a script's messages are English.
  it("keeps only the procedures a script says it runs and no script creates, as names", () => {
    const names = Object.fromEntries(Object.keys(graph.files).filter((file) => /\.ps1$/u.test(file)).sort().map((file) => [file, graph.files[file].edges.filter((edge) => edge.basis === "contract" && edge.to === undefined).map((edge) => edge.label).sort()]));
    const wanted = Object.fromEntries(Object.keys(names).map((file) => [file, (expected.files[file]?.names ?? []).map((entry) => entry.name).sort()]));
    expect(names).toEqual(wanted);
  });

  it("marks each line to a SQL object as the contract's, observed and not read from source", () => {
    for (const file of Object.keys(expected.files)) {
      for (const edge of graph.files[file].edges.filter((candidate) => candidate.to?.endsWith(".sql"))) {
        expect(edge.basis, `${file} to ${edge.to}`).toBe("contract");
      }
    }
  });

  for (const [file, fault] of Object.entries(expected.knownFaults)) {
    it.fails(`a known fault: ${file} draws no line to ${fault.mustNotJoin} (${fault.why})`, () => {
      expect(joined(file)).not.toContain(fault.mustNotJoin);
    });
  }
});
