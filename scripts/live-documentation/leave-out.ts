#!/usr/bin/env node
/**
 * CLI twin of the scanning page's one-list leave-out screen.
 *
 * Evaluates a workspace against the same {@link createLeaveOutSession} engine
 * model as the browser scanning page, can seed from discovered `.gitignore` /
 * `.tfignore` files or evidence-based folder proposals, explain why any path
 * is kept or left out, save the resulting list, and emit plain text or JSON.
 *
 * @module
 */
import * as fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  normalizeLiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { docsRootWithin } from "@live-documentation/engine/live-docs/discoveryCore";
import {
  createFileHostLeaveOutSource,
  createLeaveOutSession,
  formatLeaveOutSummary,
  OWN_OUTPUT,
  type LeaveOutFixedGroup,
  type LeaveOutLineGroup
} from "@live-documentation/engine/tooling/leaveOutModel";
import { NODE_FILE_HOST } from "@live-documentation/engine/tooling/nodeHost";

import {
  endQuietlyWhenThePipeCloses,
  getCommandInvocation,
  isDirectEntry,
  optionValue,
  readConfiguration,
  runCommand,
  sanitizeSingleLineTerminalText,
  sanitizeTerminalText,
  typedPath,
  UsageError,
  workspaceFolder
} from "./cli";

interface ParsedArgs {
  help: boolean;
  workspace?: string;
  leaveOutFile?: string;
  useGitignore: boolean;
  propose: boolean;
  ignoreCaseFlag: boolean;
  caseSensitiveFlag: boolean;
  ownOutput: string[];
  explain?: string;
  writeFile?: string;
  json: boolean;
}

function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = {
    help: false,
    useGitignore: false,
    propose: false,
    ignoreCaseFlag: false,
    caseSensitiveFlag: false,
    ownOutput: [],
    json: false
  };

  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];

    switch (current) {
      case "-h":
      case "--help": {
        parsed.help = true;
        break;
      }

      case "--workspace": {
        parsed.workspace = optionValue(argv, ++index, current);
        break;
      }

      case "--leave-out": {
        parsed.leaveOutFile = optionValue(argv, ++index, current);
        break;
      }

      case "--use-gitignore":
      case "--use-found": {
        parsed.useGitignore = true;
        break;
      }

      case "--propose": {
        parsed.propose = true;
        break;
      }

      case "--ignore-case": {
        parsed.ignoreCaseFlag = true;
        break;
      }

      case "--case-sensitive": {
        parsed.caseSensitiveFlag = true;
        break;
      }

      case "--own-output": {
        parsed.ownOutput.push(optionValue(argv, ++index, current));
        break;
      }

      case "--explain": {
        parsed.explain = optionValue(argv, ++index, current);
        break;
      }

      case "--write": {
        parsed.writeFile = optionValue(argv, ++index, current);
        break;
      }

      case "--json": {
        parsed.json = true;
        break;
      }

      default: {
        throw new UsageError(
          current.startsWith("-")
            ? `${current} is not an option.`
            : `${current} is not an option; name the folder with --workspace.`
        );
      }
    }
  }

  if (!parsed.help && parsed.ignoreCaseFlag && parsed.caseSensitiveFlag) {
    throw new UsageError("Use either --ignore-case or --case-sensitive, not both.");
  }

  return parsed;
}

function usage(): string {
  const cmd = getCommandInvocation() ?? "npm run live-documentation:leave-out --";
  return [
    `Usage: ${cmd} [options]`,
    "",
    "Previews what a scan keeps and leaves out using the one-list leave-out model.",
    "",
    "Options:",
    "  --workspace <path>            The folder to inspect (default: the nearest folder, from the current",
    "                                directory up, that holds a .live-documentation.config.json; else the current directory).",
    "  --leave-out <file>            Read the leave-out pattern list (.gitignore syntax) from <file>.",
    "  --use-gitignore, --use-found  Seed the list from discovered .gitignore and .tfignore files.",
    "  --propose                     Append evidence-based starting lines for build output and package folders.",
    "  --ignore-case                 Match pattern names without regard to case.",
    "  --case-sensitive              Match pattern names with regard to case (default on Linux).",
    "  --own-output <folder>         Folder treated as this tool's own output, always left out (can repeat;",
    "                                default: the configured root or .live-documentation).",
    "  --explain <path>              Explain why a workspace-relative path is kept or left out.",
    "  --write <file>                Write the effective pattern list text to <file>.",
    "  --json                        Print structured JSON instead of the plain-text summary.",
    "  --stack                       Print the full error stack trace on failure.",
    "  -h, --help                    Print this help.",
    "",
    "Examples:",
    `  ${cmd} --workspace ../my-project --propose`,
    `  ${cmd} --workspace ../my-project --use-gitignore --write .live-documentation-leave-out`,
    `  ${cmd} --workspace ../my-project --leave-out .live-documentation-leave-out --explain src/app.ts --json`
  ].join("\n");
}

