/**
 * Wire Answers (Tuning's 2D Wires; a trial of 2026-11-21, on by default since 2026-11-22), on strangers' top-ranked
 * stumble: which way a line runs, and what it carries. With it on, every 2D wire, ordinary and gathered, and a bundle's shared run, answers
 * a pointer that rests on it, a press and the keyboard's focus. It stands out only by the others fading, as a returning
 * connection's lace makes it stand out (`lightConnections`): its own rows and its two cards keep their look, and nothing
 * is raised above rest. One known reference shows its two rows in the same order as the map. A press pins it
 * and names the cards at the wire's two ends, each on its own side: a press on one takes the camera there along the wire
 * (wire-ride.ts). Each reference can be opened as a path of its own. A bundle answers with a summary until pressed, when its individual references can be chosen.
 * A pointer that only passes over draws nothing (`pointerRest.ts`, the
 * product's one rule of hover intent). A drag begun on a wire still pans the map: the answers only listen, and every
 * press goes on to the map's own pan.
 *
 * The words can be entered (2026-11-22, the owner: "the ability to mouse into those popovers so I can copy some text
 * out"; WCAG 2.1, 1.4.13 Content on Hover or Focus). *Hoverable*: the panel takes the pointer, and the words stay while
 * the pointer is on the panel or on its way there from the point they were asked at (`onTheWay`), so no gap drops them;
 * their text can be selected and copied, and a press in the panel neither pans the map nor lets go of anything.
 * *Dismissible*: Escape takes a rested pointer's words away without the pointer moving, and they do not come back until
 * the pointer has been elsewhere. *Persistent*: nothing but the pointer's leaving, Escape or the wire's own going takes
 * them away; no clock does.
 *
 * The wire's band is made by connections.ts, an undrawn stroke over the wire, which takes the focus (not a stop of Tab:
 * `tabindex="-1"`) and the wire's spoken name, the same sentence as its words. It takes no pointer (2026-11-22). The
 * wires stand above the cards, and a band that took the pointer took it from whatever it lay over: a card's More under
 * the band of a wire between two other files. The rule for a reader is that everything of a card takes the pointer
 * before a wire's reach does, and a wire's words never cost a reader a control. So the wire under the pointer is found
 * by its route (wire-reach.ts): within half its reach, twelve of the screen's pixels or the wire's own width and a
 * little, whichever is wider; the nearer of two; and only where the pointer's target is the map's ground, nothing of a
 * card, no control, no returning lace and not the words' own panel. The hand that says a wire can be pressed is a spot
 * a few pixels across that stands under the pointer while it is in a wire's reach (`.wire-hand`): a cursor written on
 * the view would be inherited by everything in it, and the style of the whole map brought up to date at every wire
 * (25 ms on a picture of 87 cards, measured that day).
 *
 * The keyboard: from a focused card, the right arrow goes to the first wire leaving it on the right (to what uses it),
 * the left arrow to the first entering it on the left (what it uses); on a wire, up and down go to the card's next and
 * previous wire on that side, right and left go on to the card at that end, along the wire where it is out of view, Enter or Space pins its words, and Escape
 * lets go of a pin, then goes back to the card the walk came from. Right and left are the page's: in a mirrored picture
 * (reading-direction.ts) what uses the card stands at its left, and the left arrow goes there.
 *
 * @module wire-answers
 */

import type { WireLine } from "@live-documentation/engine/live-docs/boardGraph";

import { CLOSE_ICON, FLOW_ICON, iconButton } from "../../panels/icon-button";
import { referencePair } from "../../panels/reference-pair";
import { spotAt, standAside, type Spot } from "../../panels/small-panel";
import { referenceKey, referenceRowName } from "../../reference";
import { NO_REST, onTheWay, restAt, restedOn, restsAt, type PointerRest } from "../pointerRest";
import { panelBeside, type Avoid, type ScreenBox } from "../worldMap/layout";
import type { FramePlace } from "./edge-signs";
import { layoutEndAt, READS_ATTRIBUTE, type LayoutEnd } from "./reading-direction";
import { clearSymbolHighlightDOM, lightConnections, syncWireFlowPulses } from "./symbol-highlight";
import { isTwin, originOf } from "./twins";
import type { LocalEdge, LocalViewOptions } from "./types";
import { memberAt } from "./wire-gathering";
import { remainderWidth, splitLane } from "./wire-peel";
import { distanceTo, reachOf, wireAt, type Reach } from "./wire-reach";
import { headText, listText, referencesText, sentence, subjectText, wireReferences, type WireWords } from "./wire-words";

/** What a wire's band answers with: its words, and the references it carries, which a rest or a press keeps lit. */
export interface WireAnswer {
  words: WireWords;
  carries: readonly LocalEdge[];
  names: ReadonlyMap<string, string>;
}

/** The class that marks a highlight as the wire answers' own; the highlight's clearing takes it off (symbol-highlight.ts). */
export const WIRE_LIT = "wire-lit";

/** Toward the card at the left of a wire, and toward the one at its right. */
const LEFT_ICON = '<path d="M19 12H5M11 6l-6 6 6 6"/>', RIGHT_ICON = '<path d="M5 12h14M13 6l6 6-6 6"/>';

/** How far a press may travel and still be a press (the 2D map's slop, controller.ts). */
const PRESS_SLOP = 6;

/** What a line's end names a card by: its file, or its folder. */
const idOfCard = (card: HTMLElement): string | undefined => card.dataset.twin ?? card.dataset.id ?? (card.classList.contains("thing-folder") ? card.dataset.directory : undefined);

/** What takes the pointer before a wire's reach does: everything of a card, any closed folder or Show/Fold control, any control, and a returning lace. */
const BEFORE_A_WIRE = ".node-card, .thing-card, .local-directory-closed, .local-directory-joined, button, a[href], input, select, textarea, summary, [role='button'], .connection-path.returning";
/** A wire's reach on the screen, in pixels (local.css, `.wire-band`), and what a wire's own width adds where it is wider. */
const REACH_PX = 12, REACH_OVER_WIRE = 6;

/** Pure plain-English copy for stepping through a bundled wire without invented jargon. */
export function wireChoiceCopy(total: number, index: number): {
  allOption: string;
  isolateLabel: string;
  isolateAriaLabel: string;
  showAllLabel: string;
  showAllAriaLabel: string;
  prevAriaLabel: string;
  nextAriaLabel: string;
  status: string;
} {
  const noun = total === 1 ? "reference" : "references";
  return {
    allOption: `All ${total} ${noun}`,
    isolateLabel: "One at a time",
    isolateAriaLabel: `Inspect ${total} ${noun} one at a time`,
    showAllLabel: "Show all",
    showAllAriaLabel: `Show all ${total} ${noun}`,
    prevAriaLabel: "Previous connection",
    nextAriaLabel: "Next connection",
    status: index >= 0 ? `${index + 1} of ${total}` : ""
  };
}

/**
 * Pure label for one numbered `<option>` in the bundled-wire `One at a time` selector.
 * Matches `referencePair`'s left-to-right reading order (`offers ← uses` by default, `uses → offers`
 * when mirrored) so the arrow points consistently from consumer to provider, omits empty or `Internals`
 * row names to avoid dangling `·` separators, and omits `line.label` when it repeats the target symbol.
 */
