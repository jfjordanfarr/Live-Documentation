/**
 * Decides what stands on the 2D map once something is held, in which column, and how the view moves there. What a held
 * file uses stands on its left and what uses it on its right, gathered into its own folders until few things stand on a
 * side. How far down each thing stands is `folder-grid.ts`'s to say.
 *
 * Pure geometry in the map's own units: no DOM, so the unit tests and the renderer run the same code.
 */

import { parentDirectory } from "./directory-bands";
import type { Box } from "./held-layout";

/** The left of a held file is what it uses; the right is what uses it. */
export type Side = -1 | 1;

/** As many rows as this, what stands on one side of a held file can still be read in one window. */
const SIDE_ROWS = 37;
/** So few files of one folder always stand as files; more stand as their folder where the side has no room for them. */
const AS_FILES = 2;
/** At most this many lines a folder's list has: its files by name, and one for the rest. */
const FOLDER_LINES = 9;
/** The rows a file's card takes round its names, with the line that counts its other names; a list round its own; and a folder's name. */
const ROUND_NAMES = 3, ROUND_LIST = 1, FOLDER_NAME = 1;

/** The scales at which a card's title starts to keep its size on the screen, and its names, too small to tell as text, go. */
export const FAR = { titlesGrow: 0.63, namesGo: 0.3 } as const;

/** One reference between two files, whichever end is held, and the line of each one's card that it ends at. */
export interface Touch {
  source: string;
  target: string;
  sourceName?: string | null;
  targetName?: string | null;
}

/** What stands beside the held files, before anything is measured. */
export interface Gathering {
  /** The thing each touched file stands in: itself, or the folder that gathers it. */
  standsIn: Map<string, string>;
  /** Each gathered folder and the files in it that are touched. */
  folders: Map<string, Set<string>>;
  /** The held file each other thing stands beside, and on which side. */
  beside: Map<string, { of: string; side: Side }>;
}

/**
 * Gather what the held files touch. A thing stands once, beside the first held file that touches it. How a held file's
 * neighbours are gathered is settled when it is held, and nothing held after it changes that: a file pressed in a folder
 * is held, and the folder still stands and names it, so that the same press in the same place lets it go.
 */
export function gather(held: readonly string[], touches: readonly Touch[], directoryOf: (file: string) => string): Gathering {
  const standsIn = new Map(held.map(file => [file, file]));
  const folders = new Map<string, Set<string>>(), beside: Gathering["beside"] = new Map();
  const isHeld = new Set(held), taken = new Set<string>();
  for (const [index, file] of held.entries()) for (const side of [-1, 1] as const) {
    const earlier = new Set(held.slice(0, index));
    const groups = new Map<string, Set<string>>();
    const seen = new Map<string, Set<string>>();
    for (const { source, target, sourceName, targetName } of touches) {
      const other = side < 0 ? (source === file ? target : null) : target === file ? source : null;
      if (other === null || other === file) continue;
      const name = side < 0 ? targetName : sourceName, names = seen.get(other);
      if (names) { if (name) names.add(name); continue; }
      if (taken.has(other) && !earlier.has(other)) continue;
      seen.set(other, new Set(name ? [name] : []));
      taken.add(other);
      const directory = directoryOf(other);
      (groups.get(directory) ?? groups.set(directory, new Set()).get(directory)!).add(other);
    }
    const newcomers = (group: ReadonlySet<string>): string[] => [...group].filter(each => !earlier.has(each));
    // A file is shown with its own names wherever there is room for it. Only then are files gathered into their folder,
    // the most of one folder first, and only then small folders into those above them.
    const folded = new Set<string>();
    const asFiles = (directory: string): number => newcomers(groups.get(directory)!).reduce((sum, file) => sum + seen.get(file)!.size + ROUND_NAMES, FOLDER_NAME);
    const asFolder = (directory: string): number => FOLDER_NAME + ROUND_LIST + Math.min(FOLDER_LINES, newcomers(groups.get(directory)!).length);
    const high = (): number => [...groups.keys()].reduce((sum, directory) => sum + (folded.has(directory) ? asFolder(directory) : asFiles(directory)), 0);
    const depth = (directory: string): number => directory === "" ? 0 : directory.split("/").length;
    while (high() > SIDE_ROWS) {
      const most = [...groups.keys()].filter(directory => !folded.has(directory) && newcomers(groups.get(directory)!).length > AS_FILES)
        .sort((a, b) => asFiles(b) - asFolder(b) - asFiles(a) + asFolder(a) || (a < b ? -1 : 1))[0];
      if (most !== undefined) { folded.add(most); continue; }
      const deepest = [...groups.keys()].filter(directory => directory !== "")
        .sort((a, b) => depth(b) - depth(a) || groups.get(a)!.size - groups.get(b)!.size || (a < b ? -1 : 1))[0];
      if (deepest === undefined || groups.size === 1) break;
      const parent = parentDirectory(deepest);
      const into = groups.get(parent) ?? new Set<string>();
      for (const each of groups.get(deepest)!) into.add(each);
      groups.delete(deepest);
      groups.set(parent, into);
      if (folded.delete(deepest)) folded.add(parent);
    }
    for (const [directory, group] of groups) {
      const fresh = newcomers(group);
      if (!folded.has(directory)) {
        for (const each of fresh) if (!isHeld.has(each)) { standsIn.set(each, each); beside.set(each, { of: file, side }); }
        continue;
      }
      if (!folders.has(directory)) { folders.set(directory, new Set()); beside.set(directory, { of: file, side }); }
      for (const each of group) {
        folders.get(directory)!.add(each);
        if (!isHeld.has(each)) standsIn.set(each, directory);
      }
    }
  }
  return { standsIn, folders, beside };
}

