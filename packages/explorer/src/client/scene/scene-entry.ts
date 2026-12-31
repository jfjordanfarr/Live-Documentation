/**
 * Opens the scene that a page carries, and lets the board grow by the folders somebody adds to it.
 */
import { vouchForBlocks } from "../worker-block";
import type { SceneData } from "./payload";
import { newcomersFor } from "./scan-here";
import { openScene, type Given, type OpenScene } from "./scene";
import { stageIn } from "./stage";

/** The hashes of what else the page carries, from its build; nothing where it carries no scanner. */
declare const SCAN_BLOCK_HASHES: Readonly<Record<string, string>>;

let data = JSON.parse(document.getElementById("data")!.textContent) as SceneData, open: OpenScene | null = null; const root = stageIn(document.getElementById("here")!, Boolean(data.page));
const show = (given: Given): void => { open = openScene(data, root, given); Object.assign(window, { trial: open.trial }); };
/** Another board in place of this one, seen from where one stands. The old picture stays until the new one can be shown. */
const next = (board: SceneData, given: Given, name: string): void => {
  const old = root.getElementById("scene") as HTMLCanvasElement, fresh = document.createElement("canvas"), still = document.createElement("canvas"); still.width = old.width; still.height = old.height; open?.close(); fresh.id = "scene"; old.removeAttribute("id"); old.replaceWith(fresh); data = board; show(given);
  const trial = open!.trial as { systems: { name: string; at: unknown }[]; around: (thing: unknown) => unknown; fly: (to: unknown) => void }, own = trial.systems.find(system => system.name === name); if (own) setTimeout(() => trial.fly(trial.around(own)), 900);
};
if (Object.keys(SCAN_BLOCK_HASHES).length) { vouchForBlocks(SCAN_BLOCK_HASHES); show({ newcomers: newcomersFor(() => data), next }); } else show({});
