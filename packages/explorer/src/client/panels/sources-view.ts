/**
 * The Knowledge Center panel: what this bundle is, the files most used and
 * most using, the entry points and what a walk from them reaches, the
 * disconnected groups of the files, the symbols nothing references, the
 * related documentation and the export. Everything it
 * says about the graph comes as the facts that `sources-facts.ts` computed
 * from the bundle's graph; the tree of related markdown comes from the bundle.
 * Each file named is a button that puts the file in the detail panel, where
 * its doc and its doors are; each directory counted is a link to the Local
 * Map's directory door, and each group's seed a link to the Local Map in 3D
 * with that file as the subject.
 *
 * The "Reachable from" field (the owner's thought, 2026-10-15) lets a person
 * walk from any file or directory in place of the entry points; the choice is
 * exploration state and rides the share link, and the line that would declare
 * the file in the configuration is offered to copy, since a static page cannot
 * write the file.
 *
 * Rewritten on 2026-10-08 from the dead code sweep's findings, and on
 * 2026-10-15 around the entry points the docs now declare, in place of the
 * one-hop list of what nothing references.
 */

import type { BundledHistory, BundledMarkdownTreeNode } from "../../shared/staticExplorerData";
import { writeClipboard } from "../copy/clipboard";
import { formatAgentQuotedData } from "../detailPanel";
import { requireElement } from "../dom";
import { escapeHtml } from "../graph-helpers";
import type { SearchHit, SearchIndex } from "../search/graph-search";
import { createSearchField } from "../search/search-field";
import type { LocalMapPerspective, PathDestination } from "../types";
import { LEFT_UNLINKED_TITLE, leftOutWords, NOT_READ, PARTLY_READ, scanLeftOutWords, symbolCount, UNSUPPORTED, type FileByArchetype, type SourcesFacts, type StartFile, type SymbolsOfFile } from "./sources-facts";
import { plural } from "./stats-line";

/** Which documents the export takes: the Live Docs, the related markdown, or both. */
export type DownloadBundleType = "live" | "related" | "all";

/** One flattened markdown file, or a ZIP that keeps the folders. */
export type DownloadFormat = "markdown" | "zip";

/** What the panel needs from the client. */
export interface SourcesViewConfig {
  facts: SourcesFacts;
  perspective: LocalMapPerspective;
  /** The search over the bundle's files, symbols and directories, for the "Reachable from" field. */
  search: SearchIndex;
  /** The file or directory the facts were walked from in place of the entry points; null for the entry points. */
  reachFrom: PathDestination | null;
  /** The person chose a start for the walk, or went back to the entry points. */
  onReachFrom: (destination: PathDestination | null) => void;
  /** Put a file in the detail panel without leaving the panel. */
  onFocusNode: (nodeId: string) => void;
  /** A scan chosen in this tab cannot be opened by requesting another page. */
  onLocalVisit?: (search: string) => void;
  onDownload: (bundleType: DownloadBundleType, format: DownloadFormat) => void;
  /** Take the panel's facts out as JSON. */
  onDownloadFacts: (facts: SourcesFacts) => void;
  bundledDocs?: { tree: BundledMarkdownTreeNode; count: number };
  onViewBundledDoc?: (docPath: string) => void;
  /** The history the bundle carries, when it carries one; the panel says so, or names the command that computes it. */
  history?: BundledHistory;
  /** Optional handler to attach a local `history.fpk` companion directly via `File.slice` (works on `file://`). */
  onAttachHistory?: (file: File) => Promise<void>;
  /**
   * True when the scanning page itself scanned the folder these facts come from, or opened a copy it saved: nobody at
   * that page can run a command, and a scan in a page reads no version history, so the panel names no command.
   */
  scannedInPage?: boolean;
  /**
   * Validated same-origin path to the blank single-file scanning HTML page emitted beside a hosted static Explorer.
   * Present only when the hosted bundle carries a blank scanner and the page is not already the scanning page itself.
   */
  blankScannerHref?: string;
  /** What the scan says of what it left out, from its own record: a row each, counts only. */
  leftOut?: ReadonlyArray<{ reason: string; count: number; detail: string }>;
}

/** Suggested filename when downloading a blank self-contained scanner copy from a hosted Explorer. */
export const BLANK_SCANNER_FILENAME = "live-documentation-scanner.html";

/**
 * Resolves `blankScannerHref` from `explorer-data.json` against the bundle's data URL and keeps it only when it stays
 * on the page's own HTTP(S) origin. Rejects cross-origin links and non-HTTP(S) schemes (`javascript:`, `data:`, etc.).
 */
export function resolveBlankScannerHref(
  href: string | undefined,
  baseUrl: string | URL,
  pageOrigin: string
): string | undefined {
  if (!href || !href.trim()) return undefined;
  try {
    const resolved = new URL(href.trim(), baseUrl);
    if (resolved.origin !== pageOrigin) return undefined;
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") return undefined;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return undefined;
  }
}

/** Rejects non-HTTP(S) schemes and protocol-relative URLs when rendering a blank-scanner href into markup. */
function isSafeBlankScannerHref(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed || /^\/\//u.test(trimmed)) return false;
  const scheme = /^([a-z][a-z0-9+.-]*):/iu.exec(trimmed);
  if (!scheme) return true;
  const protocol = scheme[1].toLowerCase();
  return protocol === "http" || protocol === "https";
}

