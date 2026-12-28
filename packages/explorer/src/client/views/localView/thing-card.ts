/**
 * Builds the cards of a picture that something is held in: a file with its names under one another, a folder with the
 * files that matter here, and an open name's sheet. Each name has two pins, a circle at its left for what it uses and a
 * square at its right for what uses it, and a line begins and ends at a pin and nowhere else. A pin no line ends at is
 * hollow. A held card says every name; any other says the names that are touched, and how many more it has.
 *
 * Every pressable line carries `data-key`, so a press can be held under the pointer while the picture changes round it.
 */

import { symbolName } from "@live-documentation/engine/live-docs/document";

import type { ExplorerNodePayload } from "../../../shared/types";
import { setSeamedText } from "../../dom";
import { INTERNAL_SYMBOL } from "../pin-state";
import { CLOSE_MARKUP, createNodeCard, formatOpeningBadge, type CardContext } from "./card-factory";
import { chevronMarkup } from "./directory-handle";
import { holdsOf, type Sheet } from "./sheets";
import { countOf } from "./word-seams";

let ruler: CanvasRenderingContext2D | null = null;
/** Say how wide a card's title is at its own size, so that the stylesheet can grow it far out as far as the card has room. */
function sayTitleWidth(card: HTMLElement, title: string, beside = 0): void {
  if (!ruler) {
    ruler = document.createElement("canvas").getContext("2d");
    if (ruler) ruler.font = `650 15px ${getComputedStyle(document.body).fontFamily}`;
  }
  card.style.setProperty("--title-wide", String(Math.ceil((ruler?.measureText(title).width ?? title.length * 8) + beside)));
}

/** The sign of what opens: a folder's chevron, which points down once it is open. Pressed again, it goes back in. */
function openSign(size = 11, open = true): HTMLElement {
  const sign = document.createElement("span");
  sign.className = "thing-sign";
  sign.innerHTML = chevronMarkup(open, size);
  return sign;
}

/** One of a line's two pins: a circle at its left, where what it uses comes in, or a square at its right, where what it offers goes out. */
function pinOf(side: "inbound" | "outbound"): HTMLElement {
  const pin = document.createElement("i");
  pin.className = `symbol-anchor dot ${side}`;
  return pin;
}

/** What a card does not say, counted: a press brings it. Below zero, what a press puts back. */
function moreOf(count: number, noun: string, title: string, press: () => void): HTMLButtonElement {
  const more = document.createElement("button");
  more.type = "button";
  more.className = "local-disclosure thing-more";
  more.textContent = `${count < 0 ? "\u2212" : "+"}${countOf(Math.abs(count), noun)}`;
  more.title = title;
  more.addEventListener("click", event => { event.stopPropagation(); press(); });
  return more;
}

/** The cross a file's card has at its upper corner, for what came out of another card: the second way to put it back. */
function closeButton(name: string, press: () => void): HTMLElement {
  const actions = document.createElement("div"), close = document.createElement("button");
  actions.className = "local-card-actions";
  close.type = "button";
  close.className = "local-file-close";
  close.title = `Close ${name}`;
  close.setAttribute("aria-label", close.title);
  close.innerHTML = CLOSE_MARKUP;
  close.addEventListener("click", event => { event.stopPropagation(); press(); });
  actions.append(close);
  return actions;
}

let pen: CanvasRenderingContext2D | null = null;
/**
 * A name or a route too long for its card loses its middle: names that begin alike differ at their end. The whole of it is
 * its tooltip, and what paper says. The page is asked how wide each one is once, before any is cut; how much of it fits is
 * worked out from its letters. Asking the page at every try took four seconds for a card of 138 names.
 */
export function cutMiddles(card: HTMLElement): void {
  pen ??= document.createElement("canvas").getContext("2d");
  const long = [...card.querySelectorAll<HTMLElement>(".local-file-name, .symbol-label-text, .thing-name > span:last-child, .thing-row > span:not(.thing-sign), .node-tests__item, .symbol-doorway-badge__label")].flatMap(box => {
    const wide = box.scrollWidth, room = box.clientWidth, text = box.querySelector<HTMLElement>(".local-file-name-text") ?? box;
    return wide <= room ? [] : [{ box, text, whole: text.textContent, wide, room, font: getComputedStyle(text).font }];
  });
  for (const { box, text, whole, wide, room, font } of long) {
    if (pen) pen.font = font;
    const letters = (some: string): number => pen ? pen.measureText(some).width : some.length, unit = wide / letters(whole);
    const cut = (keep: number): string => `${whole.slice(0, Math.ceil(keep / 2))}\u2026${whole.slice(whole.length - Math.floor(keep / 2))}`;
    let least = 1, most = whole.length - 1;
    while (least < most) {
      const keep = Math.ceil((least + most) / 2);
      // At another zoom the same letters are a fraction of a pixel wider.
      if (letters(cut(keep)) * unit <= room - 2) least = keep; else most = keep - 1;
    }
    box.dataset.whole = whole;
    if (!box.closest("button[title]")) box.title ||= whole;
    text.textContent = cut(least);
  }
}

