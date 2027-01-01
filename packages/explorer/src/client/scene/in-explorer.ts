/**
 * The one scene inside the Explorer: from the World Map through a building's wall to a file, and into the page's own 2D map as the
 * last thing that opens. It stands beside the views there are and takes nothing from them; a press on its button shows it and
 * another goes back. The places of all files are found beside the page the first time somebody asks for it.
 */
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import type { ToldStory } from "@live-documentation/engine/live-docs/story";

import { focusQuietly } from "../dom";
import { activePalette, sceneOf } from "../palette";
import { iconButton } from "../panels/icon-button";
import { hasExplorerParams } from "../persistence/view-code";
import type { FolderPlaces } from "../stored-scan";
import { pixelsToUnits } from "../views/worldMap/layout";
import { readSceneAddress, withSceneAddress, type SceneAddress } from "./address";
import { beside } from "./beside";
import { type Wish, wishOf } from "./graphics";
import type { Going } from "./graphics-panel";
import { landmarkStory } from "./landmarks";
import { ownMap } from "./maps";
import { boardOf } from "./one-folder";
import type { Asked, Page, Shown } from "./page";
import type { SceneData } from "./payload";
import { SPOT } from "./place";
import type { ToPlace } from "./placer";
import type { Arrival, Finish } from "./scan-here";
import { openScene, type Given, type Newcomers, type OpenScene } from "./scene";
import { sketchOf } from "./sketch";
import { stageIn } from "./stage";

/** The code that places a board beside the page, as text: the build puts it here. */
declare const PLACER: string;
/** Where a browser keeps whether somebody was in the scene last. */
const KEPT = "live-documentation-scene";

/** How the scene is opened where it stood already and has had to make way for another map: as it was, and going to what is new. */
export interface SceneBegin { stand: NonNullable<Given["stand"]>; sound: boolean; above: boolean; /** The picture as it was, which stands there until the new one can. */ still: HTMLCanvasElement }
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
  /** Where its cards, its bar of time and its desk stand. */
  parent: HTMLElement; room: HTMLElement; desk: HTMLElement;
  /** Whether the board lies in the dark, and whether every way between two buildings is drawn: both are the World Map's own switches. */
  dark(this: void): boolean; lines(this: void): boolean; light: Page["light"];
  /** Whether files of a kind are to be shown, as the boxes in the key say at that moment. */
  kinds(this: void, kind: string): boolean;
  /** One is out on the board by day, or no longer; a file is held; what the pointer is on; and what was pressed last. */
  outside: Page["outside"]; held: Page["held"]; pointed: Page["pointed"]; pressed: Page["pressed"];
  /** What can be done in the scene, what is on in it, or where one stands is another than before. */
  changed(this: void): void;
}
/** The scene as the page has it: its button, whether it is shown, and how one goes to a file in it. */
export interface InExplorer {
  button: HTMLButtonElement; /** Somebody asked for it before the page was there. */ readonly asked: boolean; readonly on: boolean; readonly flat: boolean;
  /** The page opens on it by itself. */
  readonly opens: boolean;
  /** The page is opening on it, and there is nothing of it to see yet: no other map is drawn meanwhile. */
  readonly coming: boolean;
  /** What is on in it and how to ask for things, while it is shown. */
  readonly shown: Shown | null; readonly ask: Asked | null;
  /** The landmarks of its history as a story, where nobody has written one; null until the scene is there. */
  readonly landmarks: ToldStory | null;
  turn(on: boolean): void; goTo(path: string): boolean;
  /** Goes to where an address says, as Back and Forward do. */
  stand(address: SceneAddress): void;
  /** Which file the 2D map is at now, while one is in it. */
  at(path: string): void; up(): void;
  /** Draws it anew in other colours, from where one stands. */
  recolour(): void; /** How it is drawn, while it is shown. */ readonly going: Going | null; draw(wish: Wish): void;
  /** An address with where one stands in the scene; and one that shows somebody else just what one sees. */
  address(href: string): string; shared(href: string): string; dispose(): void;
}

/** Where an eye is, as the scene keeps it, and as plain numbers. */
interface Eye { at: { x: number; y: number; z: number }; span: number; turn: number; lift: number }
const standOf = ({ at: { x, y, z }, span, turn, lift }: Eye): NonNullable<Given["stand"]> => ({ at: [x, y, z], span, turn, lift });
/** A graph without what a worker cannot be handed. */
const plain = (graph: LiveDocGraph): LiveDocGraph => { try { return structuredClone(graph); } catch { return JSON.parse(JSON.stringify(graph)) as LiveDocGraph; } };

