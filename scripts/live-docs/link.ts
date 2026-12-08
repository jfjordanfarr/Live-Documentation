#!/usr/bin/env node
/**
 * Live Documentation link CLI: prints the Explorer's address for a Local Map view, its pins included, so that an agent
 * or a pipeline can hand a person a link that opens the same view on their screen. The address is written by the
 * page's own writer of its address (`addressOf`, over `compressSnapshot`); `--json` gives the address with the view the
 * page reads back from it.
 *
 * Usage: npm run live-docs:link -- --pin <path>[#Symbol] [options]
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
      root: args.root ?? configFileInput.root ?? DEFAULT_LIVE_DOCUMENTATION_CONFIG.root,
      baseLayer: args.baseLayer ?? configFileInput.baseLayer ?? DEFAULT_LIVE_DOCUMENTATION_CONFIG.baseLayer,
      extension: args.extension ?? configFileInput.extension ?? DEFAULT_LIVE_DOCUMENTATION_CONFIG.extension
    });
    graph = await readLiveDocGraph({ workspaceRoot, config });
    if (Object.keys(graph.files).length === 0) {
      throw new Error("no Live Docs found: generate them with npm run live-docs:generate before asking for a link.");
    }
  }

  const address = addressOf(snapshotOf(args, graph, workspaceRoot, config), args.base);
  console.log(args.json ? JSON.stringify({ kind: "link", address, state: stateOf(address) }, null, 2) : address);
}

function usage(): string {
  return `Usage: npm run live-docs:link -- --pin <path>[#Symbol] [options]\n\n` +
    `Prints the Explorer's address for a Local Map view, its pins included, on one line. Every name is checked\n` +
    `against the Live Docs: a file or directory they do not hold, a symbol its file does not expose and options\n` +
    `that contradict each other are refused in one line.\n\n` +
    `What the view holds:\n` +
    `  --pin <path>[#Symbol]    Pin a file whole, or one symbol it exposes (path#Symbol, or path:Symbol). Repeat for\n` +
    `                           more; in the order given, the last is the newest, where a path starts.\n` +
    `  --open <directory>       Open a directory (. for the scan root); counted among the pins, as the page counts it.\n` +
    `                           Repeat for more, in order with the pins.\n` +
    `  --open-connected <directory>  Show a directory's files connected to the pins, not the whole directory, as a\n` +
    `                           press on its connected count does (with the Pin That Many Use trial). Repeat for more.\n` +
    `  --subject <path>       The map's subject (default: the newest pinned file). A subject alone is not pinned.\n` +
    `  --to <path>[#Symbol]     The end of a path from the newest pin or opened directory: a file, a symbol or a\n` +
    `                           directory.\n` +
    `How it is drawn:\n` +
    `  --3d                     The 3D Local Map (default: 2D, as a fresh page opens).\n` +
    `  --layout <layout>        structure (by folder) or flow (by the connections among the files), in 2D or 3D\n` +
    `                           (default: structure in 3D or for opened 2D folders; flow for pinned files or paths in 2D).\n` +
    `  --pop <directory>        With --3d --layout flow: pop a directory bubble open (. for the scan root).\n` +
    `                           Repeat for more.\n` +
    `  --code <shown|hidden>    Show Code (default: shown).\n` +
    `  --tests <shown|hidden>   Show Tests (default: shown).\n` +
    `  --assets <shown|hidden>  Show Assets (default: shown).\n` +
    `  --docs <shown|hidden>    Show Docs (default: shown), in both 2D and 3D.\n` +
    `  --unsupported <shown|hidden>  Show Unsupported Files (default: shown). Hidden excludes unsupported files in\n` +
    `                           both 2D and 3D (unless pinned, selected, or on a path).\n` +
    `  Every switch, and every layout setting as a fresh page writes them, is written into the link, so that it\n` +
    `  opens the same on every screen whatever the visitor saved; it changes nothing the visitor saved.\n` +
    `Where and how it is printed:\n` +
    `  --base <address>         The address the query follows, as http://localhost:8766 or /samples/estate/\n` +
    `                           (default: none, so the path and query alone, /?s=...).\n` +
    `  --json                   Print { kind: "link", address, state }, the state as the page reads it back from the\n` +
    `                           address: perspective, layout, subject, pins (oldest first, as { file, symbol? } or\n` +
    `                           { directory }), destination, popped (when any 3D bubble is popped) and display.\n` +
    `  --workspace <path>       Workspace root (default: the nearest folder, from the current directory up,\n` +
    `                           that holds a .live-docs.config.json; else the current directory).\n` +
    `  --from-stored-form <file>  Read the graph from a stored-form (.fpk) scan file instead of markdown docs.\n` +
    `                           Cannot be combined with --root, --base-layer or --extension.\n` +
    `  --config <file>          The configuration (default: the workspace's .live-docs.config.json when it\n` +
    `                           has one, else the shipped defaults).\n` +
    `  --root <path>            In place of the configuration's root.\n` +
    `  --base-layer <name>      In place of the configuration's baseLayer.\n` +
    `  --extension <suffix>     In place of the configuration's extension.\n` +
    `  -v, --version            Print the engine's version.\n` +
    `  -h, --help               Print this help.\n` +
    `\nExamples:\n` +
    `  npm run live-docs:link -- --pin packages/explorer/src/client/palette.ts --base http://localhost:8766\n` +
    `  npm run live-docs:link -- --pin packages/explorer/src/client/palette.ts --3d --layout flow\n` +
    `  npm run live-docs:link -- --pin packages/engine/src/live-docs/graph.ts#GraphFile --open packages/explorer/src/shared\n` +
    `  npm run live-docs:link -- --pin scripts/live-docs/generate.ts --to packages/engine/src/live-docs/core.ts --json\n`;
}

runCommand("live-docs:link", main);
