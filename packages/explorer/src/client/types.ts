/**
 * Core client state types, tuning definitions, and Display filter predicates
 * shared across Explorer views, panels, persistence, and URL snapshots.
 *
 * Keeps map subject (`selectedNode`), reader evidence (`inspection`), retained
 * exploration (`pins`, `openDirectories`), and temporary discovery separate so
 * opening documentation never alters pins or perspective navigation.
 */

import { UNSUPPORTED_ARCHETYPE } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { Held } from "@live-documentation/engine/live-docs/address";

import type { ExplorerNodePayload } from "../shared/types";
import type { PaletteName } from "./palette";
import type { ReadingChoice } from "./reading-state";
import type { PinSet } from "./views/pin-state";

/** The three navigable Explorer views. Local Map has two representations. */
export type ViewName = "map" | "sources" | "world";

/** The remembered representation of the Local Map. */
export type LocalMapPerspective = "2d" | "3d";

/**
 * How the 3D Local Map places its files: by their declared directories ("structure"), the emergent tree of what the file
 * system says, or by their analyzed references ("flow"), the emergent network of what the code does (the owner's
 * distinction, 2026-10-14). The 2D map's {@link DirectoryLayout} is the same pair of arrangements, under the same names
 * and icons since 2026-12-04 (the owner: "call them "Structure" and "Flow", with "Structure" as the default"); until
 * that day this one was "connections" and "structure", and an address or saved place that says "connections" reads as
 * "flow" (`readSpatialLayout`).
 */
export type SpatialLayout = "structure" | "flow";

/** Toggle flags for the Explorer filter panel. All five default to ticked (`true`) in both 2D and 3D. */
export interface ExplorerFilters {
  /**
   * Whether the Local Map (2D and 3D) shows working code files (implementations and other non-test, non-asset,
   * non-unsupported, non-document source archetypes; ticked by default).
   */
  showCode?: boolean;
  showTests: boolean;
  showAssets: boolean;
  /**
   * Whether the Local Map (2D and 3D) shows linked and citing hand-authored documents (`related-doc` archetype;
   * ticked by default). Turning this off hides document cards/spheres and citation links while keeping
   * `Documented` backing marks on documented code nodes.
   */
  showDocs: boolean;
  /**
   * Whether the Local Map (2D and 3D) shows files no reader read (`unsupported` archetype; ticked by default):
   * unticked excludes them from the map graph identically to Show Code, Show Tests, Show Assets, and Show Docs
   * (except pinned, selected, path, or discovered files).
   */
  showUnsupported?: boolean;
}

/** Archetypes outside Display's Show Code switch: other file kinds and synthetic map nodes. */
const NON_CODE_ARCHETYPES: ReadonlySet<string> = new Set([
  "test",
  "asset",
  UNSUPPORTED_ARCHETYPE,
  "related-doc",
  "document",
  "directory",
  "shell",
  "root-unsupported"
]);

/**
 * Whether an archetype belongs to Display's Show Code switch: working code (`implementation`, `component`,
 * `interaction`, `data-model`, `workflow`, `integration`, `stub`, etc.) — every source file that is not a test,
 * an asset, unsupported, a related document, or a synthetic map node.
 */
export function isCodeArchetype(archetype?: string): boolean {
  return !NON_CODE_ARCHETYPES.has((archetype ?? "").toLowerCase());
}

/**
 * Whether Display's file filters allow a node of `archetype` into the map graph.
 *
 * Shared by 2D and 3D so all five Display checkboxes (Show Code, Show Tests, Show Assets, Show Docs,
 * Show Unsupported Files) obey one identical rule across every perspective: when a kind is unticked,
 * nodes of that kind are excluded.
 */
export function fileAllowedByFilters(
  archetype: string | undefined,
  filters: Partial<ExplorerFilters>
): boolean {
  const kind = (archetype ?? "").toLowerCase();
  if (kind === "test") return filters.showTests !== false;
  if (kind === "asset") return filters.showAssets !== false;
  if (kind === "related-doc" || kind === "document") return filters.showDocs !== false;
  if (kind === UNSUPPORTED_ARCHETYPE) return filters.showUnsupported !== false;
  if (isCodeArchetype(kind)) return filters.showCode !== false;
  return true;
}

/**
 * Cubic-Bézier connection path tuning parameters.
 * Exposed in the Explorer tuning panel (2025-12-05, commit `9047949`).
 */
export interface BezierTuning {
  stubFactor: number;
  stubMin: number;
  stubMaxOffset: number;
  verticalOffset: number;
}

/**
 * Tuning knobs specific to the two-dimensional Local Map.
 * Includes self-loop rendering and hover/pin collapse behaviour
 * added 2025-12-07 (commit `a99ac04`) and 2025-12-17 (commit `f373c45`).
 */
