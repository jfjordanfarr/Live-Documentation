import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { configFor, TRACE_VARIABLE, WEBGL_SPEC_PATTERN, WORKERS_VARIABLE, workersFor } from "../tests/e2e/playwright.config";

/**
 * The three-pass runner (`dom`, `webgl`, `alone`), run as the gate runs it, against a stand-in for Playwright's
 * command line that records each call and exits as it is told. The runner is copied beside a `node_modules` holding
 * the stand-in, so that it finds the stand-in where it would find Playwright; nothing in it knows that it is under test.
 */
interface Call { argv: string[]; pass: string; port: string | undefined }

const FAKE_CLI = `
const fs = require("node:fs");
const pass = process.env.LIVE_DOCUMENTATION_E2E_PASS;
fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ argv: process.argv.slice(2), pass, port: process.env.LIVE_DOCUMENTATION_E2E_PORT }) + "\\n");
const outcome = process.env["FAKE_" + (pass || "list")] ?? "0";
if (!pass && outcome !== "0") process.stderr.write("Error: No tests found\\n");
if (outcome === "signal") process.kill(process.pid, "SIGTERM");
else process.exit(Number(outcome));
`;

function runPasses(args: string[], env: Record<string, string> = {}): { status: number | null; calls: Call[]; stderr: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "e2e-passes-"));
  try {
    fs.mkdirSync(path.join(root, "scripts"));
    fs.copyFileSync(path.join(__dirname, "e2e-passes.mjs"), path.join(root, "scripts", "e2e-passes.mjs"));
    const fake = path.join(root, "node_modules", "@playwright", "test");
    fs.mkdirSync(fake, { recursive: true });
    fs.writeFileSync(path.join(fake, "package.json"), JSON.stringify({ name: "@playwright/test", exports: { "./cli": "./cli.js" } }));
    fs.writeFileSync(path.join(fake, "cli.js"), FAKE_CLI);
    const log = path.join(root, "calls.jsonl");
    const run = spawnSync(process.execPath, [path.join(root, "scripts", "e2e-passes.mjs"), ...args], {
      cwd: os.tmpdir(),
      encoding: "utf8",
      env: { ...process.env, LIVE_DOCUMENTATION_E2E_PASS: "", ...env, FAKE_LOG: log }
    });
    const calls = fs.existsSync(log) ? fs.readFileSync(log, "utf8").trim().split("\n").map(line => JSON.parse(line) as Call) : [];
    return { status: run.status, calls, stderr: run.stderr };
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

/** Lists every `.spec.ts` file under `tests/e2e/` recursively as POSIX paths relative to `tests/e2e/`. */
function listAllSpecFiles(): string[] {
  const root = path.resolve(__dirname, "..", "tests", "e2e");
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".spec.ts")) found.push(path.relative(root, full).split(path.sep).join("/"));
    }
  };
  walk(root);
  return found.sort();
}

