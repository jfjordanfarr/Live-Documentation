/**
 * The small panel at the lower left: what one file or one public name is joined to, as names that can be pressed. What
 * it uses stands at the left and what uses it at the right, as on the map, each name under the file it lives in.
 * Pointing at one lights its line alone; pressing it goes there. The whole of a file's words stay in the reader, one
 * press away. The World Map's own panel stands in the same place and looks the same.
 */

import { symbolName } from "@live-documentation/engine/live-docs/document";

import type { ExplorerGraphPayload, ExplorerLinkPayload, ExplorerNodePayload } from "../../shared/types";
import { setSeamedText } from "../dom";
import { isMissing } from "../missing-files";
import { asChain, AT_ONCE, type AlikePart, type FollowedPart } from "../views/localView/followed-part";
import { INTERNAL_SYMBOL } from "../views/pin-state";
import { CLOSE_ICON, iconButton, PIN_ICON } from "./icon-button";

const READ_ICON = '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5ZM12 6.5v13"/>';

/** One end of a connection, as the panel names it. */
export interface PanelEnd { file: string; symbol: string | null; /** Whether what is asked about uses it, or it uses that. */ side: "uses" | "usedBy" }
/** What the panel is about: a file, a public name of it, or one line of what a name is made of, by the way to that line. */
export interface PanelSubject { file: string; symbol: string | null; part?: string }
/** The connections of a file or a name, each far end once, by the file it lives in. */
export type PanelEnds = Record<PanelEnd["side"], Map<string, string[]>>;

/** The far ends of a file's or a name's connections. A whole file says the files; a name says the names it is joined to. */
export function endsOf(links: readonly ExplorerLinkPayload[], subject: PanelSubject, endpoint: (end: ExplorerLinkPayload["source"]) => string, allowed: (file: string) => boolean): PanelEnds {
  const ends: PanelEnds = { uses: new Map(), usedBy: new Map() };
  const add = (side: PanelEnd["side"], file: string, symbol: string): void => {
    if (file === subject.file || !allowed(file)) return;
    const names = ends[side].get(file) ?? ends[side].set(file, []).get(file)!;
    if (subject.symbol !== null && !names.includes(symbol)) names.push(symbol);
  };
  for (const link of links) {
    const source = endpoint(link.source), target = endpoint(link.target);
    // What uses something and has no public name of its own is its file's Internals; what is used as a whole is the file.
    if (target === subject.file && (subject.symbol === null || link.targetSymbol === subject.symbol)) add("usedBy", source, link.sourceSymbol ?? INTERNAL_SYMBOL);
    if (source === subject.file && (subject.symbol === null || (link.sourceSymbol ?? INTERNAL_SYMBOL) === subject.symbol)) add("uses", target, link.targetSymbol ?? "");
  }
  return ends;
}

/** What the panel asks of the view it stands over. */
export interface SmallPanelHost {
  graph: ExplorerGraphPayload;
  node(file: string): ExplorerNodePayload | undefined;
  endpoint(end: ExplorerLinkPayload["source"]): string;
  allowed(file: string): boolean;
  about(node: ExplorerNodePayload, symbol: string | null): string | undefined;
  isPinned(subject: PanelSubject): boolean;
  isMirrored(): boolean;
  /** Where on the screen it stands; null where that is not known. */
  spotOf(subject: PanelSubject): { x: number; y: number } | null;
  /** How far down the picture a file stands; null where it is not in the picture. */
  heightOf(file: string): number | null;
  pin(subject: PanelSubject): void;
  read(subject: PanelSubject): void;
  /** Light the line to this end alone; null gives the whole light back. */
  light(end: PanelEnd | null): void;
  go(end: PanelEnd): void;
  /** A line of an open name, or a name that is a part of another, with everywhere its name goes on. */
  followed(subject: PanelSubject): FollowedPart | null;
  showsAll(part: FollowedPart): boolean;
  toggleAll(part: FollowedPart): void;
  goToPart(part: AlikePart): void;
  /** Says whether the key that closed it has done all it should. */
  closed(): boolean | void;
  /** What is pressed on the map for it, where the picture was drawn again since. */
  buttonOf(subject: PanelSubject): HTMLElement | null;
}