export function wireChoiceOptionLabel(
  index: number,
  line: WireLine,
  names: ReadonlyMap<string, string>,
  rowNameOf: (file: string, slug?: string) => string | undefined,
  usesFirst = false
): string {
  const cleanRow = (file: string, slug?: string): string | undefined => {
    const raw = rowNameOf(file, slug)?.trim();
    return raw && raw !== "__internals__" && raw !== "Internals" ? raw : undefined;
  };
  const fromRow = cleanRow(line.from, line.fromSymbol);
  const toRow = cleanRow(line.to, line.toSymbol);
  const formatEnd = (file: string, row?: string): string =>
    [(names.get(file) ?? file).trim(), row].filter(Boolean).join(" · ");
  const usesEnd = formatEnd(line.from, fromRow);
  const offersEnd = formatEnd(line.to, toRow);
  const pair = usesFirst ? `${usesEnd} → ${offersEnd}` : `${offersEnd} ← ${usesEnd}`;
  const relation = (line.parameter ?? line.basis ?? line.kind)?.trim();
  const rawLabel = line.label?.trim();
  const extraLabel = rawLabel && rawLabel !== toRow && !(toRow && rawLabel.endsWith(`.${toRow}`)) ? rawLabel : undefined;
  const summary = [pair, relation, extraLabel].filter(Boolean).join(" · ");
  return `${index + 1}. ${summary}`;
}

/** A peeled path includes its ports. If the full answer fits on no side, scroll it in
 * the deeper clear edge band. Its close button stays outside the scrolling content. */
export function wirePanelRoom(room: ScreenBox, lane: ScreenBox, size: { width: number; height: number }): ScreenBox {
  const above = lane.top - room.top, below = room.bottom - lane.bottom;
  if (Math.max(above, below) >= size.height || Math.max(lane.left - room.left, room.right - lane.right) >= size.width) return room;
  if (Math.max(above, below) >= 56) {
    return above >= below ? { ...room, bottom: lane.top } : { ...room, top: lane.bottom };
  }
  // A steep wire may leave only a vertical strip. Keep room for the three buttons.
  if (Math.max(lane.left - room.left, room.right - lane.right) >= 224) {
    return lane.left - room.left >= room.right - lane.right ? { ...room, right: lane.left } : { ...room, left: lane.right };
  }
  return room;
}

/** The card a line ends at: a file's, or a folder's. */
export const thingCard = (id: string): string => isTwin(id) ? `[data-twin="${CSS.escape(id)}"]` : `:is(.node-card[data-id="${CSS.escape(id)}"], .thing-folder[data-directory="${CSS.escape(id)}"]):not([data-twin])`;

const strokes = new WeakMap<SVGElement, SVGElement>();
const answers = new WeakMap<Element, WireAnswer>();

/** Gives a wire's band its answer, and its spoken name the same sentence, written only when it changes. */
export function setAnswer(band: SVGElement, answer: WireAnswer, stroke: SVGElement): void {
  strokes.set(band, stroke);
  answers.set(band, answer);
  const name = sentence(answer.words);
  if (band.getAttribute("aria-label") !== name) band.setAttribute("aria-label", name);
}

/** The key of the line a band belongs to. */
const keyOfLine = (band: SVGElement): string => (JSON.parse(band.dataset.connectionKey!) as [string])[0];

/** Whether a band's wire is one of those a hover, a peek or a pinned answer lights. */
export function isLit(band: SVGElement): boolean {
  return strokes.get(band)?.classList.contains("connection-highlighted") ?? false;
}

/** The answer a band carries; undefined for anything else. */
export function answerOf(element: Element): WireAnswer | undefined {
  return answers.get(element);
}

/** The point where the words were asked for, in the map's own units, so that they move with the picture. */
interface Anchor {
  x: number;
  y: number;
}

/** What the wire answers need of the 2D map: its view and layers, the camera's scale, and whether they are on. */
export interface WireAnswersHost extends Pick<LocalViewOptions, "readingLinks" | "referencesFor" | "onOpenReference"> {
  /** A reference already shown by itself is not offered again. */
  following: () => boolean;
  /** Go to a file or a name at the end of a line, and hold the light there. */
  hop: (end: { file: string; symbol: string | null; side: "uses" | "usedBy" }, band: SVGElement) => void;
  /** What the pointer is on: a line, or the lines that are one wire there; null when it leaves them. */
  pointed: (what: { says: string; lines: number } | null) => void;
  /** Take the camera along a wire to the card at one end; `unseen` leaves it still where that card is in view already. */
  ride: (band: SVGElement, id: string, unseen?: boolean) => void;
  /** Light these lines of a road, by their keys, and let the rest step back; null puts the light out. */
  lit: (keys: readonly string[] | null) => void;
  /** The map inside the toolbars and any open reader. */
  room: () => FramePlace;
  /** The map's view, which holds the panel and takes the pointer: `#view-map`. */
  view: HTMLElement;
  /** The layer the camera transforms, holding the cards and the wires. */
  layer: () => HTMLElement | null;
  container: HTMLElement;
  overlay: HTMLElement;
  scale: () => number;
  /** A pressed line's answer takes the small panel's place: whatever stood there lets go. */
  taken: () => void;
  /** How wide one line of a road is, in the picture's own units. */
  roadWidth: () => number;
  enabled: () => boolean;
  dragging: () => boolean;
  /** Whether the camera or layout is actively moving/easing: suppresses pointer-rest tooltips mid-flight. */
  moving?: () => boolean;
}

/** The wires' answers on one 2D map: the panel, and the pointer, the press and the keyboard that ask for it. */
export class WireAnswers {
  readonly panel: HTMLDivElement;
  private lane: SVGPathElement | null = null;
  private readonly remainders: SVGElement[] = [];
  private chosen?: string;
  private rest: PointerRest = NO_REST;
  private restTimer = 0;
  private touched: SVGElement | null = null;
  private touchedAt: { x: number; y: number } | null = null;
  /**
   * The band whose words stand, rested on, focused or pinned, where they were asked for, and where the panel stands from
   * that point on the screen, chosen once so that it keeps its side as the picture moves.
   */
  private shown: {
    band: SVGElement;
    anchor: Anchor;
    pinned: boolean;
    offset: { x: number; y: number; width: number; height: number } | null;
    /** Where on the screen the panel stays while the camera goes along the wire, one step at a time. */
    stays?: { left: number; top: number } | null;
    /** The lines that are one wire at the point asked about, from the top of the map down. */
    together: SVGElement[];
    /** Only the two ends stand: the camera went along the wire, and the card it arrived at is to be seen. */
    folded?: boolean;
  } | null = null;
  /** The lines of a road that are one wire where the pointer last found one. */
  private together: SVGElement[] = [];
  private press: { pointerId: number; x: number; y: number; band: SVGElement | null } | null = null;
  /** The line the pointer is on, as it was last told. */
  private said: { says: string; lines: number } | null = null;
  /** The card a keyboard's walk along wires began from, to which Escape returns. */
  private walkFrom: HTMLElement | null = null;
  /** A press that began in the panel and is still held: a selection of its text, dragged wherever, keeps the words. */
  private pressInPanel = false;
  /** The band whose words Escape took away under a resting pointer: they stay away until the pointer has been elsewhere. */
  private dismissed: SVGElement | null = null;

  /** The hand over a wire's reach: a spot under the pointer, the one thing whose cursor is written. */
  private readonly hand: HTMLDivElement;
  /** Each band's route as last walked, kept until the route changes. */
  private readonly reaches = new WeakMap<SVGElement, { d: string; reach: Reach | null }>();

