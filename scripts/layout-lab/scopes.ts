/**
 * The scopes the layout lab works on, which are the still-picture deck's, and
 * the built bundle each is drawn from, served to a browser straight from
 * `dist/explorer` without a server process.
 *
 * @module layout-lab/scopes
 */
import type { Page } from "@playwright/test";
import * as fs from "node:fs/promises";
import path from "node:path";


import { withRelatedDocuments } from "../../packages/explorer/src/client/graph-helpers";
import { explorerGraphOf } from "../../packages/explorer/src/shared/graph";
import type { StaticExplorerData } from "../../packages/explorer/src/shared/staticExplorerData";
import type { ExplorerGraphPayload } from "../../packages/explorer/src/shared/types";
import { DECK_SCOPES, type DeckScope } from "../../tests/e2e/scopes";

/** A retained scope over a built bundle: a named deck scope or another explicitly supplied set of files. */
export type ScopeRun = Omit<DeckScope, "scopeName" | "bundle"> & {
  scopeName: string;
  bundle: DeckScope["bundle"] | "shelf";
  /** Drawn as the page draws it by default, folded by Pin That Many Use; absent, every connected file a card (`EVERY_CARD`). */
  folded?: boolean;
};

/**
 * The folded picture's scope (2026-12-04): the shelf sample's registry, joined to thirty-two files, which Pin That Many
 * Use draws with its folders closed and counted, as a person first meets it; the deck's scopes are drawn every card.
 */
export const FOLDED_SCOPE: ScopeRun = { bundle: "shelf", base: "/samples/shelf/", scopeName: "folded", scope: ["src/commands/core/registry.ts"], subject: "src/commands/core/registry.ts", folded: true };

/** The built Explorer, which `npm run live-documentation:visualize`, `:estate` and `:shelf` write. */
export const DIST = path.resolve(__dirname, "../../dist/explorer");

/** The origin the lab serves a bundle under; nothing listens there, the page's requests are answered from disk. */
export const ORIGIN = "http://lab.local";

/** A scope by `bundle/scope`, as in `repository/five files`, `repository/five`, `estate/chain`. */
export function findScope(key: string): ScopeRun {
  const [bundle, ...rest] = key.split("/");
  const name = rest.join("/").trim().toLowerCase();
  const runs: ScopeRun[] = [...DECK_SCOPES, FOLDED_SCOPE];
  const found = runs.find(run => run.bundle === bundle && (run.scopeName === name || run.scopeName.startsWith(name)));
  if (!found) throw new Error(`No scope ${JSON.stringify(key)}; the scopes are ${runs.map(run => `${run.bundle}/${run.scopeName}`).join(", ")}.`);
  return found;
}

/** The subject of the scope's retained picture: its first file, as the deck's retained rows open it. */
export const retainedSubject = (run: ScopeRun): string => run.scope[0];

/** The scope's short key, for file names: `repository-five-files`. */
export const scopeSlug = (run: ScopeRun): string => `${run.bundle}-${run.scopeName.replace(/\s+/gu, "-")}`;

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".mjs": "application/javascript", ".json": "application/json", ".css": "text/css",
  ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".ico": "image/x-icon", ".map": "application/json", ".txt": "text/plain", ".md": "text/markdown"
};

/** Answers the page's requests under the lab's origin from the built bundle on disk. */
export async function serveBundle(page: Page): Promise<void> {
  await page.route(`${ORIGIN}/**`, async route => {
    const url = new URL(route.request().url());
    if (url.pathname.includes("/__pretext/")) { await route.fallback(); return; }
    let file = path.join(DIST, decodeURIComponent(url.pathname));
    try {
      if ((await fs.stat(file)).isDirectory()) file = path.join(file, "index.html");
      const body = await fs.readFile(file);
      await route.fulfill({ body, contentType: CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream" });
    } catch {
      await route.fulfill({ status: 404, body: `No ${url.pathname} in the built bundle.` });
    }
  });
}

/**
 * Lets a function compiled by tsx run inside the page. esbuild keeps function
 * names by wrapping each in a `__name(...)` call, a helper the node side has
 * and the page has not, so a function Playwright serializes into the page
 * would fail on its first line; this defines the helper there as the identity.
 */
export async function admitCompiledFunctions(page: Page): Promise<void> {
  await page.evaluate("window.__name = window.__name || ((target) => target)");
}

/** The scope's bundle as the client projects it, read from disk (with related documents attached by default, matching 2D). */
export async function loadBundleGraph(run: ScopeRun, includeDocs = true): Promise<ExplorerGraphPayload> {
  const data = await loadBundleData(run);
  const graph = explorerGraphOf(data.graph);
  return includeDocs ? withRelatedDocuments(graph, data.relatedDocLinks) : graph;
}

/** The complete static bundle, including the related-documentation links available to the spatial view. */
export async function loadBundleData(run: ScopeRun): Promise<StaticExplorerData> {
  const file = path.join(DIST, run.base, "explorer-data.json");
  return JSON.parse(await fs.readFile(file, "utf8")) as StaticExplorerData;
}
