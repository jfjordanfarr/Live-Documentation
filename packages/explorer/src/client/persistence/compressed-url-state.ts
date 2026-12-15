/**
 * Portable exploration state for the Local Map.
 *
 * Encodes the full view state (view, node selection, pins, opened
 * directories, open evidence, the path's destination, perspective, filters) into a single
 * `?s=` query parameter using lz-string compression.
 *
 * **Forward-compatibility contract:**
 * - Every serialized payload contains a `v` (version) field.
 * - Deserialization always checks `v` and applies migrations from older versions.
 * - New fields added in future versions MUST have defaults so older payloads
 *   deserialize without error.
 * - Field keys are deliberately short (1-3 chars) to minimize compressed size,
 *   but each is documented in {@link CompressedPayload}.
 *
 * @module compressed-url-state
 */

import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";

import { filePathOf } from "../graph-helpers";
import { readLayoutSettings, type LayoutSettings } from "../layout-presets";
import { readReadingChoices, scrubReadingChoices, type ReadingChoice } from "../reading-state";
import { defaultShowConnections, type ConnectionSurface, type DirectoryLayout, type DiscoveryTarget, type InspectionTarget, type LocalMapPerspective, type PathDestination, type SpatialLayout, type ViewName } from "../types";
import type { StoredExpansionLevel } from "../views/localView/unconnected-symbols";
import type { PinSet } from "../views/pin-state";
import { serializePins, deserializePins, EMPTY_PIN_SET, INTERNAL_SYMBOL } from "../views/pin-state";
import { reconcileRetained } from "../views/retained-state";
import { commitUrl } from "./history";
import { getDefaultFilters } from "./local-storage";
import { readPerspective, readSpatialLayout, readView } from "./navigation";
import { mergeExplorerSearchParams, readLocationParam } from "./view-code";

// ─── Current Payload Version ───────────────────────────────────────

/**
 * Bump when the payload shape changes in a backward-incompatible way. Version 3 (2026-10-16) changed what an omitted
 * `f` means: before it, both filters shown; from it, the default filters.
 */
const CURRENT_VERSION = 3;

// ─── Payload Shape ─────────────────────────────────────────────────

/** What a World Map link can pin on the board. */
export type WorldPinKind = "piece" | "road" | "token" | "door" | "region" | "crossing";

/** A pinned target on the World Map, carried in shared links. */
export interface WorldPinTarget {
  kind: WorldPinKind;
  id: string;
}

/** World Map exploration state carried in `?s=` links: active pinned target, earlier hop trail, Built on toggle, and resting connection visibility. */
export interface WorldMapUrlState {
  pinned?: WorldPinTarget | null;
  /** Earlier retained pins in the hop-by-hop trail (oldest first, excluding active `pinned`). */
  pins?: readonly WorldPinTarget[];
  under?: boolean;
  /** Whether resting board connections are shown (`true` default); omitted when matching default. */
  connections?: boolean;
}

const WORLD_PIN_KINDS: ReadonlySet<string> = new Set(["piece", "road", "token", "door", "region", "crossing"]);

/**
 * The JSON structure compressed into the `?s=` parameter.
 *
 * All fields except `v` are optional — omitted fields use defaults.
 * Key naming convention: single-letter or short abbreviation to
 * minimize serialized size while remaining readable in code.
 */
