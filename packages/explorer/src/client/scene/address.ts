/**
 * What an address says of the one scene: that it is shown, where one stands in it, whether it stays above the 2D maps, and which
 * day of its history it shows. Written so that a person can read it and type it: `?scene=packages/engine&above&day=2026-11-20`.
 */

/** Where one is in the scene, as a link says it. */
export interface SceneAddress {
  /** A file, a folder or a building; null for the whole board; undefined where the link leaves it open. */
  at?: string | null;
  /** The link leads to no 2D map, and so to no function. */
  above?: boolean;
  /** A day of the history, as 2026-11-20; none for today. */
  day?: string;
}
/** How the whole board is written: no folder is called that. */
const BOARD = "/";
/** What an address says of the scene, or null where it does not ask for it. */
export function readSceneAddress(search: string): SceneAddress | null {
  const said = new URLSearchParams(search), at = said.get("scene"), day = said.get("day"); if (at === null) return null;
  return { ...(at === "" ? {} : { at: at === BOARD ? null : at }), ...(said.has("above") ? { above: true } : {}), ...(day !== null && /^\d{4}-\d\d-\d\d$/u.test(day) ? { day } : {}) };
}
/** The same address with this said of the scene, or with nothing said of it. */
export function withSceneAddress(href: string, scene: SceneAddress | null): string {
  const url = new URL(href); for (const key of ["scene", "above", "day"]) url.searchParams.delete(key); if (!scene) return url.toString();
  url.searchParams.set("scene", scene.at === undefined ? "" : scene.at ?? BOARD); if (scene.above) url.searchParams.set("above", ""); if (scene.day) url.searchParams.set("day", scene.day);
  // A path stays readable, and what has no value is not given a sign for it.
  return url.toString().replace(/([?&](?:scene|above))=(?=&|#|$)/gu, "$1").replace(/([?&]scene=)([^&#]*)/u, (_, key: string, path: string) => key + path.replaceAll("%2F", "/"));
}
