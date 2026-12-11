/**
 * Defines the Compact and Relaxed packing presets shared by the 2D and 3D Local
 * Maps, along with range validation for saved and URL-shared layout settings.
 *
 * Presets touch spacing and packing weights without disturbing unrelated tuning
 * controls, and non-default named layout choices omit defaults on export so
 * shared links reproduce the sender's picture instead of inheriting local state.
 */

import { ARRIVAL_WAITS, ARRIVALS, CHAMBER_STYLE_CHOICES, DIRECTION_MARKS, DIRECTORY_LAYOUTS, FLOW_POLARITIES, FRAMINGS, GROUP_WRAPPERS, HUB_PINS, SCAN_GROWTHS, SCAN_PACES, STEPS, STRUCTURE_LINES, WAY_DOWNS, type ForceGraphTuning, type LocalMapTuning, type TuningConfig } from "./types";
import { ARRIVAL_REST_S } from "./views/localView/camera-intent";

/** One packing preference interpreted by both Local Map representations. */
export type LayoutPreset = "compact" | "relaxed";

type FlatPacking = Pick<LocalMapTuning, "columnGap" | "itemGap" | "bandGap" | "heightCost" | "widthCost" | "membraneEvenness" | "membraneSimplicity" | "rowLevelness">;
type SpatialPacking = Pick<ForceGraphTuning, "linkGap" | "charge" | "collisionGap">;

/** Portable numeric settings behind the presets and spatial encodings; older URLs may omit them. */
export interface LayoutSettings {
  localMap?: Partial<FlatPacking & Pick<LocalMapTuning, "returnCost" | "arrivalRest" | "directoryLayout" | "arrival" | "arrivalWaits" | "framing" | "step" | "directionMarks" | "wayDown" | "hubPins" | "orderStarts" | "searchLeastGain">>;
  forceGraph?: Partial<ForceGraphTuning>;
}

/**
 * The continuing search's two levers at their defaults: eight starts before the picture (Starts Before The Picture) and
 * a least gain of 0.1 per cent of the shown picture's price (Least Gain), the owner's decision of 2026-11-30 ("Yes, make
 * 8 and 0.1 the defaults", AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-4). They
 * were two and none until then, and trials for the owner to try that evening. Measured on this repository's map against
 * the build before, at like loads: after a landing, an Open and a Pin the picture no longer moves after it is first
 * shown, the first picture comes 0.2 to 0.6 s later, and the picture settles 0.05 to 0.13 % dearer
 * (AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/search-defaults/README.md).
 */
export const SEARCH_DEFAULTS = { orderStarts: 8, searchLeastGain: 0.1 } as const;

/** Public control minimum, maximum and step, also used when reading saved or shared values. */
export const LAYOUT_RANGES = {
  localMap: {
    columnGap: [24, 160, 4], itemGap: [8, 80, 2], bandGap: [8, 80, 2], heightCost: [0, 40, 1], widthCost: [0, 40, 1],
    membraneEvenness: [0, 5, 0.25], membraneSimplicity: [0, 1000, 10], rowLevelness: [0, 5, 0.25], returnCost: [0, 5000, 25],
    arrivalRest: [0.5, 6, 0.25], orderStarts: [0, 16, 1], searchLeastGain: [0, 1, 0.05]
  },
  forceGraph: {
    linkGap: [8, 200, 2], charge: [0, 300, 5], collisionGap: [0, 20, 0.5], coupling: [0, 3, 0.1], nodeSize: [1, 10, 0.25], symbolScale: [0, 2, 0.1],
    gravity: [0, 0.3, 0.005], componentSeparation: [0, 0.95, 0.05], chargeRange: [0, 1000, 10], approximation: [0, 0.5, 0.05], linkStrength: [0, 2, 0.05], updateEnergy: [0, 1, 0.01], tether: [0, 0.1, 0.001], settleHold: [0, 0.1, 0.001],
    citedByPull: [0, 1, 0.05], doorPull: [0, 6, 0.25], linkWidth: [0.1, 4, 0.1], nodeZoomResistance: [0, 1, 0.05], wireZoomResistance: [0, 1, 0.05], nameAt: [4, 60, 1],
    revealFrames: [1, 240, 1], shellDepth: [1, 6, 1], veilFrost: [0, 1, 0.05]
  }
} as const;

