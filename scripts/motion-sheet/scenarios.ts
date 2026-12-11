/**
 * @file scenarios.ts
 * @description The interactions the motion sheet captures, declared in one place: where each starts, what is done to
 * reach its start, the act itself, which cards' places are logged, viewport & 1:1 close-up crop settings, and the
 * stepped clock's spacing between frames.
 */
import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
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
  /** The pointer, resting on the subject's card while an arrival waits for it, leaves the card. */
  | { kind: "leave" }
  /** Continuous mouse-wheel zoom sweep over the map (centered on `card` when present, else map center). */
  | { kind: "wheel-sweep"; steps: WheelStep[]; card?: string };

/**
 * A step taken to reach a scenario's start: a button press inside the page, holding the pointer on the subject's card
 * until arrival waits, or pressing Zoom In/Out until the viewport's CSS transform scale `k` reaches a target band
 * (breakpoint-agnostic: never references `data-look`).
 */
export type Prepare =
  | { kind: "press"; selector: string }
  | { kind: "hold-subject"; subject: string }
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
  /** On the stepped clock, where a load cannot be stepped, the act that stands for it, after its own preparation; absent where the clock cannot capture the scenario at all. */
  stepped?: { prepare: Prepare[]; act: Act; did: string } | null;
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
const GRAPH = `${LIVE_DOCS}/graph.ts`;
const BUILDER = "packages/explorer/src/shared/staticBuilder.ts";
const PATHFIND = "packages/explorer/src/client/pathfind.ts";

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

/** Build a deterministic compressed snapshot URL for the 3-pin closing link with a chosen active subject. */
export function closingLinkAddress(subject: string = CLOSING_LINK_HEAD_CHECK): string {
  return `?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "2d",
    selectedNodeId: subject,
    pinSet: { entries: CLOSING_LINK_PINS.map(nodeId => ({ nodeId, symbol: "*" })) }
  })}`;
}

/** Standard laptop viewport used for closing-link visual & zoom audits. */
export const LAPTOP_VIEWPORT = { width: 1440, height: 900 };

/** The picture of the browser case "an encasing membrane counts what it hides…" in `tests/e2e/local-map-directories.spec.ts`. */
const RETAINED = localRetainUrl("/", [GRAPH, BUILDER]).slice(1);
const label = (directory: string): string => `#map-container .local-directory-label[data-directory="${directory}"]`;
const OPEN = (directory: string): string => `${label(directory)} .local-directory-open`;
const CLOSE = (directory: string): string => `${label(directory)} .local-directory-close`;
/** A compact member's Pin, the first the page draws, as the case presses it. */
const MEMBER_PIN = "#map-container .node-card.branch-member .local-file-pin";
const ZOOM_IN = '#controls [data-zoom="in"]';
const ZOOM_OUT = '#controls [data-zoom="out"]';
const ZOOM_RESET = '#controls [data-zoom="reset"]';
const FIT_BUTTON = '.perspective-controls button[aria-label="Fit current scope"], .perspective-controls button[aria-label="Follow pins"]';
/**
 * The arrival held at reading size, as the case that presses these buttons holds it ("Arrival, Reading Size"): the
 * buttons it presses are on the picture at reading size.
 */
const READING = { arrival: "reading" };
const TRACKED = [GRAPH, BUILDER, `${LIVE_DOCS}/archetype.ts`, `${LIVE_DOCS}/types.ts`];
const CLOSING_TRACKED = [...CLOSING_LINK_PINS];

/** The scenarios of the motion sheet, on this repository's map unless said. */
export const SCENARIOS: Scenario[] = [
  {
    name: "landing", did: "Opened the link of graph.ts and staticBuilder.ts retained, cold.",
    bundle: "", address: RETAINED, tuning: {}, prepare: [], act: { kind: "load" },
    // A load runs on the machine whatever the page's clocks say (the fetch, the parse, the first layout), so a stepped
    // clock has no path of its own to show for it.
    stepped: null,
    tracked: TRACKED, step: 32
  },
  {
    name: "open-directory", did: "Pressed Open on packages/engine/src/live-docs, with graph.ts and staticBuilder.ts retained.",
    bundle: "", address: RETAINED, tuning: READING, prepare: [], act: { kind: "press", selector: OPEN(LIVE_DOCS) },
    tracked: TRACKED, step: 32
  },
  {
    name: "pin-member", did: "Pressed the Pin of the first compact member of the opened live-docs directory.",
    bundle: "", address: RETAINED, tuning: READING, prepare: [{ kind: "press", selector: OPEN(LIVE_DOCS) }],
    act: { kind: "press", selector: MEMBER_PIN }, tracked: TRACKED, step: 32
  },
  {
    name: "close-directory", did: "Pressed Close on live-docs, opened and with one member pinned.",
    bundle: "", address: RETAINED, tuning: READING,
    prepare: [{ kind: "press", selector: OPEN(LIVE_DOCS) }, { kind: "press", selector: MEMBER_PIN }],
    act: { kind: "press", selector: CLOSE(LIVE_DOCS) }, tracked: TRACKED, step: 32
  },
  {
    name: "arrival", did: "Opened pathfind.ts by its link: it arrives at reading size, rests there, and eases back to its neighbours.",
    bundle: "", address: `?view=local&node=${encodeURIComponent(PATHFIND)}`, tuning: {}, prepare: [], act: { kind: "load" },
    // On the stepped clock, as the trial of 2026-11-27 took it: the pointer holds the arrival on the subject's card,
    // and the act is the pointer leaving, which starts the look's lead and the ease back.
    stepped: { prepare: [{ kind: "hold-subject", subject: PATHFIND }], act: { kind: "leave" }, did: "Opened pathfind.ts by its link and held the pointer on its card while it rested at reading size; the act is the pointer leaving, which starts the look's lead and the ease back to its neighbours." },
    tracked: [PATHFIND], step: 80
  },
  {
    name: "open-directory-estate", did: "Pressed Open on the estate sample's PaymentService directory, with PaymentService.cs retained: the small map beside this repository's.",
    bundle: "samples/estate", address: localRetainUrl("/", ["PaymentService/PaymentService.cs"]).slice(1), tuning: READING, prepare: [],
    act: { kind: "press", selector: OPEN("PaymentService") },
    tracked: ["PaymentService/PaymentService.cs"], step: 32
  },
  // ─── Breakpoint-agnostic 2D Zoom & Framing scenarios on the 3-pin closing link (1440×900) ───
  {
    name: "zoom-out-near",
    did: "Pressed Zoom Out across the near-to-mid zoom range (k ≈ 0.69 -> 0.58) on the 3-pin closing link (export.ts, 1:1 close-up).",
    bundle: "",
    address: closingLinkAddress(CLOSING_LINK_EXPORT),
    tuning: READING,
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
    tuning: READING,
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
    tuning: READING,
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
    tuning: READING,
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
    tuning: READING,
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
    stepped: null,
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