export interface CompressedPayload {
  /** Schema version. Always present. */
  v: number;
  /** View name. Version 1 also used the retired view names. */
  w?: string;
  /** Local Map representation, independent of the navigable view. */
  q?: LocalMapPerspective;
  /** Selected node ID. */
  n?: string;
  /** Explicitly open evidence: file `n` (symbol `s`), bundled Markdown `m` (section `a`), or directory `d`. */
  i?: ({ n: string; s?: string } | { m: string; a?: string } | { d: string }) & { r?: boolean };
  /** The last discovered file or directory, independent of whether its reader is open. */
  g?: { n: string } | { d: string };
  /** Pin entries (compact: `{ n, s, h? }[]`). */
  p?: Array<{ n: string; s: string; h?: number }>;
  /** Version 1 Membrane Map directories; read only for migration. */
  e?: string[];
  /** Version 1 camera; no longer written. */
  t?: [number, number, number];
  /**
   * Filters: [showCode, showTests, showAssets, showDocs, showUnsupported] as 0/1 bits in Display sidebar order.
   * Omitted when all five are ticked (`true`), matching {@link DEFAULT_SNAPSHOT}.
   */
  f?: [number, number, number, number, number];
  /** Version 1 expanded cards; no longer written. */
  c?: string[];
  /** The directories opened in the Local Map (2026-10-08). */
  d?: string[];
  /** Oldest-first retained-item identities, interleaving file/symbol pins and directory openings. */
  o?: string[];
  /**
   * The 3D Local Map's layout; omitted for Flow, the connectivity layout (2026-10-14, called Connections until
   * 2026-12-04). Omission keeps that meaning although Structure is a fresh page's default since 2026-12-04, since every
   * link written before then omits it for Flow; a link to Structure says so.
   */
  y?: SpatialLayout;
  /** Whole connected groups from the subjects of a 3D Flow map. */
  cg?: true;
  /** The 2D Local Map's active layout (`"structure"` or `"flow"`); omitted by older links, which fall back to the recipient's preference. */
  z?: DirectoryLayout;
  /** Shared packing and spatial encoding settings, including advanced edits. */
  l?: LayoutSettings;
  /** The end of the path asked for (2026-10-14): a file `n` with perhaps one symbol `s`, or a directory `d`. The start is the newest pin. */
  x?: { n: string; s?: string } | { d: string };
  /** Identity of the specific reference requested between the two path endpoints. */
  ref?: string;
  /** The step chosen on a path, in the order asked. Check its file and row on reopening. */
  j?: { i: number; n: string; s?: string };
  /** What the Knowledge Center panel walks from in place of the entry points (2026-10-15): a file `n` or a directory `d`. */
  a?: { n: string; s?: string } | { d: string };
  /** The commit of the history the 3D Local Map shows (2026-10-18); omitted for today. */
  h?: string;
  /** Whether the history's step panel names each commit's author (the plan's C8); omitted when it does not. */
  b?: boolean;
  /** Deliberate reading choices, independent of pins: file, optional exact symbol, open/folded. Hover is never stored. */
  u?: ReadingChoice[];
  /** Symbol rows explicitly revealed on 2D cards, independent of descriptions and layout settings. */
  r?: Array<[string, StoredExpansionLevel]>;
  /** Whether inline card descriptions are shown by default (2026-12-10); omitted when shown (`true`), `false` when folded globally. */
  D?: false;
  /** Explicit resting connection visibility (`Show Connections`, 2026-12-15) for the link's active surface; omitted when matching surface default. */
  sc?: boolean;
  /** Directories whose 3D bubbles are popped open (2026-12-01); omitted when none. */
  k?: string[];
  /** Directories whose files joined to a pin the person asked to see, a closed directory's counts pressed (the hub trial, 2026-12-03); omitted when none. */
  m?: string[];
  /** World Map state (2026-12-10, updated 2026-12-15): active pinned target (`p`), earlier hop trail (`ps`), Built on layer (`u`), and resting connection visibility (`c`). */
  wm?: {
    p?: { k: WorldPinKind; i: string };
    ps?: Array<{ k: WorldPinKind; i: string }>;
    u?: true;
    c?: boolean;
  };
}

// ─── Snapshot (typed application-level state) ──────────────────────

/**
 * Application-level state snapshot that maps 1:1 with the URL.
 * This is what the controller produces and consumes; the
 * {@link CompressedPayload} is the wire format.
 */