/** What a card came out of when it was opened, and the line of that one that was pressed. */
export interface CameOut {
  thing: string;
  key: string;
}

/** What each opened folder came out of: the opened folder it is a line of. One that has something of its own here is no line. */
export function foldersOut(opened: ReadonlySet<string>, hasOwn: (folder: string) => boolean): Map<string, CameOut> {
  return new Map([...opened].flatMap(folder => folder !== "" && opened.has(parentDirectory(folder)) && !hasOwn(folder) ? [[folder, { thing: parentDirectory(folder), key: folder }]] : []));
}

/** A folder and every folder opened out of it, itself first. */
export function withThoseOut(out: ReadonlyMap<string, CameOut>, folder: string): string[] {
  const all = [folder];
  for (const each of all) for (const [id, from] of out) if (from.thing === each && !all.includes(id)) all.push(id);
  return all;
}

/** The part of the screen the picture may use, in screen pixels. */
export interface Room {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A camera that draws map point (x, y) at screen point (x·k + dx, y·k + dy). */
export interface View {
  k: number;
  dx: number;
  dy: number;
}

/** The scale at which a name is 9 px high on the screen. The picture never steps back past it on its own; only a person does. */
export const READ_SCALE = 0.7;
/** The scale the picture keeps while it can be had by sliding up into empty space instead. */
const EASY_SCALE = 0.8;

/** The box round all of these. */
export const extent = (boxes: readonly Box[]): { left: number; top: number; right: number; bottom: number } => ({
  left: Math.min(...boxes.map(box => box.left)), top: Math.min(...boxes.map(box => box.top)),
  right: Math.max(...boxes.map(box => box.left + box.width)), bottom: Math.max(...boxes.map(box => box.top + box.height))
});

/** Whether all of a box is inside the room. */
export function inView({ left, top, width, height }: Box, { k, dx, dy }: View, room: Room): boolean {
  return left * k + dx >= room.left - 1 && (left + width) * k + dx <= room.left + room.width + 1 && top * k + dy >= room.top - 1 && (top + height) * k + dy <= room.top + room.height + 1;
}

/** A point of the map and where on the screen it is to stay. */
export interface Pressed { x: number; y: number; screenX: number; screenY: number }

/** The largest scale at which all the boxes are in view with the pressed point where it is. */
function stillScale(pressed: Pressed, boxes: readonly Box[], room: Room): number {
  const { left, top, right, bottom } = extent(boxes);
  return Math.min(
    (room.left + room.width - pressed.screenX) / Math.max(1, right - pressed.x), (pressed.screenX - room.left) / Math.max(1, pressed.x - left),
    (room.top + room.height - pressed.screenY) / Math.max(1, bottom - pressed.y), (pressed.screenY - room.top) / Math.max(1, pressed.y - top)
  );
}

/** The largest scale at which the room holds all the boxes, wherever they stand. */
const fitting = (boxes: readonly Box[], room: Room): number => {
  const { left, top, right, bottom } = extent(boxes);
  return Math.min(room.width / Math.max(1, right - left), room.height / Math.max(1, bottom - top));
};

/** How large what came out can be shown: with the line pressed held still, with it free to rise, and with the view free to slide while that line stays in it. */
export interface Reach { still: number; risen: number; slid: number }

/** How large the boxes can be shown with the pressed point held still, and with it free to rise as far as `keep` stays in view. */
export function roomFor(pressed: Pressed, boxes: readonly Box[], keep: readonly Box[], room: Room): Reach {
  const { left, right, bottom } = extent(boxes), top = extent([...boxes, ...keep]).top;
  return {
    still: stillScale(pressed, boxes, room),
    risen: Math.min((room.left + room.width - pressed.screenX) / Math.max(1, right - pressed.x), (pressed.screenX - room.left) / Math.max(1, pressed.x - left), room.height / Math.max(1, bottom - top)),
    slid: fitting([...boxes.slice(-1), { left: pressed.x, top: pressed.y, width: 0, height: 0 }], room)
  };
}

/**
 * The first view of a picture: as large as it fits, never larger than life nor smaller than it can be read, from the top
 * of the room down, since what opens later comes out below. One that does not fit is entered at the first of `first`
 * with as many of the others as stand in the room beside it, and where that one is itself larger than the room, at its
 * beginning: its name is what says where one is.
 */
export function firstView(boxes: readonly Box[], first: readonly Box[], room: Room): View {
  const { left, top, right, bottom } = extent(boxes);
  const k = Math.min(1, Math.max(READ_SCALE, fitting(boxes, room)));
  const entered = first.slice(0, 1);
  for (const box of first.slice(1)) {
    const joined = extent([...entered, box]);
    if ((joined.right - joined.left) * k <= room.width && (joined.bottom - joined.top) * k <= room.height) entered.push(box);
  }
  const at = extent(entered.length ? entered : boxes);
  /** The middle of what is entered at, or of as much of it as the room holds from its beginning. */
  const middle = (low: number, high: number, size: number): number => low + Math.min(high - low, size / k) / 2;
  /** Where one axis begins: `rest` where all of it fits, else with the middle of what is entered at in the middle, and no empty edge. */
  const along = (low: number, high: number, centre: number, near: number, size: number, rest: number): number =>
    (high - low) * k <= size + 0.5 ? rest : Math.min(near - low * k, Math.max(near + size - high * k, near + size / 2 - centre * k));
  return { k, dx: along(left, right, middle(at.left, at.right, room.width), room.left, room.width, room.left + (room.width - (left + right) * k) / 2),
    dy: along(top, bottom, middle(at.top, at.bottom, room.height), room.top, room.height, room.top - top * k) };
}

/** The part of the room that a panel leaves clear, on whichever side of it these boxes can be shown largest. */
export function besidePanel(room: Room, panel: Room, boxes: readonly Box[]): Room {
  const right = room.left + room.width, bottom = room.top + room.height, past = panel.left + panel.width, under = panel.top + panel.height;
  if (!boxes.length || panel.left >= right || past <= room.left || panel.top >= bottom || under <= room.top) return room;
  const sides: Room[] = [{ ...room, left: past, width: right - past }, { ...room, width: panel.left - room.left }, { ...room, height: panel.top - room.top }, { ...room, top: under, height: bottom - under }];
  return sides.reduce((best, side) => Math.min(1, fitting(boxes, side)) > Math.min(1, fitting(boxes, best)) ? side : best);
}

/**
 * Move only as far as shows what came out. `must` comes into view; `near` joins it, nearest first, while names stay
 * readable. The pressed point stays where it is on the screen as long as names can be read. For a sheet it may rise into
 * the empty space above, with `keep` still in view and unless it is told not to rise, before names get small; and past the least size that is read, the
 * picture slides the least that shows what must be seen and, as far as they fit with it, the `titles`. Where nothing was
 * pressed (null), all of it moves freely. `smallest` is that least size, and 0 where a person asked to see all of it.
 */
export function stepBack(from: View, pressed: Pressed | null, must: readonly Box[], near: readonly Box[], keep: readonly Box[], room: Room, rises = true, titles: readonly Box[] = [], smallest = READ_SCALE): View {
  const seen = [...must];
  const scaleOf = (boxes: readonly Box[]): number => fitting(boxes, room);
  const least = Math.min(READ_SCALE, from.k);
  for (const box of [...titles, ...near]) if (scaleOf([...seen, box]) >= least) seen.push(box);
  if (!pressed && !seen.length) return from;
  const { still, risen } = !seen.length ? { still: Infinity, risen: Infinity } : pressed ? roomFor(pressed, seen, keep, room) : { still: scaleOf(seen), risen: 0 };
  const k = Math.min(from.k, Math.max(still, near.length || !rises ? 0 : Math.min(risen, EASY_SCALE), smallest));
  const middle = { x: room.left + room.width / 2, y: room.top + room.height / 2 };
  const dx = pressed ? pressed.screenX - pressed.x * k : middle.x - (middle.x - from.dx) / from.k * k;
  const dy = pressed ? pressed.screenY - pressed.y * k : middle.y - (middle.y - from.dy) / from.k * k;
  // What does not fit together is dropped from the least particular end, which `must` keeps last.
  const shown = pressed ? [...must] : seen;
  while (shown.length > 1 && scaleOf(shown) < k - 1e-6) shown.pop();
  for (const title of titles) if (scaleOf([...shown, title]) >= k - 1e-6) shown.push(title);
  if (!shown.length) return { k, dx, dy };
  /** The least slide that brings low..high inside the room; what is larger than the room is seen from its start. */
  const slide = (low: number, high: number, near: number, far: number): number =>
    low < near || high - low > far - near ? near - low : high > far ? far - high : 0;
  const { left, top, right, bottom } = extent(shown), farX = room.left + room.width, farY = room.top + room.height;
  return { k, dx: dx + slide(left * k + dx, right * k + dx, room.left, farX), dy: dy + slide(top * k + dy, bottom * k + dy, room.top, farY) };
}