function normalizeRelativeFolder(folder: string): string {
  return folder.replace(/\\/gu, "/").replace(/^(?:\.\/|\/)+/u, "").replace(/\/+$/u, "");
}

async function resolveOwnOutput(workspaceRoot: string, explicit: readonly string[]): Promise<string[]> {
  if (explicit.length > 0) {
    return explicit.map(normalizeRelativeFolder).filter(Boolean);
  }
  const configInput = await readConfiguration(workspaceRoot, undefined);
  const config = normalizeLiveDocumentationConfig({
    ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    ...configInput
  });
  const docsRoot = docsRootWithin(workspaceRoot, config);
  return [docsRoot ?? OWN_OUTPUT];
}

function serializeGroup(group: LeaveOutLineGroup | LeaveOutFixedGroup): Record<string, unknown> {
  return {
    ...(group.fixed !== undefined ? { fixed: group.fixed } : { line: group.line }),
    leftOut: group.leftOut,
    restCode: group.restCode,
    folders: group.folders,
    files: group.files,
    restCodeFiles: group.restCodeFiles,
    kinds: Object.fromEntries(group.kinds)
  };
}

/** Runs the `leave-out` CLI with explicit arguments (callable directly or via `live-documentation scan leave-out`). */
export async function run(argv: string[] = process.argv.slice(2)): Promise<void> {
  endQuietlyWhenThePipeCloses();
  const args = parseArgs(argv);

  if (args.help) {
    console.log(usage());
    return;
  }

  const workspaceRoot = workspaceFolder(args.workspace);
  let initialList = "";
  if (args.leaveOutFile !== undefined) {
    const filePath = typedPath(args.leaveOutFile);
    try {
      initialList = await fs.readFile(filePath, "utf8");
    } catch (error) {
      throw new Error(
        `cannot read leave-out list at ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error }
      );
    }
  }

  const ignoreCase = args.ignoreCaseFlag
    ? true
    : args.caseSensitiveFlag
      ? false
      : process.platform === "win32";
  const ownOutput = await resolveOwnOutput(workspaceRoot, args.ownOutput);

  const source = createFileHostLeaveOutSource(NODE_FILE_HOST, workspaceRoot, {
    label: path.basename(workspaceRoot) || workspaceRoot
  });
  const session = createLeaveOutSession({
    source,
    list: initialList,
    ignoreCase,
    ownOutput,
    yieldEveryMs: 0
  });

  try {
    let result = await session.evaluate({ yieldEveryMs: 0 });
    let listChanged = false;
    let usedFound = false;

    if (args.useGitignore && result.found.length > 0) {
      session.applyIgnoreFiles("use");
      listChanged = true;
      usedFound = true;
    }

    if (args.propose) {
      const proposed = session.applyProposals();
      if (proposed.length > 0) {
        listChanged = true;
      }
    }

    if (listChanged) {
      result = await session.evaluate({ yieldEveryMs: 0 });
    }

    const proposals = session.proposeStartingLines().proposals;
    const explanation = args.explain !== undefined ? session.explain(args.explain) : undefined;

    if (args.writeFile !== undefined) {
      const writePath = typedPath(args.writeFile);
      await fs.mkdir(path.dirname(writePath), { recursive: true });
      await fs.writeFile(writePath, result.list, "utf8");
    }

    if (args.json) {
      const payload = {
        label: result.label,
        totals: result.totals,
        list: result.list,
        ignoreCase: result.ignoreCase,
        foundIgnoreFiles: result.found.map((file) => ({ path: file.path, kind: file.kind })),
        proposals,
        leftOutByRule: [
          ...result.fixed.map(serializeGroup),
          ...result.lines.map(serializeGroup)
        ],
        keptFolders: result.root.folders,
        ...(result.notes.length > 0 ? { notes: result.notes } : {}),
        ...(explanation !== undefined ? { explain: explanation } : {})
      };
      console.log(JSON.stringify(payload, null, 2));
      return;
    }

    console.log(sanitizeTerminalText(formatLeaveOutSummary(result, { usedFound })));
    if (explanation !== undefined) {
      console.log("");
      console.log(`${sanitizeSingleLineTerminalText(explanation.path)}: ${sanitizeSingleLineTerminalText(explanation.summary)}`);
      for (const note of explanation.notes) {
        console.log(`  Note: ${sanitizeSingleLineTerminalText(note)}`);
      }
    }
    if (args.writeFile !== undefined) {
      console.log("");
      console.log(`Wrote leave-out list to ${sanitizeSingleLineTerminalText(typedPath(args.writeFile))}.`);
    }
  } finally {
    session.dispose();
  }
}

if (isDirectEntry("leave-out.ts")) {
  runCommand("live-documentation:leave-out", () => run());
}
