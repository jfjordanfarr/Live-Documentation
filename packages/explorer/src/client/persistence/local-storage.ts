/**
 * LocalStorage Persistence
 * 
 * Handles persisting and restoring UI state (filters, tuning) and navigation
 * state (view, node selection) across browser sessions.
 */

import { LAYOUT_PRESETS, readLayoutSettings, SEARCH_DEFAULTS } from "../layout-presets";
import { DEFAULT_PALETTE, isPaletteName } from "../palette";
import { readReadingChoices, type ReadingChoice } from "../reading-state";
import { ARRIVAL_WAITS, ARRIVALS, BACKING_MARKS, BEYOND_HOPS, CUT_COUNTED, DESCRIPTIONS_ZOOMED_OUT, DIRECTORY_LAYOUTS, DIRECTION_MARKS, FLOW_ANCESTORS, MAP_READS, MIRROR_TURNS, STRUCTURE_LINES, STRUCTURE_MEMBERS, UNCONNECTED_ROWS, WAY_DOWNS, WIRE_ANSWERS, FRAMINGS, STEPS, CHANGE_EMPHASES, HIDDEN_FILES_LOOKS, FRAME_CHOICES, HISTORY_GRANULARITIES, HUB_PINS, MARBLE_CHOICES, MOVE_CLOCKS, WHILE_MOVING, type ChangeEmphasis, type DiscoveryTarget, type HistoryAxis, type HistoryGranularity, type InspectionTarget, type LocalMapPerspective, type ExplorerFilters, type SpatialLayout, type SymbolOrder, type TuningConfig, type ViewName } from "../types";
import { ARRIVAL_REST_S } from "../views/localView/camera-intent";
import { DEFAULT_RETURN_COST } from "../views/localView/cycle-order";
import { readPerspective, readSpatialLayout, readView } from "./navigation";

// ─────────────────────────────────────────────────────────────────────────
// Persisted UI State (tuning + filters)
// ─────────────────────────────────────────────────────────────────────────

/** Tuning as saved: only the values that were read back, each merged over the defaults when the Explorer starts. */
type SavedTuning = { [K in keyof TuningConfig]?: Partial<TuningConfig[K]> };

/**
 * localStorage key for persisted UI state (filters + tuning). Version-suffixed to allow future migration. Version 2
 * (2026-10-22) holds only what differs from the defaults; version 1 held every setting as it stood, so that a changed
 * default never reached a returning viewer, and a version 1 entry cannot tell a choice from an old default. It is
 * removed unread ({@link RETIRED_UI_KEYS}).
 */
export const PERSISTED_UI_KEY = "live-docs-explorer:ui:v2";
/** Schema version tag embedded in persisted UI payloads for forward-compatible deserialisation. */
export const PERSISTED_UI_VERSION = 2 as const;
/** The keys of UI state that earlier versions wrote, removed when the state is read. */
const RETIRED_UI_KEYS: readonly string[] = ["live-docs-explorer:ui:v1"];

/** Shape of the versioned UI state written to localStorage under {@link PERSISTED_UI_KEY}. */
export type PersistedUi = {
  version: typeof PERSISTED_UI_VERSION;
  filters?: Partial<ExplorerFilters>;
  tuning?: SavedTuning;
};

/** Returns the factory-default filter set (code, tests, and unsupported visible; assets and documents, cited and citing, hidden). */
export const getDefaultFilters = (): ExplorerFilters => ({
  showCode: true,
  showTests: true,
  showAssets: false,
  showUnsupported: true,
  showRelatedDocs: false,
  showCitingDocs: false
});

