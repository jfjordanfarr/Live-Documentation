/**
 * The 2D maps that the scene leads down to. A file's ball opens into its card on the Explorer's own 2D map, so the scene has to
 * know beforehand where every card, outline and line of it will stand; and the map has to say when somebody steps back out.
 * In the Explorer that is the page's own 2D map; a page of its own has two of them, each an Explorer in a frame.
 */
import { parseAddress } from "@live-documentation/engine/live-docs/address";

import { layUnseen } from "../motion";
import { readLinkText } from "../persistence/link-format";

/** A line of a 2D map as it is drawn there: from which file to which, its path, and how that lies on the screen. */
export type Drawn = [string, string, string, number, number, number, number];
/** What is said to a 2D map: the file it is to show, whether it is in front, the colour of its floor, and which files changed. */
export interface ToMap { to?: string; live?: boolean; floor?: string; changed?: string[] }
/** What a 2D map says: that it is there, what it shows and where on the screen each card, outline and line of it stands, that somebody steps back out of it, and the file somebody has gone on to in it. */
export interface FromMap { ready?: boolean; font?: string; shown?: string; cards?: [string, ...number[]][]; folders?: [string, ...number[]][]; lines?: Drawn[]; out?: number; mode?: number; leave?: boolean; file?: string }
/** A 2D map the scene leads down to: the Explorer's own, or one in a frame. */
export interface MapHost { element: HTMLElement; say(what: ToMap): void; hear(listener: (said: FromMap) => void): void }
/** The maps of a page of its own, each an Explorer in a frame that was made ready to answer. */
export const framed = (root: ShadowRoot): MapHost[] => [...root.querySelectorAll<HTMLIFrameElement>(".plan")].map(element => ({
  element, say: what => element.contentWindow?.postMessage(what, "*"),
  hear: listener => addEventListener("message", event => {
    if (event.source !== element.contentWindow || !event.data) return; const { where, ...said } = event.data as FromMap & { where?: string }; if (where === undefined) { listener(said); return; }
    const code = new URLSearchParams(where.split("#")[0]).get("s")?.replace(/ /gu, "+"), read = code ? readLinkText(code) : null, address = read?.ok && read.payload.ask.subject ? parseAddress(read.payload.ask.subject) : null; listener({ ...said, ...(address?.ok && "path" in address.value ? { file: address.value.path } : {}) });
  })
}));

/** The page's own 2D map: the element it stands in, how it is made to show a file, and which file it is at now. */
export interface OwnMap { box: HTMLElement; show(this: void, path: string): void; subject(this: void): string | undefined; /** Whether it is the one in front. */ front(this: void, live: boolean): void }
/** Lets the scene lead down to the page's own 2D map, whose places are counted from `corner`. */
export function ownMap({ box, show, subject, front }: OwnMap, corner: HTMLElement, signal: AbortSignal): MapHost {
  let tell: (said: FromMap) => void = () => undefined, live = false, inward = 0, asked = 0; const gold = document.createElement("style"), tenth = (n: number): number => Math.round(n * 10) / 10;
  const lies = (element: Element): number[] => { const { x, y } = corner.getBoundingClientRect(), box = element.getBoundingClientRect(); return [box.x - x, box.y - y, box.width, box.height].map(tenth); };
  const seen = (): FromMap => {
    const title = box.querySelector(".node-card .local-file-name-text"), font = title && getComputedStyle(title);
    return {
      ...(font ? { font: `${font.fontWeight} 1px ${font.fontFamily}` } : {}),
      cards: [...box.querySelectorAll<HTMLElement>(".node-card[data-id]")].map((card): [string, ...number[]] => { const name = card.querySelector<HTMLElement>(".local-file-name-text"); return [card.dataset.id!, ...lies(card), ...(name ? [...lies(name), tenth(parseFloat(getComputedStyle(name).fontSize) * name.getBoundingClientRect().height / Math.max(1, name.offsetHeight))] : [])]; }),
      folders: [...box.querySelectorAll<HTMLElement>(".local-directory-band[data-directory]")].map((band): [string, ...number[]] => [band.dataset.directory!, ...lies(band)])
    };
  };
  const lines = (): Drawn[] => { const { x, y } = corner.getBoundingClientRect(); return [...box.querySelectorAll<SVGPathElement>("path.connection-path[data-source-id][data-target-id]")].flatMap((path): Drawn[] => { const at = path.getScreenCTM(), d = path.getAttribute("d"); return at && d ? [[path.dataset.sourceId!, path.dataset.targetId!, d, at.a, at.d, at.e - x, at.f - y]] : []; }); };
  /** Says where everything stands, once it stands still. */
  const settle = (to: string, id: number): void => { let last = "", calm = 0, tries = 0; const look = (): void => { if (id !== asked || signal.aborted) return; const now = seen(), text = JSON.stringify(now); calm = text === last && now.cards!.length && subject() === to ? calm + 1 : 0; last = text; if (calm >= 2) tell({ shown: to, ...now, lines: lines() }); else if (++tries < 400) requestAnimationFrame(look); }; requestAnimationFrame(look); };
  // The turns of the wheel that led in are led out again by as many; the next one steps back out of the map.
  box.addEventListener("wheel", event => { if (!live) return; if (event.deltaY > 0 && inward <= 0) { event.preventDefault(); event.stopImmediatePropagation(); tell({ out: event.deltaY, mode: event.deltaMode, file: subject() }); return; } inward = Math.max(0, inward - Math.sign(event.deltaY)); }, { capture: true, passive: false, signal });
  document.addEventListener("keydown", event => { if (!live || event.key !== "Escape" || event.defaultPrevented || document.querySelector(":popover-open, .item-menu:not([hidden]), [aria-modal='true']")) return; event.preventDefault(); event.stopImmediatePropagation(); tell({ leave: true, file: subject() }); }, { capture: true, signal });
  // While it only stands ready it is too faint to be seen, and takes neither the mouse nor the keyboard from what one does see.
  const still = (on: boolean): void => { box.classList.toggle("stands-ready", on); if (box.inert !== on) box.inert = on; }; still(true);
  signal.addEventListener("abort", () => { gold.remove(); layUnseen(false); box.style.cssText = ""; still(false); });
  return {
    element: box, hear: listener => { tell = listener; setTimeout(() => { if (!signal.aborted) tell({ ready: true }); }); },
    say({ to, live: now, floor, changed }) {
      if (floor !== undefined) box.style.setProperty("--floor", floor);
      if (now !== undefined) { live = now; layUnseen(!live); still(!live); front(live); }
      if (changed) { const each = (of: (id: string) => string): string => changed.map(id => of(JSON.stringify(id))).join(","); gold.textContent = changed.length ? `${each(id => `.node-card[data-id=${id}]`)}{outline:1.6px solid var(--history-changed)!important;outline-offset:-1px}${each(id => `.thing-row[data-key=${id}] :is(button,span)`)}{color:var(--history-changed)!important}` : ""; if (!gold.isConnected) document.head.append(gold); }
      if (to !== undefined) { inward = 0; layUnseen(true); show(to); still(true); settle(to, ++asked); }
    }
  };
}
