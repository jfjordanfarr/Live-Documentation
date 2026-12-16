import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const REPO_ROOT = path.resolve(__dirname, "../../..");
const CLI_BUILD_SCRIPT = path.join(REPO_ROOT, "scripts", "build-cli.mjs");
const CLI_BINARY = path.join(REPO_ROOT, "dist", "cli", "live-documentation.cjs");

function runBin(args: string[], options?: { cwd?: string; input?: string }): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [CLI_BINARY, ...args], {
    cwd: options?.cwd ?? REPO_ROOT,
    encoding: "utf8",
    input: options?.input,
    // Strip npm_* lifecycle vars so invocationFolder uses cwd cleanly.
    env: Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !key.startsWith("npm_") && key !== "INIT_CWD")
    )
  });
  return {
    status: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? ""
  };
}

describe("standalone 5-verb live-documentation CLI binary (zero tsx)", () => {
  let tempDir: string;
  let scanPath: string;

  beforeAll(async () => {
    // Compile the standalone CJS CLI binary once via Node (no tsx involved).
    execFileSync(process.execPath, [CLI_BUILD_SCRIPT], { cwd: REPO_ROOT, stdio: "pipe" });

    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "ld-cli-bin-"));
    await fs.mkdir(path.join(tempDir, "src"), { recursive: true });
    await fs.writeFile(
      path.join(tempDir, "src", "provider.ts"),
      "/** Supplies greetings. */\nexport function greet(name: string): string { return `hi ${name}`; }\n",
      "utf8"
    );
    await fs.writeFile(
      path.join(tempDir, "src", "consumer.ts"),
      "/** Calls provider. */\nimport { greet } from './provider';\nexport function run(): string { return greet('world'); }\n",
      "utf8"
    );
    scanPath = path.join(tempDir, "scan.fpk");
  }, 30_000);

  afterAll(async () => {
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it("prints top-level help listing all 5 verbs and prints version without tsx", () => {
    const help = runBin(["--help"]);
    expect(help.status).toBe(0);
    for (const verb of ["scan", "inspect", "link", "pack", "export"]) {
      expect(help.stdout).toContain(verb);
    }

    const version = runBin(["--version"]);
    expect(version.status).toBe(0);
    expect(version.stdout.trim()).toMatch(/^\d+\.\d+\.\d+/u);
  });

  it("routes scan, scan lint, inspect, link, export, and refuses pack --scope", () => {
    // 1. scan --dry-run succeeds without writing a file
    const dry = runBin(["scan", "--workspace", tempDir, "--stored-form", scanPath, "--dry-run"]);
    expect(dry.status, dry.stderr).toBe(0);
    expect(dry.stdout).toContain("Would write stored form");

    // 2. scan writes scan.fpk cleanly
    const written = runBin(["scan", "--workspace", tempDir, "--stored-form", scanPath]);
    expect(written.status, written.stderr).toBe(0);
    expect(written.stdout).toContain("Wrote stored form");

    // 3. scan lint verifies the written scan
    const linted = runBin(["scan", "lint", "--from-stored-form", scanPath]);
    expect(linted.status, linted.stderr).toBe(0);

    // 4. inspect --stops --json and reverseCommand invocation wording
    const stops = runBin(["inspect", "--from-stored-form", scanPath, "--stops", "--json"]);
    expect(stops.status, stops.stderr).toBe(0);
    const stopsJson = JSON.parse(stops.stdout);
    expect(stopsJson.kind).toBe("stops");

    const reverse = runBin([
      "inspect",
      "--from-stored-form",
      scanPath,
      "--from",
      "src/provider.ts",
      "--to",
      "src/consumer.ts",
      "--direction",
      "outbound"
    ]);
    expect(reverse.status).toBe(4);
    expect(reverse.stdout).toContain("live-documentation inspect --from src/consumer.ts --to src/provider.ts");
    expect(reverse.stdout).not.toContain("npm run live-documentation:inspect");

    // 5. link --view-code piped directly to inspect --view --json
    const linked = runBin([
      "link",
      "--from-stored-form",
      scanPath,
      "--pin",
      "src/consumer.ts#run",
      "--to",
      "src/provider.ts#greet",
      "--view-code"
    ]);
    expect(linked.status, linked.stderr).toBe(0);
    const viewCode = linked.stdout.trim();
    expect(viewCode.startsWith("ld:")).toBe(true);

    const viewed = runBin(["inspect", "--from-stored-form", scanPath, "--view", "--json"], { input: `${viewCode}\n` });
    expect(viewed.status, viewed.stderr).toBe(0);
    const viewedJson = JSON.parse(viewed.stdout);
    expect(viewedJson.kind).toBe("view");
    expect(viewedJson.scanMatches).toBe(true);
    expect(viewedJson.state.ask.held).toEqual(["src/consumer.ts#run"]);
    expect(viewedJson.state.ask.to).toBe("src/provider.ts#greet");

    // 6. export --file produces Markdown Live Doc from scan.fpk
    const exported = runBin(["export", scanPath, "--file", "src/consumer.ts"]);
    expect(exported.status, exported.stderr).toBe(0);
    expect(exported.stdout).toContain("src/consumer.ts");

    // 7. pack --scope is explicitly refused with exit 1
    for (const scopeArgs of [["pack", "--scope", "src/"], ["pack", "--scope=src/"]]) {
      const refused = runBin(scopeArgs);
      expect(refused.status).toBe(1);
      expect(refused.stderr.trim()).toBe("--scope is not available until subset cut verification is complete.");
    }

    // 8. Unknown verb gives a concise refusal pointing to live-documentation --help
    const unknown = runBin(["nope"]);
    expect(unknown.status).toBe(1);
    expect(unknown.stderr).toContain("live-documentation --help");
  });
});
