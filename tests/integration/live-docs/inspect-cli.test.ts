/** Exercise inspect as a process against fresh scans, including the same paths read by the Explorer. */
import * as assert from "node:assert";
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "../../../packages/engine/src/config/liveDocumentationConfig";
import { readLiveDocGraph } from "../../../packages/engine/src/live-docs/graphFiles";
import { todayGround } from "../../../packages/explorer/src/client/history/moment-paths";
import { findPath } from "../../../packages/explorer/src/client/pathfind";
import { explorerGraphOf } from "../../../packages/explorer/src/shared/graph";
import { generateLiveDocs } from "../../../packages/generator/src/generator";
import { copyFixture } from "../../../scripts/oracle/fixture";
import { buildRepository, SCRIPT } from "./scripted-repository";

interface InspectRunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

interface InspectNodeDescriptor {
  codePath: string;
  symbols?: Array<{
    name: string;
    summary?: string;
    remarks?: string;
    parameters?: Array<{ name: string; description?: string }>;
  }>;
}

const repoRoot = findRepoRoot(__dirname);
const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
const tsconfigPath = path.join(repoRoot, "tsconfig.base.json");
const inspectScript = path.join(repoRoot, "scripts", "live-documentation", "inspect.ts");
const lintScript = path.join(repoRoot, "scripts", "live-documentation", "lint.ts");

/** The fixture workspaces, by the folder under tests/integration/fixtures. */
const fixtureFolders = {
  webforms: "webforms-appsettings",
  razor: "razor-appsettings",
  spa: "spa-runtime-config",
  reflection: "csharp-reflection",
  blazor: "blazor-telemetry",
  queueWorker: "queue-worker",
  powershell: "powershell-compendium",
  entryPoints: "entry-points",
  cited: "slopcop-symbols",
  leftUnlinked: "left-unlinked"
} as const;

/**
 * Each fixture is copied to a temporary workspace and its Live Docs are generated
 * there before the CLI runs, so the paths the CLI finds are the ones the shipped
 * generator writes. No fixture is written to.
 */
const fixtures: Record<keyof typeof fixtureFolders, string> = { ...fixtureFolders };
const temporaryWorkspaces: string[] = [];

beforeAll(async () => {
  for (const [name, folder] of Object.entries(fixtureFolders) as Array<[keyof typeof fixtureFolders, string]>) {
    const source = path.join(repoRoot, "tests", "integration", "fixtures", folder, "workspace");
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), `inspect-${folder}-`));
    temporaryWorkspaces.push(workspace);
    fs.cpSync(source, workspace, { recursive: true });
    const config = { root: ".mdmd", glob: ["**/*"], ...(folder === "entry-points" ? { entryPoints: ["styles.css"] } : {}) };
    fs.writeFileSync(path.join(workspace, ".live-documentation.config.json"), JSON.stringify(config), "utf8");
    await generateLiveDocs({
      workspaceRoot: workspace,
      config: normalizeLiveDocumentationConfig(config),
      logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } }
    });
    fixtures[name] = workspace;
  }
});