/**
 * Renders the Knowledge Center card offering a one-click blank single-file HTML download and same-tab in-browser
 * scanner entry on hosted static Explorers. Returns an empty string when no safe href is given or inside the scanning page.
 */
export function renderBlankCopyCard(blankScannerHref: string | undefined, scannedInPage = false): string {
  if (scannedInPage || !blankScannerHref || !isSafeBlankScannerHref(blankScannerHref)) return "";
  const escapedHref = escapeHtml(blankScannerHref.trim());
  return `
    <section class="sources-panel sources-blank-copy" data-section="blank-copy">
      <h2><span class="sources-title">Blank copy</span></h2>
      <p class="sources-panel-desc">Download a fresh, blank single-file copy ready to take its first scan on your machine, or open the scanner right here to scan a local folder.</p>
      <div class="sources-blank-actions">
        <a id="sources-download-blank-copy" class="action-btn sources-action-link primary" href="${escapedHref}" download="${BLANK_SCANNER_FILENAME}" title="Save a fresh blank single-file Live Documentation HTML copy to your machine">
          <svg class="sources-action-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>
          <span>Download Blank Copy (.html)</span>
        </a>
        <a id="sources-open-scanner" class="action-btn sources-action-link ghost" href="${escapedHref}" title="Open the scanning page here to scan a local folder">
          <svg class="sources-action-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h6l2 2h10v10H3z"/></svg>
          <span>Open Scanner Here</span>
        </a>
      </div>
      <p class="sources-note">Everything runs locally in your browser. Your code is read as text, never built, never sent anywhere.</p>
    </section>`;
}

/** Creates an inline SVG icon element without `innerHTML`, preserving strict CSP hygiene. */
function createSidebarIcon(paths: readonly string[]): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "hosted-scanner-icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "14");
  svg.setAttribute("height", "14");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

/**
 * Mounts (or removes) the compact Blank Copy section in the hosted Explorer sidebar right above `#context-bar`.
 * Never mounts when `blankScannerHref` is absent or unsafe (for instance inside the scanning page, which already
 * mounts `#scanner-explorer-bar`).
 */
export function mountHostedBlankCopyBar(sidebar: HTMLElement, blankScannerHref: string | undefined): void {
  sidebar.querySelector("#hosted-blank-copy-bar")?.remove();
  if (!blankScannerHref || !isSafeBlankScannerHref(blankScannerHref)) return;

  const href = blankScannerHref.trim();
  const bar = document.createElement("section");
  bar.id = "hosted-blank-copy-bar";
  bar.className = "sidebar-section hosted-blank-copy-bar";
  bar.setAttribute("aria-labelledby", "hosted-blank-copy-title");

  const label = document.createElement("div");
  label.id = "hosted-blank-copy-title";
  label.className = "section-label";
  label.textContent = "Blank copy";

  const actions = document.createElement("div");
  actions.className = "hosted-blank-copy-actions";

  const downloadLink = document.createElement("a");
  downloadLink.id = "sidebar-download-blank-copy";
  downloadLink.className = "hosted-scanner-btn hosted-scanner-btn--primary";
  downloadLink.href = href;
  downloadLink.download = BLANK_SCANNER_FILENAME;
  downloadLink.title = "Download a fresh blank single-file HTML copy ready to scan any folder locally";
  downloadLink.setAttribute("aria-label", "Download blank copy (.html)");
  const downloadText = document.createElement("span");
  downloadText.textContent = "Download";
  downloadLink.append(createSidebarIcon(["M12 3v12", "m7 10 5 5 5-5", "M5 20h14"]), downloadText);

  const openLink = document.createElement("a");
  openLink.id = "sidebar-open-scanner";
  openLink.className = "hosted-scanner-btn";
  openLink.href = href;
  openLink.title = "Open the scanning page here to scan a local folder";
  openLink.setAttribute("aria-label", "Open scanner here");
  const openText = document.createElement("span");
  openText.textContent = "Scanner";
  openLink.append(createSidebarIcon(["M3 6h6l2 2h10v10H3z"]), openText);

  actions.append(downloadLink, openLink);
  bar.append(label, actions);

  const contextBar = sidebar.querySelector("#context-bar");
  if (contextBar) contextBar.before(bar);
  else sidebar.append(bar);
}

const dateOf = (iso: string): string => iso.slice(0, 10);
const nameOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1);
const directoryOf = (path: string): string => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");

/** A file's name as a button that focuses it, with its directory beside it. */
function fileButton(path: string): string {
  const directory = directoryOf(path);
  return `<button type="button" class="sources-file" data-node-id="${escapeHtml(path)}">${escapeHtml(nameOf(path))}</button>` +
    (directory ? `<span class="sources-path">${escapeHtml(directory)}</span>` : "");
}

/**
 * What the panel's counts are of: every file of the scan as today's docs say, whatever the Display toggles hide and
 * whatever moment the 3D picture showed last (2026-10-30).
 */
const SCOPE_WORDS = "the whole scan today, unfiltered by Display";

/**
 * The row that says what the bundle carries of its history: how much and from when to when, or that none is bundled,
 * alongside optional local file attachment controls (never checkout-only `npm run` shell commands).
 */
