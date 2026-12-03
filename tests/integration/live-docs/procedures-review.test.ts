/**
 * An adversarial review of the C# reader's rules that join code to a stored procedure it names by a bare name: the made
 * fixture `programs/csharp/procedures-review` generated, and each case held to what the compiler and SQL Server would
 * do, written by hand in `expected/review-cases.json`. Every procedure lives in a file of its own, so a case reads as
 * "this C# file draws a line to this script" or "it draws none". A case the reader fails today is an expected failure
 * (`it.fails`) and fails the day it is mended, when its `today` is set to "holds"; `PROCEDURES_REVIEW_PLAIN=1` runs
 * every case plainly, to see each fail for the reason it states. The review and its reading of real code:
 * AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md.
 */
import * as fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { generateLiveDocs } from "@live-documentation/generator/generator";

import { copyFixture } from "../../../scripts/oracle/fixture";

const FIXTURE = path.resolve(__dirname, "../programs/csharp/procedures-review");

interface ReviewCase {
  /** What the case shows, as its test is named. */
  name:    string;
  /**
   * The rank of what it shows: a false wire to a procedure, a promised wire missed, the reader's word against its work,
   * a trap that holds, or a false line the fixture met outside the procedure rules.
   */
  kind:    "false wire" | "missed" | "contract" | "trap" | "false line" | "known miss";
  /** The C# file the case is written in. */
  file:    string;
  /** Files, scripts as a rule, the file must draw a line to. */
  joins?:  string[];
  /** Files, scripts as a rule, the file must draw no line to. */
  never?:  string[];
  /** Names the file must keep with no wire. */
  names?:  string[];
  /** Whether the reader of today holds the case or fails it. */
  today:   "holds" | "fails";
  why:     string;
}

const quiet = { info: () => undefined, warn: () => undefined, error: (message: string) => console.error(message) };
const plain = process.env.PROCEDURES_REVIEW_PLAIN === "1";
const cases = (JSON.parse(fs.readFileSync(path.join(FIXTURE, "expected", "review-cases.json"), "utf8")) as { cases: ReviewCase[] }).cases;

describe("C# to stored procedures, under review", () => {
  let workDir: string;
  let graph: LiveDocGraph;

  beforeAll(async () => {
    workDir = copyFixture(FIXTURE, "procedures-review-");
    const config = normalizeLiveDocumentationConfig();
    await generateLiveDocs({ workspaceRoot: workDir, config, logger: quiet });
    graph = await readLiveDocGraph({ workspaceRoot: workDir, config });
  }, 120_000);

  afterAll(() => {
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  /** Every file the C# file draws a line to: the scripts of its procedures, and any other. */
  const scriptsOf = (file: string): string[] => {
    const doc = graph.files[file];
    if (!doc) throw new Error(`${file} was not read`);
    return [...new Set(doc.edges.filter((edge) => edge.to !== undefined).map((edge) => edge.to!))].sort();
  };
  const namesOf = (file: string): string[] => graph.files[file].edges.filter((edge) => edge.basis === "contract" && edge.to === undefined).map((edge) => edge.label).sort();

  it("holds every C# file of the fixture to at least one case", () => {
    const files = Object.keys(graph.files).filter((file) => file.endsWith(".cs")).sort();
    expect(files).toEqual([...new Set(cases.map((entry) => entry.file))].sort());
  });

  for (const entry of cases) {
    const test = entry.today === "fails" && !plain ? it.fails : it;
    test(`${entry.kind}: ${entry.name}`, () => {
      const scripts = scriptsOf(entry.file);
      for (const script of entry.joins ?? []) expect(scripts, `${entry.file} should draw a line to ${script}: ${entry.why}`).toContain(script);
      for (const script of entry.never ?? []) expect(scripts, `${entry.file} should draw no line to ${script}: ${entry.why}`).not.toContain(script);
      if (entry.names) {
        const names = namesOf(entry.file);
        for (const name of entry.names) expect(names, `${entry.file} should keep ${name} as a name with no wire: ${entry.why}`).toContain(name);
      }
    });
  }
});