export interface UrlStateSnapshot {
  view: ViewName;
  perspective: LocalMapPerspective;
  /** The 3D Local Map's layout, remembered and shared like the perspective. */
  spatialLayout: SpatialLayout;
  connectedGroup?: boolean;
  /** The 2D Local Map's active layout (`"structure"` or `"flow"`), carried by shared links; absent on older links. */
  localLayout?: DirectoryLayout;
  selectedNodeId: string | null;
  /** The reader is closed when absent, including in links written before this field existed. */
  inspection?: InspectionTarget | null;
  discovery?: DiscoveryTarget | null;
  pinSet: PinSet;
  /** The directories opened in the Local Map; folder navigation is a history step, while pin edits remain within it. */
  openDirectories: ReadonlySet<string>;
  retentionOrder?: readonly string[];
  filters: { showCode?: boolean; showTests: boolean; showAssets: boolean; showDocs?: boolean; showUnsupported?: boolean };
  /** Absent on older links; those retain the viewer's existing preferences. */
  layout?: LayoutSettings;
  /** The end of the path asked for, drawn from the newest pin; null when no path is asked. */
  destination: PathDestination | null;
  /** Only a lookup key. Never display it as evidence. */
  reference?: string;
  /** Absent on arrival. An explicit step moves the camera without replacing the selected subject or pins. */
  pathStep?: { index: number; nodeId: string; symbol?: string };
  /** The file or directory the Knowledge Center panel walks from in place of the entry points; null for the entry points. */
  reachFrom: PathDestination | null;
  /** The commit of the history the 3D Local Map shows; null for today (2026-10-18). */
  commit: string | null;
  /** Whether the history's step panel names each commit's author. */
  authors: boolean;
  /** Explicit on-map reading choices; absent on older addresses. */
  reading?: readonly ReadingChoice[];
  /** A card starts folded unless the sender chose Connected or All. */
  expandedCards?: ReadonlyMap<string, StoredExpansionLevel>;
  /** Whether inline card descriptions are shown by default (`true` when absent, `false` when folded globally). */
  descriptions?: boolean;
  /** Explicit resting connection visibility (`Show Connections`) for the link's active surface; absent when matching default. */
  showConnections?: boolean;
  /** Directories whose 3D bubbles are popped open; absent when none. */
  poppedDirectories?: ReadonlySet<string>;
  /** Directories whose joined files are shown, not the whole directory (the hub trial's Open Connected); absent when none. */
  openConnected?: ReadonlySet<string>;
  /** World Map exploration state (pinned piece/region/wire/door/crossing/token, Built on layer, Structure/Flow layout); also kept for a return from a selected reference. */
  worldMap?: WorldMapUrlState;
}

const COLD_FILTERS = getDefaultFilters();

/**
 * Default state for cold start (no URL parameter). Its filters are the cold start's own — all five Display
 * switches ticked (`true`) — so a link that omits `f` shows what a fresh page shows.
 */
export const DEFAULT_SNAPSHOT: UrlStateSnapshot = {
  view: "map",
  perspective: "2d",
  // The address's meaning of an omitted layout (`y`), not a fresh page's default: see `y`.
  spatialLayout: "flow",
  selectedNodeId: null,
  inspection: null,
  pinSet: EMPTY_PIN_SET,
  openDirectories: new Set(),
  filters: {
    showCode: COLD_FILTERS.showCode ?? true,
    showTests: COLD_FILTERS.showTests,
    showAssets: COLD_FILTERS.showAssets,
    showDocs: COLD_FILTERS.showDocs,
    showUnsupported: COLD_FILTERS.showUnsupported ?? true
  },
  destination: null,
  reachFrom: null,
  commit: null,
  authors: false
};

// ─── Pure Functions (testable) ─────────────────────────────────────

/**
 * Convert a snapshot into a compact JSON payload.
 * Omits fields that match defaults to keep the output small.
 */
