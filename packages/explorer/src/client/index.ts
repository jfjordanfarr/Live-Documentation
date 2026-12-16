/**
 * Entry point and state coordinator for the Explorer client: loads or hydrates
 * a bundle, mounts the Local Map, World Map, and Knowledge Sources views, and
 * routes shared selection, pinning, pathfinding, history, and persistence.
 *
 * Enforces same-origin bundle and history loading, keeps reader inspection
 * separate from map pins, and skips side effects when bundled into the scanning
 * web worker where `document` does not exist.
 */

import type { WireLine } from "@live-documentation/engine/live-docs/boardGraph";
import type { HistoryHead } from "@live-documentation/engine/live-docs/history/format";
import { timelineOfReader } from "@live-documentation/engine/live-docs/history/sequence";
import type { StopReasonCode } from "@live-documentation/engine/live-docs/stops";
import { openHistoryPack, type ByteRangeSource, type HistoryPackReader } from "@live-documentation/stored-form/history";

import { explorerGraphOf } from "../shared/graph";
import type { BundledHistory, StaticExplorerData } from "../shared/staticExplorerData";
import type { ExplorerGraphPayload, ExplorerNodePayload } from "../shared/types";
import { announce } from "./announce";
import { inferDefaultEntryNodeId } from "./bootstrap";
import { landingOf } from "./bootstrap/landing";
import { showCopied, writeClipboard } from "./copy/clipboard";
import { installCopyByKeyboard } from "./copy/keyboard";
import { copyCommands, type CopySubject } from "./copy/subject";
import { createDetailPanel, type DetailPanelAction } from "./detailPanel";
import { applyMarbles, applyPalette, giveFocus, requireElement, setActiveView, setKnowledgeCenterOverlay, settleViews, syncDetailDrawerState } from "./dom";
import { downloadDocs, downloadFactsJson, type DownloadBundleType, type DownloadFormat } from "./download";
import { attachGlobalErrorHandler, ExplorerRefusal, OPENED_AS_FILE, reportFatalExplorerError } from "./errors";
import { buildDocCoverageMap, buildTestCoverageMap, isDocumentArchetypeLike, projectRelatedDocuments, relatedDocNodeId, resolveLinkEndpoint, getInputById, withRelatedDocuments } from "./graph-helpers";
import { historicalDirectories, historicalNode } from "./history/file-identity";
import { createHistoryControl } from "./history/history-control";
import type { HistoryMoment } from "./history/moment";
import { momentGround, todayGround, type PathGround } from "./history/moment-paths";
import { blobByteRangeSource, httpRangeByteRangeSource } from "./history/sources";
import { createGamepadController } from "./input/gamepad";
import { applyLayoutSettings, layoutSettingsOf } from "./layout-presets";
import { createFrame, FRAME_KEY_ICON, type Frame } from "./panels/frame";
import type { CrumbSubject } from "./panels/frame-crumbs";
import { CONNECTIONS_ICON, FLOW_ICON, iconButton, SHARE_ICON, STRUCTURE_ICON } from "./panels/icon-button";
import { createItemMenu, type ItemCommand } from "./panels/item-menu";
import { createPinTray } from "./panels/pin-tray";
import { installMapPrinting } from "./panels/print-map";
import { createSharePopover } from "./panels/share-popover";
import { SHOW_UNSUPPORTED_FILES, sourcesFacts } from "./panels/sources-facts";
import { mountHostedBlankCopyBar, renderSourcesView, resolveBlankScannerHref } from "./panels/sources-view";
import { watchLocalKinds } from "./panels/spatial-legend";
import { statsLineOf, statsLineParts } from "./panels/stats-line";
import { initTuningPanel, withholdFirstCommitOrder, withholdThreeDLayout } from "./panels/tuning";
import { adjacencyOf, findPath, reachOf, referencesAgainstPath, type Adjacency, type PathfindResult, type PathHop, type Reach } from "./pathfind";
import {
  parseInitialState,
  getDefaultFilters,
  getDefaultTuning,
  readPersistedUi,
  applyPersistedUi,
  readPersistedNav,
  createPersistUiScheduler,
  createPersistNavScheduler
} from "./persistence";
import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT, readUrlState, resolveSharedLocalLayout, scrubSnapshot, writeUrlState, type UrlStateSnapshot } from "./persistence/compressed-url-state";
import { beginLocalNavigation, canGoBack, canGoForward, usesLocalNavigation, historyAddress, joinRestOfTask, onHistoryChange, startHistory, stepWithinPlace } from "./persistence/history";
import { persistedNavKey, type PersistedNavV1 } from "./persistence/local-storage";
import { createOwnSettings } from "./persistence/own-settings";
import { placeOf } from "./persistence/place";
import { parseNavigation, type InitialUrlState } from "./persistence/url-state";
import { isShareableWebSurface, isValidCompressedSnapshot, mergeExplorerSearchParams, readLocationParam } from "./persistence/view-code";
import { chooseReading, releaseReading } from "./reading-state";
import { referenceIndex, referenceKey, referenceRowName } from "./reference";
import { displayDirectoryName, rootDisplayName } from "./root-name";
import { searchIndexOf, type SearchHit } from "./search/graph-search";
import { createSearchBar, type SearchWords } from "./search/search-bar";
import { hydrateStoredScan, readEmbeddedHistory, readEmbeddedScan } from "./stored-scan";
import { defaultShowConnections, fileAllowedByFilters, isShowConnectionsEnabled, type ConnectionSurface, type DirectoryLayout, type DiscoveryTarget, type ExplorerState, type InspectionTarget, type LocalMapPerspective, type PathDestination, type ShowConnectionsMap, type SpatialLayout, type ViewName } from "./types";
import type { ChamberShape } from "./views/forceGraphLighting";
import { canExpandConnected } from "./views/forceGraphScope";
import { createForceGraphView, formatDoorTooltipParts, type WorldDoorExitTarget } from "./views/forceGraphView";
import { createLocalView } from "./views/localView";
import { closeDirectory as closeOpenedDirectory, openDirectory as addOpenedDirectory, under, type OpenDirectories } from "./views/localView/directory-state";
import { effectiveReads, isMirrored } from "./views/localView/reading-direction";
import { BACKWARD_STRENGTHS, backwardStrength, type BackwardStrength } from "./views/localView/returning-connections";
import type { ReadingControl } from "./views/localView/types";
import { animatePerspective, captureLocalScene, holdPerspective } from "./views/perspectiveTransition";
import { EMPTY_PIN_SET, INTERNAL_SYMBOL, isSymbolPinned, pressSymbol, removePinsForNode, retainFile, type PinSet } from "./views/pin-state";
import { clearRetainedDirectory, describeRetained, newestRetained, reconcileRetained, releaseRetained, retainedKey, subjectAfterRelease, othersReleasedWords, releaseOthers, type OthersReleased, type OthersStrength, type RetainedItem, type RetainedState } from "./views/retained-state";
import { birthSteps } from "./views/scanGrowth";
import { createScanGrowthPlay } from "./views/scanGrowthPlay";
import { LOST_GRACE_MS, perspectiveRemembered, perspectiveShown, WEBGL_LOST, WEBGL_REFUSED, webglKnown, webglOffered, whenIdle } from "./views/webgl-support";
import { createWorldMapView, heldFiles, resolveWorldThingEntry, type OpenedDoor, type OpenedThing } from "./views/worldMap";
import { readStoredWorldTheme, syncWorldSky } from "./views/worldMap/controller";
import { selectedWindowDoor } from "./views/worldMap/way-down";

// The scanning page's scan runs in a worker made from the page's own script, which holds this module too and has no
// document (`scan-worker.ts`, 2026-12-04): there this module only declares.
if (typeof document !== "undefined") attachGlobalErrorHandler();

/** A saved board remembers moves. A temporary board keeps moves in its own view. */
interface MountExplorerOptions {
  boardStorageKey: string | null;
  /** Only a hosted bundle restores a place and may need history ready before the first view. */
  hosted?: { key: string; saved: PersistedNavV1 | null; history?: HistoryPackReader };
  /** Optional random-access source for an embedded or locally attached `history.fpk` companion. */
  historySource?: ByteRangeSource;
  /** Optional sanitized display basename for the scanned folder (supplied by single-file scanner sessions). */
  folderName?: string;
}

if (typeof document !== "undefined" && document.body?.dataset.scannerPage !== "true") {
  void bootstrapExplorer();
}

/**
 * Opens the scanner's bundle at the supplied address, or fresh when opened from disk.
 * Returns a teardown callback that detaches lifecycle listeners, timers, popovers, and mounted views.
 */
export function mountExplorerBundle(bundle: StaticExplorerData, options: MountExplorerOptions): () => void {
  try {
    let snapshot = readUrlState();
    const navigation = parseInitialState();
    if (navigation.hasUrlState) {
      snapshot = { ...snapshot, openDirectories: navigation.openDirectories };
    }
    document.getElementById("explorer-loading")?.remove();
    document.getElementById("explorer-refusal")?.remove();
    return startExplorer(bundle, snapshot, options);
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
    const bundle = await loadExplorerData();
    // An address can point to a sample through ?data=. Use the same place as a direct visit to it.
    const dataPath = dataUrl().pathname;
    const key = persistedNavKey(dataPath);
    const saved = readPersistedNav(key);
    // An address that names a commit of the history opens on it: the sequence is fetched before the first picture is
    // drawn, so that the page draws that moment once rather than today and then the moment.
    let snapshot = readUrlState();
    const navigation = parseInitialState();
    if (navigation.hasUrlState) snapshot = { ...snapshot, openDirectories: navigation.openDirectories };
    else {
      snapshot = { ...snapshot, selectedNodeId: saved?.nodeId ?? null, inspection: saved?.inspection,
        discovery: saved?.discovery, reading: saved?.reading, openDirectories: new Set(saved?.openDirectories ?? []) };
    }
    const embeddedHistory = readEmbeddedHistory(document);
    const effectiveBundle = embeddedHistory && embeddedHistory.head && !bundle.history
      ? { ...bundle, history: { file: "embedded:history.fpk", head: embeddedHistory.head, embedded: true as const } }
      : bundle;
    const needsHistory = snapshot.commit || selectedFileIds(snapshot).some(id => id.startsWith("history:"));
    let history: HistoryPackReader | undefined;
    if (needsHistory && effectiveBundle.history) {
      history = embeddedHistory
        ? await openHistoryFromSource(embeddedHistory.source, effectiveBundle.history.file)
        : await loadHistory(effectiveBundle.history.file);
      await history.ensureAllShapeChunks();
    }
    // The loading sign goes before the first view draws, or before a refusal takes its place.
    document.getElementById("explorer-loading")?.remove();
    startExplorer(effectiveBundle, snapshot, {
      hosted: { key, saved, history },
      historySource: embeddedHistory?.source,
      boardStorageKey: bundle.board ? `live-docs.world.${JSON.stringify([dataPath, bundle.board.path])}` : null
    });
  } catch (error) {
    document.getElementById("explorer-loading")?.remove();
    reportFatalExplorerError(error);
  }
}

