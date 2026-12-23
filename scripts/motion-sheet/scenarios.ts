/**
 * @file scenarios.ts
 * @description The interactions the motion sheet captures, declared in one place: where each starts, what is done to
 * reach its start, the act itself, which cards' places are logged, viewport & 1:1 close-up crop settings, and the
 * stepped clock's spacing between frames.
 */
import { packLink } from "../../packages/explorer/src/client/persistence/link-format";
import { localRetainUrl } from "../../tests/e2e/still-picture";

/** One wheel step batch in a continuous wheel-zoom sweep. */
export interface WheelStep {
  /** Mouse wheel deltaY per notch (positive zooms out, negative zooms in). */
  deltaY: number;
  /** Number of wheel notches to dispatch in this leg. */
  count: number;
  /** Spacing between consecutive wheel notches on the real clock, in ms (default 90). */
  intervalMs?: number;
}

/** What is done at the act. */
export type Act =
  /** The page is loaded at the scenario's address; the act's moment is the start of the load. */
  | { kind: "load" }
  /** A button is pressed inside the page, the first match of the selector, so that the press and its task share the page's clock. */
  | { kind: "press"; selector: string }
  /** Continuous mouse-wheel zoom sweep over the map (centered on `card` when present, else map center). */
  | { kind: "wheel-sweep"; steps: WheelStep[]; card?: string };

/**
 * A step taken to reach a scenario's start: a button press inside the page, or pressing Zoom In/Out until the
 * viewport's CSS transform scale `k` reaches a target.
 */
export type Prepare =
  | { kind: "press"; selector: string }
  | { kind: "zoom-to-scale"; targetK: number; direction: "out" | "in"; maxClicks?: number };

/** Optional 1:1 native-pixel crop centered on a tracked card for close-up zoom sheets. */
export interface SheetCrop {
  /** Card `data-id` to center the 1:1 crop around on frame 1 (falls back to map center if absent). */
  card: string;
  /** Native pixel width of the cropped tile (default 440). */
  width?: number;
  /** Native pixel height of the cropped tile (default 440). */
  height?: number;
  /** Vertical offset in px applied to the crop top relative to the card top (default -24). */
  topOffset?: number;
}

/** One interaction, as both clocks capture it. */
export interface Scenario {
  name: string;
  /** What a person did, in plain words, for the sheet's heading and the log. */
  did: string;
  /** The bundle's folder under the built site: "" for this repository's map, or a sample's folder. */
  bundle: string;
  /** The address the page is opened at, from the bundle's own root. */
  address: string;
  /** The Local Map's tuning written before the page loads, beside the continuing search's setting. */
  tuning: Record<string, unknown>;
  /** Viewport size for this scenario; defaults to `browser.ts`'s `VIEWPORT` (1800×1100). */
  viewport?: { width: number; height: number };
  /** Steps from the opened page to the scenario's start; the picture is waited still after each. */
  prepare: Prepare[];
  act: Act;
  /** Set where the stepped clock cannot capture the scenario: a page load, a stream of wheel notches. */
  realClockOnly?: true;
  /** The files whose cards' places are logged at every frame. */
  tracked: string[];
  /** The stepped clock's spacing between frames, in ms: a whole number of 16 ms frames. */
  step: number;
  /** Optional 1:1 native-pixel close-up crop for stepped contact sheets. */
  crop?: SheetCrop;
  /** When true, evaluate subject-continuity oracle at end of transition (e.g. `Fit -> ⟲ Reset`). */
  checkSubject?: boolean;
  /** Subject node ID expected to remain visible in the safe viewport when `checkSubject` is set. */
  subjectId?: string;
}

const LIVE_DOCS = "packages/engine/src/live-docs";
const GRAPH_FILES = `${LIVE_DOCS}/graphFiles.ts`;
const BUILDER = "packages/explorer/src/shared/staticBuilder.ts";

/** The 3-pin closing Explorer link from 2026-12-10 (`storedForm.ts`, `export.ts`, `headCheck.ts`). */
export const CLOSING_LINK_PINS = [
  "packages/stored-form/src/storedForm.ts",
  "packages/engine/src/live-docs/export.ts",
  "packages/generator/src/history/headCheck.ts"
] as const;

/** First pinned file of the 2026-12-10 closing link (`storedForm.ts`). */
export const CLOSING_LINK_STORED_FORM = CLOSING_LINK_PINS[0];
/** Second pinned file of the 2026-12-10 closing link (`export.ts`). */
export const CLOSING_LINK_EXPORT = CLOSING_LINK_PINS[1];
/** Active subject and third pinned file of the 2026-12-10 closing link (`headCheck.ts`). */
export const CLOSING_LINK_HEAD_CHECK = CLOSING_LINK_PINS[2];