export interface LocalMapTuning {
  columnGap: number;
  hoverDimSymbols: number;
  hoverDimConnections: number;
  /** How much self-loop "French Corset" strokes taper (0=no taper, 1=full taper to half width) */
  selfLoopTaper: number;
  /** How far beyond its card's edge a lace sweeps before it turns back, in CSS pixels (2026-10-06, re-based on the edge 2026-10-07). */
  laceReach: number;
  /** How far along the card's edge from its pin's row a lace returns, toward its partner's row, where the card's edge cuts it. */
  laceCurl: number;
  /** A lace's width where it leaves the pin. */
  laceWidth: number;
  /** Collapse (hide) unrelated symbols when hovering a symbol row */
  collapseOnHover: boolean;
  /** Collapse (hide) unrelated symbols when a symbol is pinned */
  collapseOnPin: boolean;
  /** How a card's symbol rows stand (2026-10-05). */
  symbolOrder: SymbolOrder;
  /** How long the picture takes to move from one arrangement to the next, in milliseconds; zero jumps (2026-10-07). */
  moveMs: number;
  /**
   * How many seeded starts the continuing search may try after the first paint, one per idle moment, beyond those the
   * first paint tried; zero turns the search off (2026-10-07).
   */
  searchStarts: number;
  /**
   * How many starts in a row may fail to better the best picture found, churn aside, before the search settles until the
   * picture is drawn anew.
   */
  searchPatience: number;
  /**
   * Least Gain, in per cent of the shown picture's price: the continuing search moves the picture to a trial only when
   * it gains at least this share, its churn counted. It is the owner's threshold of 2026-10-07, "stop solving for better
   * if the diff between last best and most recent best is below some threshold", made a lever on 2026-11-30 and, with
   * eight starts before the picture (`orderStarts`), the default by the owner's decision of 2026-11-30 ("Yes, make 8 and
   * 0.1 the defaults", AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-4): 0.1. Zero
   * adopts any gain, the search as it was until then. On this repository's map the seeds' large gains are found before
   * the picture at eight starts, and 0.1 leaves the joins' small ones undone, so the map does not move after its first
   * picture, for a settled price about 0.1 % dearer
   * (AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/search-steps/README.md). Carried by a link.
   */
  searchLeastGain: number;
  /**
   * How an opened directory stands: "structure" (Structure; "grid" and Folder Grid until 2026-12-04), the default since
   * 2026-11-25, its files about as wide as tall with no pair lines until a file is pinned (the calm design from
   * 2026-10-07 to 2026-11-13, restored as default); or "flow" (Flow), its files in the order the code flows, a file left of the files that use it, one line for each pair of
   * cards where one uses the other, and how its boxes, its files no line joins and its tall ranks stand chosen by the
   * picture's price.
   */
  directoryLayout: DirectoryLayout;
  /**
   * How the camera meets a fresh subject (a link, a search choice, the first open): "then-neighbours" (the default),
   * arriving at reading size and easing back to the neighbours once settled and rested; "reading", staying at reading
   * size; or "neighbours", framing the neighbours at once.
   */
  arrival: ArrivalFraming;
  /**
   * Whether an arrival's pull-back waits for the person. "attended", the default since 2026-11-22: once the rest has
   * passed, it goes as soon as neither a pointer brought to the subject's card nor the keyboard's focus is on that card,
   * and stays for as long as either is. "never": it goes when the rest has passed. "pointed", the trial of 2026-11-21:
   * the rest starts again at every frame the pointer stands on the card, so the ease begins a whole rest after it left.
   */
  arrivalWaits: ArrivalWait;
  /**
   * How long, in seconds, an arrival that pulls back stays at reading size once the picture has settled, at the least
   * (the owner's "minimum of N seconds of reading view size time", 2026-11-22; camera-intent.ts, `ARRIVAL_REST_S`).
   */
  arrivalRest: number;
  /**
   * Who frames the camera after an arrival (a trial for the owner's eye, 2026-11-19, Turn 37 of the November 18 record):
   * "hand", the default, the person, with Arrival and the step as they are; "follows", the camera follows the pinned set,
   * newest first, until the person pans or zooms, and Fit gives the following back (camera-intent.ts's pinsFrame).
   */
  framing: CameraFraming;
  /**
   * What the camera frames after a step opens something inside the map (a cell pressed, a directory opened, a neighbour
   * pinned from a card), a trial for the owner's eye (root's brief, 2026-11-21): "least", the default, the scale kept and
   * the least pan that brings the newcomer's start into view, as since 2026-11-19; "whole", the scale kept where the whole
   * newcomer fits, else eased out just far enough to hold it, never past the connections look's farthest press; "lines",
   * the frame Fit would give the newcomer and the cards its lines reach, under the same floor (camera-intent.ts).
   */
  step: StepFraming;
  /**
   * Small open chevrons on each 2D wire (a trial of 2026-11-21, default none): "along", from what is offered to what uses
   * it, the owner's rule; "against", from the user to what it uses, the dependency arrow's convention, there only to learn
   * which a stranger brings (wire-marks.ts).
   */
  directionMarks: DirectionMarks;
  /**
   * What a way down from the World Map brings to the Local Map (a trial of 2026-11-22, on six strangers who named the
   * chain of systems from the board and none of whom reached a file): "alone", the default, a thing's folder opened and
   * every pin let go, as since the World Map was built; "question", the thing's folder with the files that carry its
   * wires pinned, a wire as the files at its two ends, and two things as the path between their folders, each landing
   * with the board's pin kept for the way back (worldMap/way-down.ts).
   */
  wayDown: WayDown;
  /** What a pin on a file that many use draws: every joined file a card, or folders past a measured number (a trial). */
  hubPins: HubPins;
  /** How many lines of inline prose each symbol's slot holds when Descriptions is on (default 2). */
  slotLines: number;
  /**
   * How strongly the ranking pulls every file toward the last column: zero ranks by the fewest column spans, a weight
   * above every pair's by longest-chain depth, as before 2026-10-06. A lever of the layout lab.
   */
  rankingPull: number;
  /** Which column a file takes when several cost the same: the one with the fewest other cards, the rightmost, or the leftmost. */
  rankingTie: "fewest" | "right" | "left";
  /**
   * What a reference read backward through a cycle costs a picture, in pixels of wire, a term of the placed price that
   * chooses each cycle's order: zero weighs only the wire, and the higher, the more wire the picture spends to return
   * fewer references (Tuning → 2D Layout → Return Cost, 2026-11-16). Carried by a link.
   */
  returnCost: number;
  /** How many left-and-right sweeps the ordering tries. */
  orderSweeps: number;
  /**
   * A seed for one shuffled starting order of the ordering's sweep, tried alone; null tries the ranking's order, the
   * previous picture's and `orderStarts` seeded shuffles, and keeps the cheapest picture.
   */
  orderSeed: number | null;
  /**
   * How many seeded starts the ordering tries before the first picture, beside the ranking's order and the previous
   * picture's (2026-10-06); two from 2026-10-07, when the search came to follow the first picture, and eight since the
   * owner's decision of 2026-11-30 ("Yes, make 8 and 0.1 the defaults",
   * AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-4), with a Least Gain of 0.1.
   * Starts Before The Picture on the page. Once every start after the first was priced from one measurement of the page,
   * each costs some 40 to 60 ms of waiting on this repository's map, and at 8 the seeds whose pictures the search used to
   * move to after the picture (3 on the landing, 7 after Open) are tried before it
   * (AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/search-steps/README.md). Carried by a link since
   * 2026-11-30.
   */
  orderStarts: number;
  /** What one crossing of the order's own count costs when a start's picture is priced, in pixels of wire. */
  crossingCost: number;
  /** What one pixel of the picture's height costs when a start's picture is priced, in pixels of wire. */
  heightCost: number;
  /**
   * What one pixel of the picture's width costs, in pixels of wire: set against the height's cost, it chooses how an
   * opened directory's closed boxes, its files no line joins and its tall ranks stand in flow order (2026-11-13).
   */
  widthCost: number;
  /** What one pair of cards swapped against the previous picture costs when a start's picture is priced, in pixels of wire; a slider since 2026-10-07. */
  churnCost: number;
  /** The room between neighbouring cards and lanes of a column, in CSS pixels. */
  itemGap: number;
  /** The room between sibling membranes' segments in a column they share. */
  bandGap: number;
  /** The least overlap of a membrane's segments in neighbouring columns, the corridor that joins them. */
  membraneNeck: number;
  /** The room between a membrane's outline and its members, which also rounds its corners. */
  membranePadding: number;
  /** A card may be no wider than this; null for as wide as its content asks. */
  cardMaxWidth: number | null;
  /**
   * What a pixel of step between a membrane's neighbouring segments costs the placement, in units of a one-reference
   * wire's pixel: at zero the outline follows its members column by column; higher, it tends to the rectangle around
   * them. The owner's ask of 2026-10-07, that a directory be rewarded for rectangularity, as a lever of the layout lab.
   */
  membraneEvenness: number;
  /**
   * What each nonzero step in a membrane's boundary costs the picture, in equivalent weighted vertical wire pixels:
   * zero gives no preference to fewer steps; higher values favour simpler outlines independently of their evenness.
   */
  membraneSimplicity: number;
  /**
   * What a pixel between the tops of the k-th cards of a membrane's neighbouring columns costs, in the same units: at
   * zero the cards stand where their wires are shortest; higher, they stand in rows, the wires paying (2026-10-07).
   */
  rowLevelness: number;
  /**
   * How many levels of directory below the retained files' common directory are membranes; null for every level. A
   * lever of the layout lab for pricing the membrane rule (2026-10-07): at zero the cards interleave freely.
   */
  membraneDepth: number | null;
}

