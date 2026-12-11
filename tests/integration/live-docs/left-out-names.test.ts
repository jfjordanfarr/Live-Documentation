/**
 * The oracle for the owner's ruling of 2026-12-03: a file the person left out of a scan is never named anywhere the scan
 * writes or shows; it is only counted ("if it was deliberately excluded, we shouldn't even include its name").
 *
 * @remarks
 * The made folder of `left-out-fixture.ts` is scanned by the command line twice, once by a leave-out list matched
 * without regard to case and once by git's own ignore rules, and every byte each run writes or prints is searched for
 * every planted name of a left-out path: the Live Docs, the graph index, the stored form and its text, the command's
 * whole output, `inspect`'s answers, and what the Explorer's shared graph and Knowledge Sources build from the docs and
 * from the stored form. The check is a search of bytes, not a reading of fields, so that a field nobody thought of is
 * caught as a field everybody knew. The list's truth is git's (`git check-ignore`), never ours.
 *
 * The names the left-out files declare are expected to be found where kept code names them: the promise is about
 * paths, and those names are its limit, asserted so that they are read as a fact and not as a leak.
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig, storedFormPath } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { connectionsToLeftOut } from "@live-documentation/engine/live-docs/leftOutPaths";
import { renderStoredFileMarkdown } from "@live-documentation/generator/storedFormExport";
import { graphOf, readScan, textOfScan } from "@live-documentation/stored-form";

import { sourcesFacts } from "../../../packages/explorer/src/client/panels/sources-facts";
import { explorerGraphOf } from "../../../packages/explorer/src/shared/graph";
import {
  DECLARED_NAMES,
  KEPT_FILES,
  LEAVE_OUT_LIST,
  LEFT_OUT_FILES,
  PLANTED_PATH_NAMES,
  STILL_NAMED,
  writeLeftOutFixture
} from "./left-out-fixture";

const REPOSITORY = path.resolve(__dirname, "..", "..", "..");
const TSX_CLI = path.join(REPOSITORY, "node_modules", "tsx", "dist", "cli.mjs");
const TSCONFIG = path.join(REPOSITORY, "tsconfig.base.json");
const GENERATE = path.join(REPOSITORY, "scripts", "live-documentation", "generate.ts");
const INSPECT = path.join(REPOSITORY, "scripts", "live-documentation", "inspect.ts");
const DOCS_ROOT = ".live-documentation";

/** Git with the machine's own configuration kept out, names matched without regard to case as on Windows. */
const git = (cwd: string, args: string[], input?: string) => spawnSync("git", ["-c", "core.excludesFile=", "-c", "core.ignorecase=true", ...args], {
  cwd, input, encoding: "utf8", env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" }
});