/** The panel, and what stands in it. */
export interface SmallPanel { show(subject: PanelSubject): void; hide(): void; refresh(): void; readonly subject: PanelSubject | null; readonly isPinned: boolean; readonly element: HTMLElement }

/** So many places of the same name are said, the nearest; the rest are counted. */
const ALIKE_SHOWN = 12;
/** What a name is called on the page. */
export const sayName = (symbol: string): string => symbol === INTERNAL_SYMBOL ? "Internals" : symbolName({ name: symbol });
/** The folder a file lies in. */
export const folderOf = (path: string): string => path.split("/").slice(0, -1).join("/");

/** What a panel is about, where that stands on the screen. */
export type Spot = Pick<DOMRect, "left" | "right" | "top" | "bottom">;
/** A point as a spot. */
export const spotAt = ({ x, y }: { x: number; y: number }): Spot => ({ left: x, right: x, top: y, bottom: y });
/** A panel stands at the lower left, or on the other side where it lies over less of what it is about. */
export function standAside(panel: HTMLElement, about: readonly Spot[]): void {
  panel.classList.remove("panel-aside");
  if (!about.length || panel.hidden) return;
  const near = 12, covered = (): number => { const box = panel.getBoundingClientRect(); return about.filter(({ left, right, top, bottom }) => right > box.left - near && left < box.right + near && bottom > box.top - near && top < box.bottom + near).length; };
  const here = covered();
  if (!here) return;
  panel.classList.add("panel-aside");
  if (covered() >= here) panel.classList.remove("panel-aside");
}