/** What the address asks of the scene; or nothing but that it is shown, where the address asks for nothing at all and somebody was in it last. */
const askedFor = (opens = false): SceneAddress | null => { const asked = readSceneAddress(location.search); if (asked || hasExplorerParams(new URLSearchParams(location.search))) return asked; if (opens) return {}; try { return localStorage.getItem(KEPT) === "on" ? {} : null; } catch { return null; } };

/** Where a browser keeps how finely the scene is to be drawn. */
const WISH = "live-documentation-graphics";
const wishKept = (): Wish => { try { return wishOf(JSON.parse(localStorage.getItem(WISH) ?? "null")); } catch { return "auto"; } };

/** Makes the scene ready to be shown in the Explorer. */
export function sceneInExplorer(around: Around): InExplorer {
  const { host, map, graph, board, aside, name, ready, opens, places, planting } = around, begin = planting?.begin, over = new AbortController(), place = map.parentElement!, after = map.nextSibling, button = iconButton("One scene, from the World Map to a file", '<path d="M12 3 4 7.5v9l8 4.5 8-4.5v-9z"/><circle cx="12" cy="12" r="3"/>');
  let data: Promise<SceneData> | null = null, open: OpenScene | null = null, session: AbortController | null = null, stand: NonNullable<Given["stand"]> | undefined, left: string | null = null, kept: readonly string[] | undefined, wish = wishKept(), first = begin ? {} : askedFor(opens), above = begin?.above ?? first?.above ?? false, arriving = Boolean(begin), day: string | undefined, sounded = false, landmarks: ToldStory | null = null; const root = stageIn(host), fresh1 = opens && first !== null && first.at === undefined;
  let coming = ready !== undefined && first !== null && !begin; const came = (): void => { coming = false; document.body.classList.remove("scene-coming"); }; if (coming) { document.body.classList.add("scene-coming"); document.body.classList.toggle("world-active", !around.dark()); }
  // Its button is a switch in the bar, or a line with a tick in the menu.
  const mark = (on: boolean): void => button.setAttribute(button.getAttribute("role") ? "aria-checked" : "aria-pressed", String(on)), marked = (): boolean => (button.getAttribute("aria-checked") ?? button.getAttribute("aria-pressed")) === "true"; mark(false); button.className = "frame-appearance-btn frame-scene";
  // Whoever is about to press it finds it half done.
  button.addEventListener("pointerenter", () => void placed().catch(() => { data = null; }), { signal: over.signal });
  const find = (): Promise<SceneData> => beside<SceneData>(PLACER, { graph: plain(graph), board: board ?? boardOf(name), aside } satisfies ToPlace, (_worker, { data: scene }: MessageEvent<SceneData>, done) => done(scene), over.signal);
  // What was prepared has a past and a sound. Where it cannot be had, the page finds today's places by itself.
  const placed = (): Promise<SceneData> => data ??= ready === undefined ? find() : ready(over.signal).catch((error: unknown) => { if (over.signal.aborted) throw error; return find(); });
  // While another map is made the last picture of the old one stands in its place, and gives way once there is a new one behind it.
  let still = begin?.still ?? null; const hang = (picture: HTMLCanvasElement): void => { still?.remove(); still = picture; picture.setAttribute("aria-hidden", "true"); picture.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:2;visibility:visible;pointer-events:none"; host.append(picture); };
  if (still) { hang(still); document.body.classList.add("scene-on"); document.body.classList.toggle("world-active", !around.dark()); }
  const lift = (): void => { const picture = still; still = null; if (!picture?.isConnected) return; let left = 4; const wait = (): void => { if (left--) { requestAnimationFrame(wait); return; } if (matchMedia("(prefers-reduced-motion: reduce)").matches) picture.remove(); else void picture.animate({ opacity: [1, 0] }, { duration: 240, easing: "ease-in-out", fill: "forwards" }).finished.finally(() => picture.remove()); }; wait(); };
  /** Hands a folder that was read to whoever can join it to the rest, with the place it was given and where one stands. */
  const put: Finish = async (arrival, at) => {
    if (!open || !planting) return; const units = (x: number, z: number): { x: number; y: number } => { const [u, v] = pixelsToUnits([x, z]); return { x: u, y: v }; }, { eye } = open.api as { eye: Eye };
    await planting.join(arrival, { layout: open.ground().map(({ name, x, z }) => ({ name, ...units(x, z) })), newest: units(at.x, at.z) }, { stand: standOf(eye), sound: open.shown().sound, above, still: open.still() });
  };
  const titled = (part: { text: string; go: () => void }): { text: string; title: string; go: () => void } => ({ ...part, title: part.text });
  const page: Page = {
    parent: around.parent, room: around.room, desk: around.desk, light: around.light, outside: around.outside, held: around.held, pointed: around.pointed, pressed: around.pressed, changed: () => { above = open?.above() ?? above; around.changed(); },
    // Where the way is long, what lies between the building and the last folder is said by one sign, and that leads to the innermost of it.
    places: all => { const between = all.slice(2, -2), parts: { text: string; title: string; go: () => void }[] = between.length > 1 ? [...all.slice(0, 2).map(titled), { text: "\u2026", title: between.map(({ text }) => text).join(" / "), go: between.at(-1)!.go }, ...all.slice(-2).map(titled)] : all.map(titled); places.replaceChildren(...parts.map(({ text, title, go }, i) => { const item = document.createElement("li"), crumb = document.createElement("button"); item.className = "frame-crumb-item"; item.classList.toggle("frame-crumb-item--short", text.length <= 8); crumb.type = "button"; crumb.className = "frame-crumb"; const words = document.createElement("span"); words.className = "frame-crumb-name"; words.textContent = text; crumb.append(words); crumb.title = title; crumb.onclick = go; if (i === parts.length - 1) crumb.setAttribute("aria-current", "location"); item.append(crumb); return item; })); }
  };
  const show = async (): Promise<void> => {
    mark(true); button.setAttribute("aria-busy", "true"); let scene: SceneData; try { scene = await placed(); } catch (error) { data = null; mark(false); button.removeAttribute("aria-busy"); throw error; }
    if (over.signal.aborted || !marked() || open) { button.removeAttribute("aria-busy"); return; }
    // What is coming stands there at once in clear glass, at its own place, and gives way to the scene once that has a picture. A building whose history is all there is to see is entered at once, and has no board before it.
    if (coming && host.clientWidth && (!scene.days || scene.systems.filter(({ nest }) => nest).length > 1)) { const dock = document.querySelector(".perspective-controls:not([hidden])")?.getBoundingClientRect(); hang(sketchOf(scene, sceneOf(activePalette()).boards[around.dark() ? "night" : "day"], { width: host.clientWidth, height: host.clientHeight, scale: Math.min(2, devicePixelRatio), ...(dock?.width ? { foot: host.getBoundingClientRect().bottom - dock.top + 14 } : {}), ...(planting ? { spot: SPOT } : {}) })); await new Promise(done => { requestAnimationFrame(() => setTimeout(done)); }); if (over.signal.aborted || !marked() || open) return; }
    const at = around.at(); session = new AbortController(); landmarks ??= scene.trips.some(({ stops }) => stops.some(stop => stop.day !== undefined)) ? null : landmarkStory(scene);
    // The page gives the map the focus when it comes. Nobody walked there by the keyboard, so no ring is drawn round all of it.
    map.addEventListener("focusin", ({ target }) => { if (target === map) focusQuietly(map); }, { signal: session.signal });
    // A canvas that has let its graphics card go is not used again.
    const old = root.getElementById("scene")!, fresh = document.createElement("canvas"); fresh.id = "scene"; old.replaceWith(fresh);
    // A page that opens on the scene by itself opens on all of it, whatever its visitor held last.
    const from: Partial<Given> = first?.at !== undefined ? { from: first.at, arrives: true, ...(first.eye ? { eye: first.eye } : { down: true }), ...(first.kept ? { kept: first.kept } : {}) } : fresh1 && first ? {} : stand && at === left ? { stand, ...(kept ? { kept } : {}) } : { from: at }, wanted = first?.day ?? day;
    // Where no scene can be drawn the 2D map is given back as it was, and answers the hand again.
    try { open = openScene(scene, root, { page, maps: [ownMap({ box: map, show: around.show, subject: around.subject, front: around.front }, host, session.signal)], night: around.dark(), lines: around.lines(), kinds: around.kinds, wish, ...from, ...(wanted ? { day: wanted } : {}), above, ...(sounded ? { sound: true } : {}), ...(planting ? { newcomers: planting.newcomers(put) } : {}), ...(arriving && begin ? { stand: begin.stand, sound: begin.sound, toward: scene.systems.at(-1)!.name } : {}) }); } catch (error) { session.abort(); session = null; mark(false); button.removeAttribute("aria-busy"); throw error; }
    Object.assign(window, { __scene: open.api }); const mine = open;
    // What was there stays there, and answers, until the scene has a picture to show.
    try { await mine.ready; } finally { if (open === mine) { button.removeAttribute("aria-busy"); came(); } } if (open !== mine) return; host.append(map); around.went(true);
    first = null; arriving = false; around.changed(); lift();
  };
  /** Gives the page back to the views it has. `again`: only until the scene is there anew, and what stands in its place meanwhile stays. */
  const leave = (again = false): void => {
    mark(false); const early = !again && (coming || still !== null); if (!again) { button.removeAttribute("aria-busy"); still?.remove(); still = null; came(); } if (!open) { if (early) { around.went(false); around.changed(); } return; } stand = standOf((open.api as { eye: Eye }).eye); ({ day, kept } = open.place()); const mine = open; open = null;
    session?.abort(); mine.close(); places.replaceChildren(); place.insertBefore(map, after); around.went(false); left = around.at(); around.changed();
  };
  const failed = (error: unknown): void => { still?.remove(); still = null; if (coming) { came(); around.went(false); } button.title = error instanceof Error ? error.message : String(error); };
  const turn = (on: boolean): void => { try { localStorage.setItem(KEPT, on ? "on" : ""); } catch { /* Not kept then. */ } sounded = false; if (on) void show().catch(failed); else { first = null; leave(); } };
  button.addEventListener("click", () => turn(!marked()), { signal: over.signal });
  // The board's light is one switch for the World Map and the scene.
  const sky = new MutationObserver(() => open?.ask.night(around.dark())); sky.observe(document.documentElement, { attributes: true, attributeFilter: ["data-world-sky"] });
  return {
    button, asked: first !== null, opens: opens === true, get coming() { return coming; }, get on() { return open !== null; }, get flat() { return (open?.flat() ?? 0) > 0.5; }, get shown() { return open?.shown() ?? null; }, get ask() { return open?.ask ?? null; }, get landmarks() { return landmarks; }, turn, goTo: path => open?.goTo(path) ?? false, at: path => open?.at(path), up: () => open?.up(),
    stand: ({ at, day: wanted, above: over2, eye, kept: names = [] }) => { if (!open) { first = { ...(at === undefined ? {} : { at }), ...(wanted ? { day: wanted } : {}), ...(eye ? { eye } : {}), ...(names.length ? { kept: names } : {}) }; return; } const now = open.place(); if (now.day !== wanted) open.toDay(wanted); if (Boolean(over2) !== above) open.ask.below(!over2); if (at !== undefined && eye) open.goTo(at, eye); else if (at !== undefined && (at !== now.at || open.onTheWay() || open.shown().flat !== (open.shown().held === at))) open.goTo(at); if (at === null && (eye || names.join("\n") !== (now.at === null ? now.kept ?? [] : []).join("\n"))) open.keep(names, Boolean(eye)); },
    recolour: () => { if (!open) return; /* Before its first picture there is none to keep, and what stands there is drawn anew. */ if (!coming) hang(open.still()); sounded = open.shown().sound; leave(true); mark(true); void show().catch(failed); },
    get going() { return open ? { ...open.going(), wish } : null; }, draw: next => { wish = next; try { localStorage.setItem(WISH, JSON.stringify(next)); } catch { /* Kept for this visit then. */ } open?.ask.wish(next); },
    /* A file that is held outside its 2D map is not that map: then the address says how one looks at it. */
    address: href => { const now = open?.place(); return withSceneAddress(href, open && now?.at && !now.above && open.shown().held === now.at && !open.shown().flat ? open.sight() : now ?? first); }, shared: href => withSceneAddress(href, open ? open.sight() : first),
    dispose: () => { sky.disconnect(); coming = false; leave(); over.abort(); }
  };
}
