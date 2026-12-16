#!/usr/bin/env node
/**
 * Live Documentation link CLI: prints the Explorer's address for a Local Map view, its pins included, so that an agent
 * or a pipeline can hand a person a link that opens the same view on their screen. The address is written by the
 * page's own writer of its address (`addressOf`, over `compressSnapshot`); `--json` gives the address with the view the
 * page reads back from it.
 *
 * Usage: npm run live-documentation:link -- --pin <path>[#Symbol] [options]
 *
 * @module link
 */
import process from "node:process";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  normalizeLiveDocumentationConfig,
  type LiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";

import { endQuietlyWhenThePipeCloses, packageVersion, readConfiguration, runCommand, workspaceFolder } from "./cli";
import { addressOf, parseLinkArgs, snapshotOf, stateOf } from "./link/address";
import { configForStoredForm, readStoredFormGraph } from "./storedFormCli";

async function main(): Promise<void> {
  endQuietlyWhenThePipeCloses();
  const args = parseLinkArgs(process.argv.slice(2));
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

  if (args.fromStoredForm !== undefined) {
    ({ graph } = await readStoredFormGraph(args.fromStoredForm));
    ({ workspaceRoot, config } = await configForStoredForm(graph, {
      workspace: args.workspace,
      configPath: args.configPath
    }));
    if (Object.keys(graph.files).length === 0) {
      throw new Error("The stored form holds no files.");
    }
  } else {
    workspaceRoot = workspaceFolder(args.workspace);
    const configFileInput = await readConfiguration(workspaceRoot, args.configPath);
    config = normalizeLiveDocumentationConfig({
      ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
      ...configFileInput,
      root: args.root ?? configFileInput.root ?? DEFAULT_LIVE_DOCUMENTATION_CONFIG.root
    });
    graph = await readLiveDocGraph({ workspaceRoot, config });
    if (Object.keys(graph.files).length === 0) {
      throw new Error("no Live Documentation scan found: generate it with npm run live-documentation:generate before asking for a link.");
    }
  }

  const address = addressOf(snapshotOf(args, graph, workspaceRoot, config), args.base, { viewCode: args.viewCode });
  console.log(args.json ? JSON.stringify({ kind: "link", address, state: stateOf(address) }, null, 2) : address);
}