  constructor(private readonly host: WireAnswersHost) {
    this.panel = document.createElement("div");
    this.panel.className = "wire-answer";
    this.panel.hidden = true;
    this.hand = document.createElement("div");
    this.hand.className = "wire-hand";
    this.hand.hidden = true;
    host.view.append(this.hand, this.panel);
    const view = host.view;
    view.addEventListener("pointermove", this.pointerMove, { passive: true });
    view.addEventListener("pointerleave", this.pointerLeave);
    // A press on a wire gives nothing the focus, which would hold its words after the pointer left; the pan, on pointer
    // events, goes on.
    view.addEventListener("mousedown", event => { if (this.bandUnder(event.target, event.clientX, event.clientY)) event.preventDefault(); });
    // A press in the panel is the panel's own, to select its words: the map's pan, which listens below it, never hears it.
    this.panel.addEventListener("pointerdown", event => event.stopPropagation());
    this.panel.addEventListener("wheel", event => event.stopPropagation(), { passive: true });
    window.addEventListener("pointerdown", this.pointerDown, { capture: true, passive: true });
    window.addEventListener("pointerup", this.pointerUp, { capture: true, passive: true });
    window.addEventListener("pointercancel", this.pointerCancel, { capture: true, passive: true });
    view.addEventListener("focusin", this.focusIn);
    view.addEventListener("focusout", this.focusOut);
    view.addEventListener("keydown", this.keyDown);
    window.addEventListener("keydown", this.escape);
    // Before any other surface's Escape: a rested pointer's words are the surface on top.
    window.addEventListener("keydown", this.dismiss, { capture: true });
  }

  /** Whose words stand: the band, and whether a press pinned them. */
  get state(): { band: SVGElement; pinned: boolean } | null {
    return this.shown;
  }

  /** The line whose words a press pinned, by its own key, which its band's key is made from. */
  get held(): string | null {
    const key = this.shown?.pinned ? this.shown.band.dataset.connectionKey : undefined;
    return key ? (JSON.parse(key) as [string])[0] : null;
  }

  /** Puts the words where their wire now stands, after the camera moved; a band the drawing took away takes them with it. */
  follow(): void {
    // The picture moved under a pointer that did not: the hand's spot stands only where the pointer last found a wire,
    // and any pending pointer-rest timer is cancelled so wires sliding beneath a resting pointer cannot spawn a mid-ease tooltip.
    this.point(null, null);
    this.cancelRest();
    const shown = this.shown;
    if (!shown) return;
    if (!shown.band.isConnected || !this.host.enabled()) { this.close(); return; }
    if (this.isMoving() && !shown.pinned && shown.band !== document.activeElement) { this.close(); return; }
    this.place(shown.anchor);
  }

  /** After a drawing of the wires: a band the drawing kept is lit again, a band it took away takes its words with it. */
  redrawn(): void {
    this.point(null, null);
    const moving = this.isMoving();
    if (moving) this.cancelRest();
    const shown = this.shown;
    if (!shown) return;
    const fresh = shown.band.isConnected ? shown.band : this.bandByKey(shown.band.dataset.connectionKey);
    if (!fresh || !this.host.enabled()) { this.close(); return; }
    if (moving && !shown.pinned && fresh !== document.activeElement) { this.close(); return; }
    if (fresh !== shown.band) shown.band = fresh;
    const answer = answerOf(fresh);
    if (answer && shown.together.length > 1) {
      // The rows stand; only the lines they name were drawn again.
      shown.together = shown.together.map(band => band.isConnected ? band : this.bandByKey(band.dataset.connectionKey) ?? band);
    } else if (answer) {
      this.write(answer, shown.pinned);
      if (!moving && this.chosen) this.light(answer);
    }
    this.place(shown.anchor);
  }

  private isMoving(): boolean {
    return this.host.moving?.() ?? false;
  }

  private cancelRest(): void {
    window.clearTimeout(this.restTimer);
    this.restTimer = 0;
    this.rest = NO_REST;
    this.touched = null;
  }

  /** The bands lit last for a panel that stands apart from any wire. */
  private lined: SVGElement[] = [];

  /** Light the lines that some references draw, alone, for a panel that stands apart from any wire; null puts them out. */
  lightLines(which: ((edge: LocalEdge) => boolean) | null): void {
    const { container, overlay } = this.host;
    container.classList.remove("one-line");
    for (const row of container.querySelectorAll(".thing-one")) row.classList.remove("thing-one");
    if (!which) { this.release(); this.host.lit(null); return; }
    this.lined = [...overlay.querySelectorAll<SVGElement>(".wire-band")].filter(band => answers.get(band)?.carries.some(which));
    lightConnections(container, overlay, this.lined.flatMap(band => answers.get(band)!.carries.filter(which)));
    const rows = new Set<Element>();
    for (const band of this.lined) for (const edge of answers.get(band)!.carries.filter(which)) for (const [id, symbol] of [[edge.sourceId, edge.sourceSymbol ?? "__internals__"], [edge.targetId, edge.targetSymbol]] as const) {
      const row = container.querySelector(`.node-card[data-id="${CSS.escape(id)}"] [data-key="${CSS.escape(symbol ?? "")}"], .thing-folder [data-key="${CSS.escape(id)}"]`);
      if (row) rows.add(row);
    }
    for (const row of rows) row.classList.add("thing-one");
    for (const band of this.lined) for (const id of [band.dataset.sourceId, band.dataset.targetId]) if (id) container.querySelector(thingCard(id))?.classList.add("card-highlighted");
    container.classList.add(WIRE_LIT, "one-line");
    this.host.lit(this.lined.map(keyOfLine));
  }

  /** The line lit last that ends at a file, to ride along. */
  bandTo(file: string): SVGElement | undefined {
    return this.lined.find(band => band.isConnected && answers.get(band)?.carries.some(({ sourceId, targetId }) => sourceId === file || targetId === file));
  }

  /** Lights a shown answer's wire again, after another hover, of a card crossed on the way to the panel, put its light out. */
  relight(): void {
    const shown = this.shown;
    if (!shown || this.host.container.classList.contains("symbol-hover-active")) return;
    const answer = answerOf(shown.band);
    if (answer) this.light(answer);
  }

  /** Takes the words away and puts out the wire's light, if it is still the answers' own. */
  close(): void {
    this.clearLane();
    this.chosen = undefined;
    const leaving = this.shown;
    this.shown = null;
    this.pointed = null;
    this.panel.hidden = true;
    this.panel.replaceChildren();
    this.panel.classList.remove("pinned", "folded");
    this.panel.style.width = "";
    this.panel.removeAttribute("role");
    this.panel.removeAttribute("aria-label");
    if (leaving) leaving.band.classList.remove("wire-shown");
    this.release();
    this.host.lit(null);
  }

  private bandByKey(key: string | undefined): SVGElement | null {
    if (!key) return null;
    return [...this.host.overlay.querySelectorAll<SVGElement>(".wire-band")].find(band => band.dataset.connectionKey === key) ?? null;
  }

  private release(): void {
    const { container, overlay } = this.host;
    if (container.classList.contains(WIRE_LIT)) clearSymbolHighlightDOM(container, overlay);
  }

  private light(answer: WireAnswer): void {
    const { container, overlay } = this.host;
    const shown = this.shown;
    if (shown && shown.band.dataset.road !== undefined) {
      const lines = shown.together, some = this.pointed && lines.includes(this.pointed) ? [this.pointed] : lines;
      lightConnections(container, overlay, some.flatMap(band => answers.get(band)?.carries ?? []));
      for (const band of some) for (const id of [band.dataset.sourceId, band.dataset.targetId]) if (id) container.querySelector(thingCard(id))?.classList.add("card-highlighted");
      container.classList.add(WIRE_LIT);
      this.host.lit(some.map(keyOfLine));
      return;
    }
    const selected = this.chosen && this.shown ? this.panel.querySelector("select") : undefined;
    const edge = selected ? memberAt(answer.carries, selected.selectedIndex - 1) : undefined;
    lightConnections(container, overlay, edge ? [edge] : answer.carries);
    // One line can stand for many references, between cards that are folders: the line and its two cards are lit themselves.
    for (const band of overlay.querySelectorAll<SVGElement>(".wire-band")) if (answers.get(band) === answer) {
      strokes.get(band)?.classList.add("connection-highlighted");
      for (const id of [band.dataset.sourceId, band.dataset.targetId]) if (id) container.querySelector(thingCard(id))?.classList.add("card-highlighted");
    }
    syncWireFlowPulses(overlay);
    container.classList.add(WIRE_LIT);
  }

