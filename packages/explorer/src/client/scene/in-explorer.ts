/**
 * The one scene inside the Explorer: from the World Map through a building's wall to a file, and into the page's own 2D map as the
 * last thing that opens. It stands beside the views there are and takes nothing from them; a press on its button shows it and
 * another goes back. The places of all files are found beside the page the first time somebody asks for it.
 */
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import { focusQuietly } from "../dom";
import { iconButton } from "../panels/icon-button";
import { hasExplorerParams } from "../persistence/view-code";
import type { FolderPlaces } from "../stored-scan";
import { pixelsToUnits } from "../views/worldMap/layout";
import { readSceneAddress, withSceneAddress, type SceneAddress } from "./address";
import { beside } from "./beside";
import { ownMap } from "./maps";
import { boardOf } from "./one-folder";
import type { SceneData } from "./payload";
import type { ToPlace } from "./placer";
import type { Arrival, Finish } from "./scan-here";
import { openScene, type Given, type Newcomers, type OpenScene } from "./scene";
import { stageIn } from "./stage";

/** The code that places a board beside the page, as text: the build puts it here. */
declare const PLACER: string;
/** Where a browser keeps whether somebody was in the scene last. */
const KEPT = "live-documentation-scene";

/** How the scene is opened where it stood already and has had to make way for another map: as it was, and going to what is new. */
export interface SceneBegin { stand: NonNullable<Given["stand"]>; night: boolean; sound: boolean; above: boolean; /** The picture as it was, which stands there until the new one can. */ still: HTMLCanvasElement }
/** Somebody who can read a folder that is put on the board here: the scanning page. */
export interface Planting {
  /** Asks for a folder in the scene's own panel and reads it. */
  newcomers(this: void, finish: Finish): Newcomers;
  /** Joins what was read to all there is, and shows the whole anew. */
  join(this: void, arrival: Arrival, stands: FolderPlaces, begin: SceneBegin): Promise<void>;
  /** What the scene is opened with, where a folder has just come. */
  begin?: SceneBegin;
}
/** What the scene needs of the page it stands in. */
export interface Around {
  /** The element it is drawn in, and the element that holds the page's 2D map, which it borrows while it is shown. */
  host: HTMLElement; map: HTMLElement;
  /** What was scanned, and its board where it has one; the folders that nobody outside uses; and what the whole is called. */
  graph: LiveDocGraph; board?: { text: string; path: string }; aside: readonly string[]; name: string;
  /** Fetches the scene that somebody prepared, with its past and its sound; and whether the page opens on it by itself, unless its address asks for another view. */
  ready?(this: void, signal: AbortSignal): Promise<SceneData>; opens?: boolean;
  /** Who reads a folder that somebody puts on the board; nobody, where the page has no scanner. */
  planting?: Planting;
  /** Has the 2D map show a file, and says which it shows. */
  show(this: void, path: string): void; subject(this: void): string | undefined;
  /** What one is at in the views there are: a file, a folder, a system by its name, or null on the World Map. */
  at(this: void): string | null;
  /** The list that says where one is; the scene is shown now or no longer; and whether the 2D map is what one sees of it. */
  places: HTMLElement; went(this: void, on: boolean): void; front(this: void, live: boolean): void;
  /** One is out on the board by day, or no longer. */
  outside(this: void, yes: boolean): void;
  /** What the page's address has to say of the scene is another than before. */
  changed(this: void): void;
}
/** The scene as the page has it: its button, whether it is shown, and how one goes to a file in it. */
export interface InExplorer { button: HTMLButtonElement; /** Somebody asked for it before the page was there. */ readonly asked: boolean; readonly on: boolean; readonly flat: boolean; turn(on: boolean): void; goTo(path: string): boolean; /** Which file the 2D map is at now, while one is in it. */ at(path: string): void; up(): void; /** An address with what it has to say of the scene; for somebody else with where one stands in it as well. */ address(href: string, whole: boolean): string; dispose(): void }

