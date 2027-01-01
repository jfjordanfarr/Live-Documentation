/**
 * The Knowledge Center overlay panel: anchored to `#knowledge-center-btn` while keeping the active map mounted
 * underneath. Opens directly onto the scan's totals and unified eight-reason Reading Stops (`stopsOf(graph)`),
 * followed by Blank Copy (on hosted pages), bundle inventory, entry points, reachability, disconnected groups,
 * unreferenced symbols, related documentation, and export.
 *
 * Every navigable entry is a press-only `<button type="button">` door (zero hover camera movement); authorial
 * prose paragraphs are omitted from list bodies in favour of scan names, counts, and concise labels with tooltips.
 */

import type { StopGroup, StopItem, StopReasonCode, StopsReport } from "@live-documentation/engine/live-docs/stops";

import type { BundledHistory, BundledMarkdownTreeNode } from "../../shared/staticExplorerData";
import { writeClipboard } from "../copy/clipboard";
import { formatAgentQuotedData } from "../detailPanel";
import { requireElement } from "../dom";
import { escapeHtml } from "../graph-helpers";
import { formatNestedRepoStatus, nestedRepoGlyphMarkup, type NestedRepository } from "../nested-repos";
import { writePlainAddress } from "../persistence/plain-address";
import { activeRootName, displayDirectoryName } from "../root-name";
import type { SearchHit, SearchIndex } from "../search/graph-search";
import { createSearchField } from "../search/search-field";
import type { LocalMapPerspective, PathDestination } from "../types";
import { leftOutWords, scanLeftOutRows, symbolCount, type FileByArchetype, type SourcesFacts, type StartFile, type SymbolsOfFile } from "./sources-facts";
import { plural } from "./stats-line";

/** Which documents the export takes: the Live Docs, the related markdown, or both. */
export type DownloadBundleType = "live" | "related" | "all";

/** One flattened markdown file, or a ZIP that keeps the folders. */
export type DownloadFormat = "markdown" | "zip";

/** Default page size for large stop-reason lists before showing a counted More control. */
export const STOP_PAGE_SIZE = 40;

/** What the panel needs from the client. */
export interface SourcesViewConfig {
  /** The stories the board tells, and what begins one. */
  stories?: ReadonlyArray<{ title: string; steps: number }>;
  onStory?: (index: number) => void;
  facts: SourcesFacts;
  perspective: LocalMapPerspective;
  /** Sanitized display basename for the scan root (defaults to active root basename or `"."`). */
  rootName?: string;
  /** Optional historical moment summary when inspecting a past commit (`Today` otherwise). */
  momentLabel?: string;
  /** Initially active reading-stop reason filter (e.g. when opened from a path-report stop pill or restored via Back). */
  activeStopReason?: StopReasonCode | null;
  /** Called whenever the viewer selects or clears a reading-stop reason filter. */
  onSelectStopReason?: (reason: StopReasonCode | null) => void;
  /** Close the Knowledge Center overlay and return focus to `#knowledge-center-btn`. */
  onClose?: () => void;
  /** Whether WebGL is available for 3D group-seed links (defaults to true; false routes group seeds to 2D grid). */
  webglAvailable?: boolean;
  /** The search over the bundle's files, symbols and directories, for the "Reachable from" field. */
  search: SearchIndex;
  /** The file or directory the facts were walked from in place of the entry points; null for the entry points. */
  reachFrom: PathDestination | null;
  /** The person chose a start for the walk, or went back to the entry points. */
  onReachFrom: (destination: PathDestination | null) => void;
  /** Put a file in the detail panel (or travel to it) on press. */
  onFocusNode: (nodeId: string) => void;
  /** Navigate to a local map query in-page without reloading. */
  onLocalVisit?: (search: string) => void;
  onDownload: (bundleType: DownloadBundleType, format: DownloadFormat) => void;
  /** Take the panel's facts out as JSON. */
  onDownloadFacts: (facts: SourcesFacts) => void;
  bundledDocs?: { tree: BundledMarkdownTreeNode; count: number };
  onViewBundledDoc?: (docPath: string) => void;
  /** The history the bundle carries, when it carries one. */
  history?: BundledHistory;
  /** Optional handler to attach a local `history.fpk` companion directly via `File.slice` (works on `file://`). */
  onAttachHistory?: (file: File) => Promise<void>;
  /**
   * True when the scanning page itself scanned the folder these facts come from, or opened a copy it saved: nobody at
   * that page can run a command, and a scan in a page reads no version history.
   */
  scannedInPage?: boolean;
  /** True when opened from a self-contained read-only snapshot HTML (CLI-packed or saved share). */
  readOnlyShare?: boolean;
  /**
   * Validated same-origin path to the blank single-file scanning HTML page emitted beside a hosted static Explorer.
   * Present only when the hosted bundle carries a blank scanner and the page is not already the scanning page itself.
   */
  blankScannerHref?: string;
  /** What the scan says of what it left out, from its own record: a row each, counts only. */
  leftOut?: ReadonlyArray<{ reason: string; count: number; detail: string }>;
  /** Separately versioned submodules and nested repositories recorded in the scan (omitted when empty). */
  nestedRepositories?: readonly NestedRepository[];
  /** Opens a workspace-relative directory directly in the active Local Map (used for initialized nested repositories). */
  onOpenDirectory?: (directory: string) => void;
  /** Optional explicit curated walkthrough links on hosted static sites. */
  walkthroughs?: readonly SampleWalkthrough[];
}

