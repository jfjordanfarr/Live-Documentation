/**
 * The one scene inside the Explorer: from the World Map through a building's wall to a file, and into the page's own 2D map as the
 * last thing that opens. It stands beside the views there are and takes nothing from them; a press on its button shows it and
 * another goes back. The places of all files are found beside the page the first time somebody asks for it.
 */
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import { iconButton } from "../panels/icon-button";
import { beside } from "./beside";
import { ownMap } from "./maps";
import { boardOf } from "./one-folder";
import type { SceneData } from "./payload";
import type { ToPlace } from "./placer";
import { openScene, type OpenScene } from "./scene";
import { stageIn } from "./stage";

/** The code that places a board beside the page, as text: the build puts it here. */
declare const PLACER: string;
/** Where a browser keeps whether somebody was in the scene last. */
const KEPT = "live-documentation-scene";

/** What the scene needs of the page it stands in. */
export interface Around {
  /** The element it is drawn in, and the element that holds the page's 2D map, which it borrows while it is shown. */
  host: HTMLElement; map: HTMLElement;
  /** What was scanned, and its board where it has one; the folders that nobody outside uses; and what the whole is called. */
  graph: LiveDocGraph; board?: { text: string; path: string }; aside: readonly string[]; name: string;
  /** Where the scene lies ready, with its past and its sound, if somebody prepared it. */
  ready?: string;
  /** Has the 2D map show a file, and says which it shows. */
  show(this: void, path: string): void; subject(this: void): string | undefined;
  /** What one is at in the views there are: a file, a folder, a system by its name, or null on the World Map. */
  at(this: void): string | null;
  /** The list that says where one is; the scene is shown now or no longer; and whether the 2D map is what one sees of it. */
  places: HTMLElement; went(this: void, on: boolean): void; front(this: void, live: boolean): void;
  /** One is out on the board by day, or no longer. */
  outside(this: void, yes: boolean): void;
}
/** The scene as the page has it: its button, whether it is shown, and how one goes to a file in it. */
export interface InExplorer { button: HTMLButtonElement; readonly on: boolean; readonly flat: boolean; turn(on: boolean): void; goTo(path: string): boolean; up(): void; dispose(): void }

/** A graph without what a worker cannot be handed. */
const plain = (graph: LiveDocGraph): LiveDocGraph => { try { return structuredClone(graph); } catch { return JSON.parse(JSON.stringify(graph)) as LiveDocGraph; } };

/** Makes the scene ready to be shown in the Explorer. */
export function sceneInExplorer(around: Around): InExplorer {
  const { host, map, graph, board, aside, name, ready, places } = around, over = new AbortController(), place = map.parentElement!, after = map.nextSibling, button = iconButton("One scene, from the World Map to a file", '<path d="M12 3 4 7.5v9l8 4.5 8-4.5v-9z"/><circle cx="12" cy="12" r="3"/>');
  let data: Promise<SceneData> | null = null, open: OpenScene | null = null, session: AbortController | null = null, stand: { at: [number, number, number]; span: number; turn: number; lift: number } | undefined, left: string | null = null, night = false; const root = stageIn(host);
  button.setAttribute("aria-pressed", "false"); button.className = "frame-appearance-btn frame-scene";
  // Whoever is about to press it finds it half done.
  button.addEventListener("pointerenter", () => void placed().catch(() => { data = null; }), { signal: over.signal });
  const find = (): Promise<SceneData> => beside<SceneData>(PLACER, { graph: plain(graph), board: board ?? boardOf(name), aside } satisfies ToPlace, (_worker, { data: scene }: MessageEvent<SceneData>, done) => done(scene), over.signal);
  // What was prepared has a past and a sound. Where it cannot be had, the page finds today's places by itself.
  const fetched = async (at: string): Promise<SceneData> => { const answer = await fetch(at, { signal: over.signal }); if (!answer.ok) throw new Error(`${at}: ${answer.status}`); return await answer.json() as SceneData; };
  const placed = (): Promise<SceneData> => data ??= ready === undefined ? find() : fetched(ready).catch((error: unknown) => { if (over.signal.aborted) throw error; return find(); });
  const show = async (): Promise<void> => {
    button.setAttribute("aria-pressed", "true"); button.setAttribute("aria-busy", "true"); let scene: SceneData; try { scene = await placed(); } catch (error) { data = null; button.setAttribute("aria-pressed", "false"); throw error; } finally { button.removeAttribute("aria-busy"); }
    if (over.signal.aborted || button.getAttribute("aria-pressed") !== "true" || open) return;
    const at = around.at(); session = new AbortController(); host.append(map); around.went(true);
    // A canvas that has let its graphics card go is not used again.
    const old = root.getElementById("scene")!, fresh = document.createElement("canvas"); fresh.id = "scene"; old.replaceWith(fresh);
    open = openScene(scene, root, { maps: [ownMap({ box: map, show: around.show, subject: around.subject, front: around.front }, host, session.signal)], night, ...(stand && at === left ? { stand } : { from: at }), outside: around.outside, places: parts => places.replaceChildren(...parts.map(({ text, go }, i) => { const item = document.createElement("li"), crumb = document.createElement("button"); item.className = "frame-crumb-item"; item.classList.toggle("frame-crumb-item--short", text.length <= 8); crumb.type = "button"; crumb.className = "frame-crumb"; const words = document.createElement("span"); words.className = "frame-crumb-name"; words.textContent = text; crumb.append(words); crumb.title = text; crumb.onclick = go; if (i === parts.length - 1) crumb.setAttribute("aria-current", "location"); item.append(crumb); return item; })) }); Object.assign(window, { trial: open.trial });
  };
  const leave = (): void => {
    button.setAttribute("aria-pressed", "false"); if (!open) return; const { eye } = open.trial as { eye: { at: { x: number; y: number; z: number }; span: number; turn: number; lift: number } }; stand = { at: [eye.at.x, eye.at.y, eye.at.z], span: eye.span, turn: eye.turn, lift: eye.lift }; night = root.getElementById("stage")!.classList.contains("night");
    session?.abort(); open.close(); open = null; places.replaceChildren(); place.insertBefore(map, after); around.went(false); left = around.at();
  };
  const turn = (on: boolean): void => { try { localStorage.setItem(KEPT, on ? "on" : ""); } catch { /* Not kept then. */ } if (on) void show().catch(error => { button.title = error instanceof Error ? error.message : String(error); }); else leave(); };
  button.addEventListener("click", () => turn(button.getAttribute("aria-pressed") !== "true"), { signal: over.signal });
  return {
    button, get on() { return open !== null; }, get flat() { return (open?.flat() ?? 0) > 0.5; }, turn, goTo: path => open?.goTo(path) ?? false, up: () => open?.up(),
    dispose: () => { leave(); over.abort(); }
  };
}
/** Whether somebody was in the scene last, or the address asks for it. */
export const sceneWasOn = (): boolean => { if (new URLSearchParams(location.search).has("scene")) return true; try { return localStorage.getItem(KEPT) === "on"; } catch { return false; } };