/**
 * How a card's symbol rows stand: where their wires lead, which the many-file
 * layout chooses and the single-file view cannot; alphabetically; or as the
 * Live Doc lists them, the order of appearance in the file.
 */
export type SymbolOrder = "layout" | "alphabetical" | "appearance";

/** Aggregate tuning configuration threading through into every Explorer view. */
export interface TuningConfig {
  bezier: BezierTuning;
  localMap: LocalMapTuning;
  forceGraph: ForceGraphTuning;
  history: HistoryTuning;
  appearance: AppearanceTuning;
}

/**
 * How the page is drawn, the viewer's own (2026-11-16): the palette, by name, and since 2026-11-17 whether files are
 * drawn as marbles. Saved, as every setting is, only when it differs from the default; not carried in a shared link.
 */
export interface AppearanceTuning {
  palette: PaletteName;
  marbles: MarbleChoice;
  /**
   * Which way the 2D picture reads (2026-11-22, the toolbar's mirror button, reading-direction.ts): how a person looks
   * at the map, not a tuned lever, so it is kept in the browser and in no link, neither counted by Tuning nor taken by
   * its Reset.
   */
  reads: MapReads;
  /**
   * How the 3D map draws while it moves (a trial of 2026-12-04, `forceGraphResolution.ts`): at full size always, today's
   * and the default, or with its drawing buffer at half or two thirds each way while the drawing is slow, at full size
   * again once still. The viewer's machine's matter, as the palette is: saved in the browser, never carried by a link.
   */
  whileMoving: WhileMoving;
}