export function snapshotToPayload(snapshot: UrlStateSnapshot): CompressedPayload {
  const payload: CompressedPayload = { v: CURRENT_VERSION };
  const layout = readLayoutSettings(snapshot.layout);
  if (layout) payload.l = layout;
  if (snapshot.retentionOrder?.length) {
    payload.o = [...reconcileRetained({
      pins: snapshot.pinSet,
      openDirectories: snapshot.openDirectories,
      retentionOrder: snapshot.retentionOrder
    }).retentionOrder!];
  }

  if (snapshot.view !== DEFAULT_SNAPSHOT.view) {
    payload.w = snapshot.view;
  }
  if (snapshot.perspective !== DEFAULT_SNAPSHOT.perspective) payload.q = snapshot.perspective;
  if (snapshot.connectedGroup && snapshot.view === "map" && snapshot.perspective === "3d" && snapshot.spatialLayout === "flow") payload.cg = true;
  if (snapshot.spatialLayout !== DEFAULT_SNAPSHOT.spatialLayout) payload.y = snapshot.spatialLayout;
  if (snapshot.localLayout === "structure" || snapshot.localLayout === "flow") payload.z = snapshot.localLayout;
  if (snapshot.selectedNodeId) {
    payload.n = snapshot.selectedNodeId;
  }
  if (snapshot.inspection?.kind === "file") payload.i = {
    n: snapshot.inspection.nodeId,
    ...(snapshot.inspection.symbol ? { s: snapshot.inspection.symbol } : {})
  };
  else if (snapshot.inspection?.kind === "bundled-doc") payload.i = snapshot.inspection.fragment
    ? { m: snapshot.inspection.path, a: snapshot.inspection.fragment } : { m: snapshot.inspection.path };
  else if (snapshot.inspection?.kind === "directory") payload.i = { d: snapshot.inspection.directory };
  if (payload.i && snapshot.inspection?.presentation === "reading") payload.i.r = true;
  if (snapshot.discovery?.kind === "file") payload.g = { n: snapshot.discovery.nodeId };
  else if (snapshot.discovery?.kind === "directory") payload.g = { d: snapshot.discovery.directory };
  if (snapshot.pinSet.entries.length > 0) {
    payload.p = serializePins(snapshot.pinSet);
  }
  if (snapshot.openDirectories.size > 0) {
    payload.d = [...snapshot.openDirectories].sort();
  }
  const showCode = snapshot.filters.showCode !== false;
  const showTests = snapshot.filters.showTests;
  const showAssets = snapshot.filters.showAssets;
  const showDocs = snapshot.filters.showDocs !== false;
  const showUnsupported = snapshot.filters.showUnsupported !== false;
  if (!showCode || !showTests || !showAssets || !showDocs || !showUnsupported) {
    payload.f = [
      showCode ? 1 : 0,
      showTests ? 1 : 0,
      showAssets ? 1 : 0,
      showDocs ? 1 : 0,
      showUnsupported ? 1 : 0
    ];
  }
  const destination = writeDestination(snapshot.destination);
  if (destination) payload.x = destination;
  if (snapshot.reference) payload.ref = snapshot.reference;
  const step = snapshot.pathStep;
  if (step && destination) payload.j = { i: step.index, n: step.nodeId, ...(step.symbol ? { s: step.symbol } : {}) };
  const reachFrom = writeDestination(snapshot.reachFrom);
  if (reachFrom) payload.a = reachFrom;
  if (snapshot.commit) payload.h = snapshot.commit;
  if (snapshot.authors) payload.b = true;
  if (snapshot.reading?.length) payload.u = readReadingChoices(snapshot.reading);
  if (snapshot.expandedCards?.size) payload.r = [...snapshot.expandedCards].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  if (snapshot.descriptions === false) payload.D = false;
  const surface = activeConnectionSurfaceOf(snapshot);
  if (typeof snapshot.showConnections === "boolean" && surface && snapshot.showConnections !== defaultShowConnections(surface)) {
    payload.sc = snapshot.showConnections;
  }
  if (snapshot.poppedDirectories && snapshot.poppedDirectories.size > 0) {
    payload.k = [...snapshot.poppedDirectories].sort();
  }
  if (snapshot.openConnected && snapshot.openConnected.size > 0) payload.m = [...snapshot.openConnected].sort();
  const wm = writeWorldMap(snapshot.worldMap);
  if (wm) payload.wm = wm;

  return payload;
}

/** Determine the active connection-visibility surface of a snapshot, or null for non-map views (Knowledge Center). */
export function activeConnectionSurfaceOf(snapshot: Pick<UrlStateSnapshot, "view" | "perspective" | "spatialLayout" | "localLayout" | "pinSet" | "openDirectories" | "selectedNodeId" | "destination">): ConnectionSurface | null {
  if (snapshot.view === "world") return "world";
  if (snapshot.view !== "map") return null;
  if (snapshot.perspective === "3d") return snapshot.spatialLayout === "structure" ? "3d-structure" : "3d-flow";
  const effective2D: DirectoryLayout = snapshot.destination
    ? "flow"
    : snapshot.localLayout ?? (snapshot.openDirectories.size === 0 && (snapshot.pinSet.entries.length > 0 || snapshot.selectedNodeId !== null) ? "flow" : "structure");
  return effective2D === "flow" ? "2d-flow" : "2d-structure";
}

