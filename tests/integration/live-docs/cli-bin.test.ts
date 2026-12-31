/** Exercise the compiled CLI from a fresh workspace and a detached copy with only its bundled assets. */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { gunzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { emptyGitConfigFile } from "@live-documentation/engine/live-docs/history/git";

const REPO_ROOT = path.resolve(__dirname, "../../..");
const CLI_BUILD_SCRIPT = path.join(REPO_ROOT, "scripts", "build-cli.mjs");
const CLI_DIR = path.join(REPO_ROOT, "dist", "cli");
const CLI_BINARY = path.join(CLI_DIR, "live-documentation.cjs");

function isolatedEnv(extra?: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return {
    ...Object.fromEntries(
      Object.entries(process.env).filter(
        ([key]) => !key.startsWith("npm_") && key !== "INIT_CWD" && key !== "NODE_PATH"
      )
    ),
    ...extra
  };
}

function runBin(args: string[], options?: { cwd?: string; input?: string }): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [CLI_BINARY, ...args], {
    cwd: options?.cwd ?? REPO_ROOT,
    encoding: "utf8",
    input: options?.input,
    env: isolatedEnv()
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
    expect(version.stdout.trim()).toMatch(/^\d+\.\d+\.\d+$/u);
  });

  it("gives runnable first steps without changing an existing scanner when the workspace has no scan", async () => {
    const cwd = await fs.mkdtemp(path.join(os.tmpdir(), "ld first project "));
    try {
      const output = path.join(cwd, "Existing site");
      const scanner = path.join(output, "live-documentation-scanner.html");
      await fs.mkdir(output);
      await fs.writeFile(scanner, "previous scanner");
      await fs.writeFile(path.join(cwd, "greeting.ts"), "export const greeting = 'hello';\n");
      for (const args of [
        ["inspect", "--from", "greeting.ts", "--stack"],
        ["link", "--pin", "greeting.ts"],
        ["scan", "lint"],
        ["scan", "--check"],
        ["export", "--file", "greeting.ts"],
        ["pack", "--output", output],
        ["pack", "--output", output, "--no-scanner"]
      ]) {
        const refusal = runBin(args, { cwd });
        expect(refusal.status, args.join(" ")).toBe(1);
        expect(refusal.stderr, args.join(" ")).toContain("live-documentation scan");
        expect(refusal.stderr).not.toContain("live-documentation:generate");
        expect(await fs.readFile(scanner, "utf8")).toBe("previous scanner");
      }
      const scanned = runBin(["scan"], { cwd });
      expect(scanned.status, scanned.stderr).toBe(0);
      for (const args of [["inspect", "--from", "greeting.ts", "--at", "abc123"], ["pack", "--history", "all", "--output", output]]) {
        const refusal = runBin(args, { cwd });
        expect(refusal.status, refusal.stderr).toBe(1);
        expect(refusal.stderr).toContain("live-documentation scan history");
        expect(refusal.stderr).not.toContain("live-documentation:history");
        expect(await fs.readFile(scanner, "utf8")).toBe("previous scanner");
      }
      const missing = runBin(["link", "--pin", "new.ts"], { cwd });
      expect(missing.stderr).toContain("run live-documentation scan if it is new");

      // Reusing the folder must not edit other copies made with hard links.
      const original = path.join(cwd, "Earlier delivery");
      await fs.mkdir(original);
      const held = ["index.html", "explorer-data.json", "greeting.ts.md", path.basename(scanner)];
      for (const name of held) {
        if (name !== path.basename(scanner)) await fs.writeFile(path.join(output, name), "previous output");
        await fs.link(path.join(output, name), path.join(original, name));
      }
      const site = runBin(["pack", "--output", output], { cwd });
      expect(site.status, site.stderr).toBe(0);
      expect(site.stdout).toContain(output);
      expect(site.stdout).toContain("127.0.0.1");
      expect(site.stdout).not.toContain("npx");
      expect(await fs.readFile(scanner, "utf8")).toContain("<!DOCTYPE html>");
      const exported = runBin(["export", "--output", output], { cwd });
      expect(exported.status, exported.stderr).toBe(0);
      for (const name of held) {
        const prior = name === path.basename(scanner) ? "previous scanner" : "previous output";
        expect(await fs.readFile(path.join(original, name), "utf8")).toBe(prior);
        expect(await fs.readFile(path.join(output, name), "utf8")).not.toBe(prior);
      }
    } finally {
      await fs.rm(cwd, { recursive: true, force: true });
    }
  });

  it("keeps implicit reads and writes inside their folders while honouring an explicit scan or configuration", async () => {
    const sandbox = await fs.mkdtemp(path.join(os.tmpdir(), "ld boundaries "));
    const linkFolder = (from: string, to: string) => fs.symlink(from, to, process.platform === "win32" ? "junction" : "dir");
    try {
      const cwd = path.join(sandbox, "Current project");
      const other = path.join(sandbox, "Other project");
      const output = path.join(sandbox, "Delivery folder");
      await fs.mkdir(cwd);
      await fs.mkdir(output);
      await fs.mkdir(path.join(other, "src"), { recursive: true });
      await fs.writeFile(path.join(other, "first.ts"), "export const first = 1;\n");
      await fs.writeFile(path.join(other, "src", "second.ts"), "export const otherProjectSymbol = 2;\n");
      const scanned = runBin(["scan"], { cwd: other });
      expect(scanned.status, scanned.stderr).toBe(0);
      const data = path.join(other, ".live-documentation");
      const scan = path.join(data, "scan.fpk");
      await fs.mkdir(path.join(data, "history"));
      await fs.writeFile(path.join(data, "history", "history.fpk"), "out-of-bounds");
      await linkFolder(data, path.join(cwd, ".live-documentation"));
      const expectRefusedLink = (args: string[]) => {
        const result = runBin(args, { cwd });
        expect(result.status, args.join(" ")).toBe(1);
        expect(result.stderr, args.join(" ")).toContain("link");
        expect(result.stderr).not.toContain("--root");
        expect(result.stdout + result.stderr).not.toContain("otherProjectSymbol");
      };
      expectRefusedLink(["scan", "lint"]);
      expectRefusedLink(["export", "--file", "src/second.ts"]);
      expectRefusedLink(["inspect", "--at", "abc123", "--from", "first.ts"]);
      const explicit = runBin(["export", "--from-stored-form", scan, "--file", "src/second.ts"], { cwd });
      expect(explicit.status, explicit.stderr).toBe(0);
      expect(explicit.stdout).toContain("otherProjectSymbol");

      await linkFolder(other, path.join(output, "src"));
      expectRefusedLink(["export", scan, "--output", output]);
      await expect(fs.stat(path.join(output, "first.ts.md"))).rejects.toMatchObject({ code: "ENOENT" });
      await expect(fs.stat(path.join(other, "second.ts.md"))).rejects.toMatchObject({ code: "ENOENT" });
      await linkFolder(other, path.join(cwd, "dist"));
      expectRefusedLink(["pack", "--from-stored-form", scan]);
      expectRefusedLink(["pack", "--blank"]);
      await expect(fs.stat(path.join(other, "explorer"))).rejects.toMatchObject({ code: "ENOENT" });
      await expect(fs.stat(path.join(other, "scanner"))).rejects.toMatchObject({ code: "ENOENT" });

      // Windows directory junctions above need no special privilege. File symlinks can require elevation.
      if (process.platform !== "win32") {
        const configuration = path.join(other, "outside.json");
        await fs.writeFile(configuration, '{"root":"own-scan"}');
        await fs.symlink(configuration, path.join(cwd, ".live-documentation.config.json"));
        expectRefusedLink(["scan", "--dry-run"]);
        const configured = runBin(["scan", "--config", configuration, "--dry-run"], { cwd });
        expect(configured.status, configured.stderr).toBe(0);
        expect(configured.stdout).toContain("own-scan");
        await fs.symlink(configuration, path.join(output, "index.html"));
        expectRefusedLink(["pack", "--from-stored-form", scan, "--output", output]);
        expect(await fs.readFile(configuration, "utf8")).toBe('{"root":"own-scan"}');
      }
    } finally {
      await fs.rm(sandbox, { recursive: true, force: true });
    }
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

  it("dispatches bin.ts regardless of filename (renamed copy or symlink) without NODE_PATH and does not execute when required", async () => {
    const aliasDir = await fs.mkdtemp(path.join(os.tmpdir(), "ld-cli-aliases-"));
    const cleanEnv = isolatedEnv();
    const runAt = (entry: string, args: string[]) =>
      spawnSync(process.execPath, [entry, ...args], {
        cwd: aliasDir,
        encoding: "utf8",
        env: cleanEnv
      });

    try {
      for (const name of ["ld.cjs", "inspect.cjs"]) {
        const copied = path.join(aliasDir, `copy-${name}`);
        await fs.copyFile(CLI_BINARY, copied);
        const help = runAt(copied, ["--help"]);
        expect(help.status, `${name} copy stderr: ${help.stderr}`).toBe(0);
        expect(help.stdout).toContain("Usage: live-documentation <command> [options]");
        expect(help.stdout).not.toContain("--direction <dir>");

        const version = runAt(copied, ["--version"]);
        expect(version.status, `${name} version stderr: ${version.stderr}`).toBe(0);
        expect(version.stdout.trim()).toMatch(/^\d+\.\d+\.\d+/u);
      }

      // Exact subcommand-stem name `inspect.cjs` must still invoke the 5-verb router, not `inspect.ts`.
      const renamedInspect = path.join(aliasDir, "inspect.cjs");
      await fs.copyFile(CLI_BINARY, renamedInspect);
      const renamedHelp = runAt(renamedInspect, ["--help"]);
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

      // Invoking `--internal-history-worker` directly from a terminal (without IPC) is refused as an unknown command.
      const workerDirect = runAt(renamedInspect, ["--internal-history-worker"]);
      expect(workerDirect.status).toBe(1);
      expect(workerDirect.stderr).toContain('Unknown command "--internal-history-worker"');
    } finally {
      await fs.rm(aliasDir, { recursive: true, force: true });
    }
  });

  it("runs fully standalone from an isolated dist/cli/ copy with zero NODE_PATH and zero node_modules", async () => {
    const sandbox = await fs.mkdtemp(path.join(os.tmpdir(), "ld-cli-standalone-"));
    try {
      const copiedCliDir = path.join(sandbox, "cli");
      const copiedBin = path.join(copiedCliDir, "live-documentation.cjs");
      const loneBin = path.join(sandbox, "lone", "live-documentation.cjs");
      const repoDir = path.join(sandbox, "example project");
      const outDir = path.join(sandbox, "generated files");
      await fs.cp(CLI_DIR, copiedCliDir, { recursive: true });
      await fs.mkdir(path.dirname(loneBin), { recursive: true });
      await fs.copyFile(CLI_BINARY, loneBin);
      await fs.mkdir(path.join(repoDir, "src"), { recursive: true });
      await fs.mkdir(outDir, { recursive: true });

      const gitEnv = isolatedEnv({
        GIT_CONFIG_GLOBAL: emptyGitConfigFile(),
        GIT_CONFIG_NOSYSTEM: "1"
      });
      const git = (...args: string[]) =>
        execFileSync("git", args, { cwd: repoDir, env: gitEnv, stdio: "pipe", encoding: "utf8" });

      git("init", "-q", "-b", "main");
      await fs.writeFile(path.join(repoDir, ".gitignore"), "src/secret.ts\n.live-documentation/\n", "utf8");
      await fs.writeFile(
        path.join(repoDir, "src", "a.ts"),
        "/** Entry point. */\nexport function alpha(): number { return 1; }\n",
        "utf8"
      );
      await fs.writeFile(
        path.join(repoDir, "src", "b.py"),
        "\"\"\"Python helper.\"\"\"\ndef compute_total(value):\n    return value + 1\n",
        "utf8"
      );
      await fs.writeFile(
        path.join(repoDir, "src", "secret.ts"),
        "export const TOP_SECRET_MARKER = 'do-not-leak';\n",
        "utf8"
      );
      await fs.writeFile(
        path.join(repoDir, "board.md"),
        [
          "# Standalone board",
          "",
          "## Metadata",
          "- Layer: 3",
          "",
          "## Authored",
          "### Purpose",
          "Minimal standalone test board.",
          "",
          "## Declared",
          "",
          "### Things",
          "",
          "#### `core`",
          "- Kind: service",
          "- From: `src`",
          "",
          "#### `cli`",
          "- Kind: tool",
          "",
          "### Connections",
          "- `cli` to `core` over `call`",
          ""
        ].join("\n"),
        "utf8"
      );
      git("add", ".gitignore", "src/a.ts", "src/b.py", "board.md");
      git("-c", "user.name=Test", "-c", "user.email=test@example.test", "commit", "-qm", "Initial commit");

      await fs.writeFile(
        path.join(repoDir, "src", "a.ts"),
        "/** Entry point v2. */\nexport function alpha(): number { return 2; }\nexport function beta(): number { return alpha(); }\n",
        "utf8"
      );
      git("add", "src/a.ts");
      git("-c", "user.name=Test", "-c", "user.email=test@example.test", "commit", "-qm", "Add beta");

      const runCopied = (entry: string, args: string[], cwd = outDir) =>
        spawnSync(process.execPath, [entry, ...args], { cwd, encoding: "utf8", env: gitEnv });

      const help = runCopied(copiedBin, ["--help"]);
      expect(help.status).toBe(0);
      const manifest = await fs.readFile(path.join(copiedCliDir, "assets", "manifest.json"));
      const explorerId = createHash("sha256").update(manifest).digest("hex");
      const cliId = createHash("sha256").update("cli\0").update(await fs.readFile(copiedBin)).update("\0manifest\0").update(manifest).update("\0").digest("hex");
      expect(help.stdout).toContain(`CLI build: ${cliId}`);
      expect(help.stdout).toContain(`Explorer build: ${explorerId}`);
      const generatorTag = `<meta name="generator" content="Live Documentation Explorer ${explorerId}" />`;
      expect(runCopied(copiedBin, ["--version"]).stdout.trim()).toMatch(/^\d+\.\d+\.\d+/u);

      const isolatedScan = path.join(outDir, "scan.fpk");
      const scanRes = runCopied(copiedBin, ["scan", "--workspace", repoDir, "--stored-form", isolatedScan]);
      expect(scanRes.status, scanRes.stderr).toBe(0);

      // Python grammar (.wasm.gz) must load from assets/grammars/ and parse `compute_total`.
      const exportPy = runCopied(copiedBin, ["export", isolatedScan, "--file", "src/b.py"]);
      expect(exportPy.status, exportPy.stderr).toBe(0);
      expect(exportPy.stdout).toContain("compute_total");

      // Ignored `src/secret.ts` must not appear in the scan.
      const inspectSecret = runCopied(copiedBin, ["inspect", "--from-stored-form", isolatedScan, "--from", "src/secret.ts"]);
      expect(inspectSecret.status).not.toBe(0);

      const inspectRes = runCopied(copiedBin, ["inspect", "--from-stored-form", isolatedScan, "--stops", "--json"]);
      expect(inspectRes.status, inspectRes.stderr).toBe(0);

      const boardRes = runCopied(copiedBin, ["scan", "board", path.join(repoDir, "board.md"), "--workspace", repoDir]);
      expect(boardRes.status, boardRes.stderr).toBe(0);

      const linkRes = runCopied(copiedBin, ["link", "--from-stored-form", isolatedScan, "--pin", "src/a.ts#alpha", "--view-code"]);
      expect(linkRes.status, linkRes.stderr).toBe(0);
      expect(linkRes.stdout.trim().startsWith("ld:")).toBe(true);

      // Pack a read-only single-file HTML snapshot with strict matching CSP hash and zero leaked secret text.
      const mapHtmlPath = path.join(outDir, "map.html");
      const packMap = runCopied(copiedBin, [
        "pack",
        "--workspace",
        repoDir,
        "--from-stored-form",
        isolatedScan,
        "--single-file",
        mapHtmlPath,
        "--read-only"
      ]);
      expect(packMap.status, packMap.stderr).toBe(0);
      const mapHtml = await fs.readFile(mapHtmlPath, "utf8");
      expect(mapHtml).toContain(generatorTag);
      expect(mapHtml.length).toBeGreaterThan(100_000);
      expect(mapHtml).not.toContain("TOP_SECRET_MARKER");
      expect(mapHtml).not.toContain("secret.ts");
      const mapScripts = [...mapHtml.matchAll(/<script>([\s\S]*?)<\/script>/gu)];
      expect(mapScripts).toHaveLength(1);
      const mapHash = createHash("sha256").update(mapScripts[0][1], "utf8").digest("base64");
      expect(mapHtml).toContain(`'sha256-${mapHash}'`);

      // Pack a blank single-file scanner quickly (< 5 s) with valid CSP hash.
      const blankHtmlPath = path.join(outDir, "blank.html");
      const blankStarted = performance.now();
      const packBlank = runCopied(copiedBin, ["pack", "--blank", "-o", blankHtmlPath]);
      const blankElapsedMs = performance.now() - blankStarted;
      expect(packBlank.status, packBlank.stderr).toBe(0);
      expect(packBlank.stdout).toContain("8 grammars");
      expect(blankElapsedMs).toBeLessThan(5_000);
      const blankHtml = await fs.readFile(blankHtmlPath, "utf8");
      expect(blankHtml).toContain(generatorTag);
      const blankScripts = [...blankHtml.matchAll(/<script>([\s\S]*?)<\/script>/gu)];
      expect(blankScripts).toHaveLength(1);
      const blankHash = createHash("sha256").update(blankScripts[0][1], "utf8").digest("base64");
      expect(blankHtml).toContain(`'sha256-${blankHash}'`);

      const site = runCopied(copiedBin, ["pack", "--from-stored-form", isolatedScan, "--output", outDir, "--no-scanner"]);
      expect(site.status, site.stderr).toBe(0);
      expect(await fs.readFile(path.join(outDir, "index.html"), "utf8")).toContain(generatorTag);

      // Symlinked entry outside `cli/` still finds sibling `assets/` via `realpathSync(__filename)`.
      if (process.platform !== "win32") {
        const binLinkDir = path.join(sandbox, "bin");
        await fs.mkdir(binLinkDir, { recursive: true });
        const symBin = path.join(binLinkDir, "live-documentation");
        await fs.symlink(copiedBin, symBin);
        const symBlank = runCopied(symBin, ["pack", "--blank", "-o", path.join(outDir, "sym-blank.html")]);
        expect(symBlank.status, symBlank.stderr).toBe(0);
      }

      // `scan history` proves forked `--internal-history-worker` and bundled `generatorIdentity.ts` work with zero NODE_PATH.
      const historyDir = path.join(repoDir, ".live-documentation", "history");
      await fs.mkdir(historyDir, { recursive: true });
      const keep = path.join(outDir, "unrelated.txt");
      await fs.writeFile(keep, "untouched");
      await fs.link(keep, path.join(historyDir, ".gitignore"));
      const historyRes = runCopied(copiedBin, ["scan", "history", "--workspace", repoDir]);
      expect(historyRes.status, historyRes.stderr).toBe(0);
      const historyPack = await fs.stat(path.join(historyDir, "history.fpk"));
      expect(historyPack.size).toBeGreaterThan(0);
      expect(await fs.readFile(keep, "utf8")).toBe("untouched");
      const carried = path.join(outDir, "explorer-history.fpk");
      for (const rule of [["all"], ["last", "1"]]) {
        await fs.link(keep, carried);
        const published = runCopied(copiedBin, [
          "pack", "--workspace", repoDir, "--from-stored-form", isolatedScan, "--output", outDir, "--no-scanner", "--history", ...rule
        ]);
        expect(published.status, published.stderr).toBe(0);
        expect((await fs.stat(carried)).size).toBeGreaterThan(100);
        expect(await fs.readFile(keep, "utf8")).toBe("untouched");
        await fs.unlink(carried);
      }

      // Lone `.cjs` without sibling `assets/` fails loudly with a clear message naming `assets/`.
      const lonePack = runCopied(loneBin, ["pack", "--blank", "-o", path.join(outDir, "nope.html")]);
      expect(lonePack.status).not.toBe(0);
      expect(lonePack.stderr).toMatch(/missing required sibling "assets" directory/u);

      const nopeFpk = path.join(outDir, "nope.fpk");
      const loneScan = runCopied(loneBin, ["scan", "--workspace", repoDir, "--no-cache", "--stored-form", nopeFpk]);
      expect(loneScan.status).not.toBe(0);
      expect(loneScan.stderr).toMatch(/missing required sibling "assets" directory/u);
      await expect(fs.stat(nopeFpk)).rejects.toMatchObject({ code: "ENOENT" });
    } finally {
      await fs.rm(sandbox, { recursive: true, force: true });
    }
  }, 60_000);

  it("prepares the one scene of a site with every day it carries, and names nothing the scan leaves out", async () => {
    const folder = await fs.mkdtemp(path.join(os.tmpdir(), "ld-scene-")), root = path.join(folder, "shop"), output = path.join(folder, "site");
    const git = (day: string, ...args: string[]): void => void execFileSync("git", ["-C", root, ...args], { stdio: "pipe", env: { ...isolatedEnv(), GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid", GIT_COMMITTER_DATE: `${day}T10:00:00Z` } });
    const put = (file: string, text: string): Promise<void> => fs.writeFile(path.join(root, file), text), commit = (day: string, words: string): void => { git(day, "add", "-A"); git(day, "commit", "-q", "-m", words); };
    try {
      await fs.mkdir(root); git("2026-01-01", "init", "-q", "-b", "main");
      await put("till.ts", "export const till = 1;\n"); await put("bell.ts", "import { till } from './till';\nexport const bell = till;\n"); await put("notes.txt", "one\n"); commit("2026-01-01", "Open the shop");
      await fs.rm(path.join(root, "bell.ts")); await put("door.ts", "import { till } from './till';\nexport const door = till;\n"); commit("2026-01-03", "A door for a bell");
      await put(".gitignore", "secret.ts\n.live-documentation/\n"); await put("secret.ts", "export const secret = 1;\n"); commit("2026-01-04", "Keep one to ourselves");
      for (const args of [["scan", "--workspace", root], ["scan", "history", "--workspace", root], ["pack", "--workspace", root, "--output", output, "--scene", "--no-scanner"]]) { const { status, stderr } = runBin(args); expect(status, stderr).toBe(0); }
      const text = await fs.readFile(path.join(output, "explorer-scene.json"), "utf8"), scene = JSON.parse(text) as { paths: string[]; files: [string][]; days: { name: string; came: number[]; left: number[] }[]; moments: { words: string; came: number[]; left: number[]; lines: number[] }[]; pitches: unknown[] };
      const named = (some: number[]): string[] => some.map(i => scene.paths[i]);
      expect(scene.days.map(({ name, came, left }) => [name, named(came).filter(file => file.endsWith(".ts")), named(left)])).toEqual([["January 1", ["bell.ts", "till.ts"], []], ["January 3", ["door.ts"], ["bell.ts"]], ["January 4", [], []]].slice(0, scene.days.length));
      expect(scene.moments.map(({ words }) => words).slice(0, 2)).toEqual(["Open the shop", "A door for a bell"]);
      expect(named(scene.moments[1].left)).toEqual(["bell.ts"]); expect(scene.moments[1].lines).toHaveLength(2); expect(scene.pitches.length).toBeGreaterThan(0);
      expect(text).not.toContain("secret"); expect(text).not.toContain("ada@");
      expect((JSON.parse(await fs.readFile(path.join(output, "explorer-data.json"), "utf8")) as { scene?: unknown }).scene).toEqual({ file: "explorer-scene.json" });
      // One file carries the same scene inside it, with the same past, and as little that is nobody's business.
      const one = path.join(folder, "one.html"), single = runBin(["pack", "--from-stored-form", path.join(root, ".live-documentation", "scan.fpk"), "--workspace", root, "--single-file", one, "--history", "all", "--scene"]); expect(single.status, single.stderr).toBe(0);
      const held = gunzipSync(Buffer.from(/<script[^>]*id="live-docs-scene"[^>]*>([^<]*)</u.exec(await fs.readFile(one, "utf8"))![1], "base64")).toString("utf8"), within = JSON.parse(held) as typeof scene;
      expect(within.paths).toEqual(scene.paths); expect(within.moments.map(({ words }) => words)).toEqual(scene.moments.map(({ words }) => words)); expect(held).not.toContain("secret"); expect(held).not.toContain("ada@");
    } finally { await fs.rm(folder, { recursive: true, force: true }); }
  }, 60_000);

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