/** Build a deterministic Format 4 link URL for the 3-pin closing link with a chosen active subject. */
export function closingLinkAddress(subject: string = CLOSING_LINK_HEAD_CHECK): string {
  return `?s=${packLink({
    ask: { subject, held: [...CLOSING_LINK_PINS] },
    start: { picture: "cards" }
  })}`;
}

/** Standard laptop viewport used for closing-link visual & zoom audits. */
export const LAPTOP_VIEWPORT = { width: 1440, height: 900 };

/** Two files held, the first with a type (`EstateReading`) that opens beside it. */
const HELD = localRetainUrl("/", [GRAPH_FILES, BUILDER]).slice(1);
/** The folder of the engine's readers of Live Docs, shown with nothing held. */
const FOLDER = `?view=local&dir=${encodeURIComponent("packages/engine/src")}`;
const label = (directory: string): string => `#map-container .local-directory-label[data-directory="${directory}"]`;
const OPEN = (directory: string): string => `${label(directory)} .local-directory-open`;
const CLOSE = (directory: string): string => `${label(directory)} .local-directory-close`;
/** The name of a type on a held file's card; pressing it opens what the type is made of beside it, pressing it again puts it back. */
const NAME = (file: string, symbol: string): string => `#map-container .node-card[data-id="${file}"] .symbol-row[data-symbol="${symbol}"] .symbol-label`;
/** The Pin of the first card that is drawn because a held file touches it. */
const NEIGHBOUR_PIN = "#map-container .node-card.thing-file:not(.thing-held) .local-file-pin";
const ZOOM_IN = '#controls [data-zoom="in"]';
const ZOOM_OUT = '#controls [data-zoom="out"]';
const ZOOM_RESET = '#controls [data-zoom="reset"]';
const FIT_BUTTON = '.perspective-controls button[aria-label="Fit current scope"], .perspective-controls button[aria-label="Follow pins"]';
const TRACKED = [GRAPH_FILES, BUILDER, `${LIVE_DOCS}/graph.ts`, `${LIVE_DOCS}/archetype.ts`];
const CLOSING_TRACKED = [...CLOSING_LINK_PINS];