/** Returns the factory-default tuning configuration for bezier curves and the local-map layout. */
export const getDefaultTuning = (): TuningConfig => ({
  bezier: {
    stubFactor: 0.8,
    stubMin: 8,
    stubMaxOffset: 40,
    verticalOffset: 0
  },
  localMap: {
    hoverDimSymbols: 0.5,
    hoverDimConnections: 0.1,
    selfLoopTaper: 0.5,
    laceReach: 18,
    laceCurl: 12,
    laceWidth: 2.5,
    collapseOnHover: false,
    collapseOnPin: true,
    symbolOrder: "layout",
    moveMs: 450,
    // A trial of 2026-11-30 for the owner's eye: on time is the move as it was.
    moveClock: MOVE_CLOCKS[0],
    holdStill: "click",
    cardText: "slot",
    zoomLooks: "three",
    directoryLayout: DIRECTORY_LAYOUTS[0],
    flowAncestors: FLOW_ANCESTORS[0],
    closedDirectory: "cells",
    closedShape: "tab",
    closedCells: "kind",
    // Cells under name since 2026-11-18, the first of its choices, so that a link's silence reads as the default.
    hiddenFiles: HIDDEN_FILES_LOOKS[0],
    arrival: ARRIVALS[0],
    arrivalWaits: ARRIVAL_WAITS[0],
    arrivalRest: ARRIVAL_REST_S,
    framing: FRAMINGS[0],
    step: STEPS[0],
    cutCounted: CUT_COUNTED[0],
    wireAnswers: WIRE_ANSWERS[0],
    directionMarks: DIRECTION_MARKS[0],
    wayDown: WAY_DOWNS[0],
    mirrorTurn: MIRROR_TURNS[0],
    unconnected: UNCONNECTED_ROWS[0],
    backingMarks: BACKING_MARKS[0],
    overviewFiles: "files",
    hubPins: HUB_PINS[0],
    descriptionsZoomedOut: DESCRIPTIONS_ZOOMED_OUT[0],
    slotLines: 2,
    textResistance: 1,
    controlResistance: 1,
    nameGrowth: 1,
    searchStarts: 32,
    searchPatience: 8,
    // Least Gain 0.1 and Starts Before The Picture 8 since the owner's decision of 2026-11-30, trials until then at none
    // and two. Saved Tuning holds only what differs from these defaults, so a viewer who never moved either lever gets
    // the new ones, and a value moved and saved is kept.
    searchLeastGain: SEARCH_DEFAULTS.searchLeastGain,
    rankingPull: 0,
    rankingTie: "fewest",
    returnCost: DEFAULT_RETURN_COST,
    orderSweeps: 4,
    orderSeed: null,
    orderStarts: SEARCH_DEFAULTS.orderStarts,
    crossingCost: 80,
    churnCost: 100,
    membraneNeck: 60,
    membranePadding: 12,
    cardMaxWidth: null,
    membraneDepth: null,
    ...LAYOUT_PRESETS.relaxed.localMap
  },
  // Hops Shown: zero since the owner's word of 2026-11-27 ("0 hops is SO MUCH BETTER! ... this should be the new
  // default"); one since 2026-11-07, two before that. Saved Tuning holds only what differs from these defaults, so a
  // viewer who never moved the lever lands at zero, and a saved or linked count other than zero is kept.
  forceGraph: { ...LAYOUT_PRESETS.relaxed.forceGraph, coupling: 1.6, nodeSize: 4, symbolScale: 1, linkWidth: 1.5, nodeZoomResistance: 0.3, wireZoomResistance: 0.9, gravity: 0.015, componentSeparation: 0.2, chargeRange: 0, approximation: 0.3, linkStrength: 0.3, updateEnergy: 1, tether: 0.02, settleHold: 0.02, citedByPull: 1, hops: 0, revealFrames: 60, nameAt: 12, groupWrappers: "skin", shellDepth: 2, beyondHops: BEYOND_HOPS[0], scanGrowth: "off", scanPace: "measured", structureLines: STRUCTURE_LINES[0], structureMembers: STRUCTURE_MEMBERS[0] },
  // The history's scrubber: steps laid out by date, linear time in which no month counts for more than another (the
  // owner, 2026-10-22), the ticks chosen by the number of steps, two steps a second when played, and, while the history
  // is shown, the files a step did not change dimmed so that the changed keep their own colour (Dim since 2026-11-15,
  // after the owner asked whether a changed file could keep its kind's colour; Glow, white, from 2026-10-31).
  history: { axis: "time", granularity: "auto", playRate: 2, changeEmphasis: "dim" },
  // Today's colours until a viewer chooses others (the colour pass, 2026-11-16), and no marbles until a viewer turns
  // them on (the marble trial, 2026-11-17; on was the default on 2026-11-18 and 19, off again since 2026-11-19, the
  // owner's "for immediate understandability of the system, Marbes Off is superior").
  appearance: { palette: DEFAULT_PALETTE, marbles: MARBLE_CHOICES[0], frame: FRAME_CHOICES[0], reads: MAP_READS[0], whileMoving: WHILE_MOVING[0] }
});

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
};

