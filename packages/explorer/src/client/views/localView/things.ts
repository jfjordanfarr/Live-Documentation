/**
 * Decides what stands on the 2D map once something is held, and where. What a held file touches stands beside it, what
 * it uses on the left and what uses it on the right, gathered into its own folders until few things stand on a side.
 * Nothing held ever moves for a newcomer: a newcomer takes the nearest free place, and no two things overlap.
 *
 * Pure geometry in the map's own units: no DOM, so the unit tests and the renderer run the same code.
 */

import { parentDirectory } from "./directory-bands";

/** The left of a held file is what it uses; the right is what uses it. */
export type Side = -1 | 1;

/** As high as this, in the map's own units, what stands on one side of a held file can still be read in one window: about 36 lines. */
const SIDE_HIGH = 900;
/** So few files of one folder always stand as files; more stand as their folder where the side has no room for them. */
const AS_FILES = 2;
/** At most this many lines a folder's card has: its files by name, and one for the rest. */
const FOLDER_LINES = 9;
/** About how high a card of so many lines is, with the room below it. */
const highOf = (lines: number): number => 46 + 24 * lines + THING_GAP;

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
    const asFiles = (directory: string): number => newcomers(groups.get(directory)!).reduce((sum, file) => sum + highOf(seen.get(file)!.size), 0);
    const asFolder = (directory: string): number => highOf(Math.min(FOLDER_LINES, newcomers(groups.get(directory)!).length));
    const high = (): number => [...groups.keys()].reduce((sum, directory) => sum + (folded.has(directory) ? asFolder(directory) : asFiles(directory)), 0);
    const depth = (directory: string): number => directory === "" ? 0 : directory.split("/").length;
    while (high() > SIDE_HIGH) {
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

/** The line that says, beside a card's title, the folder it lies in. No name and no path is spelt so. */
export const ABOVE = "../";

/**
 * What each opened folder came out of: a file or a folder that says it beside its title, or the folder it is a line of.
 * What stands is asked in the order given, so what is held first; `kept` is where the last picture had it come out of,
 * and what was pressed since, and wins while that still stands. A folder that nothing standing leads to has no entry.
 */
export function foldersOut(opened: Iterable<string>, files: readonly string[], gathered: ReadonlySet<string>, directoryOf: (file: string) => string, kept: ReadonlyMap<string, CameOut>): Map<string, CameOut> {
  const out = new Map<string, CameOut>(), folders = new Set(opened), waiting = new Set([...folders].filter(folder => !gathered.has(folder)));
  const standing: Array<{ id: string; folder: boolean }> = [...files.map(id => ({ id, folder: false })), ...[...gathered].map(id => ({ id, folder: true }))];
  for (const honoured of [true, false]) for (let at = 0; at < standing.length; at++) {
    const { id, folder } = standing[at], above = folder ? id === "" ? null : parentDirectory(id) : directoryOf(id);
    for (const each of waiting) {
      const key = each === above ? ABOVE : folder && folders.has(id) && each !== "" && parentDirectory(each) === id ? each : null;
      if (key === null || honoured && kept.has(each) && kept.get(each)!.thing !== id) continue;
      out.set(each, { thing: id, key });
      waiting.delete(each);
      standing.push({ id: each, folder: true });
    }
  }
  return out;
}

/** A folder and every folder opened out of it, itself first. */
export function withThoseOut(out: ReadonlyMap<string, CameOut>, folder: string): string[] {
  const all = [folder];
  for (const each of all) for (const [id, from] of out) if (from.thing === each && !all.includes(id)) all.push(id);
  return all;
}

/** How many columns a list of names stands in, so that no card becomes a pillar: four, or as many more as a card has room for. */
export const nameColumns = (count: number, room = 4): number => count > 45 ? Math.max(4, Math.min(room, Math.ceil(count / 18))) : count > 26 ? 3 : count > 13 ? 2 : 1;

/** A thing's box on the map. `side` is the way it grows: a thing on the left keeps its right edge. */
export interface Place {
  left: number;
  top: number;
  width: number;
  height: number;
  side: Side;
}

/** A thing to be stood, as measured. */
export interface Standing {
  id: string;
  width: number;
  height: number;
  /** Held things never give way. */
  held: boolean;
  /** What it stands beside, and how far down that thing the names it touches are, on average. */
  beside?: { of: string; side: Side; reach: number };
  /** The line it was opened from: what comes out of a file's card stands below it, or beside its line where the window has no room for both; and what comes out of that, beside. */
  from?: { thing: string; below: boolean; left: number; bottom: number };
}

/** The clear room kept round every thing. */
export const THING_GAP = 22;
/** The room between a held file and what stands beside it, for their lines to turn in. */
const LINE_ROOM = 120;
/** The room between a sheet and what it came out of. */
const SHEET_ROOM = 40;
/** How far a sheet below another stands in from its edge. */
const INDENT = 14;
/** The least of that room, where the window has no more. */
const LINE_ROOM_LEAST = 60;
/** What standing past another thing costs a sheet: more than any way round. */
const PAST = 1e6;
/** What standing off the screen costs: more than any way round on it. */
const OFF = 1e4;

type Box = Pick<Place, "left" | "top" | "width" | "height">;

/** The part of the map that will be on the screen. */
export interface Band { left: number; top: number; right: number; bottom: number }

/** Whether two boxes come closer than the gap. */
export const meet = (a: Box, b: Box): boolean => a.left < b.left + b.width + THING_GAP - 0.01 && b.left < a.left + a.width + THING_GAP - 0.01
  && a.top < b.top + b.height + THING_GAP - 0.01 && b.top < a.top + a.height + THING_GAP - 0.01;

/**
 * The nearest place to the one wanted that meets none of the others, looking up, down and outward, never back inward; or,
 * for what comes out below, looking down and to both sides, never back up over what it came out of. What is `tied` to where
 * it came from by a ribbon stands past none of the others while it can stand clear of them: a ribbon drawn over a card says
 * that the card came out too. A place on the screen (`band`) comes before any that is off it.
 */
export function nearestFree(want: Box, others: readonly Box[], side: Side | "below", { tied = false, band }: { tied?: boolean; band?: Band } = {}): { left: number; top: number } {
  if (!others.some(other => meet(want, other))) return { left: want.left, top: want.top };
  let best = { left: want.left, top: want.top }, cost = Infinity;
  const lefts = [want.left, ...others.flatMap(other => [...side === -1 ? [] : [other.left + other.width + THING_GAP], ...side === 1 ? [] : [other.left - want.width - THING_GAP]])];
  const tops = [want.top, ...others.flatMap(other => [other.top - want.height - THING_GAP, other.top + other.height + THING_GAP])];
  /** Whether another stands in the room the ribbon crosses on its way. */
  const past = (left: number, top: number): boolean => {
    const way = side === "below" ? { left: Math.min(want.left, left), top: want.top, right: Math.max(want.left, left) + want.width, bottom: top }
      : { left: Math.min(want.left, left + want.width), top: Math.min(want.top, top), right: Math.max(want.left, left), bottom: Math.max(want.top, top) + want.height };
    return others.some(other => other.left < way.right && way.left < other.left + other.width && other.top < way.bottom && way.top < other.top + other.height);
  };
  for (const left of lefts) {
    const across = side === "below" ? Math.abs(left - want.left) : (left - want.left) * side;
    if (across < 0) continue;
    for (const top of tops) {
      if (side === "below" && top < want.top) continue;
      const off = band && (left < band.left - 1 || top < band.top - 1 || left + want.width > band.right + 1 || top + want.height > band.bottom + 1);
      const price = Math.abs(top - want.top) + across * 1.4 + (tied && past(left, top) ? PAST : 0) + (off ? OFF : 0);
      if (price < cost && !others.some(other => meet({ ...want, left, top }, other))) { best = { left, top }; cost = price; }
    }
  }
  return best;
}

/** The places a newly held file may stand at round the things named, clear of what stands there held: past either side, above or below. */
export function placesNear({ width, height }: Standing, round: readonly string[], places: ReadonlyMap<string, Place>): Place[] {
  const all = [...new Set(round)].flatMap(id => places.get(id) ?? []), found: Place[] = [], down = 2 * THING_GAP;
  for (const { left, top, width: wide, height: high } of all) {
    const tops = [top, top + high - height, top + (high - height) / 2], lefts = [left, left + wide - width];
    for (const at of [...tops.flatMap(top => [{ left: left + wide + LINE_ROOM, top, side: 1 as const }, { left: left - LINE_ROOM - width, top, side: -1 as const }]),
      ...lefts.flatMap(left => [{ left, top: top + high + down, side: 1 as const }, { left, top: top - down - height, side: 1 as const }])]) {
      const place = { ...at, width, height };
      if (!all.some(other => meet(place, other))) found.push(place);
    }
  }
  return found;
}

/**
 * Stand every thing, given where the last picture stood those it shares. In order: what is held keeps its place; a newly
 * held file stands beside the thing it was pressed in, else below the rest; a sheet stands by the name it came out of;
 * the others stand beside what they touch, in the order of the names they touch; and what is not held, and is in the way,
 * steps to the nearest free place.
 */
export function standThings(things: readonly Standing[], was: ReadonlyMap<string, Place>, pressedIn: string | null,
  { seen = () => ({ still: Infinity, risen: Infinity, slid: Infinity }), at, band }: { seen?: (box: Box) => Reach; at?: Place; band?: Band } = {}): Map<string, Place> {
  const places = new Map<string, Place>(), fresh = new Set<string>(), grown = new Set<string>();
  for (const { id, width, height } of things) {
    const before = was.get(id);
    if (!before) { fresh.add(id); continue; }
    if (before.width !== width || before.height !== height) grown.add(id);
    places.set(id, { ...before, width, height, left: before.side < 0 ? before.left + before.width - width : before.left });
  }
  const held = things.filter(thing => thing.held), others = things.filter(thing => !thing.held);
  const heldPlaces = (except: string): Place[] => held.flatMap(({ id }) => id === except ? [] : places.get(id) ?? []);
  const stand = (id: string, want: Place, clearOf: readonly Box[], band?: Band): void => { places.set(id, { ...want, ...nearestFree(want, clearOf, want.side, { band }) }); };

  // A held file that grew against another held one finds room before it grows.
  for (const { id, from } of held) if (!from && grown.has(id)) stand(id, places.get(id)!, heldPlaces(id).filter(place => place !== places.get(id)));
  for (const { id, from, width, height } of held) {
    if (from || !fresh.has(id)) continue;
    if (at) { places.set(id, at); continue; }
    const source = pressedIn !== null && pressedIn !== id ? places.get(pressedIn) : undefined;
    if (source) {
      // What it will have between itself and where it was pressed needs its room too.
      const between = Math.max(0, ...others.flatMap(thing => fresh.has(thing.id) && thing.beside?.of === id && thing.beside.side === -source.side ? thing.width + LINE_ROOM + SHEET_ROOM : []));
      const away = Math.max(SHEET_ROOM, between);
      const left = source.side < 0 ? source.left - away - width : source.left + source.width + away;
      stand(id, { left, top: source.top, width, height, side: source.side }, heldPlaces(id));
      continue;
    }
    const first = held.find(thing => !thing.from && places.has(thing.id));
    const all = [...places.values()];
    places.set(id, { width, height, side: 1, left: first ? places.get(first.id)!.left : 0,
      top: all.length ? Math.max(...all.map(place => place.top + place.height)) + 3 * THING_GAP : 0 });
  }
  // Sheets, each after the thing it came out of.
  const pending = held.filter(thing => thing.from), stood = new Set(held.filter(thing => !thing.from).map(thing => thing.id));
  while (pending.length) {
    const next = Math.max(0, pending.findIndex(({ from }) => stood.has(from!.thing)));
    const [{ id, from, width, height }] = pending.splice(next, 1);
    stood.add(id);
    const parent = places.get(from!.thing);
    if (!parent) continue;
    const before = was.get(from!.thing);
    const clearOf = held.flatMap(thing => thing.id !== id && (stood.has(thing.id) || !fresh.has(thing.id)) ? places.get(thing.id) ?? [] : []);
    if (!fresh.has(id)) {
      const place = places.get(id)!;
      const moved = before ? { ...place, left: place.left + parent.left - before.left - (before.side < 0 ? before.width - parent.width : 0), top: place.top + parent.top - before.top } : place;
      stand(id, moved, clearOf);
      continue;
    }
    // Beside the sheet it came out of, or below it once the window has no more room to the right, so that the start of a
    // long way down stays in view and the pressed name under the pointer.
    const right = parent.left + parent.width + SHEET_ROOM, under = parent.top + parent.height + SHEET_ROOM;
    const ways: Array<{ left: number; top: number; to?: 1 }> = from!.below ? [{ left: parent.left + from!.left, top: under }, { left: right, top: Math.max(parent.top, parent.top + from!.bottom - 30), to: 1 }]
      : [{ left: right, top: Math.max(parent.top, parent.top + from!.bottom - height), to: 1 }, { left: right, top: parent.top + parent.height - height, to: 1 },
        { left: parent.left + INDENT, top: under }, { left: parent.left + parent.width - width, top: under }];
    const spots = ways.map(({ to, left, top }) => ({ ...nearestFree({ left, top, width, height }, clearOf, to ?? "below", { tied: true }), width, height, side: 1 as const }));
    const shown = spots.map(spot => ({ spot, ...seen(spot) }));
    // What comes out of a file's card stands under it as long as both can be read there, and beside its line after that.
    places.set(id, (from!.below && shown[0].risen >= READ_SCALE ? shown[0] : shown.find(({ still }) => still >= EASY_SCALE) ?? shown.find(({ risen }) => risen >= EASY_SCALE) ?? shown.find(({ risen }) => risen >= READ_SCALE)
      ?? shown.find(({ slid }) => slid >= READ_SCALE) ?? shown.reduce((best, each) => each.risen > best.risen ? each : best)).spot);
  }

  // The rest: each side of each held file as one stack, centred on it, in the order of the names it touches.
  const settled: Box[] = held.flatMap(({ id }) => places.get(id) ?? []);
  const old = others.filter(({ id }) => !fresh.has(id));
  for (const { id } of old) {
    stand(id, places.get(id)!, settled);
    settled.push(places.get(id)!);
  }
  const stacks = new Map<string, Standing[]>();
  for (const thing of others) if (fresh.has(thing.id)) {
    const key = JSON.stringify([thing.beside?.of, thing.beside?.side]);
    (stacks.get(key) ?? stacks.set(key, []).get(key)!).push(thing);
  }
  for (const stack of stacks.values()) {
    const { of, side } = stack[0].beside ?? { of: "", side: 1 as Side };
    const by = places.get(of) ?? { left: 0, top: 0, width: 0, height: 0 };
    // Held files that stand over one another share a channel on each side, so that a line between any two runs past the others.
    const over = held.flatMap(({ id, from }) => from ? [] : places.get(id) ?? []).filter(place => place.left < by.left + by.width && by.left < place.left + place.width);
    const near = side < 0 ? Math.min(by.left, ...over.map(place => place.left)) : Math.max(by.left + by.width, ...over.map(place => place.left + place.width));
    stack.sort((a, b) => (a.beside?.reach ?? 0) - (b.beside?.reach ?? 0));
    const high = stack.reduce((sum, thing) => sum + thing.height + THING_GAP, 0) - THING_GAP, wide = Math.max(...stack.map(thing => thing.width));
    let top = by.top + by.height / 2 - high / 2, away = LINE_ROOM;
    if (band) {
      top = Math.max(band.top, Math.min(top, band.bottom - high));
      away = Math.max(LINE_ROOM_LEAST, Math.min(away, side < 0 ? near - wide - band.left : band.right - wide - near));
    }
    for (const { id, width, height } of stack) {
      stand(id, { left: side < 0 ? near - away - width : near + away, top, width, height, side }, settled, band);
      settled.push(places.get(id)!);
      top += height + THING_GAP;
    }
  }
  return places;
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

const extent = (boxes: readonly Box[]): { left: number; top: number; right: number; bottom: number } => ({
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

/**
 * Move only as far as shows what came out. `must` comes into view; `near` joins it, nearest first, while names stay
 * readable. The pressed point stays where it is on the screen as long as names can be read. For a sheet it may rise into
 * the empty space above, with `keep` still in view, before names get small; and past the least size that is read, the
 * picture slides the least that shows what must be seen. Where nothing was pressed (null), all of it moves freely.
 */
export function stepBack(from: View, pressed: Pressed | null, must: readonly Box[], near: readonly Box[], keep: readonly Box[], room: Room): View {
  const seen = [...must];
  const scaleOf = (boxes: readonly Box[]): number => fitting(boxes, room);
  const least = Math.min(READ_SCALE, from.k);
  for (const box of near) if (scaleOf([...seen, box]) >= least) seen.push(box);
  if (!pressed && !seen.length) return from;
  const { still, risen } = !seen.length ? { still: Infinity, risen: Infinity } : pressed ? roomFor(pressed, seen, keep, room) : { still: scaleOf(seen), risen: 0 };
  const k = Math.min(from.k, Math.max(still, near.length ? 0 : Math.min(risen, EASY_SCALE), READ_SCALE));
  const middle = { x: room.left + room.width / 2, y: room.top + room.height / 2 };
  const dx = pressed ? pressed.screenX - pressed.x * k : middle.x - (middle.x - from.dx) / from.k * k;
  const dy = pressed ? pressed.screenY - pressed.y * k : middle.y - (middle.y - from.dy) / from.k * k;
  // What does not fit together is dropped from the least particular end, which `must` keeps last.
  const shown = pressed ? [...must] : seen;
  while (shown.length > 1 && scaleOf(shown) < k - 1e-6) shown.pop();
  if (!shown.length) return { k, dx, dy };
  /** The least slide that brings low..high inside the room; what is larger than the room is seen from its start. */
  const slide = (low: number, high: number, near: number, far: number): number =>
    low < near || high - low > far - near ? near - low : high > far ? far - high : 0;
  const { left, top, right, bottom } = extent(shown), farX = room.left + room.width, farY = room.top + room.height;
  return { k, dx: dx + slide(left * k + dx, right * k + dx, room.left, farX), dy: dy + slide(top * k + dy, bottom * k + dy, room.top, farY) };
}