  /** The line of a road that is pointed at in the panel. */
  private pointed: SVGElement | null = null;

  /**
   * What a road carries where it was asked about: a row for each of its lines, from the top of the map down, with the name
   * that offers and the name that uses, under the file at the far end. Pointing at a row lights that line alone, from pin
   * to pin; pressing a name takes the camera there along it, and the panel stays for the next.
   */
  private contents(body: HTMLElement, together: readonly SVGElement[]): void {
    const mirrored = Boolean(this.host.layer()?.hasAttribute(READS_ATTRIBUTE));
    body.classList.add("road-contents");
    body.classList.toggle("road-contents--mirrored", mirrored);
    const label = (symbol: string | undefined, file: string, names: ReadonlyMap<string, string>): string => symbol && symbol !== "__internals__" ? symbol : symbol ? "Internals" : names.get(file) ?? file;
    let last = "";
    for (const band of together) {
      const answer = answers.get(band);
      if (!answer) continue;
      const [edge] = answer.carries, far = edge.sourceId;
      if (far !== last) {
        last = far;
        const file = document.createElement("div");
        file.className = "road-file";
        file.textContent = answer.names.get(far) ?? far;
        file.title = far;
        body.append(file);
      }
      const row = document.createElement("div");
      row.className = "road-row";
      row.dataset.line = keyOfLine(band);
      const end = (which: "offers" | "uses"): HTMLElement => {
        const button = document.createElement("button"), file = which === "offers" ? edge.targetId : edge.sourceId, symbol = which === "offers" ? edge.targetSymbol : edge.sourceSymbol ?? "__internals__";
        button.type = "button";
        button.className = `road-end road-end--${which}`;
        const words = document.createElement("span");
        words.textContent = label(symbol, file, answer.names);
        button.append(words);
        button.title = `Go to ${answer.names.get(file) ?? file}`;
        button.addEventListener("click", () => this.host.hop({ file, symbol: symbol ?? null, side: which === "offers" ? "uses" : "usedBy" }, band));
        return button;
      };
      row.append(...mirrored ? [end("uses"), end("offers")] : [end("offers"), end("uses")]);
      row.addEventListener("pointerenter", () => { this.pointed = band; this.mark(body); this.light(answer); });
      row.addEventListener("focusin", () => { this.pointed = band; this.mark(body); this.light(answer); });
      body.append(row);
    }
    body.addEventListener("pointerleave", () => { if (this.pointed && !this.isMoving()) { this.pointed = null; this.mark(body); this.light(answers.get(together[0])!); } });
    this.mark(body);
  }

  private mark(body: HTMLElement): void {
    for (const row of body.querySelectorAll<HTMLElement>(".road-row")) row.classList.toggle("pointed", this.pointed !== null && row.dataset.line === keyOfLine(this.pointed));
  }

  /** The map's own units at a point of the screen, by the transformed layer's box. */
  private anchorAt(clientX: number, clientY: number): Anchor {
    const rect = this.host.layer()?.getBoundingClientRect();
    const k = this.host.scale() || 1;
    return rect ? { x: (clientX - rect.left) / k, y: (clientY - rect.top) / k } : { x: clientX, y: clientY };
  }