/** More names than this that nothing uses, and that use nothing, are counted on a held card, and not said until asked for. */
const QUIET = 12;
/** The names of a file that nothing in the scan touches, and nothing here. */
const quietOf = (node: ExplorerNodePayload, look: Pick<FileLook, "alone" | "touched">): string[] => (node.publicSymbols ?? []).filter(symbol => look.alone.has(symbol) && !look.touched.has(symbol));
/** How many of these names a held card says when it is asked for them all. */
export const quietNames = (node: ExplorerNodePayload, look: Pick<FileLook, "alone" | "touched">): number => { const { length } = quietOf(node, look); return length > QUIET ? length : 0; };

/** How a file's card is drawn in this picture. */
export interface FileLook {
  held: boolean;
  /** Whether a card of few names says them all, as it does among the folders. */
  small?: boolean;
  /** The names something here touches, by their name on the card; Internals, where the file uses something the scan gives to none of them. */
  touched: ReadonlySet<string>;
  /** The touched names in the order their rows stand in, where that is not the file's own. */
  order?: readonly string[];
  /** The names whose sheets are open. */
  open: ReadonlySet<string>;
  /** The names no reference in the whole scan touches. */
  alone: ReadonlySet<string>;
  about?: string;
  /** How many of its references the display filters keep off the map, the file at the other end being hidden by them. */
  filtered?: number;
  toggleSheet(symbol: string): void;
  /** On a held card, whether its many quiet names were asked for, and the press that asks and takes it back. */
  quiet?: { shown: boolean; toggle: () => void };
  /** How many columns those names are read down in. */
  columns?: number;
  /** For a file that stands twice here: the way to where it stands as well; on its twin also the name the twin has among the things. */
  twin?: { id?: string; held: boolean; go: () => void };
}

const TWIN_SIGN = '<svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true"><rect x="0.75" y="0.75" width="9" height="7.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="6.25" y="3.75" width="9" height="7.5" rx="1.6" fill="currentColor" stroke="var(--ground-card)" stroke-width="1"/></svg>';
/** The sign of a file that stands twice: two frames, one half behind the other. A press goes to the other. */
function twinSign(name: string, press: () => void): HTMLButtonElement {
  const sign = document.createElement("button");
  sign.type = "button";
  sign.className = "thing-twin-sign";
  sign.innerHTML = TWIN_SIGN;
  sign.title = `Go to the other ${name}`;
  sign.setAttribute("aria-label", sign.title);
  sign.addEventListener("click", event => { event.stopPropagation(); press(); });
  return sign;
}

