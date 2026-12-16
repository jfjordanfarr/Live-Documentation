/**
 * The link command run as a process, as an agent or a pipeline runs it, over the TypeScript Rosetta sample copied with
 * a custom derived root (`notes/scan.fpk`): one line on standard output, deterministic bytes, Format 4 payload under
 * `--json`, and a one-line refusal on standard error with exit 1.
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "../../../packages/engine/src/config/liveDocumentationConfig";
import { readLinkText, type Format4Payload } from "../../../packages/explorer/src/client/persistence/link-format";
import { generateLiveDocs } from "../../../packages/generator/src/generator";
import { copyFixture } from "../../../scripts/oracle/fixture";

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
const linkScript = path.join(repoRoot, "scripts", "live-documentation", "link.ts");
const CONFIG = { root: "notes" };
const PROCESSOR = "src/processor.ts";
const MAIN = "src/main.ts";
let workspace = "";

function link(args: string[]): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", path.join(repoRoot, "tsconfig.base.json"), linkScript, "--workspace", workspace, ...args],
    { cwd: workspace, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (result.error) throw result.error;
  return { status: result.status ?? 0, stdout: result.stdout, stderr: result.stderr };
}

beforeAll(async () => {
  workspace = copyFixture(path.join(repoRoot, "tests", "integration", "programs", "typescript", "rosetta"), "link-cli-");
  fs.writeFileSync(path.join(workspace, ".live-documentation.config.json"), JSON.stringify(CONFIG));
  await generateLiveDocs({ workspaceRoot: workspace, config: normalizeLiveDocumentationConfig(CONFIG),
    logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
  expect(fs.existsSync(path.join(workspace, "notes", "scan.fpk")), "the stored form stands where the configuration puts it").toBe(true);
}, 120_000);

afterAll(() => {
  fs.rmSync(workspace, { recursive: true, force: true });
});

describe("live-documentation:link", () => {
  it("prints one line, the address after the base given, whose query reads back as Format 4", () => {
    const run = link(["--pin", MAIN, "--pin", `${PROCESSOR}#run`, "--base", "http://localhost:8766"]);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stderr).toBe("");
    const lines = run.stdout.split("\n");
    expect(lines.length, "one line and its end").toBe(2);
    expect(lines[0]).toMatch(/^http:\/\/localhost:8766\/\?s=[A-Za-z0-9+$-]+$/u);
    const reading = readLinkText(new URL(lines[0]).searchParams.get("s")!);
    expect(reading.ok).toBe(true);
    if (!reading.ok) return;
    expect(reading.payload.v).toBe(4);
    expect(reading.payload.scan).toMatch(/^[0-9a-f]{8}$/u);
    expect(reading.payload.look?.settings).toBeDefined();
    expect(reading.payload.ask.held).toEqual([MAIN, `${PROCESSOR}#run`]);
    expect(reading.payload.ask.subject).toBe(PROCESSOR);
  }, 60_000);

  it("prints the same bytes for the same input", () => {
    const args = ["--open", "src", "--pin", MAIN, "--3d", "--layout", "flow", "--to", PROCESSOR, "--json"];
    const first = link(args);
    expect(first.status, first.stderr).toBe(0);
    expect(link(args).stdout).toBe(first.stdout);
  }, 60_000);

  it("gives the address with the exact Format 4 payload read back under --json", () => {
    const run = link(["--open", "src", "--pin", MAIN, "--3d", "--layout", "structure", "--to", `${PROCESSOR}#summarize`, "--tests", "hidden", "--without-tuning", "--json"]);
    expect(run.status, run.stderr).toBe(0);
    const answer = JSON.parse(run.stdout) as { kind: string; address: string; state: Format4Payload };
    expect(answer.kind).toBe("link");
    expect(answer.address).toMatch(/^\/\?s=/u);
    const decoded = readLinkText(new URLSearchParams(answer.address.slice(1)).get("s")!);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.payload.look).toBeUndefined();
    expect(answer.state).toEqual(decoded.payload);
    expect(answer.state).toMatchObject({
      v: 4,
      ask: {
        subject: MAIN,
        held: ["src/", MAIN],
        to: `${PROCESSOR}#summarize`,
        hidden: ["tests"]
      },
      start: { picture: "room", arranged: "structure" }
    });
    expect(answer.state.scan).toMatch(/^[0-9a-f]{8}$/u);
  }, 60_000);

  it("reads the configured custom root and resolves a file path regardless of case or path separators", () => {
    const run = link(["--pin", "SRC\\Processor.TS", "--json"]);
    expect(run.status, run.stderr).toBe(0);
    expect((JSON.parse(run.stdout) as { state: Format4Payload }).state.ask.held).toEqual([PROCESSOR]);
  }, 60_000);

  it("refuses a name the scan does not hold, in one line on standard error that says what to do, printing nothing else", () => {
    const run = link(["--pin", "src/absent.ts", "--base", "http://localhost:8766"]);
    expect(run.status).toBe(1);
    expect(run.stdout).toBe("");
    expect(run.stderr.trimEnd().split("\n")).toEqual([
      "live-documentation:link: The Live Documentation scan holds no file or directory at src/absent.ts: name one by its path from the workspace's root, or run npm run live-documentation:generate if it is new. Run \"npm run live-documentation:link -- --help\" to list the options."
    ]);
  }, 60_000);

  it("refuses a symbol its file does not expose, naming those it does", () => {
    const run = link(["--pin", `${PROCESSOR}#absent`]);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`${PROCESSOR} exposes no symbol absent; it exposes run, summarize.`);
  }, 60_000);

  it("supports --base file:// offline URLs and --view-code ld:... outputs, refusing their combination", () => {
    const fileRun = link(["--pin", MAIN, "--base", "file:///tmp/review.html", "--json"]);
    expect(fileRun.status, fileRun.stderr).toBe(0);
    const fileAnswer = JSON.parse(fileRun.stdout) as { kind: string; address: string; state: Format4Payload };
    expect(fileAnswer.address).toMatch(/^file:\/\/\/tmp\/review\.html#s=[A-Za-z0-9+$-]+$/u);
    expect(fileAnswer.state.ask.held).toEqual([MAIN]);

    const codeRun = link(["--pin", MAIN, "--view-code"]);
    expect(codeRun.status, codeRun.stderr).toBe(0);
    const codeLine = codeRun.stdout.trimEnd();
    expect(codeLine).toMatch(/^ld:[A-Za-z0-9+$-]+$/u);

    const codeJsonRun = link(["--pin", MAIN, "--view-code", "--json"]);
    expect(codeJsonRun.status, codeJsonRun.stderr).toBe(0);
    const codeAnswer = JSON.parse(codeJsonRun.stdout) as { kind: string; address: string; state: Format4Payload };
    expect(codeAnswer.address).toBe(codeLine);
    expect(codeAnswer.state.ask.held).toEqual([MAIN]);

    const conflict = link(["--pin", MAIN, "--view-code", "--base", "file:///tmp/review.html"]);
    expect(conflict.status).toBe(1);
    expect(conflict.stderr).toContain("--view-code");
  }, 60_000);

  it("prints its options on --help and exits 0", () => {
    const run = link(["--help"]);
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("Usage: npm run live-documentation:link -- --pin <path>[#Symbol] [options]");
    for (const flag of ["--pin", "--open", "--subject", "--to", "--step", "--show-symbols", "--3d", "--layout", "--connections", "--without-tuning", "--code", "--tests", "--assets", "--docs", "--unsupported", "--base", "--view-code", "--json"]) {
      expect(run.stdout).toContain(flag);
    }
  }, 60_000);
});