  /** The anchor for a band asked about by the keyboard: the middle of its wire. */
  private anchorOfBand(band: SVGElement): Anchor {
    const path = band as unknown as SVGGeometryElement;
    const matrix = path.getScreenCTM?.();
    if (matrix && typeof path.getTotalLength === "function") {
      const point = path.getPointAtLength(path.getTotalLength() / 2).matrixTransform(matrix);
      return this.anchorAt(point.x, point.y);
    }
    const rect = band.getBoundingClientRect();
    return this.anchorAt(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  /**
   * Shows a band's words at an anchor and keeps its wire lit: a peek, or pinned with a close control. Another band's
   * words are taken away first; a band already shown is only re-placed, or pinned.
   */
  private show(band: SVGElement, anchor: Anchor, pinned: boolean): void {
    const answer = answerOf(band);
    if (!answer) return;
    const same = this.shown?.band === band;
    if (this.shown && !same) this.close();
    if (same && this.shown!.pinned && !pinned) return;
    // A press can expand the answer. Place it by its new size before keeping its side during a pan.
    const together = same ? this.shown!.together : this.together.includes(band) ? this.together : [band];
    if (pinned) this.host.taken();
    this.shown = { band, anchor, pinned, offset: null, together };
    this.panel.classList.remove("folded");
    this.panel.style.width = "";
    band.classList.add("wire-shown");
    this.write(answer, pinned);
    this.light(answer);
    this.place(anchor);
    const layer = this.host.layer()?.getBoundingClientRect(), k = this.host.scale() || 1;
    // It stays off the point pressed and off the titles of the two files that its words are about.
    const titles = [band.dataset.sourceId, band.dataset.targetId].flatMap((id): Spot[] => { const box = this.cardOf(id)?.querySelector(".local-file-name, .thing-head")?.getBoundingClientRect(); return box?.width ? [box] : []; });
    standAside(this.panel, pinned && layer ? [spotAt({ x: layer.left + anchor.x * k, y: layer.top + anchor.y * k }), ...titles] : []);
  }

  /** One reference at reading size, keeping the map itself in place. */
  private pair(
    lines: readonly WireLine[],
    names: ReadonlyMap<string, string>,
    graph: NonNullable<LocalViewOptions["readingLinks"]>,
    pinned: boolean
  ): HTMLElement {
    const file = (path: string): HTMLElement => {
      const name = document.createElement("span");
      name.textContent = names.get(path) ?? path;
      name.title = path;
      return name;
    };
    const open = this.host.onOpenReference;
    const action = pinned && open && !this.host.following() ? (line: WireLine, description: string): HTMLElement => {
      const button = iconButton(`Open path: ${description}`, FLOW_ICON);
      button.className = "follow";
      button.title = "Open path";
      button.addEventListener("click", () => {
        this.close();
        this.host.view.focus({ preventScroll: true });
        open(line);
      });
      return button;
    } : undefined;
    return referencePair(lines, {
      graph, from: file(lines[0].from), to: file(lines[0].to), action,
      usesFirst: this.host.layer()?.hasAttribute(READS_ATTRIBUTE)
    });
  }

  /**
   * The cards a pinned wire joins, each on the side the arrow key to it names: a press goes there along the wire. A
   * bundle's shared run has many cards at one end, and none to go to.
   */
  private ends(band: SVGElement, names: ReadonlyMap<string, string>): HTMLElement | null {
    if (band.classList.contains("run-band")) return null;
    const row = document.createElement("div");
    row.className = "wire-ends";
    for (const key of ["ArrowLeft", "ArrowRight"] as const) {
      const id = this.toward(key) === "end" ? band.dataset.sourceId : band.dataset.targetId;
      if (!id || !this.cardOf(id)) return null;
      const name = names.get(id) ?? (id.split("/").pop() || id);
      const button = iconButton(`Go to ${name}`, key === "ArrowLeft" ? LEFT_ICON : RIGHT_ICON);
      button.className = "wire-end";
      button.title = `Go to ${id}`;
      const text = document.createElement("span");
      text.textContent = name;
      if (key === "ArrowLeft") button.append(text); else button.prepend(text);
      button.addEventListener("click", () => { this.walkFrom = this.cardOf(id); this.host.ride(this.shown?.band ?? band, id); });
      row.append(button);
    }
    const words = document.createElement("button");
    words.type = "button";
    words.className = "wire-words";
    words.textContent = referencesText(answerOf(band)?.words.references ?? 0);
    words.addEventListener("click", () => { this.fold(false); this.panel.querySelector<HTMLElement>("select, button")?.focus({ preventScroll: true }); });
    row.firstElementChild!.after(words);
    return row;
  }

  /** Leave only the ends, where they stood, or give the words back above them. */
  private fold(folded: boolean): void {
    const shown = this.shown;
    if (!shown || !shown.pinned || Boolean(shown.folded) === folded || !this.panel.querySelector(".wire-ends")) return;
    const before = this.panel.getBoundingClientRect(), view = this.host.view.getBoundingClientRect();
    shown.folded = folded;
    this.panel.style.width = folded ? `${before.width}px` : "";
    this.panel.classList.toggle("folded", folded);
    shown.stays = { left: before.left - view.left, top: before.bottom - view.top - this.panel.getBoundingClientRect().height };
    this.place(shown.anchor);
  }

  /**
   * The camera goes along the wire: the two ends keep their place on the screen, so that the way back is under the same
   * hand, the words above them fold away from the card arrived at, and both belong from now on to the point of the wire
   * the camera is at. They step aside only from the name arrived at.
   */
  standAt(point: Anchor, arrived: boolean): void {
    const shown = this.shown;
    if (!shown) return;
    this.fold(true);
    const words = this.panel.getBoundingClientRect(), view = this.host.view.getBoundingClientRect();
    shown.anchor = point;
    shown.offset = null;
    const titles = arrived ? [shown.band.dataset.sourceId, shown.band.dataset.targetId].map(id => id && this.cardOf(id)?.querySelector(".node-title, .thing-head")?.getBoundingClientRect()) : [];
    const covers = titles.some(title => title && title.left < words.right && title.right > words.left && title.top < words.bottom && title.bottom > words.top);
    shown.stays = covers ? null : { left: words.left - view.left, top: words.top - view.top };
  }

  /** Citations, past moments, and a brief look at a whole group keep the summary. */
  private summary(body: HTMLElement, words: WireWords): void {
    const head = document.createElement("div");
    head.className = "head";
    const title = document.createElement("div");
    title.className = "h";
    const name = (text: string): HTMLElement => { const span = document.createElement("span"); span.className = "name"; span.textContent = text; return span; };
    title.append(name(subjectText(words)), ` ${words.verb} `, name(listText(words.objects)));
    head.append(title);
    const used = document.createElement("div");
    used.className = "via";
    const symbols = listText(words.used);
    if (symbols) used.append(name(symbols), " · ");
    used.append(referencesText(words.references));
    body.append(head, used);
  }

  /** Dim only the strokes carrying this exact member. The original hit bands never move. */
  private clearLane(): void {
    if (this.lane && this.shown) this.shown.offset = null;
    this.lane?.remove();
    this.lane = null;
    for (const stroke of this.remainders) {
      stroke.style.removeProperty("--remaining-width");
      stroke.removeAttribute("data-remainder");
    }
    this.remainders.length = 0;
  }

  private separate(edge: LocalEdge, ordinal: number): void {
    const { overlay, container } = this.host;
    const affected: { wire: SVGElement; count: number }[] = [];
    let member: SVGElement | undefined;
    for (const band of overlay.querySelectorAll<SVGElement>(".wire-band")) {
      const answer = answerOf(band);
      if (!answer?.carries.includes(edge)) continue;
      const wire = strokes.get(band);
      if (!wire) continue;
      affected.push({ wire, count: answer.words.references - 1 });
      if (!band.classList.contains("run-band")) member = band;
    }
    const svg = member?.ownerSVGElement;
    const matrix = svg?.getScreenCTM()?.inverse();
    if (!svg || !member || !matrix || this.isMoving()) return;
    const obstacles = [];
    for (const card of container.querySelectorAll<HTMLElement>(".node-card, .thing-card, .local-directory-closed")) {
      const id = idOfCard(card);
      if (id === edge.sourceId || id === edge.targetId) continue;
      const box = card.getBoundingClientRect();
      const a = new DOMPoint(box.left, box.top).matrixTransform(matrix);
      const b = new DOMPoint(box.right, box.bottom).matrixTransform(matrix);
      obstacles.push({ left: Math.min(a.x, b.x) - 2, right: Math.max(a.x, b.x) + 2, top: a.y - 2, bottom: b.y + 2 });
    }
    const d = splitLane(member.getAttribute("d") ?? "", obstacles, Math.max(10, 6 / this.host.scale()));
    if (!d) return;
    for (const { wire, count } of affected) {
      wire.dataset.remainder = String(count);
      wire.style.setProperty("--remaining-width", remainderWidth(count));
      this.remainders.push(wire);
    }
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("class", "peeled-wire");
    path.setAttribute("d", d);
    path.setAttribute("stroke", strokes.get(member)?.getAttribute("stroke") ?? "currentColor");
    path.setAttribute("aria-hidden", "true");
    path.dataset.ordinal = String(ordinal);
    svg.append(path);
    this.lane = path;
  }

  /** A native picker keeps a large bundle to one Tab stop. */
  private choices(body: HTMLElement, answer: WireAnswer, pairs: readonly (readonly WireLine[])[],
    graph: NonNullable<LocalViewOptions["readingLinks"]>): void {
    const lines = pairs.flat(), keys = lines.map(referenceKey);
    const copy = wireChoiceCopy(lines.length, -1);
    body.classList.add("wire-answers-body");
    const bar = document.createElement("div");
    bar.className = "wire-choices";
    const list = document.createElement("select");
    list.setAttribute("aria-label", "Choose a connection");
    list.add(new Option(copy.allOption, ""));
    const usesFirst = Boolean(this.host.layer()?.hasAttribute(READS_ATTRIBUTE));
    const rowNameOf = (file: string, slug?: string): string | undefined => referenceRowName(graph, file, slug);
    for (const [i, line] of lines.entries()) {
      list.add(new Option(wireChoiceOptionLabel(i, line, answer.names, rowNameOf, usesFirst), String(i)));
    }
    const detail = document.createElement("div");
    detail.className = "wire-detail";
    const status = document.createElement("div");
    status.setAttribute("role", "status");
    const stepButton = (text: string, ariaLabel: string, delta: number, className: string) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = className;
      el.textContent = text;
      el.setAttribute("aria-label", ariaLabel);
      el.title = ariaLabel;
      el.addEventListener("click", () => {
        const index = list.selectedIndex - 1;
        select(delta ? (index < 0 ? (delta > 0 ? 0 : lines.length - 1) : (index + delta + lines.length) % lines.length) : -1);
        if (!delta) list.focus({ preventScroll: true });
      });
      return el;
    };
    const isolateBtn = document.createElement("button");
    isolateBtn.type = "button";
    isolateBtn.className = "wire-choices-isolate";
    isolateBtn.textContent = copy.isolateLabel;
    isolateBtn.setAttribute("aria-label", copy.isolateAriaLabel);
    isolateBtn.title = copy.isolateAriaLabel;
    const prevBtn = stepButton("‹", copy.prevAriaLabel, -1, "wire-choices-step");
    const nextBtn = stepButton("›", copy.nextAriaLabel, 1, "wire-choices-step");
    const showAllBtn = stepButton(copy.showAllLabel, copy.showAllAriaLabel, 0, "wire-choices-all");
    showAllBtn.title = `${copy.showAllAriaLabel} (Esc)`;
    isolateBtn.addEventListener("click", () => {
      select(0);
      nextBtn.focus({ preventScroll: true });
    });
    const select = (i: number) => {
      this.clearLane();
      list.selectedIndex = i + 1;
      this.chosen = keys[i];
      const peeled = i >= 0;
      bar.dataset.peeled = String(peeled);
      isolateBtn.hidden = peeled;
      prevBtn.hidden = !peeled;
      nextBtn.hidden = !peeled;
      showAllBtn.hidden = !peeled;
      detail.replaceChildren();
      detail.scrollTop = 0;
      if (!peeled) {
        status.textContent = "";
        if (lines.length <= 8) {
          for (const pair of pairs) detail.append(this.pair(pair, answer.names, graph, true));
        } else this.summary(detail, answer.words);
      } else {
        const edge = memberAt(answer.carries, i)!;
        this.separate(edge, i + 1);
        status.textContent = wireChoiceCopy(lines.length, i).status;
        detail.append(this.pair([lines[i]], answer.names, graph, true));
      }
      if (this.panel.contains(body)) this.light(answer);
      if (this.panel.contains(body) && this.shown) this.place(this.shown.anchor);
    };
    list.addEventListener("change", () => select(list.selectedIndex - 1));
    bar.append(list, isolateBtn, prevBtn, nextBtn, showAllBtn, status);
    // Preserve direct keyboard traversal for the small diagrams.
    if (lines.length <= 8) body.append(detail, bar);
    else body.append(bar, detail);
    select(this.chosen ? keys.indexOf(this.chosen) : -1);
  }

  private write(answer: WireAnswer, pinned: boolean): void {
    this.clearLane();
    const road = this.shown && this.shown.band.dataset.road !== undefined && this.shown.together.length > 1 ? this.shown.together : null;
    if (road) {
      const contents = document.createElement("div");
      contents.className = "wire-answer-content";
      this.contents(contents, road);
      this.panel.replaceChildren(contents);
      this.panel.hidden = false;
      this.panel.classList.toggle("pinned", pinned);
      if (pinned) {
        const close = iconButton("Close", CLOSE_ICON);
        close.className = "close";
        close.title = "Close (Esc)";
        close.addEventListener("click", () => this.dismissPin());
        this.panel.append(close);
      }
      return;
    }
    const focusIndex = [...this.panel.querySelectorAll("select, button")].findIndex(b => b === document.activeElement);
    const { words } = answer;
    const { readingLinks, referencesFor } = this.host;
    const pairs = readingLinks && referencesFor && (pinned || words.references === 1)
      ? wireReferences(answer.carries, referencesFor) : [];
    const count = pairs.reduce((sum, lines) => sum + lines.length, 0);
    if (!pinned || count < 2 || count !== words.references) this.chosen = undefined;
    const body = document.createElement("div");
    body.className = "wire-answer-content";
    if (readingLinks && pinned && count > 1 && count === words.references) {
      this.choices(body, answer, pairs, readingLinks);
    } else if (readingLinks && count && (pinned || count === 1)) {
      if (count > 1) body.append(referencesText(count));
      for (const lines of pairs) body.append(this.pair(lines, answer.names, readingLinks, pinned));
    } else {
      this.summary(body, words);
    }
    this.panel.replaceChildren(body);
    const ends = pinned && this.shown ? this.ends(this.shown.band, answer.names) : null;
    if (ends) this.panel.append(ends);
    this.panel.hidden = false;
    this.panel.classList.toggle("pinned", pinned);
    if (pinned) {
      const close = iconButton("Close", CLOSE_ICON);
      close.className = "close";
      close.title = "Close (Esc)";
      close.setAttribute("aria-keyshortcuts", "Escape");
      close.addEventListener("click", () => this.dismissPin());
      this.panel.append(close);
      this.panel.setAttribute("role", "region");
      this.panel.setAttribute("aria-label", headText(words));
      if (focusIndex >= 0) this.panel.querySelectorAll<HTMLElement>("select, button")[focusIndex]?.focus({ preventScroll: true });
    } else {
      this.panel.removeAttribute("role");
      this.panel.removeAttribute("aria-label");
    }
  }

  /** Protect the peeled route first, then both file titles and as much of the cards as possible.
   * Reuse a moving panel's position only while its measured size and clearance still hold. */
  private place(anchor: Anchor): void {
    const shown = this.shown;
    const rect = this.host.layer()?.getBoundingClientRect();
    const view = this.host.view.getBoundingClientRect();
    this.panel.classList.toggle("docked", shown?.pinned === true);
    if (!rect || !shown) return;
    if (shown.pinned) {
      // A pressed answer stands where the small panel does, so that a panel is always looked for in one place.
      Object.assign(this.panel.style, { left: "", top: "", maxWidth: "", maxHeight: "" });
      return;
    }
    const k = this.host.scale() || 1;
    const x = rect.left + anchor.x * k - view.left, y = rect.top + anchor.y * k - view.top;
    const frame = this.host.room();
    const available = { left: frame.left + 12, top: frame.top + 12, right: frame.left + frame.width - 12, bottom: frame.top + frame.height - 12 };
    const path = this.lane?.getBoundingClientRect();
    const subject = path ? {
      left: path.left - view.left - REACH_PX, right: path.right - view.left + REACH_PX,
      top: path.top - view.top - REACH_PX, bottom: path.bottom - view.top + REACH_PX
    } : { left: x - 6, top: y - 6, right: x + 6, bottom: y + 6 };
    const measure = (region: ScreenBox) => {
      this.panel.style.maxWidth = Math.max(0, Math.min(496, region.right - region.left)) + "px";
      this.panel.style.maxHeight = Math.max(0, Math.min(440, region.bottom - region.top)) + "px";
      const box = this.panel.getBoundingClientRect();
      return { width: box.width, height: box.height };
    };
    const full = measure(available);
    const room = path ? wirePanelRoom(available, subject, full) : available;
    const size = room === available ? full : measure(room);
    const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
    if (shown.stays) shown.offset = { x: shown.stays.left - x, y: shown.stays.top - y, ...size };
    shown.stays = null;
    const offset = shown.offset;
    let left = clamp(x + (offset?.x ?? 0), room.left, room.right - size.width);
    let top = clamp(y + (offset?.y ?? 0), room.top, room.bottom - size.height);
    const covered = left < subject.right && left + size.width > subject.left && top < subject.bottom && top + size.height > subject.top;
    if (!offset || size.width !== offset.width || size.height !== offset.height || (path && covered)) {
      const ends = new Set([shown.band.dataset.sourceId, shown.band.dataset.targetId]);
      const avoid: Avoid[] = [];
      const inView = (box: DOMRect) => ({ left: box.left - view.left, top: box.top - view.top, right: box.right - view.left, bottom: box.bottom - view.top });
      const help = document.getElementById("local-help-btn")?.getBoundingClientRect();
      if (help?.width) avoid.push({ box: inView(help), weight: 8, priority: true });
      for (const element of this.host.container.querySelectorAll<HTMLElement>(".node-card, .thing-card, .local-directory-closed, .local-directory-joined")) {
        const box = element.getBoundingClientRect();
        if (box.width <= 0 || box.height <= 0 || box.right < view.left || box.left > view.right || box.bottom < view.top || box.top > view.bottom) continue;
        const endpoint = ends.has(idOfCard(element));
        const title = endpoint && element.querySelector(".node-title, .thing-head");
        if (title) avoid.push({ box: inView(title.getBoundingClientRect()), weight: 1, priority: true });
        const weight = element.classList.contains("local-directory-joined")
          ? 4
          : element.classList.contains("local-directory-closed")
            ? 2
            : endpoint ? 4 : 1;
        avoid.push({ box: inView(box), weight });
      }
      ({ left, top } = panelBeside(subject, size, room, avoid));
      shown.offset = { x: left - x, y: top - y, ...size };
    }
    this.panel.style.left = left + "px";
    this.panel.style.top = top + "px";
  }

  /** The band the keyboard's focus or a key is on: the band itself, which is the wire's focusable element. */
  private bandAt(target: EventTarget | null): SVGElement | null {
    return target instanceof Element ? target.closest<SVGElement>(".wire-band") : null;
  }

  /**
   * The wire whose reach holds the pointer, where the pointer's target is the map's ground: the view itself or something
   * of the camera's layer that is nothing of a card, no control and no returning lace ({@link BEFORE_A_WIRE}). The hand's
   * own spot is looked through. The wire is found by its route in the picture's units (wire-reach.ts): each band's route
   * is walked once and kept until it changes, and a move measures only to the wires whose boxes hold the pointer.
   * Nothing is written to any wire.
   */
  private bandUnder(target: EventTarget | null, clientX: number, clientY: number): SVGElement | null {
    const layer = this.host.layer();
    let ground = target instanceof Element ? target : null;
    if (ground === this.hand) ground = document.elementsFromPoint(clientX, clientY).find(element => element !== this.hand) ?? null;
    if (!ground || !layer || !(ground === this.host.view || layer.contains(ground)) || ground.closest(BEFORE_A_WIRE)) return null;
    const svg = this.host.overlay.querySelector<SVGSVGElement>("svg");
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return null;
    const at = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    const least = REACH_PX / (this.host.scale() || 1);
    const wires = [...svg.querySelectorAll<SVGElement>(".wire-band")].map(band => {
      const d = band.getAttribute("d") ?? "";
      let kept = this.reaches.get(band);
      if (!kept || kept.d !== d) { kept = { d, reach: reachOf(d) }; this.reaches.set(band, kept); }
      return { wire: band, reach: kept.reach };
    });
    // Lines that are one wire here are found as one: a road is as wide as they are many.
    this.together = [];
    const roads = new Map<string, { band: SVGElement; off: number }[]>();
    for (const { wire, reach } of wires) {
      const road = wire.dataset.road;
      if (road === undefined || !reach || at.x < reach.left - 90 || at.x > reach.right + 90 || at.y < reach.top - 90 || at.y > reach.bottom + 90) continue;
      const off = distanceTo(reach, at.x, at.y);
      if (off <= 90) (roads.get(road) ?? roads.set(road, []).get(road)!).push({ band: wire, off });
    }
    let nearest: { bands: SVGElement[]; off: number } | null = null;
    for (const all of roads.values()) {
      const close = Math.min(...all.map(each => each.off)), here = all.filter(each => each.off < close + 0.8), off = close - here.length * this.host.roadWidth() / 2;
      if (off <= least / 2 && (!nearest || off < nearest.off)) nearest = { bands: here.map(each => each.band), off };
    }
    if (nearest) {
      // The far ends come from the top of the map down, so that one file's lines are together.
      const place = (band: SVGElement): number => Number(band.dataset.toY) * 10_000 + Number(band.dataset.fromY);
      this.together = nearest.bands.sort((a, b) => place(a) - place(b));
      return this.together[0];
    }
    const half = (band: SVGElement): number => Math.max(least, (parseFloat(band.style.getPropertyValue("--wire-width")) || 2) + REACH_OVER_WIRE) / 2;
    return wireAt(wires, at.x, at.y, half, Math.max(least, 48) / 2);
  }

  /** What a line says of itself, or a road of the two folders it runs between and how many lines it is here. */
  private nameOf(band: SVGElement): { says: string; lines: number } {
    const lines = this.together.includes(band) ? this.together.length : 1;
    if (lines < 2) return { says: band.getAttribute("aria-label") ?? "", lines: 1 };
    const road = JSON.parse(band.dataset.road!) as string[], last = (path: string): string => originOf(path).split("/").pop()!;
    return { says: `${last(road.at(-1)!)} uses ${last(road[0])}`, lines };
  }

  /** Stands the hand's spot under the pointer while it is in a wire's reach, and takes it away elsewhere. */
  private point(band: SVGElement | null, at: { x: number; y: number } | null): void {
    const says = band && at ? this.nameOf(band) : null;
    if (says?.says !== this.said?.says || says?.lines !== this.said?.lines) { this.said = says; this.host.pointed(says); }
    if (!band || !at) { if (!this.hand.hidden) this.hand.hidden = true; return; }
    const view = this.host.view.getBoundingClientRect();
    this.hand.style.left = `${at.x - view.left}px`;
    this.hand.style.top = `${at.y - view.top}px`;
    if (this.hand.hidden) this.hand.hidden = false;
  }

  /** A rest begins, goes on or ends as the pointer moves; a drag or active camera/layout motion is no rest, and takes a peek away. */
  private readonly pointerMove = (event: PointerEvent): void => {
    if (!this.host.enabled()) { this.point(null, null); return; }
    if (this.host.dragging() || this.isMoving()) {
      this.cancelRest();
      this.point(null, null);
      if (this.shown && !this.shown.pinned && this.shown.band !== document.activeElement) this.close();
      return;
    }
    const at = { x: event.clientX, y: event.clientY };
    const band = this.bandUnder(event.target, at.x, at.y);
    this.point(band, at);
    this.lookAtRest(band, at, event.target);
  };

  /**
   * Whether a rested pointer's words stay though the pointer is off their wire: it is on the panel, a press begun in the
   * panel is still held, or it is over map ground on its way to the panel from the point the words were asked at
   * (pointerRest.ts). Anything that takes the pointer before a wire (a card, closed folder, or control outside the panel)
   * claims the pointer at once rather than staying dimmed behind a wire's words.
   */
  private keepsWords(at: { x: number; y: number } | null, target: EventTarget | null = null): boolean {
    const shown = this.shown;
    if (!shown || shown.pinned || !at) return false;
    if (this.pressInPanel) return true;
    let element = target instanceof Element ? target : null;
    if (element === this.hand) element = document.elementsFromPoint(at.x, at.y).find(hit => hit !== this.hand) ?? null;
    if (element && this.panel.contains(element)) return true;
    if (element?.closest(BEFORE_A_WIRE)) return false;
    const panel = this.panel.getBoundingClientRect();
    const rect = this.host.layer()?.getBoundingClientRect();
    if (!rect) return false;
    const k = this.host.scale() || 1;
    return onTheWay(at, { x: rect.left + shown.anchor.x * k, y: rect.top + shown.anchor.y * k }, panel);
  }

  private readonly pointerLeave = (): void => {
    this.point(null, null);
    if (!this.host.enabled()) return;
    this.lookAtRest(null, null);
  };

  private lookAtRest(band: SVGElement | null, at: { x: number; y: number } | null, target: EventTarget | null = null): void {
    if (this.isMoving()) {
      this.cancelRest();
      this.point(null, null);
      if (this.shown && !this.shown.pinned && this.shown.band !== document.activeElement) this.close();
      return;
    }
    const now = performance.now();
    this.touched = band;
    if (at) this.touchedAt = at;
    if (band !== this.dismissed) this.dismissed = null;
    this.rest = at ? restAt(this.rest, band?.dataset.connectionKey ?? null, at, now) : NO_REST;
    window.clearTimeout(this.restTimer);
    const due = restsAt(this.rest);
    const rested = restedOn(this.rest, now) !== null ? band : null;
    if (!rested && due !== null && band) this.restTimer = window.setTimeout(() => this.lookAtRest(this.touched, this.touchedAt), Math.max(0, due - now) + 1);
    const shown = this.shown;
    if (shown?.pinned) {
      // A pin's light outlives another hover's: once nothing else is lit, it is lit again.
      this.relight();
      if (this.chosen || !rested || rested === shown.band) return;
    }
    if (rested && rested !== shown?.band && rested !== this.dismissed && this.touchedAt) this.show(rested, this.anchorAt(this.touchedAt.x, this.touchedAt.y), false);
    else if (!rested && shown && !shown.pinned && shown.band !== document.activeElement && !this.keepsWords(at, target)) this.close();
    else if (!rested && shown && !shown.pinned) this.relight();
  }

  /** A press begins: on a band, or elsewhere; either way the map's own pan goes on as before. */
  private readonly pointerDown = (event: PointerEvent): void => {
    if (!this.host.enabled() || !event.isPrimary) return;
    if (event.target instanceof Node && this.panel.contains(event.target)) { this.press = null; this.pressInPanel = true; return; }
    this.press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, band: this.bandUnder(event.target, event.clientX, event.clientY) };
  };