/** A file's card. A press on a name holds the light on it, and the same press lets it go; its pin is beside it. */
export function createFileThing(context: CardContext, node: ExplorerNodePayload, look: FileLook): HTMLElement {
  const own = node.publicSymbols ?? [];
  const parts = new Map((node.publicSymbolsExtended ?? []).map(symbol => [symbol.name, holdsOf(symbol)]));
  const asked = (symbol: string): boolean => look.open.has(symbol) || context.presentation(node).isDirectlyPinned(symbol);
  const quiet = quietOf(node, look), folds = look.held && quiet.length > QUIET;
  const counted = new Set(folds && !look.quiet?.shown ? quiet.filter(symbol => !asked(symbol)) : []);
  const said = new Set((look.held || look.small && own.length <= 4 ? own : own.filter(symbol => look.touched.has(symbol) || asked(symbol))).filter(symbol => !counted.has(symbol)));
  const internals = look.touched.has(INTERNAL_SYMBOL);
  const card = createNodeCard(context, node, "center", symbol => symbol === INTERNAL_SYMBOL ? internals : said.has(symbol));
  card.classList.add("thing-card", "thing-file");
  card.classList.toggle("thing-held", look.held || look.twin?.held === true);
  if (look.twin) {
    const { id, go } = look.twin, title = card.querySelector<HTMLElement>(".node-title");
    if (id !== undefined) { card.dataset.twin = id; card.classList.add("thing-twin"); }
    title?.append(twinSign(node.name, go));
  }
  const tests = card.querySelector(".node-tests"), [, ...others] = tests?.querySelectorAll(".node-tests__item") ?? [];
  if (!look.held) tests?.remove();
  else if (others.length) {
    // The tests of a file are one line: the first of them, and how many more.
    const more = tests!.querySelector(".node-tests__more") ?? tests!.appendChild(Object.assign(document.createElement("span"), { className: "node-tests__more", textContent: "+0" }));
    more.textContent = `+${Number(more.textContent.slice(1)) + others.length}`;
    for (const other of others) other.remove();
  }
  sayTitleWidth(card, node.name);
  card.querySelector(".local-file-name-room")?.remove();
  if (look.about) card.querySelector(".node-title")?.after(aboutOf(look.about, () => context.readNode(node)));
  const symbols = card.querySelector<HTMLElement>(".node-symbols")!, grid = symbols.querySelector<HTMLElement>(".symbol-grid");
  if (internals) symbols.querySelector(".node-meta:not(.local-unsupported)")?.remove();
  if (look.filtered) {
    const note = document.createElement("span");
    note.className = "local-disclosure";
    note.textContent = `${countOf(look.filtered, "connection")} hidden by filters`;
    card.append(note);
  }
  if (!grid) return card;
  for (const row of grid.querySelectorAll<HTMLElement>(".symbol-row")) {
    const symbol = row.dataset.symbol!, open = look.open.has(symbol), said = symbolName({ name: symbol });
    row.dataset.key = symbol;
    row.classList.toggle("thing-open", open);
    row.classList.toggle("thing-alone", look.alone.has(symbol) && !open);
    const pin = row.querySelector<HTMLElement>(".local-symbol-pin");
    if (!parts.get(symbol) || !pin || look.twin?.id !== undefined) continue;
    const opens = document.createElement("button");
    opens.type = "button";
    opens.className = "thing-opens";
    opens.append(openSign(11, open));
    opens.title = open ? `Close ${said}` : `What ${said} is made of`;
    opens.setAttribute("aria-label", opens.title);
    opens.setAttribute("aria-expanded", String(open));
    opens.addEventListener("click", event => { event.stopPropagation(); look.toggleSheet(symbol); });
    pin.before(opens);
  }
  for (const name of look.order ?? []) grid.append(...grid.querySelectorAll(`:scope > [data-key="${CSS.escape(name)}"]`));
  if (!said.size && !internals) grid.remove();
  // What a card counts stands under what it says, at a moment of the history as today.
  symbols.append(...symbols.querySelectorAll(":scope > .local-symbols-unkept"));
  const rest = own.length - said.size;
  if (folds) {
    const shown = look.quiet?.shown === true, more = moreOf(shown ? -quiet.length : counted.size, "symbol", `${shown ? "Hide" : "Show"} the names of ${node.name} that nothing uses`, () => look.quiet?.toggle());
    more.dataset.key = REST;
    symbols.append(more);
    if (shown) {
      // Under the line that brought them, so that the press which takes them back is where the hand is.
      const block = document.createElement("div");
      block.className = "thing-names";
      if (look.columns !== undefined && look.columns > 1) { card.dataset.wide = String(look.columns); inColumns(block, quiet.length, look.columns); }
      for (const name of quiet) block.append(...grid.querySelectorAll(`:scope > [data-key="${CSS.escape(name)}"]`));
      symbols.append(block);
    }
  } else if (rest > 0) symbols.append(moreOf(rest, "symbol", `Pin ${node.name}, with every symbol`, () => context.togglePinnedSymbol(node.id, "*")));
  return card;
}

/** The empty place of a file that is named and is not there: its name, in a frame with nothing in it. */
export function createMissingThing(node: ExplorerNodePayload, hold: () => void): HTMLElement {
  const card = document.createElement("div"), hub = document.createElement("div"), title = document.createElement("div"), name = document.createElement("button"), text = document.createElement("span");
  card.className = "node-card thing-card thing-file thing-missing";
  card.dataset.id = node.id;
  card.tabIndex = -1;
  card.setAttribute("role", "group");
  hub.className = "symbol-anchor hub outbound";
  title.className = "node-title";
  name.type = "button";
  name.className = "local-file-name";
  name.title = `No file here: ${node.codeRelativePath}`;
  card.setAttribute("aria-label", name.title);
  name.setAttribute("aria-label", name.title);
  name.setAttribute("aria-pressed", "false");
  name.addEventListener("click", event => { event.stopPropagation(); hold(); });
  text.className = "local-file-name-text";
  setSeamedText(text, node.name);
  name.append(text);
  title.append(name);
  card.append(hub, title);
  sayTitleWidth(card, node.name);
  card.addEventListener("click", event => event.stopPropagation());
  return card;
}