/** How the 3D map draws while it moves: always at full size (today's), or at half or two thirds each way when slow. */
export type WhileMoving = "full" | "half" | "two-thirds";

/** Every While Moving choice, in the order Tuning offers them, the default first. */
export const WHILE_MOVING: readonly WhileMoving[] = ["full", "half", "two-thirds"];

/**
 * Whether a file is drawn as a marble (a trial, 2026-11-17, the owner's "Do it do it do it do it!!!!" of the November 16
 * record, Turn 9): its kind's colour as glass with veins of the offering colour and the using colour, as many as the files
 * that use it and that it uses, in the 3D map's spheres and the 2D map's closed directories' cells; or not. On was the
 * default on 2026-11-18 and 19 (the owner's "I think they are a worthy new default", the November 17 record, Turn 13);
 * Off is again since 2026-11-19, the owner's "for immediate understandability of the system, Marbes Off is superior":
 * one colour meaning across the 3D spheres and the 2D cells, and less fine detail in a view they found "Still quite noisy".
 */
export type MarbleChoice = "off" | "on";

/** Every marble choice, in the order the control offers them; the first, off, is the default. */
export const MARBLE_CHOICES: readonly MarbleChoice[] = ["off", "on"];

/**
 * Which ticks the history's scrubber draws and the step key moves between: every step; one per day, week or month
 * (UTC), the period's last step; the salient steps alone; or an automatic choice by the number of steps, so that a
 * five-commit repository shows five ticks and a long history shows months (the view's half of the plan's C14, 2026-10-18).
 */
export type HistoryGranularity = "auto" | "step" | "day" | "week" | "month" | "salient";

/** Every granularity, in the order the control offers them. */
export const HISTORY_GRANULARITIES: readonly HistoryGranularity[] = ["auto", "step", "day", "week", "month", "salient"];

/** How the scrubber lays its steps out: evenly by step, or by date, where a quiet stretch reads as a gap (scenario 14). */
export type HistoryAxis = "steps" | "time";

/**
 * How the files a step of the history changed are told apart in the 3D picture while the history is shown (the owner's
 * ask of 2026-10-31): the changed spheres glow, the unchanged ones dim, both, or neither. While the history plays, the
 * emphasis holds for the whole displayed commit, in playback and at rest; the next commit replaces the changed set.
 */
export type ChangeEmphasis = "glow" | "dim" | "both" | "none";

/** Every emphasis, in the order the control offers them. */
export const CHANGE_EMPHASES: readonly ChangeEmphasis[] = ["glow", "dim", "both", "none"];

/** The levers of the history's scrubber, the view's half of the granularity seam (2026-10-18), and the picture's emphasis on a step's changes (2026-10-31). */
export interface HistoryTuning {
  axis: HistoryAxis;
  granularity: HistoryGranularity;
  /** How many steps play passes in a second. */
  playRate: number;
  /** How a step's changed files are told apart in the picture. */
  changeEmphasis: ChangeEmphasis;
}

/**
 * How the 3D Local Map wraps groups and hidden files (`skin` = electron-density membranes around open groups
 * and collapsed shells/communities; `off` = bare spheres with frontier rings and resting wires).
 */
export type GroupWrappers = "off" | "skin";

/** Every wrapper choice, in the order the control offers them. */
export const GROUP_WRAPPERS: readonly GroupWrappers[] = ["off", "skin"];

/**
 * Whether the 3D Local Map, opened with nothing asked about, plays a scan (a trial for the owner's eye, 2026-11-22: "let
 * users do some exploring in 2D/3D local map _while the scan is happening_"): off, the picture as it is and the
 * default; or the finished graph's files arriving one by one after a scan's waits, in path order, as a scan finishes
 * them, or in the order the history says they were first committed (`views/scanGrowth.ts`). Nothing is scanned: the
 * bundle's finished graph is fed in a scan's rhythm, so that the look can be judged before the engine is changed.
 */
export type ScanGrowth = "off" | "path" | "first-commit";

/** Every choice of the scan trial, the default first, in the order the control offers them. */
export const SCAN_GROWTHS: readonly ScanGrowth[] = ["off", "path", "first-commit"];

/** The rhythm the scan trial plays at: the one measured on this repository, or four times slower, as on a weak machine. */
export type ScanPace = "measured" | "slower";

/** Every pace of the scan trial, the default first, in the order the control offers them. */
export const SCAN_PACES: readonly ScanPace[] = ["measured", "slower"];

/**
 * How an opened directory stands in the 2D map: by its folder, a grid with no line at rest ("structure"), or in the flow
 * order and pair lines first tried on 2026-11-12 ("flow"); the same two arrangements as the 3D map's
 * {@link SpatialLayout}. A saved "grid" was the default and is read as the default.
 */