/** File identities a shared place needs, including retained past-only files when the picture is back at today. */
function selectedFileIds(snapshot: UrlStateSnapshot): string[] {
  return [snapshot.selectedNodeId, ...snapshot.pinSet.entries.map(pin => pin.nodeId),
    ...(snapshot.reading ?? []).map(choice => choice.nodeId),
    snapshot.inspection?.kind === "file" ? snapshot.inspection.nodeId : null,
    snapshot.destination?.kind === "file" ? snapshot.destination.nodeId : null,
    snapshot.reachFrom?.kind === "file" ? snapshot.reachFrom.nodeId : null,
    snapshot.discovery?.kind === "file" ? snapshot.discovery.nodeId : null].filter((id): id is string => !!id);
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
async function loadExplorerData(): Promise<StaticExplorerData> {
  const embedded = readEmbeddedScan(document);
  if (embedded) {
    return (await hydrateStoredScan(embedded.bytes)).data;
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
  return bundle as StaticExplorerData;
}

function startExplorer(bundle: StaticExplorerData, initialSnapshot: UrlStateSnapshot, mountOptions: MountExplorerOptions): () => void {
  const lifecycle = new AbortController();
  const cleanups: Array<() => void> = [];
  const graphData = explorerGraphOf(bundle.graph);
  const files = bundle.graph.files;
  const { bundledMarkdown, bundledMarkdownTree, relatedDocLinks } = bundle;

  // Related markdown, as the Knowledge Center view lists it
  const bundledDocs = bundledMarkdownTree && bundledMarkdown
    ? { tree: bundledMarkdownTree, count: Object.keys(bundledMarkdown).length }
    : undefined;

  // ─────────────────────────────────────────────────────────────────────────
  // URL + LocalStorage State
  // ─────────────────────────────────────────────────────────────────────────

  const initialState = parseInitialState();

  const defaults = { filters: getDefaultFilters(), tuning: getDefaultTuning() };
  const persistedUi = readPersistedUi();
  let savedDirectoryLayout: DirectoryLayout | undefined = persistedUi?.tuning?.localMap?.directoryLayout;
  let ownShowDescriptions: boolean = persistedUi?.showDescriptions ?? true;
  let ownShowConnections: ShowConnectionsMap = { ...(persistedUi?.showConnections ?? {}) };
  const initialUi = applyPersistedUi(defaults, persistedUi);

  const { hosted } = mountOptions;
  const scannedInPage = !hosted;
  const rootName = rootDisplayName(bundle, { folderName: mountOptions.folderName });
  document.documentElement.dataset.rootName = rootName;
  const savedNav = hosted?.saved;
  const persistedNav = initialState.hasUrlState ? null : savedNav;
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
  /** Whether 3D is to be offered as things stand: yes until the browser has been asked and said no, or holds it back. */
  const threeDNotRefused = (): boolean => webglKnown() !== false && !threeDLost;

  // A lone folder scanned in the page carries a synthesized 1-building board so World Map is always one press away
  // via the outermost crumb, while still opening on Local Map. Authored boards and multi-folder estates open on World Map.
  const synthesizedLoneBoard = Boolean(
    scannedInPage
    && bundle.board
    && bundle.board.path === "board.md"
    && !bundle.bundledMarkdown?.["board.md"]
    && (bundle.scans?.length ?? 1) <= 1
  );
  const defaultMapView: "world" | "map" = bundle.board && !synthesizedLoneBoard ? "world" : "map";

  const resolveInitialView = (): ViewName => {
    if (initialState.hasUrlState) {
      return initialState.view;
    }
    return persistedNav?.view ?? (bundle.board && !synthesizedLoneBoard ? "world" : initialState.view);
  };

  const state: ExplorerState = {
    view: resolveInitialView(),
    perspective: perspectiveShown(initialState.perspective ?? savedNav?.perspective ?? "2d", threeDOffered),
    spatialLayout: initialState.spatialLayout ?? savedNav?.spatialLayout ?? "structure",
    selectedNode: null,
    inspection: null,
    discovery: null,
    filters: initialUi.filters,
    tuning: applyLayoutSettings(initialUi.tuning, readUrlState().layout)
  };
  applyPalette(state.tuning.appearance.palette);
  applyMarbles(state.tuning.appearance.marbles);
  syncWorldSky(readStoredWorldTheme());

  const currentNodesById = new Map(graphData.nodes.map(node => [node.id, node]));
  // Historical selection identities and projected related documents are lookups alongside today's source files,
  // never additional nodes in today's base source graph (`currentNodesById` stays source-only).
  const nodesById = new Map(currentNodesById);
  for (const docNode of projectRelatedDocuments(graphData, relatedDocLinks).nodes) {
    if (!nodesById.has(docNode.id)) nodesById.set(docNode.id, docNode);
  }
  const preloadedTimeline = hosted?.history ? timelineOfReader(hosted.history) : undefined;
  const historyDirectories = preloadedTimeline ? historicalDirectories(preloadedTimeline) : new Set<string>();
  if (preloadedTimeline) for (const id of selectedFileIds(initialSnapshot)) {
    const node = historicalNode(preloadedTimeline, id);
    if (node) nodesById.set(id, node);
  }
  // The pins and the opened directories ride the address together; `?dir=` names an opened directory on its own.
  const initialExploration = scrubSnapshot(initialSnapshot, nodesById, bundledMarkdown, directory => historyDirectories.has(directory));
  const hasUrlSnapshot = readLocationParam(window.location, "s") !== null;
  if (hasUrlSnapshot) state.filters = { ...state.filters, ...initialExploration.filters };
  state.showDescriptions = hasUrlSnapshot ? initialExploration.descriptions !== false : ownShowDescriptions;
  const initialSurface: ConnectionSurface = state.perspective === "3d"
    ? (state.spatialLayout === "flow" ? "3d-flow" : "3d-structure")
    : ((resolveSharedLocalLayout(initialExploration, savedDirectoryLayout) ?? state.tuning.localMap.directoryLayout) === "structure" ? "2d-structure" : "2d-flow");
  state.showConnections = { ...ownShowConnections };
  if (hasUrlSnapshot && typeof initialExploration.showConnections === "boolean") {
    state.showConnections[initialSurface] = initialExploration.showConnections;
  }
  // What the address brought is shown and never saved: the reader's own settings are held apart from the screen, and
  // only what their own act on a control changes is written into them and saved (the owner, 2026-11-16: "Opening a sent
  // link shouldn't cause your local settings to change"; persistence/own-settings.ts).
  const ownSettings = createOwnSettings(initialUi, { filters: state.filters, tuning: state.tuning });
  const persistUi = createPersistUiScheduler(() => ({ ...ownSettings.own(), showDescriptions: ownShowDescriptions, showConnections: ownShowConnections }));
  /** The reader acted on a control: what the act changed becomes theirs, and their own settings are saved. */
  const schedulePersistUi = (): void => {
    ownSettings.act({ filters: state.filters, tuning: state.tuning });
    persistUi.schedule();
  };
  state.pins = initialExploration.pinSet;
  state.openDirectories = initialExploration.openDirectories;
  state.openConnected = initialExploration.openConnected ?? new Set();
  state.retentionOrder = initialExploration.retentionOrder;
  state.destination = initialExploration.destination;
  const references = referenceIndex(bundle.graph);
  let pathReference = initialExploration.reference;
  state.reachFrom = initialExploration.reachFrom;
  state.historyCommit = initialExploration.commit;
  state.showAuthors = initialExploration.authors;
  state.inspection = initialExploration.inspection ?? null;
  state.reading = initialExploration.reading;
  const expandedCards = new Map(initialExploration.expandedCards);
  state.discovery = initialExploration.discovery ?? (state.inspection?.presentation === "reading" ? null : state.inspection?.kind === "file" ? { kind: "file", nodeId: state.inspection.nodeId }
    : state.inspection?.kind === "directory" ? state.inspection : null);

  const persistNav = hosted ? createPersistNavScheduler(hosted.key, () => ({
    view: state.view,
    // A browser that cannot draw 3D leaves the choice remembered before for the browser that can.
    // A person whom a lost drawing moved to 2D chose 3D, and is remembered in it (2026-12-04).
    perspective: movedByLoss ? "3d" : perspectiveRemembered(state.perspective, savedNav?.perspective, webglKnown()),
    spatialLayout: state.spatialLayout,
    openDirectories: state.openDirectories ?? new Set(),
    selectedNodeId: state.selectedNode?.id ?? null,
    inspection: state.inspection,
    reading: state.reading,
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
  const hasBundledDoc = (path: string): boolean => !!bundledMarkdown && Object.hasOwn(bundledMarkdown, path);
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
    if (stopReason !== undefined) activeStopReason = stopReason;
    if (state.view !== "sources") viewBehindSources = state.view;
    knowledgeCenterOpen = true;
    state.view = "sources";
    historyControl.pause();
    doRenderSourcesView();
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
  let foldedCycleCount = 0;
  const readFoldedCycles = (): number => Number(document.getElementById("map-connections")?.dataset.foldedCycleConnections ?? 0) || 0;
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
  const localView = createLocalView({
    rootName,
    state,
    expandedCards,
    onExpansionChange: () => persistExploration(),
    readingLinks: { files, nodesById, bundledMarkdown },
    referencesFor: link => references.forLink(link, pathReference),
    onOpenReference: line => openReference(line),
    onReadingChange: changeReading,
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
    bottomObstructions: () => [...document.querySelectorAll<HTMLElement>(".perspective-controls:not([hidden]), #controls, .history-scrubber:not([hidden])")]
      .map(element => element.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0),
    // At a moment of the history the cards are the moment's files, by their names then; each action goes to the file or
    // directory as it stands today, or to the file's own reference where today has none (2026-11-19).
    onPressPin: (nodeId, symbol) => pressPin(todayFile(nodeId), symbol),
    onUnpinNode: nodeId => unpinNode(todayFile(nodeId)),
    onCloseNode: nodeId => closePinnedNode(todayFile(nodeId)),
    onOpenDirectory: directory => openRetainedDirectory(shownMoment?.directoryToday(directory) ?? directory),
    onCloseDirectory: directory => closeRetainedDirectory(shownMoment?.directoryToday(directory) ?? directory),
    onToggleOpenConnected: directory => toggleOpenConnected(shownMoment?.directoryToday(directory) ?? directory),
    graphData,
    resolveLinkEndpoint,
    onSelectNode: node => handleNodeClick(todayNode(node)),
    onRecenterNode: node => recentreOn(todayNode(node)),
    onFocusSidebar: (node, symbol) => focusSidebar(todayNode(node), symbol),
    onShowNodeActions: (node, symbol, anchor, description) => showNodeActions(todayNode(node), symbol, anchor, undefined, description),
    onShowDirectoryActions: (directory, anchor) => showDirectoryActions(shownMoment?.directoryToday(directory) ?? directory, anchor),
    onBackwardConnections: count => {
      const folded = readFoldedCycles();
      if (count === backwardConnections && folded === foldedCycleCount) return;
      backwardConnections = count;
      foldedCycleCount = folded;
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
    onFollowing: () => syncPerspectiveControls(),
    onFramingLeftOut: () => syncRetainedWords(),
    onZoomLimits: ({ farthest, closest }) => {
      for (const [zoom, limited] of [["out", farthest], ["in", closest]] as const) {
        const button = document.querySelector<HTMLButtonElement>(`#controls [data-zoom="${zoom}"]`);
        if (button) button.disabled = limited;
      }
    },
    testCoverage,
    docCoverage,
    relatedDocLinks,
    nodesById
  });
  const initialLocalLayout = resolveSharedLocalLayout(initialExploration, savedDirectoryLayout);
  if (initialLocalLayout) localView.setEffectiveLayout(initialLocalLayout);
  syncStatsLine();

  let worldShapeLookup: (directory: string) => ChamberShape | undefined = () => undefined;
  let hasWorldMapBoard: () => boolean = () => false;
  let resolveWorldDoorExitFn: (fileIds: readonly string[], openDirs: readonly string[]) => WorldDoorExitTarget | null = () => null;
  let exitToWorldMapFn: (target: WorldDoorExitTarget) => void = () => {};

  const forceGraphView = createForceGraphView({
    rootName,
    getPath: () => localView.getActivePath()?.nodeIds,
    onStepPath: delta => stepActivePath(delta),
    worldShapeOfDirectory: directory => worldShapeLookup(directory),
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
    onToggleNode: toggleSpatialNode,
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
    onCloseDirectory: closeRetainedDirectory,
    onShown: (shown, total, groups, alone, kind = "files") => {
      if (shownFiles?.shown === shown && shownFiles.total === total && shownFiles.groups === groups && shownFiles.alone === alone && shownFiles.kind === kind) return;
      shownFiles = { shown, total, groups, alone, kind };
      syncStatsLine();
    },
    initialPopped: initialExploration.poppedDirectories,
    onPoppedChange: () => persistExploration(),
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

  let activeHistory: BundledHistory | undefined = bundle.history;

  // The history of the Local Map: the scrubber and the step panel over the chunked binary pack the bundle carries
  // (or one attached via File.slice), one control over both perspectives whose moment holds across a switch between them.
  const historyControl = createHistoryControl({
    parent: requireElement("views"),
    room: requireElement("main"),
    bundled: activeHistory,
    preloaded: hosted?.history,
    load: () => mountOptions.historySource
      ? openHistoryFromSource(mountOptions.historySource, activeHistory?.file ?? "embedded history")
      : loadHistory(activeHistory!.file),
    nodesById,
    onMoment: (moment, renames, energy, changes) => {
      shownMoment = moment;
      // The path and the reach are asked again over the moment's wires, and the absences said, before the picture is drawn.
      const origin = newestRetained(retentionState());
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
    // A history opened shows its own moments: a scan trial under way ends.
    onOpenChange: () => { if (historyControl.isOpen()) scanPlay.stop(); syncPerspectiveControls(); },
    // The scrubber's speed is Tuning's Play Rate, chosen where play is (2026-10-31).
    onPlayRate: rate => {
      state.tuning.history.playRate = rate;
      schedulePersistUi();
      syncTuningControls();
      syncPerspectiveControls();
    }
  });

  // The way down from the World Map (Tuning's Way Down, a trial of 2026-11-22): at Carries The Question a thing opens
  // with the files that carry its wires pinned, a wire as the files at its two ends, and two things as the path between
  // their folders; each is the Local Map's own pins or path, so its address is the Local Map's.
  const carriesQuestion = (): boolean => state.tuning.localMap.wayDown === "question";
  /** The thing pinned on the board: where the bar's path starts while the World Map is shown and the question is carried. */
  let boardThing: { name: string; folder: string } | null = null;
  /** What the last way down could not pin, said above the map until the pins change. */
  let wayDownNote: { pins: string; text: string } | null = null;
  const pinsKey = (): string => JSON.stringify([(state.pins ?? EMPTY_PIN_SET).entries, [...(state.openDirectories ?? [])]]);

  /**
   * Lands a way down on the Local Map: the files given pinned and nothing else, the directories given opened, framed with
   * the cards the lines of what was brought reach; where more files carry the question than one picture is asked to
   * hold, the report above the map says how many of them are pinned, and the page's status region says it once.
   *
   * Scale-consistent World → Local entry matrix (owner, 2026-12-05 Turn 9 & 2026-12-06 Turn 2):
   * - Door entry (`openDoorInLocalMap`): always 2D Local Map in Flow layout, pinned & focused on the exact declaring symbol.
   * - System tile with wire-bearing question (`files.length > 0`): 2D Local Map in Flow layout, doorway files pinned + framed.
   * - System tile from World Map Structure (no wire-bearing override): 3D Local Map in Structure layout scoped to the folder
   *   (degrading to 2D Structure if WebGL is unavailable).
   * - System tile from World Map Flow (Folder Alone / no wire files): remembered perspective, folder scoped in viewer layout.
   * - Wire entry (`openWireInLocalMap`): 2D Local Map in Flow layout, caller + server files pinned + framed.
   */
  const landWayDown = (
    files: readonly string[],
    directories: readonly string[],
    frame: { card: string } | { directory: string } | null,
    left: string | null
  ): void => {
    leavePath();
    state.discovery = null;
    state.pins = files.reduce((pins, file) => retainFile(pins, file), EMPTY_PIN_SET);
    state.openDirectories = new Set(directories);
    state.openConnected = new Set();
    state.selectedNode = null;
    closeInspection(false);
    const entry = resolveWorldThingEntry({
      wireFilesCount: files.length,
      currentPerspective: state.perspective,
      currentSpatialLayout: state.spatialLayout,
      directoryLayout: state.tuning.localMap.directoryLayout
    });
    state.spatialLayout = entry.spatialLayout;
    localView.setEffectiveLayout(entry.localLayout);
    // The line that counts what is not pinned stands before the map is drawn, so that the arrival is framed in the room
    // the line leaves it: set after, the line pushed the map down and the opened folder's label under itself.
    wayDownNote = left ? { pins: pinsKey(), text: left } : null;
    changePerspective(entry.perspective, null);
    // What carries a question is framed with what its lines reach; a folder entered in 3D frames its directory scope.
    if (frame && state.perspective === "2d") localView.arriveWithLines(frame);
    else if (state.perspective === "3d") {
      if (directories.length === 1 && files.length === 0) forceGraphView.focusDirectory(directories[0]);
      else if (frame) forceGraphView.fit();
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

  // Opening a thing is a new Local Map scope routed scale-consistently by World Map mode and Tuning's Way Down.
  const openThingInLocalMap = (thing: OpenedThing): void => {
    const held = heldOf(thing.wireFiles ?? [], 0);
    // When WebGL is unavailable and a lone-folder building maps to the root (`""`), open the root directory in
    // 2D Structure so the reader arrives directly on the 2D folder grid with zero dead end.
    const rootGridFallback = !thing.folder && held.files.length === 0 && !threeDOffered();
    landWayDown(
      held.files,
      // An empty folder already spans this scan in 3D. Retaining it as an open directory there would switch on
      // Whole and tear open every folder before the reader has chosen a single file.
      thing.folder ? [thing.folder] : rootGridFallback ? [""] : [],
      thing.wireFiles && thing.folder ? { directory: thing.folder } : null,
      leftWords(held.files.length, held.total, `${thing.name}'s wires`)
    );
  };

  /**
   * Drifts through a World Map door straight into the 2D Local Map in Flow layout, pinned and focused on the exact
   * declaring symbol (or calling file for a `uses` door) so the doorway's inbound and outbound connections draw at once.
   */
  const openDoorInLocalMap = (door: OpenedDoor): void => {
    const node = nodesById.get(door.file);
    if (!node) return;
    leavePath();
    state.discovery = null;
    state.openDirectories = new Set();
    state.openConnected = new Set();
    const pinSymbol = door.symbol ?? "*";
    state.pins = door.symbol
      ? pressSymbol(EMPTY_PIN_SET, node.id, door.symbol)
      : retainFile(EMPTY_PIN_SET, node.id);
    state.retentionOrder = [retainedKey({ kind: "pin", pin: { nodeId: node.id, symbol: pinSymbol } })];
    closeInspection(false);
    wayDownNote = null;
    state.selectedNode = null;
    localView.setEffectiveLayout("flow");
    changePerspective("2d", node);
    localView.focusNode(node.id, door.symbol);
    persistExploration();
  };

  /** A wire opens as the files at its two ends, both pinned: the file that calls and the file that serves. */
  const openWireInLocalMap = (wire: { from: string; to: string; files: string[] }): void => {
    const held = heldOf(wire.files, 2);
    if (held.files.length === 0) return;
    landWayDown(held.files, [], { card: held.files[0] }, leftWords(held.files.length, held.total, `the wire between ${wire.from} and ${wire.to}`));
  };

  const rowOf = (file: string, slug?: string): string | undefined => referenceRowName(bundle.graph, file, slug);

  /** Follow one reference. The other actions on the panel still explore a file or the whole bundle of wires. */
  const openReference = (line: WireLine): void => {
    const from = rowOf(line.from, line.fromSymbol);
    const to = rowOf(line.to, line.toSymbol);
    clearPathResult(false);
    closeInspection(false);
    state.discovery = null;
    state.openDirectories = new Set();
    state.openConnected = new Set();
    state.pins = from ? pressSymbol(EMPTY_PIN_SET, line.from, from) : retainFile(EMPTY_PIN_SET, line.from);
    state.retentionOrder = [retainedKey({ kind: "pin", pin: state.pins.entries[0] })];
    state.selectedNode = null;
    state.perspective = "2d";
    localView.setEffectiveLayout("flow");
    wayDownNote = null;
    state.destination = { kind: "file", nodeId: line.to, ...(to ? { symbol: to } : {}) };
    pathReference = referenceKey(line);
    runPath();
  };

  // The authored board can differ from a Markdown file at the same path, e.g. with a separately supplied scan.
  const boardPath = bundle.board?.path;
  const worldMapView = createWorldMapView({
    root: requireElement("world-root"),
    graph: bundle.graph,
    board: bundle.board,
    rootName,
    storageKey: mountOptions.boardStorageKey,
    sampleRoots: bundle.sampleRoots,
    scannedInPage,
    onReadBoard: boardPath && bundledMarkdown?.[boardPath] === bundle.board?.text
      ? () => openInspection({ kind: "bundled-doc", path: boardPath })
      : undefined,
    initialState: initialExploration.worldMap,
    onStateChange: () => {
      if (state.view === "world") persistExploration();
    },
    onOpenFile: (file: string) => {
      const node = nodesById.get(file);
      if (node) {
        openLocalViewForNode(node);
      }
    },
    onOpenThing: openThingInLocalMap,
    onOpenDoor: openDoorInLocalMap,
    carriesQuestion,
    onOpenWire: openWireInLocalMap,
    onOpenReference: openReference,
    onPinnedThing: thing => {
      boardThing = thing;
      syncRetainedWords();
    }
  });
  /** The thing a path asked in the bar starts from: the board's pinned thing, while the World Map is shown and the question is carried. */
  const boardQuestion = (): { name: string; folder: string } | null => state.view === "world" && carriesQuestion() ? boardThing : null;
  const thingOfFolder = (folder: string): string | undefined => worldMapView.things.find(thing => thing.folder === folder)?.name;
  worldShapeLookup = (directory: string): ChamberShape | undefined => {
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
    if (best) return best.shape;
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
    return descendantShape;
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
      const selected = shownMoment ? undefined : selectedWindowDoor(matchedDoors, files, row);
      const first = selected ?? doorsOnPiece[0];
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
  exitToWorldMapFn = (target: WorldDoorExitTarget): void => {
    if (!hasWorldMapBoard()) return;
    historyControl.leave();
    setActiveView("world", state.perspective);
    state.view = "world";
    renderCurrentView("show");
    persistExploration();
    worldMapView.focusExternal(target);
  };
  // Ctrl+C with nothing selected copies the thing attended to (2026-12-02, the owner: "The best softwares are the ones
  // which are just copypaste heaven"): a drawn id copies its file's path in the picture shown, a board thing its folder.
  cleanups.push(installCopyByKeyboard({
    pathOfNode: id => shownMoment?.graph.nodes.find(node => node.id === id)?.codeRelativePath ?? nodesById.get(id)?.codeRelativePath ?? null,
    folderOfPiece: name => worldMapView.things.find(thing => thing.name === name)?.folder
  }));

  syncFilterControls();

  if (filterToggleCode) {
    filterToggleCode.addEventListener("change", event => {
      if (!(event.target instanceof HTMLInputElement)) {
        return;
      }
      state.filters.showCode = event.target.checked;
      schedulePersistUi();
      persistExploration();
      renderCurrentView();
    });
  }

  if (filterToggleTests) {
    filterToggleTests.addEventListener("change", event => {
      if (!(event.target instanceof HTMLInputElement)) {
        return;
      }
      state.filters.showTests = event.target.checked;
      schedulePersistUi();
      persistExploration();
      renderCurrentView();
    });
  }

  if (filterToggleAssets) {
    filterToggleAssets.addEventListener("change", event => {
      if (!(event.target instanceof HTMLInputElement)) {
        return;
      }
      state.filters.showAssets = event.target.checked;
      schedulePersistUi();
      persistExploration();
      renderCurrentView();
    });
  }

  if (filterToggleDocs) {
    filterToggleDocs.addEventListener("change", event => {
      if (!(event.target instanceof HTMLInputElement)) {
        return;
      }
      state.filters.showDocs = event.target.checked;
      schedulePersistUi();
      persistExploration();
      renderCurrentView();
    });
  }

  if (filterToggleUnsupported) {
    filterToggleUnsupported.addEventListener("change", event => {
      if (!(event.target instanceof HTMLInputElement)) {
        return;
      }
      state.filters.showUnsupported = event.target.checked;
      schedulePersistUi();
      persistExploration();
      renderCurrentView();
    });
  }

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
    if (state.openDirectories?.has("")) closeRetainedDirectory("");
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
  mapButton.addEventListener("click", () => { movedByLoss = false; changePerspective("2d"); });
  const graphButton = document.createElement("button");
  graphButton.textContent = "3D";
  graphButton.title = "Local Map in 3D";
  graphButton.addEventListener("click", () => {
    // The cue counts connections the 2D picture cannot draw in order, which only Flow draws in 3D; Structure draws none of
    // them (pictured 2026-12-04: 0 of 9 on this repository's branch-renderer.ts). So its press enters Flow, chosen and
    // remembered as a press of Flow is; without the cue, or already in Flow, the press keeps the 3D choice as it stands.
    if (state.perspective === "2d" && shownStrength !== "none" && state.spatialLayout === "structure" && !changingPerspective) state.spatialLayout = "flow";
    if (threeDNotRefused()) movedByLoss = false;
    changePerspective("3d");
  });
  // Where the browser cannot draw 3D (2026-11-21) the control stays where a person looks for it and is not offered:
  // `aria-disabled` rather than `disabled`, which would take its focus stop and with it the explanation a keyboard reaches.
  // Its press asks for 3D, which shows the 2D map already shown, and so does nothing.
  if (!threeDNotRefused()) graphButton.setAttribute("aria-disabled", "true");
  graphButton.addEventListener("animationend", () => graphButton.classList.remove("backward-rising"));
  // How a picture is arranged, Structure or Flow: one pair of names and icons in both maps, Structure first as the default
  // (the owner, 2026-12-04: "give them both the same icons in booth views and call them "Structure" and "Flow", with
  // "Structure" as the default"). Each map keeps its own choice (split 2026-11-25, owner Turn 3): 2D arranges opened
  // directories (synced with Tuning's Opened Directory); 3D arranges the whole picture (`spatialLayout`, in the address).
  const STRUCTURE_WORDS = "Structure: files arranged by their folders";
  const FLOW_WORDS = "Flow: files arranged by the connections among them";
  const directoryStructureButton = iconButton("Structure", STRUCTURE_ICON);
  directoryStructureButton.addEventListener("click", () => {
    if (!localView.getActivePath()) changeDirectoryLayout("structure");
  });
  const directoryFlowButton = iconButton("Flow", FLOW_ICON);
  directoryFlowButton.addEventListener("click", () => {
    if (localView.getActivePath()) return;
    if (localView.getEffectiveLayout() === "flow" && localView.isRefiningFlow()) {
      localView.cancelFlowRefinement();
      return;
    }
    changeDirectoryLayout("flow");
  });
  const spatialStructureButton = iconButton("Structure", STRUCTURE_ICON);
  spatialStructureButton.addEventListener("click", () => changeSpatialLayout("structure"));
  const spatialFlowButton = iconButton("Flow", FLOW_ICON);
  spatialFlowButton.addEventListener("click", () => changeSpatialLayout("flow"));
  // Dedicated Show Connections toggle across 2D & 3D (2026-12-15), orthogonal to [Structure | Flow] spatial layout:
  // wears the quiet neutral dot and exact hidden count whenever resting connections are suppressed on the active surface.
  const showConnectionsButton = iconButton("Show connections", CONNECTIONS_ICON);
  showConnectionsButton.addEventListener("click", () => toggleShowConnections());
  // The history: beside the 3D layout's buttons for now, as those went beside 3D, until the consolidation pass the
  // owner expects decides where the control lives (the plan's C4). Offered only when the bundle carries a history.
  const historyButton = iconButton("History", '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>');
  historyButton.title = "History: scrub the picture through the commits";
  historyButton.addEventListener("click", () => {
    // Opening the history with nothing asked about shows the whole picture, since a repository's history is the whole
    // repository's (the owner, 2026-11-02); with a question, the mode that is on stands, and the toggle changes it.
    if (!historyControl.isOpen() && nothingAsked() && !state.openDirectories?.has("")) openRetainedDirectory("");
    historyControl.toggle();
  });
  // Fit stands first in both representations (in 2D since 2026-11-12, when a newcomer pressed Reset Zoom to see the
  // whole and was taken to the newest pin): it frames everything shown and changes neither pins nor the question.
  const fitButton = iconButton("Fit current scope", '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>');
  fitButton.addEventListener("click", () => {
    if (state.perspective === "3d") forceGraphView.fit();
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
  // One group per choice, parted by rules: fit/mirror/descriptions, whole/key/tuning, 2D or 3D, per-view layout, history.
  const group = (...buttons: HTMLElement[]): HTMLElement => {
    const element = document.createElement("span");
    element.className = "perspective-group";
    element.append(...buttons);
    return element;
  };
  perspectiveControls.append(group(fitButton, mirrorButton, descriptionsButton), group(connectedButton, wholeButton, keyButton, tuningButton), group(mapButton, graphButton),
    group(directoryStructureButton, directoryFlowButton), group(spatialStructureButton, spatialFlowButton), group(showConnectionsButton), group(historyButton));
  requireElement("main").append(perspectiveControls);
  frame = createFrame({
    hasBoard: !!bundle.board,
    rootName: () => rootName,
    view: () => state.view,
    crumbView: () => (state.view === "sources" ? viewBehindSources : state.view),
    subject: frameSubject,
    counts: () => fullStatsText,
    onWorld: () => {
      closeKnowledgeCenter(false, { navigate: false });
      historyControl.leave();
      viewBehindSources = "world";
      setActiveView("world", state.perspective);
      state.view = "world";
      renderCurrentView("show");
      persistExploration();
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
  const pinTray = createPinTray({
    parent: requireElement("main"),
    nodes: nodesById,
    rootName,
    onRelease: item => applyRetentionChange(releaseRetained(retentionState(), item)),
    onClearDirectory: directory => applyRetentionChange(
      clearRetainedDirectory(retentionState(), directory, retainedPath),
      !!state.selectedNode && under(shownMoment?.fileAt(state.selectedNode.id) ?? state.selectedNode.codeRelativePath, shownMoment?.directoryAt(directory) ?? directory)
    ),
    onClear: () => applyRetentionChange({ pins: EMPTY_PIN_SET, openDirectories: new Set(), retentionOrder: [] }, true),
    othersCommands: item => othersCommands(item),
    onShowOthers: (item, anchor, onClose) => itemMenu.show(anchor, othersCommands(item), onClose),
    onFocus: focusRetained,
    onOpen: () => closeInspection(),
    canClear: () => !!state.discovery || !!state.selectedNode
  });
  // Honest context-aware sharing across every view (2026-12-10): hosted HTTP(S) web origins offer both Share link
  // and portable `ld:` View code, while standalone read-only HTML exports, file:// opens, SharePoint viewers, and
  // in-page scans omit Share link so the UI never offers a broken link.
  const isShareableLinkAvailable = (): boolean =>
    !usesLocalNavigation() && isShareableWebSurface(window.location, {
      readOnlyShare: document.body?.dataset.readOnlyShare === "true",
      scannedInPage
    });
  const applySharedCode = (compressed: string): boolean => {
    if (!isValidCompressedSnapshot(compressed)) return false;
    const requested = decompressSnapshot(compressed);
    const place: InitialUrlState = {
      view: requested.view,
      perspective: requested.perspective,
      spatialLayout: requested.spatialLayout,
      nodeId: requested.selectedNodeId,
      openDirectories: requested.openDirectories,
      hasUrlState: true
    };
    void applySnapshotState(requested, place, true, { persistToUrl: usesLocalNavigation() || isShareableLinkAvailable() });
    announce("Opened shared view");
    return true;
  };
  const shareButton = iconButton("Share view", SHARE_ICON);
  shareButton.id = "share-view-btn";
  shareButton.className = "share-trigger-btn";
  shareButton.setAttribute("aria-haspopup", "dialog");
  shareButton.setAttribute("aria-expanded", "false");
  const sharePopover = createSharePopover({
    anchor: shareButton,
    getShareValues: includeLayout => {
      const snapshot = explorationSnapshot();
      const snapshotCode = compressSnapshot(includeLayout ? snapshot : { ...snapshot, layout: undefined });
      const shareLink = isShareableLinkAvailable() ? mergeExplorerSearchParams(window.location.href, {
        s: snapshotCode, view: null, mode: null, layout: null, node: null, dir: null
      }) : null;
      return { snapshotCode, shareLink };
    },
    onApplyCode: applySharedCode
  });
  shareButton.addEventListener("click", () => {
    itemMenu.close();
    sharePopover.toggle();
  });
  const appearanceTrigger = document.getElementById("frame-appearance-btn");
  const searchBarEl = requireElement("search-bar");
  if (appearanceTrigger && appearanceTrigger.parentElement === searchBarEl) {
    searchBarEl.insertBefore(shareButton, appearanceTrigger);
  } else {
    searchBarEl.append(shareButton);
  }
  installMapPrinting(shareButton, lifecycle.signal);

  // One search for the whole Explorer, in place of the Ctrl+P dialog and the FROM/TO toolbar (the owner's ask, 2026-10-14).
  const searchIndex = searchIndexOf(graphData.nodes);
  let historicalSearch: { moment: HistoryMoment; index: ReturnType<typeof searchIndexOf> } | null = null;
  const searchBar = createSearchBar({
    index: searchIndex,
    onChooseSubject: pinHit,
    onChooseDestination: hit => {
      const from = boardQuestion();
      if (from) askChain(from, hit);
      else askPath(hit);
    },
    onClearDestination: () => { leavePath(); persistExploration(); },
    // A hop is inspected at the moment that supplies the path, even when the file is gone today.
    onHopClick: (_node, index) => selectPathHop(index, true),
    onStepPath: delta => stepActivePath(delta),
    onOpenSharedView: applySharedCode
  });
  for (const input of document.querySelectorAll<HTMLInputElement>("#search-subject, #search-destination")) {
    input.addEventListener("focus", () => historyControl.pause());
  }
  let syncTuningControls = (): void => {};
  // What a path from the newest pin can reach, computed once per newest pin and moment shown: the destination field offers only that.
  let reachKey: string | null = null;
  let reach: Reach | null = null;

  function retentionState(): RetainedState {
    return { pins: state.pins ?? EMPTY_PIN_SET, openDirectories: state.openDirectories ?? new Set(), retentionOrder: state.retentionOrder };
  }

  /** A retained identity's displayed path, for directory membership even when its portable id names a past lifetime. */
  function retainedPath(item: RetainedItem): string {
    return item.kind === "directory" ? shownMoment?.directoryAt(item.directory) ?? item.directory
      : shownMoment?.fileAt(item.pin.nodeId) ?? nodesById.get(item.pin.nodeId)?.codeRelativePath ?? item.pin.nodeId;
  }

  /** Apply a card, search, 3D or history pin with one policy; the 2D view only keeps its visual anchor. */
  function changePinned(nodeId: string, symbol: string, nextPins: PinSet, closeExpansion = false, keepSubject = false): void {
    const previousPins = state.pins ?? EMPTY_PIN_SET;
    let previousSelected = state.selectedNode;
    if (closeExpansion && previousSelected?.id === nodeId) {
      const next = nextPins.entries.at(-1);
      previousSelected = next ? nodesById.get(next.nodeId) ?? null : null;
    }
    const selectedId = previousSelected
      ? keepSubject ? previousSelected.id : subjectAfterRelease(previousPins, nextPins, previousSelected.id)
      : null;
    const selected = selectedId ? nodesById.get(selectedId) ?? null : null;
    const frame = localView.capturePinChange(nodeId, symbol, selected?.id ?? null, closeExpansion);
    state.selectedNode = selected;
    state.pins = nextPins;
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

  /** A card press narrows, adds, releases or falls back by the existing pure pin grammar. */
  function pressPin(nodeId: string, symbol: string): void {
    if (!nodesById.has(nodeId)) return;
    const pins = state.pins ?? EMPTY_PIN_SET;
    const next = symbol === "*" ? retainFile(pins, nodeId) : pressSymbol(pins, nodeId, symbol);
    if (next === pins && !localView.getActivePath()) return;
    changePinned(nodeId, symbol, next);
  }

  /** The card's X releases all its pins and its 2D expansion, preserving any other retained file. */
  function closePinnedNode(nodeId: string): void {
    state.reading = releaseReading(state.reading ?? [], nodeId);
    if (state.discovery?.kind === "file" && state.discovery.nodeId === nodeId) state.discovery = null;
    changePinned(nodeId, "*", removePinsForNode(state.pins ?? EMPTY_PIN_SET, nodeId), true);
  }

  /**
   * A pressed Pin pressed again undoes itself: the file's pins go, and the subject and the card's expansion stay, so
   * Pin then Unpin leaves the map as it was. Releasing a file together with the subject is the close's and the tray's.
   */
  function unpinNode(nodeId: string): void {
    const pins = state.pins ?? EMPTY_PIN_SET;
    const next = removePinsForNode(pins, nodeId);
    if (next !== pins) changePinned(nodeId, "*", next, false, true);
  }

  /** Keep or fold explanations independently of connections, retaining a readable unpinned file on restoration. */
  function changeReading(nodeId: string, symbol: string | undefined, open: boolean, control?: ReadingControl): void {
    if (!nodesById.has(nodeId)) return;
    const frame = localView.captureReadingChange(nodeId, symbol, control);
    state.reading = chooseReading(state.reading ?? [], nodeId, symbol, open);
    if (!localView.tryRefreshReading()) {
      localView.render();
      frame.afterRender();
    }
    persistExploration();
  }

  /** Active 2D/3D connection surface whose Show Connections default and preference apply right now. */
  function activeConnectionSurface(): ConnectionSurface {
    if (state.perspective === "3d") {
      return state.spatialLayout === "flow" ? "3d-flow" : "3d-structure";
    }
    return localView.getEffectiveLayout() === "structure" ? "2d-structure" : "2d-flow";
  }

  /** Toggle resting connections on or off for the active surface with zero physics rerun or card reflow. */
  function toggleShowConnections(): void {
    const surface = activeConnectionSurface();
    const next = !isShowConnectionsEnabled(state.showConnections, surface);
    state.showConnections = { ...(state.showConnections ?? {}), [surface]: next };
    ownShowConnections = { ...ownShowConnections, [surface]: next };
    schedulePersistUi();
    if (state.view === "map") {
      if (state.perspective === "3d") forceGraphView.refreshConnections();
      else localView.refreshConnections();
    }
    persistExploration();
  }

  /** Flip scene-wide inline descriptions on or off, clearing prior per-item overrides so the toggle applies cleanly. */
  function toggleDescriptions(): void {
    const next = state.showDescriptions === false;
    state.showDescriptions = next;
    ownShowDescriptions = next;
    state.reading = [];
    schedulePersistUi();
    if (state.view === "map" && state.perspective === "2d") {
      if (!localView.tryRefreshReading()) {
        localView.render();
      }
    }
    persistExploration();
  }

  /**
   * A 3D press pins a file; on a pinned file it takes back exactly that pin, as the 2D card's Pin pressed again does, so
   * the subject, a discovery and the reader stay (2026-11-27: from a file that was the subject and not pinned, a press and
   * a second press dropped the subject too and left the Flow start). On a file discovered through Inspect and not
   * pinned, a press releases that discovery, the file's own contribution (2026-11-01), and the subject stays.
   */
  function toggleSpatialNode(nodeId: string): void {
    historyControl.pause();
    const retained = (state.pins ?? EMPTY_PIN_SET).entries.some(pin => pin.nodeId === nodeId);
    const discovered = state.discovery?.kind === "file" && state.discovery.nodeId === nodeId;
    if (retained) unpinNode(nodeId);
    else if (discovered) releaseSpatialDiscovery(nodeId);
    else retainNode(nodeId);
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
  function changeRetainedDirectory(directory: string, next: OpenDirectories): void {
    const frame = localView.captureDirectoryChange(directory);
    state.openDirectories = next;
    localView.clearPathForExploration();
    localView.render();
    frame.afterRender();
    persistExploration(frame.leavingPath);
    if (state.view === "map" && state.perspective === "3d") forceGraphView.render();
  }

  function openRetainedDirectory(directory: string): void {
    const current = state.openDirectories ?? new Set<string>();
    const next = addOpenedDirectory(current, directory);
    if (next !== current || localView.getActivePath()) changeRetainedDirectory(directory, next);
  }

  function closeRetainedDirectory(directory: string): void {
    const current = state.openDirectories ?? new Set<string>();
    const next = closeOpenedDirectory(current, directory);
    if (next !== current) changeRetainedDirectory(directory, next);
  }

  /**
   * `kept`, given by Fold others away and Unpin others, says that one thing stays: the discovery becomes the one given
   * (the thing's own, or none), and the emptied picture is not fitted, so that the camera holds the subject under the hand.
   */
  function applyRetentionChange(next: RetainedState, releaseSubject = false, kept?: { discovery: DiscoveryTarget | null }): void {
    if (kept) state.discovery = kept.discovery;
    else if (releaseSubject) state.discovery = null;
    const current = state.selectedNode;
    const selectedId = subjectAfterRelease(state.pins ?? EMPTY_PIN_SET, next.pins, current?.id ?? null, releaseSubject);
    const selected = selectedId ? nodesById.get(selectedId) ?? null : null;
    const focused = selected;
    const view = state.perspective === "2d" ? localView : forceGraphView;
    const anchor = focused ? view.getSubjectAnchor(focused.id) : null;
    Object.assign(state, next);
    state.selectedNode = selected;
    persistExploration(!!localView.getActivePath());
    renderCurrentView();
    if (releaseSubject && !kept && state.perspective === "3d") forceGraphView.fit();
    if (focused && anchor) view.placeSubjectAnchor(focused.id, anchor);
  }

  /** What Fold others away or Unpin others would leave, from the state shown; the 3D pops count only where they are seen. */
  function othersAfter(item: RetainedItem, strength: OthersStrength): OthersReleased {
    return releaseOthers(retentionState(), item, strength, {
      discovery: state.discovery ?? null,
      popped: state.view === "map" && state.perspective === "3d" ? forceGraphView.poppedGroups() : new Set(),
      subject: state.selectedNode?.id ?? null,
      pathOf: id => retainedPath({ kind: "pin", pin: { nodeId: id, symbol: "*" } })
    });
  }

  /**
   * Fold others away and Unpin others (the owner's ask of 2026-11-19, two strengths of one gesture, approved the same
   * night), by the tray's own path (`applyRetentionChange`): what the pure `releaseOthers` leaves is applied, the subject
   * stays at the fold strength and at the unpin strength follows the release policy unless it is the thing kept, and the
   * 3D map's pops wrap again. Each is one entry of the page's history, so that Back restores every released pin with
   * its symbols and order and every closed directory (not the 3D pops, which the address does not carry); each is told
   * once in the page's status region; and the keyboard's focus stays on the control it was chosen from.
   */
  function releaseOthersOf(item: RetainedItem, strength: OthersStrength): void {
    const result = othersAfter(item, strength);
    if (result.pins === 0 && result.directories === 0 && !result.discoveryReleased) return;
    const focused = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    const label = focused?.getAttribute("aria-label");
    const keptSubject = item.kind === "pin" && state.selectedNode?.id === item.pin.nodeId;
    const releaseSubject = strength === "unpin" && !keptSubject;
    // The 2D map holds the thing kept under the hand by the rule a pin's change uses, which also tells it that a subject
    // moved by a release is no direct choice to re-fit the camera to (found 2026-11-19: without it the card kept left
    // the pointer by 470 px as the map centred its new subject).
    const nextSubject = subjectAfterRelease(state.pins ?? EMPTY_PIN_SET, result.state.pins, state.selectedNode?.id ?? null, releaseSubject);
    const frame = item.kind === "pin" ? localView.capturePinChange(item.pin.nodeId, item.pin.symbol, nextSubject)
      : localView.captureDirectoryChange(item.directory);
    forceGraphView.keepPoppedGroups(result.popped);
    stepWithinPlace();
    applyRetentionChange(result.state, releaseSubject, { discovery: result.discovery });
    frame.afterRender();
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
  function othersCommands(item: RetainedItem): ItemCommand[] {
    const folds = othersAfter(item, "fold");
    const unpins = othersAfter(item, "unpin");
    return [
      ...folds.directories > 0 || folds.discoveryReleased ? [{ label: "Fold others away", run: () => releaseOthersOf(item, "fold") }] : [],
      ...unpins.pins > 0 ? [{ label: "Unpin others", run: () => releaseOthersOf(item, "unpin") }] : []
    ];
  }

  function focusRetained(item: RetainedItem): void {
    closeInspection(false);
    if (item.kind === "directory") {
      (state.perspective === "2d" ? localView : forceGraphView).focusDirectory(item.directory);
      persistExploration();
      return;
    }
    const node = nodesById.get(item.pin.nodeId);
    if (!node) return;
    if (historyControl.absence(item)) historyControl.showFile(node.id);
    if (state.perspective === "2d") localView.focusNode(node.id, shownMoment || item.pin.symbol === "*" ? undefined : item.pin.symbol);
    else forceGraphView.focusNode(node.id);
    persistExploration();
  }

  /** The words a field shows for a retained thing: its name, and where it stands for the tooltip. */
  function wordsOf(item: RetainedItem): SearchWords {
    const words = describeRetained(item, id => nodesById.get(id)?.name, id => nodesById.get(id)?.codeRelativePath ?? id, rootName);
    return { name: words.name, context: words.description };
  }

  /** A field's words with, while the picture shows a moment, the tray's words for a thing that does not stand there. */
  function chipWordsOf(item: RetainedItem): SearchWords {
    const absence = historyControl.absence(item);
    const moment = momentWords();
    const at = item.kind === "pin" ? shownMoment?.fileAt(item.pin.nodeId) : null;
    const retained = wordsOf(item);
    const specific = item.kind === "pin" && item.pin.symbol !== "*";
    const words = at ? { name: specific ? retained.name : at.slice(at.lastIndexOf("/") + 1),
      context: specific ? `${retained.name} in ${at}` : at } : retained;
    return { ...words, ...(absence ? { absence: { words: absence, moment: moment ? `The picture shows ${moment}` : "The picture shows today's bundle" } } : {}) };
  }

  /** A destination as the retained item it would be once pinned, for its words and its files. */
  function itemOf(destination: PathDestination): RetainedItem {
    return destination.kind === "directory" ? { kind: "directory", directory: destination.directory }
      : { kind: "pin", pin: { nodeId: destination.nodeId, symbol: destination.symbol ?? "*" } };
  }

  function destinationOfHit(hit: SearchHit): PathDestination {
    if (hit.kind === "directory") return { kind: "directory", directory: shownMoment?.directoryToday(hit.directory) ?? hit.directory };
    const nodeId = shownMoment && shownMoment.graph.nodes.some(node => node.id === hit.node.id)
      ? shownMoment.fileReference(hit.node.id) : hit.node.id;
    return hit.kind === "symbol" ? { kind: "file", nodeId, symbol: hit.symbol } : { kind: "file", nodeId };
  }

  /** Make a retained item the newest, so that a path starts from it. */
  function promoteRetained(item: RetainedItem): void {
    const key = retainedKey(item);
    state.retentionOrder = [...(state.retentionOrder ?? []).filter(other => other !== key), key];
  }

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
      hit = destination.symbol ? { kind: "symbol", node, symbol: destination.symbol } : { kind: "file", node };
    }
    pathReference = undefined;
    const asked = state.destination ?? null;
    closeInspection(false);
    if (hit.kind === "directory") {
      if (state.view !== "map") changePerspective(state.perspective);
      openRetainedDirectory(hit.directory);
      promoteRetained({ kind: "directory", directory: hit.directory });
      (state.perspective === "2d" ? localView : forceGraphView).focusDirectory(hit.directory);
    } else {
      // From another view the Local Map opens on it; inside the map it becomes the subject and the view brings it to the eye.
      if (state.view !== "map") changePerspective(state.perspective, hit.node);
      else if (state.selectedNode?.id !== hit.node.id) markSelected(hit.node);
      if (hit.kind === "file") retainNode(hit.node.id);
      else retainSymbol(hit.node.id, hit.symbol);
      const pin = (state.pins ?? EMPTY_PIN_SET).entries.find(entry => entry.nodeId === hit.node.id
        && (hit.kind === "file" ? entry.symbol === "*" : entry.symbol === hit.symbol || entry.symbol === "*"));
      if (pin) promoteRetained({ kind: "pin", pin });
      if (state.perspective === "2d") localView.focusNode(hit.node.id, hit.kind === "symbol" ? hit.symbol : undefined);
      else forceGraphView.render();
    }
    state.destination = asked;
    if (asked) runPath();
    else persistExploration();
  }

  /** Ask for the path from the newest pin to what was chosen; asking is a step in the history. */
  function askPath(hit: SearchHit): void {
    pathReference = undefined;
    state.destination = destinationOfHit(hit);
    runPath();
  }

  /**
   * A path asked on the World Map from the thing pinned there (Tuning's Way Down, a trial of 2026-11-22): between that
   * thing's folder and what was chosen, another thing by its board name or anything the bar finds. The landing is the
   * Local Map's own path, the thing's folder its one retained thing and the end its destination, answered whichever
   * way it runs and told from the thing asked from, as every path is.
   */
  function askChain(from: { name: string; folder: string }, hit: SearchHit): void {
    pathReference = undefined;
    clearPathResult(false);
    state.discovery = null;
    state.selectedNode = null;
    closeInspection(false);
    state.pins = EMPTY_PIN_SET;
    state.openDirectories = new Set([from.folder]);
    state.retentionOrder = [retainedKey({ kind: "directory", directory: from.folder })];
    state.destination = destinationOfHit(hit);
    wayDownNote = null;
    runPath();
  }

  /** Leave the path: the destination forgotten, the exploration shown again. */
  function leavePath(): void {
    pathReference = undefined;
    state.destination = null;
    clearPathResult();
  }

  /** Draw the path from the newest pin to the destination, or say why none is drawn; nothing asked clears the report. */
  function runPath(): void {
    if (!restoringPath) pathStep = undefined;
    const origin = newestRetained(retentionState());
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
  function reportPath(origin: RetainedItem, destination: PathDestination, draw: boolean): void {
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
    const line = pathReference && !shownMoment && origin.kind === "pin" ? references.find(origin.pin.nodeId, pathReference) : undefined;
    if (pathReference && !shownMoment && (!line || origin.kind !== "pin" || destination.kind !== "file"
      || line.from !== origin.pin.nodeId || line.to !== destination.nodeId
      || (rowOf(line.from, line.fromSymbol) ?? "*") !== origin.pin.symbol || rowOf(line.to, line.toSymbol) !== destination.symbol)) {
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

  /** What the Local Map is about, for the top bar's crumbs: selected file, centred directory, discovery, else newest retained. */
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
    const newest = newestRetained(retentionState());
    if (newest?.kind === "directory") {
      return { kind: "directory", path: shownMoment?.directoryAt(newest.directory) ?? newest.directory };
    }
    if (newest?.kind === "pin") {
      const node = nodesById.get(newest.pin.nodeId);
      if (node) return { kind: "file", path: shownMoment?.fileAt(node.id) ?? node.codeRelativePath };
    }
    return null;
  }

  function syncPerspectiveControls(): void {
    perspectiveControls.hidden = state.view !== "map";
    frame?.sync();
    for (const button of [fitButton, connectedButton, wholeButton, keyButton, tuningButton, mapButton, graphButton, directoryStructureButton, directoryFlowButton, spatialStructureButton, spatialFlowButton, showConnectionsButton, historyButton]) button.disabled = changingPerspective;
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
    if (state.view === "map" && state.perspective === "2d") localView.applyReads();
    fitButton.title =state.perspective === "3d" ? "Fit the current path or retained scope" : "Fit everything the map shows";
    // Under Tuning's Framing at Follows Pins (2026-11-19), Fit in 2D frames the pins and is pressed while the camera
    // follows them; the person's own pan or zoom lifts it, and a press gives the following back.
    if (state.perspective === "2d" && state.tuning.localMap.framing !== "hand") {
      const following = localView.isFollowing();
      fitButton.setAttribute("aria-pressed", String(following));
      fitButton.setAttribute("aria-label", "Follow pins");
      fitButton.title = following ? "Following the pins: the camera frames what is pinned, newest first; pan or zoom to take it"
        : "Follow the pins again: frame what is pinned, newest first";
    } else {
      fitButton.removeAttribute("aria-pressed");
      fitButton.setAttribute("aria-label", "Fit current scope");
    }
    historyButton.hidden = !historyControl.available;
    historyButton.setAttribute("aria-pressed", String(historyControl.isOpen()));
    // The arrangement's two buttons ([Structure | Flow]) control spatial layout only; the orthogonal Show Connections
    // toggle beside them controls resting wire visibility and wears the quiet neutral dot with the exact hidden count
    // across all four 2D/3D surfaces (2026-12-15). In 2D, Structure is unavailable only while an explicit Path is shown.
    directoryStructureButton.hidden = directoryFlowButton.hidden = state.perspective !== "2d";
    const pathActive2D = !!localView.getActivePath();
    const isFlow2D = pathActive2D || localView.getEffectiveLayout() === "flow";
    directoryFlowButton.setAttribute("aria-pressed", String(isFlow2D));
    directoryStructureButton.setAttribute("aria-pressed", String(!isFlow2D));
    if (!pathActive2D) directoryStructureButton.removeAttribute("aria-disabled");
    else directoryStructureButton.setAttribute("aria-disabled", "true");
    const refining2D = state.perspective === "2d" && isFlow2D && localRefiningFlow;
    if (refining2D) {
      directoryFlowButton.dataset.refining = "true";
      directoryFlowButton.setAttribute("aria-busy", "true");
    } else {
      delete directoryFlowButton.dataset.refining;
      directoryFlowButton.removeAttribute("aria-busy");
    }
    if (pathActive2D) {
      directoryFlowButton.title = refining2D ? "Refining Flow layout… click to stop" : "Flow: paths stand in flow order";
      directoryFlowButton.removeAttribute("aria-description");
      const unavailable = "Structure is unavailable while a path is shown; paths always stand in flow order";
      directoryStructureButton.title = unavailable;
      directoryStructureButton.setAttribute("aria-description", unavailable);
    } else {
      directoryFlowButton.title = refining2D ? "Refining Flow layout… click to stop" : FLOW_WORDS;
      directoryFlowButton.removeAttribute("aria-description");
      directoryStructureButton.title = STRUCTURE_WORDS;
      directoryStructureButton.removeAttribute("aria-description");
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
      showConnectionsButton.title = "Show connections: hide resting connections";
      showConnectionsButton.removeAttribute("aria-description");
    } else if (unshownHere > 0) {
      const words = `${unshownHere} ${unshownHere === 1 ? "connection" : "connections"} hidden among shown files. Show connections to draw them.`;
      showConnectionsButton.title = words;
      showConnectionsButton.setAttribute("aria-description", words);
    } else {
      showConnectionsButton.title = "Show connections: draw resting connections";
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
    // The 3D button calls when the 2D Flow picture draws connections against its left-to-right order (2026-11-02,
    // counting the cycles' returns since 2026-11-15), or when hub folding hides a cycle that a folded pin itself
    // belongs to (2026-12-05): amber, in two strengths by their number, with one slow pulse as it lights or rises a
    // strength. Focused on 2D Flow where left-to-right direction is meaningful; never lit in 2D Structure (folder grid)
    // or where 3D is not offered. Its name stays "3D"; the count is its description, by the tooltip.
    foldedCycleCount = readFoldedCycles();
    const inFlow2D = state.perspective === "2d" && isFlow2D && threeDNotRefused();
    const drawnBackward = inFlow2D ? backwardConnections : 0;
    const foldedBackward = inFlow2D && drawnBackward === 0 && !localView.getActivePath() && state.tuning.localMap.hubPins === "folders"
      ? foldedCycleCount : 0;
    const strength = inFlow2D ? backwardStrength(drawnBackward || foldedBackward) : "none";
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
      : foldedBackward > 0 ? `${foldedBackward} ${foldedBackward === 1 ? "connection" : "connections"} in folded folders return in a cycle. Explore this scope in 3D.`
      : "Local Map in 3D";
    state.retentionOrder = reconcileRetained(retentionState()).retentionOrder;
    historyControl.sync({
      visible: state.view === "map",
      pins: { files: [...new Set((state.pins ?? EMPTY_PIN_SET).entries.map(pin => pin.nodeId))], directories: [...(state.openDirectories ?? [])] },
      subject: state.selectedNode?.id ?? null,
      showAuthors: state.showAuthors ?? false,
      tuning: state.tuning.history
    });
    syncRetainedWords();
    syncStatsLine();
  }

  /**
   * The tray and the search bar, which name the retained things: each said absent where it does not stand at the moment
   * shown, and the destination field offering what a path from the newest pin reaches, at that moment when one is shown.
   */
  function syncRetainedWords(): void {
    if (shownMoment && historicalSearch?.moment !== shownMoment) historicalSearch = { moment: shownMoment, index: searchIndexOf(shownMoment.graph.nodes) };
    searchBar.setIndex(shownMoment ? historicalSearch!.index : searchIndex);
    // A comparison or Follow pins can leave older items outside the frame.
    const outside = new Set(state.view === "map" && state.perspective === "2d" ? localView.framingLeftOut() : []);
    const outsideKey = (item: RetainedItem): string => item.kind === "directory" ? `${item.directory}/`
      : item.pin.symbol === "*" ? item.pin.nodeId : `${item.pin.nodeId}#${item.pin.symbol}`;
    pinTray.sync(retentionState(), state.view === "map", changingPerspective,
      item => historyControl.absence(item) ?? (outside.has(outsideKey(item)) ? "Outside the frame" : null));
    const newest = newestRetained(retentionState());
    const key = newest ? JSON.stringify([retainedKey(newest), shownMoment?.step ?? null]) : null;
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
  function changeDirectoryLayout(layout: DirectoryLayout): void {
    if (changingPerspective || localView.getActivePath()) return;
    if (localView.getEffectiveLayout() === layout && state.tuning.localMap.directoryLayout === layout) return;
    localView.setEffectiveLayout(layout);
    savedDirectoryLayout = layout;
    state.tuning.localMap.directoryLayout = layout;
    schedulePersistUi();
    syncTuningControls();
    renderCurrentView();
    const subject = state.selectedNode;
    const singleFile = subject && !state.openDirectories?.size && !localView.getActivePath()
      && (state.pins?.entries ?? []).every(pin => pin.nodeId === subject.id)
      && (!state.discovery || state.discovery.kind === "file" && state.discovery.nodeId === subject.id);
    if (singleFile) localView.resetZoom();
    else localView.fitWhole();
    persistExploration();
  }

  /** Change how the 3D Local Map places its files; the picture re-settles from where it stands, a step in the history. */
  function changeSpatialLayout(layout: SpatialLayout): void {
    if (state.spatialLayout === layout || changingPerspective) return;
    state.spatialLayout = layout;
    renderCurrentView();
    const subject = state.selectedNode;
    const singleFile = subject && !state.openDirectories?.size && !localView.getActivePath()
      && (state.pins?.entries ?? []).every(pin => pin.nodeId === subject.id)
      && (!state.discovery || state.discovery.kind === "file" && state.discovery.nodeId === subject.id);
    if (singleFile) forceGraphView.focusNode(subject.id);
    else forceGraphView.fit();
    persistExploration();
  }

  let changingPerspective = false;
  let pendingPerspective: (() => void) | null = null;
  let perspectiveEpoch = 0;
  let transitionDestination: LocalMapPerspective | null = null;
  let releasePerspectiveCover = (): void => {};
  let cancelPerspectiveAnimation = (): void => {};
  let cancelPerspectiveCapture = (): void => {};

  /** Change representation around the map subject; the independently inspected evidence stays open. */
  function changePerspective(requested: LocalMapPerspective, target = state.selectedNode): void {
    closeKnowledgeCenter(false, { navigate: false });
    viewBehindSources = "map";
    // Where the browser cannot draw 3D, the request shows its subject in 2D; the 3D control is offered nowhere there.
    const perspective = perspectiveShown(requested, threeDOffered);
    if (changingPerspective) { pendingPerspective = () => changePerspective(perspective, target); return; }
    const subjectChanged = target?.id !== state.selectedNode?.id;
    if (state.view === "map" && state.perspective === perspective && !subjectChanged) return;
    const epoch = ++perspectiveEpoch;
    transitionDestination = perspective;
    const previous = state.view === "map" ? state.perspective : null;
    const destination = perspective === "2d" ? "map" : "graph";
    const sourceSurface = previous === "2d" ? "map" : "graph";
    const pressed = performance.now();
    const began = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    // The transition draws inside the destination's frame, so the cards it copies are those whose boxes meet that frame.
    const sourceCapture = previous === "2d" ? captureLocalScene(requireElement("view-map"), requireElement(`view-${destination}`).getBoundingClientRect()) : null;
    if (sourceCapture) cancelPerspectiveCapture = sourceCapture.cancel;
    const sourceGraph = previous === "3d" ? forceGraphView.captureScene() : null;
    if (previous === "3d" && perspective === "2d") forceGraphView.setActive(false);
    const captured = performance.now();
    performance.measure("live-docs:switch-capture", { start: pressed, end: captured });
    const releaseCover = previous ? holdPerspective(requireElement(`view-${sourceSurface}`)) : () => {};
    performance.measure("live-docs:switch-hold", { start: captured });
    releasePerspectiveCover = releaseCover;
    changingPerspective = true;
    syncPerspectiveControls();
    const source = previous === "2d" ? localView : previous === "3d" ? forceGraphView : null;
    // A pin-only exploration has an identity to hold too, without turning that pin into the selected subject.
    const visualId = chosenHop()?.nodeId ?? target?.id ?? state.pins?.entries.at(-1)?.nodeId;
    let anchor = visualId && source ? source.getSubjectAnchor(visualId) : null;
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
      giveFocus(began, document.querySelector<HTMLElement>('#frame-crumbs [aria-current="location"], #knowledge-center-btn'));
    }
    const lent = document.activeElement;
    const returnFocus = (): void => { if (began && began !== lent && document.activeElement === lent) giveFocus(began); };
    if (perspective === "3d" && sourceCapture) forceGraphView.revealForTransition(sourceCapture.scene.cards.map(card => card.file.id));
    performance.measure("live-docs:switch-render", { start: rendering });
    persistExploration();
    if (visualId && anchor) {
      const viewport = requireElement(`view-${destination}`).getBoundingClientRect();
      if (anchor.x >= viewport.left && anchor.x <= viewport.right && anchor.y >= viewport.top && anchor.y <= viewport.bottom) {
        if (perspective === "2d") localView.placeReturnedSubject(visualId, anchor);
        else forceGraphView.placeSubjectAnchor(visualId, anchor);
      } else anchor = null;
    }
    const ready = perspective === "3d" ? forceGraphView.whenReady() : Promise.resolve();
    // The destination is placed about the subject once it has drawn; on the way to 3D its picture is read then and held
    // still until the transition has played, as before the cards' copies were made in slices. Left running while they
    // were copied, the 3D view flew its camera on toward the subject unseen, behind the held map, so that the transition
    // arrived at a picture the camera had already left, without the files now behind it (the gate of 2026-11-08); held,
    // its flight goes on from where the transition leaves it.
    const arrived = ready.then(() => {
      if (epoch !== perspectiveEpoch) return null;
      if (visualId && anchor) {
        if (perspective === "2d") localView.placeReturnedSubject(visualId, anchor);
        else forceGraphView.placeSubjectAnchor(visualId, anchor);
      }
      if (perspective !== "3d" || !previous || previous === perspective) return null;
      const graph = forceGraphView.captureScene();
      forceGraphView.setActive(false);
      return graph;
    });
    // The transition starts when the destination has drawn and the cards' copies, made in slices while the source is
    // held still, are done: on the way to 3D those of the source, read at the press; on the way to 2D those of the map
    // just drawn, read once it is placed.
    void Promise.all([arrived, sourceCapture?.copied]).then(([arrivedGraph]) => {
      if (epoch !== perspectiveEpoch) { sourceCapture?.cancel(); releaseCover(); return; }
      if (!previous || previous === perspective) {
        transitionDestination = null;
        changingPerspective = false;
        syncPerspectiveControls();
        returnFocus();
        releaseCover();
        return;
      }
      const capturing = performance.now();
      const capture = perspective === "3d" ? sourceCapture! : captureLocalScene(requireElement("view-map"), requireElement(`view-${destination}`).getBoundingClientRect());
      performance.measure("live-docs:switch-capture-destination", { start: capturing });
      cancelPerspectiveCapture = capture.cancel;
      // On the way to 2D the map is shown under the held 3D picture while its cards are copied; the hold's cover takes
      // the pointer meanwhile, and the map's keys are held back, so that it takes no input until the transition has
      // begun. (Making it inert instead recomputed the style of every element of the map twice, half a second here.)
      const map = requireElement("view-map");
      const holdKeys = (event: Event): void => { event.preventDefault(); event.stopPropagation(); };
      if (perspective === "2d") map.addEventListener("keydown", holdKeys, true);
      void capture.copied.then(() => {
        map.removeEventListener("keydown", holdKeys, true);
        if (epoch !== perspectiveEpoch) { releaseCover(); return; }
        const graph = perspective === "3d" ? arrivedGraph! : sourceGraph!;
        forceGraphView.setActive(false);
        const named = visualId ?? "";
        const starting = performance.now();
        cancelPerspectiveAnimation = animatePerspective(capture.scene, graph, perspective === "3d", named, requireElement(`view-${destination}`).getBoundingClientRect(), () => {
          if (epoch !== perspectiveEpoch) return;
          transitionDestination = null;
          changingPerspective = false;
          syncPerspectiveControls();
          returnFocus();
          forceGraphView.setActive(state.view === "map" && state.perspective === "3d");
    if (!localView.isShown()) localView.setVisible(false);
          // Back in 2D, the subject was held where its sphere stood through the motion; the picture now slides into
          // the frame where it fits, one motion the eye can follow (the owner's choice, 2026-10-30).
          // In 3D, release the 2D screen anchor and smoothly frame the subject and its neighborhood in the viewport.
          if (chosenHop() || (perspective === "2d" && activePathHops.length)) framePathHop();
          else if (perspective === "2d") localView.settleIntoFrame();
          else if (perspective === "3d") forceGraphView.settleIntoFrame();
          const pending = pendingPerspective; pendingPerspective = null; pending?.();
        });
        performance.measure("live-docs:switch-animation-setup", { start: starting });
        releaseCover();
      });
    });
    highlightSelectedCards();
    performance.measure("live-docs:switch-press", { start: pressed });
  }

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
  let pathStep = initialExploration.pathStep;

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
  const showPathResult = (result: PathfindResult, ground: PathGround, draw: boolean, origin: RetainedItem, target: RetainedItem, line?: WireLine): void => {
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
      searchBar.showPath(toldHops, against ? "uses" : "used-by", activePathHopIndex);

      const nodeIds = drawn.map(hop => hop.nodeId);
      const backward = result.repeatedFile ? 0 : referencesAgainstPath(nodeIds, ground.links);
      const notDrawn = backward === 0
        ? ""
        : `; ${backward} ${backward === 1 ? "reference" : "references"} between these files ${backward === 1 ? "runs" : "run"} the other way and ${backward === 1 ? "is" : "are"} not drawn in 2D`;
      // Write the status strip before rendering so #path-report has its final height before fitMapToPath measures the frame.
      // Between two things of the board (Tuning's Way Down, a trial of 2026-11-22) the report says what the route is, one
      // shortest connection, and its tooltip what it is not; the wording is the owner's to settle.
      const from = carriesQuestion() && origin.kind === "directory" ? thingOfFolder(origin.directory) : undefined;
      const to = from && target.kind === "directory" ? thingOfFolder(target.directory) : undefined;
      const found = from && to ? `One shortest connection between ${from} and ${to}: ${drawn.length} files` : `Path found: ${drawn.length} files`;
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
      const cardRow = (hop: PathHop, end: RetainedItem): string | undefined => {
        if (hop.symbol || !ground.graph || end.kind !== "pin") return hop.symbol;
        const { symbol } = end.pin;
        if (symbol === "*" || symbol === INTERNAL_SYMBOL) return undefined;
        return hop.node.publicSymbols.filter(name => name === symbol).length === 1 ? symbol : undefined;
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

    searchBar.setStatus(
      result.maxDepthReached
        ? `No path found within ${Math.max(0, ground.nodesById.size - 1)} hops either way (searched ${result.searchedNodes} files)`
        : `No path found either way (searched ${result.searchedNodes} files)`,
      "error",
      reportAt()
    );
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
  const urlRequestedNodeId = initialState.hasUrlState ? initialState.nodeId : null;
  const storedOrConfiguredNodeId = !initialState.hasUrlState ? (persistedNav?.nodeId ?? initialState.nodeId) : null;
  // An address that opens a directory and names no file is the door into that directory: nothing is put in focus for it.
  const enteredByDirectory = !initialState.nodeId && !persistedNav?.nodeId && state.openDirectories.size > 0;

  const initialFocusNodeId = (() => {
    if (enteredByDirectory || (new URLSearchParams(window.location.search).has("s") && !initialState.nodeId)) {
      return null;
    }
    if (urlRequestedNodeId) {
      return urlRequestedNodeId;
    }
    if (storedOrConfiguredNodeId && nodesById.has(storedOrConfiguredNodeId)) {
      return storedOrConfiguredNodeId;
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
    viewBehindSources = initialExploration.pinSet.entries.length > 0
      || initialExploration.openDirectories.size > 0
      || Boolean(initialFocusNodeId)
      ? "map"
      : defaultMapView;
    setActiveView(viewBehindSources, state.perspective);
    setKnowledgeCenterOverlay(true);
  } else {
    viewBehindSources = state.view;
    setActiveView(state.view, state.perspective);
  }

  state.connectedGroup = initialExploration.connectedGroup && canExpandConnected(state);

  // Render initial view
  // Resolve a shared path before drawing, so loading it never paints an unrelated neighborhood first.
  if (state.destination || pathReference) {
    restoringPath = true;
    try { runPath(); } finally { restoringPath = false; }
  }
  // An address that names a commit opens the 3D picture on that moment, before the first drawing.
  if (state.historyCommit && state.view === "map") void historyControl.showCommit(state.historyCommit);
  watchLocalKinds();
  renderRestoredView();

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
  if (webglKnown() === undefined) whenIdle(() => { threeDOffered(); }, 3_000);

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

  /**
   * Restores a decoded snapshot and navigation place into the live Explorer without mutating the reader's own
   * `localStorage` preferences. Shared by browser Back/Forward (`restoreFromUrl`) and pasted view codes (`applySharedCode`).
   */
  async function applySnapshotState(
    requested: UrlStateSnapshot,
    place: InitialUrlState,
    hasSnapshot: boolean,
    options: { expectedAddress?: string; persistToUrl: boolean }
  ): Promise<void> {
    historyControl.pause();
    await historyControl.restoreReferences(selectedFileIds(requested), !!requested.commit);
    // A second Back/Forward or deliberate navigation may have superseded the request while the sequence loaded.
    if (lifecycle.signal.aborted || (options.expectedAddress !== undefined && historyAddress().href !== options.expectedAddress)) return;
    const view: ViewName = place.hasUrlState ? place.view : defaultMapView;
    const perspective = perspectiveShown(place.perspective ?? state.perspective, threeDOffered);
    const syncUrlAfterApply = (): void => {
      const refused3d = view === "map" && place.perspective !== null && perspective !== place.perspective;
      if (options.persistToUrl || refused3d) {
        try {
          writeUrlState(explorationSnapshot());
        } catch {
          // History API unavailable on this origin.
        }
      }
    };
    const exploration = scrubSnapshot({ ...requested, openDirectories: place.openDirectories }, nodesById, bundledMarkdown, directory => historyControl.hasDirectory(directory));
    // Start from the reader’s settings, as on a fresh load. The previous address may have shown another sender’s.
    const nextTuning = applyLayoutSettings(structuredClone(ownSettings.own().tuning), exploration.layout);
    const nextFilters = hasSnapshot
      ? { ...state.filters, ...exploration.filters } : state.filters;
    const nextShowDescriptions = hasSnapshot ? exploration.descriptions !== false : ownShowDescriptions;
    const nextLocalLayout = resolveSharedLocalLayout(exploration, savedDirectoryLayout);
    const currentSnapshot = explorationSnapshot();
    const targetSurface: ConnectionSurface = perspective === "3d"
      ? ((place.spatialLayout ?? state.spatialLayout) === "flow" ? "3d-flow" : "3d-structure")
      : ((nextLocalLayout ?? currentSnapshot.localLayout ?? nextTuning.localMap.directoryLayout) === "structure" ? "2d-structure" : "2d-flow");
    const nextShowConnectionsMap: ShowConnectionsMap = { ...ownShowConnections };
    if (hasSnapshot && typeof exploration.showConnections === "boolean") {
      nextShowConnectionsMap[targetSurface] = exploration.showConnections;
    }
    const nextConnShown = isShowConnectionsEnabled(nextShowConnectionsMap, targetSurface);
    const nextConnOverride = view === "map" && nextConnShown !== defaultShowConnections(targetSurface) ? nextConnShown : undefined;
    const nextMap = {
      ...exploration,
      view,
      perspective,
      spatialLayout: place.spatialLayout ?? state.spatialLayout,
      ...(perspective === "2d" ? { localLayout: nextLocalLayout ?? currentSnapshot.localLayout } : {}),
      ...(nextConnOverride !== undefined ? { showConnections: nextConnOverride } : {}),
      selectedNodeId: place.nodeId ?? null,
      layout: layoutSettingsOf(nextTuning),
      filters: nextFilters,
      descriptions: nextShowDescriptions === false ? false : undefined,
      inspection: null
    };
    itemMenu.close();
    sharePopover.close();
    // Evidence-only Back/Forward leaves camera, DOM identity and the running layout search untouched.
    if (compressSnapshot(nextMap) === compressSnapshot({ ...currentSnapshot, inspection: null })) {
      state.inspection = exploration.inspection ?? null;
      renderInspection();
      syncUrlAfterApply();
      schedulePersistNav();
      return;
    }
    state.view = view;
    state.perspective = perspective;
    state.spatialLayout = place.spatialLayout ?? state.spatialLayout;
    state.inspection = exploration.inspection ?? null;
    state.showDescriptions = nextShowDescriptions;
    state.showConnections = nextShowConnectionsMap;
    state.reading = exploration.reading;
    expandedCards.clear();
    for (const [id, level] of exploration.expandedCards ?? []) expandedCards.set(id, level);
    state.discovery = exploration.discovery ?? (state.inspection?.presentation === "reading" ? null : state.inspection?.kind === "file" ? { kind: "file", nodeId: state.inspection.nodeId }
      : state.inspection?.kind === "directory" ? state.inspection : null);
    state.tuning = nextTuning;
    state.filters = nextFilters;
    // The entry's settings are shown, as the entry says, and none of them becomes the reader's own.
    ownSettings.shownByAddress({ filters: state.filters, tuning: state.tuning });
    syncFilterControls();
    state.pins = exploration.pinSet;
    state.openDirectories = exploration.openDirectories;
    state.openConnected = exploration.openConnected ?? new Set();
    state.retentionOrder = exploration.retentionOrder;
    forceGraphView.setPoppedGroups(exploration.poppedDirectories ?? new Set());
    if (view === "sources") {
      knowledgeCenterOpen = true;
      setKnowledgeCenterOverlay(true);
    } else {
      knowledgeCenterOpen = false;
      viewBehindSources = view;
      setKnowledgeCenterOverlay(false);
      setActiveView(view, state.perspective);
    }
    const node = place.nodeId ? nodesById.get(place.nodeId) ?? null : null;
    state.selectedNode = node;
    centredDirectory = null;
    state.destination = exploration.destination;
    state.connectedGroup = exploration.connectedGroup && canExpandConnected(state);
    pathReference = exploration.reference;
    if (pathReference && view !== "world") worldMapView.applyUrlState(exploration.worldMap);
    state.reachFrom = exploration.reachFrom;
    state.showAuthors = exploration.authors;
    // Path restoration can persist synchronously; it must already see the restored moment.
    state.historyCommit = exploration.commit;
    clearPathResult();
    if (state.destination || pathReference) {
      pathStep = exploration.pathStep;
      restoringPath = true;
      try { runPath(); } finally { restoringPath = false; }
    }
    localView.setEffectiveLayout(nextLocalLayout);
    // Opening another view code starts where its link would. Back and Forward can return to the camera
    // borrowed by a path, but a folder with newly disclosed cards needs its own fit there too.
    const disclosedFolder = expandedCards.size && !node && !state.pins.entries.length && !localView.getActivePath();
    if (localView.isShown() && (options.expectedAddress === undefined || disclosedFolder)) localView.prepareArrival();
    renderRestoredView();
    if (view === "world" && bundle.board) {
      worldMapView.applyUrlState(exploration.worldMap);
    }
    syncUrlAfterApply();
    // The moment the address names, or today; the history turns the write this makes into a rewrite of the entry.
    if (view === "map") await historyControl.showCommit(exploration.commit);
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
    const requested = readUrlState();
    const place = parseInitialState();
    const hasSnapshot = readLocationParam(address, "s") !== null;
    await applySnapshotState(requested, place, hasSnapshot, { expectedAddress: address.href, persistToUrl: false });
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
    if (state.perspective === "3d") forceGraphView.focusNode(node.id);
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
          run: () => opened ? closeRetainedDirectory(target.directory) : openRetainedDirectory(target.directory)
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
      const absent = target?.kind === "file" ? historyControl.absence({ kind: "pin", pin: { nodeId: target.nodeId, symbol: "*" } }) : null;
      detailPanel.setNote(absent ? `Not in today's bundle: ${absent}.` : null);
      return;
    }
    const absence = target.kind === "file" ? historyControl.absence({ kind: "pin", pin: { nodeId: target.nodeId, symbol: "*" } })
      : target.kind === "directory" ? historyControl.absence({ kind: "directory", directory: target.directory })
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

  /** Evidence keeps the selected subject and pins; its discovery survives Close and its target stays outside the reader. */
  function openInspection(target: InspectionTarget): void {
    const validated = scrubSnapshot({ ...readUrlState(), inspection: target }, nodesById, bundledMarkdown, directory => historyControl.hasDirectory(directory)).inspection;
    if (!validated) return;
    historyControl.pause();
    state.inspection = validated;
    if (state.view === "map" && state.perspective === "3d" && validated.kind !== "bundled-doc" && !readingDialog()) {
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
    element.focus({ preventScroll: true });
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
    description?: { shown: boolean } | null
  ): void {
    // Fold others away and Unpin others stand beside the thing's own Pin, as an editor's Close Others stands beside Close
    // in the tab's menu; Wrap this group again beside them, an act on what holds the thing.
    const [pin, ...rest] = actionsForFile(node, symbol);
    itemMenu.show(anchor, [
      { label: symbol ? `Inspect ${symbol === INTERNAL_SYMBOL ? "Internals" : symbol}` : "Inspect " + node.name, run: () => focusSidebar(node, symbol) },
      pin,
      ...othersCommands({ kind: "pin", pin: { nodeId: node.id, symbol: symbol ?? "*" } }),
      ...wrapGroupCommand(node),
      ...rest,
      ...(description ? [{
        label: description.shown ? "Hide description" : "Show description",
        run: () => changeReading(node.id, symbol, !description.shown, "more")
      }] : []),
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

  /** A closed directory's joined counts pressed (the hub trial, 2026-12-03): its files joined to the pins shown, or no longer. */
  function toggleOpenConnected(directory: string): void {
    const next = new Set(state.openConnected ?? []);
    if (!next.delete(directory)) next.add(directory);
    state.openConnected = next;
    renderCurrentView();
    persistExploration();
  }

  function centreOnDirectory(directory: string): void {
    state.discovery = null;
    centredDirectory = directory;
    closeInspection(false);
    leavePath();
    const current = state.openDirectories ?? new Set<string>();
    state.openDirectories = addOpenedDirectory(current, directory);
    if (state.view !== "map" || state.selectedNode) changePerspective(state.perspective, null);
    else if (state.openDirectories !== current) renderCurrentView();
    frame?.sync();
    (state.perspective === "2d" ? localView : forceGraphView).focusDirectory(directory);
    persistExploration();
  }

  function showDirectoryActions(directory: string, anchor: { x: number; y: number }, onClose?: () => void): void {
    const opened = state.openDirectories?.has(directory) ?? false;
    itemMenu.show(anchor, [
      { label: "Inspect directory", run: () => openInspection({ kind: "directory", directory }) },
      { label: opened ? "Close directory" : "Open directory", run: () => opened ? closeRetainedDirectory(directory) : openRetainedDirectory(directory) },
      // An opened directory is a pin and keeps itself; a closed one has no pin of its own to keep, so it offers none.
      ...opened ? othersCommands({ kind: "directory", directory }) : [],
      { label: "Centre on directory", run: () => centreOnDirectory(directory) },
      {
        label: "Clear pins inside this directory",
        run: () => applyRetentionChange(clearRetainedDirectory(retentionState(), directory, retainedPath),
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

  /** All portable exploration state is projected from its application owner in one place. */
  function explorationSnapshot(): UrlStateSnapshot {
    const poppedDirectories = state.perspective === "3d" ? forceGraphView.poppedGroups() : undefined;
    const worldMap = (state.view === "world" || pathReference) && bundle.board ? worldMapView.urlState() : undefined;
    const surface = activeConnectionSurface();
    const connShown = isShowConnectionsEnabled(state.showConnections, surface);
    const connOverride = state.view === "map" && connShown !== defaultShowConnections(surface) ? connShown : undefined;
    return {
      view: state.view,
      perspective: state.perspective,
      spatialLayout: state.spatialLayout,
      ...(state.perspective === "2d" ? { localLayout: localView.getEffectiveLayout() } : {}),
      ...(connOverride !== undefined ? { showConnections: connOverride } : {}),
      ...(worldMap ? { worldMap } : {}),
      ...(pathReference ? { reference: pathReference } : {}),
      ...(chosenHop() ? { pathStep } : {}),
      selectedNodeId: state.selectedNode?.id ?? null,
      pinSet: state.pins ?? EMPTY_PIN_SET,
      openDirectories: state.openDirectories ?? new Set(),
      ...(poppedDirectories && poppedDirectories.size > 0 ? { poppedDirectories } : {}),
      ...(state.connectedGroup && canExpandConnected(state) ? { connectedGroup: true } : {}),
      ...(state.openConnected?.size ? { openConnected: state.openConnected } : {}),
      retentionOrder: state.retentionOrder,
      filters: state.filters,
      layout: layoutSettingsOf(state.tuning),
      destination: state.destination ?? null,
      reachFrom: state.reachFrom ?? null,
      commit: state.historyCommit ?? null,
      authors: state.showAuthors ?? false,
      inspection: state.inspection,
      ...(state.showDescriptions === false ? { descriptions: false } : {}),
      reading: state.reading,
      expandedCards,
      discovery: state.discovery ?? null
    };
  }

  /** Keep independent branches and explicitly open evidence in the portable snapshot. */
  function persistExploration(leavingPath = false): void {
    if (lifecycle.signal.aborted) return;
    if (leavingPath) leavePath();
    if (state.connectedGroup && !canExpandConnected(state)) state.connectedGroup = false;
    syncPerspectiveControls();
    syncInspectionActions();
    schedulePersistNav();
    try {
      writeUrlState(explorationSnapshot());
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
    // History and navigation can interrupt an animated perspective change.
    if (changingPerspective && (state.view !== "map" || state.perspective !== transitionDestination)) {
      perspectiveEpoch++;
      releasePerspectiveCover(); cancelPerspectiveAnimation(); cancelPerspectiveCapture();
      changingPerspective = false; pendingPerspective = null; transitionDestination = null;
      syncPerspectiveControls();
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
    if (reason === "change") localView.render();
    if (state.view === "sources") {
      if (viewBehindSources === "world") worldMapView.render();
      else if (graphData.nodes.length > 0 && state.perspective === "2d") localView.show();
      doRenderSourcesView();
      positionSourcesOverlay();
      return;
    }
    if (state.view === "world") {
      worldMapView.render();
      return;
    }
    if (graphData.nodes.length === 0) {
      return;
    }
    if (state.perspective === "2d") localView.show();
    else forceGraphView.render();
    if (reason === "change" && state.perspective === "3d" && chosenHop()) {
      const requested = pathStep;
      void forceGraphView.whenReady().then(() => {
        if (pathStep === requested && chosenHop() && state.perspective === "3d") framePathHop();
      });
    }
    syncPerspectiveControls();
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
      onLocalVisit: search => {
        closeKnowledgeCenter(false, { navigate: false });
        void applySnapshotState(DEFAULT_SNAPSHOT, parseNavigation(search), false, { persistToUrl: true });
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
      // The scanning page filled this Explorer from a scan of its own: its sources panel names no command.
      scannedInPage,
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
  const gamepad = createGamepadController({
    isActive: () => state.view === "map",
    onLeftStick: (x, y, dtSec) => {
      if (state.perspective === "2d") {
        localView.panBy(-x * 780 * dtSec, -y * 780 * dtSec);
      } else if (state.perspective === "3d") {
        forceGraphView.orbitBy(x * 2.1 * dtSec, y * 1.6 * dtSec);
      }
    },
    onRightStick: (x, y, dtSec) => {
      if (state.perspective === "2d") {
        if (Math.abs(y) > 0) localView.zoomByFactor(Math.exp(-y * 1.4 * dtSec));
        if (Math.abs(x) > 0) localView.panBy(-x * 420 * dtSec, 0);
      } else if (state.perspective === "3d") {
        if (Math.abs(y) > 0) forceGraphView.dollyBy(y * 720 * dtSec);
        if (Math.abs(x) > 0) forceGraphView.panBy(-x * 480 * dtSec, 0);
      }
    },
    onStepShoulder: delta => {
      if (activePathHops.length > 0) {
        stepActivePath(delta);
      } else if (historyControl.isOpen()) {
        const btn = document.querySelector<HTMLButtonElement>(
          delta < 0 ? ".history-scrubber button[aria-label*='Previous']" : ".history-scrubber button[aria-label*='Next']"
        );
        btn?.click();
      }
    },
    onDpad: (dx, dy) => {
      if (activePathHops.length > 0 && dx !== 0) {
        stepActivePath(dx > 0 ? 1 : -1);
      } else if (state.perspective === "2d") {
        localView.panBy(-dx * 160, -dy * 160);
      } else if (state.perspective === "3d") {
        forceGraphView.orbitBy(dx * 0.2, dy * 0.2);
      }
    },
    onPrimary: () => {
      const focused = document.activeElement;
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
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    },
    onFit: () => {
      if (state.perspective === "2d") localView.fitWhole();
      else if (state.perspective === "3d") forceGraphView.fit();
    }
  });

  return (): void => {
    gamepad.dispose();
    lifecycle.abort();
    clearTimeout(lossTimer);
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