/** Packing defaults only: selecting a preset preserves coupling, symbol scaling and unrelated controls. */
export const LAYOUT_PRESETS: Readonly<Record<LayoutPreset, { localMap: FlatPacking; forceGraph: SpatialPacking }>> = {
  compact: {
    localMap: { columnGap: 72, itemGap: 16, bandGap: 20, heightCost: 12, widthCost: 12, membraneEvenness: 1, membraneSimplicity: 100, rowLevelness: 0.25 },
    forceGraph: { linkGap: 56, charge: 75, collisionGap: 4 }
  },
  relaxed: {
    localMap: { columnGap: 100, itemGap: 24, bandGap: 28, heightCost: 5, widthCost: 5, membraneEvenness: 2, membraneSimplicity: 200, rowLevelness: 2 },
    forceGraph: { linkGap: 110, charge: 160, collisionGap: 8 }
  }
};

/** Return a fresh tuning record with both representations' packing set together. */
export function applyLayoutPreset(tuning: TuningConfig, preset: LayoutPreset): TuningConfig {
  const packing = LAYOUT_PRESETS[preset];
  return { ...tuning, localMap: { ...tuning.localMap, ...packing.localMap }, forceGraph: { ...tuning.forceGraph, ...packing.forceGraph } };
}

/**
 * Read only known settings: the finite numbers, bound to their public control ranges, and the active named choices
 * carried beside them. Retired Bucket A trial levers (zoomLooks, flowAncestors, closedDirectory, closedShape,
 * closedCells, hiddenFiles, cutCounted, wireAnswers, mirrorTurn, unconnected, backingMarks, overviewFiles,
 * descriptionsZoomedOut, moveClock, hops, beyondHops, structureMembers, drag, wireRouting) are silently ignored when
 * opening legacy saved URLs or localStorage payloads so older links keep working without corrupting active settings.
 */