const getRecord = (obj: Record<string, unknown>, key: string): Record<string, unknown> | null => {
  const val = obj[key];
  return isRecord(val) ? val : null;
};

const readBoolean = (value: unknown): boolean | undefined => {
  return typeof value === "boolean" ? value : undefined;
};

const readSymbolOrder = (value: unknown): SymbolOrder | undefined =>
  value === "layout" || value === "alphabetical" || value === "appearance" ? value : undefined;

const readFiniteNumber = (value: unknown): number | undefined => {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
};

/** A number, or null for a dial set to none; anything else is not read. */
const readNullableNumber = (value: unknown): number | null | undefined =>
  value === null ? null : readFiniteNumber(value);

const readRankingTie = (value: unknown): "fewest" | "right" | "left" | undefined =>
  value === "fewest" || value === "right" || value === "left" ? value : undefined;

const readHoldStill = (value: unknown): "click" | "hover" | undefined =>
  value === "click" || value === "hover" ? value : undefined;

const readCardText = (value: unknown): "grow" | "slot" | undefined =>
  value === "grow" || value === "slot" ? value : undefined;

const readHistoryAxis = (value: unknown): HistoryAxis | undefined =>
  value === "steps" || value === "time" ? value : undefined;

const readHistoryGranularity = (value: unknown): HistoryGranularity | undefined =>
  HISTORY_GRANULARITIES.find(granularity => granularity === value);

/** A play rate is steps a second: finite and positive. */
const readPlayRate = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;

const readChangeEmphasis = (value: unknown): ChangeEmphasis | undefined =>
  CHANGE_EMPHASES.find(emphasis => emphasis === value);

/**
 * Reads and validates persisted UI state from localStorage.
 *
 * Returns `null` when no entry exists or the stored version does not match
 * {@link PERSISTED_UI_VERSION}. Stale/corrupt entries are removed, and so are
 * the entries of earlier versions.
 */