/** One curated sample walkthrough link offered inside Knowledge Center on hosted multi-sample static sites. */
export interface SampleWalkthrough {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly href: string;
  readonly current?: boolean;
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

const SAMPLE_SUBPATH_RE = /^(.*)\/samples\/(estate|history|rosetta\/[^/]+)(?:\/(?:index\.html)?)?$/u;

function normalizeDirectoryPath(pathname: string): string {
  const withoutIndex = pathname.replace(/\/index\.html$/u, "");
  return withoutIndex.endsWith("/") ? withoutIndex : `${withoutIndex}/`;
}

/**
 * Resolves curated static-site sample walkthrough links strictly on hosted HTTP(S) multi-sample sites.
 * Returns `[]` on `file://` standalone copies, in-page browser scans, read-only shares, or third-party
 * repos that do not carry the published `samples/` directories, preventing broken links.
 */
export function resolveStaticWalkthroughs(input: {
  blankScannerHref?: string;
  scannedInPage?: boolean;
  readOnlyShare?: boolean;
  locationHref?: string;
  rootName?: string;
  hasSampleStarts?: boolean;
  explicit?: readonly SampleWalkthrough[];
}): SampleWalkthrough[] {
  if (input.scannedInPage || input.readOnlyShare) return [];

  let pageUrl: URL | null = null;
  if (input.locationHref) {
    try {
      pageUrl = new URL(input.locationHref);
    } catch {
      return [];
    }
    if (pageUrl.protocol !== "http:" && pageUrl.protocol !== "https:") return [];
  }

  if (input.explicit) {
    if (!pageUrl) return [];
    const origin = pageUrl.origin;
    const valid: SampleWalkthrough[] = [];
    for (const item of input.explicit) {
      if (!isSafeBlankScannerHref(item.href)) continue;
      const safe = resolveBlankScannerHref(item.href, pageUrl, origin);
      if (!safe) continue;
      valid.push({ ...item, href: safe });
    }
    return valid;
  }

  if (!pageUrl || !input.blankScannerHref || !isSafeBlankScannerHref(input.blankScannerHref)) return [];
  const safeScanner = resolveBlankScannerHref(input.blankScannerHref, pageUrl, pageUrl.origin);
  if (!safeScanner) return [];

  const currentDir = normalizeDirectoryPath(pageUrl.pathname);
  const sampleMatch = SAMPLE_SUBPATH_RE.exec(pageUrl.pathname);
  let siteRoot: string | null = null;
  if (sampleMatch) {
    siteRoot = normalizeDirectoryPath(sampleMatch[1] || "/");
  } else if (input.hasSampleStarts || input.rootName === "Live-Documentation") {
    const slash = safeScanner.lastIndexOf("/");
    siteRoot = normalizeDirectoryPath(slash >= 0 ? safeScanner.slice(0, slash + 1) : "/");
  }
  if (!siteRoot) return [];

  const entries: Omit<SampleWalkthrough, "current">[] = [
    { id: "live-documentation", title: "Live Documentation", detail: "This repository · 2D/3D maps & World Map", href: siteRoot },
    { id: "estate", title: "Multi-Service Estate", detail: "6 services · World Map & cross-system doors", href: `${siteRoot}samples/estate/` },
    { id: "history", title: "Codebase History", detail: "Commit-by-commit growth timeline", href: `${siteRoot}samples/history/` },
    { id: "rosetta-typescript", title: "TypeScript Rosetta", detail: "Focused TypeScript symbol wiring", href: `${siteRoot}samples/rosetta/typescript/` }
  ];
  return entries.map(entry => ({
    ...entry,
    current: normalizeDirectoryPath(entry.href) === currentDir
  }));
}

/** The board's stories, by the names their author gave them. */
function renderStories(stories: ReadonlyArray<{ title: string; steps: number }>): string {
  if (stories.length === 0) return "";
  return `
    <section class="sources-panel sources-stories" data-section="stories">
      <h2><span class="sources-title">Stories</span><span class="sources-count">${stories.length}</span></h2>
      <ul class="sources-list">${stories.map(({ title, steps }, index) => `<li><button type="button" class="sources-story" data-story="${index}">${escapeHtml(title)}</button><span class="sources-count">${steps}</span></li>`).join("")}</ul>
    </section>`;
}

/** Renders the calm compact Knowledge Center Walkthroughs card for hosted multi-sample static sites. */
export function renderWalkthroughsSection(walkthroughs: readonly SampleWalkthrough[]): string {
  if (walkthroughs.length === 0) return "";
  const rows = walkthroughs.map(entry => {
    const safeHref = isSafeBlankScannerHref(entry.href) ? escapeHtml(entry.href) : "";
    if (!safeHref) return "";
    const title = entry.current
      ? `<span class="sources-file" aria-current="page">${escapeHtml(entry.title)}</span>`
      : `<a class="sources-file" href="${safeHref}">${escapeHtml(entry.title)}</a>`;
    const badge = entry.current ? '<span class="sources-count">Here</span>' : "";
    return `<li data-walkthrough="${escapeHtml(entry.id)}">${title}<span class="sources-path">${escapeHtml(entry.detail)}</span>${badge}</li>`;
  }).filter(Boolean).join("");
  if (!rows) return "";
  return `
    <section class="sources-panel sources-walkthroughs" data-section="walkthroughs">
      <h2><span class="sources-title">Walkthroughs</span><span class="sources-count">${walkthroughs.length}</span></h2>
      <ul class="sources-list">${rows}</ul>
    </section>`;
}

/** Creates an inline SVG icon element without `innerHTML`, preserving strict CSP hygiene. */
function createActionIcon(paths: readonly string[]): SVGSVGElement {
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
 * Mounts (or removes) the compact hosted scanner link (`Scan`) in `#scan-actions-slot` and places
 * the `Blank copy` download inside `#frame-more-menu` on hosted HTTP(S) Explorers (keeping the
 * desktop header calm while keeping blank-copy download one press away). Never mounts when
 * `blankScannerHref` is absent or unsafe.
 */
export function mountHostedBlankCopyBar(slot: HTMLElement | null, blankScannerHref: string | undefined): void {
  document.getElementById("hosted-blank-copy-bar")?.remove();
  document.getElementById("sidebar-download-blank-copy")?.remove();
  if (!slot || !blankScannerHref || !isSafeBlankScannerHref(blankScannerHref)) return;

  const href = blankScannerHref.trim();
  const bar = document.createElement("div");
  bar.id = "hosted-blank-copy-bar";
  bar.className = "hosted-blank-copy-bar";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Blank copy");

  const openLink = document.createElement("a");
  openLink.id = "sidebar-open-scanner";
  openLink.className = "hosted-scanner-btn";
  openLink.href = href;
  openLink.title = "Open the scanning page here to scan a local folder";
  openLink.setAttribute("aria-label", "Open scanner here");
  const openText = document.createElement("span");
  openText.className = "hosted-scanner-btn-label";
  openText.textContent = "Scan";
  openLink.append(createActionIcon(["M3 6h6l2 2h10v10H3z"]), openText);
  bar.append(openLink);
  slot.append(bar);

  const downloadLink = document.createElement("a");
  downloadLink.id = "sidebar-download-blank-copy";
  downloadLink.href = href;
  downloadLink.download = BLANK_SCANNER_FILENAME;
  downloadLink.title = "Download a fresh blank single-file HTML copy ready to scan any folder locally";
  downloadLink.setAttribute("aria-label", "Download blank copy (.html)");
  const downloadText = document.createElement("span");
  downloadText.className = "hosted-scanner-btn-label";
  downloadText.textContent = "Blank copy";
  downloadLink.append(createActionIcon(["M12 3v12", "m7 10 5 5 5-5", "M5 20h14"]), downloadText);

  const moreMenu = document.getElementById("frame-more-menu");
  if (moreMenu) {
    downloadLink.className = "frame-more-item";
    downloadLink.setAttribute("role", "menuitem");
    moreMenu.prepend(downloadLink);
  } else {
    downloadLink.className = "hosted-scanner-btn hosted-scanner-btn--primary";
    bar.prepend(downloadLink);
  }
}

const dateOf = (iso: string): string => iso.slice(0, 10);
const nameOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1);
const directoryOf = (path: string): string => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");

/** A file's extension lowercase, or its filename when it has none (`.yml`, `LICENSE`). */
const kindOfPath = (filePath: string): string => {
  const base = nameOf(filePath);
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot).toLowerCase() : base;
};

