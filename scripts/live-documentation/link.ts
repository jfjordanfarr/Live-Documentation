#!/usr/bin/env node
/**
 * Live Documentation link CLI: prints a Format 4 Explorer address or `ld:` view code for a Local Map view so an agent
 * or pipeline can hand a person a link that opens the same view on their screen. Written by the page's own packer
 * (`packLink`); `--json` prints `{ kind: "link", address, state }` with the exact Format 4 payload read back.
 *
 * Usage: npm run live-documentation:link -- --pin <path>[#Symbol] [options]
 *
 * @module link
 */
import path from "node:path";
import process from "node:process";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  normalizeLiveDocumentationConfig,
  type LiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { parseBoard } from "@live-documentation/engine/live-docs/board";
import { deriveBoardGraph, type BoardGraph } from "@live-documentation/engine/live-docs/boardGraph";
import { scanTagOf } from "@live-documentation/engine/live-docs/estateGraph";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readBoardWithin, readLiveDocScan } from "@live-documentation/engine/live-docs/graphFiles";

import { endQuietlyWhenThePipeCloses, getCommandInvocation, isDirectEntry, packageVersion, readConfiguration, runCommand, typedPath, UsageError, workspaceFolder } from "./cli";
import { addressOf, parseLinkArgs, payloadOf, stateOf } from "./link/address";
import { configForStoredForm, readStoredFormGraph } from "./storedFormCli";

/** Runs the `link` CLI with explicit argument tokens (used by both `bin.ts` and direct script execution). */
export async function run(argv: string[] = process.argv.slice(2)): Promise<void> {
  endQuietlyWhenThePipeCloses();
  const args = parseLinkArgs(argv);
  if (args.help) {
    console.log(usage());
    return;
  }
  if (args.version) {
    console.log(await packageVersion("engine"));
    return;
  }

  let workspaceRoot: string;
  let config: LiveDocumentationConfig;
  let graph: LiveDocGraph;
  let scanHash: string | undefined;

  if (args.fromStoredForm !== undefined) {
    const loaded = await readStoredFormGraph(args.fromStoredForm);
    graph = loaded.graph;
    scanHash = scanTagOf([{ folder: "", name: loaded.scan.name }]);
    ({ workspaceRoot, config } = await configForStoredForm(graph, {
      workspace: args.workspace,
      configPath: args.configPath
    }));
  } else {
    workspaceRoot = workspaceFolder(args.workspace);
    const configFileInput = await readConfiguration(workspaceRoot, args.configPath);
    config = normalizeLiveDocumentationConfig({
      ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
      ...configFileInput,
      root: args.root ?? configFileInput.root ?? DEFAULT_LIVE_DOCUMENTATION_CONFIG.root
    });
    ({ graph, scanHash } = await readLiveDocScan({ workspaceRoot, config }));
  }
  if (Object.keys(graph.files).length === 0) {
    throw new Error("The stored form holds no files.");
  }

  const { storyTitle: title, board: boardFile } = args;
  const board = boardFile === undefined ? config.board && path.resolve(workspaceRoot, config.board) : typedPath(boardFile);
  const story = title === undefined ? undefined : await storyOf(title, workspaceRoot, board);
  const onBoard = args.told && board ? await boardOf(workspaceRoot, board, graph) : undefined;
  const address = addressOf(payloadOf({ ...args, ...(story ? { story } : {}), ...(onBoard ? { onBoard } : {}) }, graph, workspaceRoot, config, scanHash), args.base, { viewCode: args.viewCode });
  console.log(args.json ? JSON.stringify({ kind: "link", address, state: stateOf(address) }, null, 2) : address);
}

/** The board over which a path is told, joined to the scan as the page joins it. */
async function boardOf(workspaceRoot: string, board: string, graph: LiveDocGraph): Promise<BoardGraph> {
  const { path: at, text } = await readBoardWithin(workspaceRoot, board);
  return deriveBoardGraph(parseBoard(text), graph, at);
}

/** A story of the board by its title, and how many steps it has. */
async function storyOf(title: string, workspaceRoot: string, board: string | undefined): Promise<{ title: string; steps: number }> {
  if (!board) throw new UsageError("--story needs a board; name it with --board, or as \"board\" in the configuration.");
  const stories = parseBoard((await readBoardWithin(workspaceRoot, board)).text).stories ?? [];
  const story = stories.find(each => each.title === title);
  if (!story) throw new UsageError(stories.length ? `The board tells no story ${JSON.stringify(title)}. It tells ${stories.map(each => JSON.stringify(each.title)).join(", ")}.` : "The board tells no story.");
  return { title, steps: story.steps.length };
}

