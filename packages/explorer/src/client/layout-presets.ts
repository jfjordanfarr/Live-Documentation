import { ARRIVAL_WAITS, ARRIVALS, BACKING_MARKS, CUT_COUNTED, MOVE_CLOCKS, DIRECTION_MARKS, FLOW_ANCESTORS, MIRROR_TURNS, STRUCTURE_LINES, STRUCTURE_MEMBERS, UNCONNECTED_ROWS, WAY_DOWNS, WIRE_ANSWERS, FRAMINGS, STEPS, BEYOND_HOPS, SCAN_GROWTHS, SCAN_PACES, CLOSED_CELL_COLOURS, CLOSED_DIRECTORY_LOOKS, CLOSED_DIRECTORY_SHAPES, DESCRIPTIONS_ZOOMED_OUT, DIRECTORY_LAYOUTS, GROUP_WRAPPERS, HIDDEN_FILES_LOOKS, HUB_PINS, OVERVIEW_FILES, ZOOM_LOOKS, type ForceGraphTuning, type LocalMapTuning, type TuningConfig } from "./types";
import { ARRIVAL_REST_S } from "./views/localView/camera-intent";

/** One packing preference interpreted by both Local Map representations. */
export type LayoutPreset = "compact" | "relaxed";

type FlatPacking = Pick<LocalMapTuning, "columnGap" | "itemGap" | "bandGap" | "heightCost" | "widthCost" | "membraneEvenness" | "membraneSimplicity" | "rowLevelness">;
type SpatialPacking = Pick<ForceGraphTuning, "linkGap" | "charge" | "collisionGap">;

