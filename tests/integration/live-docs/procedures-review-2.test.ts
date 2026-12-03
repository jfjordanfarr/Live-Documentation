/**
 * The second adversarial review of the C# reader's lines to stored procedures and of its signature type links
 * (2026-12-03): the made fixture `programs/csharp/procedures-review-2` generated, each case of
 * `expected/review-cases.json` a test. A case the reader gets right is a plain case; one it gets wrong is an expected
 * failure (`it.fails`), so that the run fails on the day it is mended and the case is moved. The truth of each case is
 * the C# compiler's, kept beside the review's record:
 * AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md.
 */
import * as fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { generateLiveDocs } from "@live-documentation/generator/generator";

import { copyFixture } from "../../../scripts/oracle/fixture";

const FIXTURE = path.resolve(__dirname, "../programs/csharp/procedures-review-2");

interface ProcedureCase { file: string; mustJoin: string[]; mustNotJoin: string[]; today: "holds" | "broken"; means: string }
interface TypeCase { file: string; from: string; kind: string; label: string; mustLinkTo?: string; mustNotLinkTo?: string; today: "holds" | "broken"; means: string }
interface Cases { procedures: ProcedureCase[]; types: TypeCase[] }

const cases = JSON.parse(fs.readFileSync(path.join(FIXTURE, "expected", "review-cases.json"), "utf8")) as Cases;
const quiet = { info: () => undefined, warn: () => undefined, error: (message: string) => console.error(message) };

describe("the second review of the C# reader's procedure lines and type links", () => {
  let workDir: string;
  let graph: LiveDocGraph;

  beforeAll(async () => {
    workDir = copyFixture(FIXTURE, "procedures-review-2-");
    const config = normalizeLiveDocumentationConfig();
    await generateLiveDocs({ workspaceRoot: workDir, config, logger: quiet });
    graph = await readLiveDocGraph({ workspaceRoot: workDir, config });
  }, 120_000);

  afterAll(() => {
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  /** The `.sql` files a C# file is joined to. */
  const joins = (file: string): string[] => [...new Set(graph.files[file].edges.filter((edge) => edge.to?.endsWith(".sql")).map((edge) => edge.to!))].sort();

  /** The files a symbol's signature links a type to, in the role the case names. */
  const links = (testCase: TypeCase): string[] => graph.files[testCase.file].edges
    .filter((edge) => edge.from === testCase.from && edge.kind === testCase.kind && (testCase.kind === "extends" || edge.label === testCase.label) && edge.to !== undefined)
    .map((edge) => edge.to!);

  it("reads every file the cases name", () => {
    const named = [...new Set([...cases.procedures, ...cases.types].map((testCase) => testCase.file))];
    expect(named.filter((file) => graph.files[file] === undefined)).toEqual([]);
  });

  for (const testCase of cases.procedures) {
    const title = `${testCase.file}: ${testCase.means}`;
    const check = (): void => {
      const joined = joins(testCase.file);
      expect(testCase.mustJoin.filter((sql) => !joined.includes(sql)), "missed").toEqual([]);
      expect(testCase.mustNotJoin.filter((sql) => joined.includes(sql)), "false lines").toEqual([]);
    };
    if (testCase.today === "broken") it.fails(title, check);
    else it(title, check);
  }

  for (const testCase of cases.types) {
    const title = `${testCase.file} ${testCase.from} ${testCase.kind} ${testCase.label}: ${testCase.means}`;
    const check = (): void => {
      const linked = links(testCase);
      if (testCase.mustLinkTo !== undefined) expect(linked).toContain(testCase.mustLinkTo);
      if (testCase.mustNotLinkTo !== undefined) expect(linked).not.toContain(testCase.mustNotLinkTo);
    };
    if (testCase.today === "broken") it.fails(title, check);
    else it(title, check);
  }
});
