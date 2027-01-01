/**
 * Entry point and state coordinator for the Explorer client: loads or hydrates
 * a bundle, mounts the Local Map, World Map, and Knowledge Sources views, and
 * routes shared selection, pinning, pathfinding, history, and persistence.
 *
 * Enforces same-origin bundle and history loading, keeps reader inspection
 * separate from map pins, and skips side effects when bundled into the scanning
 * web worker where `document` does not exist.
 */

import {
  addressOfRow,
  formatAddress,
  formatHeld,
  formatReference,
  isReference,
  parseAddress,
  parseReference,
  resolveAddress,
  type Address,
  type AddressGround,
  type BoardKind,
  type Held,
  type Reference
} from "@live-documentation/engine/live-docs/address";
import { lintBoard, parseBoard } from "@live-documentation/engine/live-docs/board";
import { deriveBoardGraph, type WireLine } from "@live-documentation/engine/live-docs/boardGraph";
import type { HistoryHead } from "@live-documentation/engine/live-docs/history/format";
import { commitAt, commitCount, timelineOfReader } from "@live-documentation/engine/live-docs/history/sequence";
import { filesWithGaps, notReadWords } from "@live-documentation/engine/live-docs/pathfind";
import type { StopReasonCode } from "@live-documentation/engine/live-docs/stops";
import type { ToldStory } from "@live-documentation/engine/live-docs/story";
import { openHistoryPack, type ByteRangeSource, type HistoryPackReader } from "@live-documentation/stored-form/history";

import { explorerGraphOf } from "../shared/graph";
import type { BundledHistory, StaticExplorerData } from "../shared/staticExplorerData";
import type { ExplorerGraphPayload, ExplorerNodePayload, ExplorerSymbolBinding } from "../shared/types";
import { announce } from "./announce";
import { inferDefaultEntryNodeId } from "./bootstrap";
import { landingOf } from "./bootstrap/landing";
import { showCopied, writeClipboard } from "./copy/clipboard";
import { installCopyByKeyboard } from "./copy/keyboard";
import { copyCommands, type CopySubject } from "./copy/subject";
import { createDetailPanel, type DetailPanelAction } from "./detailPanel";
import { applyMarbles, applyPalette, focusQuietly, giveFocus, giveQuietFocus, requireElement, setActiveView as standActiveView, setKnowledgeCenterOverlay, settleViews, syncDetailDrawerState } from "./dom";
import { downloadDocs, downloadFactsJson, type DownloadBundleType, type DownloadFormat } from "./download";
import { attachGlobalErrorHandler, ExplorerRefusal, OPENED_AS_FILE, reportFatalExplorerError } from "./errors";
import { buildDocCoverageMap, buildTestCoverageMap, isDocumentArchetypeLike, projectRelatedDocuments, relatedDocNodeId, resolveLinkEndpoint, getInputById, withRelatedDocuments } from "./graph-helpers";
import { historicalDirectories } from "./history/file-identity";
import { createHistoryControl, historicalFiles, historicalNodeAt } from "./history/history-control";
import type { HistoryMoment } from "./history/moment";
import { momentGround, todayGround, type PathGround } from "./history/moment-paths";
import { blobByteRangeSource, httpRangeByteRangeSource } from "./history/sources";
import { createGamepadController } from "./input/gamepad";
import { applyLayoutSettings, layoutSettingsOf } from "./layout-presets";
import { missingOnMap, withMissing } from "./missing-files";
import { activePalette, whenPaletteChanges } from "./palette";
import { createArrivalBar, type ArrivalNoticeState } from "./panels/arrival-bar";
import { createFrame, FRAME_KEY_ICON, type Frame } from "./panels/frame";
import type { CrumbSubject } from "./panels/frame-crumbs";
import { CHANGED_ICON, CONNECTIONS_ICON, FLOW_ICON, FROM_ABOVE_ICON, iconButton, MOON_ICON, SHARE_ICON, SOUND_ICON, STRUCTURE_ICON, TELL_ICON, TURN_LEFT_ICON, TURN_RIGHT_ICON } from "./panels/icon-button";
import { createItemMenu, type ItemCommand } from "./panels/item-menu";
import { isEditableKeyboardTarget, localMapHelpHtml, sceneHelpHtml } from "./panels/map-help";
import { createNameLine, type Named, type NameLine } from "./panels/name-line";
import { createPinTray, shouldShowPinTray, type PinTrayCompareCandidate } from "./panels/pin-tray";
import { installMapPrinting } from "./panels/print-map";
import { createSharePopover } from "./panels/share-popover";
import { createSmallPanel, folderOf, sayName, type PanelSubject, type SmallPanel } from "./panels/small-panel";
import { SHOW_UNSUPPORTED_FILES, sourcesFacts } from "./panels/sources-facts";
import { mountHostedBlankCopyBar, renderSourcesView, resolveBlankScannerHref } from "./panels/sources-view";
import { drawLegend, watchLocalKinds } from "./panels/spatial-legend";
import { statsLineOf, statsLineParts } from "./panels/stats-line";
import { createStoryTeller, thingOfStep, type StoryPlace, type StoryTeller } from "./panels/story";
import { initTuningPanel, withholdFirstCommitOrder, withholdThreeDLayout } from "./panels/tuning";
import { takeTuning } from "./panels/tuning-changes";
import { adjacencyOf, findPath, reachOf, referencesAgainstPath, type Adjacency, type PathfindResult, type PathHop, type Reach } from "./pathfind";
import {
  getDefaultFilters,
  getDefaultTuning,
  readPersistedUi,
  applyPersistedUi,
  readPersistedNav,
  createPersistUiScheduler,
  createPersistNavScheduler
} from "./persistence";
import { beginLocalNavigation, canGoBack, canGoForward, commitUrl, usesLocalNavigation, historyAddress, joinRestOfTask, onHistoryChange, rememberHistoryEntry, startHistory, stepWithinPlace } from "./persistence/history";
import {
  FILE_KINDS,
  LINK_FORMAT,
  packLink,
  readLinkText,
  type FileKind,
  type Format4Payload,
  type LinkAsk,
  type LinkLook,
  type LinkStart,
  type LinkStory,
  type LinkOpening
} from "./persistence/link-format";
import {
  resolveLink,
  type LinkField,
  type LinkGround,
  type LinkResolutionResult,
  type PathEnd,
  type ReferenceLookup,
  type ResolvedLink
} from "./persistence/link-resolve";
import { persistedNavKey, type PersistedNavV1 } from "./persistence/local-storage";
import { createOwnSettings, sharedDisplayChanges } from "./persistence/own-settings";
import { placeOf } from "./persistence/place";
import { readPlainAddress } from "./persistence/plain-address";
import { beyondCode, extractCompressedFromInput, isShareableWebSurface, mergeExplorerSearchParams, readLocationParam, type LocationQueryLike } from "./persistence/view-code";
import { renderDocumentText } from "./reader-document";
import { referenceIndex, referenceKey, referenceOfLine, referenceRowName, resolveReferenceLine } from "./reference";
import { displayDirectoryName, rootDisplayName } from "./root-name";
import { readSceneAddress } from "./scene/address";
import { graphicsPanel } from "./scene/graphics-panel";
import { sceneInExplorer, type InExplorer, type Planting } from "./scene/in-explorer";
import { sceneLegendRows } from "./scene/legend";
import type { Asked } from "./scene/page";
import type { SceneData } from "./scene/payload";
import { searchIndexOf, type SearchHit } from "./search/graph-search";
import { createSearchBar, type SearchWords } from "./search/search-bar";
import { hydrateEstate, readEmbeddedHistory, readEmbeddedScans } from "./stored-scan";
import {
  CONNECTION_SURFACES,
  fileAllowedByFilters,
  isShowConnectionsEnabled,
  type ArrivalState,
  type CompareState,
  type ConnectionSurface,
  type DiscoveryTarget,
  type ExplorerFilters,
  type ExplorerState,
  type InspectionTarget,
  type LocalMapPerspective,
  type PathDestination,
  type ShowConnectionsMap,
  type SpatialLayout,
  type ViewName
} from "./types";
import { markShape, type DoorMark } from "./views/doorMark";
import { canExpandConnected, isCommunityShellId } from "./views/forceGraphScope";
import { createForceGraphView, formatDoorTooltipParts, type WorldDoorExitTarget } from "./views/forceGraphView";
import { HandTurn } from "./views/handTurn";
import {
  describeHeld,
  drawnFrom,
  heldOfPress,
  hold,
  holdFile,
  openFolder,
  isBoardHeld,
  newestOf,
  NOTHING_HELD,
  othersReleasedWords,
  pressRow,
  promote,
  release,
  releaseFile,
  releaseFolder,
  releaseOthers,
  subjectAfterRelease,
  type HeldList,
  type OthersReleased,
  type OthersStrength
} from "./views/held-list";
import { createLocalView } from "./views/localView";
import { under } from "./views/localView/directory-state";
import { effectiveReads, isMirrored } from "./views/localView/reading-direction";
import { BACKWARD_STRENGTHS, backwardStrength, type BackwardStrength } from "./views/localView/returning-connections";
import type { ComparisonHandle, ShowComparison } from "./views/localView/row-comparison";
import { findComparablePairs, resolveComparisonFromAsk } from "./views/localView/row-comparison-model";
import { isUnder, sheetFile, sheetKey, sheetSymbol } from "./views/localView/sheets";
import { nameHere } from "./views/localView/thing-renderer";
import type { LocalExplorationFrame } from "./views/localView/types";
import { EVERYTHING, type FloorSeen, type FloorView } from "./views/passage";
import { createPassage, type Inside } from "./views/passageStage";
import { animatePerspective, captureLocalScene, holdPerspective } from "./views/perspectiveTransition";
import { addPin, EMPTY_PIN_SET, INTERNAL_SYMBOL, isSymbolPinned, type PinSet } from "./views/pin-state";
import type { ChamberShape } from "./views/roomLight";
import { birthSteps } from "./views/scanGrowth";
import { createScanGrowthPlay } from "./views/scanGrowthPlay";
import { LOST_GRACE_MS, perspectiveRemembered, perspectiveShown, WEBGL_LOST, WEBGL_REFUSED, webglKnown, webglOffered, whenIdle } from "./views/webgl-support";
import { countPinsByPiece, createWorldMapView, heldFiles, resolveWorldThingEntry, type OpenedDoor, type OpenedThing, type WorldMapUrlState, type WorldSlice } from "./views/worldMap";
import { readStoredWorldTheme, shownWorldTheme, syncWorldSky, type BoardLight } from "./views/worldMap/controller";
import { mountAddFolderLot } from "./views/worldMap/empty-board";
import { buildWorldModel, focusHeld, ghostDoorId, heldFocus, offersDoorId, onThisBoard, usesDoorId, type WorldFocus, type WorldModel } from "./views/worldMap/model";
import { resolveWindowExit, type WindowExitSelection } from "./views/worldMap/way-down";

// The scanning page's scan runs in a worker made from the page's own script, which holds this module too and has no
// document (`scan-worker.ts`, 2026-12-04): there this module only declares.
if (typeof document !== "undefined") attachGlobalErrorHandler();

/** What one leaves the Local Map by: its building, and a door of it with the place of the pin that serves that. */
type Leaving = { inside: Inside; building: string | undefined; doorKey?: string; contact: { x: number; y: number; radius: number } | null } | null;

/** A saved board remembers moves. A temporary board keeps moves in its own view. */
interface MountExplorerOptions {
  boardStorageKey: string | null;
  /** Only a hosted bundle restores a place and may need history ready before the first view. */
  hosted?: { key: string; saved: PersistedNavV1 | null; history?: HistoryPackReader };
  /** Optional random-access source for an embedded or locally attached `history.fpk` companion. */
  historySource?: ByteRangeSource;
  /** Reads the one scene that the page carries prepared; the page then opens on it. */
  scene?: () => Promise<unknown>;
  /** Optional sanitized display basename for the scanned folder (supplied by single-file scanner sessions). */
  folderName?: string;
  /** True when an embedded single-folder copy carries a synthesized 1-piece board rather than an authored board. */
  synthesizedLoneBoard?: boolean;
  /** Who reads a folder that somebody puts on the board of the one scene, and how that scene begins where one has just come. */
  planting?: Planting;
}

if (typeof document !== "undefined" && document.body?.dataset.scannerPage !== "true") {
  void bootstrapExplorer();
}

/** Result of reading the current page address (packed `?s=`/`#s=` or plain `?view=&node=&dir=`). */
type PageLinkRead =
  | { kind: "none" }
  | { kind: "ok"; payload: Format4Payload; droppedSettings: string[]; fromPacked: boolean }
  | { kind: "refused"; line: string };

/** Reads the page address through one path: packed `?s=`/`#s=` first, else plain query/hash keys. */
function readPageLink(location: LocationQueryLike = historyAddress()): PageLinkRead {
  const packed = readLocationParam(location, "s");
  if (packed !== null && packed.length > 0) {
    const reading = readLinkText(packed);
    if (!reading.ok) return { kind: "refused", line: reading.line };
    return { kind: "ok", payload: reading.payload, droppedSettings: reading.droppedSettings, fromPacked: true };
  }
  const plain = readPlainAddress(location.search, location.hash);
  if (plain) return { kind: "ok", payload: plain, droppedSettings: [], fromPacked: false };
  return { kind: "none" };
}

/** File and folder paths a link names that may require history lookup if absent from today's scan. */
function linkPastCandidatePaths(payload: Format4Payload): { files: string[]; folders: string[]; commit: boolean } {
  const files: string[] = [];
  const folders: string[] = [];
  const collect = (text: string | undefined): void => {
    if (!text || text.includes(" -> ")) return;
    const parsed = parseAddress(text);
    if (!parsed.ok) return;
    if (parsed.value.kind === "file" || parsed.value.kind === "row" || parsed.value.kind === "internals") {
      files.push(parsed.value.path);
    } else if (parsed.value.kind === "folder") {
      folders.push(parsed.value.path);
    }
  };
  const { ask, look } = payload;
  collect(ask.subject);
  for (const h of ask.held ?? []) collect(h);
  collect(ask.to);
  if (ask.at) collect(ask.at.address);
  if (ask.read && ask.read.as !== "document") collect(ask.read.of);
  collect(ask.found);
  collect(ask.reachFrom);
  if (ask.story && "path" in ask.story) ask.story.path.forEach(collect);
  for (const { of } of ask.open ?? []) collect(of);
  for (const f of look?.popped ?? []) collect(f);
  return { files, folders, commit: ask.when !== undefined };
}

/** Whether a bundle's files contain any path under `folder`. */
function todayHasFolder(files: Readonly<Record<string, unknown>>, folder: string): boolean {
  const prefix = folder === "" ? "" : `${folder}/`;
  return Object.keys(files).some(path => path.startsWith(prefix));
}

/**
 * Opens the scanner's bundle at the supplied address, or fresh when opened from disk.
 * Returns a teardown callback that detaches lifecycle listeners, timers, popovers, and mounted views.
 */
export function mountExplorerBundle(bundle: StaticExplorerData, options: MountExplorerOptions): () => void {
  try {
    const initialRead = readPageLink(historyAddress());
    document.getElementById("explorer-loading")?.remove();
    document.getElementById("explorer-refusal")?.remove();
    return startExplorer(bundle, initialRead, options);
  } catch (error) {
    document.getElementById("explorer-loading")?.remove();
    reportFatalExplorerError(error);
    return () => {};
  }
}

/**
 * Bootstrap the explorer from the bundle the static builder wrote.
 */
async function bootstrapExplorer(): Promise<void> {
  try {
    const { bundle, synthesizedLoneBoard } = await loadExplorerData();
    // An address can point to a sample through ?data=. Use the same place as a direct visit to it.
    const dataPath = dataUrl().pathname;
    const key = persistedNavKey(dataPath);
    const saved = readPersistedNav(key);
    const initialRead = readPageLink(window.location);
    const embeddedHistory = readEmbeddedHistory(document);
    const effectiveBundle = embeddedHistory && embeddedHistory.head && !bundle.history
      ? { ...bundle, history: { file: "embedded:history.fpk", head: embeddedHistory.head, embedded: true as const } }
      : bundle;
    let needsHistory = false;
    if (effectiveBundle.history && initialRead.kind === "ok") {
      const candidates = linkPastCandidatePaths(initialRead.payload);
      needsHistory = candidates.commit
        || candidates.files.some(path => !Object.hasOwn(effectiveBundle.graph.files, path))
        || candidates.folders.some(folder => !todayHasFolder(effectiveBundle.graph.files, folder));
    }
    let history: HistoryPackReader | undefined;
    if (needsHistory && effectiveBundle.history) {
      history = embeddedHistory
        ? await openHistoryFromSource(embeddedHistory.source, effectiveBundle.history.file)
        : await loadHistory(effectiveBundle.history.file);
      await history.ensureAllShapeChunks();
    }
    // The loading sign goes before the first view draws, or before a refusal takes its place.
    document.getElementById("explorer-loading")?.remove();
    startExplorer(effectiveBundle, initialRead, {
      hosted: { key, saved, history },
      historySource: embeddedHistory?.source,
      boardStorageKey: bundle.board ? `live-docs.world.${JSON.stringify([dataPath, bundle.board.path])}` : null,
      ...(synthesizedLoneBoard ? { synthesizedLoneBoard: true } : {})
    });
  } catch (error) {
    document.getElementById("explorer-loading")?.remove();
    reportFatalExplorerError(error);
  }
}

/** Where the bundle's data is read from: the path named by `?data=`, or `explorer-data.json` beside the page. */
function dataUrl(): URL {
  return onOwnSite(new URLSearchParams(window.location.search).get("data") ?? "./explorer-data.json", window.location.href);
}

/**
 * A path resolved against a base, refused unless it lies on the page's own site: no address and no bundle can make the
 * page read from anywhere else. The page's Content-Security-Policy refuses the same, and this says why in words.
 */
function onOwnSite(path: string, base: string | URL): URL {
  const url = new URL(path, base);
  if (url.origin !== window.location.origin) {
    throw new ExplorerRefusal(`The Explorer reads only from its own site, and ${url.origin} is not it.`);
  }
  return url;
}

/** Opens and validates a binary `history.fpk` pack from any random-access `ByteRangeSource`. */
async function openHistoryFromSource(source: ByteRangeSource, label: string): Promise<HistoryPackReader> {
  const opened = await openHistoryPack(source);
  if (!opened.ok) {
    throw new ExplorerRefusal(`${label}: ${opened.reason}`);
  }
  return opened.value;
}

/** Opens the binary `history.fpk` companion the bundle names, which lies beside its data on the same origin. */
async function loadHistory(file: string): Promise<HistoryPackReader> {
  const url = onOwnSite(file, dataUrl());
  return openHistoryFromSource(httpRangeByteRangeSource(url), url.pathname);
}

/**
 * Loads the bundle: from an embedded stored scan when present, or from the path named by `?data=` on the page's own
 * site, or from `explorer-data.json` beside the page.
 */
async function loadExplorerData(): Promise<{ bundle: StaticExplorerData; synthesizedLoneBoard: boolean }> {
  const embedded = readEmbeddedScans(document);
  if (embedded) {
    const { bundle } = await hydrateEstate(embedded.scans);
    return {
      bundle: {
        ...bundle,
        ...(embedded.meta.board ? { board: embedded.meta.board } : {}),
        ...(embedded.meta.sampleRoots ? { sampleRoots: embedded.meta.sampleRoots } : {}),
        ...(embedded.meta.folderName && embedded.scans.length === 1 ? { folderName: embedded.meta.folderName } : {})
      },
      synthesizedLoneBoard: embedded.scans.length === 1 && !embedded.meta.board
    };
  }
  // A browser lets a page opened as a file read nothing beside it, so the data cannot load: say so, not "Loading..." forever.
  if (window.location.protocol === "file:") {
    throw new ExplorerRefusal(OPENED_AS_FILE);
  }
  const url = dataUrl();
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new ExplorerRefusal(
      `No explorer data at ${url.pathname} (${response.status}). Build a static bundle first with \`npm run live-documentation:visualize\`.`
    );
  }
  const bundle = (await response.json()) as Partial<StaticExplorerData>;
  if (!bundle.graph || typeof bundle.graph.files !== "object") {
    throw new ExplorerRefusal(`${url.pathname} is not an Explorer bundle: it holds no graph.`);
  }
  return { bundle: bundle as StaticExplorerData, synthesizedLoneBoard: false };
}

/** Absent/ambiguous raw link parts kept beside live state so page reload and Share can carry them unless omitted. */
interface ArrivalForward {
  subject?: string;
  held: string[];
  slice?: { of: string[]; show: WorldSlice["show"] };
  to?: string;
  via?: string;
  at?: { step: number; address: string };
  compare?: { rows: [string, string]; with: string; front: 0 | 1 };
  read?: { of: string; as?: "document"; section?: string };
  missingReadSection?: { docPath: string; section: string };
  found?: string;
  reachFrom?: string;
  when?: string;
  open: LinkOpening[];
  popped: string[];
}

const SCAN_TAG_PATTERN = /^[0-9a-f]{8}$/u;
const COMMIT_HEX_PATTERN = /^[0-9a-f]{7,64}$/u;
/** A room that takes longer than this to draw once is not led through (the measure by which 3D is called slow, `DrawDelay`). */
const SLOW_ROOM_MS = 500;
/** How long the hand rests before a room is made ready that nobody has asked for yet. */
const STILL_HAND_MS = 900;