/** Compact World Map state as the payload carries it; undefined when nothing is set. */
function writeWorldMap(worldMap: WorldMapUrlState | undefined): CompressedPayload["wm"] | undefined {
  if (!worldMap) return undefined;
  const out: NonNullable<CompressedPayload["wm"]> = {};
  if (worldMap.pinned && WORLD_PIN_KINDS.has(worldMap.pinned.kind) && typeof worldMap.pinned.id === "string" && worldMap.pinned.id) {
    out.p = { k: worldMap.pinned.kind, i: worldMap.pinned.id };
  }
  if (worldMap.pins && worldMap.pins.length > 0) {
    const validTrail = worldMap.pins
      .filter(entry => WORLD_PIN_KINDS.has(entry.kind) && typeof entry.id === "string" && entry.id.length > 0)
      .filter(entry => !out.p || entry.kind !== out.p.k || entry.id !== out.p.i)
      .map(entry => ({ k: entry.kind, i: entry.id }));
    if (validTrail.length > 0) out.ps = validTrail;
  }
  if (worldMap.under === true) out.u = true;
  if (typeof worldMap.connections === "boolean" && worldMap.connections !== defaultShowConnections("world")) {
    out.c = worldMap.connections;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** A file, a file's symbol or a directory as the payload carries it; nothing for none. */
function writeDestination(destination: PathDestination | null): CompressedPayload["x"] | undefined {
  if (destination?.kind === "file") return destination.symbol ? { n: destination.nodeId, s: destination.symbol } : { n: destination.nodeId };
  if (destination?.kind === "directory") return { d: destination.directory };
  return undefined;
}

/**
 * Convert a compact JSON payload back into a typed snapshot.
 * Applies version migrations and defaults for missing fields.
 */
export function payloadToSnapshot(payload: CompressedPayload): UrlStateSnapshot {
  // Version 1 defaulted to the retired Membrane Map and stored ancestor expansion chains.
  if (!payload || typeof payload.v !== "number" || payload.v < 1 || payload.v > CURRENT_VERSION) {
    return { ...DEFAULT_SNAPSHOT };
  }

  const view = readView(payload.w);
  const perspective = readPerspective(payload.q, payload.w);
  const spatialLayout = readSpatialLayout(payload.y);
  const localLayout = readDirectoryLayout(payload.z);
  const selectedNodeId = payload.n ?? null;
  const pinSet = payload.p ? deserializePins(payload.p) : EMPTY_PIN_SET;
  const legacyDirectories = payload.v === 1 && (!payload.w || payload.w === "membrane" || payload.w === "circuit")
    ? (payload.e ?? []).filter((dir, _, all) => !all.some(other => other !== dir && other.startsWith(`${dir}/`))) : [];
  const openDirectories = new Set([...(payload.d ?? []), ...legacyDirectories].filter((entry): entry is string => typeof entry === "string"));
  const filters: UrlStateSnapshot["filters"] = Array.isArray(payload.f) && payload.f.length === 5
    ? {
        showCode: payload.f[0] !== 0,
        showTests: payload.f[1] !== 0,
        showAssets: payload.f[2] !== 0,
        showDocs: payload.f[3] !== 0,
        showUnsupported: payload.f[4] !== 0
      }
    : { ...DEFAULT_SNAPSHOT.filters };
  const retentionOrder = Array.isArray(payload.o)
    ? payload.o.filter((key): key is string => typeof key === "string") : undefined;

  const layout = readLayoutSettings(payload.l);
  const discovered = readInspection(payload.g);
  const discovery: DiscoveryTarget | null = discovered?.kind === "file" ? { kind: "file", nodeId: discovered.nodeId }
    : discovered?.kind === "directory" ? discovered : null;
  const poppedList = Array.isArray(payload.k)
    ? payload.k.filter((entry): entry is string => typeof entry === "string") : [];
  const poppedDirectories = poppedList.length > 0 ? new Set(poppedList) : undefined;
  const connectedList = Array.isArray(payload.m) ? payload.m.filter((entry): entry is string => typeof entry === "string") : [];
  const expandedCards = new Map<string, StoredExpansionLevel>();
  if (Array.isArray(payload.r)) for (const entry of payload.r) {
    if (!Array.isArray(entry) || entry.length !== 2) continue;
    const [id, level] = entry;
    if (typeof id === "string" && id && (level === "connected" || level === "all")) expandedCards.set(id, level);
  }
  const worldMap = readWorldMap(payload.wm);
  const step = payload.j;
  const pathStep = step && Number.isSafeInteger(step.i) && step.i >= 0 && typeof step.n === "string" && step.n
    && (step.s === undefined || typeof step.s === "string")
    ? { index: step.i, nodeId: step.n, ...(step.s ? { symbol: step.s } : {}) } : undefined;
  return {
    ...(payload.cg === true && view === "map" && perspective === "3d" && spatialLayout === "flow" ? { connectedGroup: true } : {}),
    ...(connectedList.length > 0 ? { openConnected: new Set(connectedList) } : {}),
    ...(worldMap ? { worldMap } : {}),
    view, perspective, spatialLayout, selectedNodeId, inspection: readInspection(payload.i), pinSet, openDirectories, filters,
    ...(localLayout ? { localLayout } : {}),
    ...(retentionOrder ? { retentionOrder } : {}),
    ...(layout ? { layout } : {}),
    ...(discovery ? { discovery } : {}),
    ...(payload.u !== undefined ? { reading: readReadingChoices(payload.u) } : {}),
    ...(expandedCards.size ? { expandedCards } : {}),
    ...(payload.D === false ? { descriptions: false } : {}),
    ...(typeof payload.sc === "boolean" ? { showConnections: payload.sc } : {}),
    ...(poppedDirectories ? { poppedDirectories } : {}),
    destination: readDestination(payload.x),
    ...(pathStep && payload.x ? { pathStep } : {}),
    ...(typeof payload.ref === "string" && payload.ref ? { reference: payload.ref } : {}),
    reachFrom: readDestination(payload.a),
    commit: typeof payload.h === "string" && payload.h.trim() ? payload.h.trim() : null,
    authors: payload.b === true
  };
}

function readDirectoryLayout(value: unknown): DirectoryLayout | undefined {
  if (value === "grid") return "structure";
  return value === "structure" || value === "flow" ? value : undefined;
}

/** Read and validate World Map state from a payload; malformed or empty objects yield undefined. */
function readWorldMap(value: unknown): WorldMapUrlState | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const out: WorldMapUrlState = {};
  if (raw.p && typeof raw.p === "object" && !Array.isArray(raw.p)) {
    const pin = raw.p as Record<string, unknown>;
    if (typeof pin.k === "string" && WORLD_PIN_KINDS.has(pin.k) && typeof pin.i === "string" && pin.i.length > 0) {
      out.pinned = { kind: pin.k as WorldPinKind, id: pin.i };
    }
  }
  if (Array.isArray(raw.ps)) {
    const trail: WorldPinTarget[] = [];
    for (const entry of raw.ps) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const item = entry as Record<string, unknown>;
      if (typeof item.k === "string" && WORLD_PIN_KINDS.has(item.k) && typeof item.i === "string" && item.i.length > 0) {
        trail.push({ kind: item.k as WorldPinKind, id: item.i });
      }
    }
    if (trail.length > 0) {
      if (out.pinned && !trail.some(item => item.kind === out.pinned!.kind && item.id === out.pinned!.id)) {
        trail.push(out.pinned);
      }
      out.pins = trail;
    }
  }
  if (raw.u === true) out.under = true;
  if (typeof raw.c === "boolean") out.connections = raw.c;
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Choose the 2D Local Map layout (`"structure"` or `"flow"`) when opening a URL snapshot:
 * 1. Respect an explicit `localLayout` (`z`) carried by a shared link — including when files are pinned.
 * 2. Respect a legacy Tuning `layout.localMap.directoryLayout` carried by a link.
 * 3. Otherwise fall back to the link recipient's explicitly saved layout preference when present.
 * 4. Return `null` when neither the link nor the recipient saved an explicit preference (letting the
 *    view apply its cold-start rule: Structure for opened directories, Flow for pinned-file-only arrivals).
 */
export function resolveSharedLocalLayout(
  snapshot: Pick<UrlStateSnapshot, "localLayout" | "layout">,
  recipientLayout?: DirectoryLayout
): DirectoryLayout | null {
  if (snapshot.localLayout === "structure" || snapshot.localLayout === "flow") return snapshot.localLayout;
  const legacy = snapshot.layout?.localMap?.directoryLayout;
  if (legacy === "structure" || legacy === "flow") return legacy;
  if (recipientLayout === "structure" || recipientLayout === "flow") return recipientLayout;
  return null;
}

/** Read only a declared reader target; malformed or older payloads leave the reader closed. */
function readInspection(value: unknown): InspectionTarget | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const target = value as Record<string, unknown>;
  // A target has one identity. Ambiguous payloads must not silently select a different kind of evidence.
  if (["n", "m", "d"].filter(key => Object.hasOwn(target, key)).length !== 1) return null;
  if (Object.hasOwn(target, "n") && typeof target.n === "string" && target.n) return {
    kind: "file", nodeId: target.n,
    ...(typeof target.s === "string" && target.s ? { symbol: target.s } : {}),
    ...(target.r === true ? { presentation: "reading" as const } : {})
  };
  if (Object.hasOwn(target, "m") && typeof target.m === "string" && target.m) return {
    kind: "bundled-doc", path: target.m,
    ...(typeof target.a === "string" && target.a ? { fragment: target.a } : {}),
    ...(target.r === true ? { presentation: "reading" as const } : {})
  };
  if (Object.hasOwn(target, "d") && typeof target.d === "string") return {
    kind: "directory", directory: target.d, ...(target.r === true ? { presentation: "reading" as const } : {})
  };
  return null;
}