/** Where an eye is, as the scene keeps it, and as plain numbers. */
interface Eye { at: { x: number; y: number; z: number }; span: number; turn: number; lift: number }
const standOf = ({ at: { x, y, z }, span, turn, lift }: Eye): NonNullable<Given["stand"]> => ({ at: [x, y, z], span, turn, lift });
/** A graph without what a worker cannot be handed. */
const plain = (graph: LiveDocGraph): LiveDocGraph => { try { return structuredClone(graph); } catch { return JSON.parse(JSON.stringify(graph)) as LiveDocGraph; } };

/** What the address asks of the scene; or nothing but that it is shown, where the address asks for nothing at all and somebody was in it last. */
const askedFor = (opens = false): SceneAddress | null => { const asked = readSceneAddress(location.search); if (asked || hasExplorerParams(new URLSearchParams(location.search))) return asked; if (opens) return {}; try { return localStorage.getItem(KEPT) === "on" ? {} : null; } catch { return null; } };

/** Makes the scene ready to be shown in the Explorer. */
export function sceneInExplorer(around: Around): InExplorer {
  const { host, map, graph, board, aside, name, ready, opens, places, planting } = around, begin = planting?.begin, over = new AbortController(), place = map.parentElement!, after = map.nextSibling, button = iconButton("One scene, from the World Map to a file", '<path d="M12 3 4 7.5v9l8 4.5 8-4.5v-9z"/><circle cx="12" cy="12" r="3"/>');
  let data: Promise<SceneData> | null = null, open: OpenScene | null = null, session: AbortController | null = null, stand: { at: [number, number, number]; span: number; turn: number; lift: number } | undefined, left: string | null = null, night = begin?.night ?? false, first = begin ? {} : askedFor(opens), above = begin?.above ?? first?.above ?? false, arriving = Boolean(begin); const root = stageIn(host);
  button.setAttribute("aria-pressed", "false"); button.className = "frame-appearance-btn frame-scene";
  // Whoever is about to press it finds it half done.
  button.addEventListener("pointerenter", () => void placed().catch(() => { data = null; }), { signal: over.signal });
  const find = (): Promise<SceneData> => beside<SceneData>(PLACER, { graph: plain(graph), board: board ?? boardOf(name), aside } satisfies ToPlace, (_worker, { data: scene }: MessageEvent<SceneData>, done) => done(scene), over.signal);
  // What was prepared has a past and a sound. Where it cannot be had, the page finds today's places by itself.
  const placed = (): Promise<SceneData> => data ??= ready === undefined ? find() : ready(over.signal).catch((error: unknown) => { if (over.signal.aborted) throw error; return find(); });
  // While another map is made the last picture of the old one stands in its place, and gives way once there is a new one behind it.
  const still = begin?.still; if (still) { still.setAttribute("aria-hidden", "true"); still.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:2;visibility:visible;pointer-events:none"; host.append(still); document.body.classList.add("scene-on"); document.body.classList.toggle("world-active", !night); }
  const lift = (): void => { if (!still?.isConnected) return; let left = 4; const wait = (): void => { if (left--) { requestAnimationFrame(wait); return; } if (matchMedia("(prefers-reduced-motion: reduce)").matches) still.remove(); else void still.animate({ opacity: [1, 0] }, { duration: 240, easing: "ease-in-out", fill: "forwards" }).finished.finally(() => still.remove()); }; wait(); };
  /** Hands a folder that was read to whoever can join it to the rest, with the place it was given and where one stands. */
  const put: Finish = async (arrival, at) => {
    if (!open || !planting) return; const units = (x: number, z: number): { x: number; y: number } => { const [u, v] = pixelsToUnits([x, z]); return { x: u, y: v }; }, { eye, sound } = open.api as { eye: Eye; sound(this: void): boolean };
    await planting.join(arrival, { layout: open.ground().map(({ name, x, z }) => ({ name, ...units(x, z) })), newest: units(at.x, at.z) }, { stand: standOf(eye), night: root.getElementById("stage")!.classList.contains("night"), sound: Boolean(sound()), above, still: open.still() });
  };
  const show = async (): Promise<void> => {
    button.setAttribute("aria-pressed", "true"); button.setAttribute("aria-busy", "true"); let scene: SceneData; try { scene = await placed(); } catch (error) { data = null; button.setAttribute("aria-pressed", "false"); button.removeAttribute("aria-busy"); throw error; }
    if (over.signal.aborted || button.getAttribute("aria-pressed") !== "true" || open) { button.removeAttribute("aria-busy"); return; }
    const at = around.at(); session = new AbortController();
    // The page gives the map the focus when it comes. Nobody walked there by the keyboard, so no ring is drawn round all of it.
    map.addEventListener("focusin", ({ target }) => { if (target === map) focusQuietly(map); }, { signal: session.signal });
    // A canvas that has let its graphics card go is not used again.
    const old = root.getElementById("scene")!, fresh = document.createElement("canvas"); fresh.id = "scene"; old.replaceWith(fresh);
    open = openScene(scene, root, { maps: [ownMap({ box: map, show: around.show, subject: around.subject, front: around.front }, host, session.signal)], night, ...(first?.at !== undefined ? { from: first.at } : stand && at === left ? { stand } : { from: at }), ...(first?.day ? { day: first.day } : {}), above, chose: () => { above = open?.above() ?? above; around.changed(); }, outside: around.outside, ...(planting ? { newcomers: planting.newcomers(put) } : {}), ...(arriving && begin ? { stand: begin.stand, sound: begin.sound, toward: scene.systems.at(-1)!.name } : {}), places: parts => places.replaceChildren(...parts.map(({ text, go }, i) => { const item = document.createElement("li"), crumb = document.createElement("button"); item.className = "frame-crumb-item"; item.classList.toggle("frame-crumb-item--short", text.length <= 8); crumb.type = "button"; crumb.className = "frame-crumb"; const words = document.createElement("span"); words.className = "frame-crumb-name"; words.textContent = text; crumb.append(words); crumb.title = text; crumb.onclick = go; if (i === parts.length - 1) crumb.setAttribute("aria-current", "location"); item.append(crumb); return item; })) }); Object.assign(window, { __scene: open.api }); const mine = open;
    // What was there stays there, and answers, until the scene has a picture to show.
    try { await mine.ready; } finally { button.removeAttribute("aria-busy"); } if (open !== mine) return; host.append(map); around.went(true);
    first = null; arriving = false; around.changed(); lift();
  };
  const leave = (): void => {
    button.setAttribute("aria-pressed", "false"); if (!open) return; stand = standOf((open.api as { eye: Eye }).eye); night = root.getElementById("stage")!.classList.contains("night");
    session?.abort(); open.close(); open = null; places.replaceChildren(); place.insertBefore(map, after); around.went(false); left = around.at(); around.changed();
  };
  const turn = (on: boolean): void => { try { localStorage.setItem(KEPT, on ? "on" : ""); } catch { /* Not kept then. */ } if (on) void show().catch(error => { still?.remove(); button.title = error instanceof Error ? error.message : String(error); }); else { first = null; leave(); } };
  button.addEventListener("click", () => turn(button.getAttribute("aria-pressed") !== "true"), { signal: over.signal });
  return {
    button, asked: first !== null, get on() { return open !== null; }, get flat() { return (open?.flat() ?? 0) > 0.5; }, turn, goTo: path => open?.goTo(path) ?? false, at: path => open?.at(path), up: () => open?.up(),
    address: (href, whole) => withSceneAddress(href, open ? whole ? open.place() : above ? { above } : {} : first),
    dispose: () => { leave(); over.abort(); }
  };
}