export function renderHistoryRow(history: BundledHistory | undefined, scannedInPage = false, canAttach = false): string {
  const attachControls = canAttach
    ? `<button type="button" id="sources-open-history-btn" class="action-btn sources-open-history">Open history (.fpk)</button><input type="file" id="sources-open-history-input" accept=".fpk" hidden><span id="sources-open-history-status" class="sources-copy-status" aria-live="polite"></span>`
    : "";
  if (!history && scannedInPage) {
    // A scan made in the scanning page has no version-control port (`FileHost.git` is absent in a page), so it reads
    // the folder's files and never their history.
    return `<div class="sources-row sources-row--history" data-row="history"><span class="sources-row-label">History</span><span class="sources-row-value">none: a scan made in this page reads the folder's files, not its version history</span>${attachControls}</div>`;
  }
  if (!history) {
    return `<div class="sources-row sources-row--history" data-row="history"><span class="sources-row-label">History</span><span class="sources-row-value">none bundled</span>${attachControls}</div>`;
  }
  const { head } = history;
  const window = head.window ? (head.window.rule === "last" ? `, the last ${Number(head.window.count)}` : `, since ${escapeHtml(head.window.since)}`) : "";
  const truncated = head.source.shallow ? "; the clone is shallow" : "";
  return `<div class="sources-row sources-row--history" data-row="history"><span class="sources-row-label">History</span><span class="sources-row-value">${escapeHtml(plural(head.commits, "commit"))}, ${escapeHtml(dateOf(head.first.date))} to ${escapeHtml(dateOf(head.last.date))}${window}${truncated}</span>${attachControls}</div>`;
}

/** Format Knowledge Center facts inside the shared untrusted quoted-data envelope for AI agents. */
export function formatSourcesFactsForAgent(facts: SourcesFacts): string {
  return formatAgentQuotedData("knowledge-center-facts", facts);
}

function mapLink(config: SourcesViewConfig, style: string, search: string, label: string): string {
  return config.onLocalVisit
    ? `<button type="button" class="${style}" data-visit="${escapeHtml(search)}">${escapeHtml(label)}</button>`
    : `<a class="${style}" href="${escapeHtml(search)}">${escapeHtml(label)}</a>`;
}

function renderShape(config: SourcesViewConfig): string {
  const { facts, perspective, history, scannedInPage, leftOut } = config;
  const { shape } = facts;
  const archetypes = shape.byArchetype.map(entry => `${entry.name} ${entry.count.toLocaleString()}`).join(", ");
  // No row where no file carries a time, as the detail panel shows none: a scan made in a page writes no per-file time
  // (2026-12-03), and "Generated: unknown" on every such scan said nothing.
  const generated = shape.generatedFrom && shape.generatedTo
    ? (dateOf(shape.generatedFrom) === dateOf(shape.generatedTo) ? dateOf(shape.generatedTo) : `${dateOf(shape.generatedFrom)} to ${dateOf(shape.generatedTo)}`)
    : undefined;
  const directories = shape.byDirectory.map(entry => entry.name
    ? `<li>${mapLink(config, "sources-directory", `?view=local&mode=${perspective}&dir=${encodeURIComponent(entry.name)}`, entry.name)}<span class="sources-count">${entry.count.toLocaleString()}</span></li>`
    : `<li><span class="sources-directory">at the root</span><span class="sources-count">${entry.count.toLocaleString()}</span></li>`).join("");
  const extensions = shape.byExtension.map(entry => `${escapeHtml(entry.name || "no extension")} ${entry.count.toLocaleString()}`).join(", ");
  // What was left out stands together, the files first and the connections to them after: a person reads how much was
  // left out, then what of the kept code reaches it (root, 2026-12-03; History stood between them until then).
  const scanPath = shape.root ? `${shape.root}/scan.fpk` : "scan.fpk";
  const scanRow = scannedInPage
    ? ""
    : `<div class="sources-row" data-row="scan"><span class="sources-row-label">Scan</span><span class="sources-row-value">${escapeHtml(scanPath)}</span></div>`;
  return `
    <section class="sources-panel" data-section="bundle">
      <h2><span class="sources-title">This bundle</span></h2>
      ${scanRow}
      <div class="sources-row" data-row="scope"><span class="sources-row-label">Counts</span><span class="sources-row-value">${SCOPE_WORDS}</span></div>
      <div class="sources-row" data-row="files"><span class="sources-row-label">Files</span><span class="sources-row-value">${shape.files.toLocaleString()}: ${escapeHtml(archetypes)}</span></div>
      <div class="sources-row" data-row="references"><span class="sources-row-label">References between files</span><span class="sources-row-value">${shape.references.toLocaleString()}</span></div>
      ${(leftOut ?? []).map((entry) => {
    const { row, label, value } = scanLeftOutWords(entry);
    return `<div class="sources-row" data-row="${escapeHtml(row)}"><span class="sources-row-label">${escapeHtml(label)}</span><span class="sources-row-value">${escapeHtml(value)}</span></div>`;
  }).join("")}
      ${shape.leftOut.connections === 0 ? "" : `<div class="sources-row" data-row="left-out"><span class="sources-row-label">Left out</span><span class="sources-row-value">${escapeHtml(`${leftOutWords(shape.leftOut.connections)}, from ${plural(shape.leftOut.files, "file")}`)}</span></div>`}
      ${generated === undefined ? "" : `<div class="sources-row" data-row="generated"><span class="sources-row-label">Generated</span><span class="sources-row-value">${escapeHtml(generated)}</span></div>`}
      ${renderHistoryRow(history, scannedInPage, Boolean(config.onAttachHistory))}
      <h3><span class="sources-title">By directory</span></h3>
      <ul class="sources-counts">${directories}</ul>
      <h3><span class="sources-title">By extension</span></h3>
      <p class="sources-inline">${extensions}</p>
    </section>`;
}