/** Portable numeric settings behind the presets and spatial encodings; older URLs may omit them. */
export interface LayoutSettings {
  localMap?: Partial<FlatPacking & Pick<LocalMapTuning, "returnCost" | "arrivalRest" | "zoomLooks" | "directoryLayout" | "flowAncestors" | "closedDirectory" | "closedShape" | "closedCells" | "hiddenFiles" | "arrival" | "arrivalWaits" | "framing" | "step" | "cutCounted" | "wireAnswers" | "directionMarks" | "mirrorTurn" | "unconnected" | "backingMarks" | "wayDown" | "overviewFiles" | "hubPins" | "descriptionsZoomedOut" | "moveClock" | "orderStarts" | "searchLeastGain">>;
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
    citedByPull: [0, 1, 0.05], linkWidth: [0.1, 4, 0.1], nodeZoomResistance: [0, 1, 0.05], wireZoomResistance: [0, 1, 0.05], nameAt: [4, 60, 1],
    hops: [0, 4, 1], revealFrames: [1, 240, 1], shellDepth: [1, 6, 1]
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
 * Read only known settings: the finite numbers, bound to their public control ranges, and the named settings a link or a
 * saved tuning carries beside them: the 3D wrappers' look (2026-11-06, so that a shared link shows the group wrappers and
 * the directory shells without a switch), the 2D Zoom Looks (2026-11-10, so that a link shows the trial's three looks)
 * and how an opened directory stands (2026-11-12, so that the owner and the test agents compare that trial by link). Each
 * of the last two is carried only when it is not its default, and {@link applyLayoutSettings} reads its absence as the
 * default, so that a link shows what the build shows without a switch while a link that names the other choice still
 * opens in it. Zoom Looks: only the stepped ladder is carried since the three looks became the default (2026-11-13); a
 * link made between November 10 and 13 says either, since the default was written. Opened Directory: only Flow is
 * carried since Grid became the default again (2026-11-25); Flow Ancestors likewise carries only "whole-tree" since
 * "local" became the default (2026-11-25). Closed Directory (2026-11-13): only a trial's look is carried, and its absence reads as today's box;
 * Descriptions Zoomed Out (2026-11-13) likewise: only the first line is carried, and its absence reads as hidden; and Hidden
 * Files (2026-11-17): only a choice other than the default is carried, and its absence reads as the default, which was
 * the count until 2026-11-18 and is Cells under name since; so a link of November 17 or 18 that carries Local Map
 * settings and says nothing of Hidden Files, made with the count, now opens with the cells under the name. Beyond the Hops (2026-11-18, a
 * trial of the 3D map): only the next step is carried, and its absence reads as everything. Arrival (2026-11-19) likewise:
 * only a choice other than the default is carried, and its absence reads as the default, which was reading size until
 * 2026-11-22 and is the pull-back with its look changed after it since; so a link made before then that carries Local
 * Map settings and says nothing of Arrival, made at reading size, now opens with the pull-back, and one that says
 * "reading" exists only from now on. Arrival Waits and Wire Answers changed their defaults the same day, to waiting while
 * attended and to on, and read the same way. And Framing (2026-11-19), only Follows Pins, its absence reading as By Hand.
 * Scan Growth and Scan Pace (2026-11-22, a trial of the 3D map): only an order of arrival and the slower pace are
 * carried, their absence reading as off and as measured. Drag (the same day, a trial of the 3D map) carried only Swings
 * until the owner chose it on 2026-11-23 and the lever went: a link or a saved tuning that still says either value
 * opens, the value unread, since a drag swings whatever it says. Unconnected (2026-11-23, a trial of the 2D map) likewise: only Dimmed or Folded is carried, and its
 * absence reads as Shown. Backing Marks (2026-11-27, a trial of the 2D map) likewise: only Rings is carried, and its
 * absence reads as Edge and Ring.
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
      // which are eight starts and a least gain of 0.1 since the owner's decision of that evening; two and none were the
      // defaults while they were trials, so a link made then that carries Local Map settings and says nothing of them,
      // made with two and none, now opens with eight and 0.1.
      if (numbers.orderStarts === SEARCH_DEFAULTS.orderStarts) delete numbers.orderStarts;
      if (numbers.searchLeastGain === SEARCH_DEFAULTS.searchLeastGain) delete numbers.searchLeastGain;
      const zoomLooks = ZOOM_LOOKS.slice(1).find(choice => choice === (input as Record<string, unknown>).zoomLooks);
      const directoryLayout = DIRECTORY_LAYOUTS.slice(1).find(choice => choice === (input as Record<string, unknown>).directoryLayout);
      const flowAncestors = FLOW_ANCESTORS.slice(1).find(choice => choice === (input as Record<string, unknown>).flowAncestors);
      const closedDirectory = CLOSED_DIRECTORY_LOOKS.slice(1).find(choice => choice === (input as Record<string, unknown>).closedDirectory);
      const closedShape = CLOSED_DIRECTORY_SHAPES.slice(1).find(choice => choice === (input as Record<string, unknown>).closedShape);
      const closedCells = CLOSED_CELL_COLOURS.slice(1).find(choice => choice === (input as Record<string, unknown>).closedCells);
      const hiddenFiles = HIDDEN_FILES_LOOKS.slice(1).find(choice => choice === (input as Record<string, unknown>).hiddenFiles);
      const arrival = ARRIVALS.slice(1).find(choice => choice === (input as Record<string, unknown>).arrival);
      const arrivalWaits = ARRIVAL_WAITS.slice(1).find(choice => choice === (input as Record<string, unknown>).arrivalWaits);
      const framing = FRAMINGS.slice(1).find(choice => choice === (input as Record<string, unknown>).framing);
      const step = STEPS.slice(1).find(choice => choice === (input as Record<string, unknown>).step);
      const cutCounted = CUT_COUNTED.slice(1).find(choice => choice === (input as Record<string, unknown>).cutCounted);
      const wireAnswers = WIRE_ANSWERS.slice(1).find(choice => choice === (input as Record<string, unknown>).wireAnswers);
      const directionMarks = DIRECTION_MARKS.slice(1).find(choice => choice === (input as Record<string, unknown>).directionMarks);
      const wayDown = WAY_DOWNS.slice(1).find(choice => choice === (input as Record<string, unknown>).wayDown);
      const mirrorTurn = MIRROR_TURNS.slice(1).find(choice => choice === (input as Record<string, unknown>).mirrorTurn);
      const unconnected = UNCONNECTED_ROWS.slice(1).find(choice => choice === (input as Record<string, unknown>).unconnected);
      const backingMarks = BACKING_MARKS.slice(1).find(choice => choice === (input as Record<string, unknown>).backingMarks);
      const overviewFiles = OVERVIEW_FILES.slice(1).find(choice => choice === (input as Record<string, unknown>).overviewFiles);
      // Pin That Many Use, a trial of 2026-12-03 and the default since 2026-12-04: only every card is written, and its
      // absence reads as folders. A link of the trial's day that wrote folders reads as saying nothing, the same picture;
      // one that said nothing then meant every card, and shows folders now, as every default that changes does. Scan
      // Root's Files, its trial of the same day, went on 2026-12-04 (the head is the one form) and is read as nothing.
      const hubPins = HUB_PINS.slice(1).find(choice => choice === (input as Record<string, unknown>).hubPins);
      const descriptionsZoomedOut = DESCRIPTIONS_ZOOMED_OUT.slice(1).find(choice => choice === (input as Record<string, unknown>).descriptionsZoomedOut);
      // Move Clock, a trial of 2026-11-30: only every frame is written, and its absence reads as on time, the move as it was.
      const moveClock = MOVE_CLOCKS.slice(1).find(choice => choice === (input as Record<string, unknown>).moveClock);
      if (Object.keys(numbers).length || zoomLooks || directoryLayout || flowAncestors || closedDirectory || closedShape || closedCells || hiddenFiles || arrival || arrivalWaits || framing || step || cutCounted || wireAnswers || directionMarks || wayDown || mirrorTurn || unconnected || backingMarks || overviewFiles || hubPins || descriptionsZoomedOut || moveClock) {
        result.localMap = { ...numbers, ...(zoomLooks ? { zoomLooks } : null), ...(directoryLayout ? { directoryLayout } : null), ...(flowAncestors ? { flowAncestors } : null),
          ...(closedDirectory ? { closedDirectory } : null), ...(closedShape ? { closedShape } : null), ...(closedCells ? { closedCells } : null),
          ...(hiddenFiles ? { hiddenFiles } : null), ...(arrival ? { arrival } : null), ...(arrivalWaits ? { arrivalWaits } : null), ...(framing ? { framing } : null), ...(step ? { step } : null), ...(cutCounted ? { cutCounted } : null),
          ...(wireAnswers ? { wireAnswers } : null), ...(directionMarks ? { directionMarks } : null), ...(wayDown ? { wayDown } : null), ...(mirrorTurn ? { mirrorTurn } : null), ...(unconnected ? { unconnected } : null),
          ...(backingMarks ? { backingMarks } : null), ...(overviewFiles ? { overviewFiles } : null), ...(hubPins ? { hubPins } : null), ...(descriptionsZoomedOut ? { descriptionsZoomedOut } : null), ...(moveClock ? { moveClock } : null) };
      }
      continue;
    }
    const groupWrappers = GROUP_WRAPPERS.find(choice => choice === (input as Record<string, unknown>).groupWrappers);
    const beyondHops = BEYOND_HOPS.slice(1).find(choice => choice === (input as Record<string, unknown>).beyondHops);
    const scanGrowth = SCAN_GROWTHS.slice(1).find(choice => choice === (input as Record<string, unknown>).scanGrowth);
    const scanPace = SCAN_PACES.slice(1).find(choice => choice === (input as Record<string, unknown>).scanPace);
    const structureLines = STRUCTURE_LINES.slice(1).find(choice => choice === (input as Record<string, unknown>).structureLines);
    const structureMembers = STRUCTURE_MEMBERS.slice(1).find(choice => choice === (input as Record<string, unknown>).structureMembers);
    if (Object.keys(numbers).length || groupWrappers || beyondHops || scanGrowth || scanPace || structureLines || structureMembers) {
      result.forceGraph = { ...numbers, ...(groupWrappers ? { groupWrappers } : null), ...(beyondHops ? { beyondHops } : null),
        ...(scanGrowth ? { scanGrowth } : null), ...(scanPace ? { scanPace } : null), ...(structureLines ? { structureLines } : null),
        ...(structureMembers ? { structureMembers } : null) };
    }
  }
  return Object.keys(result).length ? result : undefined;
}