export type DirectoryLayout = "structure" | "flow";

/**
 * Every Opened Directory choice, in the order the control offers them, the default first: Structure since 2026-11-25,
 * keeping opened directories calm with no resting pair lines; Flow one choice away.
 */
export const DIRECTORY_LAYOUTS: readonly DirectoryLayout[] = ["structure", "flow"];

/**
 * The five independent view × arrangement surfaces for resting connection visibility (`Show Connections`, 2026-12-15):
 * World Map and 2D Flow (Isolate) default `true` (on) because neither carries 3D membranes without wires;
 * 3D Flow (`C`), 3D Structure, and 2D Structure default `false` (quiet rest with interactive reveal & honest hidden count).
 */
export type ConnectionSurface = "world" | "3d-flow" | "3d-structure" | "2d-flow" | "2d-structure";

/** All valid connection-visibility surface keys. */
export const CONNECTION_SURFACES: readonly ConnectionSurface[] = ["world", "3d-flow", "3d-structure", "2d-flow", "2d-structure"];

/** Per-surface explicit overrides of `Show Connections`; omitted entries inherit {@link defaultShowConnections}. */
export type ShowConnectionsMap = Partial<Record<ConnectionSurface, boolean>>;

/** Canonical resting default for `Show Connections` on each view × arrangement surface (zero hidden thresholds). */
export function defaultShowConnections(surface: ConnectionSurface): boolean {
  return surface === "world" || surface === "2d-flow";
}

/** Resolve whether resting connections are enabled on `surface`, falling back to {@link defaultShowConnections}. */
export function isShowConnectionsEnabled(overrides: ShowConnectionsMap | undefined, surface: ConnectionSurface): boolean {
  const value = overrides?.[surface];
  return typeof value === "boolean" ? value : defaultShowConnections(surface);
}

/**
 * Apical/basal vertical polarity and outward radial X-Z doorway pull in 3D Flow (a trial of 2026-12-07):
 * `"hyphae"` opens generous vertical room for branching trees while pushing external doorways outward;
 * `"gentle"` applies mild vertical stratification and doorway push; `"outward"` emphasizes an exterior
 * X-Z doorway ring over a subtle basal floor; `"off"` restores isotropic baseline gravity.
 */
export type FlowPolarity = "hyphae" | "gentle" | "outward" | "off";

/** Every 3D Flow polarity regime; the first (`hyphae`) is the default when omitted. */
export const FLOW_POLARITIES: readonly FlowPolarity[] = ["hyphae", "gentle", "outward", "off"];

/**
 * Architectural 3D room cutaway mode matching the World Map's shape primitive (2026-12-07): `"terrarium"` (settled
 * default: matte shadow floor, back-face-culled World Map walls, collimated sky light shafts, and clickable wall doors
 * back outside to the World Map) or `"off"`.
 */
export type ChamberStyleChoice = "terrarium" | "off";

/** Every Chamber choice, the default first, in the order the control offers them. */
export const CHAMBER_STYLE_CHOICES: readonly ChamberStyleChoice[] = ["terrarium", "off"];

/**
 * How the 2D camera meets a fresh subject: at reading size and then eased back to its neighbours ("then-neighbours",
 * the default), at reading size alone ("reading"), or on the neighbours immediately ("neighbours"). Legacy saved
 * values `"then-neighbours-after"` and `"then-neighbours-before"` normalize to `"then-neighbours"`.
 */
export type ArrivalFraming = "then-neighbours" | "reading" | "neighbours";

/**
 * Whether an arrival's pull-back waits for the person: "attended", after the rest at reading size (Tuning's Arrival
 * Rest) it goes as soon as neither the pointer nor the keyboard's focus is on the subject's card, and stays while either
 * is; "never", it goes when the rest has passed; "pointed", the trial of 2026-11-21, the rest starts again at every frame
 * the pointer stands on the card (camera-intent.ts, `arrivalReleased`).
 */
export type ArrivalWait = "attended" | "never" | "pointed";

/**
 * Every Arrival Waits choice, in the order the control offers them; the first is the default: "attended" since
 * 2026-11-22, the owner's "ensure a minimum of N seconds of reading view size time, then permit immediate zoom-out when
 * pointer exits node". Never was the default before.
 */
export const ARRIVAL_WAITS: readonly ArrivalWait[] = ["attended", "never", "pointed"];

/** Every Arrival choice, in the order the control offers them; the first (`then-neighbours`) is the default. */
export const ARRIVALS: readonly ArrivalFraming[] = ["then-neighbours", "reading", "neighbours"];

/**
 * Who frames the 2D camera: the person by hand, or the camera following the pins until the person takes it; "follows-files",
 * a matched alternative for the owner's eye (root's ruling, 2026-11-19), follows as far out as the overview look when every
 * target is a whole-file pin.
 */
export type CameraFraming = "hand" | "follows" | "follows-files";

/** Every Framing choice, in the order the control offers them; the first, by hand, is the default until the owner has seen the other. */
export const FRAMINGS: readonly CameraFraming[] = ["hand", "follows", "follows-files"];

/**
 * What the 2D camera frames after a step: the newcomer with what its lines reach (default since 2026-11-24), the
 * newcomer whole, or the newcomer's start by the least pan.
 */