function renderUse(facts: SourcesFacts): string {
  const used = facts.mostUsed.map(entry =>
    `<li>${fileButton(entry.path)}<span class="sources-count">used by ${plural(entry.users, "file")}, ${entry.symbolsUsed} of ${plural(entry.symbols, "symbol")}</span></li>`).join("");
  const using = facts.mostUsing.map(entry =>
    `<li>${fileButton(entry.path)}<span class="sources-count">uses ${plural(entry.uses, "file")}</span></li>`).join("");
  return `
    <section class="sources-panel" data-section="use">
      <h2><span class="sources-title">Most used</span></h2>
      <ol class="sources-list">${used || '<li class="sources-empty">No file references another.</li>'}</ol>
      <h2><span class="sources-title">Uses the most</span></h2>
      <ol class="sources-list">${using || '<li class="sources-empty">No file references another.</li>'}</ol>
    </section>`;
}

/** The groups of the entry points, by reason; a file with several reasons stands in each. */
const REASON_GROUPS: ReadonlyArray<{ key: string; title: string; holds: (start: StartFile) => boolean }> = [
  { key: "program", title: "Programs", holds: start => start.entries.some(entry => entry.reason === "program") },
  { key: "command", title: "Commands", holds: start => start.entries.some(entry => entry.reason === "command") },
  { key: "module", title: "Modules", holds: start => start.entries.some(entry => entry.reason === "module") },
  { key: "opening", title: "Openings served", holds: start => start.entries.some(entry => entry.reason === "opening") },
  { key: "tooling", title: "Tooling inputs", holds: start => start.entries.some(entry => entry.reason === "tooling") },
  { key: "declared", title: "Declared", holds: start => start.entries.some(entry => entry.reason === "declared") },
  { key: "test", title: "Tests", holds: start => start.test }
];

/** A start as a row: its name, where it is, and why it is an entry. */
function startRow(start: StartFile): string {
  return `<li>${fileButton(start.path)}<span class="sources-reasons">${escapeHtml(start.reasons.join("; "))}</span></li>`;
}

/** One reason's group: the scanned system's files, then each sample root's files folded under its name. */
function renderReasonGroup(group: (typeof REASON_GROUPS)[number], starts: readonly StartFile[]): string {
  const own = starts.filter(start => start.sample === undefined);
  const samples = new Map<string, StartFile[]>();
  for (const start of starts) {
    if (start.sample === undefined) continue;
    const list = samples.get(start.sample) ?? [];
    list.push(start);
    samples.set(start.sample, list);
  }
  const sampleGroups = [...samples.entries()].map(([root, files]) => `
      <details class="sources-group sources-group--sample" data-sample="${escapeHtml(root)}">
        <summary><span class="sources-group-name">${escapeHtml(root)}</span><span class="sources-count">${files.length.toLocaleString()} sample ${files.length === 1 ? "entry" : "entries"}</span></summary>
        <ul class="sources-list">${files.map(startRow).join("")}</ul>
      </details>`).join("");
  return `
    <details class="sources-group" data-reason="${group.key}">
      <summary><span class="sources-group-name">${group.title}</span><span class="sources-count">${starts.length.toLocaleString()}</span></summary>
      ${own.length ? `<ul class="sources-list">${own.map(startRow).join("")}</ul>` : ""}
      ${sampleGroups}
    </details>`;
}

/** The words of a start the person chose: a file's name, or a directory's. */
function reachFromWords(reachFrom: PathDestination): string {
  return reachFrom.kind === "file" ? reachFrom.nodeId : reachFrom.directory || "the scan root";
}

/** The line that would declare the chosen start in `.live-documentation.config.json`. */
function declarationOf(reachFrom: PathDestination): string {
  const pattern = reachFrom.kind === "file" ? reachFrom.nodeId : reachFrom.directory ? `${reachFrom.directory}/**` : "**";
  return `"entryPoints": [${JSON.stringify(pattern)}]`;
}

function renderEntries(config: SourcesViewConfig): string {
  const { reach } = config.facts;
  const others = config.facts.shape.files - reach.starts.length;
  const status = reach.from === "entries"
    ? `${plural(reach.starts.length, "entry point")} reach ${reach.reached.length.toLocaleString()} of the other ${plural(others, "file")}.`
    : `${escapeHtml(reachFromWords(config.reachFrom!))} reaches ${reach.reached.length.toLocaleString()} of the other ${plural(others, "file")}.`;
  const groups = reach.from === "entries"
    ? REASON_GROUPS.map(group => ({ group, starts: reach.starts.filter(group.holds) })).filter(({ starts }) => starts.length > 0).map(({ group, starts }) => renderReasonGroup(group, starts)).join("")
    : "";
  const declaration = config.reachFrom
    ? `
      <div class="sources-declare">
        <code class="sources-declare-line">${escapeHtml(declarationOf(config.reachFrom))}</code>
        <button type="button" class="action-btn" id="sources-declare-copy">Copy as declaration</button>
        <span class="sources-declare-status" aria-live="polite"></span>
      </div>`
    : "";
  return `
    <section class="sources-panel" data-section="entries">
      <h2><span class="sources-title">Entry points</span>${reach.from === "entries" ? `<span class="sources-count">${reach.starts.length.toLocaleString()}</span>` : ""}</h2>
      <div class="sources-reach">
        <label class="sources-reach-label" for="sources-reach-from">Reachable from</label>
        <div class="search-field sources-reach-field">
          <input type="text" id="sources-reach-from" class="search-input" placeholder="every entry point" autocomplete="off" spellcheck="false">
          <button type="button" id="sources-reach-clear" class="search-clear" aria-label="Back to the entry points"${config.reachFrom ? "" : " hidden"}>&times;</button>
          <div id="sources-reach-results" class="search-results" hidden></div>
        </div>
      </div>
      <p class="sources-reach-status" data-row="reach">${status}</p>
      ${declaration}
      ${reach.from === "entries"
        ? (groups || '<p class="sources-empty">The docs declare no entry point; a test is one by its archetype, and there is none.</p>')
        : ""}
      ${reach.from === "entries" ? '<p class="sources-note">An entry point is a file something outside the code starts: a program, a script a manifest runs, a package\'s module, a route or table served, a file a tool reads, one the configuration declares, or a test. A file loaded by a path the docs cannot read is not among them until it is declared.</p>' : ""}
    </section>`;
}