/** One file or folder that a folder's card names or counts. */
export interface FolderEntry {
  id: string;
  name: string;
  path: string;
  kind: string;
  folder: boolean;
  /** Said by name; else counted. */
  said: boolean;
  /** Touched by what is held; the rest stand back. */
  touched: boolean;
  /** Standing on the map as its own card. */
  out: boolean;
  /** How many files a folder holds. */
  holds: number;
  /** Whether it stands a second time in this picture. */
  twice?: boolean;
}

/** Stand a list's names in so many columns, read down one and then the next. */
function inColumns(list: HTMLElement, count: number, columns: number): void {
  list.style.setProperty("--name-rows", String(Math.max(1, Math.ceil(count / columns))));
}

/** The line of a card that counts what it does not name. No name and no path is spelt so. */
export const REST = "../+";

/** What a folder says by name beside its cards. */
export interface FolderLook {
  path: string;
  name: string;
  entries: readonly FolderEntry[];
  /** How many columns its names are read down in. */
  columns: number;
  /** How many of the first stood before all of it was asked for. The line that asked follows them, and takes it back. */
  early: number;
  press: (entry: FolderEntry) => void;
  /** Show everything in it, or only what is connected. */
  toggle: () => void;
}

/** The lines of a folder: the files in it that matter here by name, each with its pins, and how many others. Its name is its outline's. */
export function createFolderThing(look: FolderLook): HTMLElement {
  const card = document.createElement("div");
  card.className = "thing-card thing-folder";
  card.dataset.directory = look.path;
  card.tabIndex = -1;
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", look.path || look.name);
  const said = look.entries.filter(entry => entry.said), rest = look.entries.filter(entry => !entry.said);
  if (said.length) {
    const list = document.createElement("div");
    list.className = "thing-names";
    if (look.columns > 1) { card.dataset.wide = String(look.columns); inColumns(list, said.length + Number(look.early > 0), look.columns); }
    /** The files that are only counted, or were, share one line. While they are counted it has one pin on each side for them all. */
    const line = (count: number, title: string): HTMLElement => {
      const row = document.createElement("div");
      row.className = "thing-row thing-rest";
      row.dataset.key = REST;
      const more = moreOf(count, "file", title, look.toggle);
      row.append(...count > 0 ? [pinOf("inbound"), more, pinOf("outbound")] : [more]);
      return row;
    };
    for (const [index, entry] of said.entries()) {
      if (look.early && index === look.early) list.append(line(look.early - said.length, `Show less of ${look.name}`));
      const row = document.createElement("button");
      row.type = "button";
      row.className = "thing-row";
      row.dataset.key = entry.id;
      row.dataset.kind = entry.kind;
      row.dataset[entry.folder ? "copyDirectory" : "copyFile"] = entry.path;
      row.classList.toggle("thing-open", entry.out);
      row.classList.toggle("thing-alone", !entry.touched && !entry.out);
      row.setAttribute(entry.folder ? "aria-expanded" : "aria-pressed", String(entry.folder && entry.out));
      row.title = entry.path;
      const label = document.createElement("span");
      setSeamedText(label, entry.name);
      if (entry.folder) row.append(openSign(11, entry.out), label);
      else row.append(pinOf("inbound"), label, ...entry.twice ? [Object.assign(document.createElement("i"), { className: "thing-twin-sign", innerHTML: TWIN_SIGN })] : [], pinOf("outbound"));
      row.addEventListener("click", event => { event.stopPropagation(); look.press(entry); });
      list.append(row);
    }
    if (rest.length) list.append(line(rest.length, `Show everything in ${look.name}`));
    card.append(list);
    // Too far out to read its lines, a list says what it is a list of, as large as a card says its title.
    list.dataset.says = `${look.name}  ${countOf(look.entries.length, "file")}`;
    sayTitleWidth(card, list.dataset.says);
  }
  card.addEventListener("click", event => event.stopPropagation());
  return card;
}