afterAll(() => {
  for (const workspace of temporaryWorkspaces) {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

function runInspectCli(workspace: string, args: string[]): InspectRunResult {
  return runCli(inspectScript, workspace, args);
}

/**
 * The lint over a generated fixture workspace, told its configuration as the repository's script tells it, whose
 * connectivity warning must agree with `inspect --groups` (2026-11-02).
 */
function runLintCli(workspace: string, args: string[] = []): InspectRunResult {
  return runCli(lintScript, workspace, ["--config", path.join(workspace, ".live-documentation.config.json"), ...args]);
}

function runCli(script: string, workspace: string, args: string[]): InspectRunResult {
  const result = spawnSync(
    process.execPath,
    [
      tsxCli,
      "--tsconfig",
      tsconfigPath,
      script,
      "--workspace",
      workspace,
      ...args
    ],
    {
      encoding: "utf8",
      env: process.env
    }
  );

  if (result.error) {
    throw result.error;
  }

  return {
    exitCode: result.status ?? 0,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? ""
  };
}

function findRepoRoot(startDir: string): string {
  let current = path.resolve(startDir);

  while (true) {
    const candidate = path.join(current, "package.json");
    if (fs.existsSync(candidate)) {
      return current;
    }

    const parent = path.dirname(current);
    if (parent === current) {
      throw new Error("Unable to locate repository root from inspect CLI integration test.");
    }
    current = parent;
  }
}

describe("Live Docs inspect CLI", () => {
  it("gives the page and inspect the two references connecting run to Entry, ahead of the shorter file import", async () => {
    // processor.ts imports types.ts directly for ProcessorConfig and Status. Entry belongs to the longer route,
    // via run(records: Models.Record[]) and `interface Record extends Entry`. summarize receives Report instead.
    const workspace = copyFixture(path.join(repoRoot, "tests", "integration", "programs", "typescript", "rosetta"), "inspect-route-");
    temporaryWorkspaces.push(workspace);
    const config = normalizeLiveDocumentationConfig({});
    await generateLiveDocs({ workspaceRoot: workspace, config,
      logger: { info: () => undefined, warn: () => undefined, error: message => { throw new Error(message); } } });
    const graph = await readLiveDocGraph({ workspaceRoot: workspace, config });
    const page = explorerGraphOf(graph);
    const ground = todayGround(new Map(page.nodes.map(node => [node.id, node])), page.links, graph);
    const run = { codePath: "src/processor.ts", symbol: "run" };
    const record = { codePath: "src/models.ts", symbol: "Record" };
    const entry = { codePath: "src/types.ts", symbol: "Entry" };
    const pin = ({ codePath: nodeId, symbol }: typeof run) => ({ kind: "pin" as const, pin: { nodeId, symbol } });
    const ask = (start: typeof run, end: typeof run, ...options: string[]) =>
      runInspectCli(workspace, ["--from", start.codePath + "#" + start.symbol, "--to", end.codePath + "#" + end.symbol, "--json", ...options]);

    for (const [start, end, direction] of [[run, entry, "outbound"], [entry, run, "inbound"]] as const) {
      const shown = findPath(pin(start), pin(end), ground);
      assert.equal(shown.match, "symbols");
      assert.equal(shown.against, direction === "outbound");
      assert.deepStrictEqual(shown.drawn.map(({ nodeId: codePath, symbol }) => ({ codePath, symbol })), [entry, record, run]);

      const cli = ask(start, end);
      assert.equal(cli.exitCode, 0, cli.stderr);
      // The command line names each end of a hop by its address; here every name is alone in its file, so it is `file#Name`.
      const named = ({ codePath, symbol }: typeof run) => ({ address: `${codePath}#${symbol}`, kind: "row", path: codePath });
      const answer = JSON.parse(cli.stdout) as { direction: string; from: unknown; to: unknown; hops: { from: unknown; to: unknown; references: { kind: string }[] }[] };
      assert.equal(answer.direction, direction);
      assert.deepStrictEqual([answer.from, answer.to], [named(start), named(end)]);
      assert.deepStrictEqual(answer.hops.map(hop => [hop.from, hop.to]), [[named(start), named(record)], [named(record), named(end)]]);
      const kinds = answer.hops.map(hop => hop.references.map(ref => ref.kind));
      assert.deepStrictEqual(shown.against ? kinds : kinds.reverse(), [["parameter"], ["extends"]]);
    }
    const summarize = { ...run, symbol: "summarize" };
    assert.equal(findPath(pin(summarize), pin(entry), ground).match, "files");
    for (const cli of [ask(summarize, entry), ask(run, entry, "--max-depth", "1")]) {
      assert.equal(cli.exitCode, 2);
      const answer = JSON.parse(cli.stdout) as { kind: string; verdict: string; unconfirmed: string[]; filePath: { length: number } };
      assert.equal(answer.kind, "symbol-not-found");
      assert.equal(answer.verdict, "found-files");
      assert.ok(Array.isArray(answer.unconfirmed) && answer.unconfirmed.length > 0);
      assert.equal(answer.filePath.length, 1);
    }
  }, 60_000);

  it("finds a dependency path from the WebForms telemetry script to Web.config", () => {
    const run = runInspectCli(fixtures.webforms, [
      "--from",
      "packages/site/Scripts/app-insights.js",
      "--to",
      "Web.config",
      "--json"
    ]);

    assert.strictEqual(run.exitCode, 0, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as {
      kind: string;
      direction: string;
      length: number;
      nodes: InspectNodeDescriptor[];
      hops: unknown[];
    };

    assert.strictEqual(payload.kind, "path");
    assert.strictEqual(payload.direction, "outbound");
    assert.strictEqual(payload.length, 3);
    assert.deepStrictEqual(
      payload.nodes.map(node => node.codePath),
      [
        "packages/site/Scripts/app-insights.js",
        "packages/site/Default.aspx",
        "packages/site/Default.aspx.cs",
        "Web.config"
      ]
    );
    assert.strictEqual(payload.hops.length, 3);
  });

  it("lists a file's direct neighbours, counted, when no --to target is supplied", () => {
    const run = runInspectCli(fixtures.webforms, ["--from", "packages/site/Scripts/app-insights.js", "--direction", "outbound", "--json"]);
    assert.strictEqual(run.exitCode, 0, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as {
      kind: string;
      neighbours: Array<{ direction: string; count: number; cut: number; files: InspectNodeDescriptor[] }>;
    };
    assert.strictEqual(payload.kind, "neighbours");
    assert.deepStrictEqual(payload.neighbours.map(({ direction, count, cut, files }) => [direction, count, cut, files.map(file => file.codePath)]),
      [["outbound", 1, 0, ["packages/site/Default.aspx"]]]);
  });

  it("names, with a file's neighbours, the documents it cites and the documents that cite it, as its doc's Cited By section lists them", () => {
    const run = runInspectCli(fixtures.cited, ["--from", "src/component.ts", "--json"]);
    assert.strictEqual(run.exitCode, 0, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as { kind: string; documents?: { cites: string[]; citedBy: string[] } };
    assert.strictEqual(payload.kind, "neighbours");
    assert.deepStrictEqual(payload.documents, { cites: [], citedBy: ["docs/index.md", "docs/overview.md", "docs/symbol-map.md"] });

    const text = runInspectCli(fixtures.cited, ["--from", "src/component.ts"]);
    assert.strictEqual(text.exitCode, 0, `inspect exited ${text.exitCode}:\n${text.stderr || text.stdout}`);
    assert.match(text.stdout, /^Cited by: docs\/index\.md, docs\/overview\.md, docs\/symbol-map\.md$/mu);
    assert.doesNotMatch(text.stdout, /^Cites:/mu);
  });

  // What a doc says its file left unlinked (2026-12-04): a procedure two scripts create is drawn to neither, and said;
  // the procedure one script creates stays a line.
  it("says, apart from a file's neighbours, what its doc says it left unlinked and why, and counts the scan's by reason", () => {
    const REASON = "names several scripts create, left unlinked";
    const run = runInspectCli(fixtures.leftUnlinked, ["--from", "App/Orders.cs", "--json"]);
    assert.strictEqual(run.exitCode, 0, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as { neighbours: Array<{ direction: string; files: Array<{ codePath: string }> }>; leftUnlinked?: unknown };
    assert.deepStrictEqual(payload.neighbours.map(({ direction, files }) => [direction, files.map(file => file.codePath)]), [["outbound", ["Db/install.sql"]]]);
    assert.deepStrictEqual(payload.leftUnlinked, [{ reason: REASON, names: ["dbo.usp_Purge"] }]);

    const text = runInspectCli(fixtures.leftUnlinked, ["--from", "App/Orders.cs"]);
    assert.strictEqual(text.exitCode, 0, `inspect exited ${text.exitCode}:\n${text.stderr || text.stdout}`);
    assert.match(text.stdout, /^App\/Orders\.cs left 1 name unlinked \(not drawn\), as its doc says why:\n {2}names several scripts create, left unlinked\n {4}dbo\.usp_Purge$/mu);

    const scan = runInspectCli(fixtures.leftUnlinked, ["--reachable", "--json"]);
    assert.strictEqual(scan.exitCode, 0, `inspect exited ${scan.exitCode}:\n${scan.stderr || scan.stdout}`);
    assert.deepStrictEqual((JSON.parse(scan.stdout) as { leftUnlinked: unknown }).leftUnlinked, [{ reason: REASON, names: 1, files: [{ path: "App/Orders.cs", names: ["dbo.usp_Purge"] }] }]);
    const scanText = runInspectCli(fixtures.leftUnlinked, ["--reachable"]);
    assert.match(scanText.stdout, /^Left unlinked, so no line is drawn \(by reason, as the docs say\): 1 name\n {2}names several scripts create, left unlinked: 1 name in 1 file$/mu);

    // No path runs to the second script: a name left unlinked is no line.
    const path = runInspectCli(fixtures.leftUnlinked, ["--from", "App/Orders.cs", "--to", "Db/upgrade.sql", "--json"]);
    assert.strictEqual(path.exitCode, 4);
    assert.strictEqual((JSON.parse(path.stdout) as { kind: string; verdict: string }).kind, "not-found");
    assert.strictEqual((JSON.parse(path.stdout) as { kind: string; verdict: string }).verdict, "no-path");

    // Unified --stops reports the ambiguous SQL procedure under Ambiguous.
    const stops = runInspectCli(fixtures.leftUnlinked, ["--stops", "--json"]);
    assert.strictEqual(stops.exitCode, 0, stops.stderr);
    const stopsPayload = JSON.parse(stops.stdout) as { kind: string; groups: Array<{ reason: string; label: string; count: number }> };
    assert.strictEqual(stopsPayload.kind, "stops");
    assert.ok(stopsPayload.groups.some(g => g.reason === "ambiguous" && g.label === "Ambiguous" && g.count === 1));
  });

  it("lists every file a path reaches, nearest first, one way or both, and a file's neighbours both ways", () => {
    const outbound = runInspectCli(fixtures.webforms, ["--from", "packages/site/Scripts/app-insights.js", "--reachable", "--json"]);
    assert.strictEqual(outbound.exitCode, 0, `inspect exited ${outbound.exitCode}:\n${outbound.stderr || outbound.stdout}`);
    const payload = JSON.parse(outbound.stdout) as {
      kind: string;
      maxDepth: number;
      reached: Array<{ direction: string; files: Array<{ hops: number; node: InspectNodeDescriptor }> }>;
    };
    assert.strictEqual(payload.kind, "reachable");
    assert.strictEqual(payload.maxDepth, 25);
    assert.deepStrictEqual(payload.reached.map(entry => entry.direction), ["outbound"]);
    const [reached] = payload.reached;
    const hops = reached.files.map(file => file.hops);
    assert.deepStrictEqual(hops, [...hops].sort((a, b) => a - b), "nearest first");
    assert.deepStrictEqual(
      reached.files.filter(file => file.hops <= 3).map(file => [file.node.codePath, file.hops]),
      [["packages/site/Default.aspx", 1], ["packages/site/Default.aspx.cs", 2], ["Web.config", 3]]
    );
    assert.ok(reached.files.every(file => file.node.codePath !== "packages/site/Scripts/app-insights.js"), "a file does not reach itself");

    const both = runInspectCli(fixtures.webforms, ["--from", "Web.config", "--reachable", "--direction", "both", "--json"]);
    assert.strictEqual(both.exitCode, 0, `inspect exited ${both.exitCode}:\n${both.stderr || both.stdout}`);
    const ways = (JSON.parse(both.stdout) as typeof payload).reached;
    assert.deepStrictEqual(ways.map(entry => entry.direction), ["outbound", "inbound"]);
    assert.deepStrictEqual(ways[0].files, []);
    assert.ok(ways[1].files.some(file => file.node.codePath === "packages/site/Scripts/app-insights.js" && file.hops === 3));

    const text = runInspectCli(fixtures.webforms, ["--from", "Web.config", "--reachable", "--direction", "inbound"]);
    assert.strictEqual(text.exitCode, 0);
    assert.match(text.stdout, /^Files a path reaches from Web\.config \(max depth 25\), nearest first\.\ninbound \(what depends on it\): \d+ files\n {2}1 hop {2}/u);

    const neighbours = runInspectCli(fixtures.webforms, ["--from", "Web.config", "--direction", "both"]);
    assert.strictEqual(neighbours.exitCode, 0, neighbours.stderr);
    assert.match(neighbours.stdout, /^Web\.config uses 0 files directly \(outbound\)\.\nWeb\.config is used by \d+ files? directly \(inbound\)\.\n {2}\S/u);
  });

  it("traces Razor telemetry chain back to appsettings", () => {
    const run = runInspectCli(fixtures.razor, [
      "--from",
      "wwwroot/js/telemetry.js",
      "--to",
      "appsettings.json",
      "--json"
    ]);

    assert.strictEqual(run.exitCode, 0, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as {
      kind: string;
      direction: string;
      length: number;
      nodes: InspectNodeDescriptor[];
    };

    assert.strictEqual(payload.kind, "path");
    assert.strictEqual(payload.direction, "outbound");
    assert.strictEqual(payload.length, 3);
    assert.deepStrictEqual(
      payload.nodes.map(node => node.codePath),
      [
        "wwwroot/js/telemetry.js",
        "Pages/Index.cshtml",
        "Pages/Index.cshtml.cs",
        "appsettings.json"
      ]
    );
  });

  it("resolves Blazor host telemetry chain", () => {
    const run = runInspectCli(fixtures.blazor, [
      "--from",
      "wwwroot/js/blazor-telemetry.js",
      "--to",
      "appsettings.json",
      "--json"
    ]);

    assert.strictEqual(run.exitCode, 0, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as {
      kind: string;
      direction: string;
      length: number;
      nodes: InspectNodeDescriptor[];
    };

    assert.strictEqual(payload.kind, "path");
    assert.strictEqual(payload.direction, "outbound");
    assert.strictEqual(payload.length, 3);
    assert.deepStrictEqual(
      payload.nodes.map(node => node.codePath),
      [
        "wwwroot/js/blazor-telemetry.js",
        "Pages/_Host.cshtml",
        "Pages/_Host.cshtml.cs",
        "appsettings.json"
      ]
    );
  });

  it("links queue enqueue calls to workers and configuration", () => {
    const run = runInspectCli(fixtures.queueWorker, [
      "--from",
      "Controllers/TelemetryController.cs",
      "--to",
      "appsettings.json",
      "--json"
    ]);

    assert.strictEqual(run.exitCode, 0, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as {
      kind: string;
      direction: string;
      length: number;
      nodes: InspectNodeDescriptor[];
    };

    assert.strictEqual(payload.kind, "path");
    assert.strictEqual(payload.direction, "outbound");
    assert.strictEqual(payload.length, 2);
    assert.deepStrictEqual(
      payload.nodes.map(node => node.codePath),
      [
        "Controllers/TelemetryController.cs",
        "Workers/TelemetryWorker.cs",
        "appsettings.json"
      ]
    );
  });

  it("finds inbound dependencies from configuration back to the queue controller", () => {
    const run = runInspectCli(fixtures.queueWorker, [
      "--from",
      "appsettings.json",
      "--to",
      "Controllers/TelemetryController.cs",
      "--direction",
      "inbound",
      "--json"
    ]);

    assert.strictEqual(run.exitCode, 0, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as {
      kind: string;
      direction: string;
      length: number;
      nodes: InspectNodeDescriptor[];
    };

    assert.strictEqual(payload.kind, "path");
    assert.strictEqual(payload.direction, "inbound");
    assert.strictEqual(payload.length, 2);
    assert.deepStrictEqual(
      payload.nodes.map(node => node.codePath),
      [
        "appsettings.json",
        "Workers/TelemetryWorker.cs",
        "Controllers/TelemetryController.cs"
      ]
    );
  });

  it("resolves SPA alias imports to concrete modules", () => {
    const run = runInspectCli(fixtures.spa, [
      "--from",
      "src/bootstrap.ts",
      "--to",
      "src/config/runtime.ts",
      "--json"
    ]);

    assert.strictEqual(run.exitCode, 0, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as {
      kind: string;
      length: number;
      nodes: InspectNodeDescriptor[];
    };

    assert.strictEqual(payload.kind, "path");
    assert.strictEqual(payload.length, 1);
    assert.deepStrictEqual(
      payload.nodes.map(node => node.codePath),
      ["src/bootstrap.ts", "src/config/runtime.ts"]
    );
  });

  it("follows reflection-based handlers to their implementation", () => {
    const run = runInspectCli(fixtures.reflection, [
      "--from",
      "Services/ReflectionFactory.cs",
      "--to",
      "Services/TelemetryHandler.cs",
      "--json"
    ]);

    assert.strictEqual(run.exitCode, 0, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as {
      kind: string;
      length: number;
      nodes: InspectNodeDescriptor[];
    };

    assert.strictEqual(payload.kind, "path");
    assert.strictEqual(payload.length, 1);
    assert.deepStrictEqual(
      payload.nodes.map(node => node.codePath),
      ["Services/ReflectionFactory.cs", "Services/TelemetryHandler.cs"]
    );
  });

  it("connects PowerShell scripts to dot-sourced helpers", () => {
    const run = runInspectCli(fixtures.powershell, [
      "--from",
      "scripts/deploy.ps1",
      "--to",
      "scripts/common/logging.ps1",
      "--json",
      "--verbose"
    ]);

    assert.strictEqual(run.exitCode, 0, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as {
      kind: string;
      direction: string;
      length: number;
      nodes: InspectNodeDescriptor[];
    };

    assert.strictEqual(payload.kind, "path");
    assert.strictEqual(payload.direction, "outbound");
    assert.strictEqual(payload.length, 1);
    assert.deepStrictEqual(
      payload.nodes.map(node => node.codePath),
      ["scripts/deploy.ps1", "scripts/common/logging.ps1"]
    );

    const deployNode = payload.nodes.find(node => node.codePath === "scripts/deploy.ps1");
    assert.ok(deployNode?.symbols?.length, "expected Invoke-Deployment metadata");
    const invokeDeploymentDoc = deployNode!.symbols!.find(symbol => symbol.name === "Invoke-Deployment");
    assert.ok(invokeDeploymentDoc, "expected Invoke-Deployment symbol documentation");
    assert.strictEqual(
      invokeDeploymentDoc?.summary,
      "Deploys compiled artifacts to the requested region."
    );
    assert.strictEqual(
      invokeDeploymentDoc?.remarks,
      "Wraps shared logging and inventory refresh helpers so deployments stay observable."
    );
    assert.deepStrictEqual(invokeDeploymentDoc?.parameters, [
      {
        name: "Region",
        description: "The geographic region to target during deployment operations."
      }
    ]);

    const loggingNode = payload.nodes.find(node => node.codePath === "scripts/common/logging.ps1");
    assert.ok(loggingNode?.symbols?.length, "expected Write-DeploymentLog metadata");
    const loggingDoc = loggingNode!.symbols!.find(symbol => symbol.name === "Write-DeploymentLog");
    assert.ok(loggingDoc, "expected Write-DeploymentLog documentation");
    assert.strictEqual(
      loggingDoc?.summary,
      "Writes a deployment log entry to standard output."
    );
    assert.deepStrictEqual(loggingDoc?.parameters, [
      {
        name: "Message",
        description: "The content to emit in the log entry."
      }
    ]);
  });

  it("reports when no path connects disconnected artefacts", () => {
    const run = runInspectCli(fixtures.queueWorker, [
      "--from",
      "Services/TelemetryScheduler.cs",
      "--to",
      "Controllers/TelemetryController.cs",
      "--json"
    ]);

    assert.strictEqual(run.exitCode, 4, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as {
      kind: string;
      verdict: string;
      frontier: Array<{ reason: string }>;
    };

    assert.strictEqual(payload.kind, "not-found");
    assert.strictEqual(payload.verdict, "no-path");
    assert.ok(
      payload.frontier.some(entry => entry.reason === "terminal"),
      "expected to surface terminal frontier entries"
    );
  });

  it("honours max-depth limits when searching", () => {
    const run = runInspectCli(fixtures.queueWorker, [
      "--from",
      "Controllers/TelemetryController.cs",
      "--to",
      "appsettings.json",
      "--direction",
      "outbound",
      "--max-depth",
      "1",
      "--json"
    ]);

    assert.strictEqual(run.exitCode, 4, `inspect exited ${run.exitCode}:\n${run.stderr || run.stdout}`);
    const payload = JSON.parse(run.stdout) as {
      kind: string;
      verdict: string;
      frontier: Array<{ reason: string }>;
    };

    assert.strictEqual(payload.kind, "not-found");
    assert.strictEqual(payload.verdict, "no-path");
    assert.ok(
      payload.frontier.some(entry => entry.reason === "max-depth"),
      "expected max-depth frontier marker"
    );
  });

  it("lists, without --from, the entry points with their reasons, what they reach, what nothing reaches and what only a test reaches", () => {
    const run = runInspectCli(fixtures.entryPoints, ["--reachable", "--json"]);
    assert.strictEqual(run.exitCode, 0, run.stderr);
    const payload = JSON.parse(run.stdout) as {
      kind: string;
      from: string;
      maxDepth: number;
      starts: Array<{ codePath: string; test: boolean; entries: Array<{ reason: string; command?: string; declarer?: string }> }>;
      reached: Array<{ codePath: string; hops: number }>;
      unreachable: string[];
      testsOnly: string[];
    };
    assert.strictEqual(payload.kind, "reachable");
    assert.strictEqual(payload.from, "entries");
    assert.strictEqual(payload.maxDepth, 25);
    // The fixture's own `.live-documentation.config.json` is a tooling input too, read since discovery looks into hidden paths (2026-10-16).
    assert.deepStrictEqual(payload.starts.map((start) => start.codePath), [".live-documentation.config.json", "package.json", "src/cli.ts", "src/lib.test.ts", "src/lib.ts", "styles.css", "tsconfig.json"]);
    const cli = payload.starts.find((start) => start.codePath === "src/cli.ts")!;
    assert.deepStrictEqual(cli.entries.map((entry) => [entry.reason, entry.command, entry.declarer]), [["command", "demo", "package.json"], ["command", "start", "package.json"]]);
    assert.strictEqual(payload.starts.find((start) => start.codePath === "src/lib.test.ts")!.test, true);
    assert.deepStrictEqual(payload.reached, [
      { codePath: "src/helper.ts", hops: 1 },
      { codePath: "src/loader.ts", hops: 1 },
      { codePath: "src/util.ts", hops: 1 },
      { codePath: "src/plugin.ts", hops: 2 }
    ]);
    assert.deepStrictEqual(payload.unreachable, ["src/orphan.ts"]);
    assert.deepStrictEqual(payload.testsOnly, ["src/helper.ts"]);

    const text = runInspectCli(fixtures.entryPoints, ["--reachable"]);
    assert.strictEqual(text.exitCode, 0, text.stderr);
    const lines = text.stdout.split("\n");
    assert.strictEqual(lines[0], "Files a path reaches from the entry points (max depth 25), nearest first.");
    assert.strictEqual(lines[1], "Entry points: 7 files");
    assert.ok(lines.includes("  src/cli.ts  command demo of package.json; command start of package.json"), text.stdout);
    assert.ok(lines.includes("  src/lib.test.ts  test"), text.stdout);
    assert.ok(lines.includes("Reached: 4 files"), text.stdout);
    assert.ok(lines.includes("  2 hops  src/plugin.ts"), text.stdout);
    assert.ok(lines.includes("Unreachable from any entry: 1 file"), text.stdout);
    assert.ok(lines.includes("  src/orphan.ts  implementation"), text.stdout);
    assert.ok(lines.includes("Reached only from tests: 1 file"), text.stdout);
    assert.ok(lines.includes("  src/helper.ts"), text.stdout);
  });

  it("refuses the entries walk with a --to or a --direction, and still requires --from for everything else", () => {
    const withTo = runInspectCli(fixtures.entryPoints, ["--reachable", "--to", "src/lib.ts"]);
    assert.strictEqual(withTo.exitCode, 1);
    assert.match(withTo.stderr, /takes no --to/u);
    const withDirection = runInspectCli(fixtures.entryPoints, ["--reachable", "--direction", "inbound"]);
    assert.strictEqual(withDirection.exitCode, 1);
    assert.match(withDirection.stderr, /takes no --direction/u);
    const nothing = runInspectCli(fixtures.entryPoints, []);
    assert.strictEqual(nothing.exitCode, 1);
    assert.match(nothing.stderr, /--from is required, unless --reachable/u);
    const fromFile = runInspectCli(fixtures.entryPoints, ["--reachable", "--from", "src/cli.ts", "--json"]);
    assert.strictEqual(fromFile.exitCode, 0, fromFile.stderr);
    const payload = JSON.parse(fromFile.stdout) as { kind: string; reached: Array<{ direction: string; files: Array<{ hops: number; node: { codePath: string } }> }> };
    assert.strictEqual(payload.kind, "reachable");
    assert.deepStrictEqual(payload.reached[0].files.map((file) => [file.node.codePath, file.hops]), [["src/lib.ts", 1], ["src/loader.ts", 1], ["src/plugin.ts", 2], ["src/util.ts", 2]]);
  });

  it("lists the disconnected groups of the files, largest first, each by its most connected file, and the files joined to none", async () => {
    const run = runInspectCli(fixtures.entryPoints, ["--groups", "--json"]);
    assert.strictEqual(run.exitCode, 0, run.stderr);
    const payload = JSON.parse(run.stdout) as { kind: string; files: number; groups: Array<{ seed: string; size: number; members: string[] }>; alone: string[] };
    assert.strictEqual(payload.kind, "groups");

    // The groups again by a union-find of this test's own over the generated docs' dependencies, apart from the engine's walk.
    const graph = await readLiveDocGraph({ workspaceRoot: fixtures.entryPoints, config: normalizeLiveDocumentationConfig({ root: ".mdmd" }) });
    const parent = new Map(Object.keys(graph.files).map((id) => [id, id]));
    const find = (id: string): string => (parent.get(id) === id ? id : find(parent.get(id)!));
    for (const file of Object.values(graph.files)) for (const to of file.outbound) parent.set(find(file.codePath), find(to));
    const byRoot = new Map<string, string[]>();
    for (const id of Object.keys(graph.files).sort()) byRoot.set(find(id), [...(byRoot.get(find(id)) ?? []), id]);
    const sets = [...byRoot.values()];
    assert.strictEqual(payload.files, Object.keys(graph.files).length);
    assert.deepStrictEqual(payload.groups.map((group) => group.members).sort(), sets.filter((members) => members.length > 1).sort());
    assert.deepStrictEqual(payload.alone, sets.filter((members) => members.length === 1).map(([id]) => id).sort());
    assert.ok(payload.groups.every((group) => group.size === group.members.length && group.members.includes(group.seed)));
    const sizes = payload.groups.map((group) => group.size);
    assert.deepStrictEqual(sizes, [...sizes].sort((a, b) => b - a), "largest first");

    // What the fixture's sources say: its code hangs together through its imports, around the module three files import;
    // the configuration written above declares the stylesheet, which joins the two; the manifest and the tsconfig name no file of the scan.
    assert.deepStrictEqual(payload.groups, [
      { seed: "src/lib.ts", size: 8, members: ["src/cli.ts", "src/helper.ts", "src/lib.test.ts", "src/lib.ts", "src/loader.ts", "src/orphan.ts", "src/plugin.ts", "src/util.ts"] },
      { seed: ".live-documentation.config.json", size: 2, members: [".live-documentation.config.json", "styles.css"] }
    ]);
    assert.deepStrictEqual(payload.alone, ["package.json", "tsconfig.json"]);

    const text = runInspectCli(fixtures.entryPoints, ["--groups"]);
    assert.strictEqual(text.exitCode, 0, text.stderr);
    const lines = text.stdout.split("\n");
    const inGroups = payload.files - payload.alone.length;
    const plural = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? "" : "s"}`;
    assert.strictEqual(lines[0], `${plural(inGroups, "file")} in ${plural(payload.groups.length, "group")}; ${plural(payload.alone.length, "file")} alone.`);
    assert.ok(lines.includes(`Alone: ${plural(payload.alone.length, "file")}`), text.stdout);
    assert.ok(lines.includes("  8 files  src/lib.ts"), text.stdout);
    assert.ok(lines.includes("  tsconfig.json"), text.stdout);

    // The lint's connectivity warning names the same files alone, from the same computation (2026-11-02).
    const lint = runLintCli(fixtures.entryPoints);
    assert.strictEqual(lint.exitCode, 0, lint.stderr);
    assert.match(lint.stderr, /^- \(graph\): 2 disconnected node\(s\) detected \(no dependencies and no dependents\):\n {4}- \.\/package\.json\n {4}- \.\/tsconfig\.json$/mu, lint.stderr);
  });

  it("refuses --groups with a --from, a --to, a --direction or --reachable", () => {
    for (const extra of [["--from", "src/cli.ts"], ["--to", "src/lib.ts"], ["--direction", "inbound"], ["--reachable"]]) {
      const run = runInspectCli(fixtures.entryPoints, ["--groups", ...extra]);
      assert.strictEqual(run.exitCode, 1, extra.join(" "));
      assert.match(run.stderr, /--groups lists the disconnected groups of the whole graph/u);
      assert.strictEqual(run.stdout, "");
    }
  });
});

/**
 * A history question names a file as a person on Windows types it, in any case, and is answered for the file the
 * commit held, as today's questions are (2026-11-19, the Windows and command-line probe). The repository is the
 * history's scripted one, its first commit alone, so that the history is quick to write.
 */
describe("a history question about a file named in another case", () => {
  let repository = "";
  let commit = "";

  beforeAll(() => {
    repository = fs.mkdtempSync(path.join(os.tmpdir(), "inspect-history-case-"));
    temporaryWorkspaces.push(repository);
    [commit] = buildRepository(repository, SCRIPT.slice(0, 1));
    const written = runCli(path.join(repoRoot, "scripts", "live-documentation", "history.ts"), repository, ["--jobs", "1"]);
    assert.strictEqual(written.exitCode, 0, written.stderr);
  }, 300_000);

  it("answers for the file the commit held, by its own spelling, as for the name as spelled", () => {
    const spelled = runInspectCli(repository, ["--at", commit, "--from", "src/app/view.ts", "--json"]);
    assert.strictEqual(spelled.exitCode, 0, spelled.stderr);
    for (const named of ["SRC/App/View.TS", "src\\APP\\view.ts"]) {
      const folded = runInspectCli(repository, ["--at", commit, "--from", named, "--json"]);
      assert.strictEqual(folded.exitCode, 0, `${named}: ${folded.stderr}`);
      assert.deepStrictEqual(JSON.parse(folded.stdout), JSON.parse(spelled.stdout), named);
    }
    const linked = runInspectCli(repository, ["--at", commit, "--from", "src/APP/main.ts", "--to", "Src/App/View.ts"]);
    assert.strictEqual(linked.exitCode, 0, linked.stderr);
    assert.match(linked.stdout, /^Links between src\/app\/main\.ts and src\/app\/view\.ts: [1-9]/mu);
  });

  it("still says a file named in another case did not exist when none did", () => {
    const missing = runInspectCli(repository, ["--at", commit, "--from", "SRC/App/Nowhere.ts"]);
    assert.strictEqual(missing.exitCode, 0, missing.stderr);
    assert.match(missing.stdout, /SRC\/App\/Nowhere\.ts does not exist at /u);
  });
});
