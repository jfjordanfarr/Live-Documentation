/**
 * @file scenarios.ts
 * @description The interactions the motion sheet captures, declared in one place: where each starts, what is done to
 * reach its start, the act itself, which cards' places are logged, and the stepped clock's spacing between frames.
 */
import { localRetainUrl } from "../../tests/e2e/still-picture";

/** What is done at the act. */
export type Act =
  /** The page is loaded at the scenario's address; the act's moment is the start of the load. */
  | { kind: "load" }
  /** A button is pressed inside the page, the first match of the selector, so that the press and its task share the page's clock. */
  | { kind: "press"; selector: string }
  /** The pointer, resting on the subject's card while an arrival waits for it, leaves the card. */
  | { kind: "leave" };

/** A step taken to reach a scenario's start: a press inside the page, or the pointer laid on the subject's card until its arrival waits. */
export type Prepare = { kind: "press"; selector: string } | { kind: "hold-subject"; subject: string };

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
  /** Steps from the opened page to the scenario's start; the picture is waited still after each. */
  prepare: Prepare[];
  act: Act;
  /** On the stepped clock, where a load cannot be stepped, the act that stands for it, after its own preparation; absent where the clock cannot capture the scenario at all. */
  stepped?: { prepare: Prepare[]; act: Act; did: string } | null;
  /** The files whose cards' places are logged at every frame. */
  tracked: string[];
  /** The stepped clock's spacing between frames, in ms: a whole number of 16 ms frames. */
  step: number;
}

const LIVE_DOCS = "packages/engine/src/live-docs";
const GRAPH = `${LIVE_DOCS}/graph.ts`;
const BUILDER = "packages/explorer/src/shared/staticBuilder.ts";
const PATHFIND = "packages/explorer/src/client/pathfind.ts";
/** The picture of the browser case "an encasing membrane counts what it hides…" in `tests/e2e/local-map-directories.spec.ts`. */
const RETAINED = localRetainUrl("/", [GRAPH, BUILDER]).slice(1);
const label = (directory: string): string => `#map-container .local-directory-label[data-directory="${directory}"]`;
const OPEN = (directory: string): string => `${label(directory)} .local-directory-open`;
const CLOSE = (directory: string): string => `${label(directory)} .local-directory-close`;
/** A compact member's Pin, the first the page draws, as the case presses it. */
const MEMBER_PIN = "#map-container .node-card.branch-member .local-file-pin";
/**
 * The arrival held at reading size, as the case that presses these buttons holds it ("Arrival, Reading Size"): the
 * buttons it presses are on the picture at reading size.
 */
const READING = { arrival: "reading" };
const TRACKED = [GRAPH, BUILDER, `${LIVE_DOCS}/archetype.ts`, `${LIVE_DOCS}/types.ts`];

/** The scenarios of the first round (2026-11-30), on this repository's map unless said. */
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
  }
];