export const readPersistedUi = (): PersistedUi | null => {
  try {
    for (const retired of RETIRED_UI_KEYS) window.localStorage.removeItem(retired);
    const raw = window.localStorage.getItem(PERSISTED_UI_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      window.localStorage.removeItem(PERSISTED_UI_KEY);
      return null;
    }
    if (parsed.version !== PERSISTED_UI_VERSION) {
      window.localStorage.removeItem(PERSISTED_UI_KEY);
      return null;
    }

    const result: PersistedUi = { version: PERSISTED_UI_VERSION };

    const parsedFilters = getRecord(parsed, "filters");
    if (parsedFilters) {
      const showCode = readBoolean(parsedFilters.showCode);
      const showTests = readBoolean(parsedFilters.showTests);
      const showAssets = readBoolean(parsedFilters.showAssets);
      // Show Unsupported Files was saved as `showUnread` from 2026-12-03 until the rename of 2026-12-04, and is read under either name.
      const showUnsupported = readBoolean(parsedFilters.showUnsupported ?? parsedFilters.showUnread);
      const showRelatedDocs = readBoolean(parsedFilters.showRelatedDocs);
      const showCitingDocs = readBoolean(parsedFilters.showCitingDocs);
      result.filters = {
        ...(showCode !== undefined ? { showCode } : null),
        ...(showTests !== undefined ? { showTests } : null),
        ...(showAssets !== undefined ? { showAssets } : null),
        ...(showUnsupported !== undefined ? { showUnsupported } : null),
        ...(showRelatedDocs !== undefined ? { showRelatedDocs } : null),
        ...(showCitingDocs !== undefined ? { showCitingDocs } : null)
      };
    }

     
    const parsedTuning = getRecord(parsed, "tuning");
    if (parsedTuning) {
      const tuning: SavedTuning = {};

      const layout = readLayoutSettings(parsedTuning);
      if (layout?.forceGraph) tuning.forceGraph = layout.forceGraph;

      const bezierRaw = getRecord(parsedTuning, "bezier");
      if (bezierRaw) {
        const stubFactor = readFiniteNumber(bezierRaw.stubFactor);
        const stubMin = readFiniteNumber(bezierRaw.stubMin);
        const stubMaxOffset = readFiniteNumber(bezierRaw.stubMaxOffset);
        const verticalOffset = readFiniteNumber(bezierRaw.verticalOffset);
        tuning.bezier = {
          ...(stubFactor !== undefined ? { stubFactor } : null),
          ...(stubMin !== undefined ? { stubMin } : null),
          ...(stubMaxOffset !== undefined ? { stubMaxOffset } : null),
          ...(verticalOffset !== undefined ? { verticalOffset } : null)
        };
      }

      const localMapRaw = getRecord(parsedTuning, "localMap");
      if (localMapRaw) {
        const columnGap = readFiniteNumber(localMapRaw.columnGap);
        const hoverDimSymbols = readFiniteNumber(localMapRaw.hoverDimSymbols);
        const hoverDimConnections = readFiniteNumber(localMapRaw.hoverDimConnections);
        const selfLoopTaper = readFiniteNumber(localMapRaw.selfLoopTaper);
        const laceReach = readFiniteNumber(localMapRaw.laceReach);
        const laceCurl = readFiniteNumber(localMapRaw.laceCurl);
        const laceWidth = readFiniteNumber(localMapRaw.laceWidth);
        const collapseOnHover = readBoolean(localMapRaw.collapseOnHover);
        const collapseOnPin = readBoolean(localMapRaw.collapseOnPin);
        const symbolOrder = readSymbolOrder(localMapRaw.symbolOrder);
        const moveMs = readFiniteNumber(localMapRaw.moveMs);
        const holdStill = readHoldStill(localMapRaw.holdStill);
        const cardText = readCardText(localMapRaw.cardText);
        const slotLines = readFiniteNumber(localMapRaw.slotLines);
        const textResistance = readFiniteNumber(localMapRaw.textResistance);
        const controlResistance = readFiniteNumber(localMapRaw.controlResistance);
        const nameGrowth = readFiniteNumber(localMapRaw.nameGrowth);
        const searchStarts = readFiniteNumber(localMapRaw.searchStarts);
        const searchPatience = readFiniteNumber(localMapRaw.searchPatience);
        const searchLeastGain = readFiniteNumber(localMapRaw.searchLeastGain);
        const rankingPull = readFiniteNumber(localMapRaw.rankingPull);
        const rankingTie = readRankingTie(localMapRaw.rankingTie);
        const returnCost = readFiniteNumber(localMapRaw.returnCost);
        const orderSweeps = readFiniteNumber(localMapRaw.orderSweeps);
        const orderSeed = readNullableNumber(localMapRaw.orderSeed);
        const orderStarts = readFiniteNumber(localMapRaw.orderStarts);
        const crossingCost = readFiniteNumber(localMapRaw.crossingCost);
        const heightCost = readFiniteNumber(localMapRaw.heightCost);
        const churnCost = readFiniteNumber(localMapRaw.churnCost);
        const itemGap = readFiniteNumber(localMapRaw.itemGap);
        const bandGap = readFiniteNumber(localMapRaw.bandGap);
        const membraneNeck = readFiniteNumber(localMapRaw.membraneNeck);
        const membranePadding = readFiniteNumber(localMapRaw.membranePadding);
        const cardMaxWidth = readNullableNumber(localMapRaw.cardMaxWidth);
        const membraneEvenness = readFiniteNumber(localMapRaw.membraneEvenness);
        const membraneSimplicity = readFiniteNumber(localMapRaw.membraneSimplicity);
        const rowLevelness = readFiniteNumber(localMapRaw.rowLevelness);
        const membraneDepth = readNullableNumber(localMapRaw.membraneDepth);
        tuning.localMap = {
          ...(columnGap !== undefined ? { columnGap } : null),
          ...(hoverDimSymbols !== undefined ? { hoverDimSymbols } : null),
          ...(hoverDimConnections !== undefined ? { hoverDimConnections } : null),
          ...(selfLoopTaper !== undefined ? { selfLoopTaper } : null),
          ...(laceReach !== undefined ? { laceReach } : null),
          ...(laceCurl !== undefined ? { laceCurl } : null),
          ...(laceWidth !== undefined ? { laceWidth } : null),
          ...(collapseOnHover !== undefined ? { collapseOnHover } : null),
          ...(collapseOnPin !== undefined ? { collapseOnPin } : null),
          ...(symbolOrder !== undefined ? { symbolOrder } : null),
          ...(moveMs !== undefined ? { moveMs } : null),
          ...(holdStill !== undefined ? { holdStill } : null),
          ...(cardText !== undefined ? { cardText } : null),
          ...(slotLines !== undefined ? { slotLines } : null),
          ...(textResistance !== undefined ? { textResistance } : null),
          ...(controlResistance !== undefined ? { controlResistance } : null),
          ...(nameGrowth !== undefined ? { nameGrowth } : null),
          ...(searchStarts !== undefined ? { searchStarts } : null),
          ...(searchPatience !== undefined ? { searchPatience } : null),
          ...(searchLeastGain !== undefined ? { searchLeastGain } : null),
          ...(rankingPull !== undefined ? { rankingPull } : null),
          ...(rankingTie !== undefined ? { rankingTie } : null),
          ...(returnCost !== undefined ? { returnCost } : null),
          ...(orderSweeps !== undefined ? { orderSweeps } : null),
          ...(orderSeed !== undefined ? { orderSeed } : null),
          ...(orderStarts !== undefined ? { orderStarts } : null),
          ...(crossingCost !== undefined ? { crossingCost } : null),
          ...(heightCost !== undefined ? { heightCost } : null),
          ...(churnCost !== undefined ? { churnCost } : null),
          ...(itemGap !== undefined ? { itemGap } : null),
          ...(bandGap !== undefined ? { bandGap } : null),
          ...(membraneNeck !== undefined ? { membraneNeck } : null),
          ...(membranePadding !== undefined ? { membranePadding } : null),
          ...(cardMaxWidth !== undefined ? { cardMaxWidth } : null),
          ...(membraneEvenness !== undefined ? { membraneEvenness } : null),
          ...(membraneSimplicity !== undefined ? { membraneSimplicity } : null),
          ...(rowLevelness !== undefined ? { rowLevelness } : null),
          ...(membraneDepth !== undefined ? { membraneDepth } : null),
          ...(layout?.localMap ?? {})
        };
      }

      const historyRaw = getRecord(parsedTuning, "history");
      if (historyRaw) {
        const axis = readHistoryAxis(historyRaw.axis);
        const granularity = readHistoryGranularity(historyRaw.granularity);
        const playRate = readPlayRate(historyRaw.playRate);
        const changeEmphasis = readChangeEmphasis(historyRaw.changeEmphasis);
        tuning.history = {
          ...(axis !== undefined ? { axis } : null),
          ...(granularity !== undefined ? { granularity } : null),
          ...(playRate !== undefined ? { playRate } : null),
          ...(changeEmphasis !== undefined ? { changeEmphasis } : null)
        };
      }

      const appearanceRaw = getRecord(parsedTuning, "appearance");
      if (appearanceRaw) {
        const marbles = MARBLE_CHOICES.find(choice => choice === appearanceRaw.marbles);
        const frame = FRAME_CHOICES.find(choice => choice === appearanceRaw.frame);
        const reads = MAP_READS.find(choice => choice === appearanceRaw.reads);
        const whileMoving = WHILE_MOVING.find(choice => choice === appearanceRaw.whileMoving);
        tuning.appearance = {
          ...(isPaletteName(appearanceRaw.palette) ? { palette: appearanceRaw.palette } : null),
          ...(marbles ? { marbles } : null),
          ...(frame ? { frame } : null),
          ...(reads ? { reads } : null),
          ...(whileMoving ? { whileMoving } : null)
        };
      }

      result.tuning = tuning;
    }
     

    return result;
  } catch {
    try {
      window.localStorage.removeItem(PERSISTED_UI_KEY);
    } catch {
      // ignore
    }
    return null;
  }
};