function usage(): string {
  const cmd = getCommandInvocation() ?? "npm run live-documentation:link --";
  return `Usage: ${cmd} --pin <path>[#Symbol] [options]\n\n` +
    `Prints the Explorer's Format 4 address for a Local Map view, its pins included, on one line. Every name is checked\n` +
    `against the Live Documentation scan: a file or directory it does not hold, a symbol its file does not expose and options\n` +
    `that contradict each other are refused in one line.\n\n` +
    `What the view holds:\n` +
    `  --pin <path>[#Symbol]    Pin a whole file or one symbol it exposes (path#Symbol). Use internals:path for references\n` +
    `                           the scan cannot assign to a named row in this file. Use #Name(types) or #Holder.Name\n` +
    `                           to distinguish symbols with the same name. Repeat to pin more. A path starts at the last pin.\n` +
    `  --open <directory>       Open a directory (. for the scan root); counted among the held items, as the page counts it.\n` +
    `                           Repeat for more, in order with the pins.\n` +
    `  --made-of <path>#<Symbol>[/part/part]  Open a symbol into what it is made of, or go on into a part of it, as far\n` +
    `                           as the scan goes. Its file is pinned where it is not. Repeat for more. inspect --made-of\n` +
    `                           prints the parts there are.\n` +
    `  --subject <path>       The map's subject (default: the newest pinned file). A subject alone is not pinned.\n` +
    `  --to <path>[#Symbol]     The end of a path from the newest pin or opened directory: a file, a symbol or a\n` +
    `                           directory.\n` +
    `  --step <n>               With --to, open at step n of the path; with --story, at step n of the story. The start is 1.\n` +
    `  --story <title>          A story of the board, at its first step or at --step. Given alone: the step says what is\n` +
    `                           shown. scan board prints a board's stories.\n` +
    `  --told                   With --to: tell the path step by step, in the scan's words, out over the board and in\n` +
    `                           again where it leads from one system into another. Opens at its first step or at --step.\n` +
    `  --board <board.md>       With --story or --told: the board (default: the configuration's "board").\n` +
    `How it is drawn:\n` +
    `  --3d                     The 3D Local Map (default: 2D, as a fresh page opens).\n` +
    `  --layout <layout>        With --3d: structure (by folder, the default) or flow (by the connections among the\n` +
    `                           files). The 2D map arranges itself by what is pinned.\n` +
    `  --connected            With --3d --layout flow, include indirect neighbours of your files or folders.\n` +
    `  --pop <directory>        With --3d --layout flow: pop a directory bubble open (. for the scan root).\n` +
    `                           Repeat for more.\n` +
    `  --connections <shown|hidden>  Set Show connections. Omit to use the recipient's setting.\n` +
    `                           In 2D, shown draws every connection of the opened folders and pins, and hidden\n` +
    `                           draws only the pins' own.\n` +
    `  --words <shown|hidden>   What the code's authors wrote, on the cards (default: shown).\n` +
    `  --dark-board <on|off>    The World Map's board by night or by day, whose light also falls into the maps of its\n` +
    `                           systems. Omit to use the recipient's setting.\n` +
    `  --code <shown|hidden>    Show Code (default: shown).\n` +
    `  --tests <shown|hidden>   Show Tests (default: shown).\n` +
    `  --assets <shown|hidden>  Show Assets (default: shown).\n` +
    `  --docs <shown|hidden>    Show Docs (default: shown), in both 2D and 3D.\n` +
    `  --unsupported <shown|hidden>  Show Unsupported Files (default: shown). Hidden excludes unsupported files in\n` +
    `                           both 2D and 3D (unless pinned, selected, or on a path).\n` +
    `  --without-tuning         Use the recipient's layout settings for this visit (default: send a fresh page's\n` +
    `                           settings). The link always keeps --layout and every display switch.\n` +
    `Where and how it is printed:\n` +
    `  --base <address>         The address the state follows, as http://localhost:8766, /samples/estate/, or\n` +
    `                           file:///path/to/share.html (default: none, so /?s=...). Local file:// URLs receive\n` +
    `                           a #s=... fragment so standalone HTML copies open directly offline.\n` +
    `  --view-code              Print a standalone ld:... view code (for offline snapshots, SharePoint, or pasting\n` +
    `                           into the Explorer search bar) instead of a URL. Cannot be combined with --base.\n` +
    `  --json                   Print { kind: "link", address, state }, where state is the Format 4 payload read back\n` +
    `                           from the address (v, optional scan tag, ask, start, and optional look).\n` +
    `  --workspace <path>       Workspace root (default: the nearest folder, from the current directory up,\n` +
    `                           that holds a .live-documentation.config.json; else the current directory).\n` +
    `  --from-stored-form <file>  Read the graph from an explicit stored-form (.fpk) scan file instead of <root>/scan.fpk.\n` +
    `                           Cannot be combined with --root.\n` +
    `  --config <file>          The configuration (default: the workspace's .live-documentation.config.json when it\n` +
    `                           has one, else the shipped defaults).\n` +
    `  --root <path>            In place of the configuration's root.\n` +
    `  --stack                  Print the full error stack trace on failure.\n` +
    `  -v, --version            Print the engine's version.\n` +
    `  -h, --help               Print this help.\n` +
    `\nExamples:\n` +
    `  ${cmd} --pin src/app.ts --base http://localhost:8766\n` +
    `  ${cmd} --pin src/app.ts --base file:///path/to/share.html\n` +
    `  ${cmd} --pin src/app.ts --view-code\n` +
    `  ${cmd} --pin src/app.ts --3d --layout flow\n` +
    `  ${cmd} --pin src/model.ts#Order --open src/shared\n` +
    `  ${cmd} --made-of src/model.ts#Order/customer/address\n` +
    `  ${cmd} --pin src/cli.ts --to src/core.ts --json\n`;
}

if (isDirectEntry("link.ts")) {
  runCommand("live-documentation:link", () => run());
}