  /** A press ends: one that did not travel pins a band's words, or lets go of a pin when it was made elsewhere. */
  private readonly pointerUp = (event: PointerEvent): void => {
    const press = this.press;
    this.pressInPanel = false;
    if (!press || press.pointerId !== event.pointerId) return;
    this.press = null;
    if (!this.host.enabled() || Math.hypot(event.clientX - press.x, event.clientY - press.y) > PRESS_SLOP) return;
    if (press.band && press.band.isConnected) {
      this.show(press.band, this.anchorAt(press.x, press.y), true);
      // The words can come up under the finger, and the click a browser makes of a touch as it lifts chooses nothing there.
      if (event.pointerType === "touch") {
        const lifted = (click: MouseEvent): void => { if (click.detail !== 0) { click.preventDefault(); click.stopImmediatePropagation(); } };
        window.addEventListener("click", lifted, { capture: true, once: true });
        window.addEventListener("pointerdown", () => window.removeEventListener("click", lifted, true), { capture: true, once: true });
      }
    } else if (this.shown?.pinned) this.close();
  };

  private readonly pointerCancel = (): void => { this.press = null; this.pressInPanel = false; };

  /** The keyboard's focus on a band shows its words at once, at the middle of its wire. */
  private readonly focusIn = (event: FocusEvent): void => {
    const band = this.bandAt(event.target);
    if (!band || !this.host.enabled()) return;
    if (this.shown?.band === band) return;
    this.show(band, this.anchorOfBand(band), false);
  };