/** What a sheet's presses do. */
export interface SheetActions {
  open: ReadonlySet<string>;
  /** The symbols of its file that are pinned by name. */
  pinned: ReadonlySet<string>;
  close: () => void;
  toHome: () => void;
  /** Read on where the card cuts its author's words off. */
  read: () => void | Promise<void>;
  toggle: (key: string) => void;
  /** Hold the light on a line, which then says where its name goes on. */
  hold: (key: string) => void;
  /** For a type of another file that stands here too: the way to it. */
  twin?: () => void;
}

/** What an author wrote, in as many lines as the card gives it. Where those cut it off, pressing it reads on in the reader. */
function aboutOf(text: string, read: () => void | Promise<void>): HTMLElement {
  const about = document.createElement("p"), isCut = (): boolean => about.scrollHeight > about.clientHeight + 1;
  about.className = "thing-about";
  about.textContent = text;
  about.addEventListener("pointerenter", () => about.classList.toggle("thing-about--cut", isCut()));
  about.addEventListener("click", event => {
    if (!isCut() || getSelection()?.toString()) return;
    event.stopPropagation();
    void read();
  });
  return about;
}

/** An open name: its title, the file that declares it, what its author wrote, and its parts. */
export function createSheet(sheet: Sheet, about: string | undefined, actions: SheetActions): HTMLElement {
  const card = document.createElement("section");
  card.className = "thing-card thing-sheet";
  card.classList.toggle("thing-sheet--many", sheet.many);
  card.dataset.sheet = sheet.key;
  const title = symbolName({ name: sheet.title });
  sayTitleWidth(card, title, 17);
  card.setAttribute("aria-label", title);
  const head = document.createElement("div");
  head.className = "thing-head";
  const name = document.createElement("button");
  name.type = "button";
  name.className = "thing-name";
  const text = document.createElement("span");
  setSeamedText(text, title);
  name.append(openSign(12), text);
  name.title = `Close ${title}`;
  name.setAttribute("aria-expanded", "true");
  name.addEventListener("click", event => { event.stopPropagation(); actions.close(); });
  const home = document.createElement("button");
  home.type = "button";
  home.className = "thing-home";
  setSeamedText(home, sheet.home.name);
  home.title = sheet.home.codeRelativePath;
  home.addEventListener("click", event => { event.stopPropagation(); actions.toHome(); });
  head.append(name);
  card.append(head);
  card.addEventListener("click", event => event.stopPropagation());
  head.append(home, ...actions.twin ? [twinSign(sheet.home.name, actions.twin)] : [], closeButton(title, actions.close));
  card.classList.toggle("thing-twin", actions.twin !== undefined);
  if (about) card.append(aboutOf(about, actions.read));
  const list = document.createElement("div");
  list.className = "thing-names thing-parts";
  const declared = new Map((sheet.home.publicSymbolsExtended ?? []).map(symbol => [symbol.name, symbol]));
  for (const { key, part, holds, gives, symbol } of sheet.parts) {
    // A line that holds more opens. One that holds a value itself can be followed to where its name goes on.
    const isValue = !holds && part.name !== "" && (part.role === undefined || part.role === "takes"), row = document.createElement(holds || isValue ? "button" : "div");
    row.className = "thing-row";
    if (row instanceof HTMLButtonElement) {
      row.type = "button";
      row.setAttribute(holds ? "aria-expanded" : "aria-pressed", String(holds > 0 && actions.open.has(key)));
      row.addEventListener("click", event => { event.stopPropagation(); if (holds) actions.toggle(key); else actions.hold(key); });
    }
    row.dataset.key = key;
    row.classList.toggle("thing-open", actions.open.has(key));
    row.classList.toggle("thing-pinned", symbol !== undefined && actions.pinned.has(symbol));
    if (part.role) row.dataset.role = part.role;
    const door = symbol === undefined ? null : formatOpeningBadge(declared.get(symbol));
    row.classList.toggle("symbol-doorway", door !== null);
    row.title = [door?.tooltip, part.summary].filter(Boolean).join("\n");
    if (part.name) {
      const label = document.createElement("span");
      label.className = "thing-part";
      setSeamedText(label, part.name);
      if (part.optional) label.append(Object.assign(document.createElement("em"), { textContent: "?" }));
      row.append(label);
    }
    if (gives || part.type && part.type !== "{}") {
      const type = document.createElement("span");
      type.className = gives ? "thing-type thing-gives" : "thing-type";
      setSeamedText(type, gives ?? part.type!);
      row.append(type);
    }
    if (holds) row.append(openSign(11, actions.open.has(key)));
    list.append(row);
  }
  card.append(list);
  return card;
}
