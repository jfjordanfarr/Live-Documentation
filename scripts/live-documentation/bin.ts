#!/usr/bin/env node
/**
 * Compiled 5-verb `live-documentation` CLI router (`scan`, `inspect`, `link`, `pack`, `export`).
 *
 * Compiles via `scripts/build-cli.mjs` into the standalone `dist/cli/` folder
 * (`live-documentation.cjs` beside its pre-built `assets/` directory) so users, agents, and
 * pipelines can run every Live Documentation command with Node 26 alone—no `tsx` and no
 * `node_modules/`. Keep `live-documentation.cjs` and `assets/` together when copying.
 *
 * @module bin
 */
import process from "node:process";

import { bundledCliCodeHash } from "@live-documentation/engine/tooling/cliBundle";
import { readExplorerManifest, resolveExplorerAssetsDir } from "@live-documentation/explorer/shared/buildAssets";
import { runHistoryWorker } from "@live-documentation/generator/history/summarizeChange";

import { run as runBoard } from "./board";
import { run as runBuildScanner } from "./build-scanner";
import { endQuietlyWhenThePipeCloses, isBundledCli, isDirectEntry, packageVersion, runCommand, sanitizeSingleLineTerminalText, setCommandInvocation, UsageError } from "./cli";
import { run as runExportMarkdown } from "./export-markdown";
import { run as runGenerate } from "./generate";
import { run as runHistory } from "./history";
import { run as runInspect } from "./inspect";
import { run as runLeaveOut } from "./leave-out";
import { run as runLink } from "./link";
import { run as runLint } from "./lint";
import { run as runSong } from "./song";
import { run as runVisualizeStatic } from "./visualize-static";

const PACK_SCOPE_REFUSAL = "--scope is not available until subset cut verification is complete.";

function hasScopeFlag(argv: readonly string[]): boolean {
  return argv.some((token) => token === "--scope" || token.startsWith("--scope="));
}

/** Keep --version machine-readable and --help usable even if the CLI was copied without its assets. */
async function buildInformation(): Promise<string> {
  if (!isBundledCli()) return "";
  try {
    const { buildId } = await readExplorerManifest(resolveExplorerAssetsDir("--help"));
    return `\nCLI build: ${bundledCliCodeHash()}\nExplorer build: ${buildId}`;
  } catch (error) {
    return `\nBuild information unavailable. ${sanitizeSingleLineTerminalText(error instanceof Error ? error.message : String(error))}`;
  }
}

async function usage(): Promise<string> {
  return [
    "Usage: live-documentation <command> [options]",
    "",
    "Commands:",
    "  scan [options]           Scan a folder into <root>/scan.fpk (or check freshness with --check).",
    "    scan history           Compute commit-by-commit change history (<root>/history/history.fpk).",
    "    scan leave-out         Preview and edit leave-out rules against a folder.",
    "    scan board             Parse, lint, and inspect a World Map board file.",
    "    scan lint              Check scan health, connectivity, and symbol addressability.",
    "  inspect [options]        Query paths, neighbours, reachability, held sets, stops, communities,",
    "                           history commits, or a shared link (--view).",
    "  link [options]           Build a Format 4 Explorer URL or offline ld: view code.",
    "  pack [options]           Build a static Explorer site or a single HTML file (--single-file).",
    "    pack --blank           Make a standalone HTML scanner to open directly in a browser.",
    "  export [options]         Export Markdown Live Docs on demand from a scan.",
    "    export song <map>      Save the history that a map carries as a song (MP3) or as its notes (MIDI).",
    "",
    "Options:",
    "  --stack                  Print the full error stack trace on failure (accepted by every command).",
    "  -v, --version            Print the engine version.",
    "  -h, --help               Print this help.",
    "",
    "Run `live-documentation <command> --help` for options on any command."
  ].join("\n") + await buildInformation();
}

/** Runs the 5-verb `live-documentation` CLI with explicit argument tokens. */
export async function run(argv: string[] = process.argv.slice(2)): Promise<void> {
  endQuietlyWhenThePipeCloses();
  setCommandInvocation("live-documentation");

  if (argv.length === 0 || argv[0] === "-h" || argv[0] === "--help") {
    console.log(await usage());
    return;
  }

  if (argv[0] === "-v" || argv[0] === "--version") {
    console.log(await packageVersion("engine"));
    return;
  }

  const [verb, ...rest] = argv;

  switch (verb) {
    case "scan": {
      const sub = rest[0];
      if (sub === "history") {
        setCommandInvocation("live-documentation scan history");
        await runHistory(rest.slice(1));
        return;
      }
      if (sub === "leave-out") {
        setCommandInvocation("live-documentation scan leave-out");
        await runLeaveOut(rest.slice(1));
        return;
      }
      if (sub === "board") {
        setCommandInvocation("live-documentation scan board");
        await runBoard(rest.slice(1));
        return;
      }
      if (sub === "lint") {
        setCommandInvocation("live-documentation scan lint");
        await runLint(rest.slice(1));
        return;
      }
      setCommandInvocation("live-documentation scan");
      await runGenerate(rest);
      return;
    }

    case "inspect": {
      setCommandInvocation("live-documentation inspect");
      await runInspect(rest);
      return;
    }

    case "link": {
      setCommandInvocation("live-documentation link");
      await runLink(rest);
      return;
    }

    case "pack": {
      if (hasScopeFlag(rest)) {
        console.error(PACK_SCOPE_REFUSAL);
        process.exitCode = 1;
        return;
      }
      if (rest[0] === "scanner") {
        setCommandInvocation("live-documentation pack scanner");
        await runBuildScanner(rest.slice(1));
        return;
      }
      if (rest.includes("--blank")) {
        setCommandInvocation("live-documentation pack --blank");
        await runBuildScanner(rest.filter((token) => token !== "--blank"));
        return;
      }
      setCommandInvocation("live-documentation pack");
      await runVisualizeStatic(rest);
      return;
    }

    case "export": {
      if (rest[0] === "song") {
        setCommandInvocation("live-documentation export song");
        await runSong(rest.slice(1));
        return;
      }
      setCommandInvocation("live-documentation export");
      await runExportMarkdown(rest);
      return;
    }

    default:
      throw new UsageError(`Unknown command "${verb}". Available commands: scan, inspect, link, pack, export.`);
  }
}

const isMain = isBundledCli()
  ? typeof require === "function" && require.main === module
  : isDirectEntry("bin.ts");
if (isMain) {
  if (isBundledCli() && process.argv[2] === "--internal-history-worker" && typeof process.send === "function") {
    const [, , , store, folder, workspaceRoot] = process.argv;
    if (store === undefined || folder === undefined) {
      process.stderr.write("usage: live-documentation --internal-history-worker <git directory> <folder> [workspaceRoot]\n");
      process.exit(2);
    }
    runHistoryWorker(store, folder, workspaceRoot);
  } else {
    runCommand("live-documentation", () => run());
  }
}