/** A file's name as a press-only door button, with its directory beside it. */
function fileButton(path: string): string {
  const directory = directoryOf(path);
  return `<button type="button" class="sources-file" data-node-id="${escapeHtml(path)}">${escapeHtml(nameOf(path))}</button>` +
    (directory ? `<span class="sources-path">${escapeHtml(directory)}</span>` : "");
}

/**
 * The row that says what the bundle carries of its history, alongside optional local `.fpk` attachment controls.
 */
export function renderHistoryRow(
  history: BundledHistory | undefined,
  scannedInPage = false,
  canAttach = false,
  readOnlyShare = false
): string {
  const attachControls = canAttach
    ? `<button type="button" id="sources-open-history-btn" class="action-btn sources-open-history">Open history (.fpk)</button><input type="file" id="sources-open-history-input" accept=".fpk" hidden><span id="sources-open-history-status" class="sources-copy-status" aria-live="polite"></span>`
    : "";
  if (!history && readOnlyShare) {
    return `<div class="sources-row sources-row--history" data-row="history"><span class="sources-row-label">History</span><span class="sources-row-value">none (not included in this snapshot)</span>${attachControls}</div>`;
  }
  if (!history && scannedInPage) {
    return `<div class="sources-row sources-row--history" data-row="history"><span class="sources-row-label">History</span><span class="sources-row-value">none (scanned in browser)</span>${attachControls}</div>`;
  }
  if (!history) {
    return `<div class="sources-row sources-row--history" data-row="history"><span class="sources-row-label">History</span><span class="sources-row-value">none bundled</span>${attachControls}</div>`;
  }
  const { head } = history;
  const window = head.window ? (head.window.rule === "last" ? `, last ${Number(head.window.count)}` : `, since ${escapeHtml(head.window.since)}`) : "";
  const truncated = head.source.shallow ? "; shallow clone" : "";
  return `<div class="sources-row sources-row--history" data-row="history"><span class="sources-row-label">History</span><span class="sources-row-value">${escapeHtml(stepsOf(head))}, ${escapeHtml(dateOf(head.first.date))} to ${escapeHtml(dateOf(head.last.date))}${window}${truncated}</span>${attachControls}</div>`;
}

/** How many steps a history has, and of what: read once a month it does not hold every commit, and the number says so. */
export function stepsOf({ commits, source: { sampling } }: { commits: number; source: { sampling: { rule: string; n?: number } } }): string {
  if (sampling.rule === "daily" || sampling.rule === "weekly" || sampling.rule === "monthly") return plural(commits, `${sampling.rule} sample`);
  return sampling.rule === "tags" ? plural(commits, "tagged commit") : sampling.rule === "every-nth" && sampling.n ? `${plural(commits, "commit")}, one in ${sampling.n}` : plural(commits, "commit");
}

/** Format Knowledge Center facts inside the shared untrusted quoted-data envelope for AI agents. */
export function formatSourcesFactsForAgent(facts: SourcesFacts): string {
  return formatAgentQuotedData("knowledge-center-facts", facts);
}

function mapLink(config: Pick<SourcesViewConfig, "onLocalVisit">, style: string, search: string, label: string): string {
  return config.onLocalVisit
    ? `<button type="button" class="${style}" data-visit="${escapeHtml(search)}">${escapeHtml(label)}</button>`
    : `<a class="${style}" href="${escapeHtml(search)}">${escapeHtml(label)}</a>`;
}