/**
 * Merges persisted UI state onto factory defaults, producing a complete
 * filters + tuning pair suitable for initialising the Explorer.
 *
 * Each tuning sub-object is spread independently so that a partially-
 * persisted bezier config inherits missing keys from the defaults.
 */
export const applyPersistedUi = (
  defaults: { filters: ExplorerFilters; tuning: TuningConfig },
  persisted: PersistedUi | null
): { filters: ExplorerFilters; tuning: TuningConfig } => {
  if (!persisted) {
    return defaults;
  }

   
  const filters: ExplorerFilters = {
    ...defaults.filters,
    ...(persisted.filters ?? {})
  };

  const tuning: TuningConfig = {
    ...defaults.tuning,
    bezier: {
      ...defaults.tuning.bezier,
      ...(persisted.tuning?.bezier ?? {})
    },
    localMap: {
      ...defaults.tuning.localMap,
      ...(persisted.tuning?.localMap ?? {})
    },
    forceGraph: {
      ...defaults.tuning.forceGraph,
      ...(persisted.tuning?.forceGraph ?? {})
    },
    history: {
      ...defaults.tuning.history,
      ...(persisted.tuning?.history ?? {})
    },
    appearance: {
      ...defaults.tuning.appearance,
      ...(persisted.tuning?.appearance ?? {})
    }
  };
   

   
  return { filters, tuning };
};