/** The destination a payload names, or null when it names none or names it badly. */
function readDestination(value: CompressedPayload["x"]): PathDestination | null {
  if (!value || typeof value !== "object") return null;
  if ("d" in value && typeof value.d === "string") return { kind: "directory", directory: value.d };
  if ("n" in value && typeof value.n === "string") {
    return typeof value.s === "string" && value.s ? { kind: "file", nodeId: value.n, symbol: value.s } : { kind: "file", nodeId: value.n };
  }
  return null;
}

/**
 * Compress a snapshot into a URL-safe string.
 */
export function compressSnapshot(snapshot: UrlStateSnapshot): string {
  const payload = snapshotToPayload(snapshot);
  return compressToEncodedURIComponent(JSON.stringify(payload));
}

/**
 * Decompress a URL-safe string back into a snapshot.
 * Returns the default snapshot if decompression or parsing fails.
 */
export function decompressSnapshot(compressed: string): UrlStateSnapshot {
  try {
    const json = decompressFromEncodedURIComponent(compressed);
    if (!json) return { ...DEFAULT_SNAPSHOT };
    const payload = JSON.parse(json) as CompressedPayload;
    return payloadToSnapshot(payload);
  } catch {
    return { ...DEFAULT_SNAPSHOT };
  }
}

// ─── Stale State Scrubbing ─────────────────────────────────────────