/** Snapshot the controls that affect packing and spatial encodings, independent of the current perspective. */
export function layoutSettingsOf(tuning: TuningConfig): LayoutSettings {
  return readLayoutSettings(tuning)!;
}

/**
 * Merge a validated partial snapshot over the current values, leaving unrelated preferences intact. A snapshot that
 * carries the 2D map's settings without saying how an opened directory stands says Grid, the default since 2026-11-25,
 * since only Flow is written; one that does not say its Zoom Looks says the three looks, since only the ladder is
 * written (2026-11-13); one that does not say its Closed Directory, its shape or its cells' colour says the skin with
 * cells, the folder's tab and the kinds' colours, the defaults since 2026-11-15 and 16, since only the other choices
 * are written; and one that does not say what the overview look draws says files only, since only cards at their size
 * is written (files only is the default since 2026-11-15; until then the link wrote files only and said nothing for
 * the cards' size, so a link of the trial's two days that says files only is read as saying nothing, which is the same
 * picture). So a link made with the defaults shows them in a browser whose own tuning holds the other choices.
 */
export function applyLayoutSettings(tuning: TuningConfig, settings: LayoutSettings | undefined): TuningConfig {
  const directory = settings?.localMap ? { directoryLayout: DIRECTORY_LAYOUTS[0], flowAncestors: FLOW_ANCESTORS[0] } : null;
  const looks = settings?.localMap ? { zoomLooks: ZOOM_LOOKS[0], overviewFiles: OVERVIEW_FILES[0], hubPins: HUB_PINS[0] } : null;
  const closed = settings?.localMap ? { closedDirectory: CLOSED_DIRECTORY_LOOKS[0], closedShape: CLOSED_DIRECTORY_SHAPES[0], closedCells: CLOSED_CELL_COLOURS[0], hiddenFiles: HIDDEN_FILES_LOOKS[0], arrival: ARRIVALS[0], arrivalWaits: ARRIVAL_WAITS[0], arrivalRest: ARRIVAL_REST_S, framing: FRAMINGS[0], step: STEPS[0], cutCounted: CUT_COUNTED[0], wireAnswers: WIRE_ANSWERS[0], directionMarks: DIRECTION_MARKS[0], wayDown: WAY_DOWNS[0], mirrorTurn: MIRROR_TURNS[0], unconnected: UNCONNECTED_ROWS[0], backingMarks: BACKING_MARKS[0], moveClock: MOVE_CLOCKS[0], ...SEARCH_DEFAULTS } : null;
  // Descriptions Zoomed Out (2026-11-13, default first-line since 2026-11-24): only non-default values are written.
  const descriptions = settings?.localMap ? { descriptionsZoomedOut: DESCRIPTIONS_ZOOMED_OUT[0] } : null;
  // Beyond the Hops (2026-11-18, default next-step since 2026-11-24): only non-default values are written.
  // The scan trial likewise (2026-11-22): only an order and the slower pace are written, and their absence reads as off, as measured.
  // Structure Lines likewise (2026-11-24, default hover-file / Hover + Path since 2026-11-25): only on-demand or none is written, and its absence reads as hover-file.
  // Structure Members likewise (a trial of 2026-12-02): only hand or plate is written, and its absence reads as around.
  const beyond = settings?.forceGraph ? { beyondHops: BEYOND_HOPS[0], scanGrowth: SCAN_GROWTHS[0], scanPace: SCAN_PACES[0], structureLines: STRUCTURE_LINES[0], structureMembers: STRUCTURE_MEMBERS[0] } : null;
  return { ...tuning, localMap: { ...tuning.localMap, ...directory, ...looks, ...closed, ...descriptions, ...settings?.localMap },
    forceGraph: { ...tuning.forceGraph, ...beyond, ...settings?.forceGraph } };
}