// ─────────────────────────────────────────────────────────────────────────
// Persisted Navigation State (view + node selection)
// ─────────────────────────────────────────────────────────────────────────

/** localStorage key for persisted navigation state (active view + map subject). */
export const PERSISTED_NAV_KEY = "live-docs-explorer:nav:v1";
/** Schema version tag embedded in persisted navigation payloads. */
export const PERSISTED_NAV_VERSION = 1 as const;

/** Shape of the versioned navigation state written to localStorage under {@link PERSISTED_NAV_KEY}. */
export type PersistedNavV1 = {
  version: typeof PERSISTED_NAV_VERSION;
  view?: ViewName;
  perspective?: LocalMapPerspective;
  /** The 3D Local Map's layout, remembered with the perspective (2026-10-14). */
  spatialLayout?: SpatialLayout;
  openDirectories?: string[];
  nodeId?: string | null;
  /** Explicitly open evidence, separate from the remembered map subject. */
  inspection?: InspectionTarget | null;
  discovery?: DiscoveryTarget | null;
  reading?: readonly ReadingChoice[];
};

/** Validate stored target syntax here; the application checks its membership against the current bundle. */
function readPersistedInspection(value: unknown): InspectionTarget | null {
  if (!isRecord(value)) return null;
  if (value.kind === "file" && typeof value.nodeId === "string" && value.nodeId) {
    return {
      kind: "file",
      nodeId: value.nodeId,
      ...(typeof value.symbol === "string" && value.symbol ? { symbol: value.symbol } : {}),
      ...(value.presentation === "reading" ? { presentation: "reading" as const } : {})
    };
  }
  if (value.kind === "directory" && typeof value.directory === "string") {
    return { kind: "directory", directory: value.directory, ...(value.presentation === "reading" ? { presentation: "reading" as const } : {}) };
  }
  if (value.kind === "bundled-doc" && typeof value.path === "string" && value.path) {
    return {
      kind: "bundled-doc",
      path: value.path,
      ...(typeof value.fragment === "string" && value.fragment ? { fragment: value.fragment } : {}),
      ...(value.presentation === "reading" ? { presentation: "reading" as const } : {})
    };
  }
  return null;
}