describe("the three-pass runner", () => {
  it("lists the narrowing whole, then runs dom, webgl, and alone passes with the caller's arguments after its own", () => {
    const { status, calls } = runPasses(["tests/e2e/a.spec.ts", "--grep", "x", "--repeat-each", "2"], { LIVE_DOCUMENTATION_E2E_PORT: "8791" });
    expect(status).toBe(0);
    expect(calls.map(call => call.pass)).toEqual(["", "dom", "webgl", "alone"]);
    expect(calls[0].argv.slice(3)).toEqual(["--list", "tests/e2e/a.spec.ts", "--grep", "x", "--repeat-each", "2"]);
    for (const call of calls.slice(1)) {
      // The configuration is found from the runner's own place, whatever the working directory.
      expect(call.argv[0]).toBe("test");
      expect(call.argv[1]).toBe("--config");
      expect(call.argv[2].split(path.sep).join("/")).toMatch(/\/tests\/e2e\/playwright\.config\.ts$/);
      // The runner adds no filter of its own, so the caller's `--grep` is the only one on the line and the pass's own
      // stands in the configuration, where Playwright applies both.
      expect(call.argv.slice(3)).toEqual(["--pass-with-no-tests", "tests/e2e/a.spec.ts", "--grep", "x", "--repeat-each", "2"]);
      expect(call.port).toBe("8791");
    }
  });

  it("runs all three passes when an earlier one fails, and exits with the worst status", () => {
    const domRed = runPasses([], { FAKE_dom: "1" });
    expect(domRed.calls.map(call => call.pass)).toEqual(["", "dom", "webgl", "alone"]);
    expect(domRed.status).toBe(1);
    expect(runPasses([], { FAKE_webgl: "2" }).status).toBe(2);
    expect(runPasses([], { FAKE_alone: "1" }).status).toBe(1);
    expect(runPasses([], { FAKE_dom: "1", FAKE_webgl: "2", FAKE_alone: "130" }).status).toBe(130);
  });

  it("counts a pass that ended by a signal as failed and still runs the remaining passes", () => {
    const { status, calls } = runPasses([], { FAKE_webgl: "signal" });
    expect(calls.map(call => call.pass)).toEqual(["", "dom", "webgl", "alone"]);
    expect(status).toBe(1);
  });

  it("fails, and runs no pass, when the narrowing selects no case in any pass, as Playwright alone fails on it", () => {
    const { status, calls, stderr } = runPasses(["tests/e2e/misspelt.spec.ts"], { FAKE_list: "1" });
    expect(calls.map(call => call.pass)).toEqual([""]);
    expect(status).toBe(1);
    expect(stderr).toContain("No tests found");
  });
});