export type StepFraming = "least" | "whole" | "lines";

/** Every Step choice, in the order the control offers them; the first, with its lines, is the default since 2026-11-24. */
export const STEPS: readonly StepFraming[] = ["lines", "whole", "least"];

/** The way a 2D wire's marks point: none drawn, along the owner's rule, or against it (a trial, 2026-11-21). */
export type DirectionMarks = "none" | "along" | "against";

/** Every Direction Marks choice, in the order the control offers them; the first, none, is the default. */
export const DIRECTION_MARKS: readonly DirectionMarks[] = ["none", "along", "against"];

/** What a way down from the World Map brings: the thing's folder alone, or the question asked on the board (a trial, 2026-11-22). */
export type WayDown = "alone" | "question";

/** Every Way Down choice, in the order the control offers them; the first, the folder alone, is the default until the owner has seen the other. */
export const WAY_DOWNS: readonly WayDown[] = ["alone", "question"];

/**
 * Which way a 2D picture reads (2026-11-22): what offers first from the left, the rule since December 2025, or what
 * uses first, the same picture mirrored. The colours never change with it.
 */
export type MapReads = "offersFirst" | "usesFirst";

/** Both ways a 2D picture reads; the first is the default. */
export const MAP_READS: readonly MapReads[] = ["offersFirst", "usesFirst"];

/**
 * What a pin on a file that many use draws (the hub trial, 2026-12-03): every file joined to it a card, as before, or,
 * past a measured number of them, the pin's own path in the tree with every directory beside it that holds joined files
 * standing closed and counted (`foldHub` in branches.ts).
 */
export type HubPins = "cards" | "folders";

/**
 * Every Pin That Many Use choice, in the order the control offers them, the default first: folders since 2026-12-04,
 * the lever kept so that the owner has every card back until they have used folders as the default.
 */
export const HUB_PINS: readonly HubPins[] = ["folders", "cards"];