/**
 * Scrub a snapshot against the live node set, dropping references to
 * nodes/directories that no longer exist. This prevents stale shared
 * URLs from producing empty treemaps, zombie pins, or orphan cards.
 *
 * Pure function — returns a new snapshot; does not mutate the input.
 */
export function scrubSnapshot(
  snapshot: UrlStateSnapshot,
  nodesById: ReadonlyMap<string, unknown>,
  bundledMarkdown?: Readonly<Record<string, string>>,
  historicalDirectory?: (directory: string) => boolean,
): UrlStateSnapshot {
  const nodeIds = [...nodesById.keys()];
  const nodePaths = nodeIds.map(filePathOf);

  // Opened directories: keep only those with a live node (file or document) under them
  const openDirectories = new Set<string>();
  for (const dir of snapshot.openDirectories) {
    const prefix = dir === "" ? "" : dir.endsWith("/") ? dir : dir + "/";
    if (nodePaths.some(p => p.startsWith(prefix)) || historicalDirectory?.(dir)) openDirectories.add(dir);
  }

  // Popped 3D bubbles: keep only directories with a live node under them
  let poppedDirectories: Set<string> | undefined;
  if (snapshot.poppedDirectories !== undefined) {
    poppedDirectories = new Set<string>();
    for (const dir of snapshot.poppedDirectories) {
      const prefix = dir === "" ? "" : dir.endsWith("/") ? dir : dir + "/";
      if (nodePaths.some(p => p.startsWith(prefix)) || historicalDirectory?.(dir)) poppedDirectories.add(dir);
    }
  }

  // Pins: keep only entries whose node still exists
  const validEntries = snapshot.pinSet.entries.filter(e => nodesById.has(e.nodeId));
  const pinSet: PinSet = validEntries.length === snapshot.pinSet.entries.length
    ? snapshot.pinSet
    : { entries: validEntries };

  // Selected node: clear if stale
  const selectedNodeId = snapshot.selectedNodeId && nodesById.has(snapshot.selectedNodeId)
    ? snapshot.selectedNodeId
    : null;

  let inspection: InspectionTarget | null = null;
  const target = snapshot.inspection;
  if (target?.kind === "file" && nodesById.has(target.nodeId)) {
    const symbols = (nodesById.get(target.nodeId) as { publicSymbols?: unknown } | undefined)?.publicSymbols;
    inspection = target.symbol && (target.symbol === INTERNAL_SYMBOL || Array.isArray(symbols) && symbols.includes(target.symbol))
      ? target : { kind: "file", nodeId: target.nodeId, ...(target.presentation === "reading" ? { presentation: "reading" } : {}) };
  } else if (target?.kind === "directory" && (destinationLives(target, nodesById, nodePaths) || historicalDirectory?.(target.directory))) {
    inspection = target;
  } else if (target?.kind === "bundled-doc" && bundledMarkdown && Object.hasOwn(bundledMarkdown, target.path)) {
    inspection = target;
  }

  // The destination and the panel's start: a file that still exists, or a directory with a live file under it
  const lives = (target: PathDestination): boolean => destinationLives(target, nodesById, nodePaths) || target.kind === "directory" && !!historicalDirectory?.(target.directory);
  const destination = snapshot.destination && lives(snapshot.destination) ? snapshot.destination : null;
  const reachFrom = snapshot.reachFrom && lives(snapshot.reachFrom) ? snapshot.reachFrom : null;
  const discovery = snapshot.discovery && lives(snapshot.discovery) ? snapshot.discovery : null;

  // Directories shown for their joined files: keep only those with a live node under them.
  const openConnected = new Set([...snapshot.openConnected ?? []].filter(dir => nodePaths.some(p => p.startsWith(dir === "" ? "" : `${dir}/`))));
  const { poppedDirectories: _droppedPopped, openConnected: _droppedConnected, expandedCards: requested, ...restSnapshot } = snapshot;
  const expandedCards = new Map([...requested ?? []].filter(([id]) => nodesById.has(id)));
  void _droppedPopped;
  void _droppedConnected;
  return {
    ...(openConnected.size ? { openConnected } : {}),
    ...(expandedCards.size ? { expandedCards } : {}),
    ...restSnapshot,
    openDirectories,
    pinSet,
    selectedNodeId,
    inspection,
    ...(snapshot.discovery !== undefined ? { discovery } : {}),
    ...(snapshot.reading !== undefined ? { reading: scrubReadingChoices(snapshot.reading, nodesById) } : {}),
    ...(poppedDirectories?.size ? { poppedDirectories } : {}),
    destination,
    reachFrom,
    ...(snapshot.retentionOrder ? {
      retentionOrder: reconcileRetained({ pins: pinSet, openDirectories, retentionOrder: snapshot.retentionOrder }).retentionOrder
    } : {})
  };
}