/** The scenarios of the motion sheet, on this repository's map unless said. */
export const SCENARIOS: Scenario[] = [
  {
    name: "landing", did: "Opened the link of graphFiles.ts and staticBuilder.ts held, cold.",
    bundle: "", address: HELD, tuning: {}, prepare: [], act: { kind: "load" },
    // A load runs on the machine whatever the page's clocks say (the fetch, the parse, the first layout), so a stepped
    // clock has no path of its own to show for it.
    realClockOnly: true,
    tracked: TRACKED, step: 32
  },
  {
    name: "open-name", did: "Pressed EstateReading on the held graphFiles.ts: what it is made of opens beside it.",
    bundle: "", address: HELD, tuning: {}, prepare: [], act: { kind: "press", selector: NAME(GRAPH_FILES, "EstateReading") },
    tracked: TRACKED, step: 32
  },
  {
    name: "close-name", did: "Pressed EstateReading again: what it is made of goes back.",
    bundle: "", address: HELD, tuning: {}, prepare: [{ kind: "press", selector: NAME(GRAPH_FILES, "EstateReading") }],
    act: { kind: "press", selector: NAME(GRAPH_FILES, "EstateReading") }, tracked: TRACKED, step: 32
  },
  {
    name: "pin-neighbour", did: "Pressed the Pin of the first file drawn beside graphFiles.ts and staticBuilder.ts.",
    bundle: "", address: HELD, tuning: {}, prepare: [], act: { kind: "press", selector: NEIGHBOUR_PIN },
    tracked: TRACKED, step: 32
  },
  {
    name: "open-folder", did: "Pressed Open on packages/engine/src/live-docs, with packages/engine/src shown and nothing held.",
    bundle: "", address: FOLDER, tuning: {}, prepare: [], act: { kind: "press", selector: OPEN(LIVE_DOCS) },
    tracked: TRACKED, step: 32
  },
  {
    name: "close-folder", did: "Pressed Close on live-docs, opened within packages/engine/src with nothing held.",
    bundle: "", address: FOLDER, tuning: {}, prepare: [{ kind: "press", selector: OPEN(LIVE_DOCS) }],
    act: { kind: "press", selector: CLOSE(LIVE_DOCS) }, tracked: TRACKED, step: 32
  },
  // ─── Breakpoint-agnostic 2D Zoom & Framing scenarios on the 3-pin closing link (1440×900) ───
  {
    name: "zoom-out-near",
    did: "Pressed Zoom Out across the near-to-mid zoom range (k ≈ 0.69 -> 0.58) on the 3-pin closing link (export.ts, 1:1 close-up).",
    bundle: "",
    address: closingLinkAddress(CLOSING_LINK_EXPORT),
    tuning: {},
    viewport: LAPTOP_VIEWPORT,
    prepare: [{ kind: "zoom-to-scale", targetK: 0.72, direction: "out" }],
    act: { kind: "press", selector: ZOOM_OUT },
    tracked: CLOSING_TRACKED,
    step: 16,
    crop: { card: CLOSING_LINK_EXPORT, width: 500, height: 480, topOffset: -28 }
  },
  {
    name: "zoom-in-near",
    did: "Pressed Zoom In across the mid-to-near zoom range (k ≈ 0.58 -> 0.69) on the 3-pin closing link (export.ts, 1:1 close-up).",
    bundle: "",
    address: closingLinkAddress(CLOSING_LINK_EXPORT),
    tuning: {},
    viewport: LAPTOP_VIEWPORT,
    prepare: [{ kind: "zoom-to-scale", targetK: 0.60, direction: "out" }],
    act: { kind: "press", selector: ZOOM_IN },
    tracked: CLOSING_TRACKED,
    step: 16,
    crop: { card: CLOSING_LINK_EXPORT, width: 500, height: 480, topOffset: -28 }
  },
  {
    name: "zoom-out-far",
    did: "Pressed Zoom Out across the mid-to-overview zoom range (k ≈ 0.33 -> 0.28) on the 3-pin closing link (1:1 close-up).",
    bundle: "",
    address: closingLinkAddress(CLOSING_LINK_EXPORT),
    tuning: {},
    viewport: LAPTOP_VIEWPORT,
    prepare: [{ kind: "zoom-to-scale", targetK: 0.36, direction: "out" }],
    act: { kind: "press", selector: ZOOM_OUT },
    tracked: CLOSING_TRACKED,
    step: 32,
    crop: { card: CLOSING_LINK_EXPORT, width: 520, height: 480, topOffset: -80 }
  },
  {
    name: "zoom-in-far",
    did: "Pressed Zoom In across the overview-to-mid zoom range (k ≈ 0.28 -> 0.33) on the 3-pin closing link (1:1 close-up).",
    bundle: "",
    address: closingLinkAddress(CLOSING_LINK_EXPORT),
    tuning: {},
    viewport: LAPTOP_VIEWPORT,
    prepare: [{ kind: "zoom-to-scale", targetK: 0.29, direction: "out" }],
    act: { kind: "press", selector: ZOOM_IN },
    tracked: CLOSING_TRACKED,
    step: 32,
    crop: { card: CLOSING_LINK_EXPORT, width: 520, height: 480, topOffset: -80 }
  },
  {
    name: "zoom-wheel-sweep",
    did: "Continuous mouse-wheel zoom out from reading to far overview and back in (k ≈ 1.2 -> 0.15 -> 1.2) on the 3-pin closing link.",
    bundle: "",
    address: closingLinkAddress(CLOSING_LINK_EXPORT),
    tuning: {},
    viewport: LAPTOP_VIEWPORT,
    prepare: [{ kind: "zoom-to-scale", targetK: 1.25, direction: "out" }],
    act: {
      kind: "wheel-sweep",
      card: CLOSING_LINK_EXPORT,
      steps: [
        { deltaY: 120, count: 16, intervalMs: 90 },
        { deltaY: -120, count: 16, intervalMs: 90 }
      ]
    },
    realClockOnly: true,
    tracked: CLOSING_TRACKED,
    step: 32
  },
  {
    name: "fit-and-reset",
    did: "Opened the 3-pin closing link (subject headCheck.ts), pressed Fit, then pressed ⟲ (Return to reading size).",
    bundle: "",
    address: closingLinkAddress(CLOSING_LINK_HEAD_CHECK),
    tuning: {},
    viewport: LAPTOP_VIEWPORT,
    prepare: [{ kind: "press", selector: FIT_BUTTON }],
    act: { kind: "press", selector: ZOOM_RESET },
    tracked: CLOSING_TRACKED,
    step: 32,
    checkSubject: true,
    subjectId: CLOSING_LINK_HEAD_CHECK
  }
];