/** Stand the panel in the page, empty. */
export function createSmallPanel(parent: HTMLElement, host: SmallPanelHost, signal?: AbortSignal): SmallPanel {
  const panel = document.createElement("section");
  panel.id = panel.className = "small-panel";
  panel.hidden = true;
  panel.tabIndex = -1;
  parent.append(panel);
  let subject: PanelSubject | null = null;
  /** What the keyboard was on when it asked for the panel, and goes back to when the panel closes. */
  let asked: HTMLElement | null = null;

  const pill = (end: PanelEnd, text: string, title: string): HTMLButtonElement => {
    const button = document.createElement("button"), words = document.createElement("span"), stands = host.heightOf(end.file) !== null;
    button.type = "button";
    button.className = `panel-end panel-end--${end.side}`;
    button.classList.toggle("panel-end--away", !stands);
    button.classList.toggle("panel-end--missing", isMissing(end.file));
    words.textContent = text;
    button.append(words);
    button.title = isMissing(end.file) ? `No file here: ${host.node(end.file)!.codeRelativePath}` : text === title ? title : `${text}\n${title}`;
    button.addEventListener("pointerenter", () => host.light(end));
    button.addEventListener("focus", () => { if (button.matches(":focus-visible")) host.light(end); });
    button.addEventListener("click", () => host.go(end));
    return button;
  };

  const side = (which: PanelEnd["side"], ends: ReadonlyMap<string, readonly string[]>): HTMLElement => {
    const column = document.createElement("div"), count = document.createElement("div");
    column.className = `panel-side panel-side--${which}`;
    column.classList.toggle("panel-side--none", ends.size === 0);
    count.className = "panel-count";
    const all = subject!.symbol === null ? ends.size : [...ends.values()].reduce((sum, names) => sum + names.length, 0);
    count.textContent = `${which === "uses" ? "Uses" : "Used by"} ${all.toLocaleString("en-US")}`;
    count.title = which === "uses" ? "What it uses" : "What uses it";
    column.append(count);
    // As they stand on the map, from the top down; then what is not on it, by name.
    const nameOf = (file: string): string => host.node(file)?.name ?? file.split("/").pop()!;
    const order = [...ends.keys()].sort((a, b) => (host.heightOf(a) ?? Infinity) - (host.heightOf(b) ?? Infinity) || nameOf(a).localeCompare(nameOf(b)));
    for (const file of order) {
      if (subject!.symbol === null) { column.append(pill({ file, symbol: null, side: which }, nameOf(file), file)); continue; }
      const home = document.createElement("div");
      home.className = "panel-home";
      setSeamedText(home, nameOf(file));
      home.title = file;
      // Names that would read alike, such as the overloads of one method, keep what tells them apart.
      const names = ends.get(file)!, alike = new Set(names.map(sayName)).size < names.length;
      column.append(home, ...names.map(symbol => pill({ file, symbol: symbol || null, side: which }, symbol ? alike && symbol !== INTERNAL_SYMBOL ? symbol : sayName(symbol) : nameOf(file), file)));
    }
    return column;
  };

  /** Where the same name goes on: the places in the order one comes to them, each under the one before it. */
  const placesOf = (part: FollowedPart): HTMLElement => {
    const all = document.createElement("div"), count = document.createElement("div"), list = document.createElement("div");
    all.className = "panel-likeness";
    count.className = "panel-count panel-count--alike";
    count.textContent = part.alike.length ? `${part.alike.length} of the same name` : "No other of this name along its uses";
    count.title = "The same name, in the files that use one another. The scan does not show that the value goes there.";
    if (part.alike.length > 1) {
      const shown = host.showsAll(part), press = document.createElement("button");
      press.type = "button";
      press.className = "panel-all";
      press.textContent = shown ? "Hide" : part.alike.length > AT_ONCE ? `Show ${AT_ONCE}` : "Show all";
      press.setAttribute("aria-pressed", String(shown));
      press.addEventListener("click", () => host.toggleAll(part));
      count.append(press);
    }
    list.className = "panel-alike";
    for (const { part: each, depth } of asChain(part.alike.slice(0, ALIKE_SHOWN))) {
      const button = document.createElement("button"), name = document.createElement("b"), home = document.createElement("span");
      button.type = "button";
      button.className = "panel-end panel-end--alike";
      button.style.setProperty("--depth", String(Math.min(depth, 6)));
      name.textContent = each.name;
      setSeamedText(home, sayName(each.of));
      button.title = `${each.file}\n${sayName(each.of)}: ${each.name}${each.type ? ` (${each.type})` : ""}`;
      button.append(name, home);
      button.addEventListener("click", () => host.goToPart(each));
      list.append(button);
    }
    all.append(count, list);
    if (part.alike.length > ALIKE_SHOWN) all.append(Object.assign(document.createElement("div"), { className: "panel-count", textContent: `+${(part.alike.length - ALIKE_SHOWN).toLocaleString()}` }));
    return all;
  };

  /** A line of what a name is made of: what it is, and where the same name goes on. */
  const drawPart = (part: FollowedPart): void => {
    const head = document.createElement("div"), title = document.createElement("h2"), tier = document.createElement("div"), actions = document.createElement("div"), close = iconButton("Close", CLOSE_ICON), body = document.createElement("div");
    head.className = "panel-head";
    actions.className = "panel-actions";
    body.className = "panel-body";
    setSeamedText(title, part.name);
    if (part.type) title.append(Object.assign(document.createElement("span"), { className: "panel-type", textContent: part.type }));
    tier.className = "panel-tier";
    setSeamedText(tier, `${sayName(part.of)} \u00b7 ${part.file}`);
    close.title = "Close (Esc)";
    close.addEventListener("click", () => { hide(); host.closed(); });
    actions.append(close);
    head.append(title, actions, tier);
    if (part.summary) body.append(Object.assign(document.createElement("p"), { className: "panel-about", textContent: part.summary }));
    body.append(placesOf(part));
    panel.classList.remove("small-panel--missing");
    panel.setAttribute("aria-label", part.name);
    panel.replaceChildren(head, body);
  };

  const draw = (): void => {
    const node = subject && host.node(subject.file), part = subject?.part === undefined ? null : host.followed(subject);
    panel.hidden = !node || subject?.part !== undefined && !part;
    if (!subject || !node || panel.hidden) return;
    if (part) { drawPart(part); return; }
    const at = subject, head = document.createElement("div"), title = document.createElement("h2"), tier = document.createElement("div"), actions = document.createElement("div");
    head.className = "panel-head";
    actions.className = "panel-actions";
    setSeamedText(title, at.symbol === null ? node.name : sayName(at.symbol));
    tier.className = "panel-tier";
    setSeamedText(tier, at.symbol === null ? node.standsIn ?? folderOf(node.codeRelativePath) : node.codeRelativePath);
    tier.title = node.codeRelativePath;
    // The empty place of a file has nothing to read and cannot be held: it stands as long as what names it does.
    const isHole = isMissing(at.file), isPinned = host.isPinned(at), pin = iconButton(isPinned ? "Unpin" : "Pin", PIN_ICON), read = iconButton("Read", READ_ICON), close = iconButton("Close", CLOSE_ICON);
    panel.classList.toggle("small-panel--missing", isHole);
    pin.setAttribute("aria-pressed", String(isPinned));
    pin.addEventListener("click", () => host.pin(at));
    read.addEventListener("click", () => host.read(at));
    close.title = "Close (Esc)";
    close.addEventListener("click", () => { hide(); host.closed(); });
    actions.append(...isHole ? [] : [pin, read], close);
    head.append(title, actions, tier);
    const about = isHole ? "No file here." : host.about(node, at.symbol), body = document.createElement("div");
    body.className = "panel-body";
    if (about) {
      const words = document.createElement("p");
      words.className = "panel-about";
      words.textContent = about;
      body.append(words);
    }
    const ends = endsOf(host.graph.links, at, end => host.endpoint(end), file => host.allowed(file)), sides = [side("uses", ends.uses), side("usedBy", ends.usedBy)];
    const both = document.createElement("div");
    both.className = "panel-sides";
    both.append(...isHole ? sides.slice(1) : host.isMirrored() ? sides.reverse() : sides);
    both.addEventListener("pointerleave", () => host.light(null));
    body.append(both);
    // A property of a class is a public name too: its own name leads on as it does from the open class.
    const named = at.symbol === null ? null : host.followed(at);
    if (named?.alike.length) body.append(placesOf(named));
    panel.setAttribute("aria-label", title.textContent ?? "");
    const kept = panel.querySelector(".panel-body")?.scrollTop ?? 0, buttons = [...panel.querySelectorAll("button")], on = buttons.findIndex(button => button === document.activeElement);
    panel.replaceChildren(head, body);
    body.scrollTop = kept;
    // Drawn again under the keyboard, it keeps the keyboard's place.
    if (on >= 0) ([...panel.querySelectorAll("button")].find(button => button.title === buttons[on].title && button.textContent === buttons[on].textContent) ?? panel.querySelectorAll("button")[on] ?? panel).focus({ preventScroll: true });
  };
  // Escape closes it after whatever stands above it: those answer the key first and say so.
  window.addEventListener("keydown", event => { if (event.key === "Escape" && !event.defaultPrevented && !panel.hidden) { hide(); if (host.closed()) event.preventDefault(); } }, { signal });
  const isInside = (): boolean => panel.contains(document.activeElement);
  const hide = (): void => { if (isInside() && asked) (asked.isConnected ? asked : subject && host.buttonOf(subject))?.focus({ preventScroll: true }); asked = null; subject = null; panel.hidden = true; panel.replaceChildren(); };
  return {
    show(next) { const active = document.activeElement instanceof HTMLElement ? document.activeElement : null, inside = isInside(), byKey = !inside && !!active?.matches(":focus-visible") && !!active.closest("#view-map");
      if (byKey) asked = active;
      if (next.file !== subject?.file || next.symbol !== subject.symbol || next.part !== subject.part) panel.replaceChildren(); subject = next; draw(); const spot = host.spotOf(next); standAside(panel, spot ? [spotAt(spot)] : []);
      // Asked for with the keyboard, it is where the keyboard goes on from.
      if (byKey || inside) panel.focus({ preventScroll: true }); },
    hide, refresh: draw,
    get subject() { return subject; },
    get isPinned() { return subject !== null && host.isPinned(subject); },
    element: panel
  };
}