/** The 3D Local Map's packing and stable visual encodings, shared with the headless layout lab. */
export interface ForceGraphTuning {
  /** Preferred surface-to-surface gap for a pair with one documented reference. */
  linkGap: number;
  /** Magnitude of the repulsive force between files. */
  charge: number;
  /** Additional separation around a sphere when resolving overlaps. */
  collisionGap: number;
  /** How quickly the preferred gap falls with log2(reference count); zero ignores coupling. */
  coupling: number;
  /** Radius of a file with no exposed symbols, in layout units. */
  nodeSize: number;
  /** Exponent of symbol count in sphere volume; one gives cube-root radius growth. */
  symbolScale: number;
  /** Baseline 3D wire diameter: world units at zero resistance, CSS pixels at the orbit target at full resistance. */
  linkWidth: number;
  /** Zoom compensation: zero preserves perspective, one holds screen radii at the orbit-target plane. */
  nodeZoomResistance: number;
  /**
   * How large a sphere must draw on screen, in pixels of radius, before its name is shown beside it: the names of what
   * was asked about and of the hovered sphere show always, the rest "until _the very last second_" (the owner,
   * 2026-11-02, finding the picture "overexcited to draw text"). Six pixels, unlevered, before.
   */
  nameAt: number;
  /** Zoom compensation: zero preserves perspective, one holds screen widths at the orbit-target plane. */
  wireZoomResistance: number;
  /**
   * How strongly every sphere is drawn toward the picture's centre, in proportion to its distance from it: the restoring
   * force the simulation lacked, so that a picture pushed apart by a reheat returns and two unconnected clusters are not
   * left to repel each other without end (the owner's "weak gravity", 2026-10-17). Zero is no pull.
   */
  gravity: number;
  /** Reduce disconnected groups' common-centre attraction without weakening their internal gravity; zero keeps one global pull. */
  componentSeparation: number;
  /**
   * How far a sphere's repulsion reaches, in layout units; zero is unbounded, the library's default. A bound keeps far
   * clusters from pushing on one another while the springs and the collision still shape the near picture.
   */
  chargeRange: number;
  /**
   * How far the repulsion may be approximated to keep a large picture quick: the opening ratio of Barnes and Hut's octree
   * sum, zero for the exact sum over every pair, larger for faster and less exact. The exact sum costs the square of the
   * spheres, 2.2 seconds an evaluation at the T3 bundle's 21,720 (2026-10-27); the owner decided on 2026-10-28 that an
   * approximation may be the default with the exact sum kept as the oracle, and named the lever for what it adds, so that
   * zero means none of it. The lever runs to 0.5, the largest setting at which every picture measured came to rest: an
   * approximated field's forces jump where a cell crosses the opening threshold, and at 0.9 most pictures never fell
   * still (the lab's measurement of 2026-10-28).
   */
  approximation: number;
  /**
   * How hard a wire's spring pulls its two files together, as a multiple of D3's own rule, which gives each link one
   * over the smaller of its two ends' link counts, so that a file with many wires is pulled less by each. One is the
   * picture as it was before this lever existed; zero lets every wire go slack. The owner's ask of 2026-10-18, to tune
   * the pull between connected neighbours by eye against the pull to the centre.
   */
  linkStrength: number;
  /**
   * How hard a change to what is shown (a filter, a pin, a layout, a step of history) moves the picture: the constant
   * strength its motion eases at, as a share of the forces, until the spheres are still. One is the forces as they are,
   * a fraction the same pull more gently and so for longer, and zero places the new spheres and moves nothing. The lever
   * of ticket C2 of the change-over-time plan (2026-10-18), a strength with no cooling since 2026-10-21, when it was a
   * reheat's alpha; the first picture, a hand and a change of the forces always move at full strength.
   */
  updateEnergy: number;
  /**
   * How strongly each sphere is held to where it stood when the picture last began to move, per unit of distance: the
   * tether that brings a large picture to rest, since without it a file attached to nothing or a branch turning about its
   * joint drifts on for thousands of ticks, and that keeps a person's bearings through a change. Zero leaves the forces
   * alone to decide. The owner's choice of 2026-10-21, to tune by eye.
   */
  tether: number;
  /**
   * How strongly each sphere is also held where it stands once the picture, wholly entered, has calmed, per unit of
   * distance, beside the tether: 0.02 by default since 2026-11-25, lifting overdamped repulsive transverse modes above
   * critical damping with zero force discontinuity once calm; zero glides on toward the forces' own balance.
   */
  settleHold: number;
  /**
   * How hard a document's citation of a file pulls the two together in the connections layout, as a share of a
   * documented reference's spring: one pulls like a reference, zero draws the line and moves nothing. The owner asked
   * to see such links pull before deciding whether they should (2026-10-22); a lever lets the eye compare.
   */
  citedByPull: number;
  /**
   * How many drawn frames the picture takes to enter, hop by hop, whatever its size, at least one sphere a frame: the
   * pace of the reveal (2026-10-31), so that the structure unfurls before the eye rather than appearing whole.
   */
  revealFrames: number;
  /**
   * How the files the picture does not show are wrapped: a group shown only by its seed in a padded hull of its files,
   * which a click pops open as it pins the seed, and the hidden files of a group shown in part in directory shells, which
   * a click pops open (`forceGraphWrappers.ts`, `forceGraphShells.ts`); off by default, so the picture is as before (2026-11-05).
   */
  groupWrappers: GroupWrappers;
  /**
   * How deep under the scan root the directory shells stand, with Group Wrappers on (experiment 2, 2026-11-05): the files
   * a picture leaves out of a group it shows in part are held by the shell of their directory cut to this many
   * directories, one body each (`forceGraphShells.ts`); a pop opens a shell into its own files and its subdirectories'
   * shells.
   */
  shellDepth: number;
  /** Whether the map opened with nothing asked about plays a scan, and in which order its files arrive (a trial, 2026-11-22; `ScanGrowth`). */
  scanGrowth: ScanGrowth;
  /** The rhythm the scan trial plays at (`ScanPace`). */
  scanPace: ScanPace;
  /** Independent frostedness of veiled directory and cluster membranes (`0` = clear glass, `0.65` = etched frost, `1` = heavy frost, 2026-12-06). */
  veilFrost: number;
  /** 3D Flow apical/basal polarity regime (defaults to `FLOW_POLARITIES[0]` = `"hyphae"`, 2026-12-07). */
  flowPolarity: FlowPolarity;
  /** How strongly exterior doorways pull their branches outward toward the chamber walls in 3D Flow (`0` = off, default `1.5`, 2026-12-07). */
  doorPull: number;
  /** Architectural 3D World-Primitive chamber mode (defaults to `CHAMBER_STYLE_CHOICES[0]` = `"terrarium"`, 2026-12-07). */
  chamberStyle: ChamberStyleChoice;
}

/** The end of a path a person asked for: a file, perhaps one symbol of it, or a directory. The path starts at the newest pin (2026-10-14). */
export type PathDestination =
  | { kind: "file"; nodeId: string; symbol?: string }
  | { kind: "directory"; directory: string };

/** The evidence explicitly open in the reader, independent of the Local Map subject and its pins. */
export type InspectionTarget = (
  | { kind: "file"; nodeId: string; symbol?: string }
  | { kind: "bundled-doc"; path: string; fragment?: string }
  | { kind: "directory"; directory: string }
) & { presentation?: "reading" };

/** The latest discovery remains in the map after its evidence closes; a new discovery replaces it and Pin keeps it. */
export type DiscoveryTarget = { kind: "file"; nodeId: string } | { kind: "directory"; directory: string };

/** What a person keeps, oldest first. A path starts from the newest file, row, internals or folder; the board's thing in hand is the newest board thing. */
export interface HeldList {
  readonly things: readonly Held[];
}

/** Every link field that carries a name resolved against the scan. */
export type LinkField =
  | "subject"
  | "held"
  | "slice"
  | "to"
  | "via"
  | "at"
  | "compare"
  | "read"
  | "found"
  | "reachFrom"
  | "when"
  | "rows"
  | "unfolded"
  | "popped"
  | "described";

/** Why a link entry did not enter resolved link state. */
export type LinkIssueReason =
  | "not in this scan"
  | "not known at this precision"
  | "its start is not in this scan";

/** A link name that did not resolve into state. `text` is the link's own spelling. */
export interface LinkIssue {
  field: LinkField;
  text: string;
  why: LinkIssueReason;
}