/** Renders the expanded item list for one selected closed stop reason (strictly count-only for `left-out`). */
function renderStopGroupItems(group: StopGroup, limit: number): string {
  const items = group.items;
  const visible = items.slice(0, limit);
  const remaining = Math.max(0, items.length - visible.length);

  let body: string;
  if (group.reason === "left-out") {
    // Privacy contract: never render a target name for left-out entries — counts by kept referring file only.
    body = `<ul class="sources-list" data-list="stop-left-out">${visible.map(item =>
      `<li>${fileButton(item.file)}<span class="sources-count">${escapeHtml(leftOutWords(item.count ?? 0))}</span></li>`
    ).join("")}</ul>`;
  } else if (group.reason === "unsupported") {
    const byKind = new Map<string, StopItem[]>();
    for (const item of visible) {
      const kind = kindOfPath(item.file);
      const list = byKind.get(kind) ?? [];
      list.push(item);
      byKind.set(kind, list);
    }
    body = [...byKind.entries()].map(([kind, kindItems]) => `
      <details class="sources-group" data-archetype="${escapeHtml(kind)}" open>
        <summary><span class="sources-group-name">${escapeHtml(kind)}</span><span class="sources-count">${kindItems.length.toLocaleString()}</span></summary>
        <ul class="sources-list">${kindItems.map(item => `<li>${fileButton(item.file)}</li>`).join("")}</ul>
      </details>`).join("");
  } else if (group.reason === "not-read") {
    body = `<ul class="sources-list" data-list="stop-not-read">${visible.map(item => {
      const whole = item.detail === "whole file" ? " (whole file)" : "";
      return `<li>${fileButton(item.file)}<span class="sources-count" data-unread-lines>${escapeHtml((item.name ?? "") + whole)}</span></li>`;
    }).join("")}</ul>`;
  } else {
    body = `<ul class="sources-list" data-list="stop-${escapeHtml(group.reason)}">${visible.map(item => {
      const target = item.name ? `<code class="sources-stop-target">${escapeHtml(item.name)}</code>` : "";
      return `<li class="sources-stop-row"><div class="sources-stop-row-head">${fileButton(item.file)}</div>${target ? `<div class="sources-stop-row-meta">${target}</div>` : ""}</li>`;
    }).join("")}</ul>`;
  }

  const moreBtn = remaining > 0
    ? `<button type="button" class="action-btn sources-stop-more" data-stop-more="${escapeHtml(group.reason)}">More (${remaining.toLocaleString()})</button>`
    : "";

  return `
    <div class="sources-stops-detail" data-active-stop="${escapeHtml(group.reason)}">
      <div class="sources-stops-detail-head">
        <span class="sources-stops-detail-caption">${escapeHtml(group.label)} · ${escapeHtml(group.detail)}</span>
        <button type="button" class="sources-stop-clear" data-stop-clear>All</button>
      </div>
      ${body}
      ${moreBtn}
    </div>`;
}

/**
 * Renders the unified eight-reason Reading Stops section directly from `stopsOf(graph)`.
 * Non-empty reasons appear in canonical engine order as ≤2-word chip buttons with `title` + `aria-describedby`
 * tooltips; pressing any chip expands that reason's items directly inside the panel (2 presses from count button).
 */
export function renderReadingStops(
  stops: StopsReport,
  activeReason: StopReasonCode | null = null,
  shownLimit = STOP_PAGE_SIZE
): string {
  const chips = stops.groups.map(group => {
    const selected = activeReason === group.reason;
    const helpId = `stop-help-${group.reason}`;
    return `
      <button type="button" class="sources-stop-chip${selected ? " is-selected" : ""}" data-stop-reason="${escapeHtml(group.reason)}" aria-pressed="${String(selected)}" aria-describedby="${helpId}" title="${escapeHtml(group.detail)}">
        <span class="sources-stop-label">${escapeHtml(group.label)}</span>
        <span class="sources-stop-count">${group.count.toLocaleString()}</span>
      </button>
      <span id="${helpId}" class="visually-hidden">${escapeHtml(group.detail)}</span>`;
  }).join("");

  const activeGroup = activeReason ? stops.groups.find(group => group.reason === activeReason) ?? null : null;
  const copyControl = stops.total > 0
    ? `<div class="sources-declare"><button type="button" class="action-btn ghost" id="copy-stops-agent-btn">Copy for agent</button><span id="copy-stops-agent-status" class="sources-copy-status" aria-live="polite"></span></div>`
    : "";

  return `
    <section class="sources-panel sources-stops" data-section="stops">
      <h2><span class="sources-title">Reading stops</span><span class="sources-count">${stops.total.toLocaleString()}</span></h2>
      ${stops.groups.length > 0
        ? `<div class="sources-stops-grid" role="group" aria-label="Reading stop reasons">${chips}</div>`
        : '<p class="sources-empty">0</p>'}
      ${activeGroup ? renderStopGroupItems(activeGroup, shownLimit) : ""}
      ${copyControl}
    </section>`;
}

/** More missing files than this are folded away under their count. */
const MISSING_SHOWN = 20;
/** How many of the files that name a missing one are said. */
const NAMERS_SHOWN = 4;

/** The files that are named and not there, each with the way to what names it, which the map then shows with the hole beside it. */
export function renderMissing(config: Pick<SourcesViewConfig, "facts" | "perspective" | "onLocalVisit">): string {
  const { missing } = config.facts, picture = config.perspective === "3d" ? "room" : "cards";
  if (!missing.length) return "";
  const rows = missing.map(({ missing: path, namedBy }) => {
    const more = namedBy.length - NAMERS_SHOWN;
    return `<li class="sources-stop-row"><code class="sources-missing">${escapeHtml(path)}</code><div class="sources-stop-row-head">${
      namedBy.slice(0, NAMERS_SHOWN).map(file => mapLink(config, "sources-seed", writePlainAddress({ file }, picture), file)).join("")}${more > 0 ? `<span class="sources-count">+${more.toLocaleString()}</span>` : ""}</div></li>`;
  }).join("");
  const list = `<ul class="sources-list" data-list="missing">${rows}</ul>`;
  return `
    <section class="sources-panel" data-section="missing">
      <h2><span class="sources-title">Missing files</span><span class="sources-count">${missing.length.toLocaleString()}</span></h2>
      ${missing.length > MISSING_SHOWN ? `<details class="sources-group"><summary><span class="sources-group-name">Named, and not there</span></summary>${list}</details>` : list}
    </section>`;
}