/** The remembered neighborhood is independent of its reader and names a file or directory, never an authored document. */
function readPersistedDiscovery(value: unknown): DiscoveryTarget | null {
  const target = readPersistedInspection(value);
  return target?.kind === "file" ? { kind: "file", nodeId: target.nodeId }
    : target?.kind === "directory" ? { kind: "directory", directory: target.directory } : null;
}

/**
 * Reads and validates persisted navigation state from localStorage.
 *
 * Returns `null` when no entry exists or the stored version does not match
 * {@link PERSISTED_NAV_VERSION}. Only known view names are accepted; unknown
 * values are silently discarded.
 */
export const readPersistedNav = (): PersistedNavV1 | null => {
  try {
    const raw = window.localStorage.getItem(PERSISTED_NAV_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      window.localStorage.removeItem(PERSISTED_NAV_KEY);
      return null;
    }
    if (parsed.version !== PERSISTED_NAV_VERSION) {
      window.localStorage.removeItem(PERSISTED_NAV_KEY);
      return null;
    }

    const viewCandidate = parsed.view;
    const nodeIdCandidate = parsed.nodeId;

    const view = typeof viewCandidate === "string" ? readView(viewCandidate) : undefined;
    const perspective = readPerspective(parsed.perspective, viewCandidate);
    const spatialLayout = readSpatialLayout(parsed.spatialLayout);
    const openDirectories = Array.isArray(parsed.openDirectories)
      ? parsed.openDirectories.filter((entry): entry is string => typeof entry === "string") : [];

    const nodeId: string | null | undefined =
      typeof nodeIdCandidate === "string" ? nodeIdCandidate : nodeIdCandidate === null ? null : undefined;

    return {
      version: PERSISTED_NAV_VERSION,
      ...(view ? { view } : null),
      perspective,
      spatialLayout,
      openDirectories,
      inspection: readPersistedInspection(parsed.inspection),
      ...(parsed.discovery !== undefined ? { discovery: readPersistedDiscovery(parsed.discovery) } : {}),
      ...(parsed.reading !== undefined ? { reading: readReadingChoices(parsed.reading) } : {}),
      ...(nodeId !== undefined ? { nodeId } : null)
    };
  } catch {
    try {
      window.localStorage.removeItem(PERSISTED_NAV_KEY);
    } catch {
      // ignore
    }
    return null;
  }
};

/** Debounced persistence with an immediate flush before the page leaves. */
export type PersistUiScheduler = {
  schedule: () => void;
  flush: () => void;
};

/** The same write lifetime for remembered navigation and evidence. */
export type PersistNavScheduler = PersistUiScheduler;

/** Coalesce edits while the page is open; a page exit must not discard the last deliberate choice. */
function delayedWrite(write: () => void): PersistUiScheduler {
  let timer: number | null = null;
  const flush = (): void => {
    if (timer === null) return;
    window.clearTimeout(timer);
    timer = null;
    write();
  };
  return { flush, schedule: (): void => {
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(flush, 150);
  } };
}