/** A command line script's whole output, its standard output and error together. */
function run(script: string, args: string[], cwd: string): { status: number; output: string } {
  const result = spawnSync(process.execPath, [TSX_CLI, "--tsconfig", TSCONFIG, script, ...args], {
    cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" }
  });
  if (result.error) throw result.error;
  return { status: result.status ?? 1, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

/** Every file under `folder`, by path relative to it, with its bytes read as text. */
function everyFile(folder: string): Record<string, string> {
  const found: Record<string, string> = {};
  const walk = (relative: string): void => {
    for (const entry of fs.readdirSync(path.join(folder, relative), { withFileTypes: true })) {
      const child = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(child);
      else found[child] = fs.readFileSync(path.join(folder, child)).toString("latin1");
    }
  };
  walk("");
  return found;
}

/** Each planted name found in each surface, as `surface: name in «context»`; empty when none is. */
function leaks(surfaces: Record<string, string>): string[] {
  const found: string[] = [];
  for (const [surface, text] of Object.entries(surfaces)) {
    const lower = text.toLowerCase();
    for (const name of PLANTED_PATH_NAMES) {
      for (let at = lower.indexOf(name.toLowerCase()); at !== -1; at = lower.indexOf(name.toLowerCase(), at + 1)) {
        found.push(`${surface}: ${name} in «${text.slice(Math.max(0, at - 40), at + name.length + 20).replace(/\s+/gu, " ")}»`);
      }
    }
  }
  return found;
}

/** What one scan of the fixture wrote and printed, and what the Explorer builds from it, by surface. */
interface Scanned {
  workspace: string;
  surfaces: Record<string, string>;
  docs: Record<string, string>;
  graph: LiveDocGraph;
}

/** Scans the fixture at `workspace` with `generateArgs`, then asks `inspect`, on-demand export, and the Explorer's projections of it. */
async function scan(workspace: string, generateArgs: string[]): Promise<Scanned> {
  const generated = run(GENERATE, ["--workspace", workspace, "--verbose", ...generateArgs], REPOSITORY);
  expect(generated.status, generated.output).toBe(0);
  const surfaces: Record<string, string> = { "generate's output": generated.output };
  for (const [relative, text] of Object.entries(everyFile(path.join(workspace, DOCS_ROOT)))) {
    surfaces[`${DOCS_ROOT}/${relative}`] = text;
  }
  const config = normalizeLiveDocumentationConfig({});
  const bytes = fs.readFileSync(storedFormPath(workspace, config));
  surfaces["the stored form's bytes"] = bytes.toString("latin1");
  const read = await readScan(bytes);
  if (!read.ok) throw new Error(read.reason);
  surfaces["the stored form's text"] = textOfScan(read.value);
  const docs: Record<string, string> = {};
  const exportLocation = { root: "", extension: ".md" };
  for (const file of read.value.files) {
    const markdown = renderStoredFileMarkdown(file, exportLocation);
    docs[`source/${file.codePath}.md`] = markdown;
    surfaces[`exported/${file.codePath}.md`] = markdown;
  }
  const fromStored: LiveDocGraph = graphOf(read.value);
  const graph = await readLiveDocGraph({ workspaceRoot: workspace, config });
  for (const [name, each] of [["the workspace scan", graph], ["the stored form", fromStored]] as const) {
    const projected = explorerGraphOf(each);
    surfaces[`the Explorer's graph of ${name}`] = JSON.stringify(projected);
    surfaces[`Knowledge Sources of ${name}`] = JSON.stringify(sourcesFacts(each, { references: projected.stats.references }));
  }
  for (const kept of Object.keys(KEPT_FILES)) {
    for (const direction of ["outbound", "inbound"]) {
      const asked = run(INSPECT, ["--workspace", workspace, "--from", kept, "--direction", direction, "--json"], workspace);
      surfaces[`inspect --from ${kept} --direction ${direction}`] = asked.output;
    }
  }
  for (const question of [["--reachable"], ["--groups"]]) {
    const asked = run(INSPECT, ["--workspace", workspace, ...question, "--json"], workspace);
    expect(asked.status, asked.output).toBe(0);
    surfaces[`inspect ${question.join(" ")}`] = asked.output;
  }
  return { workspace, surfaces, docs, graph };
}

const made: string[] = [];
afterAll(() => {
  for (const folder of made) fs.rmSync(folder, { recursive: true, force: true });
});

describe("a path the person left out of a scan is never named, only counted", () => {
  let byList: Scanned;
  let byGit: Scanned;

  beforeAll(async () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), "left-out-names-"));
    made.push(top);

    // The list given to the command, matched without regard to case.
    const listed = path.join(top, "listed");
    writeLeftOutFixture(listed);
    const list = path.join(top, "leave-out.txt");
    fs.writeFileSync(list, LEAVE_OUT_LIST, "utf8");
    byList = await scan(listed, ["--leave-out", list, "--ignore-case"]);

    // The same lines as the repository's own `.gitignore`, judged by git, in a repository made on Windows.
    const repository = path.join(top, "repository");
    writeLeftOutFixture(repository);
    fs.writeFileSync(path.join(repository, ".gitignore"), LEAVE_OUT_LIST, "utf8");
    expect(git(repository, ["init", "-q", "."]).status).toBe(0);
    expect(git(repository, ["config", "core.ignorecase", "true"]).status).toBe(0);
    byGit = await scan(repository, []);
  }, 600_000);

  it("plants only names git itself leaves out, and keeps every kept file", () => {
    const repository = path.join(byGit.workspace);
    const paths = [...Object.keys(LEFT_OUT_FILES), ...Object.keys(KEPT_FILES)];
    const asked = git(repository, ["check-ignore", "--no-index", "-z", "--stdin"], paths.join("\0") + "\0");
    expect(asked.status === 0 || asked.status === 1, asked.stderr).toBe(true);
    const ignored = new Set(asked.stdout.split("\0").filter(Boolean));
    expect([...ignored].sort()).toEqual(Object.keys(LEFT_OUT_FILES).sort());
    // Each planted name names a left-out path and no kept one.
    for (const name of PLANTED_PATH_NAMES) {
      expect(Object.keys(LEFT_OUT_FILES).some((file) => file.toLowerCase().includes(name.toLowerCase())), name).toBe(true);
      expect(Object.keys(KEPT_FILES).some((file) => file.toLowerCase().includes(name.toLowerCase())), name).toBe(false);
    }
  });

  it("writes and prints no left-out path, by a leave-out list matched without regard to case", () => {
    expect(Object.keys(byList.docs).length).toBe(Object.keys(KEPT_FILES).length);
    expect(leaks(byList.surfaces)).toEqual([]);
  });

  it("writes and prints no left-out path, by git's own ignore rules", () => {
    expect(leaks(byGit.surfaces)).toEqual([]);
  });

  it("still names what left-out files declare where kept code names it, and a broken reference the list cannot match", () => {
    for (const scanned of [byList, byGit]) {
      for (const { name, doc } of DECLARED_NAMES) {
        expect(scanned.docs[`source/${doc}.md`], `${name} in ${doc}`).toContain(name);
      }
      expect(scanned.docs["source/App/main.ts.md"]).toContain(STILL_NAMED);
    }
  });

  it("counts in their place the connections of each kept file that lead to files left out", () => {
    for (const scanned of [byList, byGit]) {
      const counts = Object.fromEntries(Object.values(scanned.graph.files)
        .map((file) => [file.codePath, connectionsToLeftOut(file.dependencies)])
        .filter(([, count]) => count !== 0));
      // The markup's master page and two controls; the other page's code-behind; two dot-sourced scripts and a module;
      // and the TypeScript's import (a value and a type, one path), re-export, extensionless import and the import of a
      // path a `!` line does not keep. The project file, the configuration and the SQL's `:r` are not read as connections.
      expect(counts).toEqual({ "App/Default.aspx": 3, "App/Other.aspx": 1, "App/Main.ps1": 3, "App/main.ts": 4 });
      expect(sourcesFacts(scanned.graph, { references: 0 }).shape.leftOut).toEqual({ connections: 11, files: 4 });
    }
  });
});
