/**
 * The JavaScript reader's classic scripts held to the TypeScript compiler's binder, on a site made to hold every trap
 * of scope this reader must not fall into (`fixtures/classic-scripts`, its README lists them).
 *
 * The rule (`classicScripts.ts`, measured on 2026-12-04, AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/
 * Probes/classic-scripts/README.md): a classic script's use of a name no scope of its own declares is drawn to the one
 * other classic script of the workspace that declares the name at its own level; a name two or more declare, or the
 * browser gives every script, is drawn nowhere. `scripts/oracle/classic-scripts.ts` writes the rule again over what
 * the compiler binds; its answer for this site is committed (`expected/oracle.json`), and the hand reading of the same
 * site is written out below, so that a change to the oracle, the reader or the rule shows here.
 */
import * as fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import type { WorkspaceFileIndex } from "@live-documentation/engine/live-docs/adapters";
import { buildWorkspaceIndexes } from "@live-documentation/engine/live-docs/discovery";
import { analyzeSourceFile } from "@live-documentation/engine/live-docs/sourceAnalysis";

import { differences, oracleLines, readerLines, scriptFiles, type ScriptLine } from "../../../scripts/oracle/classic-scripts";

const FIXTURE = path.resolve(__dirname, "..", "fixtures", "classic-scripts");
const answer = JSON.parse(fs.readFileSync(path.join(FIXTURE, "expected", "oracle.json"), "utf8")) as { lines: ScriptLine[] };

/** The site read by hand: every line a person reading it would draw, with the names used there. */
const HAND_READING: ScriptLine[] = [
  { from: "site/js/own-copy.js", to: "site/js/common.js", names: ["settings"] },
  { from: "site/js/page.js", to: "site/js/common.js", names: ["VERSION", "Widget", "apiRoot", "bumpCounter", "firstRetry", "settings"] }
];

describe("classic scripts against the compiler's binder", () => {
  const files = scriptFiles(FIXTURE);

  it("the compiler's reading is the committed answer, and the hand reading", () => {
    const oracle = oracleLines(FIXTURE, files);
    expect(oracle.lines).toEqual(answer.lines);
    expect(oracle.lines).toEqual(HAND_READING);
    expect([...oracle.classic].sort()).toEqual([
      "site/js/common.js", "site/js/log-console.js", "site/js/log-silent.js", "site/js/own-copy.js", "site/js/page.js",
      "site/vendor/json2.js", "site/vendor/wrapped.js"
    ]);
  });

  it("the reader draws what the compiler's reading draws, name for name, and nothing else", async () => {
    const oracle = oracleLines(FIXTURE, files);
    const reader = await readerLines(FIXTURE, files, oracle.classic);
    expect(differences(oracle.lines, reader)).toEqual([]);
    expect(differences(reader, oracle.lines)).toEqual([]);
  }, 60_000);

  it("a classic script offers what it declares at its own level, and a module or a wrapped library offers no global", async () => {
    const fileIndex: WorkspaceFileIndex = new Set(files);
    const { symbols } = await buildWorkspaceIndexes({ targetFiles: files.map((file) => path.join(FIXTURE, file)), workspaceRoot: FIXTURE, liveDocsRoot: ".live-documentation/source", docExtension: ".md", fileIndex });
    const offered = async (file: string): Promise<Array<[string, string, boolean]>> => (await analyzeSourceFile(path.join(FIXTURE, file), FIXTURE, fileIndex, symbols))
      .symbols.map((symbol) => [symbol.name, symbol.kind, symbol.isGlobal === true]);
    expect(await offered("site/js/common.js")).toEqual([
      ["formatDate", "function", true], ["settings", "var", true], ["VERSION", "const", true], ["counter", "let", true],
      ["Widget", "class", true], ["apiRoot", "var", true], ["firstRetry", "var", true], ["greeting", "var", true],
      ["helper", "function", true], ["bumpCounter", "function", true]
    ]);
    expect(await offered("site/js/module.js")).toEqual([["exported", "function", false]]);
    expect(await offered("site/js/node-style.js")).toEqual([]);
    expect(await offered("site/vendor/wrapped.js")).toEqual([]);
    expect(await offered("site/vendor/json2.js")).toEqual([["JSON", "var", true]]);
    // The index marks a global, so that nothing but a script's use reaches it by its bare name.
    expect(symbols.get("formatDate")?.map((location) => [location.sourcePath, location.isGlobal === true])).toEqual([
      ["site/js/common.js", true], ["site/js/own-copy.js", true]
    ]);
    expect(symbols.get("exported")?.map((location) => location.isGlobal === true)).toEqual([false]);
  }, 60_000);
});