/** A link name that matched several recipient-side targets; zero silent first-of-several choice is made. */
export interface LinkAmbiguous {
  field: LinkField;
  text: string;
  /** Recipient-side candidate spellings only. */
  candidates: string[];
}

/** Non-blocking notice that both the link and this scan carry known 8-hex tags that differ. */
export interface ScanMismatch {
  link: string;
  here: string;
}

/**
 * Unresolved, ambiguous, or dropped pieces of the last opened link, kept strictly
 * outside {@link ExplorerState.held} so map views, saved copies, print sheets,
 * exports, and storage never treat an absent name as a live fact.
 */
export interface ArrivalState {
  /** Names from the incoming link that did not resolve in this scan. */
  notFound: readonly LinkIssue[];
  /** Names from the incoming link that matched several candidates in this scan. */
  ambiguous: readonly LinkAmbiguous[];
  /** Layout setting names retired or invalid in this version that were dropped. */
  droppedSettings: readonly string[];
  /** Non-null when both the incoming link and this scan carry valid 8-hex tags that differ. */
  scanMismatch: ScanMismatch | null;
  /** One-line refusal when an incoming packed link was rejected whole, or null. */
  refusal: string | null;
  /** Original absent/ambiguous raw spellings grouped by field for forwarding into page URL / Share link unless omitted. */
  absentByField: Readonly<Partial<Record<LinkField, readonly string[]>>>;
  /** Whether the person dismissed the arrival bar for the current link. */
  dismissed?: boolean;
}

/** Active two-row comparison against a third held target (`ask.compare` in link format 4). */
export interface CompareState {
  rows: [string, string];
  with: string;
  front: 0 | 1;
}

/**
 * Root state object for the Explorer client, managed by
 * `persistence/local-storage.ts` and consumed by every view.
 */
export interface ExplorerState {
  /**
   * Single ordered working set of resolved files, rows, internals, folders, and World Map
   * board items held by the user (oldest first). Unresolved link names live strictly in
   * {@link arrival}, never here.
   */
  held: HeldList;
  /** Unresolved, ambiguous, or dropped pieces of the last opened link; never enters {@link held}. */
  arrival?: ArrivalState;
  /** Active two-row comparison state carried by link format 4 (`ask.compare`). */
  compare?: CompareState | null;
  /** World Map's Built on layer (`ask.builtOn`). */
  builtOn?: boolean;
  /**
   * Whether inline file and symbol descriptions are shown by default on map cards (`true` when absent).
   * Stored as a map-level boolean so it carries cleanly into unified map docks; individual cards or
   * symbols may still override it via `reading`.
   */
  showDescriptions?: boolean;
  /**
   * Per-surface explicit overrides for resting connection visibility (`Show Connections`, 2026-12-15).
   * Omitted entries use {@link defaultShowConnections}.
   */
  showConnections?: ShowConnectionsMap;
  /** Deliberate reading overrides, shared independently of pinning; temporary hover is view-local. */
  reading?: readonly ReadingChoice[];
  /** Read-only card-drawing pin projection derived from {@link held} via `drawnFrom`. */
  readonly pins?: PinSet;
  /**
   * Transient 2D reading-direction override while a path is drawn (`"usesFirst"` when asked against
   * offers-first order, `"offersFirst"` when asked with it, or flipped in place by the Mirror
   * button). Never persisted to `localStorage` or serialized in the URL; cleared to `null` on exit.
   */
  pathReads?: MapReads | null;
  /** The end of the path asked for, drawn from the newest pin; null or absent when none is asked. */
  destination?: PathDestination | null;
  /** The file or directory the Knowledge Center panel walks from in place of the entry points; null or absent for the entry points. */
  reachFrom?: PathDestination | null;
  /** The commit of the history the 3D Local Map shows, carried by the address; null or absent for today (2026-10-18). */
  historyCommit?: string | null;
  /** Whether the history's step panel names each commit's author; a toggle that rides the address (the plan's C8). */
  showAuthors?: boolean;
  /** Read-only opened-folders projection derived from {@link held} via `drawnFrom`. */
  readonly openDirectories?: ReadonlySet<string>;
  /** The directories whose files joined to a pin are shown, not the whole directory (the hub trial's Open Connected, 2026-12-03). */
  openConnected?: ReadonlySet<string>;
  view: ViewName;
  perspective: LocalMapPerspective;
  /** The 3D Local Map's layout, remembered like the perspective and carried by shared links. */
  spatialLayout: SpatialLayout;
  /** Expand each connected group containing a subject in 3D Flow, keeping pins and folder choices intact. */
  connectedGroup?: boolean;
  selectedNode: ExplorerNodePayload | null;
  inspection: InspectionTarget | null;
  discovery?: DiscoveryTarget | null;
  filters: ExplorerFilters;
  tuning: TuningConfig;
}

/** Map from implementation file path → covering test node(s). */
export type TestCoverageMap = Map<string, ExplorerNodePayload[]>;

/** A hand-authored document linked to or citing a source file, for the 2D documented card's mark (2026-11-25; its edge since 2026-11-27). */
export interface DocBackingEntry {
  path: string;
  direction: "cites" | "cited-by";
}

/** Map from source file path → related/citing document entries. */
export type DocCoverageMap = Map<string, DocBackingEntry[]>;