/** True when two settings hold the same value: numbers, strings, booleans, null, or a plain object or list of them. */
const sameSetting = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The settings of one group that differ from its defaults, or `undefined` when none does. */
const changedIn = <T extends object>(values: T, defaults: T): Partial<T> | undefined => {
  const changed: Partial<T> = {};
  let any = false;
  for (const key of Object.keys(values) as Array<keyof T>) {
    if (sameSetting(values[key], defaults[key])) continue;
    changed[key] = values[key];
    any = true;
  }
  return any ? changed : undefined;
};

/**
 * What of the filters and the tuning a person has changed: every setting that differs from the defaults, and nothing
 * else, so that a default changed later reaches every setting they never touched.
 */
export const changedFromDefaults = (
  state: { filters: ExplorerFilters; tuning: TuningConfig },
  defaults: { filters: ExplorerFilters; tuning: TuningConfig }
): Pick<PersistedUi, "filters" | "tuning"> => {
  const filters = changedIn(state.filters, defaults.filters);
  const tuning = changedTuningFromDefaults(state.tuning, defaults.tuning);
  return { ...(filters ? { filters } : null), ...(tuning ? { tuning } : null) };
};

/** The Tuning settings that differ from the defaults, group by group, or `undefined` when none does. */
export const changedTuningFromDefaults = (tuning: TuningConfig, defaults: TuningConfig): SavedTuning | undefined => {
  const changed: SavedTuning = {};
  for (const group of Object.keys(tuning) as Array<keyof TuningConfig>) {
    const inGroup = changedIn<object>(tuning[group], defaults[group]);
    if (inGroup) (changed as Record<string, object>)[group] = inGroup;
  }
  return Object.keys(changed).length > 0 ? changed : undefined;
};

/**
 * Create a debounced UI persistence scheduler.
 * Writes what of the filters and tuning differs from the defaults to localStorage after a 150ms debounce.
 */
export const createPersistUiScheduler = (
  getState: () => { filters: ExplorerFilters; tuning: TuningConfig }
): PersistUiScheduler => delayedWrite(() => {
  try {
    const payload: PersistedUi = {
      version: PERSISTED_UI_VERSION,
      ...changedFromDefaults(getState(), { filters: getDefaultFilters(), tuning: getDefaultTuning() })
    };
    window.localStorage.setItem(PERSISTED_UI_KEY, JSON.stringify(payload));
  } catch {
    // Storage may be unavailable or blocked.
  }
});

/**
 * Coalesce remembered navigation writes for 150ms, with a flush for page exit.
 * Inspecting a different file never replaces the remembered subject.
 */
export const createPersistNavScheduler = (
  getState: () => { view: ViewName; perspective: LocalMapPerspective; spatialLayout: SpatialLayout; openDirectories: ReadonlySet<string>; selectedNodeId: string | null; inspection: InspectionTarget | null; discovery?: DiscoveryTarget | null; reading?: readonly ReadingChoice[] }
): PersistNavScheduler => delayedWrite(() => {
  try {
    const state = getState();
    const payload: PersistedNavV1 = {
      version: PERSISTED_NAV_VERSION,
      view: state.view,
      perspective: state.perspective,
      spatialLayout: state.spatialLayout,
      openDirectories: [...state.openDirectories],
      nodeId: state.selectedNodeId,
      inspection: readPersistedInspection(state.inspection),
      ...(state.discovery !== undefined ? { discovery: readPersistedDiscovery(state.discovery) } : {}),
      ...(state.reading !== undefined ? { reading: readReadingChoices(state.reading) } : {})
    };
    window.localStorage.setItem(PERSISTED_NAV_KEY, JSON.stringify(payload));
  } catch {
    // Storage may be unavailable or blocked.
  }
});