export function readLayoutSettings(value: unknown): LayoutSettings | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const result: LayoutSettings = {};
  for (const group of ["localMap", "forceGraph"] as const) {
    const input = (value as Record<string, unknown>)[group];
    if (!input || typeof input !== "object" || Array.isArray(input)) continue;
    const numbers: Record<string, number> = {};
    const ranges: Readonly<Record<string, readonly [number, number, number]>> = LAYOUT_RANGES[group];
    for (const [key, [min, max, step]] of Object.entries(ranges)) {
      const number = (input as Record<string, unknown>)[key];
      if (typeof number === "number" && Number.isFinite(number)) {
        const clamped = Math.max(min, Math.min(max, number));
        numbers[key] = Number((min + Math.round((clamped - min) / step) * step).toFixed(8));
      }
    }
    if (group === "localMap") {
      // The arrival's rest is a lever of the arrival, not of the packing: like Arrival and Arrival Waits it is carried
      // only where it is not its default, and its absence reads as the default (2026-11-22; a share had carried 1.5).
      if (numbers.arrivalRest === ARRIVAL_REST_S) delete numbers.arrivalRest;
      // Starts Before The Picture and Least Gain (2026-11-30) likewise: carried only where they are not their defaults,
      // which are eight starts and a least gain of 0.1 since the owner's decision of that evening.
      if (numbers.orderStarts === SEARCH_DEFAULTS.orderStarts) delete numbers.orderStarts;
      if (numbers.searchLeastGain === SEARCH_DEFAULTS.searchLeastGain) delete numbers.searchLeastGain;
      const directoryLayout = DIRECTORY_LAYOUTS.slice(1).find(choice => choice === (input as Record<string, unknown>).directoryLayout);
      // Legacy `"then-neighbours-after"` / `"then-neighbours-before"` normalize to the default `"then-neighbours"` (omitted).
      const rawArrival = (input as Record<string, unknown>).arrival;
      const normalizedArrival = rawArrival === "then-neighbours-after" || rawArrival === "then-neighbours-before" ? "then-neighbours" : rawArrival;
      const arrival = ARRIVALS.slice(1).find(choice => choice === normalizedArrival);
      const arrivalWaits = ARRIVAL_WAITS.slice(1).find(choice => choice === (input as Record<string, unknown>).arrivalWaits);
      const framing = FRAMINGS.slice(1).find(choice => choice === (input as Record<string, unknown>).framing);
      const step = STEPS.slice(1).find(choice => choice === (input as Record<string, unknown>).step);
      const directionMarks = DIRECTION_MARKS.slice(1).find(choice => choice === (input as Record<string, unknown>).directionMarks);
      const wayDown = WAY_DOWNS.slice(1).find(choice => choice === (input as Record<string, unknown>).wayDown);
      const hubPins = HUB_PINS.slice(1).find(choice => choice === (input as Record<string, unknown>).hubPins);
      if (Object.keys(numbers).length || directoryLayout || arrival || arrivalWaits || framing || step || directionMarks || wayDown || hubPins) {
        result.localMap = { ...numbers, ...(directoryLayout ? { directoryLayout } : null),
          ...(arrival ? { arrival } : null), ...(arrivalWaits ? { arrivalWaits } : null), ...(framing ? { framing } : null), ...(step ? { step } : null),
          ...(directionMarks ? { directionMarks } : null), ...(wayDown ? { wayDown } : null), ...(hubPins ? { hubPins } : null) };
      }
      continue;
    }
    const groupWrappers = GROUP_WRAPPERS.find(choice => choice === (input as Record<string, unknown>).groupWrappers);
    const scanGrowth = SCAN_GROWTHS.slice(1).find(choice => choice === (input as Record<string, unknown>).scanGrowth);
    const scanPace = SCAN_PACES.slice(1).find(choice => choice === (input as Record<string, unknown>).scanPace);
    const structureLines = STRUCTURE_LINES.slice(1).find(choice => choice === (input as Record<string, unknown>).structureLines);
    const flowPolarity = FLOW_POLARITIES.slice(1).find(choice => choice === (input as Record<string, unknown>).flowPolarity);
    const chamberStyle = CHAMBER_STYLE_CHOICES.slice(1).find(choice => choice === (input as Record<string, unknown>).chamberStyle);
    if (Object.keys(numbers).length || groupWrappers || scanGrowth || scanPace || structureLines || flowPolarity || chamberStyle) {
      result.forceGraph = { ...numbers, ...(groupWrappers ? { groupWrappers } : null),
        ...(scanGrowth ? { scanGrowth } : null), ...(scanPace ? { scanPace } : null), ...(structureLines ? { structureLines } : null),
        ...(flowPolarity ? { flowPolarity } : null), ...(chamberStyle ? { chamberStyle } : null) };
    }
  }
  return Object.keys(result).length ? result : undefined;
}

/** Snapshot the controls that affect packing and spatial encodings, independent of the current perspective. */
export function layoutSettingsOf(tuning: TuningConfig): LayoutSettings {
  return readLayoutSettings(tuning)!;
}

/**
 * Merge a validated partial snapshot over the current values, leaving unrelated preferences intact. Non-default named
 * choices are carried explicitly; when a snapshot carries settings for a group and omits one of those choices, it resets
 * to that group's default so a shared link reproduces what its author saw.
 */
export function applyLayoutSettings(tuning: TuningConfig, settings: LayoutSettings | undefined): TuningConfig {
  const localDefaults = settings?.localMap
    ? { directoryLayout: DIRECTORY_LAYOUTS[0], hubPins: HUB_PINS[0], arrival: ARRIVALS[0], arrivalWaits: ARRIVAL_WAITS[0], arrivalRest: ARRIVAL_REST_S, framing: FRAMINGS[0], step: STEPS[0], directionMarks: DIRECTION_MARKS[0], wayDown: WAY_DOWNS[0], ...SEARCH_DEFAULTS }
    : null;
  const forceDefaults = settings?.forceGraph
    ? { scanGrowth: SCAN_GROWTHS[0], scanPace: SCAN_PACES[0], structureLines: STRUCTURE_LINES[0], flowPolarity: FLOW_POLARITIES[0], chamberStyle: CHAMBER_STYLE_CHOICES[0] }
    : null;
  return { ...tuning, localMap: { ...tuning.localMap, ...localDefaults, ...settings?.localMap },
    forceGraph: { ...tuning.forceGraph, ...forceDefaults, ...settings?.forceGraph } };
}
