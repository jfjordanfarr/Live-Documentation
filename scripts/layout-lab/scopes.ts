/**
 * The scopes the layout lab works on, which are the still-picture deck's, and
 * the built bundle each is drawn from, read from `dist/explorer`.
 *
 * @module layout-lab/scopes
 */
import * as fs from "node:fs/promises";
import path from "node:path";

import { getDefaultFilters } from "../../packages/explorer/src/client/persistence/local-storage";
import { fileAllowedByFilters, type ExplorerFilters } from "../../packages/explorer/src/client/types";
import { addPin, EMPTY_PIN_SET, type PinSet } from "../../packages/explorer/src/client/views/pin-state";
import { explorerGraphOf } from "../../packages/explorer/src/shared/graph";
import type { StaticExplorerData } from "../../packages/explorer/src/shared/staticExplorerData";
import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../packages/explorer/src/shared/types";
import { DECK_SCOPES, type DeckScope } from "../../tests/e2e/scopes";

/** A retained scope over a built bundle: a named deck scope or another explicitly supplied set of files. */
export type ScopeRun = Omit<DeckScope, "scopeName"> & { scopeName: string };

/** The built Explorer, which `npm run live-documentation:visualize` and `:estate` write. */
const DIST = path.resolve(__dirname, "../../dist/explorer");

/** A scope by `bundle/scope`, as in `repository/five files`, `repository/five`, `estate/chain`. */
export function findScope(key: string): ScopeRun {
  const [bundle, ...rest] = key.split("/");
  const name = rest.join("/").trim().toLowerCase();
  const found = DECK_SCOPES.find(run => run.bundle === bundle && (run.scopeName === name || run.scopeName.startsWith(name)));
  if (!found) throw new Error(`No scope ${JSON.stringify(key)}; the scopes are ${DECK_SCOPES.map(run => `${run.bundle}/${run.scopeName}`).join(", ")}.`);
  return found;
}

/** The subject of the scope's retained picture: its first file, as the deck's retained rows open it. */
export const retainedSubject = (run: ScopeRun): string => run.scope[0];

/** The scope's short key, for file names: `repository-five-files`. */
export const scopeSlug = (run: ScopeRun): string => `${run.bundle}-${run.scopeName.replace(/\s+/gu, "-")}`;

/** The scope's pins, every file retained whole, and its subject. */
export function scopePins(run: ScopeRun): PinSet {
  return run.scope.reduce((set, file) => addPin(set, file, "*"), EMPTY_PIN_SET);
}

/** Whether the filters show a file; a pinned or selected file is always kept. */
export function includeNode(pins: PinSet, subject: string, filters: Partial<ExplorerFilters> = getDefaultFilters()): (node: ExplorerNodePayload) => boolean {
  const pinned = new Set(pins.entries.map(pin => pin.nodeId));
  return node => {
    if (pinned.has(node.id) || node.id === subject) return true;
    return fileAllowedByFilters(node.archetype, filters);
  };
}

/** The scope's bundle as the client projects it, read from disk. */
export async function loadBundleGraph(run: ScopeRun): Promise<ExplorerGraphPayload> {
  return explorerGraphOf((await loadBundleData(run)).graph);
}

/** The complete static bundle, including the related-documentation links available to the spatial view. */
export async function loadBundleData(run: ScopeRun): Promise<StaticExplorerData> {
  const file = path.join(DIST, run.base, "explorer-data.json");
  return JSON.parse(await fs.readFile(file, "utf8")) as StaticExplorerData;
}