describe("the browser suite's configuration under each pass", () => {
  /** Whether a config's `testMatch` / `testIgnore` selects a relative spec path. */
  const selectsFile = (config: { testMatch?: string | RegExp | Array<string | RegExp>; testIgnore?: string | RegExp | Array<string | RegExp> }, file: string): boolean => {
    const matches = (pattern: string | RegExp): boolean => (pattern instanceof RegExp ? pattern.test(file) : file.endsWith(".spec.ts"));
    const matchList = config.testMatch === undefined ? [] : Array.isArray(config.testMatch) ? config.testMatch : [config.testMatch];
    const ignoreList = config.testIgnore === undefined ? [] : Array.isArray(config.testIgnore) ? config.testIgnore : [config.testIgnore];
    return (matchList.length === 0 || matchList.some(matches)) && !ignoreList.some(matches);
  };

  /** What a configuration's filters keep of a test's file and title with its tags, as Playwright reads it. */
  const keeps = (config: { testMatch?: string | RegExp | Array<string | RegExp>; testIgnore?: string | RegExp | Array<string | RegExp>; grep?: RegExp | RegExp[]; grepInvert?: RegExp | RegExp[] }, file: string, title: string): boolean => {
    if (!selectsFile(config, file)) return false;
    const all = (value: RegExp | RegExp[] | undefined) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
    const grep = all(config.grep);
    return (grep.length === 0 || grep.some(pattern => pattern.test(title))) && !all(config.grepInvert).some(pattern => pattern.test(title));
  };

  it("partitions every real spec file and every test into exactly one of dom, webgl, or alone, with distinct reports and outputs", () => {
    const [dom, webgl, alone, direct] = [
      configFor("dom", undefined, {}, { cpus: 20, hasCard: true }),
      configFor("webgl", undefined, {}, { cpus: 20, hasCard: true }),
      configFor("alone", undefined, {}, { cpus: 20, hasCard: true }),
      configFor(undefined, undefined, {}, { cpus: 20, hasCard: true })
    ];
    expect([dom.workers, webgl.workers, alone.workers, direct.workers]).toEqual([8, 4, 1, 1]);
    expect([dom.fullyParallel, webgl.fullyParallel, alone.fullyParallel, direct.fullyParallel]).toEqual([true, true, false, false]);

    const specs = listAllSpecFiles();
    expect(specs.length).toBeGreaterThan(100);
    for (const file of specs) {
      // Every non-@alone test falls into dom XOR webgl; every @alone test falls into alone only.
      const normalPasses = [keeps(dom, file, `${file} normal case`), keeps(webgl, file, `${file} normal case`), keeps(alone, file, `${file} normal case`)];
      expect(normalPasses.filter(Boolean), `${file} normal case`).toHaveLength(1);
      expect(keeps(alone, file, `${file} normal case`), `${file} normal case not in alone`).toBe(false);

      const alonePasses = [keeps(dom, file, `${file} slow case @alone`), keeps(webgl, file, `${file} slow case @alone`), keeps(alone, file, `${file} slow case @alone`)];
      expect(alonePasses, `${file} @alone case`).toEqual([false, false, true]);

      // Direct run (no pass) keeps every case.
      expect(keeps(direct, file, `${file} normal case`)).toBe(true);
      expect(keeps(direct, file, `${file} slow case @alone`)).toBe(true);
    }

    // Every spec that directly observes the 3D scene belongs in the `webgl` pass.
    const e2eRoot = path.resolve(__dirname, "..", "tests", "e2e");
    const missedWebgl = specs.filter(file => {
      const text = fs.readFileSync(path.join(e2eRoot, file), "utf8");
      return /\bobserveGraph\b|\brenderedGraph\b/u.test(text) && !WEBGL_SPEC_PATTERN.test(file);
    });
    expect(missedWebgl, "specs observing the 3D WebGL scene must match WEBGL_SPEC_PATTERN").toEqual([]);
    // Strictly pure-DOM suites stay on the higher-concurrency `dom` pass.
    expect(WEBGL_SPEC_PATTERN.test("world-map-estate.spec.ts")).toBe(false);
    expect(WEBGL_SPEC_PATTERN.test("knowledge-sources.spec.ts")).toBe(false);

    // Each pass keeps distinct output directories and HTML report folders.
    const outputs = new Set([dom.outputDir, webgl.outputDir, alone.outputDir]);
    expect(outputs.size).toBe(3);
    expect([...outputs].every(Boolean)).toBe(true);
    const reporters = new Set([JSON.stringify(dom.reporter), JSON.stringify(webgl.reporter), JSON.stringify(alone.reporter), JSON.stringify(direct.reporter)]);
    expect(reporters.size).toBe(4);
  });

  it("scales workers adaptively for hardware WebGL, software WebGL, low-core machines, and env overrides", () => {
    // 20-thread RTX 3090 machine
    expect(workersFor("dom", {}, { cpus: 20, hasCard: true })).toBe(8);
    expect(workersFor("webgl", {}, { cpus: 20, hasCard: true })).toBe(4);
    expect(workersFor("alone", {}, { cpus: 20, hasCard: true })).toBe(1);
    // 4-core laptop with no GPU (software WebGL)
    expect(workersFor("dom", {}, { cpus: 4, hasCard: false })).toBe(1);
    expect(workersFor("webgl", {}, { cpus: 4, hasCard: false })).toBe(1);
    // 12-core CI VM with software WebGL
    expect(workersFor("dom", {}, { cpus: 12, hasCard: false })).toBe(4);
    expect(workersFor("webgl", {}, { cpus: 12, hasCard: false })).toBe(2);
    // Explicit override applies to dom/webgl only, never alone or direct runs
    expect(workersFor("dom", { [WORKERS_VARIABLE]: "3" }, { cpus: 20, hasCard: true })).toBe(3);
    expect(workersFor("webgl", { [WORKERS_VARIABLE]: "3" }, { cpus: 20, hasCard: true })).toBe(3);
    expect(workersFor("alone", { [WORKERS_VARIABLE]: "3" }, { cpus: 20, hasCard: true })).toBe(1);
    expect(workersFor(undefined, { [WORKERS_VARIABLE]: "3" }, { cpus: 20, hasCard: true })).toBe(1);
  });

  it("keeps traces off by default to avoid D3D12 readback overhead, and enables retain-on-failure via env opt-in", () => {
    const defaultCfg = configFor("webgl", undefined, {});
    const tracedCfg = configFor("webgl", undefined, { [TRACE_VARIABLE]: "1" });
    expect(defaultCfg.use?.trace).toBe("off");
    expect(defaultCfg.use?.screenshot).toBe("only-on-failure");
    expect(tracedCfg.use?.trace).toEqual({ mode: "retain-on-failure", snapshots: false });
  });
});
