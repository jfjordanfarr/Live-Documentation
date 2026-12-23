/**
 * Builds the cards of a picture that something is held in: a file with its names in short columns, a folder with the
 * files that matter here, and an open name's sheet. A held card says every name. Any other says the names that are
 * touched and keeps the rest as cells, the mark a closed folder already uses for "this holds something".
 *
 * Every pressable line carries `data-key`, so a press can be held under the pointer while the picture changes round it.
 */

import { symbolName } from "@live-documentation/engine/live-docs/document";

import type { ExplorerNodePayload } from "../../../shared/types";
import { setSeamedText } from "../../dom";
import { CLOSE_MARKUP, createNodeCard, formatOpeningBadge, type CardContext } from "./card-factory";
import { parentDirectory } from "./directory-bands";
import { chevronMarkup } from "./directory-handle";
import { holdsOf, ownersIn, type Sheet } from "./sheets";
import { ABOVE, nameColumns } from "./things";
import { countOf } from "./word-seams";

/** At most this many cells are drawn for what a name holds; the last ones fade where it holds more. */
const MOST_CELLS = 9;

let ruler: CanvasRenderingContext2D | null = null;
/** Say how wide a card's title is at its own size, so that the stylesheet can grow it far out as far as the card has room. */
function sayTitleWidth(card: HTMLElement, title: string, beside = 0): void {
  if (!ruler) {
    ruler = document.createElement("canvas").getContext("2d");
    if (ruler) ruler.font = `650 15px ${getComputedStyle(document.body).fontFamily}`;
  }
  card.style.setProperty("--title-wide", String(Math.ceil((ruler?.measureText(title).width ?? title.length * 8) + beside)));
}

/** What a closed name holds, in the closed folder's own cells, small. */
function cellsOf(count: number): HTMLElement {
  const cells = document.createElement("span");
  cells.className = "thing-holds";
  cells.classList.toggle("thing-holds--more", count > MOST_CELLS);
  cells.setAttribute("aria-hidden", "true");
  for (let i = 0; i < Math.min(count, MOST_CELLS); i++) cells.append(document.createElement("i"));
  return cells;
}

