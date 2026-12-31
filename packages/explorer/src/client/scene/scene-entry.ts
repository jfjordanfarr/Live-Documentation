/**
 * Opens the scene that a page carries, and lets the board grow by the folders somebody adds to it.
 */
import { vouchForBlocks } from "../worker-block";
import { readSceneAddress } from "./address";
import type { SceneData } from "./payload";
import { newcomersFor, placedOn } from "./scan-here";
import { openScene, type Given, type OpenScene } from "./scene";
import { stageIn } from "./stage";

/** The hashes of what else the page carries, from its build; nothing where it carries no scanner. */
declare const SCAN_BLOCK_HASHES: Readonly<Record<string, string>>;

let data = JSON.parse(document.getElementById("data")!.textContent) as SceneData, open: OpenScene | null = null; const root = stageIn(document.getElementById("here")!, Boolean(data.page));
/** What this page's address says of the scene; a page of its own has nothing but the scene. */
const { at, above, day } = readSceneAddress(`?scene&${location.search.slice(1)}`)!, asked: Given = { ...(at === undefined ? {} : { from: at }), ...(above ? { above } : {}), ...(day ? { day } : {}) };
const show = (given: Given): void => { open = openScene(data, root, given); Object.assign(window, { __scene: open.api }); };
/** Another board in place of this one, seen from where one stands. The old picture stays until the new one can be shown. */
const next = (board: SceneData, given: Given, name: string): void => {
  const old = root.getElementById("scene") as HTMLCanvasElement, fresh = document.createElement("canvas"), still = document.createElement("canvas"); still.width = old.width; still.height = old.height; open?.close(); fresh.id = "scene"; old.removeAttribute("id"); old.replaceWith(fresh); data = board; show(given);
  const api = open!.api as { systems: { name: string; at: unknown }[]; around: (thing: unknown) => unknown; fly: (to: unknown) => void }, own = api.systems.find(system => system.name === name); if (own) setTimeout(() => api.fly(api.around(own)), 900);
};
if (Object.keys(SCAN_BLOCK_HASHES).length) { vouchForBlocks(SCAN_BLOCK_HASHES); show({ ...asked, newcomers: newcomersFor(placedOn(() => data)), next }); } else show(asked);