/**
 * A file's kind, as the unsupported list groups by it: its extension, lowercase, or its name where it has none (`.yml`,
 * `LICENSE`). Every file of that list has one archetype, `unsupported`, so grouping it by archetype said nothing.
 */
const kindOfFile = (file: FileByArchetype): string => {
  const name = file.path.slice(file.path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : name;
};

/** Files grouped by their archetype, or by the key given, each group a disclosure with its count. */
function renderFileGroup(files: readonly FileByArchetype[], open: boolean, keyOf: (file: FileByArchetype) => string = file => file.archetype): string {
  const byArchetype = new Map<string, FileByArchetype[]>();
  for (const file of files) {
    const group = byArchetype.get(keyOf(file)) ?? [];
    group.push(file);
    byArchetype.set(keyOf(file), group);
  }
  return [...byArchetype.entries()].map(([archetype, group]) => `
    <details class="sources-group" data-archetype="${escapeHtml(archetype)}"${open ? " open" : ""}>
      <summary><span class="sources-group-name">${escapeHtml(archetype)}</span><span class="sources-count">${group.length.toLocaleString()}</span></summary>
      <ul class="sources-list">${group.map(file => `<li>${fileButton(file.path)}</li>`).join("")}</ul>
    </details>`).join("");
}

function renderUnreachable(config: SourcesViewConfig): string {
  const { reach } = config.facts;
  const title = reach.from === "entries" ? "Unreachable from any entry" : `Unreachable from ${escapeHtml(reachFromWords(config.reachFrom!))}`;
  const testsOnly = reach.from === "entries"
    ? `
      <h3><span class="sources-title">Reached only from tests</span><span class="sources-count">${reach.testsOnly.length.toLocaleString()}</span></h3>
      <div class="sources-files" data-list="tests-only">${reach.testsOnly.length ? renderFileGroup(reach.testsOnly, true) : '<p class="sources-empty">None.</p>'}</div>`
    : "";
  // The files their reader read none of, apart from the partly read (2026-12-04): drawn only when there is one, since a
  // scan rarely holds such a file and a heading of none would be words of ours that say nothing.
  const notRead = reach.notRead.length
    ? `
      <h3><span class="sources-title">${NOT_READ}</span><span class="sources-count">${reach.notRead.length.toLocaleString()}</span></h3>
      <div class="sources-files" data-list="not-read"><ul class="sources-list">${reach.notRead.map(file => `<li>${fileButton(file.path)}<span class="sources-count" data-unread-lines>lines ${escapeHtml(file.lines)}</span></li>`).join("")}</ul></div>
      <p class="sources-note">Their reader read none of their lines, so what they declare or use is unknown.</p>`
    : "";
  return `
    <section class="sources-panel" data-section="unreachable">
      <h2><span class="sources-title">${title}</span><span class="sources-count">${reach.unreachable.length.toLocaleString()}</span></h2>
      <div class="sources-files" data-list="unreachable">${reach.unreachable.length ? renderFileGroup(reach.unreachable, false) : '<p class="sources-empty">Every file is reached.</p>'}</div>
      <p class="sources-note">No path along the references the docs record leads here from a start. A file reached by a path string the docs cannot read, a template's link or a tool's own rule looks the same until the configuration declares it.</p>
      <h3><span class="sources-title">${UNSUPPORTED}</span><span class="sources-count">${reach.unsupported.length.toLocaleString()}</span></h3>
      <div class="sources-files" data-list="unsupported">${reach.unsupported.length ? renderFileGroup(reach.unsupported, false, kindOfFile) : '<p class="sources-empty">None.</p>'}</div>
      <p class="sources-note">No reader read these files yet, so what reaches them, and what they reach, is unknown.</p>
      <h3><span class="sources-title">${PARTLY_READ}</span><span class="sources-count">${reach.partlyRead.length.toLocaleString()}</span></h3>
      <div class="sources-files" data-list="partly-read">${reach.partlyRead.length
        ? `<ul class="sources-list">${reach.partlyRead.map(file => `<li>${fileButton(file.path)}<span class="sources-count" data-unread-lines>lines ${escapeHtml(file.lines)}</span></li>`).join("")}</ul>`
        : '<p class="sources-empty">None.</p>'}</div>
      <p class="sources-note">Their reader could not read the lines shown, so what those lines declare or use is unknown.</p>
      ${notRead}
      ${testsOnly}
    </section>`;
}

/**
 * What the docs say their files' readers left unlinked (2026-12-04): the names counted, then each reason in the run's
 * own words with its count, folded, opening to its files, each a button that opens to the names its doc lists. Of the
 * whole scan, as `inspect --reachable` counts it, so a section of its own after the walk's, which the "Reachable from"
 * choice does not change (the brief placed it beside Unsupported and Partly read; inside the walk's section it read as
 * part of the walk, the review of 2026-12-04 said, and changed that section's headings under a chosen start). None is
 * a line, so none is in the walk.
 */
function renderLeftUnlinked(facts: SourcesFacts): string {
  const names = facts.leftUnlinked.reduce((sum, entry) => sum + entry.names, 0);
  const reasons = facts.leftUnlinked.map(entry => `
      <details class="sources-group" data-left-unlinked="${escapeHtml(entry.reason)}">
        <summary><span class="sources-group-name">${escapeHtml(entry.reason)}</span><span class="sources-count">${plural(entry.names, "name")} in ${plural(entry.files.length, "file")}</span></summary>
        ${entry.files.map(file => `
        <details class="sources-group" data-file="${escapeHtml(file.path)}">
          <summary>${fileButton(file.path)}<span class="sources-count">${file.names.length.toLocaleString()}</span></summary>
          <ul class="sources-symbols">${file.names.map(name => `<li><code>${escapeHtml(name)}</code></li>`).join("")}</ul>
        </details>`).join("")}
      </details>`).join("");
  const copyControl = facts.leftUnlinked.length > 0
    ? `<div class="sources-declare"><button type="button" class="action-btn" id="copy-left-unlinked-agent-btn">Copy for agent</button><span id="copy-left-unlinked-agent-status" class="sources-copy-status" aria-live="polite"></span></div>`
    : "";
  return `
    <section class="sources-panel" data-section="left-unlinked">
      <h2><span class="sources-title">${LEFT_UNLINKED_TITLE}</span><span class="sources-count">${names.toLocaleString()}</span></h2>
      <div class="sources-files" data-list="left-unlinked">${reasons || '<p class="sources-empty">None.</p>'}</div>
      ${copyControl}
      <p class="sources-note">Their readers read these names and drew no line for them, for the reason given.</p>
    </section>`;
}

/**
 * The disconnected groups (2026-11-02): how many files hang together in how many groups and how many stand alone, each
 * group of two or more by its seed, the most connected file, as a link to the Local Map in 3D with it as the subject,
 * and the lone files folded, every one a button. The groups are of the whole scan; the "Reachable from" choice does not
 * change them.
 */
function renderGroups(config: SourcesViewConfig): string {
  const { facts } = config;
  const { groups, alone } = facts.groups;
  const grouped = facts.shape.files - alone.length;
  const rows = groups.map(group =>
    `<li>${mapLink(config, "sources-seed", `?view=local&mode=3d&node=${encodeURIComponent(group.seed)}`, group.seed)}<span class="sources-count">${plural(group.size, "file")}</span></li>`).join("");
  const lone = alone.length
    ? `
      <details class="sources-group" data-list="alone">
        <summary><span class="sources-group-name">Alone</span><span class="sources-count">${plural(alone.length, "file")}</span></summary>
        <ul class="sources-list">${alone.map(path => `<li>${fileButton(path)}</li>`).join("")}</ul>
      </details>`
    : "";
  return `
    <section class="sources-panel" data-section="groups">
      <h2><span class="sources-title">Groups</span><span class="sources-count">${groups.length.toLocaleString()}</span></h2>
      <p class="sources-status" data-row="groups">${plural(grouped, "file")} in ${plural(groups.length, "group")}; ${plural(alone.length, "file")} alone.</p>
      ${rows ? `<ol class="sources-list" data-list="groups">${rows}</ol>` : ""}
      ${lone}
    </section>`;
}

function renderSymbolFile(entry: SymbolsOfFile): string {
  return `
    <details class="sources-group" data-file="${escapeHtml(entry.path)}">
      <summary>${fileButton(entry.path)}<span class="sources-count">${entry.symbols.length.toLocaleString()}</span></summary>
      <ul class="sources-symbols">${entry.symbols.map(symbol => `<li><code>${escapeHtml(symbol.name)}</code><span class="sources-kind">${escapeHtml(symbol.kind)}</span></li>`).join("")}</ul>
    </details>`;
}

/** The files of a class under their first directory, so that a bundle of hundreds of files is a few groups at rest. */
function renderSymbolClass(classes: readonly SymbolsOfFile[]): string {
  if (classes.length === 0) return '<p class="sources-empty">None.</p>';
  const byDirectory = new Map<string, SymbolsOfFile[]>();
  for (const entry of classes) {
    const directory = entry.path.includes("/") ? entry.path.slice(0, entry.path.indexOf("/")) : "";
    const group = byDirectory.get(directory) ?? [];
    group.push(entry);
    byDirectory.set(directory, group);
  }
  return [...byDirectory.entries()].map(([directory, group]) => `
    <details class="sources-group sources-group--directory" data-directory="${escapeHtml(directory)}">
      <summary><span class="sources-directory-name">${escapeHtml(directory || "at the root")}</span><span class="sources-count">${symbolCount(group).toLocaleString()} on ${plural(group.length, "file")}</span></summary>
      ${group.map(renderSymbolFile).join("")}
    </details>`).join("");
}

function renderSymbols(facts: SourcesFacts): string {
  const unreferenced = symbolCount(facts.symbolsUnreferenced);
  const testsOnly = symbolCount(facts.symbolsTestsOnly);
  return `
    <section class="sources-panel" data-section="symbols">
      <h2><span class="sources-title">Symbols nothing references</span><span class="sources-count">${unreferenced.toLocaleString()} on ${plural(facts.symbolsUnreferenced.length, "file")}</span></h2>
      ${renderSymbolClass(facts.symbolsUnreferenced)}
      <p class="sources-note">A symbol its own file uses is among these: the docs carry no uses within a file.</p>
      <h3><span class="sources-title">Symbols only tests reference</span><span class="sources-count">${testsOnly.toLocaleString()} on ${plural(facts.symbolsTestsOnly.length, "file")}</span></h3>
      ${renderSymbolClass(facts.symbolsTestsOnly)}
    </section>`;
}

/** Render a folder or document row in the related-documentation tree using keyboard-accessible `<button>` elements. */
export function renderBundledTreeNode(node: BundledMarkdownTreeNode, depth = 0): string {
  const indent = depth * 16;
  if (node.type === "folder") {
    const children = (node.children ?? []).map(child => renderBundledTreeNode(child, depth + 1)).join("");
    return `
      <div class="bundled-tree-folder" style="padding-left: ${indent}px;">
        <button type="button" class="bundled-tree-folder-header" data-expanded="false" aria-expanded="false" style="width: 100%; background: transparent; border: 0; text-align: left; font: inherit;">
          <span class="bundled-tree-toggle" aria-hidden="true">▶</span>
          <span class="bundled-tree-name">${escapeHtml(node.name)}</span>
        </button>
        <div class="bundled-tree-children" style="display: none;">${children}</div>
      </div>`;
  }
  return `
    <button type="button" class="bundled-tree-file" style="padding-left: ${indent}px; width: 100%; background: transparent; border: 0; text-align: left; font: inherit;" data-doc-path="${escapeHtml(node.path)}">
      <span class="bundled-tree-name">${escapeHtml(node.name)}</span>
    </button>`;
}

function renderRelated(bundledDocs: SourcesViewConfig["bundledDocs"]): string {
  if (!bundledDocs || bundledDocs.count === 0) {
    return `
    <section class="sources-panel" data-section="related">
      <h2><span class="sources-title">Related documentation</span><span class="sources-count">0</span></h2>
      <p class="sources-empty">No scanned file links to a markdown file.</p>
    </section>`;
  }
  const children = (bundledDocs.tree.children ?? []).map(child => renderBundledTreeNode(child, 0)).join("");
  return `
    <section class="sources-panel" data-section="related">
      <h2><span class="sources-title">Related documentation</span><span class="sources-count">${bundledDocs.count.toLocaleString()}</span></h2>
      <p class="sources-panel-desc">Markdown files linked from Live Documentation. Click one to read it.</p>
      <div class="bundled-tree-container">${children}</div>
    </section>`;
}

function renderExport(facts: SourcesFacts, bundledDocs: SourcesViewConfig["bundledDocs"]): string {
  const related = bundledDocs?.count ?? 0;
  return `
    <section class="sources-panel" data-section="export">
      <h2><span class="sources-title">Export</span></h2>
      <div class="export-options">
        <div class="export-row">
          <label class="export-label" for="export-bundle-type">Documents</label>
          <select id="export-bundle-type" class="export-select">
            <option value="live">Live Documentation (${facts.shape.files.toLocaleString()})</option>
            <option value="related" ${related > 0 ? "" : "disabled"}>Related documentation (${related.toLocaleString()})</option>
            <option value="all">Both (${(facts.shape.files + related).toLocaleString()})</option>
          </select>
        </div>
        <div class="export-row">
          <span class="export-label">Format</span>
          <div class="export-format-options">
            <label class="export-format-option"><input type="radio" name="export-format" value="markdown" checked><span>One markdown file</span></label>
            <label class="export-format-option"><input type="radio" name="export-format" value="zip"><span>ZIP, folders kept</span></label>
          </div>
        </div>
        <div class="export-actions">
          <button id="download-btn" type="button" class="action-btn primary">Download</button>
          <button id="download-facts-btn" type="button" class="action-btn">This panel as JSON</button>
          <button id="copy-facts-agent-btn" type="button" class="action-btn">Copy for agent</button>
          <span id="copy-facts-agent-status" class="sources-copy-status" aria-live="polite"></span>
        </div>
      </div>
    </section>`;
}

/** The start a search hit names: a file, a symbol's file, or a directory. */
function startOfHit(hit: SearchHit): PathDestination {
  return hit.kind === "directory" ? { kind: "directory", directory: hit.directory } : { kind: "file", nodeId: hit.node.id };
}

/** Render the panel into its container and wire its buttons and its field. */
export function renderSourcesView(config: SourcesViewConfig): void {
  const { facts, onFocusNode, onDownload, onDownloadFacts, bundledDocs, onViewBundledDoc } = config;
  const container = requireElement<HTMLDivElement>("sources-container");

  container.innerHTML = `
    <div class="sources-header"><h1>Knowledge Center</h1></div>
    ${renderBlankCopyCard(config.blankScannerHref, config.scannedInPage)}
    ${renderShape(config)}
    ${renderUse(facts)}
    ${renderEntries(config)}
    ${renderUnreachable(config)}
    ${renderLeftUnlinked(facts)}
    ${renderGroups(config)}
    ${renderSymbols(facts)}
    ${renderRelated(bundledDocs)}
    ${renderExport(facts, bundledDocs)}
  `;

  container.querySelectorAll<HTMLButtonElement>("button[data-visit]").forEach(button => {
    button.addEventListener("click", () => config.onLocalVisit?.(button.dataset.visit!));
  });
  container.querySelectorAll<HTMLButtonElement>(".sources-file").forEach(button => {
    button.addEventListener("click", event => {
      // A name inside a <summary> focuses the file without toggling the group.
      event.preventDefault();
      event.stopPropagation();
      const nodeId = button.dataset.nodeId;
      if (nodeId) onFocusNode(nodeId);
    });
  });

  // The "Reachable from" field: a search over the bundle; a choice walks from it, the clear goes back to the entry points.
  const field = createSearchField({
    input: container.querySelector<HTMLInputElement>("#sources-reach-from")!,
    results: container.querySelector<HTMLElement>("#sources-reach-results")!,
    scope: () => ({ index: config.search }),
    onChoose: hit => config.onReachFrom(startOfHit(hit))
  });
  field.show(config.reachFrom ? reachFromWords(config.reachFrom) : "");
  container.querySelector<HTMLButtonElement>("#sources-reach-clear")?.addEventListener("click", () => config.onReachFrom(null));
  const copyLine = (line: string, status: HTMLElement | null): void => {
    void writeClipboard(line).then(written => {
      if (status) status.textContent = written ? "Copied" : "Select the line and copy it";
    });
  };
  container.querySelector<HTMLButtonElement>("#sources-declare-copy")?.addEventListener("click", () => {
    copyLine(container.querySelector<HTMLElement>(".sources-declare-line")?.textContent ?? "", container.querySelector<HTMLElement>(".sources-declare-status"));
  });
  container.querySelector<HTMLButtonElement>("#copy-left-unlinked-agent-btn")?.addEventListener("click", () => {
    copyLine(
      formatAgentQuotedData("left-unlinked", facts.leftUnlinked),
      container.querySelector<HTMLElement>("#copy-left-unlinked-agent-status")
    );
  });
  container.querySelector<HTMLButtonElement>("#copy-facts-agent-btn")?.addEventListener("click", () => {
    copyLine(
      formatSourcesFactsForAgent(facts),
      container.querySelector<HTMLElement>("#copy-facts-agent-status")
    );
  });
  container.querySelectorAll<HTMLButtonElement>(".sources-copy").forEach(button => {
    button.addEventListener("click", () => copyLine(button.dataset.copy ?? "", button.nextElementSibling as HTMLElement | null));
  });

  if (config.onAttachHistory) {
    const onAttachHistory = config.onAttachHistory;
    const openHistoryBtn = container.querySelector<HTMLButtonElement>("#sources-open-history-btn");
    const openHistoryInput = container.querySelector<HTMLInputElement>("#sources-open-history-input");
    const openHistoryStatus = container.querySelector<HTMLElement>("#sources-open-history-status");
    openHistoryBtn?.addEventListener("click", () => {
      if (!openHistoryInput) return;
      openHistoryInput.value = "";
      openHistoryInput.click();
    });
    openHistoryInput?.addEventListener("change", () => {
      const file = openHistoryInput.files?.[0];
      if (!file) return;
      if (openHistoryStatus) openHistoryStatus.textContent = "Opening…";
      void onAttachHistory(file).catch((error: unknown) => {
        if (openHistoryStatus) {
          openHistoryStatus.textContent = error instanceof Error ? error.message : String(error);
        }
      });
    });
  }

  container.querySelector<HTMLButtonElement>("#download-btn")?.addEventListener("click", () => {
    const bundleType = container.querySelector<HTMLSelectElement>("#export-bundle-type")?.value as DownloadBundleType | undefined;
    const format = container.querySelector<HTMLInputElement>('input[name="export-format"]:checked')?.value as DownloadFormat | undefined;
    onDownload(bundleType ?? "live", format ?? "markdown");
  });
  container.querySelector<HTMLButtonElement>("#download-facts-btn")?.addEventListener("click", () => onDownloadFacts(facts));

  container.querySelectorAll<HTMLButtonElement>(".bundled-tree-folder-header").forEach(header => {
    header.addEventListener("click", () => {
      const folder = header.parentElement;
      if (!folder) return;
      const expanded = header.dataset.expanded === "true";
      const nextExpanded = !expanded;
      const toggle = header.querySelector<HTMLSpanElement>(".bundled-tree-toggle");
      const children = folder.querySelector<HTMLDivElement>(".bundled-tree-children");
      if (toggle) toggle.textContent = nextExpanded ? "▼" : "▶";
      if (children) children.style.display = nextExpanded ? "block" : "none";
      header.dataset.expanded = String(nextExpanded);
      header.setAttribute("aria-expanded", String(nextExpanded));
    });
  });

  if (onViewBundledDoc) {
    container.querySelectorAll<HTMLButtonElement>(".bundled-tree-file").forEach(fileEl => {
      fileEl.addEventListener("click", () => {
        const docPath = fileEl.dataset.docPath;
        if (docPath) onViewBundledDoc(docPath);
      });
    });
  }
}