function renderShape(config: SourcesViewConfig, rootName: string): string {
  const { facts, perspective, history, scannedInPage, leftOut } = config;
  const { shape } = facts;
  const archetypes = shape.byArchetype.map(entry => `${entry.name}\u00A0${entry.count.toLocaleString()}`).join(", ");
  const generated = shape.generatedFrom && shape.generatedTo
    ? (dateOf(shape.generatedFrom) === dateOf(shape.generatedTo) ? dateOf(shape.generatedTo) : `${dateOf(shape.generatedFrom)} to ${dateOf(shape.generatedTo)}`)
    : undefined;
  const directories = shape.byDirectory.map(entry => {
    const label = displayDirectoryName(entry.name, rootName);
    const query = writePlainAddress({ folder: entry.name }, perspective === "3d" ? "room" : "cards");
    return `<li>${mapLink(config, "sources-directory", query, label)}<span class="sources-count">${entry.count.toLocaleString()}</span></li>`;
  }).join("");
  const extensions = shape.byExtension.map(entry => `${escapeHtml(entry.name || "no extension")} ${entry.count.toLocaleString()}`).join(", ");
  const scanPath = shape.root ? `${shape.root}/scan.fpk` : "scan.fpk";
  const scanRow = scannedInPage
    ? ""
    : `<div class="sources-row" data-row="scan"><span class="sources-row-label">Scan</span><span class="sources-row-value">${escapeHtml(scanPath)}</span></div>`;
  return `
    <section class="sources-panel" data-section="bundle">
      <h2><span class="sources-title">This bundle</span></h2>
      ${scanRow}
      <div class="sources-row" data-row="scope"><span class="sources-row-label">Scope</span><span class="sources-row-value">Today · unfiltered</span></div>
      <div class="sources-row" data-row="files"><span class="sources-row-label">Files</span><span class="sources-row-value">${shape.files.toLocaleString()}: ${escapeHtml(archetypes)}</span></div>
      <div class="sources-row" data-row="references"><span class="sources-row-label">References</span><span class="sources-row-value">${shape.references.toLocaleString()}</span></div>
      ${scanLeftOutRows(leftOut ?? []).map(({ row, label, value }) =>
    `<div class="sources-row" data-row="${escapeHtml(row)}"><span class="sources-row-label">${escapeHtml(label)}</span><span class="sources-row-value">${escapeHtml(value)}</span></div>`
  ).join("")}
      ${shape.leftOut.connections === 0 ? "" : `<div class="sources-row" data-row="left-out"><span class="sources-row-label">Left out</span><span class="sources-row-value">${escapeHtml(`${leftOutWords(shape.leftOut.connections)}, from ${plural(shape.leftOut.files, "file")}`)}</span></div>`}
      ${generated === undefined ? "" : `<div class="sources-row" data-row="generated"><span class="sources-row-label">Generated</span><span class="sources-row-value">${escapeHtml(generated)}</span></div>`}
      ${renderHistoryRow(history, scannedInPage, Boolean(config.onAttachHistory), Boolean(config.readOnlyShare))}
      <details class="sources-group" data-list="by-directory">
        <summary><span class="sources-group-name">By directory</span><span class="sources-count">${shape.byDirectory.length.toLocaleString()}</span></summary>
        <ul class="sources-counts">${directories}</ul>
      </details>
      <details class="sources-group" data-list="by-extension">
        <summary><span class="sources-group-name">By extension</span><span class="sources-count">${shape.byExtension.length.toLocaleString()}</span></summary>
        <p class="sources-inline">${extensions}</p>
      </details>
    </section>`;
}

function renderNestedRepositories(config: SourcesViewConfig, rootName: string): string {
  const repos = config.nestedRepositories;
  if (!repos || repos.length === 0) {
    return "";
  }
  const rows = repos.map((repo) => {
    const status = formatNestedRepoStatus(repo, rootName);
    const glyph = nestedRepoGlyphMarkup("sources-nested-glyph");
    const kindTag = `<span class="sources-nested-kind">${repo.kind === "submodule" ? "submodule" : "nested"}</span>`;
    const isOpenable = repo.state === "initialized" && Boolean(config.onOpenDirectory);
    const target = isOpenable
      ? `<button type="button" class="sources-directory sources-nested-btn" data-open-directory="${escapeHtml(repo.path)}" title="${escapeHtml(`${repo.path} — ${status}`)}">${glyph}<span class="sources-directory-name">${escapeHtml(repo.path)}</span></button>`
      : `<span class="sources-nested-label" title="${escapeHtml(`${repo.path} — ${status}`)}">${glyph}<span class="sources-directory-name">${escapeHtml(repo.path)}</span></span>`;
    return `<li class="sources-nested-item">${target}<span class="sources-nested-meta">${kindTag}<span class="sources-count">${escapeHtml(status)}</span></span></li>`;
  }).join("");
  return `
    <section class="sources-panel" data-section="nested-repositories">
      <details class="sources-group" data-list="nested-repositories" open>
        <summary><span class="sources-group-name">Nested repositories</span><span class="sources-count">${repos.length.toLocaleString("en-US")}</span></summary>
        <ul class="sources-list sources-nested-list">${rows}</ul>
      </details>
    </section>`;
}