/** The sign of what is open: the chevron that points down on an opened folder. Pressed again, it goes back in. */
function openSign(size = 11): HTMLElement {
  const sign = document.createElement("span");
  sign.className = "thing-sign";
  sign.innerHTML = chevronMarkup(true, size);
  return sign;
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

/** The folder a card lies in, beside its title: a press brings that folder out, and the same press puts it back. */
function folderAbove(folder: string, open: boolean, press: () => void): HTMLButtonElement {
  const button = document.createElement("button"), text = document.createElement("span");
  button.type = "button";
  button.className = "node-path thing-above";
  button.dataset.key = ABOVE;
  button.dataset.copyDirectory = folder;
  button.classList.toggle("thing-open", open);
  button.setAttribute("aria-expanded", String(open));
  button.title = `${open ? "Close" : "Open"} ${folder}`;
  setSeamedText(text, folder);
  button.append(...open ? [openSign()] : [], text);
  button.addEventListener("click", event => { event.stopPropagation(); press(); });
  return button;
}

/** Stand a list's lines in columns, read down and then across. */
function inColumns(list: HTMLElement, count: number, columns = nameColumns(count)): void {
  list.style.setProperty("--name-rows", String(Math.max(1, Math.ceil(count / columns))));
}

/** Give a list drawn wider than its card as many columns as the card has room for, and never fewer than one. */
export function fitColumns(card: HTMLElement): void {
  for (const list of card.querySelectorAll<HTMLElement>(".symbol-grid, .thing-names")) {
    const count = list.childElementCount, rows = Number(list.style.getPropertyValue("--name-rows")) || 1;
    for (let columns = Math.ceil(count / rows) - 1; columns >= 1 && list.scrollWidth > list.clientWidth + 1; columns--) inColumns(list, count, columns);
  }
}

/** How a file's card is drawn in this picture. */
export interface FileLook {
  held: boolean;
  /** The names something held touches, by their name on the card. */
  touched: ReadonlySet<string>;
  /** The names whose sheets are open. */
  open: ReadonlySet<string>;
  /** The names no reference in the whole scan touches. */
  alone: ReadonlySet<string>;
  /** Names inside others that this card says itself: on a path, where a step starts and ends. */
  members?: ReadonlySet<string>;
  about?: string;
  /** How many of its references the display filters keep off the map, the file at the other end being hidden by them. */
  filtered?: number;
  toggleSheet(symbol: string): void;
  /** The folder it lies in, where a press can bring that out, and whether it came out of this card. */
  above?: { open: boolean; press: () => void };
}

/** A file's card. A name that holds something opens it; one that holds nothing opens its description. */
export function createFileThing(context: CardContext, node: ExplorerNodePayload, look: FileLook): HTMLElement {
  const owners = ownersIn(node);
  const own = (node.publicSymbols ?? []).filter(symbol => !owners.has(symbol) || look.members?.has(symbol));
  const parts = new Map((node.publicSymbolsExtended ?? []).map(symbol => [symbol.name, holdsOf(symbol)]));
  // A small card says every name: cells for two or three names would hide more than they save.
  const said = new Set(look.held || own.length <= 4 ? own : own.filter(symbol => look.touched.has(symbol) || look.members?.has(symbol) || look.open.has(symbol)
    || context.presentation(node).isDirectlyPinned(symbol)));
  const card = createNodeCard({
    ...context,
    readNode: (file, symbol) => symbol !== undefined && parts.get(symbol) ? look.toggleSheet(symbol) : context.readNode(file, symbol)
  }, node, "center", symbol => said.has(symbol));
  card.classList.add("thing-card", "thing-file");
  card.classList.toggle("thing-held", look.held);
  card.querySelector(".node-directory")?.remove();
  if (!look.held) card.querySelector(".node-tests")?.remove();
  sayTitleWidth(card, node.name);
  // The folder stands beside the name it belongs to, on one line; the whole path is the card's tooltip.
  const path = card.querySelector<HTMLElement>(".node-path")!, folder = parentDirectory(node.codeRelativePath);
  if (look.above && folder !== "") {
    path.remove();
    card.querySelector(".local-file-name")!.after(folderAbove(folder, look.above.open, look.above.press));
  } else {
    setSeamedText(path, folder);
    path.hidden = folder === "";
    card.querySelector(".local-file-name")!.after(path);
  }
  card.querySelector(".local-file-name-room")?.remove();
  if (look.about) card.querySelector(".node-title")?.after(aboutOf(look.about, () => context.readNode(node)));
  if (look.filtered) {
    const note = document.createElement("span");
    note.className = "local-disclosure";
    note.textContent = `${countOf(look.filtered, "connection")} hidden by filters`;
    card.append(note);
  }
  const grid = card.querySelector<HTMLElement>(".symbol-grid");
  if (!grid) return card;
  for (const row of grid.querySelectorAll<HTMLElement>(".symbol-row")) {
    const symbol = row.dataset.symbol!;
    row.dataset.key = symbol;
    row.classList.toggle("thing-open", look.open.has(symbol));
    row.classList.toggle("thing-alone", look.alone.has(symbol) && !look.open.has(symbol));
    const label = row.querySelector<HTMLElement>(".symbol-label"), holds = parts.get(symbol) ?? 0;
    if (!label || !holds) continue;
    label.setAttribute("aria-expanded", String(look.open.has(symbol)));
    label.title = `${look.open.has(symbol) ? "Close" : "Open"} ${symbolName({ name: symbol })}`;
    label.after(look.open.has(symbol) ? openSign() : cellsOf(holds));
  }
  inColumns(grid, said.size);
  if (!said.size) grid.remove();
  // A line to a member ends at the name that holds it.
  for (const [member, owner] of owners) if (!said.has(member)) for (const side of ["inbound", "outbound"]) {
    const anchor = grid.querySelector<HTMLElement>(`.symbol-row[data-symbol="${CSS.escape(owner)}"] > .symbol-anchor.${side}`);
    if (anchor) context.registerAnchor(node.id, "center", `${side}:${member}`, anchor);
  }
  const rest = own.filter(symbol => !said.has(symbol));
  if (rest.length) {
    const cells = cellsButton(`Pin ${node.name}, with its other ${rest.length} names`, rest.map(symbol => ({ key: symbol, name: symbolName({ name: symbol }), idle: look.alone.has(symbol) })), symbol => {
      if (symbol === null) context.togglePinnedSymbol(node.id, "*");
      else if (parts.get(symbol)) look.toggleSheet(symbol);
      else void context.readNode(node, symbol);
    });
    card.insertBefore(cells, card.querySelector(":scope > .node-tests"));
  }
  return card;
}

/** One name not said on its card. */
interface Cell { key: string; name: string; kind?: string; idle: boolean }

/**
 * The names a card keeps back, a cell for each: one button, since a cell is far smaller than a finger, that brings every
 * name forward. A press that does land on one cell is a press on its name, which its tooltip says.
 */
function cellsButton(label: string, all: readonly Cell[], press: (key: string | null) => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "thing-cells";
  button.setAttribute("aria-label", label);
  for (const { key, name, kind, idle } of all) {
    const cell = document.createElement("i");
    cell.className = "thing-cell";
    cell.dataset.key = key;
    if (kind) cell.dataset.kind = kind;
    cell.classList.toggle("thing-alone", idle);
    cell.title = name;
    button.append(cell);
  }
  button.addEventListener("click", event => { event.stopPropagation(); press((event.target as Element).closest<HTMLElement>(".thing-cell")?.dataset.key ?? null); });
  return button;
}

/** One file or folder that a folder's card names or keeps as a cell. */
export interface FolderEntry {
  id: string;
  name: string;
  path: string;
  kind: string;
  folder: boolean;
  /** Said by name; else a cell. */
  said: boolean;
  /** Touched by what is held; the rest stand back. */
  touched: boolean;
  /** Standing on the map as its own card. */
  out: boolean;
  /** How many files a folder holds. */
  holds: number;
}

/** How a folder's card is drawn in this picture. */
export interface FolderLook {
  path: string;
  name: string;
  /** Whether it shows everything in it, not only what is touched. */
  whole: boolean;
  /** Whether something held touches files in it, so that it stands, with those, when it is not whole. */
  gathered: boolean;
  /** How many columns of names it has room for. */
  columns: number;
  /** The folder above it, and whether it came out of this card. */
  above: { open: boolean; press: () => void };
  entries: readonly FolderEntry[];
  press: (entry: FolderEntry) => void;
  toggle: () => void;
}

/** A folder's card: the files in it that matter here by name, the others as cells. */
export function createFolderThing(context: CardContext, look: FolderLook): HTMLElement {
  const card = document.createElement("div");
  card.className = "thing-card thing-folder";
  card.dataset.directory = look.path;
  card.title = look.path;
  card.tabIndex = -1;
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", look.path || look.name);
  const head = document.createElement("div");
  head.className = "thing-head";
  const name = document.createElement("button");
  name.type = "button";
  name.className = "thing-name local-directory-handle";
  name.innerHTML = chevronMarkup(look.whole);
  const text = document.createElement("span");
  setSeamedText(text, look.name);
  name.append(text);
  name.setAttribute("aria-expanded", String(look.whole));
  name.title = !look.whole ? `Show everything in ${look.name}` : look.gathered ? `Show only what is connected in ${look.name}` : `Close ${look.name}`;
  name.addEventListener("click", event => { event.stopPropagation(); look.toggle(); });
  const more = document.createElement("button");
  more.type = "button";
  more.className = "local-directory-actions";
  more.setAttribute("aria-label", `More actions for ${look.path || look.name}`);
  more.setAttribute("aria-haspopup", "menu");
  more.title = `More actions for ${look.name}`;
  more.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';
  more.addEventListener("click", event => {
    event.stopPropagation();
    const box = more.getBoundingClientRect();
    void context.showDirectoryActions(look.path, { x: box.left + box.width / 2, y: box.bottom });
  });
  head.append(name, more);
  card.append(head);
  if (look.whole && !look.gathered) head.append(closeButton(look.name, look.toggle));
  sayTitleWidth(card, look.name, 15);
  const above = parentDirectory(look.path);
  if (above) name.after(folderAbove(above, look.above.open, look.above.press));
  const said = look.entries.filter(entry => entry.said), rest = look.entries.filter(entry => !entry.said);
  if (said.length) {
    const list = document.createElement("div");
    list.className = "thing-names";
    inColumns(list, said.length, nameColumns(said.length, look.columns));
    for (const entry of said) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "thing-row";
      row.dataset.key = entry.id;
      row.dataset.kind = entry.kind;
      row.dataset[entry.folder ? "copyDirectory" : "copyFile"] = entry.path;
      row.classList.toggle("thing-open", entry.out);
      row.classList.toggle("thing-alone", !entry.touched && !entry.out);
      row.setAttribute("aria-pressed", String(entry.out));
      row.title = entry.path;
      const dot = document.createElement("i");
      dot.className = entry.folder ? "thing-kind thing-kind--folder" : "thing-kind";
      const label = document.createElement("span");
      setSeamedText(label, entry.name);
      row.append(dot, label);
      if (entry.folder && entry.out) row.append(openSign());
      else if (entry.folder && entry.holds) row.append(cellsOf(entry.holds));
      row.addEventListener("click", event => { event.stopPropagation(); look.press(entry); });
      list.append(row);
    }
    card.append(list);
  }
  if (rest.length) card.append(cellsButton(`Show everything in ${look.name}, ${rest.length} more`, rest.map(entry => ({ key: entry.id, name: entry.path, kind: entry.kind, idle: !entry.touched })), key => {
    const entry = rest.find(({ id }) => id === key);
    if (entry) look.press(entry);
    else look.toggle();
  }));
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
  head.append(home, closeButton(title, actions.close));
  if (about) card.append(aboutOf(about, actions.read));
  const list = document.createElement("div");
  list.className = "thing-names thing-parts";
  // A field is read with its type beside it, so a sheet keeps one column longer than a card of bare names does.
  inColumns(list, sheet.parts.length, Math.ceil(sheet.parts.length / 13));
  const declared = new Map((sheet.home.publicSymbolsExtended ?? []).map(symbol => [symbol.name, symbol]));
  for (const { key, part, holds, gives, symbol } of sheet.parts) {
    const row = document.createElement(holds ? "button" : "div");
    row.className = "thing-row";
    if (row instanceof HTMLButtonElement) {
      row.type = "button";
      row.setAttribute("aria-expanded", String(actions.open.has(key)));
      row.addEventListener("click", event => { event.stopPropagation(); actions.toggle(key); });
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
    if (holds) row.append(actions.open.has(key) ? openSign() : cellsOf(holds));
    list.append(row);
  }
  card.append(list);
  return card;
}