function usage(): string {
  return `Usage: npm run live-documentation:link -- --pin <path>[#Symbol] [options]\n\n` +
    `Prints the Explorer's address for a Local Map view, its pins included, on one line. Every name is checked\n` +
    `against the Live Documentation scan: a file or directory it does not hold, a symbol its file does not expose and options\n` +
    `that contradict each other are refused in one line.\n\n` +
    `What the view holds:\n` +
    `  --pin <path>[#Symbol]    Pin a file whole, or one symbol it exposes (path#Symbol), or what none of its symbols\n` +
    `                           names (internals:path). With several symbols of one name: #Name(types), #Holder.Name. Repeat for\n` +
    `                           more; in the order given, the last is the newest, where a path starts.\n` +
    `  --open <directory>       Open a directory (. for the scan root); counted among the pins, as the page counts it.\n` +
    `                           Repeat for more, in order with the pins.\n` +
    `  --open-connected <directory>  Show a directory's files connected to the pins, not the whole directory, as a\n` +
    `                           press on its connected count does (with the Pin That Many Use trial). Repeat for more.\n` +
    `  --subject <path>       The map's subject (default: the newest pinned file). A subject alone is not pinned.\n` +
    `  --to <path>[#Symbol]     The end of a path from the newest pin or opened directory: a file, a symbol or a\n` +
    `                           directory.\n` +
    `  --step <n>               With --to, open at step n of the path. The start is 1.\n` +
    `  --show-symbols <connected|all> <file>  Expand connected rows or all rows when this 2D card is shown.\n` +
    `                           Repeat for other cards. Use --pin to put a file on the map.\n` +
    `How it is drawn:\n` +
    `  --3d                     The 3D Local Map (default: 2D, as a fresh page opens).\n` +
    `  --layout <layout>        structure (by folder) or flow (by the connections among the files), in 2D or 3D\n` +
    `                           (default: structure in 3D or for opened 2D folders; flow for pinned files or paths in 2D).\n` +
    `  --connected            With --3d --layout flow, include indirect neighbours of your files or folders.\n` +
    `  --pop <directory>        With --3d --layout flow: pop a directory bubble open (. for the scan root).\n` +
    `                           Repeat for more.\n` +
    `  --connections <shown|hidden>  Show or hide resting connections (Show connections toggle; default: shown in\n` +
    `                           2D Flow, hidden in 2D Structure and 3D Structure/Flow).\n` +
    `  --code <shown|hidden>    Show Code (default: shown).\n` +
    `  --tests <shown|hidden>   Show Tests (default: shown).\n` +
    `  --assets <shown|hidden>  Show Assets (default: shown).\n` +
    `  --docs <shown|hidden>    Show Docs (default: shown), in both 2D and 3D.\n` +
    `  --unsupported <shown|hidden>  Show Unsupported Files (default: shown). Hidden excludes unsupported files in\n` +
    `                           both 2D and 3D (unless pinned, selected, or on a path).\n` +
    `  --without-tuning         Use the recipient's layout settings for this visit (default: send a fresh page's\n` +
    `                           settings). The link always keeps Structure or Flow and every display switch.\n` +
    `Where and how it is printed:\n` +
    `  --base <address>         The address the state follows, as http://localhost:8766, /samples/estate/, or\n` +
    `                           file:///path/to/share.html (default: none, so /?s=...). Local file:// URLs receive\n` +
    `                           a #s=... fragment so standalone HTML copies open directly offline.\n` +
    `  --view-code              Print a standalone ld:... view code (for offline snapshots, SharePoint, or pasting\n` +
    `                           into the Explorer search bar) instead of a URL. Cannot be combined with --base.\n` +
    `  --json                   Print { kind: "link", address, state }, the state as the page reads it back from the\n` +
    `                           address: perspective, layout, subject, pins (oldest first, as { file, symbol? } or\n` +
    `                           { directory }), destination and display. Includes step, expandedCards, popped,\n` +
    `                           connectedGroup, openConnected and connections when overriding defaults.\n` +
    `  --workspace <path>       Workspace root (default: the nearest folder, from the current directory up,\n` +
    `                           that holds a .live-documentation.config.json; else the current directory).\n` +
    `  --from-stored-form <file>  Read the graph from an explicit stored-form (.fpk) scan file instead of <root>/scan.fpk.\n` +
    `                           Cannot be combined with --root.\n` +
    `  --config <file>          The configuration (default: the workspace's .live-documentation.config.json when it\n` +
    `                           has one, else the shipped defaults).\n` +
    `  --root <path>            In place of the configuration's root.\n` +
    `  -v, --version            Print the engine's version.\n` +
    `  -h, --help               Print this help.\n` +
    `\nExamples:\n` +
    `  npm run live-documentation:link -- --pin packages/explorer/src/client/palette.ts --base http://localhost:8766\n` +
    `  npm run live-documentation:link -- --pin packages/explorer/src/client/palette.ts --base file:///tmp/share.html\n` +
    `  npm run live-documentation:link -- --pin packages/explorer/src/client/palette.ts --view-code\n` +
    `  npm run live-documentation:link -- --pin packages/explorer/src/client/palette.ts --3d --layout flow\n` +
    `  npm run live-documentation:link -- --pin packages/engine/src/live-docs/graph.ts#GraphFile --open packages/explorer/src/shared\n` +
    `  npm run live-documentation:link -- --pin scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/core.ts --json\n`;
}

runCommand("live-documentation:link", main);