  private readonly focusOut = (event: FocusEvent): void => {
    const band = this.bandAt(event.target);
    if (!band || this.shown?.band !== band || this.shown.pinned) return;
    if (event.relatedTarget instanceof Element && this.bandAt(event.relatedTarget)) return;
    this.close();
  };

  /**
   * The end of the layout an arrow key points toward: the page's side it names, read through the picture's one mapping
   * (reading-direction.ts), so that Right is the page's right in a picture as laid out and in one mirrored.
   */
  private toward(key: string): LayoutEnd {
    return layoutEndAt(key === "ArrowRight" ? "right" : "left", !!this.host.layer()?.hasAttribute(READS_ATTRIBUTE));
  }

  /**
   * The bands of a card toward one end of the layout, top to bottom by where they meet it: toward its end, the wires
   * to what uses the card; toward its start, the wires from what it uses.
   */
  private bandsOf(cardId: string, side: LayoutEnd): SVGElement[] {
    const end = side === "end" ? "targetId" : "sourceId";
    const y = side === "end" ? "fromY" : "toY";
    return [...this.host.overlay.querySelectorAll<SVGElement>(".wire-band:not(.run-band)")]
      .filter(band => band.dataset[end] === cardId)
      .sort((a, b) => Number(a.dataset[y]) - Number(b.dataset[y]));
  }

