/**
 * Daylight on the 2D map. The outline round everything is the wall of a room seen from above: outside it lies what lies
 * round the board, so that one comes in from the same world, and where a card carries an opening, light falls in on the
 * ground about it. A room without openings stays dark, as its room in 3D does.
 *
 * Only the ground is lit. A card keeps its own, so its words read the same wherever it stands. The light goes with the
 * cards while they move and pays no heed to the pointer. On a light palette there is none of it: that one is for paper.
 */

import { activePalette, groundKey } from "../../palette";
import type { Pose, PosedBox } from "./branch-motion";

/** How far the light of one opening reaches, in the map's own units, and how much farther each doubling takes it. */
const REACH = 320, FARTHER = 70;
/** The most cards that light the ground; those with the most openings come first. */
const MOST = 16;

/** Where light falls: the middle of a pool, its reach, and its strength, 0 to 1. */
export interface Pool { id: string; x: number; y: number; reach: number; strength: number }

/** The outline round everything drawn, if one box holds it all: the wall. */
export function wallOf(pose: Pick<Pose, "boxes" | "items">): PosedBox | null {
  let wall: PosedBox | null = null;
  for (const box of pose.boxes.values()) {
    if (box.kind === "directory" && (!wall || (box.right - box.left) * (box.bottom - box.top) > (wall.right - wall.left) * (wall.bottom - wall.top))) wall = box;
  }
  if (!wall) return null;
  const { left, right, top, bottom } = wall, holds = (l: number, r: number, t: number, b: number): boolean => l >= left - 1 && r <= right + 1 && t >= top - 1 && b <= bottom + 1;
  for (const box of pose.boxes.values()) if (!holds(box.left, box.right, box.top, box.bottom)) return null;
  for (const item of pose.items.values()) if (!holds(item.left, item.left + item.width, item.top, item.top + item.height)) return null;
  return wall;
}

/** The pools of light of these cards, from the wall's own corner. Many windows light a room better than few, and never bleach it. */
export function poolsOf(wall: PosedBox, items: Pose["items"], openingsOf: (id: string) => number): Pool[] {
  const lit = [...items.values()].flatMap(item => { const openings = openingsOf(item.id); return openings > 0 ? [{ item, openings }] : []; })
    .sort((a, b) => b.openings - a.openings || (a.item.id < b.item.id ? -1 : 1)).slice(0, MOST);
  return lit.map(({ item, openings }) => ({ id: item.id, x: item.left + item.width / 2 - wall.left, y: item.top + Math.min(item.height / 2, 110) - wall.top,
    reach: item.width / 2 + REACH + FARTHER * Math.log2(openings), strength: 1 / (1 + 0.09 * (lit.length - 1)) }));
}

/** How many openings a card's own rows show; read once for each card built. */
const shown = new WeakMap<Element, number>();
function openingsOn(card: Element | null | undefined): number {
  if (!card) return 0;
  let count = shown.get(card);
  if (count === undefined) shown.set(card, count = card.querySelectorAll(".symbol-doorway").length);
  return count;
}

/** The elements of the picture: the layer, its outlines by key, and its cards by file. */
export interface Ground { root: HTMLElement; boxes: ReadonlyMap<string, HTMLElement>; wrappers: ReadonlyMap<string, HTMLElement> }

/** The colour of the ground round the picture on the 2D map, as the stylesheet's `--map-ground` has it: outside a wall, that of what lies round the board. */
export function groundRound(view: HTMLElement): string {
  const palette = activePalette();
  if (!view.hasAttribute("data-walled") || groundKey(palette) === "light") return palette.ground.page;
  return (document.documentElement.dataset.worldSky === "dark" ? palette.world.dark : palette.world.light).page;
}

/**
 * Light the ground of the picture as it stands in this pose. While it moves, the wall and the windows stay the ones they
 * were; and where another folder comes to be the wall, the one before keeps its ground until the move has ended, since
 * the new one only fades in: without it the board outside shone through the whole map for a third of a second (2026-12-30).
 */
export function lightGround(stage: Ground, pose: Pose, moving: boolean): void {
  const walls = [...stage.root.querySelectorAll<HTMLElement>(".is-wall")], underWay = stage.root.dataset.moving === "true";
  const view = stage.root.closest<HTMLElement>("#view-map"), before = walls[walls.length - 1];
  const wall = moving && before ? [...pose.boxes.values()].find(box => stage.boxes.get(box.key) === before) ?? wallOf(pose) : wallOf(pose);
  const element = wall ? stage.boxes.get(wall.key) : undefined;
  if (!underWay) for (const old of walls) if (old !== element) { old.classList.remove("is-wall"); old.querySelector(":scope > .daylight")?.remove(); }
  view?.toggleAttribute("data-walled", Boolean(element));
  if (!wall || !element) return;
  element.classList.add("is-wall");
  let light = element.querySelector<HTMLElement>(":scope > .daylight");
  if (!light) {
    light = document.createElement("div");
    light.className = "daylight";
    light.setAttribute("aria-hidden", "true");
    // Over the wall's own ground and under all that stands on it.
    element.querySelector(":scope > .local-membrane")?.after(light);
  }
  const pools = poolsOf(wall, pose.items, id => openingsOn(stage.wrappers.get(id)?.firstElementChild)), kept = new Map([...light.children].map(pool => [(pool as HTMLElement).dataset.of, pool as HTMLElement]));
  for (const { id, x, y, reach, strength } of pools) {
    let pool = kept.get(id);
    if (!pool) { pool = document.createElement("i"); pool.dataset.of = id; light.append(pool); }
    kept.delete(id);
    Object.assign(pool.style, { left: `${x - reach}px`, top: `${y - reach}px`, width: `${2 * reach}px`, height: `${2 * reach}px` });
    pool.style.setProperty("--strength", strength.toFixed(3));
  }
  for (const gone of kept.values()) gone.remove();
}
