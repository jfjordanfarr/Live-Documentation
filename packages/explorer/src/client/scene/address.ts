/**
 * What an address says of the one scene: that it is shown, where one stands in it, whether it stays above the 2D maps, and which
 * day of its history it shows; and, where somebody shares what they see, how exactly they look at it. Written so that a person can read it and type it: `?scene=packages/engine&above&day=2026-11-20`.
 */

/** Where one is in the scene, as a link says it. */
export interface SceneAddress {
  /** A file, a folder or a building; null for the whole board; undefined where the link leaves it open. */
  at?: string | null;
  /** The link leads to no 2D map, and so to no function. */
  above?: boolean;
  /** A day of the history, as 2026-11-20; none for today. */
  day?: string;
  /** How one looks at it, only where somebody shares what they see. */
  eye?: Glance;
  /** What was pressed on the board, by name, the last of it last: its panel is open. */
  kept?: readonly string[];
}
/** From where one looks at a place: how far beside its middle, above and before it, and from how far, all against the distance from which one sees all of it; then which way one is turned and how steeply one looks down. So it is the same look also on a narrower window, and where the map has changed a little since. */
export type Glance = readonly [east: number, up: number, south: number, far: number, turn: number, lift: number];
/** A look as somebody can have it, or nothing. */
function glanceOf(said: string | null): Glance | undefined { const all = said?.split(",").map(Number); return all?.length === 6 && all.every(Number.isFinite) && all.slice(0, 3).every(off => Math.abs(off) < 50) && all[3] > 1e-4 && all[3] < 50 && Math.abs(all[4]) < 1e3 && Math.abs(all[5]) < 1.6 ? all as unknown as Glance : undefined; }
/** How the whole board is written: no folder is called that. */
const BOARD = "/";
/** What an address says of the scene, or null where it does not ask for it. */
export function readSceneAddress(search: string): SceneAddress | null {
  const said = new URLSearchParams(search), at = said.get("scene"), day = said.get("day"), eye = glanceOf(said.get("eye")), kept = said.getAll("with").filter(name => name !== ""); if (at === null) return null;
  return { ...(at === "" ? {} : { at: at === BOARD ? null : at }), ...(said.has("above") ? { above: true } : {}), ...(day !== null && /^\d{4}-\d\d-\d\d$/u.test(day) ? { day } : {}), ...(eye ? { eye } : {}), ...(kept.length ? { kept } : {}) };
}
/** The same address with this said of the scene, or with nothing said of it. */
export function withSceneAddress(href: string, scene: SceneAddress | null): string {
  const url = new URL(href); for (const key of ["scene", "above", "day", "eye", "with"]) url.searchParams.delete(key); if (!scene) return url.toString();
  url.searchParams.set("scene", scene.at === undefined ? "" : scene.at ?? BOARD); if (scene.above) url.searchParams.set("above", ""); if (scene.day) url.searchParams.set("day", scene.day); if (scene.eye) url.searchParams.set("eye", scene.eye.map(n => Number(n.toPrecision(4))).join()); for (const name of scene.kept ?? []) url.searchParams.append("with", name);
  // A path stays readable, and what has no value is not given a sign for it.
  return url.toString().replace(/([?&](?:scene|above))=(?=&|#|$)/gu, "$1").replace(/([?&]scene=)([^&#]*)/u, (_, key: string, path: string) => key + path.replaceAll("%2F", "/")).replace(/([?&]eye=)([^&#]*)/u, (_, key: string, eye: string) => key + eye.replaceAll("%2C", ","));
}