  private cardOf(id: string | undefined): HTMLElement | null {
    return id ? this.host.container.querySelector<HTMLElement>(thingCard(id)) : null;
  }

  private readonly keyDown = (event: KeyboardEvent): void => {
    if (!this.host.enabled() || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const band = this.bandAt(target);
    if (!band && target.matches(".node-card, .thing-folder") && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
      const side = this.toward(event.key);
      const first = this.bandsOf(idOfCard(target as HTMLElement) ?? "", side)[0];
      if (!first) return;
      event.preventDefault();
      this.walkFrom = target as HTMLElement;
      first.dataset.walk = side;
      (first as unknown as HTMLElement).focus({ preventScroll: true });
      return;
    }
    if (!band) return;
    const side: LayoutEnd = band.dataset.walk === "start" ? "start" : "end";
    const cardId = side === "end" ? band.dataset.targetId : band.dataset.sourceId;
    if (event.key === "Tab" && !event.shiftKey && this.shown?.pinned) {
      const first = this.panel.querySelector<HTMLElement>(this.shown.folded ? ".wire-end" : "select, button");
      if (first) { event.preventDefault(); first.focus({ preventScroll: true }); }
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.show(band, this.anchorOfBand(band), true);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const bands = this.bandsOf(cardId ?? "", side);
      const at = bands.indexOf(band);
      const next = bands[Math.max(0, Math.min(bands.length - 1, at + (event.key === "ArrowDown" ? 1 : -1)))];
      if (next && next !== band) { next.dataset.walk = side; (next as unknown as HTMLElement).focus({ preventScroll: true }); }
    } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      // On to the card on that side of the page: toward the layout's end the file that uses, toward its start the file
      // that offers.
      const card = this.cardOf(this.toward(event.key) === "end" ? band.dataset.sourceId : band.dataset.targetId);
      if (!card) return;
      event.preventDefault();
      this.host.ride(band, idOfCard(card) ?? "", true);
      this.close();
      card.focus({ preventScroll: true });
    } else if (event.key === "Escape") {
      if (this.shown?.pinned) return; // the window's Escape lets go of the pin first
      const card = this.walkFrom?.isConnected ? this.walkFrom : this.cardOf(cardId);
      if (!card) return;
      event.preventDefault();
      this.close();
      card.focus();
    }
  };

  /**
   * Escape takes a rested pointer's words away where the pointer stands (*dismissible*), and nothing else with them:
   * the reader, a pin or a menu below stays for the next Escape. Words shown for the keyboard's focus are the walk's
   * own Escape's, above.
   */
  private readonly dismiss = (event: KeyboardEvent): void => {
    const shown = this.shown;
    if (event.key !== "Escape" || !shown || shown.pinned || shown.band === document.activeElement) return;
    event.preventDefault();
    event.stopPropagation();
    this.dismissed = shown.band;
    this.close();
  };

  /** Escape lets go of a pinned answer, unless a surface above took it. */
  private readonly escape = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || event.defaultPrevented || !this.shown?.pinned) return;
    event.preventDefault();
    const list = this.panel.querySelector("select");
    if (this.chosen && list) {
      list.selectedIndex = 0;
      list.dispatchEvent(new Event("change"));
      list.focus({ preventScroll: true });
    } else this.dismissPin();
  };

  /** Dropping a pin by keyboard resumes the walk at the same wire, including from inside its panel. */
  private dismissPin(): void {
    const band = this.shown?.band, road = (this.shown?.together.length ?? 0) > 1;
    const focused = band && (document.activeElement === band || this.panel.contains(document.activeElement))
      && document.activeElement?.matches(":focus-visible");
    this.close();
    // The contents of a road were asked for with a pointer: there is no walk along one wire to go back to.
    if (focused && road) this.host.view.focus({ preventScroll: true });
    else if (focused) {
      if (document.activeElement === band) this.show(band, this.anchorOfBand(band), false);
      else band.focus({ preventScroll: true });
    }
  }
}