function startExplorer(bundle: StaticExplorerData, initialRead: PageLinkRead, mountOptions: MountExplorerOptions): () => void {
  const lifecycle = new AbortController();
  const localHelpButton = document.getElementById("local-help-btn") as HTMLButtonElement | null;
  const localHelp = document.getElementById("local-help");
  let localHelpOpen = false;
  let lastLocalHelpPerspective: LocalMapPerspective | "scene" | null = null;
  /** The one scene, from the whole board to a file; and whether one sees the scene itself, not the 2D map it leads down to. */
  let scene: InExplorer | null = null;
  const inScene = (): boolean => scene !== null && scene.on && !scene.flat;
  const syncLocalHelpContent = (): void => {
    const about = inScene() ? "scene" : state.perspective;
    if (!localHelp || lastLocalHelpPerspective === about) return;
    lastLocalHelpPerspective = about;
    localHelp.innerHTML = about === "scene" ? sceneHelpHtml() : localMapHelpHtml(about);
  };
  const setLocalHelpOpen = (open: boolean, restoreFocus = false): void => {
    if (!localHelpButton || !localHelp) return;
    const next = open && (state.view === "map" || inScene()) && !knowledgeCenterOpen;
    if (next) syncLocalHelpContent();
    const wasInside = localHelp.contains(document.activeElement);
    localHelpOpen = next;
    localHelp.classList.toggle("on", next);
    localHelpButton.classList.toggle("on", next);
    localHelpButton.setAttribute("aria-expanded", String(next));
    if (!next && restoreFocus && wasInside) giveFocus(localHelpButton);
  };
  localHelpButton?.addEventListener("click", () => {
    setLocalHelpOpen(!localHelpOpen);
  }, { signal: lifecycle.signal });
  const cleanups: Array<() => void> = [];
  const graphData = explorerGraphOf(bundle.graph);
  const files = bundle.graph.files;
  const { bundledMarkdown, bundledMarkdownTree, relatedDocLinks } = bundle;
  const hasBundledDoc = (path: string): boolean => !!bundledMarkdown && Object.hasOwn(bundledMarkdown, path);

  // Related markdown, as the Knowledge Center view lists it
  const bundledDocs = bundledMarkdownTree && bundledMarkdown
    ? { tree: bundledMarkdownTree, count: Object.keys(bundledMarkdown).length }
    : undefined;

  const currentNodesById = new Map(graphData.nodes.map(node => [node.id, node]));
  // Historical selection identities and projected related documents are lookups alongside today's source files,
  // never additional nodes in today's base source graph (`currentNodesById` stays source-only).
  const nodesById = new Map(currentNodesById);
  for (const docNode of projectRelatedDocuments(graphData, relatedDocLinks).nodes) {
    if (!nodesById.has(docNode.id)) nodesById.set(docNode.id, docNode);
  }

  // The files that others name and that are not there. No list of files has them: only a held file's picture and the small panel.
  const missing = missingOnMap(files), shownNode = (id: string): ExplorerNodePayload | undefined => nodesById.get(id) ?? missing.byId.get(id);

  // Parse the bundle's board once for strict address and board-road resolution.
  const boardModel: WorldModel | null = (() => {
    if (!bundle.board) return null;
    try {
      const parsed = parseBoard(bundle.board.text);
      if (lintBoard(parsed).length > 0) return null;
      return buildWorldModel(parsed, deriveBoardGraph(parsed, bundle.graph, bundle.board.path, bundle.sampleRoots), bundle.graph);
    } catch {
      return null;
    }
  })();
  const boardDoorIds = new Set<string>();
  if (boardModel) {
    for (const road of boardModel.roads) {
      if (road.kind !== "call") continue;
      boardDoorIds.add(offersDoorId(road.to, road.door?.name ?? `from ${road.from}`));
      boardDoorIds.add(usesDoorId(road.from, road.to));
    }
    for (const piece of boardModel.pieces) {
      for (const ghost of piece.ghosts) boardDoorIds.add(ghostDoorId(piece.name, ghost.basis, ghost.label));
      for (const served of piece.doors) {
        if (served.file === undefined) boardDoorIds.add(offersDoorId(piece.name, served.name));
      }
    }
  }
  const boardNames: Partial<Record<BoardKind, ReadonlySet<string>>> | undefined = (() => {
    if (!boardModel) return undefined;
    const doors = new Set<string>();
    for (const doorId of boardDoorIds) {
      const held = focusHeld({ kind: "door", id: doorId });
      if (held && !isReference(held) && held.kind === "door") doors.add(held.name);
    }
    return {
      system: new Set(boardModel.pieces.map(piece => piece.name)),
      region: new Set(boardModel.regions.map(region => region.name)),
      token: new Set(boardModel.tokens.map(token => token.key)),
      door: doors
    };
  })();
  const scanAddressGround: AddressGround = {
    files: bundle.graph.files,
    ...(boardNames ? { board: boardNames } : {}),
    ...(bundledMarkdown ? { documents: new Set(Object.keys(bundledMarkdown)) } : {})
  };
  const scanTag = bundle.scanHash && SCAN_TAG_PATTERN.test(bundle.scanHash) ? bundle.scanHash : undefined;

  const docSectionCache = new Map<string, ReadonlySet<string>>();
  const sectionsOfDoc = (docPath: string): ReadonlySet<string> | undefined => {
    if (!hasBundledDoc(docPath)) return undefined;
    let cached = docSectionCache.get(docPath);
    if (!cached) {
      const html = renderDocumentText(docPath, bundledMarkdown![docPath], files[docPath]);
      const ids = new Set<string>();
      for (const match of html.matchAll(/<h[1-6]\s+id="([^"]+)">/gu)) {
        ids.add(match[1].replace(/&amp;/gu, "&").replace(/&lt;/gu, "<").replace(/&gt;/gu, ">").replace(/&quot;/gu, '"').replace(/&#39;/gu, "'"));
      }
      cached = ids;
      docSectionCache.set(docPath, cached);
    }
    return cached;
  };

  const lookupLinkReference = (ref: Reference): ReferenceLookup => {
    if (isBoardHeld(ref)) {
      if (!boardModel) return { outcome: "not in this scan" };
      const hit = onThisBoard(boardModel, boardDoorIds, ref);
      if (hit.outcome === "not on this board") return { outcome: "not in this scan" };
      if (hit.outcome === "one") {
        const canonical = focusHeld(hit.focus);
        return canonical && isReference(canonical) ? { outcome: "one", reference: canonical } : { outcome: "not in this scan" };
      }
      const candidates = hit.candidates
        .map(focus => focusHeld(focus))
        .filter((item): item is Reference => item !== undefined && isReference(item));
      return candidates.length > 0 ? { outcome: "several", candidates } : { outcome: "not in this scan" };
    }
    const resolved = resolveReferenceLine(bundle.graph, ref, "link");
    if (resolved.outcome === "not in this scan") return resolved;
    if (resolved.outcome === "one") return { outcome: "one", reference: resolved.reference };
    return { outcome: "several", candidates: resolved.candidates.map(candidate => candidate.reference) };
  };

  const buildLinkGround = (past?: LinkGround["past"], commits?: readonly string[]): LinkGround => ({
    scan: scanAddressGround,
    ...(scanTag ? { scanHash: scanTag } : {}),
    ...(past ? { past } : {}),
    ...(commits !== undefined ? { commits } : {}),
    reference: lookupLinkReference,
    sections: sectionsOfDoc
  });

  const rowHeadingOf = (addr: Extract<Address, { kind: "row" }>): string | undefined => {
    const file = Object.hasOwn(files, addr.path) ? files[addr.path] : undefined;
    if (!file) return undefined;
    const match = file.symbols.find(sym => {
      const ownAddr = addressOfRow(file, sym);
      return ownAddr?.kind === "row" && ownAddr.row === addr.row;
    });
    if (match) return match.name;
    const byName = file.symbols.filter(sym => sym.name === addr.row);
    return byName.length === 1 ? byName[0].name : undefined;
  };

  const addressToDestination = (addr: Address & { kind: "file" | "row" | "folder" }): PathDestination | null => {
    if (addr.kind === "folder") return { kind: "directory", directory: addr.path };
    if (addr.kind === "file") return nodesById.has(addr.path) ? { kind: "file", nodeId: addr.path } : null;
    if (!nodesById.has(addr.path)) return null;
    const heading = rowHeadingOf(addr);
    return heading ? { kind: "file", nodeId: addr.path, symbol: heading } : null;
  };

  const destinationToAddress = (dest: PathDestination): Address & { kind: "file" | "row" | "folder" } => {
    if (dest.kind === "directory") return { kind: "folder", path: dest.directory };
    if (!dest.symbol) return { kind: "file", path: dest.nodeId };
    const resolved = heldOfPress(scanAddressGround, dest.nodeId, dest.symbol);
    return resolved.kind === "internals" ? { kind: "file", path: dest.nodeId } : resolved;
  };

  const inspectionFromResolved = (read: ResolvedLink["read"], dialog: boolean | undefined): InspectionTarget | null => {
    if (!read) return null;
    const presentation = dialog === true ? { presentation: "reading" as const } : {};
    if (read.as === "document") {
      if (read.of.kind !== "file" || !hasBundledDoc(read.of.path)) return null;
      return {
        kind: "bundled-doc",
        path: read.of.path,
        ...(read.section !== undefined ? { fragment: read.section } : {}),
        ...presentation
      };
    }
    if (read.of.kind === "folder") {
      return { kind: "directory", directory: read.of.path, ...presentation };
    }
    if (read.of.kind === "file") {
      return nodesById.has(read.of.path) ? { kind: "file", nodeId: read.of.path, ...presentation } : null;
    }
    if (read.of.kind === "internals") {
      return nodesById.has(read.of.path) ? { kind: "file", nodeId: read.of.path, symbol: INTERNAL_SYMBOL, ...presentation } : null;
    }
    if (!nodesById.has(read.of.path)) return null;
    const heading = rowHeadingOf(read.of);
    return heading ? { kind: "file", nodeId: read.of.path, symbol: heading, ...presentation } : null;
  };

  const discoveryFromResolved = (found: ResolvedLink["found"]): DiscoveryTarget | null => {
    if (!found) return null;
    if (found.kind === "folder") return { kind: "directory", directory: found.path };
    return nodesById.has(found.path) ? { kind: "file", nodeId: found.path } : null;
  };

  /** Every name a link has open, by the way to it, each after the name it came out of. */
  const sheetsFromResolved = (open: ResolvedLink["open"]): string[] => [...new Set(open.flatMap(({ of, way }) => {
    const heading = rowHeadingOf(of);
    if (!heading) return [];
    const keys = [sheetKey(of.path, heading)];
    for (const part of way) keys.push(`${keys.at(-1)!}/${part}`);
    return keys;
  }))];

  const pathStepFromResolved = (at: ResolvedLink["at"]): { index: number; nodeId: string; symbol?: string } | undefined => {
    if (!at || !nodesById.has(at.of.path)) return undefined;
    if (at.of.kind === "file") return { index: at.step, nodeId: at.of.path };
    const heading = rowHeadingOf(at.of);
    return heading ? { index: at.step, nodeId: at.of.path, symbol: heading } : undefined;
  };

  const filtersFromHidden = (hidden: ReadonlySet<FileKind>): ExplorerFilters => ({
    showCode: !hidden.has("code"),
    showTests: !hidden.has("tests"),
    showAssets: !hidden.has("assets"),
    showDocs: !hidden.has("docs"),
    showUnsupported: !hidden.has("unsupported")
  });

  const hiddenFromFilters = (filters: ExplorerFilters): FileKind[] =>
    FILE_KINDS.filter(kind =>
      kind === "code" ? filters.showCode === false
      : kind === "tests" ? !filters.showTests
      : kind === "assets" ? !filters.showAssets
      : kind === "docs" ? filters.showDocs === false
      : filters.showUnsupported === false
    );

  const viewFromPicture = (picture: LinkStart["picture"]): ViewName =>
    picture === "world" ? "world" : picture === "center" ? "sources" : "map";

  const perspectiveFromStart = (
    start: LinkStart,
    look: ResolvedLink["look"],
    fallback: LocalMapPerspective
  ): LocalMapPerspective => {
    if (start.picture === "room") return "3d";
    if (start.picture === "cards") return "2d";
    if (look?.picture === "room") return "3d";
    if (look?.picture === "cards") return "2d";
    return fallback;
  };

  const buildArrival = (
    payload: Format4Payload,
    result: LinkResolutionResult
  ): { arrival: ArrivalState | undefined; forward: ArrivalForward | null } => {
    const failedByField = new Map<LinkField, Set<string>>();
    const absentByField: Partial<Record<LinkField, string[]>> = {};
    const note = (field: LinkField, text: string, recordAbsent = true): void => {
      let set = failedByField.get(field);
      if (!set) { set = new Set(); failedByField.set(field, set); }
      if (set.has(text)) return;
      set.add(text);
      if (recordAbsent) (absentByField[field] ??= []).push(text);
    };
    for (const issue of result.notFound) {
      // A destination withheld solely because its starting pin is absent exists in this scan;
      // keep it out of Share's missing-names set while still forwarding `to` alongside the missing start.
      note(issue.field, issue.text, issue.why !== "its start is not in this scan");
    }
    for (const amb of result.ambiguous) note(amb.field, amb.text, true);

    const hasIssues = result.notFound.length > 0 || result.ambiguous.length > 0;
    const hasNotice = hasIssues || result.droppedSettings.length > 0 || result.scanMismatch !== null;
    if (!hasNotice) return { arrival: undefined, forward: null };

    const seenHeld = new Set<string>();
    const absentHeld: string[] = [];
    for (const text of payload.ask.held ?? []) {
      if (failedByField.get("held")?.has(text) && !seenHeld.has(text)) {
        seenHeld.add(text);
        absentHeld.push(text);
      }
    }
    const forward: ArrivalForward | null = hasIssues ? {
      ...(result.state.subject === null && payload.ask.subject !== undefined ? { subject: payload.ask.subject } : {}),
      held: absentHeld,
      ...(result.state.slice === null && payload.ask.slice !== undefined
        ? { slice: { of: [...payload.ask.slice.of], show: payload.ask.slice.show } }
        : {}),
      ...(result.state.to === null && payload.ask.to !== undefined ? { to: payload.ask.to } : {}),
      ...(result.state.via === null && payload.ask.via !== undefined ? { via: payload.ask.via } : {}),
      ...(result.state.at === null && payload.ask.at !== undefined ? { at: payload.ask.at } : {}),
      ...(result.state.compare === null && payload.ask.compare !== undefined ? { compare: payload.ask.compare } : {}),
      ...(result.state.read === null && payload.ask.read !== undefined ? { read: payload.ask.read } : {}),
      ...(result.state.read !== null && payload.ask.read?.as === "document" && payload.ask.read.section !== undefined && result.state.read.section === undefined
        ? { missingReadSection: { docPath: result.state.read.of.path, section: payload.ask.read.section } }
        : {}),
      ...(result.state.found === null && payload.ask.found !== undefined ? { found: payload.ask.found } : {}),
      ...(result.state.reachFrom === null && payload.ask.reachFrom !== undefined ? { reachFrom: payload.ask.reachFrom } : {}),
      ...(result.state.when === null && payload.ask.when !== undefined ? { when: payload.ask.when } : {}),
      open: (payload.ask.open ?? []).filter(entry => failedByField.get("open")?.has(entry.of)),
      popped: (payload.look?.popped ?? []).filter(text => failedByField.get("popped")?.has(text))
    } : null;

    return {
      arrival: {
        notFound: result.notFound,
        ambiguous: result.ambiguous,
        droppedSettings: result.droppedSettings,
        scanMismatch: result.scanMismatch,
        refusal: null,
        absentByField
      },
      forward
    };
  };

  // ─────────────────────────────────────────────────────────────────────────
  // URL + LocalStorage State
  // ─────────────────────────────────────────────────────────────────────────

  const defaults = { filters: getDefaultFilters(), tuning: getDefaultTuning() };
  const persistedUi = readPersistedUi();
  let ownShowDescriptions: boolean = persistedUi?.showDescriptions ?? true;
  let ownShowConnections: ShowConnectionsMap = { ...(persistedUi?.showConnections ?? {}) };
  const initialUi = applyPersistedUi(defaults, persistedUi);

  const { hosted } = mountOptions;
  const scannedInPage = !hosted;
  const rootName = rootDisplayName(bundle, { folderName: mountOptions.folderName });
  document.documentElement.dataset.rootName = rootName;
  const boardHeading = bundle.board?.text
    ? /^#\s+(.+?)\s*$/mu.exec(bundle.board.text)?.[1]?.replace(/\s+/gu, " ").trim()
    : undefined;
  const worldBoardTitle = (boardHeading && boardHeading !== "World Map" ? boardHeading : undefined)
    ?? (rootName && rootName !== "." ? rootName : undefined);
  let pinTrayReady = false;
  const savedNav = hosted?.saved;
  const hasInitialUrlState = initialRead.kind === "ok";
  const initialFromPacked = initialRead.kind === "ok" && initialRead.fromPacked;
  const persistedNav = hasInitialUrlState ? null : savedNav;

  // Whether this browser draws the 3D map (2026-11-21, views/webgl-support.ts): where it does not, every request for 3D
  // shows its subject in 2D, and the 3D control and Tuning's 3D layout say why. The browser is asked only when 3D is
  // asked for, at the start or at a press, or once the page is idle after its first picture, since asking at the start
  // delayed a 2D arrival's first picture by about 90 ms on a graphics card; a 2D arrival pays nothing before its picture.
  let threeDControlsBuilt = false;
  let threeDAnswered = (offered: boolean): void => { void offered; };
  // Whether the browser holds the 3D map's drawing back now (2026-12-04, `onContextLost` below): 3D is not offered while it
  // does, as where the browser refuses WebGL, and said so by the 3D control.
  let threeDLost = false;
  /** Whether the loss moved the person from 3D to 2D, and no perspective has been chosen since. */
  let movedByLoss = false;
  let lossTimer = 0;
  const threeDOffered = (): boolean => {
    const before = webglKnown();
    const offered = webglOffered();
    if (before === undefined && threeDControlsBuilt) threeDAnswered(offered);
    return offered && !threeDLost;
  };
  /** Whether a room takes so long to draw here that one is not led through it: the wheel then leads from the plan straight to the board, where there is one. */
  let roomsAreSlow = false;
  /** Whether stepping back from a plan leads into its room, as far as is known without asking the browser. */
  const roomsLead = (): boolean => threeDNotRefused() && !roomsAreSlow;
  /** Whether 3D is to be offered as things stand: yes until the browser has been asked and said no, or holds it back. */
  const threeDNotRefused = (): boolean => webglKnown() !== false && !threeDLost;

  // A lone folder scanned in the page or saved without an authored board carries a synthesized 1-building board so
  // World Map is always one press away via the outermost crumb, while still opening on Local Map. Authored boards and
  // multi-folder estates open on World Map.
  const synthesizedLoneBoard = Boolean(
    mountOptions.synthesizedLoneBoard
    || (scannedInPage
      && bundle.board
      && bundle.board.path === "board.md"
      && !bundle.bundledMarkdown?.["board.md"]
      && (bundle.scans?.length ?? 1) <= 1)
  );
  const defaultMapView: "world" | "map" = bundle.board && !synthesizedLoneBoard ? "world" : "map";

  const preloadedTimeline = hosted?.history ? timelineOfReader(hosted.history) : undefined;
  const preloadedDirs = preloadedTimeline ? historicalDirectories(preloadedTimeline) : new Set<string>();
  const preloadedFiles = preloadedTimeline ? historicalFiles(preloadedTimeline) : new Map<string, number>();
  const preloadedCommits: readonly string[] = preloadedTimeline
    ? Array.from({ length: commitCount(preloadedTimeline) }, (_, index) => commitAt(preloadedTimeline, index).id)
    : [];

  let initialResolution: LinkResolutionResult | null = null;
  let initialArrival: ArrivalState | undefined;
  let arrivalForward: ArrivalForward | null = null;
  if (initialRead.kind === "ok") {
    const ground = buildLinkGround(
      preloadedTimeline ? { hasFile: path => preloadedFiles.has(path), hasFolder: dir => preloadedDirs.has(dir) } : undefined,
      preloadedTimeline || !bundle.history ? preloadedCommits : undefined
    );
    initialResolution = resolveLink(initialRead.payload, ground, initialRead.droppedSettings);
    if (preloadedTimeline) {
      for (const pastText of initialResolution.fromPast) {
        const parsed = parseAddress(pastText);
        if (parsed.ok && parsed.value.kind === "file" && !nodesById.has(parsed.value.path)) {
          const step = preloadedFiles.get(parsed.value.path);
          if (step !== undefined) {
            const node = historicalNodeAt(preloadedTimeline, parsed.value.path, step);
            if (node) nodesById.set(parsed.value.path, node);
          }
        }
      }
    }
    const built = buildArrival(initialRead.payload, initialResolution);
    initialArrival = built.arrival;
    arrivalForward = built.forward;
  } else if (initialRead.kind === "refused") {
    initialArrival = {
      notFound: [],
      ambiguous: [],
      droppedSettings: [],
      scanMismatch: null,
      refusal: initialRead.line,
      absentByField: {}
    };
  }

  const initialResolved = initialResolution?.state ?? null;
  const initialLook = initialFromPacked ? initialResolved?.look ?? null : null;
  const initialView: ViewName = initialResolved
    ? viewFromPicture(initialResolved.start.picture)
    : (persistedNav?.view ?? defaultMapView);
  const initialPerspective = perspectiveShown(
    initialResolved
      ? perspectiveFromStart(initialResolved.start, initialResolved.look, savedNav?.perspective ?? "2d")
      : (savedNav?.perspective ?? "2d"),
    threeDOffered
  );
  const initialSpatialLayout: SpatialLayout = initialResolved
    ? (initialResolved.start.picture === "room"
      ? (initialResolved.start.arranged ?? savedNav?.spatialLayout ?? "structure")
      : (initialResolved.look?.room ?? savedNav?.spatialLayout ?? "structure"))
    : (savedNav?.spatialLayout ?? "structure");
  const initialTuning = applyLayoutSettings(initialUi.tuning, initialLook?.settings);
  const initialFilters = initialFromPacked && initialResolved
    ? filtersFromHidden(initialResolved.hidden)
    : initialUi.filters;
  const initialShowDescriptions = initialLook !== null ? initialLook.descriptions !== false : ownShowDescriptions;
  const initialSurface: ConnectionSurface = initialPerspective === "3d"
    ? (initialSpatialLayout === "flow" ? "3d-flow" : "3d-structure")
    : "2d";
  const initialShowConnections: ShowConnectionsMap = { ...ownShowConnections };
  if (initialLook?.connections?.map !== undefined) {
    initialShowConnections[initialSurface] = initialLook.connections.map;
  }
  const initialWorldConnections = initialLook?.connections?.world;
  if (initialWorldConnections !== undefined) {
    initialShowConnections.world = initialWorldConnections;
  }
  const initialInspection = initialResolved ? inspectionFromResolved(initialResolved.read, initialLook?.dialog) : null;
  const initialDiscovery = initialResolved
    ? (discoveryFromResolved(initialResolved.found)
      ?? (initialView === "map" && initialPerspective === "3d" && initialInspection?.presentation !== "reading"
        ? (initialInspection?.kind === "file" ? { kind: "file", nodeId: initialInspection.nodeId }
          : initialInspection?.kind === "directory" ? initialInspection : null)
        : null))
    : null;
  const initialHeld: HeldList = initialResolved ? { things: initialResolved.held } : NOTHING_HELD;
  const worldSliceFromResolved = (resolved: ResolvedLink["slice"]): WorldSlice | null =>
    resolved && resolved.of.length > 0
      ? { of: resolved.of.map(formatAddress), show: resolved.show }
      : null;
  let worldSlice: WorldSlice | null = initialResolved ? worldSliceFromResolved(initialResolved.slice) : null;
  const initialCompare: CompareState | null = initialResolved?.compare
    ? {
        rows: [formatAddress(initialResolved.compare.rows[0]), formatAddress(initialResolved.compare.rows[1])],
        with: formatAddress(initialResolved.compare.with),
        front: initialResolved.compare.front
      }
    : null;
  const POPPED_COMMUNITIES_STATE_KEY = "liveDocsPoppedCommunities";
  const isUnscopedFlowOverview = (input: {
    view: ViewName;
    perspective: LocalMapPerspective;
    spatialLayout: SpatialLayout;
    hasSubject: boolean;
    hasHeld: boolean;
    hasDiscovery: boolean;
    hasDestination: boolean;
  }): boolean =>
    input.view === "map" && input.perspective === "3d" && input.spatialLayout === "flow"
    && !input.hasSubject && !input.hasHeld && !input.hasDiscovery && !input.hasDestination;

  function readPoppedCommunitiesState(): string[] {
    try {
      const raw = (window.history.state as Record<string, unknown> | null)?.[POPPED_COMMUNITIES_STATE_KEY];
      if (!Array.isArray(raw)) return [];
      return [...new Set(raw.filter((id): id is string => typeof id === "string" && isCommunityShellId(id)))].sort();
    } catch {
      return [];
    }
  }

  function writePoppedCommunitiesState(ids: readonly string[]): void {
    try {
      const current: unknown = window.history.state;
      const base: Record<string, unknown> = current && typeof current === "object" ? { ...(current as Record<string, unknown>) } : {};
      const existing = Array.isArray(base[POPPED_COMMUNITIES_STATE_KEY]) ? (base[POPPED_COMMUNITIES_STATE_KEY] as unknown[]) : [];
      if (existing.length === ids.length && existing.every((value, i) => value === ids[i])) return;
      if (ids.length > 0) base[POPPED_COMMUNITIES_STATE_KEY] = [...ids];
      else delete base[POPPED_COMMUNITIES_STATE_KEY];
      window.history.replaceState(base, "");
    } catch {
      // History state writes unavailable on restricted origins.
    }
  }

  function syncPoppedCommunitiesState(): void {
    const poppedCommunities = isUnscopedFlowOverview({
      view: state.view,
      perspective: state.perspective,
      spatialLayout: state.spatialLayout,
      hasSubject: state.selectedNode !== null,
      hasHeld: (state.pins?.entries.length ?? 0) > 0 || (state.openDirectories?.size ?? 0) > 0,
      hasDiscovery: Boolean(state.discovery),
      hasDestination: Boolean(state.destination)
    }) ? [...forceGraphView.poppedGroups()].filter(isCommunityShellId).sort() : [];
    writePoppedCommunitiesState(poppedCommunities);
  }

  const initialPopped = new Set((initialLook?.popped ?? []).map(folder => folder.path));
  const initialViaResolved = initialResolved?.via ? resolveReferenceLine(bundle.graph, initialResolved.via, "link") : null;

  // Single memoized adapter from `state.held` to the card-drawing `PinSet` and opened-folder set.
  let drawnCache: { list: HeldList; nodesSize: number; histSize: number; pins: PinSet; openDirectories: ReadonlySet<string>; standingDirectories: ReadonlySet<string> } | null = null;
  let historyDirectoriesLive = (dir: string): boolean => preloadedDirs.has(dir);
  let historyDirectoriesCount = (): number => preloadedDirs.size;
  function projectDrawn(list: HeldList): { pins: PinSet; openDirectories: ReadonlySet<string>; standingDirectories: ReadonlySet<string> } {
    const nodesSize = nodesById.size;
    const histSize = historyDirectoriesCount();
    if (drawnCache && drawnCache.list === list && drawnCache.nodesSize === nodesSize && drawnCache.histSize === histSize) {
      return drawnCache;
    }
    const drawn = drawnFrom(list, scanAddressGround);
    let pins = drawn.pins;
    const openDirectories = new Set(drawn.openDirectories), standingDirectories = new Set(drawn.standingDirectories);
    for (const thing of drawn.missing) {
      if (isReference(thing)) continue;
      if (thing.kind === "file" && nodesById.has(thing.path)) {
        pins = addPin(pins, thing.path, "*");
      } else if (thing.kind === "folder" && historyDirectoriesLive(thing.path)) {
        openDirectories.add(thing.path);
        standingDirectories.add(thing.path);
      }
    }
    drawnCache = { list, nodesSize, histSize, pins, openDirectories, standingDirectories };
    return drawnCache;
  }

  const state: ExplorerState = {
    held: initialHeld,
    ...(initialArrival ? { arrival: initialArrival } : {}),
    compare: initialCompare,
    ...(initialResolved?.builtOn ? { builtOn: true } : {}),
    view: initialView,
    perspective: initialPerspective,
    spatialLayout: initialSpatialLayout,
    selectedNode: null,
    inspection: initialInspection,
    discovery: initialDiscovery,
    filters: initialFilters,
    tuning: initialTuning,
    showDescriptions: initialShowDescriptions,
    showConnections: initialShowConnections,
    destination: initialResolved?.to ? addressToDestination(initialResolved.to) : null,
    reachFrom: initialResolved?.reachFrom ? addressToDestination(initialResolved.reachFrom) : null,
    historyCommit: initialResolved?.when ?? null,
    showAuthors: initialLook?.authors === true,
    get pins(): PinSet {
      return projectDrawn(this.held).pins;
    },
    get openDirectories(): ReadonlySet<string> {
      return projectDrawn(this.held).openDirectories;
    },
    get standingDirectories(): ReadonlySet<string> {
      return projectDrawn(this.held).standingDirectories;
    }
  };
  if (isUnscopedFlowOverview({
    view: initialView,
    perspective: initialPerspective,
    spatialLayout: initialSpatialLayout,
    hasSubject: Boolean(initialResolved?.subject),
    hasHeld: (state.pins?.entries.length ?? 0) > 0 || (state.openDirectories?.size ?? 0) > 0,
    hasDiscovery: Boolean(initialDiscovery),
    hasDestination: Boolean(state.destination)
  })) {
    for (const id of readPoppedCommunitiesState()) initialPopped.add(id);
  }
  applyPalette(state.tuning.appearance.palette);
  applyMarbles(state.tuning.appearance.marbles);
  syncWorldSky((bundle.board ? initialLook?.board : undefined) ?? readStoredWorldTheme());

  // What the address brought is shown and never saved: the reader's own settings are held apart from the screen, and
  // only what their own act on a control changes is written into them and saved (the owner, 2026-11-16: "Opening a sent
  // link shouldn't cause your local settings to change"; persistence/own-settings.ts).
  const ownSettings = createOwnSettings(initialUi, { filters: state.filters, tuning: state.tuning });
  const persistUi = createPersistUiScheduler(() => ({ ...ownSettings.own(), showDescriptions: ownShowDescriptions, showConnections: ownShowConnections }));
  /** The reader acted on a control: what the act changed becomes theirs, and their own settings are saved. */
  const schedulePersistUi = (): void => {
    ownSettings.act({ filters: state.filters, tuning: state.tuning });
    syncSharedSettings();
    persistUi.schedule();
  };
  const references = referenceIndex(bundle.graph);
  let pathReference: string | undefined = initialViaResolved?.outcome === "one" ? referenceKey(initialViaResolved.line) : undefined;
  let pathReferenceValue: Reference | null = initialViaResolved?.outcome === "one" ? initialViaResolved.reference : null;
  let pathReferenceMissing = initialRead.kind === "ok" && initialRead.payload.ask.via !== undefined && pathReference === undefined;
  const openSheets = new Set(sheetsFromResolved(initialResolved?.open ?? []));

  const persistNav = hosted ? createPersistNavScheduler(hosted.key, () => ({
    view: state.view,
    // A browser that cannot draw 3D leaves the choice remembered before for the browser that can.
    // A person whom a lost drawing moved to 2D chose 3D, and is remembered in it (2026-12-04).
    perspective: movedByLoss ? "3d" : perspectiveRemembered(state.perspective, savedNav?.perspective, webglKnown()),
    spatialLayout: state.spatialLayout,
    openDirectories: state.openDirectories ?? new Set(),
    selectedNodeId: state.selectedNode?.id ?? null,
    inspection: state.inspection,
    discovery: state.discovery
  })) : null;
  const schedulePersistNav = (): void => { if (!usesLocalNavigation()) persistNav?.schedule(); };
  window.addEventListener("pagehide", () => { persistUi.flush(); persistNav?.flush(); }, { signal: lifecycle.signal });

  const detailPanel = createDetailPanel(nodesById, {
    files,
    bundledMarkdown,
    rootName,
    history: () => shownMoment,
    onClose: () => closeInspection(),
    onNodeClick: (nodeId, symbol) => followReaderLink({ kind: "file", nodeId, ...(symbol ? { symbol } : {}) }),
    onDirectoryClick: directory => followReaderLink({ kind: "directory", directory }),
    onBundledDocClick: (path, fragment) => followReaderLink({ kind: "bundled-doc", path, ...(fragment ? { fragment } : {}) })
  });
  const itemMenu = createItemMenu();
  /** The moment of the history the 3D picture shows, or null for today. */
  let shownMoment: HistoryMoment | null = null;
  // The ground a path, its reach and the report are asked over: today's files and wires, or the moment's while the
  // picture shows one, from the moment the history control built for the view (2026-10-30).
  const groundToday = todayGround(currentNodesById, graphData.links, bundle.graph);
  let groundShown: { moment: HistoryMoment; ground: PathGround } | null = null;
  function pathGround(): PathGround {
    if (!shownMoment) return groundToday;
    if (groundShown?.moment !== shownMoment) groundShown = { moment: shownMoment, ground: momentGround(shownMoment) };
    return groundShown.ground;
  }
  /** The moment shown, in the words the reader and the path report use; null at today. */
  function momentWords(): string | null {
    return shownMoment ? `${shownMoment.commit.date.slice(0, 10)}, commit ${shownMoment.commit.id.slice(0, 8)}` : null;
  }
  /** The path report's first words at a moment, naming the commit it was asked at; null at today. */
  function reportAt(): string | null {
    const moment = momentWords();
    return moment ? `At ${moment}:` : null;
  }
  let inspectionOpener: HTMLElement | null = null;
  const readerRoom = window.matchMedia("(max-width: 760px), (max-height: 480px)");
  const readingDialog = (): boolean => state.inspection?.presentation === "reading";
  const readerIsModal = (): boolean => !!state.inspection && (readerRoom.matches || readingDialog());
  const readerBackdrop = document.createElement("div");
  readerBackdrop.className = "reading-dialog-backdrop";
  readerBackdrop.hidden = true;
  readerBackdrop.addEventListener("click", () => closeInspection());
  document.body.append(readerBackdrop);
  // Single-frame shell controller (built once the bottom strip's Key and Tuning buttons exist).
  let frame: Frame | null = null;
  const printMedia = window.matchMedia("print");
  let knowledgeCenterOpen = false;
  let viewBehindSources: "world" | "map" = defaultMapView;
  let activeStopReason: StopReasonCode | null = null;
  let centredDirectory: string | null = null;

  const positionSourcesOverlay = (): void => {
    const overlay = document.getElementById("view-sources");
    const trigger = document.getElementById("knowledge-center-btn");
    const views = document.getElementById("views");
    if (!overlay || !knowledgeCenterOpen) return;
    const modal = window.matchMedia("(max-width: 760px), (max-height: 480px)").matches;
    overlay.setAttribute("aria-modal", String(modal));
    if (modal || !trigger || !views) {
      overlay.style.left = "";
      overlay.style.top = "";
      overlay.style.width = "";
      overlay.style.maxHeight = "";
      return;
    }
    const viewsRect = views.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();
    const drawerOpen = document.getElementById("main")?.dataset.detailDrawer === "open";
    const detailEl = drawerOpen ? document.getElementById("detail-panel") : null;
    const drawerWidth = drawerOpen ? (Math.round(detailEl?.getBoundingClientRect().width ?? 0) || 360) : 0;
    const drawerReserve = drawerWidth > 0 ? drawerWidth + 8 : 0;
    const panelWidth = Math.min(456, Math.max(280, Math.round(viewsRect.width - drawerReserve - 16)));
    const rawLeft = Math.round(triggerRect.left - viewsRect.left);
    const maxLeft = Math.max(8, Math.round(viewsRect.width - drawerReserve - panelWidth - 8));
    const clampedLeft = Math.max(8, Math.min(rawLeft, maxLeft));
    overlay.style.left = `${clampedLeft}px`;
    overlay.style.top = "8px";
    overlay.style.width = `${panelWidth}px`;
    overlay.style.maxHeight = `${Math.max(200, Math.round(viewsRect.height - 16))}px`;
  };

  const openKnowledgeCenter = (stopReason?: StopReasonCode | null): void => {
    passage.land();
    if (stopReason !== undefined) activeStopReason = stopReason;
    if (state.view !== "sources") viewBehindSources = state.view;
    knowledgeCenterOpen = true;
    state.view = "sources";
    historyControl.pause();
    doRenderSourcesView();
    setLocalHelpOpen(false);
    setKnowledgeCenterOverlay(true);
    positionSourcesOverlay();
    persistExploration();
    const overlay = document.getElementById("view-sources");
    const target = activeStopReason
      ? overlay?.querySelector<HTMLElement>(`.sources-stop-chip[data-stop-reason="${activeStopReason}"]`)
      : overlay?.querySelector<HTMLElement>(".sources-stop-chip, #sources-close-btn");
    target?.focus();
  };

  const closeKnowledgeCenter = (restoreFocus = false, options?: { navigate?: boolean }): void => {
    if (!knowledgeCenterOpen) return;
    knowledgeCenterOpen = false;
    setKnowledgeCenterOverlay(false);
    if (state.view === "sources" && options?.navigate !== false) {
      state.view = viewBehindSources;
      setActiveView(state.view, state.perspective);
      renderCurrentView("show");
      persistExploration();
    }
    if (restoreFocus) {
      document.getElementById("knowledge-center-btn")?.focus();
    }
  };

  const toggleKnowledgeCenter = (): void => {
    if (knowledgeCenterOpen) closeKnowledgeCenter(true);
    else openKnowledgeCenter();
  };

  const blankScannerHref = !scannedInPage && (window.location.protocol === "http:" || window.location.protocol === "https:")
    ? resolveBlankScannerHref(bundle.blankScannerHref, dataUrl(), window.location.origin)
    : undefined;
  mountHostedBlankCopyBar(document.getElementById("scan-actions-slot"), blankScannerHref);

  // Use imported resolveLinkEndpoint and inferDefaultEntryNodeId from extracted modules

  const testCoverage = buildTestCoverageMap(graphData, resolveLinkEndpoint, currentNodesById);
  const docCoverage = buildDocCoverageMap(graphData, resolveLinkEndpoint, currentNodesById, relatedDocLinks);

  const filterToggleCode = getInputById("filter-toggle-code");
  const filterToggleTests = getInputById("filter-toggle-tests");
  const filterToggleAssets = getInputById("filter-toggle-assets");
  const filterToggleDocs = getInputById("filter-toggle-docs");
  const filterToggleUnsupported = getInputById("filter-toggle-unsupported");
  const filterToggleUnsupportedLabel = document.getElementById("filter-toggle-unsupported-label");
  if (filterToggleUnsupportedLabel) filterToggleUnsupportedLabel.textContent = SHOW_UNSUPPORTED_FILES;
  const statsLine = requireElement("stats-line");
  const statsPrimary = document.createElement("span");
  statsPrimary.className = "stats-primary";
  const statsDetail = document.createElement("span");
  statsDetail.className = "stats-detail";
  statsLine.replaceChildren(statsPrimary, statsDetail);
  const statsNarrowShown = document.getElementById("stats-narrow-shown");
  let fullStatsText = "";
  /** The sidebar's counts follow the picture: today's, or the moment of the history the 3D picture shows (2026-10-30). */
  // How many files the 3D picture shows of those the filters allow (discovery, 2026-10-31), and the repository's groups
  // over its references with the files standing alone (2026-11-02), beside the counts; the groups only where the picture
  // shows every group, not where a question leaves the unreached ones undrawn (2026-12-01). The door to the whole picture
  // was a text link here until 2026-11-02, which the owner never found; it is the Whole toggle of the toolbar now.
  let shownFiles: { shown: number; total: number; groups?: number; alone?: number; kind: "files" | "documents" } | null = null;
  let backwardConnections = 0;
  // The strength the 3D button shows, so that its pulse plays only as the cue lights or rises.
  let shownStrength: BackwardStrength = "none";
  // Unshown inter-file connections in either map's Structure, for the neutral dot cue (2026-11-25).
  let localUnshownConnections = 0;
  let spatialUnshownConnections = 0;
  let localRefiningFlow = false;
  /** Today's graph as the scan trial has it so far, while it plays: the counts are then of the files arrived, not of a scan not yet done. */
  let scanGraph: ExplorerGraphPayload | null = null;
  /** Filtered-count suffix for 2D Local Map whenever any Display filter is unchecked, matching 3D's phrasing. */
  const localFilteredSummary = (): string => {
    const f = state.filters;
    if (f.showCode !== false && f.showTests && f.showAssets && f.showDocs !== false && f.showUnsupported !== false) {
      return "";
    }
    const base = shownMoment?.graph ?? graphData;
    const showDocs = f.showDocs !== false;
    const links = showDocs ? (shownMoment ? shownMoment.relatedDocLinks : relatedDocLinks) : undefined;
    const projected = showDocs ? withRelatedDocuments(base, links) : base;
    const isDoc = (node: ExplorerNodePayload): boolean => isDocumentArchetypeLike(node.archetype) || node.id.startsWith("related:");
    const keptIds = new Set<string>([
      ...(state.pins?.entries ?? []).map(pin => shownMoment?.fileAt(pin.nodeId) ?? pin.nodeId),
      ...(localView.getActivePath()?.nodeIds ?? [])
    ]);
    if (state.selectedNode) {
      const selectedAt = shownMoment ? shownMoment.fileAt(state.selectedNode.id) : state.selectedNode.id;
      if (selectedAt) keptIds.add(selectedAt);
    }
    const allowed = (node: ExplorerNodePayload): boolean => keptIds.has(node.id) || fileAllowedByFilters(node.archetype, f);
    const allowedNonDoc = base.nodes.filter(node => !isDoc(node) && allowed(node)).length;
    const allowedDocs = projected.nodes.filter(node => isDoc(node) && allowed(node)).length;
    const totalDocs = projected.nodes.filter(isDoc).length;
    const n = (count: number): string => count.toLocaleString("en-US");
    if (allowedNonDoc === 0 && showDocs && allowedDocs > 0) {
      return ` · ${n(allowedDocs)} of ${n(totalDocs)} ${totalDocs === 1 ? "document" : "documents"} shown`;
    }
    const allowedScanned = base.nodes.filter(allowed).length;
    return ` · ${n(allowedScanned)} of ${n(base.nodes.length)} files shown`;
  };
  const syncStatsLine = (): void => {
    const activeStats = (shownMoment?.graph ?? scanGraph ?? graphData).stats;
    const counts = statsLineOf(activeStats);
    const n = (count: number): string => count.toLocaleString("en-US");
    const groupSummary = shownFiles?.groups !== undefined && shownFiles.alone !== undefined
      ? ` · ${n(shownFiles.groups)} ${shownFiles.groups === 1 ? "group" : "groups"}, ${n(shownFiles.alone)} alone` : "";
    const shownNoun = shownFiles?.kind === "documents"
      ? (shownFiles.total === 1 ? "document" : "documents") : "files";
    let shown = "";
    let narrowShownCount: number | undefined;
    if (state.view === "map" && state.perspective === "3d" && shownFiles) {
      shown = ` · ${n(shownFiles.shown)} of ${n(shownFiles.total)} ${shownNoun} shown${groupSummary}`;
      narrowShownCount = shownFiles.shown;
    } else if (state.view === "map" && state.perspective === "2d") {
      shown = localFilteredSummary();
      const countMatch = /·\s*([\d,]+)\s+of\s+/u.exec(shown);
      if (countMatch) narrowShownCount = Number(countMatch[1].replace(/,/gu, ""));
    }
    fullStatsText = counts + shown;
    const parts = statsLineParts(activeStats, shown, narrowShownCount);
    statsPrimary.textContent = parts.primary;
    statsDetail.textContent = parts.detail;
    if (statsNarrowShown) {
      statsNarrowShown.textContent = parts.narrowShown ?? "";
      statsNarrowShown.hidden = !parts.narrowShown;
    }
    frame?.sync();
  };

  /** A file the 2D map draws, by its name at the moment shown, as the identity the shell keeps: today's, or its own reference. */
  const todayFile = (id: string): string => shownMoment ? shownMoment.fileReference(id) : id;
  const todayNode = (node: ExplorerNodePayload): ExplorerNodePayload => shownMoment ? nodesById.get(todayFile(node.id)) ?? node : node;
  let showRowComparisonFn: ShowComparison | null = null;
  let activeComparisonHandle: ComparisonHandle | null = null;
  let comparisonMountFrame = 0;
  let pendingAtomicCompare = false;
  let pendingCompareFallback: ((options?: { includeLook?: boolean; omitAbsent?: boolean }) => Omit<Format4Payload, "v">) | null = null;
  let lastRenderedMirrored = isMirrored(effectiveReads(state));
  /** The line of names and the small panel, one of each for every view; both stand once the views do. */
  let nameLine: NameLine | null = null, smallPanel: SmallPanel | null = null;
  const namedOf = ({ file, symbol, part }: PanelSubject): Named | null => {
    const node = shownNode(file), line = part === undefined ? null : part.slice(part.lastIndexOf("/") + 1);
    if (node && line !== null) return { name: decodeURIComponent(line), home: node.codeRelativePath, kind: "name" };
    return !node ? null : symbol === null ? { name: node.name, home: node.standsIn ?? folderOf(node.codeRelativePath), kind: "file" } : { name: sayName(symbol), home: node.codeRelativePath, kind: "name" };
  };
  /** What was pressed last in each view, which only that view can go back to. */
  const lastIn = new Map<ViewName, Parameters<NameLine["last"]>[0]>();
  const sayLast = (view: ViewName, what: Parameters<NameLine["last"]>[0]): void => { lastIn.set(view, what); if (state.view === view) nameLine?.last(what); };
  /** Stand a view in the page, with the line of names saying what was pressed last in it. */
  const setActiveView: typeof standActiveView = (view, perspective) => {
    standActiveView(view, perspective);
    nameLine?.point(null);
    nameLine?.last(lastIn.get(view) ?? null);
  };
  /** What the pointer is on, in the 2D and the 3D Local Map alike. */
  const pointedAt = (what: PanelSubject | { file: string } | { directory: string } | { says: string; lines: number } | null): void => nameLine?.point(what === null ? null
    : "says" in what ? { name: what.says, kind: "line", ...what.lines > 1 ? { home: String(what.lines) } : {} }
    : "directory" in what ? { name: what.directory.split("/").pop() || rootName || ".", home: folderOf(what.directory), kind: "folder" }
    : namedOf({ symbol: null, ...what }));
  /** The panel says what the light is held on, and the line keeps its name for the way back. */
  const showHeld = (subject: PanelSubject | null): void => {
    if (!subject) { smallPanel?.hide(); return; }
    smallPanel?.show(subject);
    const what = namedOf(subject);
    if (what) sayLast("map", { ...what, go: () => { if (state.perspective === "3d") forceGraphView.focusNode(subject.file); else if (subject.part !== undefined) localView.goToPart({ file: subject.file, name: what.name, of: "", key: subject.part }); else void localView.hop({ ...subject, side: "usedBy" }, true); } });
  };
  // The board that a plan lies on is made after the 2D map is.
  let layFloor: (floor: FloorView) => string | null = () => null, layRoom: (floor: FloorSeen | null, framed: boolean, side: number) => void = () => undefined, insideOf: () => string | undefined = () => undefined;
  const localView = createLocalView({
    rootName,
    onPoint: pointedAt,
    onHold: showHeld,
    ...(bundle.nestedRepositories && bundle.nestedRepositories.length > 0 ? { nestedRepositories: bundle.nestedRepositories } : {}),
    bindRowComparison: show => { showRowComparisonFn = show; },
    onOpenDeclaration: (node: ExplorerNodePayload, _symbol: string, binding: ExplorerSymbolBinding): boolean => {
      if (shownMoment || !hasWorldMapBoard()) return false;
      const allMatches = worldMapView.doors.filter(door =>
        door.filePath === node.id
        && door.doorName === binding.name
        && (!binding.kind || !door.doorKind || door.doorKind === binding.kind)
      );
      const drawnMatches = allMatches.filter(door => door.drawn);
      const candidates = drawnMatches.length > 0 ? drawnMatches : allMatches;
      if (candidates.length !== 1) return false;
      const match = candidates[0];
      exitToWorldMapFn({
        pieceName: match.pieceName,
        ...(match.drawn ? { doorKey: match.doorKey } : {}),
        label: match.doorName
      });
      return true;
    },
    state,
    openSheets,
    onSheetsChange: () => persistExploration(),
    readingLinks: { files, nodesById, bundledMarkdown },
    referencesFor: link => references.forLink(link, pathReference),
    lay: floor => layFloor(floor),
    stepsBack: () => scene?.on ? false : insideOf() !== undefined || roomsLead(),
    onOpenReference: line => openReference(line),
    onReadTarget: (target, fragment) => {
      openInspection(target);
      if (fragment) detailPanel.scrollToFragment(fragment);
    },
    // The open reader covers the right of the map; a fit keeps the picture out from under it (2026-10-30). Its box is
    // its layout box, where it stands once its slide-in has ended, not where the transition has it at this instant.
    obstruction: () => {
      const panel = requireElement("detail-panel");
      if (panel.classList.contains("reading-dialog")) return null;
      if (!panel.classList.contains("visible")) return null;
      const host = (panel.offsetParent ?? document.body).getBoundingClientRect();
      return new DOMRect(host.left + panel.offsetLeft, host.top + panel.offsetTop, panel.offsetWidth, panel.offsetHeight);
    },
    bottomObstructions: () => [...document.querySelectorAll<HTMLElement>(`.perspective-controls:not([hidden]), #controls, .history-scrubber:not([hidden])${window.innerWidth > 1160 ? "" : ", .story-card:not([hidden])"}`)]
      .map(element => element.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0),
    // At a moment of the history the cards are the moment's files, by their names then; each action goes to the file or
    // directory as it stands today, or to the file's own reference where today has none (2026-11-19).
    onPressPin: (nodeId, symbol) => pressPin(todayFile(nodeId), symbol),
    onUnpinNode: nodeId => unpinNode(todayFile(nodeId)),
    onCloseNode: nodeId => closePinnedNode(todayFile(nodeId)),
    onOpenDirectory: directory => openRetainedDirectory(shownMoment?.directoryToday(directory) ?? directory),
    onCloseDirectory: (...directories) => closeRetainedDirectories(directories.map(directory => shownMoment?.directoryToday(directory) ?? directory)),
    graphData,
    resolveLinkEndpoint,
    onSelectNode: node => handleNodeClick(todayNode(node)),
    onRecenterNode: node => recentreOn(todayNode(node)),
    onFocusSidebar: (node, symbol) => focusSidebar(todayNode(node), symbol),
    onShowNodeActions: (node, symbol, anchor) => showNodeActions(todayNode(node), symbol, anchor),
    onShowDirectoryActions: (directory, anchor) => showDirectoryActions(shownMoment?.directoryToday(directory) ?? directory, anchor),
    onBackwardConnections: count => {
      if (count === backwardConnections) return;
      backwardConnections = count;
      syncPerspectiveControls();
    },
    onUnshownConnections: count => {
      if (count === localUnshownConnections) return;
      localUnshownConnections = count;
      syncPerspectiveControls();
    },
    onRefiningChange: refining => {
      if (refining === localRefiningFlow) return;
      localRefiningFlow = refining;
      syncPerspectiveControls();
    },
    onStepPath: delta => stepActivePath(delta),
    pathStep: () => ({ hops: activePathHops, index: activePathHopIndex }),
    onPathPortal: nodeId => {
      // A return to the same file can stand for two different rows. Only select an unambiguous visit.
      const index = activePathHops.findIndex(hop => hop.nodeId === nodeId);
      if (index < 0 || activePathHops.some((hop, i) => i !== index && hop.nodeId === nodeId)) return false;
      selectPathHop(index);
      return true;
    },
    // A Zoom button that can do no more says so: disabled, which a reader of the page is told (2026-11-06).
    onZoomLimits: ({ farthest, closest }) => {
      for (const [zoom, limited] of [["out", farthest], ["in", closest]] as const) {
        const button = document.querySelector<HTMLButtonElement>(`#controls [data-zoom="${zoom}"]`);
        if (button) button.disabled = limited;
      }
    },
    testCoverage,
    docCoverage,
    relatedDocLinks,
    nodesById,
    scanned: files,
    missing
  });
  syncStatsLine();

  let worldRoomLookup: (directory: string) => { shape: ChamberShape; folder: string } | undefined = () => undefined;
  let hasWorldMapBoard: () => boolean = () => false;
  let resolveWorldDoorExitFn: (fileIds: readonly string[], openDirs: readonly string[]) => WorldDoorExitTarget | null = () => null;
  let exitToWorldMapFn: (target: WorldDoorExitTarget, left?: Leaving) => void = () => {};

  const forceGraphView = createForceGraphView({
    rootName,
    ...(bundle.nestedRepositories && bundle.nestedRepositories.length > 0 ? { nestedRepositories: bundle.nestedRepositories } : {}),
    getPath: () => localView.getActivePath()?.nodeIds,
    onStepPath: delta => stepActivePath(delta),
    worldRoomOfDirectory: directory => worldRoomLookup(directory),
    hasWorldMap: () => hasWorldMapBoard(),
    resolveWorldDoorExit: (fileIds, openDirs) => resolveWorldDoorExitFn(fileIds, openDirs),
    onExitToWorldMap: target => exitToWorldMapFn(target),
    state,
    graphData,
    nodesById,
    resolveLinkEndpoint,
    relatedDocLinks,
    hasBundledDoc: hasBundledDoc,
    onShowBundledDoc: (docPath: string) => {
      showBundledDocInDetailPanel(docPath);
    },
    onToggleNode: nodeId => {
      const again = toggleSpatialNode(nodeId), stays = (state.pins ?? EMPTY_PIN_SET).entries.some(pin => pin.nodeId === nodeId);
      if (stays) showHeld({ file: nodeId, symbol: null });
      else if (smallPanel?.subject?.file === nodeId) smallPanel.hide();
      return again;
    },
    onPoint: pointedAt,
    onInspectNode: focusSidebar,
    onTogglePin: toggleSpatialPin,
    onRecenterNode: recentreOn,
    onShowNodeActions: showNodeActions,
    onShowDirectoryActions: showDirectoryActions,
    onToggleDirectory: toggleSpatialDirectory,
    onCentreDirectory: centreOnDirectory,
    onOpenDirectory: directory => {
      openRetainedDirectory(directory);
      forceGraphView.focusDirectory(directory);
    },
    onCloseDirectory: directory => closeRetainedDirectories([directory]),
    onShown: (shown, total, groups, alone, kind = "files") => {
      if (shownFiles?.shown === shown && shownFiles.total === total && shownFiles.groups === groups && shownFiles.alone === alone && shownFiles.kind === kind) return;
      shownFiles = { shown, total, groups, alone, kind };
      syncStatsLine();
    },
    initialPopped,
    onPoppedChange: () => persistExploration(),
    onFloor: (floor, framed, side) => layRoom(floor, framed, side),
    onNearer: nearer => passage.into(nearer),
    // The browser took the 3D drawing back, or gave it back (2026-12-04). Lost, 3D is not offered and the 3D control says
    // why; a person in 3D is shown the 2D map of the same subject unless the drawing comes back within the grace. Given
    // back, 3D is offered again, and a person whom the loss moved to 2D, and who has not chosen a perspective since, is
    // shown 3D again where they were.
    onContextLost: lost => {
      threeDLost = lost;
      window.clearTimeout(lossTimer);
      if (lost && state.perspective === "3d") {
        lossTimer = window.setTimeout(() => {
          if (!threeDLost || state.view !== "map" || state.perspective !== "3d") return;
          movedByLoss = true;
          changePerspective("2d");
        }, LOST_GRACE_MS);
      } else if (!lost && movedByLoss) {
        movedByLoss = false;
        if (state.view === "map" && state.perspective === "2d") changePerspective("3d");
      }
      syncPerspectiveControls();
    },
    onUnshownConnections: count => {
      if (count === spatialUnshownConnections) return;
      spatialUnshownConnections = count;
      syncPerspectiveControls();
    },
    // The spheres' backing marks read the 2D cards' own facts (the trial of 2026-11-27).
    testCoverage,
    docCoverage
  });

  // Where the pointer last went down: what is pressed in 3D stands there.
  let lastPress: { x: number; y: number; at: number } | null = null;
  window.addEventListener("pointerdown", event => { lastPress = { x: event.clientX, y: event.clientY, at: performance.now() }; }, { capture: true, passive: true, signal: lifecycle.signal });
  nameLine = createNameLine(requireElement("views"));
  smallPanel = createSmallPanel(requireElement("views"), {
    graph: withMissing(graphData, missing),
    node: shownNode,
    endpoint: resolveLinkEndpoint,
    allowed: file => { const node = shownNode(file); return !!node && fileAllowedByFilters(node.archetype, state.filters); },
    about: (node, symbol) => localView.aboutOf(node, symbol ?? undefined),
    isPinned: ({ file, symbol, part }) => part === undefined && (state.pins ?? EMPTY_PIN_SET).entries.some(pin => pin.nodeId === file && pin.symbol === (symbol ?? "*")),
    isMirrored: () => !inScene() && state.perspective === "2d" && isMirrored(effectiveReads(state)),
    spotOf: ({ file, symbol }) => inScene() ? null : state.perspective === "2d" ? localView.spotOf(file, symbol) : lastPress && performance.now() - lastPress.at < 1000 ? lastPress : null,
    // In the scene every file has its place, and the names stand in the order of the alphabet.
    heightOf: file => inScene() ? 0 : state.perspective === "2d" ? localView.heightOf(file) : (state.pins ?? EMPTY_PIN_SET).entries.some(pin => pin.nodeId === file) ? 0 : null,
    pin: ({ file, symbol }) => { if (inScene() || state.perspective === "3d") toggleSpatialPin(file); else { localView.keepPlace(file, symbol); if (symbol === null && smallPanel?.isPinned) unpinNode(file); else pressPin(file, symbol ?? "*"); } smallPanel?.refresh(); },
    read: ({ file, symbol }) => { const node = nodesById.get(file); if (!node) return; if (state.perspective === "2d" && !inScene()) void localView.readNode(node, symbol ?? undefined); else focusSidebar(node, symbol ?? undefined); },
    buttonOf: ({ file, symbol }) => !inScene() && state.perspective === "2d" ? localView.buttonOf(file, symbol) : null,
    light: end => { if (inScene()) scene?.ask?.light(end?.file ?? null); else if (state.perspective === "3d") forceGraphView.lightNode(end?.file ?? null); else localView.lightEnd(end); },
    go: end => {
      if (inScene()) { if (missing.byId.has(end.file)) showHeld({ file: end.file, symbol: null }); else scene?.goTo(end.file); return; }
      if (state.perspective === "2d") { void localView.hop(end); return; }
      forceGraphView.lightNode(null);
      // The room has no frame for a file that is not there: the panel says who names it.
      if (missing.byId.has(end.file)) { showHeld({ file: end.file, symbol: null }); return; }
      if (!(state.pins ?? EMPTY_PIN_SET).entries.some(pin => pin.nodeId === end.file)) retainNode(end.file);
      showHeld({ file: end.file, symbol: null });
      forceGraphView.focusNode(end.file);
    },
    followed: subject => state.perspective === "2d" ? localView.followed(subject) : null,
    showsAll: part => localView.showsAll(part),
    toggleAll: part => localView.toggleAll(part),
    goToPart: part => localView.goToPart(part),
    closed: () => { if (!inScene()) { localView.letGo(); return false; } scene?.ask?.release(); return true; }
  }, lifecycle.signal);

  let activeHistory: BundledHistory | undefined = bundle.history;

  // The history of the Local Map: the scrubber and the step panel over the chunked binary pack the bundle carries
  // (or one attached via File.slice), one control over both perspectives whose moment holds across a switch between them.
  const historyControl = createHistoryControl({
    parent: requireElement("views"),
    room: requireElement("main"),
    bundled: activeHistory,
    preloaded: hosted?.history,
    ...(bundle.nestedRepositories && bundle.nestedRepositories.length > 0 ? { nestedRepositories: bundle.nestedRepositories } : {}),
    load: () => mountOptions.historySource
      ? openHistoryFromSource(mountOptions.historySource, activeHistory?.file ?? "embedded history")
      : loadHistory(activeHistory!.file),
    nodesById,
    onMoment: (moment, renames, energy, changes) => {
      shownMoment = moment;
      // The path and the reach are asked again over the moment's wires, and the absences said, before the picture is drawn.
      const origin = newestOf(state.held, "map");
      if (origin && state.destination) reportPath(origin, state.destination, false);
      syncRetainedWords();
      forceGraphView.setMoment(moment, renames, energy, changes);
      // The 2D map (2026-11-19): while the thumb drags, its cards keep their places and only light or fade; at rest the
      // picture is drawn at the moment and settles with the map's own move.
      localView.setMoment(moment, changes ?? moment, energy !== 0);
      if (state.inspection) renderInspection();
      syncReaderNote();
      syncStatsLine();
    },
    // A drag let go: both maps settle at the moment its last step placed.
    onSettle: () => { forceGraphView.settle(); localView.settle(); },
    onCommit: commit => {
      if ((state.historyCommit ?? null) === commit) { syncPerspectiveControls(); return; }
      if (commit !== null && arrivalForward?.when !== undefined) delete arrivalForward.when;
      state.historyCommit = commit;
      persistExploration();
    },
    onAuthors: shown => {
      state.showAuthors = shown;
      persistExploration();
    },
    onPinFile: path => {
      const node = nodesById.get(path);
      if (node) pinHit({ kind: "file", node });
    },
    hasDocument: hasBundledDoc,
    onReadDocument: path => openInspection({ kind: "bundled-doc", path }),
    // A history opened shows its own moments: a scan trial under way ends, and 2D settles once clear of the dock.
    onOpenChange: () => {
      if (historyControl.isOpen()) {
        scanPlay.stop();
        syncPerspectiveControls();
        if (state.view === "map" && state.perspective === "2d") {
          requestAnimationFrame(() => {
            if (historyControl.isOpen() && state.view === "map" && state.perspective === "2d") {
              localView.settleIntoFrame({ zoomOutToFit: true });
            }
          });
        }
        return;
      }
      syncPerspectiveControls();
    },
    // The scrubber's speed is Tuning's Play Rate, chosen where play is (2026-10-31).
    onPlayRate: rate => {
      state.tuning.history.playRate = rate;
      schedulePersistUi();
      syncTuningControls();
      syncPerspectiveControls();
    }
  });

  historyDirectoriesLive = (dir: string): boolean => historyControl.hasDirectory(dir) || preloadedDirs.has(dir);
  historyDirectoriesCount = (): number => historyControl.commits().length + preloadedDirs.size;

  // The way down from the World Map (Tuning's Way Down): at Carries The Question, the default, a thing opens
  // with the files that carry its wires pinned, a wire as the files at its two ends, and two things as the path between
  // their folders; each is the Local Map's own pins or path, so its address is the Local Map's.
  const carriesQuestion = (): boolean => state.tuning.localMap.wayDown === "question";
  /** The thing pinned on the board: where the bar's path starts while the World Map is shown and the question is carried. */
  let boardThing: { name: string; folder: string } | null = null;
  /** What the last way down could not pin, said above the map until the pins change. */
  let wayDownNote: { pins: string; text: string } | null = null;
  const pinsKey = (): string => JSON.stringify(state.held.things.filter(thing => !isBoardHeld(thing)).map(formatHeld));

  /** Appends or promotes Local Map held items without dropping existing Local Map or World Map board pins. */
  const retainLocalHeld = (nextLocal: readonly Held[]): void => {
    if (nextLocal.length === 0) return;
    const dedupedNext: Held[] = [];
    const nextKeys = new Set<string>();
    for (const item of nextLocal) {
      const key = formatHeld(item);
      if (nextKeys.has(key)) continue;
      nextKeys.add(key);
      dedupedNext.push(item);
    }
    const kept = state.held.things.filter(thing => isBoardHeld(thing) || !nextKeys.has(formatHeld(thing)));
    state.held = { things: [...kept, ...dedupedNext] };
  };

  // Maps grouped unmatched wall capsules (`ghost-group:<piece>:<wall>`) cleanly into the unified Pin Tray
  // while keeping shareable Format 4 links strictly canonical.
  const ghostGroupFocusByHeldKey = new Map<string, WorldFocus>();
  const isGhostGroupHeld = (thing: Held): boolean =>
    !isReference(thing) && thing.kind === "door" && ghostGroupFocusByHeldKey.has(formatHeld(thing));
  const boardFocusToHeld = (focus: WorldFocus): Held | undefined => {
    const canonical = focusHeld(focus);
    if (canonical) return canonical;
    if (focus.kind !== "door" || !focus.id.startsWith("ghost-group:")) return undefined;
    const rest = focus.id.slice("ghost-group:".length);
    const colon = rest.indexOf(":");
    const piece = colon > 0 ? rest.slice(0, colon) : rest;
    const wall = colon > 0 ? rest.slice(colon + 1) : "";
    if (!piece) return undefined;
    const baseHeld: Held = { kind: "door", name: `${piece}?group.unmatched references` };
    const baseKey = formatHeld(baseHeld);
    const existing = ghostGroupFocusByHeldKey.get(baseKey);
    if (!existing || existing.id === focus.id) {
      ghostGroupFocusByHeldKey.set(baseKey, focus);
      return baseHeld;
    }
    const wallHeld: Held = { kind: "door", name: `${piece}?group.unmatched references (${wall})` };
    ghostGroupFocusByHeldKey.set(formatHeld(wallHeld), focus);
    return wallHeld;
  };
  const boardHeldToFocus = (thing: Held): WorldFocus | undefined =>
    heldFocus(thing) ?? ghostGroupFocusByHeldKey.get(formatHeld(thing));

  /** Projects the board entries of a held list plus Built on, Show Connections, and derived slice into WorldMapController's URL state. */
  const worldUrlStateOf = (
    heldList: HeldList,
    builtOn: boolean | undefined,
    connections: boolean | undefined,
    slice: WorldSlice | null = worldSlice
  ): WorldMapUrlState | undefined => {
    if (!bundle.board) return undefined;
    const focuses: WorldFocus[] = [];
    for (const thing of heldList.things) {
      if (!isBoardHeld(thing)) continue;
      const focus = boardHeldToFocus(thing);
      if (focus) focuses.push(focus);
    }
    const pinned = focuses.length > 0 ? focuses[focuses.length - 1] : null;
    const pins = focuses.length > 1 ? focuses.slice(0, -1) : [];
    const underLayer = builtOn === true;
    if (!pinned && !underLayer && connections === undefined && !slice) return undefined;
    return {
      ...(pinned ? { pinned } : {}),
      ...(pins.length > 0 ? { pins } : {}),
      ...(underLayer ? { under: true } : {}),
      ...(connections !== undefined ? { connections } : {}),
      slice
    };
  };

  /**
   * Lands a way down on the Local Map: the files given pinned (retaining any earlier Local Map pins), the directories given opened, framed with
   * the cards the lines of what was brought reach; where more files carry the question than one picture is asked to
   * hold, the report above the map says how many of them are pinned, and the page's status region says it once.
   *
   * Scale-consistent World → Local entry matrix (owner, 2026-12-05 Turn 9 & 2026-12-06 Turn 2):
   * - Door entry (`openDoorInLocalMap`): always the 2D Local Map, pinned & focused on the exact declaring symbol.
   * - System tile, 2D the remembered perspective: the 2D Local Map, the files that carry its wires pinned + framed;
   *   where it has none, or under Folder Alone, its folder opened.
   * - System tile, 3D the remembered perspective: the 3D Local Map, scoped to the folder with nothing pinned
   *   (the opened folder in 2D if WebGL is unavailable).
   * - Wire entry (`openWireInLocalMap`): the 2D Local Map, caller + server files pinned + framed.
   */
  const landWayDown = (
    files: readonly string[],
    directories: readonly string[],
    folder: string | null,
    left: string | null,
    room = false
  ): void => {
    leavePath();
    state.discovery = null;
    retainLocalHeld([
      ...files.map((path): Held => ({ kind: "file", path })),
      ...directories.map((path): Held => ({ kind: "folder", path }))
    ]);
    state.selectedNode = null;
    closeInspection(false);
    const entry = room ? { perspective: "3d" as const, spatialLayout: state.spatialLayout } : resolveWorldThingEntry({
      wireFilesCount: files.length,
      currentPerspective: state.perspective,
      currentSpatialLayout: state.spatialLayout
    });
    state.spatialLayout = entry.spatialLayout;
    // The line that counts what is not pinned stands before the map is drawn, so that the arrival is framed in the room
    // the line leaves it: set after, the line pushed the map down and the opened folder's label under itself.
    wayDownNote = left ? { pins: pinsKey(), text: left } : null;
    // Another picture is owed before the map is shown. Shown alone, it keeps the one it had: whoever had been in one
    // building and came out by the wheel or by the board's button found that one again in the next (until December 28).
    localView.render();
    changePerspective(entry.perspective, null);
    // A folder entered is framed with what its lines reach in 2D, and as its directory's scope in 3D.
    if (folder !== null && state.perspective === "2d") localView.arriveWithLines(folder);
    else if (state.perspective === "3d") {
      if (directories.length === 1 && files.length === 0) forceGraphView.focusDirectory(directories[0]);
      else if (files.length) forceGraphView.fit();
    }
    if (left) announce(left);
    persistExploration();
  };

  /** The words for the files a way down left unpinned; null when it pinned them all. */
  const leftWords = (pinned: number, total: number, of: string): string | null =>
    pinned < total ? `${pinned} of the ${total} files that carry ${of} are pinned` : null;

  /**
   * What one picture holds of the files a way down carries: those whose cards, with the files a line joins to them,
   * which the Local Map draws beside a pin, stay within the budget (`heldFiles`).
   */
  let wiredTo: Adjacency | null = null;
  let wiredToWithDocs: Adjacency | null = null;
  const heldOf = (files: readonly string[], least: number): { files: string[]; total: number } => {
    const showDocs = state.filters.showDocs !== false;
    const wired = showDocs
      ? (wiredToWithDocs ??= adjacencyOf(withRelatedDocuments(graphData, relatedDocLinks).links))
      : (wiredTo ??= adjacencyOf(graphData.links.filter(link => link.kind !== "related-doc" && link.kind !== "cited-by")));
    return heldFiles(files.filter(file => nodesById.has(file)), file => [...wired.dependents(file), ...wired.dependencies(file)], least);
  };

  // ---------------------------------------------------------------------------
  // In and out of the buildings of the World Map (views/passageStage.ts)
  // ---------------------------------------------------------------------------
  interface PortalContact {
    x: number;
    y: number;
    radius: number;
  }
  interface LastPortalContext {
    kind: "door" | "building";
    doorKey?: string;
    pieceName: string;
    nodeId?: string;
    symbol?: string;
    role?: "offers" | "uses";
  }

  let lastPortalContext: LastPortalContext | null = null;

  /** Measures the live 2D Local Map socket (or file hub for file-only evidence) in viewport CSS pixels. */
  const measureLocalPortalContact = (
    nodeId: string | undefined,
    symbol: string | undefined,
    role: "offers" | "uses",
    surfaceEl: HTMLElement
  ): PortalContact | null => {
    const surfaceRect = surfaceEl.getBoundingClientRect();
    if (surfaceRect.width <= 0 || surfaceRect.height <= 0) return null;
    if (surfaceEl.id === "view-map" && nodeId) {
      const card = surfaceEl.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(nodeId)}"]`);
      if (card) {
        const side = role === "offers" ? "outbound" : "inbound";
        const name = nameHere(nodesById.get(nodeId), symbol);
        const row = name ? card.querySelector<HTMLElement>(`[data-key="${CSS.escape(name)}"]`) : null;
        const targetEl = row?.querySelector<HTMLElement>(`.symbol-anchor.dot.${side}`)
          ?? row
          ?? card.querySelector<HTMLElement>(`.symbol-anchor.hub.${side}`)
          ?? card;
        const r = targetEl.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          const isSocket = targetEl.classList.contains("symbol-anchor");
          const radius = isSocket ? Math.max(4, Math.min(7, Math.min(r.width, r.height) / 2)) : 5;
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, radius };
        }
      }
    }
    return {
      x: surfaceRect.left + surfaceRect.width / 2,
      y: surfaceRect.top + surfaceRect.height / 2,
      radius: 5
    };
  };

  /** The building the Local Map is inside of: that of the file it is about, or of the folder that stands open; else that of the whole scan, or everything on the board. */
  insideOf = () => {
    const newest = newestOf(state.held, "map"), path = state.selectedNode?.id ?? (newest && !isReference(newest) && "path" in newest ? newest.path : undefined);
    if (!hasWorldMapBoard()) return undefined;
    return thingHolding(path ?? "") ?? EVERYTHING;
  };
  /** The mark of a door on its way to the pin that serves it, read while the picture inside settles, or as it stood when one left. */
  const markOf = (doorKey: string | undefined, pin: () => PortalContact | null): DoorMark | null => {
    const frame = doorKey === undefined ? null : worldMapView.api?.getDoorPortalFrame(doorKey);
    if (!frame) return null;
    const pal = activePalette(), board = shownWorldTheme() === "dark" ? pal.world.dark : pal.world.light;
    return {
      onWall: () => { const now = worldMapView.api?.getDoorPortalFrame(doorKey!); return now ? markShape(now.glyphCorners, now.shape === "circle") : null; },
      pin, line: [board[frame.role], pal.role[frame.role]], ground: [board.board, pal.ground.card]
    };
  };

  /** What one leaves the Local Map by, read while it still stands: its building, and the door one came in by where that is a door of this building. */
  const leaving = (): Leaving => {
    if (state.view !== "map" || !bundle.board) return null;
    const flat = state.perspective === "2d", came = lastPortalContext, building = insideOf() ?? came?.pieceName, door = came?.kind === "door" && came.pieceName === building ? came : null;
    return { inside: flat ? "plan" : "room", building, doorKey: door?.doorKey, contact: door && measureLocalPortalContact(door.nodeId, door.symbol, door.role ?? "offers", requireElement(flat ? "view-map" : "view-graph")) };
  };
  /** Out of it, once the board stands as it is to be left. */
  const crossOut = (left: Leaving): void => {
    if (left) passage.fly({ into: false, building: left.building, inside: left.inside, door: markOf(left.doorKey, () => left.contact) });
  };
  /**
   * Whoever leaves a plan for the board by a press passes through its room as the wheel does, where that stands ready;
   * a room that still had to be made would keep them waiting. The room is only passed through: coming back leads to the plan.
   */
  const throughRoom = (go: (left: Leaving) => void): void => {
    if (passage.passesRoom()) {
      const hand = new HandTurn(true);
      hand.lead(1);
      passingThrough = true;
      changePerspective("3d", state.selectedNode, hand);
      pendingPerspective = () => {
        const left = leaving();
        passingThrough = false;
        state.perspective = "2d";
        go(left);
      };
    } else go(leaving());
  };
  /** Into a building, once its inside is the view shown, through a door or else through its roof. */
  const crossIn = (building: string | undefined, door?: { key: string; file: string; symbol: string | undefined; role: "offers" | "uses" }): void => {
    if (state.view === "map") passage.fly({
      into: true, building, inside: state.perspective === "3d" ? "room" : "plan",
      door: door && markOf(door.key, () => measureLocalPortalContact(door.file, door.symbol, door.role, requireElement("view-map")))
    });
  };

  // Opening a thing is a new Local Map scope routed scale-consistently by World Map mode and Tuning's Way Down.
  const openThingInLocalMap = (thing: OpenedThing): void => {
    const fromWorld = state.view === "world";
    lastPortalContext = { kind: "building", pieceName: thing.name };
    // The wheel leads into the room, and from the room to a file's card.
    const room = Boolean(thing.byHand) && threeDOffered();
    // Whoever last looked at a system in 3D enters this one in 3D, on its folder: there its doorways show the wires.
    const held = room ? { files: thing.doorFile ? [thing.doorFile] : [], total: thing.doorFile ? 1 : 0 } : heldOf(state.perspective === "3d" ? [] : thing.wireFiles ?? [], 0);
    // When WebGL is unavailable and a lone-folder building maps to the root (`""`), open the root directory in
    // 2D so the reader arrives on its folder grid.
    const rootGridFallback = !thing.folder && held.files.length === 0 && !threeDOffered();
    landWayDown(
      held.files,
      // An empty folder already spans this scan in 3D. Retaining it as an open directory there would switch on
      // Whole and tear open every folder before the reader has chosen a single file.
      thing.folder ? [thing.folder] : rootGridFallback ? [""] : [],
      thing.wireFiles && thing.folder ? thing.folder : null,
      leftWords(held.files.length, held.total, `${thing.name}'s wires`),
      room
    );
    if (fromWorld) crossIn(thing.name);
  };

  const resolveOpenedDoorKey = (door: OpenedDoor): string => {
    if (door.role === "offers") return offersDoorId(door.piece, door.name);
    const direct = usesDoorId(door.piece, door.name);
    const known = worldMapView.api?.doors() ?? [];
    if (known.includes(direct)) return direct;
    const stripped = usesDoorId(door.piece, door.name.replace(/^to\s+/iu, ""));
    return known.includes(stripped) ? stripped : direct;
  };

  /**
   * Drifts through a World Map door straight into the 2D Local Map, pinned and focused on the exact
   * declaring symbol (or calling file for a `uses` door) so the doorway's inbound and outbound connections draw at once.
   */
  const openDoorInLocalMap = (door: OpenedDoor): void => {
    const node = nodesById.get(door.file);
    if (!node) return;
    const fromWorld = state.view === "world";
    if (fromWorld && !carriesQuestion()) {
      // Clearing the board and entering the file are one move. Leave the original door
      // or system panel on the previous entry so Back can reopen it.
      stepWithinPlace();
      worldMapView.api?.clearAllPins();
    }
    const doorKey = resolveOpenedDoorKey(door);
    const portal = fromWorld ? worldMapView.api?.getDoorPortalFrame(doorKey) ?? null : null;
    lastPortalContext = {
      kind: "door",
      doorKey,
      pieceName: door.piece,
      nodeId: node.id,
      symbol: door.symbol,
      role: portal?.role ?? door.role
    };
    leavePath();
    state.discovery = null;
    const doorHeld: Held = door.symbol
      ? heldOfPress(scanAddressGround, node.id, door.symbol)
      : { kind: "file", path: node.id };
    retainLocalHeld([doorHeld]);
    closeInspection(false);
    wayDownNote = null;
    state.selectedNode = null;
    state.spatialLayout = "flow";
    changePerspective("2d", node);
    localView.focusNode(node.id, door.symbol);
    persistExploration();
    if (fromWorld && portal) crossIn(door.piece, { key: doorKey, file: node.id, symbol: door.symbol, role: portal.role });
  };

  /** A wire opens as the files at its two ends, both pinned: the file that calls and the file that serves. */
  const openWireInLocalMap = (wire: { from: string; to: string; files: string[] }): void => {
    const held = heldOf(wire.files, 2);
    if (held.files.length === 0) return;
    landWayDown(held.files, [], null, leftWords(held.files.length, held.total, `the wire between ${wire.from} and ${wire.to}`));
  };

  const rowOf = (file: string, slug?: string): string | undefined => referenceRowName(bundle.graph, file, slug);

  /** Follow one reference. The other actions on the panel still explore a file or the whole bundle of wires. */
  const openReference = (line: WireLine): void => {
    const from = rowOf(line.from, line.fromSymbol);
    const to = rowOf(line.to, line.toSymbol);
    clearPathResult(false);
    closeInspection(false);
    state.discovery = null;
    const fromHeld: Held = from ? heldOfPress(scanAddressGround, line.from, from) : { kind: "file", path: line.from };
    retainLocalHeld([fromHeld]);
    state.selectedNode = null;
    state.perspective = "2d";
    wayDownNote = null;
    state.destination = { kind: "file", nodeId: line.to, ...(to ? { symbol: to } : {}) };
    pathReference = referenceKey(line);
    pathReferenceValue = referenceOfLine(bundle.graph, line) ?? null;
    pathReferenceMissing = false;
    runPath();
  };

  // The authored board can differ from a Markdown file at the same path, e.g. with a separately supplied scan.
  const boardPath = bundle.board?.path;
  let pendingBoardBook: HTMLButtonElement | null = null;
  let sharePopoverHandle: { close(returnFocus?: boolean): void } | null = null;
  let storyTeller: StoryTeller | null = null;
  let storyButton: HTMLButtonElement | null = null;
  const worldMapView = createWorldMapView({
    root: requireElement("world-root"),
    lowerLeft: () => storyTeller?.place ? storyTeller.element : null,
    rememberHistoryEntry,
    landed: () => passage.landed(),
    graph: bundle.graph,
    board: bundle.board,
    rootName,
    storageKey: mountOptions.boardStorageKey,
    sampleRoots: bundle.sampleRoots,
    ...(bundle.nestedRepositories && bundle.nestedRepositories.length > 0 ? { nestedRepositories: bundle.nestedRepositories } : {}),
    scannedInPage,
    onReadBoard: boardPath && bundledMarkdown?.[boardPath] === bundle.board?.text
      ? () => openInspection({ kind: "bundled-doc", path: boardPath })
      : undefined,
    onBoardBook: button => {
      pendingBoardBook = button;
      frame?.setBoardBook(button, ...storyButton ? [storyButton] : []);
    },
    onToggleAppearance: trigger => {
      itemMenu.close();
      sharePopoverHandle?.close(false);
      frame?.toggleKey(trigger);
    },
    onThemeChange: () => {
      frame?.sync();
      if (sharePopoverHandle) syncSharedSettings();
    },
    initialState: worldUrlStateOf(state.held, state.builtOn, initialWorldConnections, worldSlice),
    initialSlice: worldSlice,
    onSliceChange: next => {
      worldSlice = next;
      if (state.view === "world") persistExploration();
    },
    onStateChange: boardState => {
      const localThings = state.held.things.filter(thing => !isBoardHeld(thing));
      const boardFocuses: WorldFocus[] = [
        ...boardState.pins,
        ...(boardState.pinned ? [boardState.pinned] : [])
      ];
      const boardThings: Held[] = [];
      const seenBoard = new Set<string>();
      for (const focus of boardFocuses) {
        const held = boardFocusToHeld(focus);
        if (!held) continue;
        const key = formatHeld(held);
        if (seenBoard.has(key)) continue;
        seenBoard.add(key);
        boardThings.push(held);
      }
      state.held = { things: [...localThings, ...boardThings] };
      state.builtOn = boardState.under || undefined;
      const connectionsChanged = state.showConnections?.world !== boardState.connections;
      state.showConnections = { ...(state.showConnections ?? {}), world: boardState.connections };
      if (connectionsChanged) syncSharedSettings();
      if (pinTrayReady) syncRetainedWords();
      if (state.view === "world") persistExploration();
    },
    onOpenFile: (file: string) => {
      const node = nodesById.get(file);
      if (node) {
        openLocalViewForNode(node);
      }
    },
    onOpenDirectory: (directory: string) => {
      centreOnDirectory(directory);
    },
    onOpenThing: openThingInLocalMap,
    onNearer: name => passage.nearer(name),
    onApproach: ({ name, folder }) => makeRoom(name, true, folder),
    leftJustNow: () => passage.leftJustNow(),
    onOpenDoor: openDoorInLocalMap,
    carriesQuestion,
    onOpenWire: openWireInLocalMap,
    onOpenReference: openReference,
    onPoint: what => nameLine?.point(what),
    onLast: what => sayLast("world", what),
    saidOn: road => worldMapView.stories.flatMap(story => story.steps).find(step => {
      const thing = thingOfStep(step), focus = thing && boardHeldToFocus(thing);
      return focus?.kind === "road" && focus.id === road;
    })?.words,
    onPinnedThing: thing => {
      boardThing = thing;
      if (pinTrayReady) syncRetainedWords();
    }
  });
  if (scannedInPage && bundle.board && document.body?.dataset.scannerPage === "true" && document.body?.dataset.readOnlyShare !== "true") {
    const addFolderLot = mountAddFolderLot(requireElement("view-world"), {
      onAddFolder: () => {
        const trigger = document.getElementById("scanner-add-folder-btn");
        if (trigger instanceof HTMLElement) trigger.click();
      }
    });
    cleanups.push(() => addFolderLot.dispose());
  }
  /** The way between the board and the insides of its buildings: the plan in 2D and the room in 3D (views/passageStage.ts). */
  /** Until when the bars turn from light to dark or back. */
  let lightTurns = 0;
  /** While the scene has the 2D map laid out for a file one is on the way to. */
  let leadsDown = false;
  /** Whether one stands out on the light board in the scene. */
  /** The subject the scene has last been led to, or was asked to pass over: drawing anew leads nobody back there. */
  let ledTo: string | undefined;
  /** Brings a file or a folder to the eye in the one scene, where that is what one sees; says whether it did. */
  const seenInScene = (path: string): boolean => {
    if (!scene?.on || scene.flat) return false;
    ledTo = nodesById.has(path) ? path : state.selectedNode?.id;
    return scene.goTo(path);
  };
  const passage = createPassage({
    board: worldMapView, plan: localView, room: forceGraphView, building: () => scene?.on ? undefined : insideOf(),
    shown: () => state.view !== "map" ? null : state.perspective === "3d" ? "room" : "plan",
    show: what => {
      if (what === "inside") { changePerspective(state.perspective, state.selectedNode); return; }
      historyControl.leave();
      viewBehindSources = "world";
      setActiveView("world", state.perspective);
      state.view = "world";
      renderCurrentView("show");
      persistExploration();
    },
    buildingOf: file => {
      const building = thingHolding(file), stands = building === undefined || building === insideOf() ? undefined : document.querySelector(`#view-world .w-piece[data-piece="${CSS.escape(building)}"]`)?.getBoundingClientRect();
      return stands?.width ? { x: stands.x + stands.width / 2, y: stands.y + stands.height / 2 } : null;
    },
    rooms: () => !scene?.on && threeDOffered() && !roomsAreSlow,
    roomReady: () => {
      if (state.view === "map" && state.perspective === "2d") makeRoom("", true);
      return Boolean(roomAhead?.ready && roomAhead.of === "");
    },
    turn: hand => {
      const { held, selectedNode } = state, from = state.perspective, file = hand.into?.file;
      const back = (): void => {
        state.held = held;
        state.selectedNode = selectedNode;
        state.perspective = from;
        setActiveView("map", from);
        renderCurrentView(file === undefined ? "show" : "change");
        persistExploration();
      };
      if (file !== undefined) {
        // What was lit before is no longer what one goes to.
        localView.letGo();
        retainLocalHeld([{ kind: "file", path: file }]);
        localView.render();
      }
      changePerspective(hand.out ? "3d" : "2d", selectedNode, hand, back);
    }
  });
  cleanups.push(() => passage.dispose());
  // The one scene, beside the views there are: it has the page's own 2D map as the last thing that opens.
  const sceneReady = (): Pick<Parameters<typeof sceneInExplorer>[0], "ready" | "opens"> => {
    const { scene: carried } = mountOptions, beside = bundle.scene?.file;
    return carried ? { ready: carried as () => Promise<SceneData>, opens: true } : beside === undefined ? {} : { ready: async signal => {
      const answer = await fetch(beside, { signal });
      if (!answer.ok) throw new Error(`${beside}: ${answer.status}`);
      return await answer.json() as SceneData;
    } };
  };
  scene = graphData.nodes.length === 0 ? null : sceneInExplorer({
    host: requireElement("view-scene"), map: requireElement("view-map"), graph: bundle.graph, board: bundle.board, aside: bundle.sampleRoots ?? [], name: rootName, ...sceneReady(), ...(mountOptions.planting ? { planting: mountOptions.planting } : {}), places: requireElement("scene-crumbs"),
    parent: requireElement("views"), room: requireElement("main"), desk: requireElement("scene-desk"),
    dark: () => worldMapView.theme() === "dark", lines: () => worldMapView.connections(), kinds: kind => fileAllowedByFilters(kind, state.filters), light: () => { worldMapView.toggleTheme(); syncPerspectiveControls(); },
    held: path => { if (path === null) smallPanel?.hide(); else if (nodesById.has(path)) smallPanel?.show({ file: path, symbol: null }); },
    pointed: what => nameLine?.point(what),
    pressed: what => nameLine?.last(what),
    show: path => {
      const node = nodesById.get(path);
      if (!node) return;
      leadsDown = true;
      ledTo = path;
      try {
        state.selectedNode = node;
        centredDirectory = null;
        state.discovery = null;
        state.view = "map";
        state.perspective = "2d";
        setActiveView("map", "2d");
        localView.prepareArrival();
        renderCurrentView("change");
      } finally {
        leadsDown = false;
      }
    },
    subject: () => state.selectedNode?.id,
    at: () => state.view === "world" ? null : state.selectedNode?.id ?? centredDirectory ?? insideOf() ?? "",
    went: on => {
      document.body.classList.toggle("scene-on", on);
      ledTo = state.selectedNode?.id;
      document.body.classList.remove("scene-flat");
      // One bar of time, one help and one panel, whichever way one looks.
      if (on) historyControl.leave();
      smallPanel?.hide();
      nameLine?.point(null);
      nameLine?.last(on ? null : lastIn.get(state.view) ?? null);
      setLocalHelpOpen(false);
      frame?.closePopovers(false);
      syncStoryButton();
      frame?.sync();
      forceGraphView.setActive(!on && state.view === "map" && state.perspective === "3d");
      if (on) return;
      document.body.classList.toggle("world-active", state.view === "world");
      renderCurrentView("show");
      // The board lies round the 2D map again, now that the map has its own size back.
      if (state.view === "map" && state.perspective === "2d") requestAnimationFrame(() => requestAnimationFrame(() => localView.restand()));
    },
    // The page's bars are as light as what one sees, as they are on the World Map and in the maps there are.
    outside: yes => {
      if (document.body.classList.contains("world-active") === yes) return;
      document.body.classList.add("light-turns"); clearTimeout(lightTurns); lightTurns = window.setTimeout(() => document.body.classList.remove("light-turns"), 480);
      document.body.classList.toggle("world-active", yes);
    },
    changed: () => persistExploration(),
    front: live => {
      document.body.classList.toggle("scene-flat", live);
      setLocalHelpOpen(false);
      if (live) { localView.show(); persistExploration(); } else syncPerspectiveControls();
    }
  });
  cleanups.push(() => scene?.dispose());
  // Other colours are for the picture too, and that is made of them.
  cleanups.push(whenPaletteChanges(() => scene?.recolour()));
  layFloor = floor => passage.layPlan(floor);
  layRoom = (floor, framed, side) => passage.layRoom(floor, framed, side);

  storyTeller = createStoryTeller(requireElement("views"), { stand: standOn, dated: () => typeof scene?.shown?.time === "boolean", open: openToldPath, shown: whatIsShown, changed: () => { if (!storyTeller?.place) scene?.ask?.told(); persistExploration(); } }, lifecycle.signal);
  // The board's stories are begun beside its book, by the name their author gave them; and where nobody told how it came to
  // be, the largest changes of its history tell it (scene/landmarks.ts).
  storyButton = iconButton("Stories", TELL_ICON);
  storyButton.className = "frame-story";
  storyButton.append(document.createElement("span"));
  storyButton.addEventListener("click", () => {
    const [first, ...more] = stories(), begin = (story: ToldStory): void => void storyTeller?.go({ story, at: 0 });
    if (!more.length) { if (first) begin(first); return; }
    const box = storyButton.getBoundingClientRect();
    itemMenu.show({ x: box.left, y: box.bottom + 4 }, stories().map(story => ({ label: story.title, run: () => begin(story) })), undefined, "Stories");
  });
  /** Every story there is to be told now. */
  function stories(): ToldStory[] { return [...worldMapView.stories, ...scene?.on && scene.landmarks ? [scene.landmarks] : []]; }
  function syncStoryButton(): void {
    const [first, ...more] = stories();
    storyButton!.hidden = !first;
    storyButton!.title = more.length ? "Stories" : first?.title ?? "";
    storyButton!.setAttribute("aria-label", storyButton!.title);
    storyButton!.lastElementChild!.textContent = more.length ? String(more.length + 1) : first?.title ?? "";
  }
  syncStoryButton();
  /** The view and what is held in it, as one text: a story's step has been left once this changes. */
  function whatIsShown(): string {
    if (inScene()) return new URL(scene!.address("https://live-docs.invalid/")).search;
    return JSON.stringify([state.view, state.perspective, state.held.things.map(formatHeld)]);
  }
  const isWay = (thing: Held): boolean => isReference(thing) && isBoardHeld(thing);
  /** A step of a story, on the board or in a system; with nothing to press, a whole way at once on the board. */
  async function standOn(thing: Held | null, before: readonly Held[], still: () => boolean): Promise<void> {
    // A path drawn whole gives way to its telling.
    if (state.destination) leavePath();
    // In the scene a step is gone to as one would go oneself, down to the 2D map of its file; what it says of a name is pressed there.
    if (scene?.on && scene.ask && storyTeller?.place) {
      const { story, at } = storyTeller.place;
      await scene.ask.tell(story.steps, at);
      if (still() && scene.flat && thing && !isReference(thing) && (thing.kind === "row" || thing.kind === "internals")) await localView.hop({ file: thing.path, symbol: thing.kind === "row" ? rowHeadingOf(thing) ?? null : INTERNAL_SYMBOL, side: "usedBy" });
      return;
    }
    if (thing) { await standOnStep(thing, before, still); return; }
    await outToBoard(still);
    if (still()) worldMapView.stand(before.flatMap(held => boardHeldToFocus(held) ?? []), null);
  }
  /**
   * What a story does at each step: it presses what the step is about, as a person would. Between two systems it goes
   * out through the door it came in by, over the board, and in at the next one (the owner, 2026-12-12). The lines
   * travelled on the board stay drawn, and inside one system so do the files already told of.
   */
  async function standOnStep(thing: Held, before: readonly Held[], still: () => boolean): Promise<void> {
    if (isBoardHeld(thing)) {
      const focus = boardHeldToFocus(thing);
      if (!focus) return;
      await outToBoard(still);
      if (!still()) return;
      worldMapView.stand(before.filter(isWay).flatMap(held => boardHeldToFocus(held) ?? []), focus);
      return;
    }
    if (!isReference(thing) && thing.kind === "folder") {
      state.held = { things: [] };
      landWayDown([], [thing.path], thing.path, null);
      return;
    }
    if (isReference(thing) || (thing.kind !== "file" && thing.kind !== "row" && thing.kind !== "internals")) return;
    const node = nodesById.get(thing.path), symbol = thing.kind === "row" ? rowHeadingOf(thing) ?? null : thing.kind === "internals" ? INTERNAL_SYMBOL : null;
    if (!node) return;
    const piece = thingHolding(thing.path), told: Held[] = [];
    for (let at = before.length - 1; at >= 0; at--) {
      const earlier = before[at];
      if (isBoardHeld(earlier) || isReference(earlier) || !("path" in earlier) || thingHolding(earlier.path) !== piece) break;
      told.unshift(earlier);
    }
    // Into another system the way leads out over the board, also where the step before stood in a file.
    if (state.view === "map" && piece && worldMapView.api && !told.length && before.length && !isBoardHeld(before.at(-1)!)) {
      await outToBoard(still);
      if (!still()) return;
      worldMapView.stand(before.filter(isWay).flatMap(held => boardHeldToFocus(held) ?? []), { kind: "piece", id: piece });
      await new Promise(resolve => setTimeout(resolve, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500));
      if (!still()) return;
    }
    const key = formatHeld(thing), things = [...told.filter(held => formatHeld(held) !== key), thing];
    const inView = state.view === "map" && state.perspective === "2d";
    if (!inView) {
      const last = before.at(-1);
      const door = state.view === "world" && last && isBoardHeld(last) ? doorInto(last, thing.path) : undefined;
      lastPortalContext = door && piece ? { kind: "door", doorKey: door, pieceName: piece, nodeId: node.id, symbol: symbol ?? undefined, role: "offers" } : piece ? { kind: "building", pieceName: piece } : null;
      const fromWorld = state.view === "world";
      leavePath();
      state.discovery = null;
      closeInspection(false);
      wayDownNote = null;
      state.selectedNode = null;
      state.held = { things };
      // Every step inside is framed as a link would open it, so that a story looks the same however one came to the step.
      localView.prepareArrival();
      changePerspective("2d", node);
      if (fromWorld) {
        crossIn(piece, door ? { key: door, file: node.id, symbol: symbol ?? undefined, role: "offers" } : undefined);
        await passage.landed();
        if (!still()) return;
      }
    } else if (JSON.stringify(state.held.things.map(formatHeld)) !== JSON.stringify(told.map(formatHeld)) && JSON.stringify(state.held.things.map(formatHeld)) !== JSON.stringify(things.map(formatHeld))) {
      state.held = { things };
      renderCurrentView();
    }
    // It is held, as a link to the step holds it: what stood beside an earlier step may show no more of it than a line.
    await localView.hop({ file: node.id, symbol, side: "usedBy" });
    if (!still()) return;
    state.selectedNode = node;
    localView.comeNear();
  }
  /** Out of a system through the door it was entered by, or its roof, where one is not on the board already; the board then stands still. */
  async function outToBoard(still: () => boolean): Promise<void> {
    if (state.view === "world") return passage.landed();
    const inside = state.held.things.flatMap(held => !isReference(held) && "path" in held ? [held.path] : []), left = leaving();
    state.held = { things: [] };
    exitToWorldMapFn(resolveWorldDoorExitFn(inside.slice(-1), []) ?? { pieceName: "", label: "" }, left);
    if (still()) await passage.landed();
  }
  /** The board's thing whose folder holds a file, the nearest where one lies in another. */
  function thingHolding(file: string): string | undefined {
    return worldMapView.things.filter(({ folder }) => under(file, folder)).sort((a, b) => b.folder.length - a.folder.length)[0]?.name;
  }
  /** The door by which what was just told leads into a file's system. */
  function doorInto(last: Held, file: string): string | undefined {
    const to = isReference(last) ? last.to : last;
    if (to.kind !== "door") return undefined;
    const key = boardHeldToFocus(to)?.id;
    return worldMapView.doors.find(door => door.doorKey === key && under(file, door.pieceFolder))?.doorKey;
  }
  /** The path told last, and the question it answers. */
  let toldPath: { story: ToldStory; path: readonly [PathEnd, PathEnd] } | null = null;
  /** The path between two ends as a story nobody wrote, or nothing where none is found. */
  const tellFound = (path: readonly [PathEnd, PathEnd]): ToldStory | undefined => {
    const { route } = findPath(path[0], path[1], pathGround());
    if (route.match === "none") return undefined;
    const story = worldMapView.tell(route), [whole] = story.steps;
    // Between two folders there may be other ways as short, and what runs between them may take none of these.
    if (whole.all && path.some(end => end.kind === "folder")) whole.words = `One shortest way: ${whole.words}`;
    toldPath = { story, path };
    return story;
  };
  /** The path being told, drawn whole with its files. */
  function openToldPath(): void {
    if (!toldPath) return;
    // A whole path is drawn on the 2D map there has long been.
    if (scene?.on) scene.turn(false);
    const [from, to] = toldPath.path;
    // What the last step pressed inside is let go: the whole path is the subject now.
    localView.letGo();
    state.held = { things: [from] };
    state.selectedNode = null;
    state.perspective = "2d";
    state.destination = addressToDestination(to);
    runPath();
    // Only now, so that Back finds the board with its story still told.
    storyTeller?.leave();
  }
  const storyOf = (told: ResolvedLink["story"] | undefined): StoryPlace | null => {
    const story = !told ? undefined : "path" in told ? tellFound(told.path) : stories().find(each => each.title === told.title);
    return story ? { story, at: Math.min(told!.step, story.steps.length - 1) } : null;
  };
  /** A story's place as a link carries it. */
  const storyInLink = ({ story, at }: StoryPlace): LinkStory => story === toldPath?.story
    ? { path: [formatAddress(toldPath.path[0]), formatAddress(toldPath.path[1])], step: at } : { title: story.title, step: at };
  /** Shows the story a link tells of. With nothing held, the step presses what it is about; otherwise the link's own picture stands. */
  const tellStory = (place: StoryPlace | null, held: number): void => {
    if (!place) { if (storyTeller?.place) storyTeller.leave(); }
    else if (held && !place.story.steps[place.at].all) storyTeller?.arrive(place);
    else void storyTeller?.go(place);
  };
  /** The thing a path asked in the bar starts from: the board's pinned thing, while the World Map is shown and the question is carried. */
  const boardQuestion = (): { name: string; folder: string } | null => state.view === "world" && carriesQuestion() ? boardThing : null;
  const thingOfFolder = (folder: string): string | undefined => worldMapView.things.find(thing => thing.folder === folder)?.name;
  worldRoomLookup = (directory: string): { shape: ChamberShape; folder: string } | undefined => {
    const normalized = directory.replace(/^\/+|\/+$/gu, "");
    const toChamberShape = (shape: string): ChamberShape =>
      shape === "drum" ? "drum" : shape === "tile" || shape === "sheet" ? "tile" : "cube";
    let best: { folder: string; shape: ChamberShape } | undefined;
    for (const thing of worldMapView.things) {
      const folder = thing.folder.replace(/^\/+|\/+$/gu, "");
      if (under(normalized, folder)) {
        if (!best || folder.length > best.folder.length) {
          best = { folder, shape: toChamberShape(thing.shape) };
        }
      }
    }
    if (best) return best;
    // A parent directory holding exclusively one World Map primitive shape (e.g. `Database` holding
    // `Database/SqlServer` and `Database/Oracle` drums) inherits that unified room shape.
    let descendantShape: ChamberShape | undefined;
    for (const thing of worldMapView.things) {
      const folder = thing.folder.replace(/^\/+|\/+$/gu, "");
      if (!folder || !folder.startsWith(`${normalized}/`)) continue;
      const shape = toChamberShape(thing.shape);
      if (descendantShape === undefined) descendantShape = shape;
      else if (descendantShape !== shape) return undefined;
    }
    return descendantShape && { shape: descendantShape, folder: normalized };
  };
  hasWorldMapBoard = (): boolean => worldMapView.things.length > 0 || worldMapView.doors.length > 0;
  resolveWorldDoorExitFn = (fileIds: readonly string[], openDirs: readonly string[]): WorldDoorExitTarget | null => {
    if (!hasWorldMapBoard()) return null;
    const normalizedIds = new Set<string>();
    for (const id of fileIds) {
      normalizedIds.add(id);
      const rel = nodesById.get(id)?.codeRelativePath;
      if (rel) normalizedIds.add(rel);
    }
    // 1. Direct match against file-backed World Map exterior doors (`offers:<piece>:<door>`).
    const matchedDoors = worldMapView.doors.filter(door => normalizedIds.has(door.filePath));
    if (matchedDoors.length > 0) {
      const byPiece = new Map<string, typeof matchedDoors>();
      for (const door of matchedDoors) {
        const list = byPiece.get(door.pieceName) ?? [];
        list.push(door);
        byPiece.set(door.pieceName, list);
      }
      const dominant = [...byPiece.entries()].sort((a, b) => {
        const drawnDiff = b[1].filter(d => d.drawn).length - a[1].filter(d => d.drawn).length;
        return drawnDiff || b[1].length - a[1].length || a[0].localeCompare(b[0]);
      })[0];
      const doorsOnPiece = dominant[1].slice().sort((a, b) => Number(b.drawn) - Number(a.drawn) || a.doorName.localeCompare(b.doorName));
      // reportPath verifies both ends of a reference before showing its two hops. Only the destination
      // declares the opening. A direct door entry instead pins the declaring row on its own.
      const row = pathReference
        ? activePathHops.length === 2 && state.destination?.kind === "file" ? state.destination : undefined
        : !state.destination && state.pins?.entries.length === 1 ? state.pins.entries[0] : undefined;
      const exitSelection: WindowExitSelection | undefined = !row ? undefined
        : row.symbol && row.symbol !== "*" && row.symbol !== INTERNAL_SYMBOL
          ? { kind: "row", nodeId: row.nodeId, symbol: row.symbol }
          : { kind: "file", nodeId: row.nodeId };
      const exit = shownMoment ? null : resolveWindowExit(matchedDoors, files, exitSelection);
      if (exit?.kind === "door") {
        const parts = formatDoorTooltipParts(exit.door.pieceName, exit.door.doorName, matchedDoors.length - 1);
        return { pieceName: exit.door.pieceName, doorKey: exit.door.doorKey, ...parts };
      }
      if (exit?.kind === "file") {
        const doorsForFile = doorsOnPiece.filter(door => door.filePath === exit.filePath);
        if (doorsForFile.length === 1) {
          const only = doorsForFile[0];
          const parts = formatDoorTooltipParts(only.pieceName, only.doorName, matchedDoors.length - 1);
          return { pieceName: only.pieceName, doorKey: only.doorKey, ...parts };
        }
        return { pieceName: exit.pieceName, label: exit.pieceName };
      }
      const first = doorsOnPiece[0];
      const parts = formatDoorTooltipParts(first.pieceName, first.doorName, matchedDoors.length - 1);
      return {
        pieceName: first.pieceName,
        doorKey: first.doorKey,
        ...parts
      };
    }
    // 2. Longest folder prefix match from doorway files against World Map pieces.
    const matchPieceForPath = (rawPath: string): string | null => {
      const clean = rawPath.replace(/^\/+|\/+$/gu, "");
      let best: { folder: string; name: string } | undefined;
      for (const thing of worldMapView.things) {
        const folder = thing.folder.replace(/^\/+|\/+$/gu, "");
        if (under(clean, folder)) {
          if (!best || folder.length > best.folder.length) best = { folder, name: thing.name };
        }
      }
      return best?.name ?? null;
    };
    const pieceVotes = new Map<string, number>();
    for (const id of normalizedIds) {
      const pieceName = matchPieceForPath(id);
      if (pieceName) pieceVotes.set(pieceName, (pieceVotes.get(pieceName) ?? 0) + 1);
    }
    if (pieceVotes.size > 0) {
      const winner = [...pieceVotes.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
      return { pieceName: winner, label: winner };
    }
    // 3. Fallback to currently open directory scope against World Map pieces.
    for (const dir of openDirs) {
      const pieceName = matchPieceForPath(dir);
      if (pieceName) return { pieceName, label: pieceName };
      const cleanDir = dir.replace(/^\/+|\/+$/gu, "");
      if (cleanDir) {
        const descendants = worldMapView.things.filter(thing => {
          const folder = thing.folder.replace(/^\/+|\/+$/gu, "");
          return Boolean(folder && folder.startsWith(`${cleanDir}/`));
        });
        if (descendants.length === 1) return { pieceName: descendants[0].name, label: descendants[0].name };
      }
    }
    return { pieceName: "", label: "World Map" };
  };
  exitToWorldMapFn = (target: WorldDoorExitTarget, given?: Leaving): void => {
    if (!hasWorldMapBoard()) return;
    const exit = (left: Leaving): void => {
      historyControl.leave();
      setActiveView("world", state.perspective);
      state.view = "world";
      renderCurrentView("show");
      persistExploration();
      worldMapView.focusExternal(target);
      crossOut(left && { ...left, building: left.building ?? target.pieceName, doorKey: target.doorKey ?? left.doorKey });
    };
    if (given) exit(given); else throughRoom(exit);
  };
  // Ctrl+C with nothing selected copies the thing attended to (2026-12-02, the owner: "The best softwares are the ones
  // which are just copypaste heaven"): a drawn id copies its file's path in the picture shown, a board thing its folder.
  cleanups.push(installCopyByKeyboard({
    pathOfNode: id => shownMoment?.graph.nodes.find(node => node.id === id)?.codeRelativePath ?? nodesById.get(id)?.codeRelativePath ?? null,
    folderOfPiece: name => worldMapView.things.find(thing => thing.name === name)?.folder
  }));

  syncFilterControls();

  const kindBoxes: [HTMLInputElement | null, "showCode" | "showTests" | "showAssets" | "showDocs" | "showUnsupported"][] = [[filterToggleCode, "showCode"], [filterToggleTests, "showTests"], [filterToggleAssets, "showAssets"], [filterToggleDocs, "showDocs"], [filterToggleUnsupported, "showUnsupported"]];
  for (const [box, kind] of kindBoxes) box?.addEventListener("change", () => {
    state.filters[kind] = box.checked;
    schedulePersistUi();
    persistExploration();
    renderCurrentView();
    scene?.ask?.kinds();
  });

  const perspectiveControls = document.createElement("div");
  perspectiveControls.className = "perspective-controls";
  perspectiveControls.setAttribute("aria-label", "Local Map layout and representation");
  // Whole or Local (2026-11-02, in the slot of the Compact and Relaxed packing presets, which the owner found
  // "surprisingly unuseful"): the scan root opened, which in 3D is every file and in 2D the root's own level around the
  // retained branches, or released, which is what was asked about. The one state the address already carries.
  const wholeButton = iconButton("Whole", '<circle cx="12" cy="12" r="9"/><g fill="currentColor" stroke="none"><circle cx="9" cy="9.5" r="1.3"/><circle cx="14.5" cy="8" r="1.3"/><circle cx="15" cy="13.5" r="1.3"/><circle cx="9.5" cy="15" r="1.3"/><circle cx="12" cy="12" r="1.3"/></g>');
  const connectedButton = iconButton("Connected group", '<path d="m6 7 4.5 4m3 2 4.5 4m-4.5-6 4.5-4M6 17l4.5-4"/><circle cx="12" cy="12" r="2.5"/><circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="18" r="2"/>');
  connectedButton.addEventListener("click", () => {
    if (!canExpandConnected(state)) return;
    historyControl.pause();
    state.connectedGroup = !state.connectedGroup;
    forceGraphView.render();
    persistExploration();
  });
  const nothingAsked = (): boolean => !state.pins?.entries.length && !state.selectedNode && !state.openDirectories?.size && !state.discovery && !localView.getActivePath();
  // The scan trial (2026-11-22, Tuning's Scan Growth, off by default): opening the 3D map with nothing asked about plays
  // a scan over it, today's finished graph arriving file by file in a scan's rhythm, so that the owner can judge a map
  // that fills while it is explored before the engine is changed to feed one. The history is read only for the order
  // by first commit, and once.
  let firstCommits: Promise<ReadonlyMap<string, number>> | null = null;
  const scanPlay = createScanGrowthPlay({
    host: requireElement("view-graph"),
    graph: graphData,
    choice: () => ({ growth: state.tuning.forceGraph.scanGrowth, pace: state.tuning.forceGraph.scanPace }),
    births: () => historyControl.available
      ? firstCommits ??= historyControl.loadReader().then(async loaded => {
        if (!loaded) return new Map<string, number>();
        await loaded.ensureAllShapeChunks();
        return birthSteps(timelineOfReader(loaded));
      })
      : null,
    feed: graph => {
      scanGraph = graph;
      forceGraphView.setArrived(graph);
      syncStatsLine();
    },
    waiting: () => forceGraphView.packing()
  });
  let threeDShown = false;
  /** Play the scan where the 3D map shows today with nothing asked about; anywhere else, end one under way. */
  const playScan = (): void => {
    if (state.view === "map" && state.perspective === "3d" && nothingAsked() && !state.historyCommit && !historyControl.isOpen()) scanPlay.play();
    else scanPlay.stop();
  };
  wholeButton.addEventListener("click", () => {
    historyControl.pause();
    if (state.openDirectories?.has("")) closeRetainedDirectories([""]);
    else openRetainedDirectory("");
    if (state.perspective === "3d") forceGraphView.fit();
  });
  const tuningButton = iconButton("Layout tuning", '<path d="M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6M10 15v6"/>');
  tuningButton.addEventListener("click", () => {
    frame?.toggleSheet();
  });
  // The bottom dock's Key button: Appearance (palette), Display filters, and Legend, one press from the Local Map.
  const keyButton = iconButton("Key", FRAME_KEY_ICON);
  keyButton.setAttribute("aria-expanded", "false");
  keyButton.addEventListener("click", () => frame?.toggleKey());
  const mapButton = document.createElement("button");
  mapButton.textContent = "2D";
  mapButton.title = "Local Map in 2D";
  mapButton.addEventListener("click", () => { movedByLoss = false; if (inScene()) scene?.ask?.into(); else changePerspective("2d"); });
  const graphButton = document.createElement("button");
  graphButton.textContent = "3D";
  graphButton.title = "Local Map in 3D";
  graphButton.addEventListener("click", () => {
    // The room is the one the wheel leads to: whoever has not chosen Flow stands in Structure (the owner, 2026-12-30, of
    // the wheel and this button leading to two rooms: "To me this is very big"). Since 2026-12-04 a press here had chosen
    // Flow by itself wherever a name was held or a connection ran backward.
    if (inScene()) return;
    if (threeDNotRefused()) movedByLoss = false;
    changePerspective("3d");
  });
  // Where the browser cannot draw 3D (2026-11-21) the control stays where a person looks for it and is not offered:
  // `aria-disabled` rather than `disabled`, which would take its focus stop and with it the explanation a keyboard reaches.
  // Its press asks for 3D, which shows the 2D map already shown, and so does nothing.
  if (!threeDNotRefused()) graphButton.setAttribute("aria-disabled", "true");
  graphButton.addEventListener("animationend", () => graphButton.classList.remove("backward-rising"));
  // How the 3D room is arranged, Structure or Flow. The 2D cards need no such choice: they stand by folder until something is
  // pinned, and in reading order from then on (the owner, 2026-12-18: "starting from 'Structure' and letting 'Flow' emerge
  // automatically as a result of pinning interactions built up one at a time, with the option to "see everything" quickly
  // available"). Seeing everything is Show connections.
  const STRUCTURE_WORDS = "Structure: files arranged by their folders";
  const FLOW_WORDS = "Flow: files arranged by the connections among them";
  const spatialStructureButton = iconButton("Structure", STRUCTURE_ICON);
  spatialStructureButton.addEventListener("click", () => { if (inScene()) scene?.ask?.folders(true); else changeSpatialLayout("structure"); });
  const spatialFlowButton = iconButton("Flow", FLOW_ICON);
  spatialFlowButton.addEventListener("click", () => { if (inScene()) scene?.ask?.folders(false); else changeSpatialLayout("flow"); });
  // Every connection at rest, in 2D and 3D (2026-12-15): off, it wears a quiet dot and says how many are not drawn.
  const showConnectionsButton = iconButton("Show connections", CONNECTIONS_ICON);
  showConnectionsButton.addEventListener("click", () => {
    const shown = inScene() ? scene?.shown : null;
    if (!shown) { toggleShowConnections(); return; }
    // Between the buildings it is the World Map's own switch, and is kept with it.
    if (!shown.inside) worldMapView.chooseConnections(!shown.lines);
    scene?.ask?.lines(!shown.lines);
  });
  // The history: beside the 3D layout's buttons for now, as those went beside 3D, until the consolidation pass the
  // owner expects decides where the control lives (the plan's C4). Offered only when the bundle carries a history.
  const historyButton = iconButton("History", '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>');
  historyButton.title = "History: scrub the picture through the commits";
  historyButton.addEventListener("click", () => {
    if (scene?.on) { scene.ask?.time(!scene.shown?.time); return; }
    // Opening the history with nothing asked about shows the whole picture, since a repository's history is the whole
    // repository's (the owner, 2026-11-02); with a question, the mode that is on stands, and the toggle changes it.
    const needRoot = !historyControl.isOpen() && nothingAsked() && !state.openDirectories?.has("");
    historyControl.toggle();
    if (needRoot) openRetainedDirectory("");
  });
  // Fit stands first in both representations (in 2D since 2026-11-12, when a newcomer pressed Reset Zoom to see the
  // whole and was taken to the newest pin): it frames everything shown and changes neither pins nor the question.
  const fitButton = iconButton("Fit current scope", '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>');
  fitButton.addEventListener("click", () => {
    if (inScene()) scene?.ask?.fit();
    else if (state.perspective === "3d") forceGraphView.fit();
    else localView.fitWhole();
  });
  // The mirror (2026-11-22): the 2D picture read the other way round, what uses first from the left. A choice inside 2D,
  // shown only there, since no left-to-right rule holds in 3D or on the World Map; the person's own, kept with their
  // settings and carried by no link. The glyph is the drafting sign for a reflection: two shapes facing across an axis.
  const mirrorButton = iconButton("Mirror the map", '<path d="M12 3v18" stroke-dasharray="2 3"/><path d="M8.5 7.5 3.5 16.5h5z"/><path d="M15.5 7.5l5 9h-5z" fill="currentColor"/>');
  mirrorButton.addEventListener("click", () => {
    if (localView.getActivePath()) {
      state.pathReads = effectiveReads(state) === "usesFirst" ? "offersFirst" : "usesFirst";
    } else {
      state.tuning.appearance.reads = state.tuning.appearance.reads === "usesFirst" ? "offersFirst" : "usesFirst";
      schedulePersistUi();
    }
    syncPerspectiveControls();
  });
  // Descriptions (2026-12-10, Option A): scene-wide toggle for inline file and symbol summaries on 2D cards,
  // replacing per-card/per-symbol book icons that playtesters misread as opening the full document reader.
  // Per-card and per-symbol overrides remain available in each item's More menu.
  const descriptionsButton = iconButton("Descriptions", '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 8.5h8M8 12h8M8 15.5h5"/>');
  descriptionsButton.title = "Descriptions: show or hide inline summaries on cards";
  descriptionsButton.addEventListener("click", () => toggleDescriptions());
  // The key says the sides of the picture shown: side is the second sign beside colour, so once a picture can be
  // mirrored the key's row is drawn the same way round as the map, and its words name the sides as they now are.
  const rolesRow = document.querySelector<HTMLElement>("#local-legend .legend-row--roles");
  const syncLegendSides = (mirrored: boolean): void => {
    if (!rolesRow) return;
    const [enters, leaves] = mirrored ? ["right", "left"] : ["left", "right"];
    const words = `A wire runs from what one file offers to the file that uses it, in the two colours shown here. On a card, what the file uses enters on the ${enters} and what it offers leaves on the ${leaves}.`;
    if (rolesRow.title === words) return;
    rolesRow.title = words;
    rolesRow.setAttribute("aria-description", words);
    rolesRow.toggleAttribute("data-mirrored", mirrored);
  };
  // What only the scene has: a look from another side, what a change touched, and sound (scene/page.ts).
  const turnLeftButton = iconButton("Turn left", TURN_LEFT_ICON), turnRightButton = iconButton("Turn right", TURN_RIGHT_ICON), fromAboveButton = iconButton("Look straight down", FROM_ABOVE_ICON);
  const skyButton = iconButton("Dark board", MOON_ICON); skyButton.title = "Dark board (D)"; skyButton.addEventListener("click", () => { worldMapView.toggleTheme(); syncPerspectiveControls(); });
  const changedButton = iconButton("What changed", CHANGED_ICON), soundButton = iconButton("Sound", SOUND_ICON);
  turnLeftButton.title = "Turn left (Q)"; turnRightButton.title = "Turn right (E)"; fromAboveButton.title = "Look straight down, or back (T)";
  soundButton.classList.add("sound-button");
  turnLeftButton.addEventListener("click", () => scene?.ask?.turn(-1));
  turnRightButton.addEventListener("click", () => scene?.ask?.turn(1));
  fromAboveButton.addEventListener("click", () => scene?.ask?.above());
  changedButton.addEventListener("click", () => scene?.ask?.changed(!scene.shown?.changed));
  soundButton.addEventListener("click", () => scene?.ask?.sound(!scene.shown?.sound));
  const belowSwitch = requireElement<HTMLButtonElement>("scene-below"), graphics = graphicsPanel(requireElement("scene-graphics"), () => scene?.going ?? null, wish => scene?.draw(wish)); cleanups.push(() => graphics.dispose());
  belowSwitch.addEventListener("click", () => scene?.ask?.below(!scene.shown?.below));
  /** The dock while the scene is shown: the same buttons in the same places, with only those that have something to do where one is. */
  function syncSceneDock(): void {
    const shown = scene?.on ? scene.shown : null, front = inScene();
    perspectiveControls.setAttribute("aria-label", shown ? "The map" : "Local Map layout and representation");
    for (const button of [turnLeftButton, turnRightButton, fromAboveButton]) button.hidden = !front || !shown || shown.inside;
    skyButton.hidden = !front || !shown;
    skyButton.setAttribute("aria-pressed", String(worldMapView.theme() === "dark"));
    soundButton.hidden = !shown;
    changedButton.hidden = !shown || shown.changed === null;
    requireElement("scene-below-row").hidden = !shown; graphics.sync();
    requireElement("scene-legend").hidden = !front;
    for (const id of ["local-legend", "spatial-legend"]) requireElement(id).classList.toggle("scene-hidden", front);
    if (!shown || !scene) return;
    soundButton.setAttribute("aria-pressed", String(shown.sound));
    soundButton.title = shown.sound ? "Sound off (M)" : "Sound: hear what changes, and how one moves (M)";
    changedButton.setAttribute("aria-pressed", String(shown.changed === true));
    belowSwitch.setAttribute("aria-checked", String(shown.below));
    historyButton.hidden = shown.time === null;
    historyButton.setAttribute("aria-pressed", String(shown.time === true));
    historyButton.title = shown.time ? "Put the history away" : "History: go back to any day";
    if (!front) return;
    perspectiveControls.hidden = false;
    for (const button of [connectedButton, wholeButton, mirrorButton, descriptionsButton]) button.hidden = true;
    for (const button of [fitButton, keyButton, tuningButton, showConnectionsButton, historyButton]) button.disabled = false;
    fitButton.title = shown.inside ? "All of this building, and again for the whole board (F)" : "The whole board (F)";
    tuningButton.title = "The desk: how it sounds";
    mapButton.hidden = graphButton.hidden = !shown.inside || !shown.maps;
    mapButton.disabled = graphButton.disabled = false;
    mapButton.setAttribute("aria-pressed", "false");
    graphButton.setAttribute("aria-pressed", "true");
    graphButton.classList.remove("has-backward-wires");
    mapButton.title = shown.held ? "The 2D map of this file, down to its functions" : "The 2D map of the file that stands foremost, down to its functions";
    graphButton.title = "In 3D, as now";
    spatialStructureButton.hidden = spatialFlowButton.hidden = !shown.inside;
    spatialStructureButton.disabled = spatialFlowButton.disabled = false;
    spatialStructureButton.setAttribute("aria-pressed", String(shown.folders));
    spatialFlowButton.setAttribute("aria-pressed", String(!shown.folders));
    spatialStructureButton.title = STRUCTURE_WORDS;
    spatialFlowButton.title = FLOW_WORDS;
    showConnectionsButton.hidden = false;
    showConnectionsButton.setAttribute("aria-pressed", String(shown.lines));
    showConnectionsButton.classList.remove("has-unshown-connections");
    showConnectionsButton.removeAttribute("aria-description");
    showConnectionsButton.title = shown.lines ? "Hide resting connections" : shown.inside ? "Show every connection between the files" : "Show every connection between the buildings";
    drawLegend(requireElement("scene-legend"), sceneLegendRows(bundle.graph, shown.time !== null || shown.changed !== null));
  }
  // One group per choice, parted by rules: fit/mirror/descriptions, whole/key/tuning, 2D or 3D, per-view layout, history.
  const group = (...buttons: HTMLElement[]): HTMLElement => {
    const element = document.createElement("span");
    element.className = "perspective-group";
    element.append(...buttons);
    return element;
  };
  perspectiveControls.append(group(fitButton, mirrorButton, descriptionsButton), group(turnLeftButton, turnRightButton, fromAboveButton, skyButton), group(connectedButton, wholeButton, keyButton, tuningButton), group(mapButton, graphButton),
    group(spatialStructureButton, spatialFlowButton), group(showConnectionsButton, changedButton), group(historyButton, soundButton));
  requireElement("main").append(perspectiveControls);
  frame = createFrame({
    hasBoard: !!bundle.board,
    rootName: () => rootName,
    boardTitle: () => worldBoardTitle,
    view: () => state.view,
    inScene: () => scene?.on === true,
    crumbView: () => (state.view === "sources" ? viewBehindSources : state.view),
    subject: frameSubject,
    counts: () => fullStatsText,
    onWorld: () => {
      closeKnowledgeCenter(false, { navigate: false });
      throughRoom(left => {
        historyControl.leave();
        viewBehindSources = "world";
        setActiveView("world", state.perspective);
        state.view = "world";
        renderCurrentView("show");
        persistExploration();
        crossOut(left);
      });
    },
    onDirectory: directory => {
      closeKnowledgeCenter(false, { navigate: false });
      viewBehindSources = "map";
      centreOnDirectory(directory);
    },
    onFile: path => {
      closeKnowledgeCenter(false, { navigate: false });
      viewBehindSources = "map";
      const node = nodesById.get(path) ?? nodesById.get(relatedDocNodeId(path));
      if (node) recentreOn(node);
    },
    onKnowledgeCenter: toggleKnowledgeCenter,
    keyButton,
    tuningButton
  });
  frame.setBoardBook(pendingBoardBook ?? null, ...storyButton ? [storyButton] : []);
  const releaseHeldItem = (item: Held): void => {
    const next = release(state.held, item);
    if (isBoardHeld(item)) {
      state.held = next;
      if (bundle.board) worldMapView.applyUrlState(worldUrlStateOf(next, state.builtOn, worldMapView.connections()));
      syncRetainedWords();
      persistExploration();
      return;
    }
    applyHeldChange(next, false, "tray");
  };
  const pinTray = createPinTray({
    parent: requireElement("main"),
    nodes: nodesById,
    rootName,
    onRelease: releaseHeldItem,
    onClearDirectory: directory => applyHeldChange(
      releaseFolder(state.held, directory, heldDisplayPath),
      !!state.selectedNode && under(shownMoment?.fileAt(state.selectedNode.id) ?? state.selectedNode.codeRelativePath, shownMoment?.directoryAt(directory) ?? directory),
      "tray"
    ),
    onClear: () => {
      stepWithinPlace();
      state.arrival = undefined;
      arrivalForward = null;
      syncArrivalBar();
      state.compare = null;
      clearRowComparisonOverlay();
      boardThing = null;
      ghostGroupFocusByHeldKey.clear();
      if (bundle.board) {
        worldMapView.api?.clearAllPins();
        worldMapView.applyUrlState(worldUrlStateOf(NOTHING_HELD, state.builtOn, worldMapView.connections()));
      }
      applyHeldChange(NOTHING_HELD, true);
    },
    othersCommands: item => othersCommands(item),
    onShowOthers: (item, anchor, onClose) => itemMenu.show(anchor, othersCommands(item), onClose),
    compareCandidates: () => comparablePinTrayCandidates(),
    onCompare: candidate => startRowComparison(candidate),
    onShowCompareMenu: (commands, anchor, onClose) => itemMenu.show(anchor, commands, onClose, "Compare rows"),
    onFocus: focusHeldItem,
    onOpen: () => { setLocalHelpOpen(false); closeInspection(); },
    canClear: () => !!state.discovery || !!state.selectedNode || state.held.things.length > 0,
    boardLabelOf: item => {
      if (isReference(item) || item.kind !== "door") return undefined;
      const focus = ghostGroupFocusByHeldKey.get(formatHeld(item));
      if (!focus) return undefined;
      const count = worldMapView.api?.ghostGroupCount(focus.id);
      if (count === undefined) return undefined;
      const wallMatch = /\(([NSEW])\)$/u.exec(item.name);
      const suffix = wallMatch ? ` (${wallMatch[1]})` : "";
      return `${count.toLocaleString("en-US")} unmatched reference${count === 1 ? "" : "s"}${suffix}`;
    }
  });
  pinTrayReady = true;
  // Honest context-aware sharing across every view (2026-12-10): hosted HTTP(S) web origins offer both Share link
  // and portable `ld:` View code, while standalone read-only HTML exports, file:// opens, SharePoint viewers, and
  // in-page scans omit Share link so the UI never offers a broken link.
  const isShareableLinkAvailable = (): boolean =>
    !usesLocalNavigation() && isShareableWebSurface(window.location, {
      readOnlyShare: document.body?.dataset.readOnlyShare === "true",
      scannedInPage
    });
  const applySharedCode = (raw: string, typed = raw): boolean => {
    const packed = extractCompressedFromInput(raw, () => true) ?? raw.trim();
    const reading = readLinkText(packed);
    if (!reading.ok) return false;
    // Where somebody stood in the scene is said beside the code. A code that says nothing of it was made on the maps there were.
    const stood = scene ? readSceneAddress(`?${beyondCode(typed)}`) : null;
    if (scene && stood) {
      // Whoever sends what they see sends its light with it, and whether every connection is drawn. Nothing of that becomes the reader's own.
      const { board: light, connections } = reading.payload.look ?? {};
      if (light && bundle.board) worldMapView.showTheme(light);
      if (connections?.world !== undefined) { worldMapView.showConnections(connections.world); if (scene.on) scene.ask?.lines(connections.world); }
      scene.stand(stood);
      if (!scene.on) scene.turn(true);
      announce("Opened shared view");
      return true;
    }
    if (inScene()) scene?.turn(false);
    void applyIncomingLink(reading.payload, reading.droppedSettings, true, {
      persistToUrl: usesLocalNavigation() || isShareableLinkAvailable()
    });
    announce("Opened shared view");
    return true;
  };
  const collectArrivalAbsentNames = (): string[] => {
    if (!state.arrival) return [];
    const seen = new Set<string>();
    const names: string[] = [];
    for (const list of Object.values(state.arrival.absentByField)) {
      for (const raw of list ?? []) {
        if (seen.has(raw)) continue;
        seen.add(raw);
        names.push(raw);
      }
    }
    return names;
  };
  const shareValues = (
    options: boolean | { includeLook?: boolean; omitAbsent?: boolean } = true
  ): { snapshotCode: string; shareLink: string | null; absentNames: readonly string[] } => {
    const resolved = typeof options === "boolean"
      ? { includeLook: options, omitAbsent: false }
      : { includeLook: options.includeLook ?? true, omitAbsent: options.omitAbsent ?? false };
    const snapshotCode = packLink(pendingCompareFallback ? pendingCompareFallback(resolved) : pageLink(resolved));
    const link = isShareableLinkAvailable() ? mergeExplorerSearchParams(window.location.href, {
      s: snapshotCode, view: null, mode: null, layout: null, node: null, dir: null
    }) : null, shareLink = link && (scene?.shared(link) ?? link);
    return { snapshotCode, ...(inScene() ? { beyond: new URL(scene!.shared("https://live-docs.invalid/")).search.slice(1) } : {}), shareLink, absentNames: collectArrivalAbsentNames() };
  };
  const shareButton = iconButton("Share view", SHARE_ICON);
  shareButton.id = "share-view-btn";
  shareButton.className = "share-trigger-btn";
  shareButton.setAttribute("aria-haspopup", "dialog");
  shareButton.setAttribute("aria-expanded", "false");
  const sharePopover = createSharePopover({
    anchor: shareButton,
    getShareValues: request => shareValues(request),
    onApplyCode: applySharedCode,
    onUseOwnSettings: useOwnSettings
  });

  function syncSharedSettings(): void {
    sharePopover.setSharedSettings(sharedDisplayChanges({
      ...ownSettings.own(),
      showDescriptions: ownShowDescriptions,
      showConnections: { ...ownShowConnections, world: worldMapView.ownConnections() },
      board: worldMapView.ownTheme()
    }, {
      filters: state.filters,
      tuning: state.tuning,
      showDescriptions: state.showDescriptions,
      showConnections: { ...state.showConnections, world: worldMapView.connections() },
      board: worldMapView.theme()
    }));
  }

  /** A reversible change of display. Keep the current question, open names, reading choices and camera. */
  function useOwnSettings(): void {
    stepWithinPlace();
    const own = ownSettings.own();
    state.filters = { ...own.filters };
    takeTuning(state.tuning, structuredClone(own.tuning));
    state.showDescriptions = ownShowDescriptions;
    state.showConnections = { ...ownShowConnections, world: worldMapView.ownConnections() };
    worldMapView.showConnections(worldMapView.ownConnections());
    worldMapView.showTheme(worldMapView.ownTheme());
    ownSettings.shownByAddress({ filters: state.filters, tuning: state.tuning });
    syncFilterControls();
    syncSharedSettings();
    renderCurrentView();
    persistExploration();
  }
  sharePopoverHandle = sharePopover;
  shareButton.addEventListener("click", () => {
    itemMenu.close();
    frame?.closePopovers(false);
    sharePopover.toggle();
  });
  const appearanceTrigger = document.getElementById("frame-appearance-btn");
  const actionsUtilsEl = document.getElementById("frame-actions-utils") ?? requireElement("search-bar");
  const frameHeaderEl = document.getElementById("frame-header") ?? requireElement("search-bar");
  if (scene) {
    const { button } = scene, more = document.getElementById("frame-more-menu");
    // Where a page opens on the scene that is the map, and the way to the maps there were before it lies among the rest.
    if (scene.opens && more) {
      button.className = "frame-more-item";
      button.setAttribute("role", "menuitemcheckbox");
      button.removeAttribute("aria-pressed");
      button.setAttribute("aria-checked", "false");
      button.title = "The World Map and the 3D map as they were before the one scene";
      button.append(Object.assign(document.createElement("span"), { className: "frame-more-item-label", textContent: "One scene" }));
      more.append(button);
    } else actionsUtilsEl.insertBefore(button, appearanceTrigger?.parentElement === actionsUtilsEl ? appearanceTrigger : null);
    // Whoever was in it last, or came by a link to it, is in it once the page has drawn what it opened with.
    if (scene.asked) setTimeout(() => scene?.turn(true), mountOptions.planting?.begin || scene.coming ? 0 : 300);
  }
  if (appearanceTrigger && appearanceTrigger.parentElement === actionsUtilsEl) {
    actionsUtilsEl.insertBefore(shareButton, appearanceTrigger);
  } else {
    actionsUtilsEl.append(shareButton);
  }
  installMapPrinting(shareButton, lifecycle.signal, {
    getWorldPrintSource: () => {
      if (state.view !== "world" || !bundle.board) return null;
      const exported = worldMapView.api?.exportSvgForPrint();
      if (exported) {
        return {
          ...exported,
          title: exported.title || worldBoardTitle || rootName,
          subtitle: "WORLD MAP"
        };
      }
      const liveSvg = document.querySelector<SVGSVGElement>("#view-world.active .world svg");
      if (!liveSvg) return null;
      return {
        svg: liveSvg,
        title: worldBoardTitle || rootName,
        subtitle: "WORLD MAP"
      };
    }
  });
  const arrivalBar = createArrivalBar({
    after: frameHeaderEl,
    onChooseMatch: (id, candidateValue) => chooseArrivalMatch(id, candidateValue),
    onDismiss: () => {
      if (state.arrival) state.arrival = { ...state.arrival, dismissed: true };
    }
  });
  cleanups.push(() => arrivalBar.dispose());
  cleanups.push(() => clearRowComparisonOverlay());

  function syncArrivalBar(): void {
    const arrival = state.arrival;
    if (!arrival || arrival.dismissed) {
      arrivalBar.sync(null);
      return;
    }
    const seenNotFound = new Set<string>();
    const notFound: string[] = [];
    const seenPathWithheld = new Set<string>();
    const pathWithheld: string[] = [];
    for (const issue of arrival.notFound) {
      if (issue.why === "its start is not in this scan") {
        if (seenPathWithheld.has(issue.text)) continue;
        seenPathWithheld.add(issue.text);
        pathWithheld.push(issue.text);
      } else {
        if (seenNotFound.has(issue.text)) continue;
        seenNotFound.add(issue.text);
        notFound.push(issue.text);
      }
    }
    const notice: ArrivalNoticeState = {
      refusal: arrival.refusal,
      scanMismatch: arrival.scanMismatch !== null,
      notFound,
      pathWithheld,
      ambiguous: arrival.ambiguous.map((entry, idx) => {
        const distinct = [...new Set(entry.candidates)];
        return distinct.length >= 2
          ? {
              id: `${idx}:${entry.field}:${entry.text}`,
              asked: entry.text,
              candidates: distinct.map(candidate => ({ label: candidate, value: candidate }))
            }
          : {
              id: `${idx}:${entry.field}:${entry.text}`,
              asked: entry.text,
              candidates: [],
              indistinguishableCount: Math.max(2, entry.candidates.length)
            };
      }),
      droppedSettings: arrival.droppedSettings.length
    };
    arrivalBar.sync(notice);
  }

  function removeArrivalForwardMatch(field: LinkField, rawText: string): void {
    if (!arrivalForward) return;
    switch (field) {
      case "subject":
        if (arrivalForward.subject === rawText) delete arrivalForward.subject;
        break;
      case "held":
        arrivalForward.held = arrivalForward.held.filter(item => item !== rawText);
        break;
      case "to":
        if (arrivalForward.to === rawText) delete arrivalForward.to;
        break;
      case "via":
        if (arrivalForward.via === rawText) delete arrivalForward.via;
        break;
      case "at":
        if (arrivalForward.at?.address === rawText) delete arrivalForward.at;
        break;
      case "read":
        if (arrivalForward.read?.of === rawText) delete arrivalForward.read;
        break;
      case "found":
        if (arrivalForward.found === rawText) delete arrivalForward.found;
        break;
      case "reachFrom":
        if (arrivalForward.reachFrom === rawText) delete arrivalForward.reachFrom;
        break;
      case "when":
        if (arrivalForward.when === rawText) delete arrivalForward.when;
        break;
      case "open":
        arrivalForward.open = arrivalForward.open.filter(entry => entry.of !== rawText);
        break;
      case "popped":
        arrivalForward.popped = arrivalForward.popped.filter(entry => entry !== rawText);
        break;
      case "compare":
        delete arrivalForward.compare;
        break;
    }
  }

  function chooseArrivalMatch(id: string, candidateValue: string): void {
    const arrival = state.arrival;
    if (!arrival) return;
    const matchIndex = arrival.ambiguous.findIndex((entry, idx) => `${idx}:${entry.field}:${entry.text}` === id);
    if (matchIndex < 0) return;
    const entry = arrival.ambiguous[matchIndex];
    let applied = false;
    let shouldRunPath = false;

    if (entry.field === "via" || (entry.field === "held" && candidateValue.includes(" -> "))) {
      const parsedRef = parseReference(candidateValue);
      if (parsedRef.ok) {
        const lookup = lookupLinkReference(parsedRef.value);
        if (lookup.outcome === "one") {
          if (entry.field === "held") {
            state.held = hold(state.held, lookup.reference);
            applied = true;
          } else {
            const lineMatch = resolveReferenceLine(bundle.graph, lookup.reference, "link");
            if (lineMatch.outcome === "one") {
              pathReference = referenceKey(lineMatch.line);
              pathReferenceValue = lineMatch.reference;
              pathReferenceMissing = false;
              applied = true;
              shouldRunPath = true;
            }
          }
        }
      }
    } else {
      const parsedAddr = parseAddress(candidateValue);
      if (parsedAddr.ok) {
        const resolvedAddr = resolveAddress(scanAddressGround, parsedAddr.value, "link");
        if (resolvedAddr.outcome === "one") {
          const { thing } = resolvedAddr;
          const canonicalAddr: Address = thing.kind === "file" || thing.kind === "document"
            ? { kind: "file", path: thing.path }
            : thing.kind === "folder"
              ? { kind: "folder", path: thing.path }
              : thing.kind === "internals"
                ? { kind: "internals", path: thing.path }
                : thing.kind === "row"
                  ? (thing.address ?? parsedAddr.value)
                  : { kind: thing.kind, name: thing.name };

          switch (entry.field) {
            case "held":
              state.held = hold(state.held, canonicalAddr);
              applied = true;
              break;
            case "subject":
              if (canonicalAddr.kind === "file") {
                const node = nodesById.get(canonicalAddr.path) ?? null;
                if (node) {
                  state.selectedNode = node;
                  applied = true;
                }
              }
              break;
            case "to":
              if (canonicalAddr.kind === "file" || canonicalAddr.kind === "row" || canonicalAddr.kind === "folder") {
                const dest = addressToDestination(canonicalAddr);
                if (dest) {
                  state.destination = dest;
                  applied = true;
                  shouldRunPath = true;
                }
              }
              break;
            case "read":
              if (canonicalAddr.kind === "file" || canonicalAddr.kind === "row" || canonicalAddr.kind === "internals" || canonicalAddr.kind === "folder") {
                const target = inspectionFromResolved({ of: canonicalAddr }, undefined);
                if (target) {
                  state.inspection = target;
                  applied = true;
                }
              }
              break;
            case "found":
              if (canonicalAddr.kind === "file" && nodesById.has(canonicalAddr.path)) {
                state.discovery = { kind: "file", nodeId: canonicalAddr.path };
                applied = true;
              } else if (canonicalAddr.kind === "folder") {
                state.discovery = { kind: "directory", directory: canonicalAddr.path };
                applied = true;
              }
              break;
            case "reachFrom":
              if (canonicalAddr.kind === "file" || canonicalAddr.kind === "row" || canonicalAddr.kind === "folder") {
                const dest = addressToDestination(canonicalAddr);
                if (dest) {
                  state.reachFrom = dest;
                  applied = true;
                }
              }
              break;
            case "open":
              if (canonicalAddr.kind === "row") {
                const way = arrivalForward?.open.find(item => item.of === entry.text)?.way ?? [];
                for (const key of sheetsFromResolved([{ of: canonicalAddr, way }])) openSheets.add(key);
                applied = true;
              }
              break;
            case "popped":
              if (canonicalAddr.kind === "folder") {
                const popped = new Set(forceGraphView.poppedGroups());
                popped.add(canonicalAddr.path);
                forceGraphView.setPoppedGroups(popped);
                applied = true;
              }
              break;
          }
        }
      }
    }

    if (!applied) return;
    const nextAmbiguous = arrival.ambiguous.filter((_, idx) => idx !== matchIndex);
    const nextAbsentByField: Partial<Record<LinkField, string[]>> = {};
    for (const [key, list] of Object.entries(arrival.absentByField) as Array<[LinkField, readonly string[] | undefined]>) {
      if (!list) continue;
      const filtered = key === entry.field ? list.filter(text => text !== entry.text) : [...list];
      if (filtered.length > 0) nextAbsentByField[key] = filtered;
    }
    removeArrivalForwardMatch(entry.field, entry.text);
    const remainingIssues = arrival.notFound.length + nextAmbiguous.length;
    if (remainingIssues === 0) arrivalForward = null;
    if (!arrival.refusal && arrival.scanMismatch === null && remainingIssues === 0 && arrival.droppedSettings.length === 0) {
      state.arrival = undefined;
    } else {
      state.arrival = {
        ...arrival,
        ambiguous: nextAmbiguous,
        absentByField: nextAbsentByField
      };
    }
    syncArrivalBar();
    if (shouldRunPath) runPath();
    else {
      renderCurrentView();
      renderInspection();
      persistExploration();
    }
  }

  function clearRowComparisonOverlay(): void {
    if (comparisonMountFrame) {
      cancelAnimationFrame(comparisonMountFrame);
      comparisonMountFrame = 0;
    }
    if (activeComparisonHandle) {
      const handle = activeComparisonHandle;
      activeComparisonHandle = null;
      handle.close();
    }
  }

  function activePathOrigin(): Held | null {
    if (state.compare) {
      const activeText = state.compare.rows[state.compare.front];
      const parsed = parseAddress(activeText);
      if (parsed.ok) {
        const resolved = resolveAddress(scanAddressGround, parsed.value, "link");
        if (resolved.outcome === "one" && resolved.thing.kind === "row") {
          return resolved.thing.address ?? parsed.value;
        }
        return parsed.value;
      }
    }
    return newestOf(state.held, "map");
  }

  function comparablePinTrayCandidates(): PinTrayCompareCandidate[] {
    if (state.view !== "map" || shownMoment) return [];
    const heldTexts = state.held.things.map(formatHeld);
    const destText = state.destination ? formatAddress(destinationToAddress(state.destination)) : null;
    return findComparablePairs(bundle.graph, heldTexts, destText);
  }

  function tryMountRowComparison(focusActive: boolean): boolean {
    if (
      !state.compare
      || state.destination
      || state.view !== "map"
      || state.perspective !== "2d"
      || shownMoment
      || !showRowComparisonFn
    ) {
      return false;
    }
    const resolved = resolveComparisonFromAsk(bundle.graph, state.compare, "link");
    if (!resolved) return false;
    const handle = showRowComparisonFn({
      sourceId: resolved.sourceId,
      targetId: resolved.targetId,
      answers: resolved.answers,
      active: resolved.active,
      onSelect: answer => {
        if (!state.compare) return;
        const nextFront: 0 | 1 = answer.symbol === resolved.answers[0].symbol ? 0 : 1;
        if (state.compare.front === nextFront) return;
        state.compare = { ...state.compare, front: nextFront };
        syncRetainedWords();
        persistExploration();
      },
      onFollow: answer => {
        if (!state.compare) return;
        const nextFront: 0 | 1 = answer.symbol === resolved.answers[0].symbol ? 0 : 1;
        state.compare = { ...state.compare, front: nextFront };
        const parsedTarget = parseAddress(state.compare.with);
        if (!parsedTarget.ok || (parsedTarget.value.kind !== "file" && parsedTarget.value.kind !== "row" && parsedTarget.value.kind !== "folder")) {
          return;
        }
        const dest = addressToDestination(parsedTarget.value);
        if (!dest) return;
        clearRowComparisonOverlay();
        pathReference = undefined;
        pathReferenceValue = null;
        pathReferenceMissing = false;
        state.destination = dest;
        runPath();
      },
      onClose: () => {
        activeComparisonHandle = null;
        if (!state.compare) return;
        state.compare = null;
        syncRetainedWords();
        persistExploration();
        pinTray.focusToggle();
      }
    });
    if (!handle) return false;
    activeComparisonHandle = handle;
    if (focusActive) {
      const activeBtn = document.querySelector<HTMLButtonElement>('#view-map .row-comparison button[aria-pressed="true"]');
      activeBtn?.focus({ preventScroll: true });
    }
    return true;
  }

  function scheduleRowComparisonMount(options?: { focusActive?: boolean; onMounted?: () => void; onExhausted?: () => void }): void {
    if (comparisonMountFrame) {
      cancelAnimationFrame(comparisonMountFrame);
      comparisonMountFrame = 0;
    }
    if (!state.compare || state.destination || state.view !== "map" || state.perspective !== "2d" || shownMoment) return;
    if (tryMountRowComparison(Boolean(options?.focusActive))) {
      options?.onMounted?.();
      return;
    }
    const startedAt = performance.now();
    let attempts = 0;
    const step = (): void => {
      comparisonMountFrame = 0;
      if (lifecycle.signal.aborted || !state.compare || state.destination || state.view !== "map" || state.perspective !== "2d" || shownMoment) {
        pendingCompareFallback = null;
        return;
      }
      if (tryMountRowComparison(Boolean(options?.focusActive))) {
        options?.onMounted?.();
        return;
      }
      attempts += 1;
      if (attempts < 180 && (attempts < 30 || performance.now() - startedAt < 2500)) {
        comparisonMountFrame = requestAnimationFrame(step);
      } else {
        options?.onExhausted?.();
      }
    };
    comparisonMountFrame = requestAnimationFrame(step);
  }

  function startRowComparison(candidate: PinTrayCompareCandidate): void {
    if (shownMoment) return;
    const committedPayloads = {
      lookWithAbsent: pageLink({ includeLook: true, omitAbsent: false }),
      lookNoAbsent: pageLink({ includeLook: true, omitAbsent: true }),
      plainWithAbsent: pageLink({ includeLook: false, omitAbsent: false }),
      plainNoAbsent: pageLink({ includeLook: false, omitAbsent: true })
    };
    const fallbackForAttempt = (options?: { includeLook?: boolean; omitAbsent?: boolean }): Omit<Format4Payload, "v"> => {
      const includeLook = options?.includeLook ?? true;
      const omitAbsent = options?.omitAbsent ?? false;
      return includeLook
        ? (omitAbsent ? committedPayloads.lookNoAbsent : committedPayloads.lookWithAbsent)
        : (omitAbsent ? committedPayloads.plainNoAbsent : committedPayloads.plainWithAbsent);
    };
    pendingCompareFallback = fallbackForAttempt;
    const prior = {
      held: state.held,
      view: state.view,
      perspective: state.perspective,
      destination: state.destination ?? null,
      pathReference,
      pathReferenceValue,
      pathReferenceMissing,
      compare: state.compare
    };
    const parsedTarget = parseAddress(candidate.targetAddress);
    if (parsedTarget.ok) {
      const resolvedTarget = resolveAddress(scanAddressGround, parsedTarget.value, "link");
      if (resolvedTarget.outcome === "one") {
        const { thing } = resolvedTarget;
        const targetHeld: Address | null = thing.kind === "file"
          ? { kind: "file", path: thing.path }
          : thing.kind === "row"
            ? (thing.address ?? parsedTarget.value)
            : thing.kind === "folder"
              ? { kind: "folder", path: thing.path }
              : null;
        if (targetHeld?.kind === "folder") state.held = openFolder(state.held, targetHeld.path);
        else if (targetHeld) state.held = hold(state.held, targetHeld);
      }
    }
    if (state.view !== "map" || state.perspective !== "2d") {
      state.view = "map";
      state.perspective = "2d";
      setActiveView("map", "2d");
    }
    pathReference = undefined;
    pathReferenceValue = null;
    pathReferenceMissing = false;
    state.destination = null;
    clearPathResult(false);
    clearRowComparisonOverlay();
    const attemptedCompare: CompareState = {
      rows: [candidate.rowAddresses[0], candidate.rowAddresses[1]],
      with: candidate.targetAddress,
      front: 0
    };
    state.compare = attemptedCompare;
    pinTray.close();
    pendingAtomicCompare = true;
    try {
      renderCurrentView();
    } finally {
      pendingAtomicCompare = false;
    }
    scheduleRowComparisonMount({
      focusActive: true,
      onMounted: () => {
        if (pendingCompareFallback === fallbackForAttempt) pendingCompareFallback = null;
        if (state.compare !== attemptedCompare) return;
        syncRetainedWords();
        persistExploration();
        if (sharePopover.isOpen()) sharePopover.close(false);
      },
      onExhausted: () => {
        if (pendingCompareFallback === fallbackForAttempt) pendingCompareFallback = null;
        if (activeComparisonHandle || state.compare !== attemptedCompare) return;
        // Atomically roll back holds, layout, and destination so a failed Compare never leaves half-state.
        state.held = prior.held;
        state.view = prior.view;
        state.perspective = prior.perspective;
        setActiveView(prior.view, prior.perspective);
        state.compare = prior.compare;
        state.destination = prior.destination;
        pathReference = prior.pathReference;
        pathReferenceValue = prior.pathReferenceValue;
        pathReferenceMissing = prior.pathReferenceMissing;
        const message = "Could not show stationary comparison for those cards in this layout.";
        if (state.destination || pathReference || pathReferenceMissing) {
          restoringPath = true;
          try { runPath(); } finally { restoringPath = false; }
        } else {
          wayDownNote = { pins: pinsKey(), text: message };
          renderCurrentView();
          syncRetainedWords();
        }
        if (sharePopover.isOpen()) sharePopover.close(false);
        announce(message);
      }
    });
  }

  // One search for the whole Explorer, in place of the Ctrl+P dialog and the FROM/TO toolbar (the owner's ask, 2026-10-14).
  const searchIndex = searchIndexOf(graphData.nodes);
  let historicalSearch: { moment: HistoryMoment; index: ReturnType<typeof searchIndexOf> } | null = null;
  const searchBar = createSearchBar({
    index: searchIndex,
    onChooseSubject: pinHit,
    onClearSubject: () => {
      const from = boardQuestion();
      if (from) {
        const boardItem = [...state.held.things].reverse().find(isBoardHeld);
        boardThing = null;
        if (boardItem) {
          releaseHeldItem(boardItem);
        } else {
          if (bundle.board) worldMapView.api?.clearAllPins();
          syncRetainedWords();
        }
        return;
      }
      const origin = activePathOrigin();
      if (!origin) return;
      const next = release(state.held, origin);
      if (state.destination && !newestOf(next, "map")) leavePath();
      applyHeldChange(next);
    },
    onChooseDestination: hit => {
      const from = boardQuestion();
      if (from) askChain(from, hit);
      else askPath(hit);
    },
    onClearDestination: () => { leavePath(); persistExploration(); },
    // A hop is inspected at the moment that supplies the path, even when the file is gone today.
    onHopClick: (_node, index) => selectPathHop(index, true),
    onStepPath: delta => stepActivePath(delta),
    onTellPath: () => {
      const ends = endsAsked(), story = ends && tellFound(ends);
      if (story) void storyTeller?.go({ story, at: 0 });
    },
    onOpenSharedView: applySharedCode
  });
  for (const input of document.querySelectorAll<HTMLInputElement>("#search-subject, #search-destination")) {
    input.addEventListener("focus", () => historyControl.pause());
  }
  let syncTuningControls = (): void => {};
  // What a path from the newest pin can reach, computed once per newest pin and moment shown: the destination field offers only that.
  let reachKey: string | null = null;
  let reach: Reach | null = null;

  /** A held Local Map identity's displayed path, for folder membership even at a historical commit. */
  function heldDisplayPath(item: Held): string | undefined {
    if (isReference(item)) return undefined;
    if (item.kind === "folder") return shownMoment?.directoryAt(item.path) ?? item.path;
    if (item.kind !== "file" && item.kind !== "row" && item.kind !== "internals") return undefined;
    return shownMoment?.fileAt(item.path) ?? nodesById.get(item.path)?.codeRelativePath ?? item.path;
  }

  /** Apply a card, search, 3D or history pin with one policy; the 2D view only keeps its visual anchor. */
  function changeHeldPin(nodeId: string, symbol: string, nextHeld: HeldList, closes = false, keepSubject = false): void {
    const previousHeld = state.held;
    let previousSelected = state.selectedNode;
    if (closes && previousSelected?.id === nodeId) {
      const next = projectDrawn(nextHeld).pins.entries.at(-1);
      previousSelected = next ? nodesById.get(next.nodeId) ?? null : null;
    }
    const selectedId = previousSelected
      ? keepSubject ? previousSelected.id : subjectAfterRelease(previousHeld, nextHeld, previousSelected.id)
      : null;
    const selected = selectedId ? nodesById.get(selectedId) ?? null : null;
    const frame = localView.capturePinChange(nodeId, symbol, selected?.id ?? null);
    state.selectedNode = selected;
    state.held = nextHeld;
    localView.clearPathForExploration();
    localView.render();
    frame.afterRender();
    persistExploration(frame.leavingPath);
    if (state.view === "map" && state.perspective === "3d") forceGraphView.render();
  }

  /** Search and history explicitly retain every interface of a file. */
  function retainNode(nodeId: string): void {
    pressPin(nodeId, "*");
  }

  /** Search retains one symbol unless it already stands alone or under a whole-file pin. */
  function retainSymbol(nodeId: string, symbol: string): void {
    const pins = state.pins ?? EMPTY_PIN_SET;
    if (isSymbolPinned(pins, nodeId, symbol) || isSymbolPinned(pins, nodeId, "*")) return;
    pressPin(nodeId, symbol);
  }

  /** The files that a press on one of their names brought here to be held: its last name let go, such a file goes too. */
  const cameByName = new Set<string>();
  /** A card press narrows, adds or releases through the single held-list grammar, so that the same press undoes itself. */
  function pressPin(nodeId: string, symbol: string): void {
    if (!nodesById.has(nodeId)) return;
    const pins = state.pins ?? EMPTY_PIN_SET;
    if (symbol === "*" || isSymbolPinned(pins, nodeId, "*")) cameByName.delete(nodeId);
    else if (!pins.entries.some(pin => pin.nodeId === nodeId)) cameByName.add(nodeId);
    const target = heldOfPress(scanAddressGround, nodeId, symbol);
    const next = target.kind === "file" ? holdFile(state.held, target.path) : pressRow(state.held, target, cameByName.has(nodeId));
    if (next === state.held && !localView.getActivePath()) return;
    const gone = !next.things.some(thing => "path" in thing && thing.path === nodeId);
    changeHeldPin(nodeId, symbol, next, false, gone);
  }

  /** The card's X releases all its pins and closes its names, preserving any other retained file. */
  function closePinnedNode(nodeId: string): void {
    for (const key of openSheets) if (sheetFile(key) === nodeId) openSheets.delete(key);
    if (state.discovery?.kind === "file" && state.discovery.nodeId === nodeId) state.discovery = null;
    changeHeldPin(nodeId, "*", releaseFile(state.held, nodeId), true);
  }

  /**
   * A pressed Pin pressed again undoes itself: the file's pins go, and the subject and the card's open names stay, so
   * Pin then Unpin leaves the map as it was. Releasing a file together with the subject is the close's and the tray's.
   */
  function unpinNode(nodeId: string): void {
    if (state.discovery?.kind === "file" && state.discovery.nodeId === nodeId) state.discovery = null;
    const next = releaseFile(state.held, nodeId);
    if (next !== state.held) changeHeldPin(nodeId, "*", next, false, true);
  }

  /** Active 2D/3D connection surface whose Show Connections default and preference apply right now. */
  function activeConnectionSurface(): ConnectionSurface {
    if (state.perspective === "3d") {
      return state.spatialLayout === "flow" ? "3d-flow" : "3d-structure";
    }
    return "2d";
  }

  /**
   * Every connection on or off for the active surface. In 3D nothing moves. In 2D it asks for every file of the opened
   * folders with all that joins them, so the cards are laid out again and the whole is framed; off, the pins' picture or
   * the folder's returns.
   */
  function toggleShowConnections(): void {
    const surface = activeConnectionSurface();
    const next = !isShowConnectionsEnabled(state.showConnections, surface);
    state.showConnections = { ...(state.showConnections ?? {}), [surface]: next };
    ownShowConnections = { ...ownShowConnections, [surface]: next };
    schedulePersistUi();
    if (state.view === "map") {
      if (state.perspective === "3d") forceGraphView.refreshConnections();
      else {
        localView.render();
        localView.fitWhole();
      }
    }
    persistExploration();
  }

  /** Flip the descriptions on the cards on or off. */
  function toggleDescriptions(): void {
    const next = state.showDescriptions === false;
    state.showDescriptions = next;
    ownShowDescriptions = next;
    schedulePersistUi();
    if (state.view === "map" && state.perspective === "2d") {
      localView.render();
    }
    persistExploration();
  }

  /**
   * A 3D press pins a file; on a pinned file it takes back exactly that pin, as the 2D card's Pin pressed again does, so
   * the subject and the reader stay (2026-11-27: from a file that was the subject and not pinned, a press and
   * a second press dropped the subject too and left the Flow start). On a file discovered through Inspect and not
   * pinned, a press releases that discovery, the file's own contribution (2026-11-01), and the subject stays. A pin
   * taken back can be put back as it was, by the function returned.
   */
  function toggleSpatialNode(nodeId: string): (() => void) | undefined {
    historyControl.pause();
    const retained = (state.pins ?? EMPTY_PIN_SET).entries.some(pin => pin.nodeId === nodeId);
    const discovered = state.discovery?.kind === "file" && state.discovery.nodeId === nodeId;
    if (retained) {
      const held = state.held;
      unpinNode(nodeId);
      return () => changeHeldPin(nodeId, "*", held, false, true);
    }
    if (discovered) releaseSpatialDiscovery(nodeId);
    else {
      // Leaving the unscoped 3D overview by pinning the first file collapses the whole-repo picture to that file's
      // neighbourhood; record a history step so Back returns to the current 3D arrangement (e.g. Flow) instead of
      // skipping past it to the previous layout. Ordinary pin toggles on an already-scoped picture still replace in place.
      const leavingOverview = state.view === "map" && state.perspective === "3d"
        && !state.selectedNode && !(state.pins?.entries.length)
        && !(state.openDirectories?.size) && !state.discovery;
      if (leavingOverview) stepWithinPlace();
      retainNode(nodeId);
    }
    return undefined;
  }

  /** The explicit Pin button retains an inspected file; Unpin takes back that pin alone, as the sphere's press does. */
  function toggleSpatialPin(nodeId: string): void {
    historyControl.pause();
    if ((state.pins ?? EMPTY_PIN_SET).entries.some(pin => pin.nodeId === nodeId)) unpinNode(nodeId);
    else retainNode(nodeId);
  }

  /** A file's discovery let go, with the reader that showed it; pins and the subject stay, as a directory's discovery lets go. */
  function releaseSpatialDiscovery(nodeId: string): void {
    state.discovery = null;
    if (state.inspection?.kind === "file" && state.inspection.nodeId === nodeId) {
      state.inspection = null;
      hideInspection();
    }
    forceGraphView.render();
    persistExploration();
  }

  /** Directory discovery is reversible without implicitly retaining every descendant. Open remains explicit. */
  function toggleSpatialDirectory(directory: string): void {
    if (state.discovery?.kind !== "directory" || state.discovery.directory !== directory) {
      openInspection({ kind: "directory", directory });
      return;
    }
    historyControl.pause();
    state.discovery = null;
    if (state.inspection?.kind === "directory" && state.inspection.directory === directory) {
      state.inspection = null;
      hideInspection();
    }
    forceGraphView.render();
    persistExploration();
  }

  /** An opened directory is shared state; the Local Map owns only its screen anchor and focus. */
  function changeHeldDirectory(directory: string, nextHeld: HeldList): void {
    const frame = localView.captureDirectoryChange(directory);
    state.held = nextHeld;
    localView.clearPathForExploration();
    localView.render();
    frame.afterRender();
    persistExploration(frame.leavingPath);
    if (state.view === "map" && state.perspective === "3d") forceGraphView.render();
  }

  /** A folder opens beside what is asked, and stands until it is closed; a file only arrived at is kept by pinning it. */
  function openRetainedDirectory(directory: string): void {
    const next = openFolder(keepSubject(state.held), directory);
    if (next !== state.held || localView.getActivePath()) changeHeldDirectory(directory, next);
  }

  function keepSubject(list: HeldList): HeldList {
    const id = state.selectedNode?.id;
    return id === undefined || state.pins?.entries.some(pin => pin.nodeId === id) ? list : holdFile(list, id);
  }

  /** Close folders in one step, the first the one that was pressed. */
  function closeRetainedDirectories(directories: readonly string[]): void {
    const next = directories.reduce((held, path) => release(held, { kind: "folder", path }), state.held);
    if (next !== state.held) changeHeldDirectory(directories[0], next);
  }

  /**
   * Take over a changed list of what is held. Fold others away and
   * Unpin others preserve the chosen subject under the hand and supply its discovery, if any.
   */
  function applyHeldChange(nextHeld: HeldList, releaseSubject = false, origin?: "tray" | { discovery: DiscoveryTarget | null; picture: LocalExplorationFrame | null }): void {
    const kept = origin === "tray" ? undefined : origin;
    if (kept) state.discovery = kept.discovery;
    else if (releaseSubject) state.discovery = null;
    const current = state.selectedNode;
    const selectedId = subjectAfterRelease(state.held, nextHeld, current?.id ?? null, releaseSubject);
    const selected = selectedId ? nodesById.get(selectedId) ?? null : null;
    const focused = selected;
    const view = state.perspective === "2d" ? localView : forceGraphView;
    const anchor = focused ? view.getSubjectAnchor(focused.id) : null;
    // Fold others away and Unpin others hold the thing kept where it stands.
    const picture = kept?.picture ?? localView.captureHeldChange();
    state.held = nextHeld;
    if (state.compare) {
      const heldSet = new Set(nextHeld.things.map(formatHeld));
      if (!heldSet.has(state.compare.rows[0]) || !heldSet.has(state.compare.rows[1]) || !heldSet.has(state.compare.with)) {
        state.compare = null;
        clearRowComparisonOverlay();
      }
    }
    state.selectedNode = selected;
    persistExploration(!!localView.getActivePath());
    renderCurrentView();
    if (releaseSubject && !kept && state.perspective === "3d") forceGraphView.fit();
    const framed = picture.afterRender();
    if (focused && anchor && !framed) view.placeSubjectAnchor(focused.id, anchor);
  }

  /** What Fold others away or Unpin others would leave, from the state shown; the 3D pops count only where they are seen. */
  function othersAfter(item: Held, strength: OthersStrength): OthersReleased {
    return releaseOthers(state.held, item, strength, {
      discovery: state.discovery ?? null,
      popped: state.view === "map" && state.perspective === "3d"
        ? new Set([...forceGraphView.poppedGroups()].filter(dir => !isCommunityShellId(dir)))
        : new Set(),
      subject: state.selectedNode?.id ?? null,
      pathOf: id => shownMoment?.fileAt(id) ?? nodesById.get(id)?.codeRelativePath ?? id
    });
  }

  /**
   * Fold others away and Unpin others (the owner's ask of 2026-11-19, two strengths of one gesture, approved the same
   * night), by the tray's own path (`applyHeldChange`): what the pure `releaseOthers` leaves is applied, the subject
   * stays at the fold strength and at the unpin strength follows the release policy unless it is the thing kept, and the
   * 3D map's pops wrap again. Each is one entry of the page's history, so that Back restores every released pin with
   * its symbols and order and every closed directory; each is told once in the page's status region; and the keyboard's
   * focus stays on the control it was chosen from.
   */
  function releaseOthersOf(item: Held, strength: OthersStrength): void {
    const result = othersAfter(item, strength);
    if (result.pins === 0 && result.directories === 0 && !result.discoveryReleased) return;
    const focused = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    const label = focused?.getAttribute("aria-label");
    const isFileItem = !isReference(item) && (item.kind === "file" || item.kind === "row" || item.kind === "internals");
    const keptSubject = isFileItem && state.selectedNode?.id === item.path;
    const releaseSubject = strength === "unpin" && !keptSubject;
    // The 2D map holds the thing kept under the hand by the rule a pin's change uses, which also tells it that a subject
    // moved by a release is no direct choice to re-fit the camera to (found 2026-11-19: without it the card kept left
    // the pointer by 470 px as the map centred its new subject).
    const nextSubject = subjectAfterRelease(state.held, result.list, state.selectedNode?.id ?? null, releaseSubject);
    const captureSymbol = !isReference(item)
      ? (item.kind === "row" ? (rowHeadingOf(item) ?? item.row) : item.kind === "internals" ? INTERNAL_SYMBOL : "*")
      : "*";
    const frame = !isReference(item) && item.kind === "folder"
      ? localView.captureDirectoryChange(item.path)
      : isFileItem
        ? localView.capturePinChange(item.path, captureSymbol, nextSubject)
        : null;
    forceGraphView.keepPoppedGroups(result.popped);
    stepWithinPlace();
    applyHeldChange(result.list, releaseSubject, { discovery: result.discovery, picture: frame });
    // A render can rebuild the control the menu returned focus to, or the pin's change hand it to the Pin beside it; the
    // focus goes back to the control of that name.
    if (label && document.activeElement?.getAttribute("aria-label") !== label) {
      document.querySelector<HTMLElement>(`[aria-label="${CSS.escape(label)}"]`)?.focus({ preventScroll: true });
    }
    announce(othersReleasedWords(result));
  }

  /**
   * The menu's items for the thing kept, in their order: Fold others away when something is open elsewhere, Unpin others
   * when another pin exists; where there is nothing to fold, only Unpin others, and where no other pin, only the fold.
   */
  function othersCommands(item: Held): ItemCommand[] {
    const folds = othersAfter(item, "fold");
    const unpins = othersAfter(item, "unpin");
    return [
      ...folds.directories > 0 || folds.discoveryReleased ? [{ label: "Fold others away", run: () => releaseOthersOf(item, "fold") }] : [],
      ...unpins.pins > 0 ? [{ label: "Unpin others", run: () => releaseOthersOf(item, "unpin") }] : []
    ];
  }

  function focusHeldItem(item: Held): void {
    if (isBoardHeld(item)) {
      if (!bundle.board) return;
      const focus = boardHeldToFocus(item);
      if (!focus) return;
      closeInspection(false);
      if (state.view !== "world") {
        closeKnowledgeCenter(false, { navigate: false });
        historyControl.leave();
        viewBehindSources = "world";
        setActiveView("world", state.perspective);
        state.view = "world";
        renderCurrentView("show");
      }
      worldMapView.api?.pin(focus.kind, focus.id);
      persistExploration();
      return;
    }
    if (isReference(item)) return;
    if (state.view !== "map") {
      closeKnowledgeCenter(false, { navigate: false });
      viewBehindSources = "map";
      setActiveView("map", state.perspective);
      state.view = "map";
      renderCurrentView("show");
    }
    if (item.kind === "folder") {
      closeInspection(false);
      if (!seenInScene(item.path)) (state.perspective === "2d" ? localView : forceGraphView).focusDirectory(item.path);
      persistExploration();
      return;
    }
    if (item.kind !== "file" && item.kind !== "row" && item.kind !== "internals") return;
    closeInspection(false);
    const node = nodesById.get(item.path);
    if (!node) return;
    if (historyControl.absence(item)) historyControl.showFile(node.id);
    const focusSymbol = item.kind === "row"
      ? (rowHeadingOf(item) ?? item.row)
      : item.kind === "internals" ? INTERNAL_SYMBOL : undefined;
    if (seenInScene(node.id)) { /* The scene goes there. */ }
    else if (state.perspective === "2d") localView.focusNode(node.id, shownMoment ? undefined : focusSymbol);
    else forceGraphView.focusNode(node.id);
    persistExploration();
  }

  /** The words a field shows for a held thing: its name, and where it stands for the tooltip. */
  function wordsOf(item: Held): SearchWords {
    const words = describeHeld(item, id => nodesById.get(id)?.name, rootName);
    return { name: words.name, context: words.description };
  }

  /** A field's words with, while the picture shows a moment, the tray's words for a thing that does not stand there. */
  function chipWordsOf(item: Held): SearchWords {
    const absence = historyControl.absence(item);
    const moment = momentWords();
    const isFilePart = !isReference(item) && (item.kind === "file" || item.kind === "row" || item.kind === "internals");
    const at = isFilePart ? shownMoment?.fileAt(item.path) : null;
    const retained = wordsOf(item);
    const specific = !isReference(item) && (item.kind === "row" || item.kind === "internals");
    const words = at ? {
      name: specific ? retained.name : at.slice(at.lastIndexOf("/") + 1),
      context: specific ? `${retained.name} in ${at}` : at
    } : retained;
    return { ...words, ...(absence ? { absence: { words: absence, moment: moment ? `The picture shows ${moment}` : "The picture shows today's bundle" } } : {}) };
  }

  /** A destination as the held item it would be once pinned, for its words and its files. */
  function itemOf(destination: PathDestination): Held {
    if (destination.kind === "directory") return { kind: "folder", path: destination.directory };
    return destination.symbol
      ? heldOfPress(scanAddressGround, destination.nodeId, destination.symbol)
      : { kind: "file", path: destination.nodeId };
  }

  function destinationOfHit(hit: SearchHit): PathDestination {
    if (hit.kind === "directory") return { kind: "directory", directory: shownMoment?.directoryToday(hit.directory) ?? hit.directory };
    const nodeId = shownMoment && shownMoment.graph.nodes.some(node => node.id === hit.node.id)
      ? shownMoment.fileReference(hit.node.id) : hit.node.id;
    return hit.kind === "symbol" ? { kind: "file", nodeId, symbol: hit.symbol } : { kind: "file", nodeId };
  }

  const focusSurfaceTemporarily = (target: HTMLElement | null): void => {
    if (!target || !target.isConnected || target.closest('[inert], [aria-hidden="true"]')) return;
    const hadTabIndex = target.hasAttribute("tabindex");
    if (!hadTabIndex) target.tabIndex = -1;
    focusQuietly(target);
    if (!hadTabIndex) {
      target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true, signal: lifecycle.signal });
    }
  };

  /** Moves DOM focus off `<body>` after picking a search result without stalling 2D arrival pullback on `.local-file-name`. */
  const handoffSearchFocus = (openedDoc: boolean): void => {
    if (openedDoc) {
      const panel = document.getElementById("detail-panel");
      if (panel && !panel.contains(document.activeElement)) {
        giveFocus(document.getElementById("detail-close"));
      }
      return;
    }
    const active = document.activeElement;
    if (active && active !== document.body && active !== document.documentElement && active.tagName !== "INPUT") return;
    if (state.view === "map") {
      focusSurfaceTemporarily(
        state.perspective === "3d"
          ? (document.getElementById("graph-svg") ?? document.getElementById("view-graph"))
          : document.getElementById("view-map")
      );
    } else if (state.view === "world") {
      focusSurfaceTemporarily(document.querySelector<HTMLElement>("#view-world .world") ?? document.getElementById("view-world"));
    }
  };

  /**
   * Pin what a search found and bring it into view: a file with all its symbols, one symbol, or a directory opened.
   * The chosen thing becomes the newest pin. A destination already asked is asked again from it.
   */
  function pinHit(hit: SearchHit): void {
    state.discovery = null;
    // Search rows use the displayed moment's names. Selection uses a lifetime-stable id across moments.
    const destination = destinationOfHit(hit);
    if (destination.kind === "directory") hit = { kind: "directory", directory: destination.directory };
    else {
      const node = nodesById.get(destination.nodeId);
      if (!node) return;
      if (node.archetype === "related-doc") {
        if (hasBundledDoc(node.codePath)) {
          showBundledDocInDetailPanel(node.codePath);
          handoffSearchFocus(true);
        }
        return;
      }
      hit = destination.symbol ? { kind: "symbol", node, symbol: destination.symbol } : { kind: "file", node };
    }
    pathReference = undefined;
    pathReferenceValue = null;
    pathReferenceMissing = false;
    if (state.compare) {
      state.compare = null;
      clearRowComparisonOverlay();
    }
    const asked = state.destination ?? null;
    closeInspection(false);
    if (hit.kind === "directory") {
      if (state.view !== "map") changePerspective(state.perspective);
      openRetainedDirectory(hit.directory);
      state.held = promote(state.held, { kind: "folder", path: hit.directory });
      if (!seenInScene(hit.directory)) (state.perspective === "2d" ? localView : forceGraphView).focusDirectory(hit.directory);
    } else {
      // From another view the Local Map opens on it; inside the map it becomes the subject and the view brings it to the eye.
      if (state.view !== "map") changePerspective(state.perspective, hit.node);
      else if (state.selectedNode?.id !== hit.node.id) markSelected(hit.node);
      if (hit.kind === "file") retainNode(hit.node.id);
      else retainSymbol(hit.node.id, hit.symbol);
      const targetHeld: Held = hit.kind === "file"
        ? { kind: "file", path: hit.node.id }
        : heldOfPress(scanAddressGround, hit.node.id, hit.symbol);
      const targetKey = formatHeld(targetHeld);
      const promoted = state.held.things.find(entry => formatHeld(entry) === targetKey)
        ?? state.held.things.find(entry => !isReference(entry) && entry.kind === "file" && entry.path === hit.node.id);
      if (promoted) state.held = promote(state.held, promoted);
      if (seenInScene(hit.node.id)) { /* The scene goes there. */ }
      else if (state.perspective === "2d") localView.focusNode(hit.node.id, hit.kind === "symbol" ? hit.symbol : undefined);
      else forceGraphView.render();
    }
    state.destination = asked;
    let openedDoc = false;
    if (asked) runPath();
    else {
      persistExploration();
      if (hit.kind !== "directory" && hit.node.archetype === "document" && hasBundledDoc(hit.node.codePath)) {
        focusSidebar(hit.node, hit.kind === "symbol" ? hit.symbol : undefined);
        openedDoc = true;
      }
    }
    handoffSearchFocus(openedDoc);
  }

  /** The two ends of the path asked, where a story can be told between them: a file, a public name or a folder each. */
  function endsAsked(origin = activePathOrigin(), target = state.destination ? itemOf(state.destination) : null): [PathEnd, PathEnd] | null {
    const isEnd = (held: Held | null | undefined): held is PathEnd => !!held && !isReference(held) && (held.kind === "file" || held.kind === "row" || held.kind === "folder");
    return isEnd(origin) && isEnd(target) ? [origin, target] : null;
  }

  /** Answers a path asked on the board there, the whole way first, where it leads from one system into another. */
  function toldOnBoard(origin: Held | null, hit: SearchHit): boolean {
    const ends = state.view === "world" ? endsAsked(origin, itemOf(destinationOfHit(hit))) : null, story = ends && tellFound(ends);
    if (!story?.steps[0].all) return false;
    void storyTeller?.go({ story, at: 0 });
    return true;
  }

  /** Ask for the path from the newest pin to what was chosen; asking is a step in the history. */
  function askPath(hit: SearchHit): void {
    if (toldOnBoard(activePathOrigin(), hit)) return;
    pathReference = undefined;
    pathReferenceValue = null;
    pathReferenceMissing = false;
    state.destination = destinationOfHit(hit);
    runPath();
    // A path is drawn whole on the 2D map: whoever has come out of it in the scene is led down again.
    const from = inScene() && !scene?.flat ? activePathOrigin() : null;
    if (from && !isReference(from) && "path" in from) scene?.goTo(from.path);
    handoffSearchFocus(false);
  }

  /**
   * A path asked on the World Map from the thing pinned there (Tuning's Way Down, a trial of 2026-11-22): between that
   * thing's folder and what was chosen, another thing by its board name or anything the bar finds. The landing is the
   * Local Map's own path, the thing's folder promoted as the newest retained item (so `runPath()` starts from it while
   * keeping earlier Local Map pins intact) and the end its destination, answered whichever
   * way it runs and told from the thing asked from, as every path is.
   */
  function askChain(from: { name: string; folder: string }, hit: SearchHit): void {
    if (toldOnBoard({ kind: "folder", path: from.folder }, hit)) return;
    pathReference = undefined;
    pathReferenceValue = null;
    pathReferenceMissing = false;
    clearPathResult(false);
    state.discovery = null;
    state.selectedNode = null;
    closeInspection(false);
    retainLocalHeld([{ kind: "folder", path: from.folder }]);
    state.destination = destinationOfHit(hit);
    wayDownNote = null;
    runPath();
    handoffSearchFocus(false);
  }

  /** Leave the path: the destination forgotten, the exploration shown again. */
  function leavePath(): void {
    pathReference = undefined;
    pathReferenceValue = null;
    pathReferenceMissing = false;
    state.destination = null;
    if (state.compare) {
      state.compare = null;
      clearRowComparisonOverlay();
    }
    clearPathResult();
  }

  /** Draw the path from the newest pin to the destination, or say why none is drawn; nothing asked clears the report. */
  function runPath(): void {
    if (!restoringPath) pathStep = undefined;
    if (pathReferenceMissing) {
      missingReference(true);
      persistExploration();
      return;
    }
    const origin = activePathOrigin();
    const destination = state.destination ?? null;
    if (!origin || !destination) {
      if (pathReference) missingReference(true);
      else clearPathResult();
      persistExploration();
      return;
    }
    reportPath(origin, destination, true);
    persistExploration();
  }

  /** Reopening a particular reference must never silently substitute another between the same two files. */
  function missingReference(draw: boolean): void {
    clearPathResult(draw);
    searchBar.setStatus("This reference is missing from this scan", "error", reportAt());
    if (draw) renderCurrentView("show");
  }

  /**
   * Ask the path over the ground the picture shows and report it: at a moment of the history over that moment's files
   * and wires, the report naming the commit, and an end that does not stand there said so instead of a path
   * (2026-10-30). `draw` draws the view after; a move of the history draws the picture itself.
   */
  function reportPath(origin: Held, destination: PathDestination, draw: boolean): void {
    const target = itemOf(destination);
    const ground = pathGround();
    const absent = [origin, target].flatMap(item => {
      const words = historyControl.absence(item);
      return words ? [`${wordsOf(item).name}, ${words}`] : [];
    });
    if (absent.length > 0) {
      clearPathResult(draw);
      searchBar.setStatus(absent.join("; "), "", reportAt());
      if (draw) renderCurrentView("show");
      return;
    }
    const originIsPin = !isReference(origin) && (origin.kind === "file" || origin.kind === "row" || origin.kind === "internals");
    const originSymbol = originIsPin
      ? (origin.kind === "file" ? "*" : origin.kind === "internals" ? INTERNAL_SYMBOL : (rowHeadingOf(origin) ?? origin.row))
      : undefined;
    const line = pathReference && !shownMoment && originIsPin ? references.find(origin.path, pathReference) : undefined;
    if (pathReference && !shownMoment && (!line || !originIsPin || destination.kind !== "file"
      || line.from !== origin.path || line.to !== destination.nodeId
      || (rowOf(line.from, line.fromSymbol) ?? "*") !== originSymbol || rowOf(line.to, line.toSymbol) !== destination.symbol)) {
      missingReference(draw);
      return;
    }
    const result = findPath(origin, target, ground);
    if (line && (!result.against || result.drawn.length !== 2 || result.unproved.length)) {
      missingReference(draw);
      return;
    }
    if (line) worldMapView.markReference(line);
    showPathResult(result, ground, draw, origin, target, line);
  }

  /** What the Local Map is about, for the top bar's crumbs: selected file, centred directory, discovery, else newest held. */
  function frameSubject(): CrumbSubject | null {
    if (state.selectedNode) {
      return { kind: "file", path: shownMoment?.fileAt(state.selectedNode.id) ?? state.selectedNode.codeRelativePath };
    }
    if (centredDirectory !== null && state.openDirectories?.has(centredDirectory)) {
      return { kind: "directory", path: shownMoment?.directoryAt(centredDirectory) ?? centredDirectory };
    }
    if (state.discovery?.kind === "directory") {
      return { kind: "directory", path: shownMoment?.directoryAt(state.discovery.directory) ?? state.discovery.directory };
    }
    if (state.discovery?.kind === "file") {
      const node = nodesById.get(state.discovery.nodeId);
      if (node) return { kind: "file", path: shownMoment?.fileAt(node.id) ?? node.codeRelativePath };
    }
    const newest = newestOf(state.held, "map");
    if (newest && !isReference(newest) && newest.kind === "folder") {
      return { kind: "directory", path: shownMoment?.directoryAt(newest.path) ?? newest.path };
    }
    if (newest && !isReference(newest) && (newest.kind === "file" || newest.kind === "row" || newest.kind === "internals")) {
      const node = nodesById.get(newest.path);
      if (node) return { kind: "file", path: shownMoment?.fileAt(node.id) ?? node.codeRelativePath };
    }
    return null;
  }

  function syncPerspectiveControls(): void {
    perspectiveControls.hidden = state.view !== "map";
    if (state.view !== "map" && !inScene() || knowledgeCenterOpen) setLocalHelpOpen(false);
    else if (localHelpOpen) syncLocalHelpContent();
    frame?.sync();
    for (const button of [fitButton, connectedButton, wholeButton, keyButton, tuningButton, spatialStructureButton, spatialFlowButton, showConnectionsButton, historyButton]) button.disabled = changingPerspective;
    // What a hand has half turned, either button leads on.
    graphButton.disabled = changingPerspective && !byHand;
    // A reader can still leave while the first 3D picture is being prepared.
    mapButton.disabled = changingPerspective && !byHand && transitionDestination !== "3d";
    const mirrored = isMirrored(effectiveReads(state));
    mirrorButton.hidden = state.perspective !== "2d";
    mirrorButton.disabled = changingPerspective;
    mirrorButton.setAttribute("aria-pressed", String(mirrored));
    mirrorButton.title = mirrored ? "Mirrored: what uses stands on the left, what it uses on the right. Press to put what offers on the left again"
      : "Mirror the map: put what uses on the left and what offers on the right";
    const descriptionsShown = state.showDescriptions !== false;
    descriptionsButton.hidden = state.perspective !== "2d";
    descriptionsButton.disabled = changingPerspective;
    if (state.perspective === "2d") descriptionsButton.setAttribute("aria-pressed", String(descriptionsShown));
    else descriptionsButton.removeAttribute("aria-pressed");
    descriptionsButton.title = "Descriptions: show or hide inline summaries on cards";
    syncLegendSides(mirrored);
    if (state.view === "map" && state.perspective === "2d") {
      localView.applyReads();
      if (mirrored !== lastRenderedMirrored) {
        lastRenderedMirrored = mirrored;
        if (state.compare && !state.destination && !shownMoment) {
          activeComparisonHandle = null;
          scheduleRowComparisonMount({ focusActive: false });
        }
      }
    }
    fitButton.title =state.perspective === "3d" ? "Fit the current path or retained scope" : "Fit everything the map shows";
    fitButton.setAttribute("aria-label", "Fit current scope");
    historyButton.hidden = !historyControl.available;
    historyButton.setAttribute("aria-pressed", String(historyControl.isOpen()));
    // In 3D two buttons choose the arrangement; in 2D what is pinned does. Show connections stands in both, and in 2D it is
    // busy while a large folder's every connection is being laid out.
    const pathActive2D = !!localView.getActivePath();
    const refining2D = state.perspective === "2d" && localRefiningFlow && isShowConnectionsEnabled(state.showConnections, "2d");
    if (refining2D) {
      showConnectionsButton.dataset.refining = "true";
      showConnectionsButton.setAttribute("aria-busy", "true");
    } else {
      delete showConnectionsButton.dataset.refining;
      showConnectionsButton.removeAttribute("aria-busy");
    }
    spatialStructureButton.hidden = spatialFlowButton.hidden = state.perspective !== "3d";
    const isFlow3D = state.spatialLayout === "flow";
    spatialFlowButton.setAttribute("aria-pressed", String(isFlow3D));
    spatialStructureButton.setAttribute("aria-pressed", String(!isFlow3D));
    spatialFlowButton.title = FLOW_WORDS;
    spatialFlowButton.removeAttribute("aria-description");
    spatialStructureButton.title = STRUCTURE_WORDS;
    const activeSurface = activeConnectionSurface();
    const connectionsOn = isShowConnectionsEnabled(state.showConnections, activeSurface);
    const pathActiveHere = state.perspective === "2d" ? pathActive2D : Boolean(state.destination);
    const unshownHere = pathActiveHere ? 0 : (state.perspective === "3d" ? spatialUnshownConnections : localUnshownConnections);
    showConnectionsButton.hidden = state.view !== "map";
    showConnectionsButton.setAttribute("aria-pressed", String(connectionsOn));
    showConnectionsButton.classList.toggle("has-unshown-connections", !connectionsOn && unshownHere > 0);
    if (connectionsOn) {
      const keepsPinWires = activeSurface === "2d" && !!state.pins?.entries.length;
      const words = keepsPinWires ? "Show only what your pins connect to" : "Hide resting connections";
      showConnectionsButton.title = words;
      showConnectionsButton.setAttribute("aria-description", words);
    } else if (unshownHere > 0) {
      const words = `${unshownHere} ${unshownHere === 1 ? "connection" : "connections"} hidden among shown files. Show connections to draw them.`;
      showConnectionsButton.title = words;
      showConnectionsButton.setAttribute("aria-description", words);
    } else {
      showConnectionsButton.title = "Show all connections";
      showConnectionsButton.removeAttribute("aria-description");
    }
    const whole = state.openDirectories?.has("") ?? false;
    const available = canExpandConnected(state);
    connectedButton.hidden = state.perspective !== "3d" || !isFlow3D;
    connectedButton.disabled = changingPerspective || !available;
    connectedButton.setAttribute("aria-pressed", String(available && !!state.connectedGroup));
    connectedButton.title = !available
      ? whole ? "Close Whole to expand a connected group" : state.destination ? "Close the path to expand a connected group" : "Choose a file or folder to expand its connected group"
      : state.connectedGroup ? "Return to the neighbourhood" : "Show all files connected to your selection, including indirect links";
    wholeButton.setAttribute("aria-pressed", String(whole));
    wholeButton.title = whole ? "Whole picture on: every file is shown; press to return to what you asked about"
      : state.perspective === "3d" ? "Show the whole picture: every file, the other groups and the lone files included" : `Show the whole picture: ${rootName} around what you asked about`;
    mapButton.setAttribute("aria-pressed", String(state.perspective === "2d"));
    graphButton.setAttribute("aria-pressed", String(state.perspective === "3d"));
    mapButton.hidden = graphButton.hidden = false;
    mapButton.title = "Local Map in 2D"; tuningButton.title = "Layout tuning";
    // The 3D button calls when the 2D picture draws connections against its left-to-right order (2026-11-02,
    // counting the cycles' returns since 2026-11-15): amber, in two strengths by their number, with one slow pulse as
    // it lights or rises a strength. Only where left-to-right order means something; never lit over a folder's grid
    // or where 3D is not offered. Its name stays "3D"; the count is its description, by the tooltip.
    const inFlow2D = state.perspective === "2d" && localView.arrangement === "flow" && threeDNotRefused();
    const drawnBackward = inFlow2D ? backwardConnections : 0;
    const strength = inFlow2D ? backwardStrength(drawnBackward) : "none";
    const rises = BACKWARD_STRENGTHS.indexOf(strength) > BACKWARD_STRENGTHS.indexOf(shownStrength);
    shownStrength = strength;
    graphButton.classList.toggle("has-backward-wires", strength !== "none");
    if (strength === "none") delete graphButton.dataset.backward;
    else graphButton.dataset.backward = strength;
    if (rises) {
      graphButton.classList.remove("backward-rising");
      void graphButton.offsetWidth; // the pulse begins again when the cue rises while the last is still running
      graphButton.classList.add("backward-rising");
    }
    if (threeDNotRefused()) graphButton.removeAttribute("aria-disabled");
    else graphButton.setAttribute("aria-disabled", "true");
    graphButton.title = threeDLost ? WEBGL_LOST : !threeDNotRefused() ? WEBGL_REFUSED
      : drawnBackward > 0 ? `${drawnBackward} ${drawnBackward === 1 ? "connection runs" : "connections run"} backward in 2D. Explore this scope in 3D.`
      : "Local Map in 3D";
    historyControl.sync({
      visible: state.view === "map",
      pins: { files: [...new Set((state.pins ?? EMPTY_PIN_SET).entries.map(pin => pin.nodeId))], directories: [...(state.openDirectories ?? [])] },
      subject: state.selectedNode?.id ?? null,
      showAuthors: state.showAuthors ?? false,
      tuning: state.tuning.history
    });
    syncRetainedWords();
    syncStatsLine();
    syncSceneDock();
  }

  /**
   * The tray and the search bar, which name the held things: each said absent where it does not stand at the moment
   * shown, and the destination field offering what a path from the newest pin reaches, at that moment when one is shown.
   */
  function syncRetainedWords(): void {
    if (shownMoment && historicalSearch?.moment !== shownMoment) historicalSearch = { moment: shownMoment, index: searchIndexOf(shownMoment.graph.nodes) };
    searchBar.setIndex(shownMoment ? historicalSearch!.index : searchIndex);
    pinTray.sync(state.held, shouldShowPinTray(state.view), changingPerspective,
      item => historyControl.absence(item),
      state.view === "world" ? "world" : "map");
    const localHeldPaths: string[] = [];
    for (const item of state.held.things) {
      if (isBoardHeld(item) || isReference(item)) continue;
      if (item.kind === "file" || item.kind === "row" || item.kind === "internals" || item.kind === "folder") {
        localHeldPaths.push(item.path);
      }
    }
    worldMapView.setRetainedPinCounts(countPinsByPiece(worldMapView.things, localHeldPaths));
    const newest = activePathOrigin();
    const key = newest ? JSON.stringify([formatHeld(newest), shownMoment?.step ?? null]) : null;
    if (key !== reachKey) {
      reachKey = key;
      const ground = pathGround();
      reach = newest ? reachOf(newest, ground) : null;
    }
    // What a way down left unpinned is said until the pins change (Tuning's Way Down, a trial of 2026-11-22).
    if (wayDownNote && wayDownNote.pins !== pinsKey()) wayDownNote = null;
    searchBar.setNote(state.view === "map" && !state.destination ? wayDownNote?.text ?? null : null);
    // On the World Map, with a thing pinned there and the question carried, the bar's path starts from that thing and
    // takes another thing by its board name, beside everything it takes on the Local Map.
    const from = boardQuestion();
    if (from) {
      searchBar.sync({ name: from.name, context: from.folder }, null, null, false,
        worldMapView.things.filter(thing => thing.name !== from.name).map(thing => ({ name: thing.name, directory: thing.folder })));
      return;
    }
    searchBar.sync(newest ? chipWordsOf(newest) : null, state.destination ? chipWordsOf(itemOf(state.destination)) : null, reach, state.view === "map");
  }

  /** Change how the 2D Local Map arranges its cards; saves the choice and updates the shareable URL. */
  /** Change how the 3D Local Map places its files; the picture re-settles from where it stands, a step in the history. */
  function changeSpatialLayout(layout: SpatialLayout): void {
    if (state.spatialLayout === layout || changingPerspective) return;
    state.spatialLayout = layout;
    renderCurrentView();
    forceGraphView.arriveForLayout();
    persistExploration();
  }

  /**
   * The room that a person may turn to next, being made ready or standing ready: that of the plan that is shown (""), or
   * of the building that the wheel comes nearer to. None once anything that is asked has changed.
   */
  let roomAhead: { of: string; ready: boolean; asked: boolean } | null = null, roomTimer = 0;
  /** @param asked whether somebody is on their way to it now; else it is made in what time the page has left. */
  function makeRoom(of: string, asked: boolean, folder?: string): void {
    if (roomAhead?.of === of) { roomAhead.asked ||= asked; return; }
    if (changingPerspective || !threeDOffered() || roomsAreSlow) return;
    const mine = { of, ready: false, asked }, view = state.view, start = performance.now();
    roomAhead = mine;
    const asking = folder === undefined ? undefined : (render: () => void): void => {
      const { held, selectedNode } = state;
      state.held = { things: [{ kind: "folder", path: folder }] };
      state.selectedNode = null;
      try { render(); } finally { state.held = held; state.selectedNode = selectedNode; }
    };
    void forceGraphView.prepare(() => roomAhead === mine && state.view === view && !changingPerspective, asking, () => mine.asked ? 0 : performance.now() - handMoved < 300 ? 250 : 34).then(drawing => {
      if (drawing !== null && drawing > SLOW_ROOM_MS) roomsAreSlow = true;
      if (roomAhead !== mine) return;
      mine.ready = drawing !== null && !roomsAreSlow;
      performance.measure("live-docs:room-ahead", { start });
      // A hand that has stepped back from the plan meanwhile goes on.
      if (!of) localView.restand();
    });
  }
  /** When the hand last did anything. */
  let handMoved = 0;
  for (const kind of ["pointermove", "pointerdown", "wheel", "keydown"]) window.addEventListener(kind, () => { handMoved = performance.now(); }, { capture: true, passive: true, signal: lifecycle.signal });
  /** Once a plan and the hand over it have both been still for a while its room is made ready, so that the way through it waits for nothing. */
  function makeRoomSoon(): void {
    window.clearTimeout(roomTimer);
    // In the one scene nobody goes from a plan into that room.
    if (scene?.on || state.view !== "map" || state.perspective !== "2d" || !roomsLead()) return;
    roomTimer = window.setTimeout(() => {
      if (performance.now() - handMoved < STILL_HAND_MS) { makeRoomSoon(); return; }
      whenIdle(() => { if (state.view === "map" && state.perspective === "2d" && !document.hidden) makeRoom("", false); }, 2_000);
    }, STILL_HAND_MS);
  }
  let changingPerspective = false, byHand = false, passingThrough = false;
  let pendingPerspective: (() => void) | null = null;
  let perspectiveEpoch = 0;
  let transitionDestination: LocalMapPerspective | null = null;
  let releasePerspectiveCover = (): void => {};
  let cancelPerspectiveAnimation = (): void => {};

  function cancelPerspectiveChange(): void {
    perspectiveEpoch++;
    releasePerspectiveCover();
    cancelPerspectiveAnimation();
    changingPerspective = byHand = passingThrough = false;
    passage.turn(false);
    pendingPerspective = null;
    transitionDestination = null;
  }

  /** Change representation around the map subject; the independently inspected evidence stays open. */
  function changePerspective(requested: LocalMapPerspective, target = state.selectedNode, hand?: HandTurn, back?: () => void): void {
    if (scene?.on && requested === "3d") { scene.up(); return; }
    // What a hand has half turned goes on to where the button leads.
    if (!hand && target?.id === state.selectedNode?.id && passage.lead(requested === "3d" ? "room" : "plan")) return;
    passage.land();
    closeKnowledgeCenter(false, { navigate: false });
    viewBehindSources = "map";
    // Where the browser cannot draw 3D, the request shows its subject in 2D; the 3D control is offered nowhere there.
    const perspective = perspectiveShown(requested, threeDOffered);
    const reversing = changingPerspective && perspective === "2d" && transitionDestination === "3d";
    if (reversing) cancelPerspectiveChange();
    else if (changingPerspective) { pendingPerspective = () => changePerspective(perspective, target); return; }
    const subjectChanged = target?.id !== state.selectedNode?.id;
    if (state.view === "map" && state.perspective === perspective && !subjectChanged) return;
    const epoch = ++perspectiveEpoch;
    transitionDestination = perspective;
    const previous = state.view === "map" ? state.perspective : null;
    const destination = perspective === "2d" ? "map" : "graph";
    const sourceSurface = previous === "2d" ? "map" : "graph";
    const pressed = performance.now();
    const began = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    const sourceScene = previous === "2d" ? captureLocalScene(requireElement("view-map")) : null;
    // A stalled renderer can take seconds to copy one more picture. Return directly to
    // the same map, keeping the subject's position if 3D had finished arriving.
    const direct = previous === "3d" && perspective === "2d"
      && (reversing || requireElement("graph-svg").hasAttribute("data-slow-drawing"));
    const sourceGraph = previous === "3d" && !direct ? forceGraphView.captureScene(Boolean(hand)) : null;
    if (previous === "3d" && perspective === "2d") forceGraphView.setActive(false);
    const captured = performance.now();
    performance.measure("live-docs:switch-capture", { start: pressed, end: captured });
    const releaseCover = previous && !direct ? holdPerspective(requireElement(`view-${sourceSurface}`)) : () => {};
    performance.measure("live-docs:switch-hold", { start: captured });
    releasePerspectiveCover = releaseCover;
    changingPerspective = true;
    byHand = Boolean(hand);
    passage.turn(previous !== null && previous !== perspective && !direct);
    syncPerspectiveControls();
    // By hand every file goes from where it stands to where it will stand, and nothing slides after it.
    if (hand?.into) localView.prepareArrival();
    const source = previous === "2d" ? localView : previous === "3d" ? forceGraphView : null;
    // A pin-only exploration has an identity to hold too, without turning that pin into the selected subject.
    const visualId = hand?.into?.file ?? chosenHop()?.nodeId ?? target?.id ?? state.pins?.entries.at(-1)?.nodeId;
    let anchor = hand?.into ? hand.into.at : visualId && source && !reversing ? source.getSubjectAnchor(visualId) : null;
    // Since 2026-11-19 the moment of the history holds across a switch of perspective: both maps draw it.
    state.selectedNode = target;
    if (target) centredDirectory = null;
    state.view = "map";
    state.perspective = perspective;
    const rendering = performance.now();
    setActiveView(state.view, perspective);
    renderCurrentView(subjectChanged ? "change" : "show");
    // The control that began the change is disabled through it and cannot hold the focus (the browser drops it to the
    // page), so the focus is lent to the current place crumb or Knowledge Center trigger; the control takes it back
    // when the change is done, unless the reader has moved it meanwhile.
    if (began && document.activeElement === document.body) {
      giveQuietFocus(began, document.querySelector<HTMLElement>('#frame-crumbs [aria-current="location"], #knowledge-center-btn'));
    }
    const lent = document.activeElement;
    const returnFocus = (): void => { if (began && began !== lent && document.activeElement === lent) giveQuietFocus(began); };
    if (perspective === "3d" && sourceScene) forceGraphView.revealForTransition(sourceScene.cards.map(card => card.file.id));
    performance.measure("live-docs:switch-render", { start: rendering });
    persistExploration();
    if (!hand && visualId && anchor) {
      const viewport = requireElement(`view-${destination}`).getBoundingClientRect();
      if (anchor.x >= viewport.left && anchor.x <= viewport.right && anchor.y >= viewport.top && anchor.y <= viewport.bottom) {
        (perspective === "2d" ? localView : forceGraphView).placeSubjectAnchor(visualId, anchor);
      } else anchor = null;
    }
    const ready = perspective === "3d" ? forceGraphView.whenReady() : Promise.resolve();
    // The destination is placed about the subject once it has drawn; on the way to 3D its picture is read then and held
    // still until the transition has played, and its camera's flight goes on from where the transition leaves it.
    const arrived = ready.then(() => {
      if (epoch !== perspectiveEpoch) return null;
      if (hand && perspective === "3d") forceGraphView.standFramed();
      else if (hand?.into) localView.standAbout(hand.into.file, hand.into.at);
      else if (!hand && visualId && anchor) {
        (perspective === "2d" ? localView : forceGraphView).placeSubjectAnchor(visualId, anchor);
      }
      if (perspective !== "3d" || !previous || previous === perspective) return null;
      const graph = forceGraphView.captureScene(Boolean(hand));
      forceGraphView.setActive(false);
      return graph;
    });
    // The transition starts when the destination has drawn.
    void arrived.then(arrivedGraph => {
      if (epoch !== perspectiveEpoch) { releaseCover(); return; }
      if (!previous || previous === perspective || reversing) {
        transitionDestination = null;
        changingPerspective = false;
        passage.turn(false);
        syncPerspectiveControls();
        returnFocus();
        releaseCover();
        return;
      }
      const finishSwitch = (): void => {
        if (epoch !== perspectiveEpoch) return;
        releaseCover();
        transitionDestination = null;
        changingPerspective = byHand = false;
        passage.turn(false);
        syncPerspectiveControls();
        returnFocus();
        forceGraphView.setActive(state.view === "map" && state.perspective === "3d");
        if (!localView.isShown()) localView.setVisible(false);
        // The arriving map keeps the subject under the eye, then slides it into frame.
        if (hand) { if (perspective === "3d") forceGraphView.wheelOn(hand.over); }
        else if (chosenHop() || (perspective === "2d" && activePathHops.length)) framePathHop();
        else if (perspective === "2d") localView.settleIntoFrame();
        else forceGraphView.settleIntoFrame();
        const pending = pendingPerspective; pendingPerspective = null; pending?.();
        makeRoomSoon();
      };
      if (direct) { finishSwitch(); return; }
      // Where the board lies round both, the plan goes on under the buttons, and the window alone cuts what moves.
      const drawnIn = requireElement(passage.sharedFloor() ? "view-graph" : `view-${destination}`).getBoundingClientRect();
      const scene = sourceScene ?? captureLocalScene(requireElement("view-map"));
      forceGraphView.setActive(false);
      const starting = performance.now();
      cancelPerspectiveAnimation = animatePerspective(scene, perspective === "3d" ? arrivedGraph! : sourceGraph!, perspective === "3d", visualId ?? "", drawnIn, finishSwitch, passage.sharedFloor(),
        hand && { follow: now => hand.follow(now), get home() { return hand.home; }, into: hand.into, back: () => { cancelPerspectiveChange(); back?.(); } });
      performance.measure("live-docs:switch-animation-setup", { start: starting });
      // The plan that turns is the plan itself: on the way to 3D it is held until it has.
      if (perspective === "2d") releaseCover();
    });
    highlightSelectedCards();
    performance.measure("live-docs:switch-press", { start: pressed });
  }

  // Local Map ? help shortcut (outside editable fields and modals) and Escape dismissal ahead of the reader/overlay handlers.
  document.addEventListener("keydown", event => {
    if (event.defaultPrevented) return;
    if (event.key === "Escape" && localHelpOpen) {
      if (document.querySelector(":popover-open, .item-menu:not([hidden]), .share-popover:not([hidden]), .frame-popover:not([hidden]), #print-map-notice:not([hidden])")) return;
      event.preventDefault();
      setLocalHelpOpen(false, true);
      return;
    }
    if (
      event.key === "?"
      && !event.ctrlKey
      && !event.metaKey
      && !event.altKey
      && (state.view === "map" || inScene())
      && !knowledgeCenterOpen
      && !isEditableKeyboardTarget(event.target)
      && !document.querySelector('[aria-modal="true"]')
    ) {
      event.preventDefault();
      setLocalHelpOpen(!localHelpOpen);
    }
  }, { signal: lifecycle.signal });

  // Escape dismisses the Knowledge Center overlay only after any surface above it (Share, Key, Tuning, menus, reader) has closed.
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented || !knowledgeCenterOpen) return;
    if (document.querySelector(".share-popover:not([hidden]), .frame-popover:not([hidden]), #detail-panel.visible, .item-menu:not([hidden]), #print-map-notice:not([hidden])")) return;
    closeKnowledgeCenter(true);
    event.preventDefault();
  }, { signal: lifecycle.signal });

  document.addEventListener("pointerdown", event => {
    if (!knowledgeCenterOpen) return;
    const target = event.target instanceof Node ? event.target : null;
    const viewsEl = document.getElementById("views");
    const overlay = document.getElementById("view-sources");
    const detailPanelEl = document.getElementById("detail-panel");
    // Only clicks on the underlying map surface dismiss Knowledge Center; top-bar controls (Back/Forward, Share,
    // Appearance, breadcrumbs, Search) pass straight through without premature dismissal.
    if (!target || !viewsEl?.contains(target) || overlay?.contains(target) || detailPanelEl?.contains(target)) return;
    closeKnowledgeCenter(false);
    // Prevent the closing outside tap on desktop from clicking through to the map underneath.
    event.stopPropagation();
  }, { capture: true, signal: lifecycle.signal });

  requireElement("download-doc-btn").addEventListener("click", () => detailPanel.downloadCurrentDoc());

  const zooms: Record<string, () => void> = {
    in: () => localView.zoomIn(),
    out: () => localView.zoomOut(),
    reset: () => localView.resetZoom()
  };
  for (const button of document.querySelectorAll<HTMLButtonElement>("#controls [data-zoom]")) {
    const zoom = zooms[button.dataset.zoom ?? ""];
    button.addEventListener("click", () => {
      if (state.view !== "map" || state.perspective !== "2d") return;
      zoom();
      localView.drawConnections();
    });
  }

  // The skip link moves the keyboard to the views, where the next Tab enters the map, and leaves the address alone:
  // the exploration lives in its query, and a fragment would be one more thing a shared link carried for nothing.
  // The views take focus only for this: a click on the map must not focus their frame.
  document.querySelector<HTMLAnchorElement>(".skip-link")?.addEventListener("click", event => {
    event.preventDefault();
    const views = requireElement("views");
    views.tabIndex = -1;
    views.addEventListener("blur", () => views.removeAttribute("tabindex"), { once: true });
    views.focus();
  });

  window.addEventListener("resize", () => {
    if (printMedia.matches) return;
    syncReaderPresentation();
    positionSourcesOverlay();
    if (state.view === "map" && state.perspective === "2d") {
      localView.drawConnections();
    }
  }, { signal: lifecycle.signal });

  // ==================
  // PATHS
  // ==================

  let restoringPath = false;
  let activePathKey: string | null = null;
  let activePathHops: readonly PathHop[] = [];
  let activePathHopIndex = 0;
  let pathStep = pathStepFromResolved(initialResolved?.at ?? null);

  /** Never point at a different file if a new scan changed the route. A path can visit a file at several rows. */
  function chosenHop(): PathHop | undefined {
    if (!pathStep) return undefined;
    const hop = activePathHops[pathStep.index];
    return hop && todayFile(hop.nodeId) === pathStep.nodeId && hop.symbol === pathStep.symbol ? hop : undefined;
  }

  /** Smoothly frame the current visit on whichever Local Map perspective is active (2D or 3D). */
  function framePathHop(): void {
    const hop = activePathHops[activePathHopIndex];
    if (!hop || state.view !== "map") return;
    if (state.perspective === "2d") {
      localView.fitMapToPath();
    } else if (state.perspective === "3d") {
      const today = shownMoment ? shownMoment.fileReference(hop.node.id) : hop.node.id;
      forceGraphView.focusNode(today ?? hop.node.id);
    }
  }

  /** Step backward (`-1`) or forward (`+1`) along the active FROM/TO path, centering camera and syncing an already-open Reader. */
  function stepActivePath(delta: -1 | 1): void {
    if (!activePathHops.length) return;
    const next = Math.max(0, Math.min(activePathHops.length - 1, activePathHopIndex + delta));
    if (next === activePathHopIndex && activePathHops.length > 1) {
      framePathHop();
      return;
    }
    selectPathHop(next);
  }

  /** Open any requested evidence before framing the step in the space the reader leaves. */
  function selectPathHop(next: number, inspect = false): void {
    const hop = activePathHops[next];
    if (!hop) return;
    const nodeId = todayFile(hop.nodeId);
    pathStep = { index: next, nodeId, ...(hop.symbol ? { symbol: hop.symbol } : {}) };
    activePathHopIndex = next;
    searchBar.setActiveHop(next);
    // Opening evidence is a new place. Once open, the reader follows Next without adding a Back press per row.
    const reader = document.querySelector("#detail-panel.visible");
    const node = (inspect || reader) && nodesById.get(nodeId);
    if (node) {
      if (reader && !inspect) joinRestOfTask();
      focusSidebar(node, hop.symbol);
    } else persistExploration();
    framePathHop();
  }

  /** What the report's tooltip says of a path between two things of the board: it is a shortest connection, not a request's route. */
  const SHORTEST_CONNECTION_HELP = "The fewest files that join the two folders, one of perhaps several such routes. What runs between them may pass through other files.";

  /**
   * Shows what the search found. Every route is drawn in its own direction without
   * backwards wires: asked from what offers, the 2D picture draws offers-first
   * (`offersFirst`); asked from what uses, the 2D picture draws mirrored
   * (`usesFirst`) via the transient `state.pathReads` override so the strip and
   * the picture both read left-to-right from the asked start at reading scale.
   * Clicking Mirror flips `state.pathReads` in place without mutating the viewer's
   * persisted exploration direction, and clearing the path restores it.
   */
  const showPathResult = (result: PathfindResult, ground: PathGround, draw: boolean, origin: Held, target: Held, line?: WireLine): void => {
    // A question asked through the global bar opens the Local Map for every outcome. Restoring a saved place keeps
    // its chosen view, where the question is retained and the report stays hidden until the person returns to the map.
    if (!restoringPath && state.view !== "map") {
      closeKnowledgeCenter(false, { navigate: false });
      viewBehindSources = "map";
      state.view = "map";
      setActiveView("map", state.perspective);
    }

    if (result.drawn.length > 0) {
      const { drawn, against } = result;
      const asked = against ? drawn.at(-1)! : drawn[0];
      // Reading evidence is independent of the path being drawn.

      // Path mode draws over a selected file; when none is selected yet, the file asked from becomes it. An existing
      // selection is kept, so Clear returns to the place the person was, address included. Mark it without running an
      // intermediate exploration render so no exploration arrival timer starts before path mode takes over.
      if (!state.selectedNode) {
        // The file as it stands today: at a moment, a hop is named as the moment names it.
        const today = shownMoment ? shownMoment.fileReference(asked.nodeId) : asked.nodeId;
        const node = today === null ? undefined : nodesById.get(today);
        if (node) markSelected(node);
      }

      // Draw routes from their asked start by reflecting offers-first layout when asked from the consumer end.
      // Preserve an explicit Mirror click when the exact same path merely re-renders (e.g. history scrubber move).
      const pathKey = JSON.stringify([against, pathReference, ...drawn.map(hop => [hop.nodeId, hop.symbol])]);
      const pathChanged = activePathKey !== pathKey;
      if (state.pathReads == null || pathChanged) {
        state.pathReads = against ? "usesFirst" : "offersFirst";
      }
      activePathKey = pathKey;

      // Told from the end asked from to the end asked for; drawn in the matching reading direction.
      const toldHops = against ? [...drawn].reverse() : drawn;
      activePathHops = toldHops;
      activePathHopIndex = chosenHop() ? pathStep!.index : 0;
      // A path through one reference alone has nothing more to tell, and a past moment keeps no names to tell it with.
      searchBar.showPath(toldHops, against ? "uses" : "used-by", activePathHopIndex, !line && !shownMoment && endsAsked() !== null);

      const nodeIds = drawn.map(hop => hop.nodeId);
      const backward = result.repeatedFile ? 0 : referencesAgainstPath(nodeIds, ground.links);
      const notDrawn = backward === 0
        ? ""
        : `; ${backward} ${backward === 1 ? "reference" : "references"} between these files ${backward === 1 ? "runs" : "run"} the other way and ${backward === 1 ? "is" : "are"} not drawn in 2D`;
      // Write the status strip before rendering so #path-report has its final height before fitMapToPath measures the frame.
      // Between two things of the board (Tuning's Way Down, a trial of 2026-11-22) the report says what the route is, one
      // shortest connection, and its tooltip what it is not; the wording is the owner's to settle.
      const from = carriesQuestion() && !isReference(origin) && origin.kind === "folder" ? thingOfFolder(origin.path) : undefined;
      const to = from && !isReference(target) && target.kind === "folder" ? thingOfFolder(target.path) : undefined;
      // Where several paths are equally short the first is drawn, and the report says how many there are.
      const many = result.shortestPaths > 1 ? result.shortestPaths.toLocaleString("en-US") : "";
      const ways = many ? ` · one of ${many} equally short` : "";
      const found = from && to ? `One ${many ? `of ${many} shortest connections` : "shortest connection"} between ${from} and ${to}: ${drawn.length} files` : `Path found: ${drawn.length} files${ways}`;
      const limited = result.unproved.length > 0 || (!!pathReference && !!shownMoment);
      const reason = shownMoment ? "History omits reference rows"
        : result.unproved.length > 1 ? "The scan can’t confirm this pair of rows"
        : result.unproved[0] === "from" ? "Start row unconfirmed"
        : result.unproved[0] === "to" ? "End row unconfirmed"
        : "No continuous chain of rows";
      const reportText = limited ? `File path only · ${reason}`
        : line?.basis ? `From ${line.basis}`
        : line ? [line.typeOnly ? "Type import" : line.kind[0].toUpperCase() + line.kind.slice(1), line.parameter ?? line.label].join(" · ")
        : result.repeatedFile ? `${drawn.length} steps · Repeated files share a card`
        : found;
      const report = searchBar.setStatus(`${reportText}${notDrawn}`, limited ? "" : "success", reportAt());
      if (from && to) report.title = SHORTEST_CONNECTION_HELP;

      // Even on a file-only path, keep the question visible on each card. Only the proved rows below filter wires.
      const cardRow = (hop: PathHop, end: Held): string | undefined => {
        if (hop.symbol || !ground.graph || isReference(end) || end.kind !== "row") return hop.symbol;
        const heading = rowHeadingOf(end);
        if (!heading) return undefined;
        return hop.node.publicSymbols.filter(name => name === heading).length === 1 ? heading : undefined;
      };
      localView.setActivePath({
        nodeIds,
        rows: drawn.map(hop => hop.symbol),
        exact: !!line,
        fromSymbol: cardRow(drawn[0], against ? target : origin),
        toSymbol: cardRow(drawn[drawn.length - 1], against ? origin : target)
      });

      if (draw && !restoringPath) {
        renderCurrentView();
        highlightSelectedCards();
      }
      syncPerspectiveControls();
      return;
    }

    // Nothing drawn: a path shown before leaves, and the status says why
    clearPathResult(draw);

    // No path is no proof that nothing connects: where something went unread on the way, the report says on how many
    // files, and its tooltip what it was, in the command line's own words.
    const { notRead } = result.route, gaps = notRead ? filesWithGaps(notRead).size : 0;
    const searched = `(searched ${result.searchedNodes} files${gaps ? `, ${gaps} with something unread` : ""})`;
    const said = searchBar.setStatus(
      result.maxDepthReached ? `No path found within ${Math.max(0, ground.nodesById.size - 1)} hops either way ${searched}` : `No path found either way ${searched}`,
      "error",
      reportAt()
    );
    if (notRead && gaps) said.title = notReadWords(notRead, "a path could pass through").join("\n");
    if (draw) renderCurrentView("show");
  };

  /** Take the path's report off the page and the path out of the Local Map; the destination asked is kept by the caller. `draw` redraws the 3D picture and syncs the toolbar. */
  const clearPathResult = (draw = true): void => {
    activePathKey = null;
    activePathHops = [];
    activePathHopIndex = 0;
    pathStep = undefined;
    state.pathReads = null;
    searchBar.clearPath();
    localView.setActivePath(null);
    if (draw) {
      if (state.view === "map" && state.perspective === "3d") forceGraphView.render();
      syncPerspectiveControls();
    }
  };

  // The node to focus first, chosen before the first drawing so that the page draws the focused picture once, rather
  // than a default picture and then the focused one.
  const urlRequestedNodeId = initialResolved?.subject?.path ?? null;
  const urlNamedSubject = initialRead.kind === "ok" && initialRead.payload.ask.subject !== undefined;
  const urlNamedHeld = initialRead.kind === "ok" && (initialRead.payload.ask.held?.length ?? 0) > 0;
  const storedNodeId = !hasInitialUrlState ? (persistedNav?.nodeId ?? null) : null;
  // An address that opens a directory and names no file is the door into that directory: nothing is put in focus for it.
  const enteredByDirectory = !urlNamedSubject && !storedNodeId && ((state.openDirectories?.size ?? 0) > 0 || urlNamedHeld);

  const initialFocusNodeId = (() => {
    if (enteredByDirectory || initialFromPacked || urlNamedSubject) {
      return urlRequestedNodeId;
    }
    if (storedNodeId && nodesById.has(storedNodeId)) {
      return storedNodeId;
    }
    // The docs' entry points decide the landing: the one entry outside the sample roots, or the root when there are
    // several or none a reading starts at; the guess by file name only when the docs declare no entry at all.
    const landing = landingOf(bundle.graph, bundle.sampleRoots ?? []);
    if (landing.kind === "file") return landing.codePath;
    if (landing.kind === "root") return null;
    return inferDefaultEntryNodeId(graphData, resolveLinkEndpoint, currentNodesById);
  })();
  const focusNode = initialFocusNodeId ? nodesById.get(initialFocusNodeId) : undefined;
  if (focusNode) {
    markSelected(focusNode);
  } else if (initialFocusNodeId) {
    console.warn(`Initial focus node not found: ${initialFocusNodeId}`);
  }

  // Set initial active view state based on parsed URL/config
  if (state.view === "sources") {
    knowledgeCenterOpen = true;
    viewBehindSources = (state.pins?.entries.length ?? 0) > 0
      || (state.openDirectories?.size ?? 0) > 0
      || Boolean(initialFocusNodeId)
      ? "map"
      : defaultMapView;
    setActiveView(viewBehindSources, state.perspective);
    setKnowledgeCenterOverlay(true);
  } else {
    viewBehindSources = state.view;
    setActiveView(state.view, state.perspective);
  }

  state.connectedGroup = initialResolved?.group === true && canExpandConnected(state);

  // Render initial view
  // Mount the arrival strip before initial framing so any arrival notice reserves its height on the first frame.
  syncArrivalBar();
  // Resolve a shared path before drawing, so loading it never paints an unrelated neighborhood first.
  if (state.destination || pathReference || pathReferenceMissing) {
    restoringPath = true;
    try { runPath(); } finally { restoringPath = false; }
  }
  // An address that names a commit opens the map on that moment (or surfaces an absent-commit notice), before the first drawing.
  const initialAskedCommit = state.historyCommit ?? arrivalForward?.when ?? null;
  if (initialAskedCommit && state.view === "map") void historyControl.showCommit(initialAskedCommit);
  cleanups.push(watchLocalKinds());
  renderRestoredView();
  if (state.compare && !state.destination) {
    const incomingCompare = state.compare;
    scheduleRowComparisonMount({
      focusActive: false,
      onExhausted: () => {
        if (activeComparisonHandle || state.compare !== incomingCompare) return;
        state.compare = null;
        const message = "Could not show stationary comparison for those cards in this layout.";
        wayDownNote = { pins: pinsKey(), text: message };
        syncRetainedWords();
        announce(message);
      }
    });
  }

  if (focusNode) {
    setTimeout(highlightSelectedCards, 100);
  }

  syncTuningControls = initTuningPanel({
    state,
    onTuningChange: reset => {
      // Reset to defaults is the reader's act on every Tuning setting, and taking it back gives them their own again.
      if (reset === "reset") ownSettings.resetTuning(getDefaultTuning(), { filters: state.filters, tuning: state.tuning });
      else if (reset === "undo") ownSettings.undoResetTuning({ filters: state.filters, tuning: state.tuning });
      schedulePersistUi();
      persistExploration();
      syncPerspectiveControls();
      worldMapView.refresh();
    },
    onRender: () => {
      // The spatial renderer owns both file and directory camera anchors.
      if (state.perspective === "3d") {
        renderCurrentView();
        return;
      }
      // An explicit tuning action owns the camera from this point, including
      // when the initial automatic framing has not finished yet.
      const subject = state.selectedNode;
      const view = localView;
      const anchor = subject ? view.getSubjectAnchor(subject.id) : null;
      if (subject && anchor) view.placeSubjectAnchor(subject.id, anchor);
      renderCurrentView();
      if (subject && anchor) view.placeSubjectAnchor(subject.id, anchor);
    },
    drawLocalConnections: () => localView.drawConnections(),
    onScanGrowth: () => { if (threeDShown) playScan(); }
  });
  // The controls, set from what is shown, may have brought a value into their range: that is no act of the reader's.
  ownSettings.shownByAddress({ filters: state.filters, tuning: state.tuning });
  syncSharedSettings();
  if (!bundle.history) withholdFirstCommitOrder("First-commit order needs a history, which this map does not carry.");

  // The browser's answer on WebGL, when it comes after the controls are built: a no makes the 3D control and Tuning's 3D
  // layout unavailable, with their reason, and lets the remembered choice be written as it now stands.
  threeDAnswered = offered => {
    if (offered) { schedulePersistNav(); return; }
    graphButton.setAttribute("aria-disabled", "true");
    withholdThreeDLayout(WEBGL_REFUSED);
    syncPerspectiveControls();
    schedulePersistNav();
  };
  if (webglKnown() === false) withholdThreeDLayout(WEBGL_REFUSED);
  threeDControlsBuilt = true;
  // A page that arrived in 2D asks once it is idle after its first picture, or within three seconds whatever happens.
  if (webglKnown() === undefined && !scene?.asked) whenIdle(() => { threeDOffered(); }, 3_000);

  tellStory(storyOf(initialResolved?.story), initialResolved?.held.length ?? 0);
  // Record the actual initial subject and reader before arming history, including plain and remembered entry links.
  persistExploration();
  // Back and Forward: a move to another place is an entry, and landing on one shows the place its address names.
  // Opaque file:// origins may refuse History API mutations in strict browsers; degrade cleanly without crashing.
  try {
    cleanups.push(startHistory({ placeOf, restore: restoreFromUrl }));
  } catch {
    // History API unavailable on this origin.
  }
  const backButton = document.getElementById("history-back");
  const forwardButton = document.getElementById("history-forward");
  const readerBack = requireElement<HTMLButtonElement>("reader-back");
  const readerForward = requireElement<HTMLButtonElement>("reader-forward");
  const syncHistoryButtons = (): void => {
    if (backButton instanceof HTMLButtonElement) {
      backButton.disabled = !canGoBack();
    }
    if (forwardButton instanceof HTMLButtonElement) {
      forwardButton.disabled = !canGoForward();
    }
    readerBack.disabled = !canGoBack();
    readerForward.disabled = !canGoForward();
  };
  cleanups.push(onHistoryChange(syncHistoryButtons));
  syncHistoryButtons();
  backButton?.addEventListener("click", () => window.history.back());
  forwardButton?.addEventListener("click", () => window.history.forward());
  readerBack.addEventListener("click", () => window.history.back());
  readerForward.addEventListener("click", () => window.history.forward());
  readerRoom.addEventListener("change", () => {
    if (!printMedia.matches) syncReaderPresentation();
  }, { signal: lifecycle.signal });
  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || !state.inspection) return;
    if (event.key === "Escape") {
      // An open popover, the ancestry chooser, stands above the reader; the browser closes it on this same Escape.
      if (document.querySelector(":popover-open")) return;
      event.preventDefault();
      closeInspection();
      return;
    }
    if (event.key !== "Tab" || !readerIsModal()) return;
    const controls = [...requireElement("detail-panel").querySelectorAll<HTMLElement>(
      'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex="0"]'
    )].filter(element => !element.closest("[hidden], [inert]") && element.getClientRects().length > 0);
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && (document.activeElement === first || !requireElement("detail-panel").contains(document.activeElement))) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }, { signal: lifecycle.signal });

  /** Strips reader evidence (`ask.read` and `look.dialog`) so evidence-only Back/Forward skips map re-render. */
  const withoutRead = (payload: Omit<Format4Payload, "v">): Omit<Format4Payload, "v"> => {
    const { read: _read, ...restAsk } = payload.ask;
    void _read;
    if (!payload.look) return { ...payload, ask: restAsk };
    const { dialog: _dialog, ...restLook } = payload.look;
    void _dialog;
    return {
      ...payload,
      ask: restAsk,
      ...(Object.keys(restLook).length > 0 ? { look: restLook } : {})
    };
  };

  /**
   * Restores a validated format-4 payload (from a packed link, pasted view code, plain address, or Back/Forward)
   * through the single resolution gate without mutating the reader's own `localStorage` preferences.
   */
  async function applyIncomingLink(
    incoming: Format4Payload,
    droppedSettings: readonly string[],
    fromPacked: boolean,
    options: { expectedAddress?: string; persistToUrl: boolean }
  ): Promise<void> {
    historyControl.pause();
    const candidates = linkPastCandidatePaths(incoming);
    const pastFiles = candidates.files.filter(path => !Object.hasOwn(files, path));
    const pastFolders = candidates.folders.filter(folder => !todayHasFolder(files, folder));
    if (pastFiles.length > 0 || pastFolders.length > 0 || candidates.commit) {
      await historyControl.restoreReferences([...pastFiles, ...pastFolders], candidates.commit);
      drawnCache = null;
    }
    // A second Back/Forward or deliberate navigation may have superseded the request while the sequence loaded.
    if (lifecycle.signal.aborted || (options.expectedAddress !== undefined && historyAddress().href !== options.expectedAddress)) return;

    const loadedCommits = historyControl.commits();
    const ground = buildLinkGround(
      historyControl.available
        ? { hasFile: path => historyControl.hasFile(path), hasFolder: dir => historyControl.hasDirectory(dir) }
        : undefined,
      loadedCommits.length > 0 || !historyControl.available ? loadedCommits : undefined
    );
    const resolution = resolveLink(incoming, ground, droppedSettings);
    const resolved = resolution.state;
    const look = fromPacked ? resolved.look : null;
    const { arrival: nextArrival, forward: nextForward } = buildArrival(incoming, resolution);

    const nextView: ViewName = viewFromPicture(resolved.start.picture);
    const requestedPerspective = perspectiveFromStart(resolved.start, resolved.look, state.perspective);
    const nextPerspective = perspectiveShown(requestedPerspective, threeDOffered);
    const nextSpatialLayout: SpatialLayout = resolved.start.picture === "room"
      ? (resolved.start.arranged ?? state.spatialLayout)
      : (resolved.look?.room ?? state.spatialLayout);
    const syncUrlAfterApply = (): void => {
      const refused3d = nextView === "map" && nextPerspective !== requestedPerspective;
      if (options.persistToUrl || refused3d) {
        try {
          writePageLink(pageLink());
          syncPoppedCommunitiesState();
        } catch {
          // History API unavailable on this origin.
        }
      }
    };

    // Start from the reader’s settings, as on a fresh load. The previous address may have shown another sender’s.
    const nextTuning = applyLayoutSettings(structuredClone(ownSettings.own().tuning), look?.settings);
    const nextFilters = fromPacked ? filtersFromHidden(resolved.hidden) : { ...ownSettings.own().filters };
    const nextShowDescriptions = look !== null ? look.descriptions !== false : ownShowDescriptions;
    const targetSurface: ConnectionSurface = nextPerspective === "3d"
      ? (nextSpatialLayout === "flow" ? "3d-flow" : "3d-structure")
      : "2d";
    const nextShowConnectionsMap: ShowConnectionsMap = { ...ownShowConnections };
    if (look?.connections?.map !== undefined) {
      nextShowConnectionsMap[targetSurface] = look.connections.map;
    }
    const nextWorldConn = look?.connections?.world ?? (bundle.board ? worldMapView.ownConnections() : undefined);
    if (nextWorldConn !== undefined) {
      nextShowConnectionsMap.world = nextWorldConn;
    }
    const nextBoardLight = bundle.board ? look?.board ?? worldMapView.ownTheme() : undefined;

    const nextHeld: HeldList = { things: resolved.held };
    const nextDrawn = projectDrawn(nextHeld);
    const nextNode = resolved.subject ? nodesById.get(resolved.subject.path) ?? null : null;
    const nextDestination = resolved.to ? addressToDestination(resolved.to) : null;
    const nextViaResolved = resolved.via ? resolveReferenceLine(bundle.graph, resolved.via, "link") : null;
    const nextPathReference = nextViaResolved?.outcome === "one" ? referenceKey(nextViaResolved.line) : undefined;
    const nextPathReferenceValue = nextViaResolved?.outcome === "one" ? nextViaResolved.reference : null;
    const nextPathReferenceMissing = incoming.ask.via !== undefined && nextPathReference === undefined;
    const nextPathStep = pathStepFromResolved(resolved.at);
    const nextCompare: CompareState | null = resolved.compare
      ? {
          rows: [formatAddress(resolved.compare.rows[0]), formatAddress(resolved.compare.rows[1])],
          with: formatAddress(resolved.compare.with),
          front: resolved.compare.front
        }
      : null;
    const nextInspection = inspectionFromResolved(resolved.read, look?.dialog);
    const nextDiscovery = discoveryFromResolved(resolved.found)
      ?? (nextView === "map" && nextPerspective === "3d" && nextInspection?.presentation !== "reading"
        ? (nextInspection?.kind === "file" ? { kind: "file", nodeId: nextInspection.nodeId }
          : nextInspection?.kind === "directory" ? nextInspection : null)
        : null);
    const nextReachFrom = resolved.reachFrom ? addressToDestination(resolved.reachFrom) : null;
    const nextOpenSheets = new Set(sheetsFromResolved(resolved?.open ?? []));
    const nextPopped = new Set((look?.popped ?? []).map(folder => folder.path));
    if (options.expectedAddress !== undefined && isUnscopedFlowOverview({
      view: nextView,
      perspective: nextPerspective,
      spatialLayout: nextSpatialLayout,
      hasSubject: nextNode !== null,
      hasHeld: nextDrawn.pins.entries.length > 0 || nextDrawn.openDirectories.size > 0,
      hasDiscovery: Boolean(nextDiscovery),
      hasDestination: Boolean(nextDestination)
    })) {
      for (const id of readPoppedCommunitiesState()) nextPopped.add(id);
    }
    const nextConnectedGroup = resolved.group && canExpandConnected({
      view: nextView,
      perspective: nextPerspective,
      spatialLayout: nextSpatialLayout,
      selectedNode: nextNode,
      inspection: nextInspection,
      destination: nextDestination,
      discovery: nextDiscovery,
      pins: nextDrawn.pins,
      openDirectories: nextDrawn.openDirectories
    });
    const nextBuiltOn = resolved.builtOn || undefined;
    const nextWorldSlice = worldSliceFromResolved(resolved.slice);
    const nextCommit = resolved.when;
    const nextAuthors = look?.authors === true;

    const nextStory = storyOf(resolved.story);
    const candidatePayload = buildLinkPayload({
      view: nextView,
      perspective: nextPerspective,
      spatialLayout: nextSpatialLayout,
      held: nextHeld,
      worldSlice: nextWorldSlice,
      selectedNode: nextNode,
      destination: nextDestination,
      pathReferenceValue: nextPathReferenceValue,
      pathStep: nextPathStep,
      compare: nextCompare,
      inspection: nextInspection,
      discovery: nextDiscovery,
      reachFrom: nextReachFrom,
      connectedGroup: nextConnectedGroup,
      historyCommit: nextCommit,
      filters: nextFilters,
      builtOn: nextBuiltOn,
      openSheets: nextOpenSheets,
      popped: nextPerspective === "3d" ? nextPopped : new Set(),
      showDescriptions: nextShowDescriptions,
      showConnections: nextShowConnectionsMap,
      worldConnections: nextWorldConn,
      boardLight: lightInAddress(nextBoardLight),
      showAuthors: nextAuthors,
      tuning: nextTuning,
      story: nextStory && storyInLink(nextStory),
      forward: nextForward
    }, { includeLook: true, omitAbsent: false });

    itemMenu.close();
    sharePopover.close();
    // Evidence-only Back/Forward leaves camera, DOM identity and the running layout search untouched.
    const sameConnections = CONNECTION_SURFACES.every(surface => surface === "world" ||
      isShowConnectionsEnabled(nextShowConnectionsMap, surface) === isShowConnectionsEnabled(state.showConnections, surface));
    if (sameConnections && packLink(withoutRead(candidatePayload)) === packLink(withoutRead(pageLink()))) {
      state.inspection = nextInspection;
      state.arrival = nextArrival;
      arrivalForward = nextForward;
      syncArrivalBar();
      renderInspection();
      syncUrlAfterApply();
      schedulePersistNav();
      return;
    }

    const left = nextView === "world" ? leaving() : null;
    passage.land();
    state.view = nextView;
    state.perspective = nextPerspective;
    state.spatialLayout = nextSpatialLayout;
    state.inspection = nextInspection;
    state.showDescriptions = nextShowDescriptions;
    state.showConnections = nextShowConnectionsMap;
    openSheets.clear();
    for (const key of nextOpenSheets) openSheets.add(key);
    state.discovery = nextDiscovery;
    state.tuning = nextTuning;
    state.filters = nextFilters;
    // The entry's settings are shown, as the entry says, and none of them becomes the reader's own.
    ownSettings.shownByAddress({ filters: state.filters, tuning: state.tuning });
    syncFilterControls();
    scene?.ask?.kinds();
    state.held = nextHeld;
    state.arrival = nextArrival;
    arrivalForward = nextForward;
    syncArrivalBar();
    state.compare = nextCompare;
    if (!nextCompare || nextDestination) clearRowComparisonOverlay();
    state.builtOn = nextBuiltOn;
    forceGraphView.setPoppedGroups(nextPopped);
    if (nextView === "sources") {
      knowledgeCenterOpen = true;
      setKnowledgeCenterOverlay(true);
    } else {
      knowledgeCenterOpen = false;
      viewBehindSources = nextView;
      setKnowledgeCenterOverlay(false);
      setActiveView(nextView, state.perspective);
    }
    state.selectedNode = nextNode;
    centredDirectory = null;
    state.destination = nextDestination;
    state.connectedGroup = nextConnectedGroup;
    pathReference = nextPathReference;
    pathReferenceValue = nextPathReferenceValue;
    pathReferenceMissing = nextPathReferenceMissing;
    worldSlice = nextWorldSlice;
    const nextWorldState = worldUrlStateOf(nextHeld, nextBuiltOn, nextWorldConn, nextWorldSlice);
    if (nextBoardLight) worldMapView.showTheme(nextBoardLight);
    if (bundle.board && nextView !== "world") worldMapView.applyUrlState(nextWorldState);
    state.reachFrom = nextReachFrom;
    state.showAuthors = nextAuthors;
    // Path restoration can persist synchronously; it must already see the restored moment.
    state.historyCommit = nextCommit;
    clearPathResult();
    if (state.destination || pathReference || pathReferenceMissing) {
      pathStep = nextPathStep;
      restoringPath = true;
      try { runPath(); } finally { restoringPath = false; }
    }
    // Opening another view code starts where its link would. Back and Forward can return to the camera borrowed by a path.
    if (localView.isShown() && options.expectedAddress === undefined) localView.prepareArrival();
    renderRestoredView();
    if (state.compare && !state.destination) {
      const incomingCompare = state.compare;
      scheduleRowComparisonMount({
        focusActive: true,
        onExhausted: () => {
          if (activeComparisonHandle || state.compare !== incomingCompare) return;
          state.compare = null;
          const message = "Could not show stationary comparison for those cards in this layout.";
          wayDownNote = { pins: pinsKey(), text: message };
          syncRetainedWords();
          announce(message);
        }
      });
    }
    if (nextView === "world" && bundle.board) {
      worldMapView.applyUrlState(nextWorldState);
      crossOut(left);
    }
    syncSharedSettings();
    tellStory(nextStory, resolved.held.length);
    syncUrlAfterApply();
    // The moment the address names, or today; the history turns the write this makes into a rewrite of the entry.
    const askedCommit = nextCommit ?? nextForward?.when ?? null;
    if (nextView === "map") await historyControl.showCommit(askedCommit);
    else historyControl.leave();
    schedulePersistNav();
    highlightSelectedCards();
  }

  /** The restored step needs the room beside the reader on its very first frame. */
  function renderRestoredView(): void {
    const path = state.view === "map" && state.perspective === "2d" && localView.getActivePath();
    if (path) renderInspection();
    renderCurrentView();
    if (!path) renderInspection();
  }

  /** Shows the place the address names, after Back or Forward; the history turns any write it makes into a rewrite of that entry. */
  async function restoreFromUrl(): Promise<void> {
    const address = historyAddress();
    // Where one stood in the scene is said by its own part of the address, and what is held there follows from it.
    const stood = readSceneAddress(address.search);
    if (scene?.on && stood) { scene.stand(stood); return; }
    if (scene && scene.on !== (stood !== null)) { if (stood) scene.stand(stood); scene.turn(stood !== null); }
    const read = readPageLink(address);
    if (read.kind === "refused") {
      state.arrival = {
        notFound: [],
        ambiguous: [],
        droppedSettings: [],
        scanMismatch: null,
        refusal: read.line,
        absentByField: {}
      };
      arrivalForward = null;
      syncArrivalBar();
      return;
    }
    if (read.kind === "none") {
      const blank: Format4Payload = {
        v: LINK_FORMAT,
        ask: {},
        start: { picture: defaultMapView === "world" ? "world" : state.perspective === "3d" ? "room" : "cards" }
      };
      await applyIncomingLink(blank, [], false, { expectedAddress: address.href, persistToUrl: false });
      return;
    }
    await applyIncomingLink(read.payload, read.droppedSettings, read.fromPacked, { expectedAddress: address.href, persistToUrl: false });
  }

  interface SelectNodeOptions {
    /** If true, suppress opening the detail panel */
    suppressDetailPanel?: boolean;
  }

  /** The node the person is looking at: the state, the address and the stored place, without drawing. */
  function markSelected(node: ExplorerNodePayload): void {
    state.selectedNode = node;
    centredDirectory = null;
  }

  function selectNode(node: ExplorerNodePayload, options?: SelectNodeOptions): void {
    markSelected(node);
    renderCurrentView();
    highlightSelectedCards();
    if (!options?.suppressDetailPanel) {
      focusSidebar(node);
    }
  }

  function focusSidebar(node: ExplorerNodePayload, symbol?: string): void {
    if (node.archetype === "related-doc") {
      showBundledDocInDetailPanel(node.codePath);
      return;
    }
    openInspection({ kind: "file", nodeId: node.id, ...(symbol ? { symbol } : {}) });
  }

  function handleNodeClick(node: ExplorerNodePayload): void {
    focusSidebar(node);
  }

  /** Centre is deliberate navigation: retain the working set and close the reader. */
  function recentreOn(node: ExplorerNodePayload): void {
    state.discovery = null;
    closeInspection(false);
    leavePath();
    if (state.view !== "map") changePerspective(state.perspective, node);
    else selectNode(node, { suppressDetailPanel: true });
    if (seenInScene(node.id)) { /* The scene goes there. */ }
    else if (state.perspective === "3d") forceGraphView.focusNode(node.id);
    else localView.focusNode(node.id);
    persistExploration();
  }

  function renderInspection(): void {
    const target = state.inspection;
    if (!target) {
      hideInspection();
      return;
    }
    const panel = requireElement("detail-panel");
    const heldFocus = panel.contains(document.activeElement);
    if (!panel.classList.contains("visible") && document.activeElement instanceof HTMLElement
      && document.activeElement !== document.body && !panel.contains(document.activeElement)) {
      inspectionOpener = document.activeElement;
    }
    pinTray.close();
    if (target.kind === "file") {
      const node = nodesById.get(target.nodeId);
      if (node) detailPanel.showNode(node, target.symbol);
    } else if (target.kind === "directory") detailPanel.showDirectory(target.directory);
    else if (bundledMarkdown && Object.hasOwn(bundledMarkdown, target.path)) {
      detailPanel.showBundledDoc(target.path, bundledMarkdown[target.path], target.fragment);
    }
    syncInspectionActions();
    syncReaderNote();
    syncReaderPresentation();
    // A followed evidence link can replace the focused anchor on wide screens too.
    if (heldFocus && !panel.contains(document.activeElement)) requireElement("detail-close").focus({ preventScroll: true });
  }

  function actionsForFile(node: ExplorerNodePayload, symbol?: string): DetailPanelAction[] {
    const pins = state.pins ?? EMPTY_PIN_SET;
    const whole = isSymbolPinned(pins, node.id, "*");
    const pinned = symbol ? isSymbolPinned(pins, node.id, symbol) : whole;
    const part = symbol === INTERNAL_SYMBOL ? "Internals" : "symbol";
    return [
      {
        label: symbol ? (pinned ? `Unpin ${part}` : whole ? `Pin only ${part === "symbol" ? "this symbol" : part}` : `Pin ${part}`) : whole ? "Unpin file" : "Pin file",
        pressed: pinned,
        run: () => {
          if (!symbol && whole) unpinNode(node.id);
          else pressPin(node.id, symbol ?? "*");
        }
      },
      { label: `Centre on ${node.name}`, text: "Centre", run: () => recentreOn(node) }
    ];
  }

  function syncInspectionActions(): void {
    const target = state.inspection;
    if (target?.kind === "file") {
      const node = nodesById.get(target.nodeId);
      detailPanel.setActions(node ? actionsForFile(node, target.symbol) : []);
    } else if (target?.kind === "directory") {
      const opened = state.openDirectories?.has(target.directory) ?? false;
      detailPanel.setActions([
        {
          label: opened ? "Close directory" : "Open directory",
          pressed: opened,
          run: () => opened ? closeRetainedDirectories([target.directory]) : openRetainedDirectory(target.directory)
        },
        { label: "Centre on directory", text: "Centre", run: () => centreOnDirectory(target.directory) }
      ]);
    } else detailPanel.setActions([]);
  }

  /**
   * While the 3D picture shows a past commit, the reader says that its evidence is today's version (2026-10-20), and,
   * in the tray's words, when the file or directory it reads does not stand at that commit (2026-10-30).
   */
  function syncReaderNote(): void {
    const target = state.inspection;
    const moment = target && state.view === "map" ? momentWords() : null;
    if (!target || !moment) {
      const absent = target?.kind === "file" ? historyControl.absence({ kind: "file", path: target.nodeId }) : null;
      detailPanel.setNote(absent ? `Not in today's bundle: ${absent}.` : null);
      return;
    }
    const absence = target.kind === "file" ? historyControl.absence({ kind: "file", path: target.nodeId })
      : target.kind === "directory" ? historyControl.absence({ kind: "folder", path: target.directory })
        : null;
    const structural = target.kind === "directory" || target.kind === "file" && !Object.hasOwn(files, target.nodeId);
    detailPanel.setNote(structural
      ? `Structure at ${moment}${absence ? `: ${absence}` : ""}.`
      : `Today's version. The picture shows ${moment}${absence ? `: ${absence}` : ""}.`);
  }

  /** A full reader covers a small viewport; opening it never resizes the underlying map. */
  function syncReaderPresentation(): void {
    const panel = requireElement("detail-panel");
    const modal = readerIsModal();
    panel.classList.toggle("reading-dialog", readingDialog());
    syncDetailDrawerState();
    positionSourcesOverlay();
    readerBackdrop.hidden = !readingDialog();
    panel.setAttribute("role", modal ? "dialog" : "complementary");
    if (modal) panel.setAttribute("aria-modal", "true");
    else panel.removeAttribute("aria-modal");
    const background = [
      ...requireElement("main").children,
      ...requireElement("views").children
    ];
    for (const element of background) {
      if (element instanceof HTMLElement && element.id !== "views" && element !== panel && !element.classList.contains("view-container")) element.inert = modal;
    }
    // The views by the one way a view is made inert: all of them behind a modal reader, otherwise those put away.
    settleViews(modal);
    if (modal && !panel.contains(document.activeElement)) requireElement("detail-close").focus({ preventScroll: true });
  }

  const directoryLives = (directory: string): boolean => {
    const prefix = directory === "" ? "" : `${directory}/`;
    for (const id of nodesById.keys()) {
      if (id.startsWith(prefix)) return true;
    }
    return historyControl.hasDirectory(directory);
  };

  const validateInspection = (target: InspectionTarget): InspectionTarget | null => {
    if (target.kind === "bundled-doc") return hasBundledDoc(target.path) ? target : null;
    if (target.kind === "directory") return directoryLives(target.directory) ? target : null;
    const node = nodesById.get(target.nodeId);
    if (!node) return null;
    const keepSymbol = target.symbol !== undefined
      && (target.symbol === INTERNAL_SYMBOL || node.publicSymbols.includes(target.symbol));
    return {
      kind: "file",
      nodeId: target.nodeId,
      ...(keepSymbol ? { symbol: target.symbol } : {}),
      ...(target.presentation === "reading" ? { presentation: "reading" } : {})
    };
  };

  /** Evidence keeps the selected subject and pins; its discovery survives Close and its target stays outside the reader. */
  function openInspection(target: InspectionTarget): void {
    const validated = validateInspection(target);
    if (!validated) return;
    historyControl.pause();
    state.inspection = validated;
    const alreadyPinnedFile = validated.kind === "file"
      && (state.pins ?? EMPTY_PIN_SET).entries.some(pin => pin.nodeId === validated.nodeId);
    if (state.view === "map" && state.perspective === "3d" && validated.kind !== "bundled-doc" && !readingDialog() && !alreadyPinnedFile) {
      state.discovery = validated.kind === "file" ? { kind: "file", nodeId: validated.nodeId } : validated;
    }
    itemMenu.close();
    renderInspection();
    if (state.view === "map" && state.perspective === "3d" && !readingDialog()) {
      // The step panel gives way when, with the reader open, the picture's room would be narrower than 320 px, or, the
      // picture framed below the panel, narrower than the panel itself, which would then reach under the reader. Compact
      // since 2026-11-11, it seldom does. The room is read from layout, not from the reader's place while it slides in.
      const stepPanel = document.querySelector<HTMLElement>(".history-step-panel:not([hidden])");
      if (stepPanel && !readerRoom.matches) {
        const room = forceGraphView.cameraRoom();
        const reach = stepPanel.getBoundingClientRect().right - requireElement("graph-svg").getBoundingClientRect().left;
        if (room.width < 320 || (room.left === 0 && room.width < reach)) historyControl.hideDetails();
      }
      forceGraphView.render();
      if (validated.kind === "directory") forceGraphView.fit();
      else forceGraphView.keepInspectionVisible();
    } else if (state.view === "map" && state.perspective === "2d" && !readingDialog()) {
      localView.keepInspectionVisible(validated);
    } else if (state.view === "map" && state.perspective === "2d" && validated.presentation === "reading") {
      localView.setVisible(false);
    }
    persistExploration();
  }

  /** Following a link stays in the explicit reading dialog until the person closes that reading session. */
  function followReaderLink(target: InspectionTarget): void {
    openInspection(readingDialog() ? { ...target, presentation: "reading" } : target);
  }

  /** Hiding by Close or by Back gives keyboard focus back to the visible inspection opener. */
  function hideInspection(): void {
    const returnFocus = document.activeElement instanceof HTMLElement && requireElement("detail-panel").contains(document.activeElement);
    detailPanel.hide();
    syncReaderPresentation();
    if (returnFocus) {
      const usable = (element: HTMLElement | null | undefined): element is HTMLElement => !!element?.isConnected
        && element.getClientRects().length > 0 && !element.closest("[hidden], [inert]");
      // A render rebuilds the cards, so an opener can be gone; its successor carries the same accessible name.
      const label = inspectionOpener?.getAttribute("aria-label");
      const successor = label ? document.querySelector<HTMLElement>(`[aria-label="${CSS.escape(label)}"]`) : null;
      const trayToggle = inspectionOpener?.closest(".pin-tray") ? document.querySelector<HTMLElement>(".pin-tray-toggle") : null;
      // A sphere tap records no opener. The map itself takes focus then, never a text field that raises a phone's keyboard.
      const target = [inspectionOpener, successor, trayToggle].find(usable) ?? document.querySelector<HTMLElement>(".view-container.active");
      if (target) focusWithoutTabStop(target);
    }
    inspectionOpener = null;
    if (localView.isShown()) localView.show();
  }

  /** Focus an element; one that is not a control takes focus without joining the tab order. */
  function focusWithoutTabStop(element: HTMLElement): void {
    if (!element.hasAttribute("tabindex") && element.tabIndex < 0) {
      element.tabIndex = -1;
      element.addEventListener("blur", () => element.removeAttribute("tabindex"), { once: true });
    }
    focusQuietly(element);
  }

  function closeInspection(persist = true): void {
    const wasOpen = !!state.inspection;
    state.inspection = null;
    hideInspection();
    if (wasOpen && state.view === "map" && state.perspective === "3d") forceGraphView.render();
    if (persist && wasOpen) persistExploration();
  }

  function showNodeActions(
    node: ExplorerNodePayload,
    symbol: string | undefined,
    anchor: { x: number; y: number },
    onClose?: () => void,
  ): void {
    // Fold others away and Unpin others stand beside the thing's own Pin, as an editor's Close Others stands beside Close
    // in the tab's menu; Wrap this group again beside them, an act on what holds the thing.
    const [pin, ...rest] = actionsForFile(node, symbol);
    itemMenu.show(anchor, [
      { label: symbol ? `Inspect ${symbol === INTERNAL_SYMBOL ? "Internals" : symbol}` : "Inspect " + node.name, run: () => focusSidebar(node, symbol) },
      pin,
      ...othersCommands(heldOfPress(scanAddressGround, node.id, symbol ?? "*")),
      ...wrapGroupCommand(node),
      ...rest,
      ...copyMenuCommands(symbol
        ? { kind: "symbol", path: shownFilePath(node), symbol }
        : { kind: "file", path: shownFilePath(node) }, anchor)
    ], onClose);
  }

  /** A file's path in the picture shown: at a moment of the history, the path it had then. */
  function shownFilePath(node: ExplorerNodePayload): string {
    return shownMoment?.fileAt(node.id) ?? node.codeRelativePath;
  }

  /**
   * A menu's Copy entries (2026-12-02), the discoverable twin of Ctrl+C on the thing: the same text, from the same
   * module, said by the same sign, which stands at the control the menu was opened from.
   */
  function copyMenuCommands(subject: CopySubject, anchor: { x: number; y: number }): ItemCommand[] {
    return copyCommands(subject).map(({ label, text }) => ({
      label,
      run: () => {
        // The menu has given the focus back to what opened it: a card's More, a name, a sphere's label.
        const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement.getBoundingClientRect() : null;
        const near = opener && opener.width < 400 && opener.height < 200 ? opener : { left: anchor.x, top: anchor.y - 24, right: anchor.x, bottom: anchor.y };
        void writeClipboard(text).then(written => showCopied(text, near, written));
      }
    }));
  }

  /**
   * A sphere standing inside a group the 3D Flow layout popped open can wrap that group again from its own menu
   * (2026-11-19: the owner, who uses the map daily, had not found the popped group's dimmed name, which does it).
   */
  function wrapGroupCommand(node: ExplorerNodePayload): ItemCommand[] {
    if (state.view !== "map" || state.perspective !== "3d") return [];
    const group = forceGraphView.groupHolding(node.id);
    if (group === null) return [];
    return [{
      label: "Wrap this group again",
      detail: displayDirectoryName(group, rootName),
      run: () => {
        forceGraphView.wrapGroup(group);
        announce(`Wrapped ${displayDirectoryName(group, rootName)} again`);
      }
    }];
  }

  function centreOnDirectory(directory: string): void {
    state.discovery = null;
    centredDirectory = directory;
    closeInspection(false);
    leavePath();
    const previous = state.held;
    state.held = openFolder(state.held, directory);
    if (state.view !== "map" || state.selectedNode) changePerspective(state.perspective, null);
    else if (state.held !== previous) renderCurrentView();
    frame?.sync();
    if (!seenInScene(directory)) (state.perspective === "2d" ? localView : forceGraphView).focusDirectory(directory);
    persistExploration();
  }

  function showDirectoryActions(directory: string, anchor: { x: number; y: number }, onClose?: () => void): void {
    const opened = state.openDirectories?.has(directory) ?? false;
    itemMenu.show(anchor, [
      { label: "Inspect directory", run: () => openInspection({ kind: "directory", directory }) },
      { label: opened ? "Close directory" : "Open directory", run: () => opened ? closeRetainedDirectories([directory]) : openRetainedDirectory(directory) },
      // An opened directory is a pin and keeps itself; a closed one has no pin of its own to keep, so it offers none.
      ...opened ? othersCommands({ kind: "folder", path: directory }) : [],
      { label: "Centre on directory", run: () => centreOnDirectory(directory) },
      {
        label: "Clear pins inside this directory",
        run: () => applyHeldChange(releaseFolder(state.held, directory, heldDisplayPath),
          !!state.selectedNode && under(shownMoment?.fileAt(state.selectedNode.id) ?? state.selectedNode.codeRelativePath, shownMoment?.directoryAt(directory) ?? directory))
      },
      ...copyMenuCommands({ kind: "directory", path: shownMoment?.directoryAt(directory) ?? directory }, anchor)
    ], onClose);
  }

  function highlightSelectedCards(): void {
    localView.highlightSelection();
  }

  function openLocalViewForNode(target?: ExplorerNodePayload): void {
    const node = target ?? state.selectedNode;
    if (!node) {
      return;
    }
    recentreOn(node);
  }

  interface LinkProjectionSource {
    view: ViewName;
    perspective: LocalMapPerspective;
    spatialLayout: SpatialLayout;
    held: HeldList;
    worldSlice: WorldSlice | null;
    selectedNode: ExplorerNodePayload | null;
    destination: PathDestination | null;
    pathReferenceValue: Reference | null;
    pathStep: { index: number; nodeId: string; symbol?: string } | undefined;
    compare: CompareState | null;
    inspection: InspectionTarget | null;
    discovery: DiscoveryTarget | null;
    reachFrom: PathDestination | null;
    connectedGroup: boolean;
    historyCommit: string | null;
    filters: ExplorerFilters;
    builtOn: boolean | undefined;
    openSheets: ReadonlySet<string>;
    popped: ReadonlySet<string>;
    showDescriptions: boolean;
    showConnections: ShowConnectionsMap;
    worldConnections: boolean | undefined;
    boardLight: BoardLight | undefined;
    showAuthors: boolean;
    tuning: ExplorerState["tuning"];
    story: LinkStory | null;
    forward: ArrivalForward | null;
  }

  /** Projects a complete Explorer state into canonical Link Format 4, respecting `includeLook` and `omitAbsent`. */
  function buildLinkPayload(
    source: LinkProjectionSource,
    options: { includeLook?: boolean; omitAbsent?: boolean } = {}
  ): Omit<Format4Payload, "v"> {
    const includeLook = options.includeLook ?? true;
    const omitAbsent = options.omitAbsent ?? false;
    const forward = omitAbsent ? null : source.forward;

    const picture: LinkStart["picture"] = source.view === "world" ? "world"
      : source.view === "sources" ? "center"
      : source.perspective === "3d" ? "room" : "cards";
    const start: LinkStart = picture === "room"
      ? { picture, arranged: source.spatialLayout }
      : { picture };

    const ask: LinkAsk = {};
    if (source.selectedNode) {
      ask.subject = formatAddress({ kind: "file", path: source.selectedNode.id });
    } else if (forward?.subject !== undefined) {
      ask.subject = forward.subject;
    }

    // Absent held entries travel before live ones in arrival order unless omitted.
    const heldTexts: string[] = [];
    const seenHeld = new Set<string>();
    for (const raw of forward?.held ?? []) {
      if (seenHeld.has(raw)) continue;
      seenHeld.add(raw);
      heldTexts.push(raw);
    }
    for (const thing of source.held.things) {
      if (isGhostGroupHeld(thing)) continue;
      const text = formatHeld(thing);
      if (seenHeld.has(text)) continue;
      seenHeld.add(text);
      heldTexts.push(text);
    }
    if (heldTexts.length > 0) ask.held = heldTexts;
    const sliceCandidate = source.worldSlice
      ? {
          of: source.worldSlice.of.map(seed => (seed.startsWith("system:") || seed.startsWith("region:") ? seed : `system:${seed}`)),
          show: source.worldSlice.show
        }
      : forward?.slice ?? null;
    if (sliceCandidate && sliceCandidate.of.length > 0) {
      ask.slice = { of: [...sliceCandidate.of], show: sliceCandidate.show };
    }

    const hasPathStart = heldTexts.some(text => {
      if (text.includes(" -> ")) return false;
      const parsed = parseAddress(text);
      return parsed.ok && (parsed.value.kind === "file" || parsed.value.kind === "row" || parsed.value.kind === "folder");
    });
    if (hasPathStart) {
      if (source.destination) {
        ask.to = formatAddress(destinationToAddress(source.destination));
      } else if (forward?.to !== undefined) {
        ask.to = forward.to;
      }
    }
    if (ask.to !== undefined) {
      if (source.pathReferenceValue) {
        ask.via = formatReference(source.pathReferenceValue);
      } else if (forward?.via !== undefined) {
        ask.via = forward.via;
      }
      if (source.pathStep) {
        const stepAddr = source.pathStep.symbol
          ? heldOfPress(scanAddressGround, source.pathStep.nodeId, source.pathStep.symbol)
          : { kind: "file" as const, path: source.pathStep.nodeId };
        if (stepAddr.kind === "file" || stepAddr.kind === "row") {
          ask.at = { step: source.pathStep.index, address: formatAddress(stepAddr) };
        }
      } else if (forward?.at !== undefined) {
        ask.at = forward.at;
      }
    }

    const compareCandidate = source.compare ?? forward?.compare ?? null;
    if (compareCandidate) {
      const [rowA, rowB] = compareCandidate.rows;
      if (rowA !== rowB && seenHeld.has(rowA) && seenHeld.has(rowB) && seenHeld.has(compareCandidate.with)) {
        ask.compare = { rows: [rowA, rowB], with: compareCandidate.with, front: compareCandidate.front };
      }
    }

    if (source.inspection) {
      if (source.inspection.kind === "bundled-doc") {
        const section = source.inspection.fragment
          ?? (forward?.missingReadSection?.docPath === source.inspection.path ? forward.missingReadSection.section : undefined);
        ask.read = {
          of: formatAddress({ kind: "file", path: source.inspection.path }),
          as: "document",
          ...(section ? { section } : {})
        };
      } else if (source.inspection.kind === "directory") {
        ask.read = { of: formatAddress({ kind: "folder", path: source.inspection.directory }) };
      } else {
        const target = source.inspection.symbol
          ? heldOfPress(scanAddressGround, source.inspection.nodeId, source.inspection.symbol)
          : { kind: "file" as const, path: source.inspection.nodeId };
        ask.read = { of: formatAddress(target) };
      }
    } else if (forward?.read !== undefined) {
      ask.read = forward.read;
    }

    if (source.discovery) {
      ask.found = source.discovery.kind === "directory"
        ? formatAddress({ kind: "folder", path: source.discovery.directory })
        : formatAddress({ kind: "file", path: source.discovery.nodeId });
    } else if (forward?.found !== undefined) {
      ask.found = forward.found;
    }

    if (source.reachFrom) {
      ask.reachFrom = formatAddress(destinationToAddress(source.reachFrom));
    } else if (forward?.reachFrom !== undefined) {
      ask.reachFrom = forward.reachFrom;
    }

    if (source.connectedGroup) ask.group = true;

    if (source.historyCommit && COMMIT_HEX_PATTERN.test(source.historyCommit)) {
      ask.when = source.historyCommit;
    } else if (forward?.when !== undefined && COMMIT_HEX_PATTERN.test(forward.when)) {
      ask.when = forward.when;
    }

    // A name that something was opened from is said by what was opened from it.
    const opened = [...source.openSheets], open: LinkOpening[] = [
      ...(forward?.open ?? []),
      ...opened.filter(key => !opened.some(other => other !== key && isUnder(other, key))).map(key => {
        const way = key.slice(sheetFile(key).length + 1).split("/").slice(1);
        return { of: formatAddress(heldOfPress(scanAddressGround, sheetFile(key), sheetSymbol(key))), ...(way.length > 0 ? { way } : {}) };
      })
    ];
    if (open.length > 0) ask.open = open;

    const hidden = hiddenFromFilters(source.filters);
    if (hidden.length > 0) ask.hidden = hidden;

    if (source.builtOn) ask.builtOn = true;
    if (source.story) ask.story = source.story;

    let look: LinkLook | undefined;
    if (includeLook) {
      const builtLook: LinkLook = {};
      if (picture !== "room" && source.spatialLayout !== "structure") builtLook.room = source.spatialLayout;
      if (picture === "world" || picture === "center") builtLook.picture = source.perspective === "3d" ? "room" : "cards";
      if (source.inspection?.presentation === "reading") builtLook.dialog = true;

      const popped: string[] = [
        ...(forward?.popped ?? []),
        ...[...source.popped].filter(dir => !isCommunityShellId(dir)).map(dir => formatAddress({ kind: "folder", path: dir }))
      ];
      if (popped.length > 0) builtLook.popped = popped;

      if (!source.showDescriptions) builtLook.descriptions = false;

      const connections: { world?: boolean; map?: boolean } = {};
      // The recipient may have saved the opposite choice, even when the sender is at the factory default.
      if (source.worldConnections !== undefined) {
        connections.world = source.worldConnections;
      }
      if (source.view === "map") {
        const surface: ConnectionSurface = source.perspective === "3d"
          ? (source.spatialLayout === "flow" ? "3d-flow" : "3d-structure")
          : "2d";
        connections.map = isShowConnectionsEnabled(source.showConnections, surface);
      }
      if (Object.keys(connections).length > 0) builtLook.connections = connections;

      if (source.boardLight) builtLook.board = source.boardLight;

      if (source.showAuthors) builtLook.authors = true;

      const settings = layoutSettingsOf(source.tuning);
      if (settings) builtLook.settings = settings;

      if (Object.keys(builtLook).length > 0) look = builtLook;
    }

    return {
      ...(scanTag ? { scan: scanTag } : {}),
      ask,
      start,
      ...(look ? { look } : {})
    };
  }

  /** The page's own address says the board's light only where it is not the reader's own, so that Back does not undo their choice. */
  function lightInAddress(light: BoardLight | undefined): BoardLight | undefined {
    return bundle.board && light !== worldMapView.ownTheme() ? light : undefined;
  }

  /** All portable exploration state projected from its application owner into canonical Format 4 in one place: for the page's own address, or with `options` for a link to share. */
  function pageLink(options?: { includeLook?: boolean; omitAbsent?: boolean }): Omit<Format4Payload, "v"> {
    const worldConn = bundle.board ? worldMapView.connections() : undefined;
    const builtOn = bundle.board ? (worldMapView.urlState()?.under === true || state.builtOn === true) : state.builtOn === true;
    return buildLinkPayload({
      view: state.view,
      perspective: state.perspective,
      spatialLayout: state.spatialLayout,
      held: state.held,
      worldSlice: bundle.board ? worldMapView.getSlice() : worldSlice,
      selectedNode: state.selectedNode,
      destination: state.destination ?? null,
      pathReferenceValue,
      pathStep: chosenHop() ? pathStep : undefined,
      compare: state.compare ?? null,
      inspection: state.inspection,
      discovery: state.discovery ?? null,
      reachFrom: state.reachFrom ?? null,
      connectedGroup: Boolean(state.connectedGroup && canExpandConnected(state)),
      historyCommit: state.historyCommit ?? null,
      filters: state.filters,
      builtOn: builtOn || undefined,
      openSheets,
      popped: state.perspective === "3d" ? forceGraphView.poppedGroups() : new Set(),
      showDescriptions: state.showDescriptions !== false,
      showConnections: state.showConnections ?? {},
      worldConnections: worldConn,
      // A link to share says it outright, since its reader may have chosen the other.
      boardLight: options && bundle.board ? worldMapView.theme() : lightInAddress(worldMapView.theme()),
      showAuthors: state.showAuthors === true,
      tuning: state.tuning,
      story: storyTeller?.place ? storyInLink(storyTeller.place) : null,
      forward: arrivalForward
    }, options);
  }

  /** Writes a Format 4 payload to the page address while preserving every foreign query parameter. */
  function writePageLink(payload: Omit<Format4Payload, "v">): void {
    const nextHref = mergeExplorerSearchParams(window.location.href, {
      s: packLink(payload),
      view: null,
      mode: null,
      layout: null,
      node: null,
      dir: null
    });
    const url = new URL(scene?.address(nextHref) ?? nextHref);
    const newUrl = url.search ? `${url.pathname}${url.search}` : url.pathname;
    commitUrl(newUrl);
  }

  /** Keep independent branches and explicitly open evidence in the portable Format 4 link. */
  function persistExploration(leavingPath = false): void {
    if (lifecycle.signal.aborted || passingThrough) return;
    if (leavingPath) leavePath();
    if (state.connectedGroup && !canExpandConnected(state)) state.connectedGroup = false;
    syncPerspectiveControls();
    syncInspectionActions();
    schedulePersistNav();
    storyTeller?.look();
    if (scene?.flat && !leadsDown && state.selectedNode) scene.at(state.selectedNode.id);
    try {
      writePageLink(pageLink());
      syncPoppedCommunitiesState();
    } catch {
      // History API unavailable on this origin (for example strict file:// contexts).
    }
  }

  /**
   * Draws the view shown. Called for a change of state, the Local Map is told to render, which it does at once when it
   * is the view shown and otherwise owes until it is; called to show a view, the Local Map runs an owed render or keeps
   * its picture and resumes its search (the owner's choice, 2026-10-16).
   */
  function renderCurrentView(reason: "change" | "show" = "change"): void {
    // In the one scene a file somebody chose, by a search or in a list, is gone to and not laid out at once.
    if (scene?.on && !leadsDown && !scene.flat) {
      if (state.view === "map" && state.selectedNode && state.selectedNode.id !== ledTo && seenInScene(state.selectedNode.id)) return;
      if (state.view !== "sources") return;
    }
    makeRoomSoon();
    // History and navigation can interrupt an animated perspective change.
    if (changingPerspective && (state.view !== "map" || state.perspective !== transitionDestination)) {
      cancelPerspectiveChange();
    }
    syncPerspectiveControls();
    syncTuningControls();
    forceGraphView.setActive(state.view === "map" && state.perspective === "3d");
    if (!localView.isShown()) localView.setVisible(false);
    // The 3D map opened or left: the scan trial plays from its start, or ends.
    const threeD = state.view === "map" && state.perspective === "3d" && graphData.nodes.length > 0;
    if (threeD !== threeDShown) {
      threeDShown = threeD;
      playScan();
    }
    if (reason === "change") {
      passage.lead();
      roomAhead = null;
      clearRowComparisonOverlay();
      localView.render();
    }
    if (state.view === "sources") {
      clearRowComparisonOverlay();
      if (viewBehindSources === "world") worldMapView.render();
      else if (graphData.nodes.length > 0 && state.perspective === "2d") localView.show();
      doRenderSourcesView();
      positionSourcesOverlay();
      return;
    }
    if (state.view !== "map") worldMapView.lieRound(null);
    passage.follow();
    if (state.view === "world") {
      clearRowComparisonOverlay();
      // Where the page opens on the one scene no other map stands there before it.
      if (!scene?.coming) worldMapView.render();
      return;
    }
    if (graphData.nodes.length === 0) {
      return;
    }
    if (state.perspective === "2d") localView.show();
    else {
      clearRowComparisonOverlay();
      forceGraphView.render();
    }
    if (reason === "change" && state.perspective === "3d" && chosenHop()) {
      const requested = pathStep;
      void forceGraphView.whenReady().then(() => {
        if (pathStep === requested && chosenHop() && state.perspective === "3d") framePathHop();
      });
    }
    syncPerspectiveControls();
    if (!pendingAtomicCompare && state.compare && !state.destination && state.perspective === "2d" && !shownMoment && !activeComparisonHandle) {
      scheduleRowComparisonMount({ focusActive: false });
    }
  }

  const downloadCtx = { files, bundledMarkdown };

  /** The files a chosen start of the panel's walk names: the file, or every file under the directory. */
  function startFilesOf(start: PathDestination): string[] {
    return start.kind === "file" ? [start.nodeId] : graphData.nodes.map(node => node.id).filter(id => under(id, start.directory));
  }

  function doRenderSourcesView(): void {
    const reachFrom = state.reachFrom ?? null;
    renderSourcesView({
      // Today's docs, whatever the 3D picture showed last: the references are the sidebar's total, read, not recounted.
      facts: sourcesFacts(bundle.graph, { references: graphData.stats.references, ...(reachFrom ? { from: startFilesOf(reachFrom) } : {}), sampleRoots: bundle.sampleRoots ?? [] }),
      perspective: state.perspective,
      rootName,
      momentLabel: momentWords() ?? undefined,
      activeStopReason,
      onSelectStopReason: reason => { activeStopReason = reason; },
      onClose: () => closeKnowledgeCenter(true),
      webglAvailable: threeDNotRefused(),
      search: searchIndex,
      reachFrom,
      stories: stories().map(({ title, steps }) => ({ title, steps: steps.length })),
      onStory: index => {
        closeKnowledgeCenter(false, { navigate: false });
        void storyTeller?.go({ story: stories()[index], at: 0 });
      },
      onLocalVisit: search => {
        closeKnowledgeCenter(false, { navigate: false });
        const plain = readPlainAddress(search);
        if (plain) void applyIncomingLink(plain, [], false, { persistToUrl: true });
      },
      // The chosen start is exploration state: it rides the share link and the panel is drawn again from it.
      onReachFrom: (start: PathDestination | null) => {
        state.reachFrom = start;
        persistExploration();
        doRenderSourcesView();
      },
      bundledDocs,
      history: activeHistory,
      onAttachHistory: async (file: File) => {
        const opened = await openHistoryPack(blobByteRangeSource(file));
        if (!opened.ok) {
          throw new ExplorerRefusal(opened.reason);
        }
        await historyControl.attach(opened.value);
        if (lifecycle.signal.aborted) return;
        // The hosted page has no copy of this reader's commits or historical filenames. Entries for a
        // previous attachment cannot name moments in this one, even when they share a repository.
        persistNav?.flush();
        beginLocalNavigation();
        state.historyCommit = null;
        persistExploration();
        activeHistory = { file: file.name, head: opened.value.head as unknown as HistoryHead };
        firstCommits = null;
        syncPerspectiveControls();
        doRenderSourcesView();
        announce(`Opened history from ${file.name} (${opened.value.head.commits.toLocaleString()} commits).`);
      },
      // What the scan left out, from its own record: counts only (the owner, 2026-12-03).
      leftOut: bundle.leftOut,
      ...(bundle.nestedRepositories && bundle.nestedRepositories.length > 0 ? { nestedRepositories: bundle.nestedRepositories } : {}),
      onOpenDirectory: (directory: string) => {
        closeKnowledgeCenter(false, { navigate: false });
        centreOnDirectory(directory);
      },
      // The scanning page filled this Explorer from a scan of its own: its sources panel names no command.
      scannedInPage,
      readOnlyShare: document.body?.dataset.readOnlyShare === "true",
      blankScannerHref,
      // A file named on the panel goes to the detail panel, where its doc and its doors are; the panel itself stays as it is.
      onFocusNode: (nodeId: string) => {
        const node = nodesById.get(nodeId);
        if (node) focusSidebar(node);
      },
      onViewBundledDoc: (docPath: string) => {
        showBundledDocInDetailPanel(docPath);
      },
      onDownload: (bundleType: DownloadBundleType, format: DownloadFormat) => void downloadDocs(bundleType, format, downloadCtx),
      onDownloadFacts: downloadFactsJson
    });
  }

  function showBundledDocInDetailPanel(path: string): void {
    openInspection({ kind: "bundled-doc", path });
  }

  function syncFilterControls(): void {
    if (filterToggleCode) {
      filterToggleCode.checked = state.filters.showCode !== false;
    }
    if (filterToggleTests) {
      filterToggleTests.checked = state.filters.showTests;
    }
    if (filterToggleAssets) {
      filterToggleAssets.checked = state.filters.showAssets;
    }
    if (filterToggleDocs) {
      filterToggleDocs.checked = state.filters.showDocs !== false;
    }
    if (filterToggleUnsupported) {
      filterToggleUnsupported.checked = state.filters.showUnsupported !== false;
    }
  }

  // Lazy Gamepad API support: zero polling when no controller is connected; activates on `gamepadconnected`.
  // In the one scene one walks with the left stick and looks with the right one; its 2D map answers as it does elsewhere.
  const room = (): Asked | null => scene?.on && !scene.flat ? scene.ask : null, onMap2d = (): boolean => scene?.on ? scene.flat : state.perspective === "2d";
  const gamepad = createGamepadController({
    isActive: () => scene?.on === true || state.view === "map",
    onEnter: () => room()?.act(true),
    onLeftStick: (x, y, dtSec) => {
      const own = room(); if (own) { own.push(x * 0.9 * dtSec, y * 0.9 * dtSec); return; }
      if (onMap2d()) {
        localView.panBy(-x * 780 * dtSec, -y * 780 * dtSec);
      } else if (state.perspective === "3d") {
        forceGraphView.orbitBy(x * 2.1 * dtSec, y * 1.6 * dtSec);
      }
    },
    onRightStick: (x, y, dtSec) => {
      const own = room(); if (own) { if (x) own.orbit(-x * 1.9 * dtSec, 0); if (y) own.near(Math.exp(y * 1.5 * dtSec)); return; }
      if (onMap2d()) {
        if (Math.abs(y) > 0) localView.zoomByFactor(Math.exp(-y * 1.4 * dtSec));
        if (Math.abs(x) > 0) localView.panBy(-x * 420 * dtSec, 0);
      } else if (state.perspective === "3d") {
        if (Math.abs(y) > 0) forceGraphView.dollyBy(y * 720 * dtSec);
        if (Math.abs(x) > 0) forceGraphView.panBy(-x * 480 * dtSec, 0);
      }
    },
    onStepShoulder: delta => {
      if (scene?.on && activePathHops.length === 0) scene.ask?.step(delta);
      else if (activePathHops.length > 0) {
        stepActivePath(delta);
      } else if (historyControl.isOpen()) {
        const btn = document.querySelector<HTMLButtonElement>(
          delta < 0 ? ".history-scrubber button[aria-label*='Previous']" : ".history-scrubber button[aria-label*='Next']"
        );
        btn?.click();
      }
    },
    onDpad: (dx, dy) => {
      const own = room(); if (own) own.walk(dx, dy);
      else if (activePathHops.length > 0 && dx !== 0) {
        stepActivePath(dx > 0 ? 1 : -1);
      } else if (onMap2d()) {
        if (!localView.walk(dx, dy)) localView.panBy(-dx * 160, -dy * 160);
      } else if (state.perspective === "3d") {
        forceGraphView.orbitBy(dx * 0.2, dy * 0.2);
      }
    },
    onPrimary: () => {
      const focused = document.activeElement, own = room();
      if (own && (!focused || focused === document.body || focused.shadowRoot)) { own.act(false); return; }
      if (focused instanceof SVGElement) {
        focused.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        return;
      }
      if (focused instanceof HTMLElement && focused !== document.body && focused.matches("button, a, [role='button']")) {
        focused.click();
        return;
      }
      if (activePathHops.length > 0) {
        const hop = activePathHops[activePathHopIndex];
        const today = hop ? (shownMoment ? shownMoment.fileReference(hop.node.id) : hop.node.id) : null;
        const now = today ? nodesById.get(today) : undefined;
        if (now) focusSidebar(now, hop?.symbol);
      } else if (state.selectedNode) {
        void handleNodeClick(state.selectedNode);
      }
    },
    onBack: () => {
      (document.activeElement ?? window).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    },
    onFit: () => {
      const own = room(); if (own) own.fit(); else if (onMap2d()) localView.fitWhole();
      else if (state.perspective === "3d") forceGraphView.fit();
    }
  });

  return (): void => {
    gamepad.dispose();
    lifecycle.abort();
    clearTimeout(lossTimer);
    cancelPerspectiveChange();
    forceGraphView.dispose();
    scanPlay.stop();
    historyControl.pause();
    setKnowledgeCenterOverlay(false);
    frame?.closePopovers(false);
    for (const stop of cleanups) {
      try { stop(); } catch { /* ignore cleanup errors */ }
    }
    sharePopover.dispose();
    itemMenu.dispose();
    worldMapView.dispose();
    localView.dispose();
    perspectiveControls.remove();
    shareButton.remove();
    readerBackdrop.remove();
  };
}
