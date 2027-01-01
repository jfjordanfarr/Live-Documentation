/**
 * The scene's card, for what is no file: a building, a way between two, a package, a number on the ground, what a change
 * touched. It looks as the page's small panel does and stands in its place, and every name on it leads to what it names.
 */
import { CLOSE_ICON, iconButton } from "../panels/icon-button";

/** A card, empty and out of sight until something is shown on it. */
export interface Card {
  readonly element: HTMLElement;
  /** Shows what it is about: a name, what kind of thing that is, and what there is to say. */
  show(title: string, tier: string, ...body: (HTMLElement | null)[]): void;
  /** Puts what one can do with it beside its cross. */
  offers(does: string, go: () => void): void;
  hide(): void;
}

/** Any element with words in it. */
export const says = <K extends keyof HTMLElementTagNameMap>(tag: K, text: string, kind = ""): HTMLElementTagNameMap[K] => { const element = document.createElement(tag); element.textContent = text; element.className = kind; return element; };

/** Stands a card in the page. `shut` is told when somebody closes it. */
export function cardIn(parent: HTMLElement, shut: () => void): Card {
  const element = document.createElement("section"); element.className = "small-panel scene-card"; element.hidden = true; element.tabIndex = -1; parent.append(element);
  return {
    element,
    show(title, tier, ...body) {
      const head = says("div", "", "panel-head"), actions = says("div", "", "panel-actions"), close = iconButton("Close", CLOSE_ICON), rest = says("div", "", "panel-body"); close.title = "Close (Esc)"; close.addEventListener("click", shut);
      actions.append(close); head.append(says("h2", title), actions); if (tier) head.append(says("div", tier, "panel-tier")); rest.append(...body.filter(each => each !== null)); element.setAttribute("aria-label", title); element.replaceChildren(head, rest); element.hidden = false;
    },
    offers(does, go) { const button = says("button", does, "panel-go"); button.type = "button"; button.addEventListener("click", go); element.querySelector(".panel-actions")?.prepend(button); },
    hide() { element.hidden = true; element.replaceChildren(); }
  };
}

/** Something on a card that takes one there: with the square of what is offered, the dot of what uses, or a sign's own colour. */
export function leads(text: string, title: string, kind: "uses" | "usedBy" | { colour: string } | null, go: () => void, near?: (on: boolean) => void): HTMLButtonElement {
  const button = document.createElement("button"); button.type = "button"; button.className = `panel-end ${typeof kind === "string" ? `panel-end--${kind}` : "panel-end--plain"}`; if (kind && typeof kind === "object") button.style.setProperty("--dot", kind.colour);
  button.append(says("span", text)); button.title = title; button.addEventListener("click", () => { near?.(false); go(); }); if (near) { button.addEventListener("pointerenter", () => near(true)); button.addEventListener("pointerleave", () => near(false)); } return button;
}

/** A way out of the map: it opens beside the page, and says so by its sign. */
export function leaves({ label, url }: { label: string; url: string }): HTMLAnchorElement {
  const link = document.createElement("a"); link.className = "scene-link"; link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.title = url; link.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" fill="none" stroke="currentColor" stroke-width="2"/></svg>'; link.prepend(says("span", label)); return link;
}

/** One of the two sides of a card, as on a file's panel: how many, and each of them. */
export function side(which: "uses" | "usedBy", title: string, ends: readonly HTMLElement[]): HTMLElement {
  const column = says("div", "", `panel-side panel-side--${which}${ends.length ? "" : " panel-side--none"}`), count = says("div", `${which === "uses" ? "Uses" : "Used by"} ${ends.length}`, "panel-count"); count.title = title; column.append(count, ...ends); return column;
}
/** Both sides beside one another. */
export function sides(...both: HTMLElement[]): HTMLElement { const row = says("div", "", "panel-sides"); row.append(...both); return row; }
/** A list with a word over it. */
export function list(word: string, items: readonly HTMLElement[], colour?: string): HTMLElement | null {
  if (!items.length) return null; const box = says("div", "", "scene-list"), head = says("div", word, "panel-count"); if (colour) head.style.setProperty("--dot", colour); box.append(head, ...items); return box;
}