function renderUse(facts: SourcesFacts): string {
  const used = facts.mostUsed.map(entry =>
    `<li>${fileButton(entry.path)}<span class="sources-count">${plural(entry.users, "user")} · ${entry.symbolsUsed}/${entry.symbols}</span></li>`).join("");
  const using = facts.mostUsing.map(entry =>
    `<li>${fileButton(entry.path)}<span class="sources-count">${plural(entry.uses, "use")}</span></li>`).join("");
  return `
    <section class="sources-panel" data-section="use">
      <h2><span class="sources-title">Most used</span></h2>
      <ol class="sources-list">${used || '<li class="sources-empty">0</li>'}</ol>
      <details class="sources-group" data-list="most-using">
        <summary><span class="sources-group-name">Uses the most</span><span class="sources-count">${facts.mostUsing.length.toLocaleString()}</span></summary>
        <ol class="sources-list">${using || '<li class="sources-empty">0</li>'}</ol>
      </details>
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
        <summary><span class="sources-group-name">${escapeHtml(root)}</span><span class="sources-count">${files.length.toLocaleString()}</span></summary>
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
function reachFromWords(reachFrom: PathDestination, rootName: string): string {
  return reachFrom.kind === "file" ? reachFrom.nodeId : displayDirectoryName(reachFrom.directory, rootName);
}

/** The line that would declare the chosen start in `.live-documentation.config.json`. */
function declarationOf(reachFrom: PathDestination): string {
  const pattern = reachFrom.kind === "file" ? reachFrom.nodeId : reachFrom.directory ? `${reachFrom.directory}/**` : "**";
  return `"entryPoints": [${JSON.stringify(pattern)}]`;
}

function renderEntries(config: SourcesViewConfig, rootName: string): string {
  const { reach } = config.facts;
  const others = config.facts.shape.files - reach.starts.length;
  const status = reach.from === "entries"
    ? `${plural(reach.starts.length, "entry point")} → ${reach.reached.length.toLocaleString()} / ${others.toLocaleString()}`
    : `${escapeHtml(reachFromWords(config.reachFrom!, rootName))} → ${reach.reached.length.toLocaleString()} / ${others.toLocaleString()}`;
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
      ${reach.from === "entries" ? (groups || '<p class="sources-empty">0</p>') : ""}
    </section>`;
}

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

function renderUnreachable(config: SourcesViewConfig, rootName: string): string {
  const { reach } = config.facts;
  const title = reach.from === "entries" ? "Unreachable" : `Unreachable · ${escapeHtml(reachFromWords(config.reachFrom!, rootName))}`;
  const testsOnly = reach.from === "entries"
    ? `
      <h3><span class="sources-title">Tests only</span><span class="sources-count">${reach.testsOnly.length.toLocaleString()}</span></h3>
      <div class="sources-files" data-list="tests-only">${reach.testsOnly.length ? renderFileGroup(reach.testsOnly, false) : '<p class="sources-empty">0</p>'}</div>`
    : "";
  return `
    <section class="sources-panel" data-section="unreachable">
      <h2><span class="sources-title">${title}</span><span class="sources-count">${reach.unreachable.length.toLocaleString()}</span></h2>
      <div class="sources-files" data-list="unreachable">${reach.unreachable.length ? renderFileGroup(reach.unreachable, false) : '<p class="sources-empty">0</p>'}</div>
      ${testsOnly}
    </section>`;
}

function renderGroups(config: SourcesViewConfig): string {
  const { facts, webglAvailable = true } = config;
  const { groups, alone } = facts.groups;
  const grouped = facts.shape.files - alone.length;
  const groupPicture = webglAvailable ? "room" : "cards";
  const rows = groups.map(group =>
    `<li>${mapLink(config, "sources-seed", writePlainAddress({ file: group.seed }, groupPicture), group.seed)}<span class="sources-count">${plural(group.size, "file")}</span></li>`).join("");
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
      <p class="sources-status" data-row="groups">${plural(grouped, "file")} · ${plural(groups.length, "group")} · ${alone.length.toLocaleString()} alone</p>
      ${rows ? `<ol class="sources-list" data-list="groups">${rows}</ol>` : ""}
      ${lone}
    </section>`;
}

/** What stands in lists that are still closed, each written once somebody opens it. */
type Later = Map<string, () => string>;
/**
 * From so many names on a closed list is written when it is opened. In a system of 12,000 files they were 767,000 elements, for
 * which the page stood still for four seconds and stayed slow ever after (measured January 1, 2027). Below that all of it is
 * there at once, so that the browser's own search finds it: this repository's 29,000 elements cost a quarter of a second.
 */
const LATER_FROM = 10_000;
/** A list that opens: with what is in it, or with a sign where that is to be written later. */
function openable(attributes: string, summary: string, inside: () => string, later: Later | null): string {
  if (!later) return `<details ${attributes}><summary>${summary}</summary>${inside()}</details>`;
  const key = String(later.size);
  later.set(key, inside);
  return `<details ${attributes} data-later="${key}"><summary>${summary}</summary></details>`;
}

function renderSymbolFile(entry: SymbolsOfFile, later: Later | null): string {
  return openable(`class="sources-group" data-file="${escapeHtml(entry.path)}"`, `${fileButton(entry.path)}<span class="sources-count">${entry.symbols.length.toLocaleString()}</span>`,
    () => `<ul class="sources-symbols">${entry.symbols.map(symbol => `<li><code>${escapeHtml(symbol.name)}</code><span class="sources-kind">${escapeHtml(symbol.kind)}</span></li>`).join("")}</ul>`, later);
}

/** The files of a class under their first directory, so that a bundle of hundreds of files is a few groups at rest. */
function renderSymbolClass(classes: readonly SymbolsOfFile[], rootName: string, later: Later | null): string {
  if (classes.length === 0) return '<p class="sources-empty">0</p>';
  const byDirectory = new Map<string, SymbolsOfFile[]>();
  for (const entry of classes) {
    const directory = entry.path.includes("/") ? entry.path.slice(0, entry.path.indexOf("/")) : "";
    const group = byDirectory.get(directory) ?? [];
    group.push(entry);
    byDirectory.set(directory, group);
  }
  return [...byDirectory.entries()].map(([directory, group]) => openable(`class="sources-group sources-group--directory" data-directory="${escapeHtml(directory)}"`,
    `<span class="sources-directory-name">${escapeHtml(displayDirectoryName(directory, rootName))}</span><span class="sources-count">${symbolCount(group).toLocaleString()} · ${plural(group.length, "file")}</span>`,
    () => group.map(entry => renderSymbolFile(entry, later)).join(""), later)).join("");
}

function renderSymbols(facts: SourcesFacts, rootName: string, later: Later | null): string {
  const unreferenced = symbolCount(facts.symbolsUnreferenced);
  const testsOnly = symbolCount(facts.symbolsTestsOnly);
  return `
    <section class="sources-panel" data-section="symbols">
      <h2><span class="sources-title">Unreferenced symbols</span><span class="sources-count">${unreferenced.toLocaleString()} · ${plural(facts.symbolsUnreferenced.length, "file")}</span></h2>
      <details class="sources-group" data-list="unreferenced-symbols">
        <summary><span class="sources-group-name">By folder</span><span class="sources-count">${unreferenced.toLocaleString()}</span></summary>
        ${renderSymbolClass(facts.symbolsUnreferenced, rootName, later)}
      </details>
      <details class="sources-group" data-list="tests-only-symbols">
        <summary><span class="sources-group-name">Tests-only symbols</span><span class="sources-count">${testsOnly.toLocaleString()} · ${plural(facts.symbolsTestsOnly.length, "file")}</span></summary>
        ${renderSymbolClass(facts.symbolsTestsOnly, rootName, later)}
      </details>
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
      <p class="sources-empty">0</p>
    </section>`;
  }
  const children = (bundledDocs.tree.children ?? []).map(child => renderBundledTreeNode(child, 0)).join("");
  return `
    <section class="sources-panel" data-section="related">
      <h2><span class="sources-title">Related documentation</span><span class="sources-count">${bundledDocs.count.toLocaleString()}</span></h2>
      <details class="sources-group" data-list="related-tree">
        <summary><span class="sources-group-name">Browse files</span><span class="sources-count">${bundledDocs.count.toLocaleString()}</span></summary>
        <div class="bundled-tree-container">${children}</div>
      </details>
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
          <button id="copy-facts-agent-btn" type="button" class="action-btn ghost">Copy for agent</button>
          <span id="copy-facts-agent-status" class="sources-copy-status" aria-live="polite"></span>
        </div>
      </div>
    </section>`;
}