/** Whether a destination still names something in the bundle. */
function destinationLives(destination: PathDestination, nodesById: ReadonlyMap<string, unknown>, nodeIds: readonly string[]): boolean {
  if (destination.kind === "file") return nodesById.has(destination.nodeId);
  const prefix = destination.directory === "" ? "" : `${destination.directory}/`;
  return nodeIds.some(id => id.startsWith(prefix));
}

// ─── URL Integration ───────────────────────────────────────────────

const URL_PARAM = "s";

/**
 * Read the current URL and extract a state snapshot.
 * Checks `?s=` first, passively falls back to `#s=` when `?s=` is absent, and defaults cleanly otherwise.
 */
export function readUrlState(): UrlStateSnapshot {
  const compressed = readLocationParam(window.location, URL_PARAM);
  if (!compressed) return { ...DEFAULT_SNAPSHOT };
  return decompressSnapshot(compressed);
}

/**
 * Write a state snapshot into the URL without reloading the page; the history decides whether it is a new entry.
 * Preserves every foreign query parameter (such as `?data=` or host viewer params like `?csf=1&web=1`) while
 * updating only Explorer-owned keys.
 */
export function writeUrlState(snapshot: UrlStateSnapshot): void {
  const nextHref = mergeExplorerSearchParams(window.location.href, {
    [URL_PARAM]: compressSnapshot(snapshot),
    view: null,
    mode: null,
    layout: null,
    node: null,
    dir: null
  });
  const url = new URL(nextHref);
  const newUrl = url.search ? `${url.pathname}${url.search}` : url.pathname;
  commitUrl(newUrl);
}
