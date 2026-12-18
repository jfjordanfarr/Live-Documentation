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

  it("dispatches bin.ts regardless of filename (renamed copy or symlink) and does not execute when required", async () => {
    const aliasDir = await fs.mkdtemp(path.join(tempDir, "aliases-"));
    const nodePath = [path.join(REPO_ROOT, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
    const cleanEnv = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !key.startsWith("npm_") && key !== "INIT_CWD")
    );
    const runAt = (entry: string, args: string[], extraEnv?: NodeJS.ProcessEnv) =>
      spawnSync(process.execPath, [entry, ...args], {
        cwd: aliasDir,
        encoding: "utf8",
        env: { ...cleanEnv, ...extraEnv }
      });

    for (const name of ["ld.cjs", "inspect.cjs"]) {
      const copied = path.join(aliasDir, `copy-${name}`);
      await fs.copyFile(CLI_BINARY, copied);
      const help = runAt(copied, ["--help"], { NODE_PATH: nodePath });
      expect(help.status, `${name} copy stderr: ${help.stderr}`).toBe(0);
      expect(help.stdout).toContain("Usage: live-documentation <command> [options]");
      expect(help.stdout).not.toContain("--direction <dir>");

      const version = runAt(copied, ["--version"], { NODE_PATH: nodePath });
      expect(version.status, `${name} version stderr: ${version.stderr}`).toBe(0);
      expect(version.stdout.trim()).toMatch(/^\d+\.\d+\.\d+/u);
    }

    // Exact subcommand-stem name `inspect.cjs` must still invoke the 5-verb router, not `inspect.ts`.
    const renamedInspect = path.join(aliasDir, "inspect.cjs");
    await fs.copyFile(CLI_BINARY, renamedInspect);
    const renamedHelp = runAt(renamedInspect, ["--help"], { NODE_PATH: nodePath });
    expect(renamedHelp.status, renamedHelp.stderr).toBe(0);
    expect(renamedHelp.stdout).toContain("Usage: live-documentation <command> [options]");
    expect(renamedHelp.stdout).not.toContain("--direction <dir>");

    if (process.platform !== "win32") {
      for (const name of ["sym-ld.cjs", "inspect"]) {
        const linked = path.join(aliasDir, name);
        await fs.symlink(CLI_BINARY, linked);
        const symHelp = runAt(linked, ["--help"]);
        expect(symHelp.status, `${name} symlink stderr: ${symHelp.stderr}`).toBe(0);
        expect(symHelp.stdout).toContain("Usage: live-documentation <command> [options]");
        expect(symHelp.stdout).not.toContain("--direction <dir>");
      }
    }

    // Requiring the bundle must not auto-execute the CLI router.
    const required = spawnSync(process.execPath, ["-e", "const m = require(process.argv[1]); if (typeof m.run !== 'function') process.exit(2);", CLI_BINARY], {
      cwd: aliasDir,
      encoding: "utf8",
      env: cleanEnv
    });
    expect(required.status, required.stderr).toBe(0);
    expect(required.stdout).toBe("");
  });

  it("prints invocation-aware help without stale pre-scan wording across subcommands", () => {
    const cases: Array<[string[], string]> = [
      [["scan", "--help"], "Usage: live-documentation scan [options]"],
      [["scan", "history", "--help"], "Usage: live-documentation scan history [options]"],
      [["scan", "leave-out", "--help"], "Usage: live-documentation scan leave-out [options]"],
      [["scan", "board", "--help"], "Usage: live-documentation scan board [<board.md>] [options]"],
      [["scan", "lint", "--help"], "Usage: live-documentation scan lint [options]"],
      [["inspect", "--help"], "Usage: live-documentation inspect [options]"],
      [["link", "--help"], "Usage: live-documentation link --pin <path>[#Symbol] [options]"],
      [["pack", "--help"], "Usage: live-documentation pack [options]"],
      [["pack", "--blank", "--help"], "Usage: live-documentation pack --blank [options]"],
      [["export", "--help"], "Usage: live-documentation export [<file.fpk>] (--file <path> | --output <dir>) [options]"]
    ];
    for (const [args, expectedUsage] of cases) {
      const res = runBin(args);
      expect(res.status, `${args.join(" ")}: ${res.stderr}`).toBe(0);
      expect(res.stdout).toContain(expectedUsage);
      expect(res.stdout).toContain("--stack");
      expect(res.stdout).not.toContain("npm run live-documentation:");
      expect(res.stdout).not.toContain("tsx scripts/");
      expect(res.stdout).not.toContain("Which files receive docs");
      expect(res.stdout).not.toContain("Live Docs committed there");
      expect(res.stdout).not.toContain("690f5d27");
      expect(res.stdout).not.toContain("in this checkout");
    }
    expect(runBin(["scan", "leave-out", "--help"]).stdout).toContain("--use-found");
  });
});