/** The start a search hit names: a file, a symbol's file, or a directory. */
function startOfHit(hit: SearchHit): PathDestination {
  return hit.kind === "directory" ? { kind: "directory", directory: hit.directory } : { kind: "file", nodeId: hit.node.id };
}

/** Tracks the single bottom-fade scroll observer per Knowledge Center container, bound to its scrolling `.sources-body`. */
const overlayScrollFades = new WeakMap<HTMLElement, { scroller: HTMLElement | null; sync: () => void; observer: ResizeObserver | null }>();

function wireOverlayScrollFade(container: HTMLElement): void {
  const body = container.querySelector<HTMLElement>(".sources-body") ?? container;
  let state = overlayScrollFades.get(container);
  if (!state) {
    const entry: { scroller: HTMLElement | null; sync: () => void; observer: ResizeObserver | null } = {
      scroller: null,
      sync: () => {
        const host = container.parentElement;
        const scroller = entry.scroller;
        if (!host || !scroller) return;
        host.toggleAttribute("data-can-scroll-down", scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop > 2);
      },
      observer: null
    };
    entry.observer = typeof ResizeObserver === "function" ? new ResizeObserver(entry.sync) : null;
    state = entry;
    overlayScrollFades.set(container, state);
    container.addEventListener("toggle", state.sync, { capture: true });
  }
  if (state.scroller !== body) {
    state.scroller?.removeEventListener("scroll", state.sync);
    state.scroller = body;
    body.addEventListener("scroll", state.sync, { passive: true });
  }
  if (state.observer) {
    state.observer.disconnect();
    state.observer.observe(container);
    state.observer.observe(body);
    // Because `.sources-body` is the scrollport, its own box height stops at the drawer cap while panels grow/shrink inside it.
    for (const child of body.children) state.observer.observe(child);
  }
  state.sync();
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(state.sync);
}

/** Render the Knowledge Center overlay panel into its container and wire its press-only doors and stop filters. */
export function renderSourcesView(config: SourcesViewConfig): void {
  const { facts, onFocusNode, onDownload, onDownloadFacts, bundledDocs, onViewBundledDoc } = config;
  const container = requireElement<HTMLDivElement>("sources-container");
  const rootName = config.rootName ?? activeRootName();
  let selectedStop: StopReasonCode | null = config.activeStopReason ?? null;
  let stopShownLimit = STOP_PAGE_SIZE;

  const later: Later | null = symbolCount(facts.symbolsUnreferenced) + symbolCount(facts.symbolsTestsOnly) > LATER_FROM ? new Map() : null;

  const wireFileButtons = (root: ParentNode): void => {
    root.querySelectorAll<HTMLButtonElement>(".sources-file").forEach(button => {
      button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        const nodeId = button.dataset.nodeId;
        if (nodeId) onFocusNode(nodeId);
      });
    });
  };

  const copyLine = (line: string, status: HTMLElement | null): void => {
    void writeClipboard(line).then(written => {
      if (status) status.textContent = written ? "Copied" : "Select the line and copy it";
    });
  };

  const renderStopsInto = (): void => {
    const existing = container.querySelector<HTMLElement>('[data-section="stops"]');
    if (!existing) return;
    const wrapper = document.createElement("div");
    wrapper.innerHTML = renderReadingStops(facts.stops, selectedStop, stopShownLimit);
    const fresh = wrapper.firstElementChild as HTMLElement | null;
    if (!fresh) return;
    existing.replaceWith(fresh);
    wireStopsSection(fresh);
    wireOverlayScrollFade(container);
  };

  const wireStopsSection = (section: HTMLElement): void => {
    wireFileButtons(section);
    section.querySelectorAll<HTMLButtonElement>(".sources-stop-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        const reason = chip.dataset.stopReason as StopReasonCode | undefined;
        if (!reason) return;
        selectedStop = selectedStop === reason ? null : reason;
        stopShownLimit = STOP_PAGE_SIZE;
        config.onSelectStopReason?.(selectedStop);
        renderStopsInto();
        container.querySelector<HTMLButtonElement>(`.sources-stop-chip[data-stop-reason="${reason}"]`)?.focus();
      });
    });
    section.querySelector<HTMLButtonElement>("[data-stop-clear]")?.addEventListener("click", () => {
      selectedStop = null;
      stopShownLimit = STOP_PAGE_SIZE;
      config.onSelectStopReason?.(null);
      renderStopsInto();
    });
    section.querySelector<HTMLButtonElement>("[data-stop-more]")?.addEventListener("click", () => {
      stopShownLimit += STOP_PAGE_SIZE;
      renderStopsInto();
    });
    section.querySelector<HTMLButtonElement>("#copy-stops-agent-btn")?.addEventListener("click", () => {
      copyLine(
        formatAgentQuotedData("reading-stops", facts.stops),
        section.querySelector<HTMLElement>("#copy-stops-agent-status")
      );
    });
  };

  const scopeBadge = config.momentLabel
    ? `<span class="sources-scope-badge sources-scope-badge--moment">${escapeHtml(config.momentLabel)}</span><span class="sources-scope-badge">Today</span>`
    : '<span class="sources-scope-badge">Today</span>';
  const walkthroughs = resolveStaticWalkthroughs({
    blankScannerHref: config.blankScannerHref,
    scannedInPage: config.scannedInPage,
    readOnlyShare: typeof document !== "undefined" && document.body?.dataset.readOnlyShare === "true",
    locationHref: typeof window !== "undefined" ? window.location.href : undefined,
    rootName,
    hasSampleStarts: facts.reach.starts.some(start => start.sample !== undefined),
    explicit: config.walkthroughs
  });

  container.innerHTML = `
    <div class="sources-header">
      <div class="sources-header-title">
        <h1>Knowledge Center</h1>
        <span class="sources-root-badge" title="${escapeHtml(rootName)}">${escapeHtml(rootName)}</span>
        ${scopeBadge}
      </div>
      <button type="button" id="sources-close-btn" class="sources-close-btn" aria-label="Close Knowledge Center" title="Close Knowledge Center">&times;</button>
    </div>
    <div class="sources-body">
      ${renderStories(config.stories ?? [])}
      ${renderWalkthroughsSection(walkthroughs)}
      ${renderBlankCopyCard(config.blankScannerHref, config.scannedInPage)}
      ${renderShape(config, rootName)}
      ${renderMissing(config)}
      ${renderReadingStops(facts.stops, selectedStop, stopShownLimit)}
      ${renderNestedRepositories(config, rootName)}
      ${renderUse(facts)}
      ${renderEntries(config, rootName)}
      ${renderUnreachable(config, rootName)}
      ${renderGroups(config)}
      ${renderSymbols(facts, rootName, later)}
      ${renderRelated(bundledDocs)}
      ${renderExport(facts, bundledDocs)}
    </div>
  `;

  container.querySelector<HTMLButtonElement>("#sources-close-btn")?.addEventListener("click", () => {
    config.onClose?.();
  });
  wireOverlayScrollFade(container);
  for (const list of later ? container.querySelectorAll<HTMLElement>('[data-section="symbols"]') : []) list.addEventListener("toggle", ({ target }) => {
    if (!(target instanceof HTMLDetailsElement) || !target.open || target.dataset.later === undefined) return;
    const inside = later!.get(target.dataset.later), part = document.createElement("template");
    delete target.dataset.later;
    part.innerHTML = inside?.() ?? "";
    wireFileButtons(part.content);
    target.append(part.content);
  }, { capture: true });

  const stopsSection = container.querySelector<HTMLElement>('[data-section="stops"]');
  if (stopsSection) wireStopsSection(stopsSection);

  container.querySelectorAll<HTMLButtonElement>("button[data-story]").forEach(button => {
    button.addEventListener("click", () => config.onStory?.(Number(button.dataset.story)));
  });
  container.querySelectorAll<HTMLButtonElement>("button[data-visit]").forEach(button => {
    button.addEventListener("click", () => config.onLocalVisit?.(button.dataset.visit!));
  });
  container.querySelectorAll<HTMLButtonElement>("button[data-open-directory]").forEach(button => {
    button.addEventListener("click", () => config.onOpenDirectory?.(button.dataset.openDirectory!));
  });
  // Wire remaining file buttons outside the stops section (which wireStopsSection already bound).
  container.querySelectorAll<HTMLElement>(".sources-panel:not([data-section='stops'])").forEach(wireFileButtons);

  // The "Reachable from" field: a search over the bundle; a choice walks from it, the clear goes back to the entry points.
  const field = createSearchField({
    input: container.querySelector<HTMLInputElement>("#sources-reach-from")!,
    results: container.querySelector<HTMLElement>("#sources-reach-results")!,
    scope: () => ({ index: config.search }),
    onChoose: hit => config.onReachFrom(startOfHit(hit)),
    rootName
  });
  field.show(config.reachFrom ? reachFromWords(config.reachFrom, rootName) : "");
  container.querySelector<HTMLButtonElement>("#sources-reach-clear")?.addEventListener("click", () => config.onReachFrom(null));

  container.querySelector<HTMLButtonElement>("#sources-declare-copy")?.addEventListener("click", () => {
    copyLine(container.querySelector<HTMLElement>(".sources-declare-line")?.textContent ?? "", container.querySelector<HTMLElement>(".sources-declare-status"));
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
