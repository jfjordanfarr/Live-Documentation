/**
 * Draws the 2D map once something is held: the held files, what they touch beside them, and the sheets of the names that
 * are open, all in the folders they lie in. It builds and measures the cards, asks `held-layout.ts` where they stand, and
 * moves the picture there with what was pressed under the pointer, using the same stage, move and wires layer as the
 * folder pictures.
 */

import type { ExplorerGraphPayload, ExplorerLinkPayload, ExplorerNodePayload } from "../../../shared/types";
import { isMissing } from "../../missing-files";
import { standsAtOnce } from "../../motion";
import { unsupportedReason } from "../../panels/sources-facts";
import { disambiguateHopContexts } from "../../search/path-hops";
import { askedByPins, getVisibleConnections, INTERNAL_SYMBOL, retainFile, type PinSet } from "../pin-state";
import { normalizeSymbolIdentifier } from "../symbolAnchors";
import type { Pose, PosedItem } from "./branch-motion";
import { applyPose, quietStage, startCostsOf, startMove, unconnectedOf, type BranchStage } from "./branch-renderer";
import { directoryIndex, type BranchGraph } from "./branches";
import { fillPins } from "./connections";
import type { LocalViewController } from "./controller";
import { parentDirectory } from "./directory-bands";
import { openLine, threadsHere } from "./followed-part";
import { BELOW, CARD, HEAD, LANES, layoutHeld, linesBack, SIDE, STEP, TIGHTNESS, WEIGHTS, type Box, type Hand, type HeldCard, type HeldFolder, type HeldLine } from "./held-layout";
import { effectiveReads, isMirrored } from "./reading-direction";
import { isUnder, sheetFile, sheetKey, sheetOf, sheetSymbol, type Sheet } from "./sheets";
import { buildSelfLoopEdges } from "./subgraph-builder";
import { createFileThing, createFolderThing, createMissingThing, createSheet, cutMiddles, quietNames, REST, type FolderEntry } from "./thing-card";
import { drawFolders, folderKey, NAME, NAME_IN, posedFolder } from "./thing-folders";
import { drawThingWires, inParts, roadEnds } from "./thing-wires";
import { besidePanel, extent, firstView, foldersOut, gather, inView, READ_SCALE, stepBack, type CameOut, type Pressed, type Room, type View } from "./things";
import { cheapestSplit, isTwin, originOf, type Split, type Thread, type Twin } from "./twins";
import type { LocalEdge, MapTransform } from "./types";
import { referencesOf } from "./wire-gathering";
import { wireWords } from "./wire-words";

/** Everything one standing thing offers another, which is drawn from name to name. */
export interface PairLine {
  /** The thing that offers. */
  from: string;
  /** The thing that uses. */
  to: string;
  links: ExplorerLinkPayload[];
  /** How many references it stands for. */
  count: number;
  /** Whether something held is at one end; the rest are drawn when every connection is asked for, or under the pointer. */
  asked: boolean;
}

/** A line of a card, from the card's own corner. */
export interface NameBox { left: number; top: number; width: number; height: number }

/** What a press landed on: a thing, or a folder by its name (`NAME`), the line of it pressed, and the point pressed, on the screen and from the line's own corner in the map's units. */
export interface Press {
  thing: string;
  key: string | null;
  control: string;
  left: number;
  top: number;
  across: number;
  down: number;
  /** What was pressed elsewhere for this thing, such as the small panel's pin: the same again, wherever the thing stands by then. */
  name?: string;
  /** The pin or other control pressed: where its middle stands on the screen, and how far in from its card's upper right corner, in the map's units. */
  pin?: { x: number; y: number; in: number; down: number };
}

/** The picture as it stands, in the map's own lasting coordinates; the page's are these from `origin`. */
export interface ThingsPicture {
  places: Map<string, Box>;
  /** The folders drawn round them, the outer ones first. */
  folders: readonly HeldFolder[];
  /** Where each column of names begins, in the lists that have several. */
  columns: ReadonlyMap<string, readonly number[]>;
  /** What was laid out: every card's size, every line, and the prices. */
  laid: string;
  origin: { left: number; top: number };
  lines: PairLine[];
  /** How many lines its busiest road can have. */
  busiest: number;
  names: Map<string, Map<string, NameBox>>;
  sheets: Map<string, Sheet>;
  /** What each open name's sheet, and each folder opened from another card, came out of. */
  out: Map<string, CameOut>;
  /** The folders that stand whole. */
  opened: ReadonlySet<string>;
  /** The line of a thing that a reference begins or ends at: a name, a file in a folder, Internals; null for the thing as a whole. */
  nameAt(thing: string, file: string, symbol: string | undefined, uses: boolean): string | null;
  /** The folders that tell two files of one name apart, where the picture has both. */
  apart: ReadonlyMap<string, string>;
  held: Set<string>;
  /** The things that stand a second time, by their names here, and what each is a twin of. */
  twins: ReadonlyMap<string, Twin>;
  isFile(id: string): boolean;
  /** The open names that show a type of another file, and where that file stands: they are twins of it too. */
  shows: ReadonlyMap<string, { thing: string; file: string }>;
  /** Whether a reference is only maybe one of those held: a name of its file is pinned, and the scan cannot say which name it belongs to. */
  isMaybe(link: ExplorerLinkPayload): boolean;
  camera: MapTransform | null;
  /** Whether this is the first view of a place, in which nothing has been pressed. */
  first: boolean;
  /** The camera a person who opens this picture arrives at, in the window as it is now. */
  arrival(): MapTransform;
  /** The camera after a press on a file's name that lies here on the screen, so far into its card: as near as shows it and, as far as they fit, those round it. */
  about(file: string, across: number, at: { x: number; y: number }): MapTransform | null;
  /** Whether the picture is drawn reflected. Every box here is in the layout's own across, so a reflected card's lines are measured from its other edge. */
  mirrored: boolean;
  /** What is asked for: what is held, and what is open. */
  asks: string;
  /** Each change and what stood before it, so that the same press again, or Back, puts everything back. */
  trail: Array<{ press: string | null; asks: string; view: View; places: Map<string, Box>; folders: readonly HeldFolder[] }>;
}

const end = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;
/** How many linked files a folder's card names before it names only those joined the most. */
const NAMED = { all: 9, most: 6 } as const;
/** The most names a list has one under another before it takes more columns than its folder has, and the most columns it takes. */
const LONG = 24, COLUMNS = 4;
/** How many columns a held card reaches over whose long list of quiet names was asked for. */
const TWICE = 2;
/** How many times the usual price a card pays for changing places with another while something else is held; and where only a list or a window changes, for which nothing else has cause to move. */
const KEPT = 3, UNMOVED = 40;
/** The clear room kept inside the window, in screen pixels; less at the sides of a narrow one. */
const EDGE = 24;
/** How much of a high card is its beginning: its title, its author's words and about seven names. */
const BEGINNING = 260;
const beginning = (place: Box): Box => ({ ...place, height: Math.min(place.height, BEGINNING) });
/** How far a card's buttons stand above its top edge: a pressed pin always, the others while it is pointed at. */
const BUTTONS = 13;
/** How far down a card the middle of its title stands, and how much of the card says its title. */
const TITLE_MIDDLE = 19, TITLE = 34;
/** The window's clear part, and the room a picture is framed in: at most three hundredths of a narrow one is kept clear at each side. */
function screenOf(controller: LocalViewController): { frame: ReturnType<LocalViewController["screenFrame"]>; room: Room } {
  const frame = controller.screenFrame(), margin = Math.min(EDGE, Math.round(frame.width * 0.03));
  return { frame, room: { left: frame.left + margin, top: frame.top + EDGE, width: Math.max(80, frame.width - 2 * margin), height: Math.max(80, frame.height - 2 * EDGE) } };
}

/** The files that stand as held: the pinned, the one arrived at, and those a name of which is open. */
export function heldFiles(controller: LocalViewController): string[] {
  const known = new Set(controller.graph.nodes.map(node => node.id));
  return [...new Set([...controller.asked.entries.map(pin => pin.nodeId), ...[...controller.openSheets].map(sheetFile)])].filter(file => known.has(file));
}

/** Draw the picture for what is held now; false when nothing of it stands in the scan. */
export function renderThings(controller: LocalViewController, stage: BranchStage): boolean {
  const { root } = stage, { state } = controller.options, graph = controller.heldGraph;
  let press = controller.takePress();
  const allAsked = controller.takeAllAsked();
  quietStage(controller, stage);
  const old = stage.things, previousPose = stage.pose;
  if (!old) controller.forgetHover();
  const files = new Map(graph.nodes.map(node => [node.id, node])), fileOf = (id: string): ExplorerNodePayload | undefined => files.get(id);
  const held = heldFiles(controller);
  if (!held.length) return false;
  const include = (id: string): boolean => { const node = files.get(id); return !!node && controller.shouldIncludeNode(node); };
  const directoryOf = (id: string): string => files.get(id)?.standsIn ?? parentDirectory(files.get(id)?.codeRelativePath ?? id);

  // What the held files touch. A file held by an open name alone is asked about whole.
  let asked: PinSet = controller.asked;
  for (const file of held) if (!asked.entries.some(pin => pin.nodeId === file)) asked = retainFile(asked, file);
  const asks = askedByPins(asked), isHeld = new Set(held), mirrored = isMirrored(effectiveReads(state));
  if (old) facePicture(old, mirrored);
  // What the display filters hide is not drawn, and is counted on the held card that it joins.
  const filtered = new Map<string, number>();
  const touching = getVisibleConnections(asked, graph.links).filter(link => {
    const source = end(link.source), target = end(link.target);
    if (source === target) return false;
    const hidden = !isHeld.has(source) && !include(source) ? target : !isHeld.has(target) && !include(target) ? source : null;
    if (hidden !== null && isHeld.has(hidden)) filtered.set(hidden, (filtered.get(hidden) ?? 0) + referencesOf(link));
    return hidden === null;
  });
  // The names touched on each file, and Internals where it uses something and the scan cannot say which of its names does.
  const touched = new Map<string, Set<string>>();
  const touch = (file: string, symbol: string | undefined, uses: boolean): string | null => {
    const node = files.get(file), name = nameHere(node, symbol) ?? (uses && node && hasInternals(node) ? INTERNAL_SYMBOL : null);
    if (name !== null) (touched.get(file) ?? touched.set(file, new Set()).get(file)!).add(name);
    return name;
  };
  const touches = touching.map(link => {
    const source = end(link.source), target = end(link.target);
    return { source, target, sourceName: touch(source, link.sourceSymbol, true), targetName: touch(target, link.targetSymbol, false) };
  });
  const { standsIn, folders, beside } = gather(held, touches, directoryOf);
  // What stood before, or, where the same press comes again, what stood before that: a twin that can stay stays.
  const asksNow = JSON.stringify([held, controller.pins.entries.map(pin => [pin.nodeId, pin.symbol]), [...controller.openFolders], [...controller.openSheets].filter(key => sheetOf(key, fileOf)), [...controller.quietShown]]);
  const pressName = press ? press.name ?? JSON.stringify([originOf(press.thing), press.key, press.control]) : null;
  let trail = old && old.camera && sameView(old.camera, controller.mapTransform) ? old.trail : [];
  const last = trail.at(-1), undo = last && (pressName === null ? last.asks === asksNow && old!.asks !== asksNow : last.press === pressName) ? last : null;
  // The lines between names, each with the things it ends at. Where files use one another, one of them stands twice, so that none leads back.
  const splits = state.tuning.localMap.twins === "on", twins = new Map<string, Twin>();
  let threads = touching.flatMap((link, index): Array<Thread & { link: ExplorerLinkPayload }> => {
    const { source, target, sourceName, targetName } = touches[index], from = standsIn.get(target), to = standsIn.get(source);
    return from === undefined || to === undefined || from === to ? [] : [{ link, from: { thing: from, file: target, name: targetName }, to: { thing: to, file: source, name: sourceName } }];
  });
  if (splits) {
    const back = circlesOf(threads, id => files.has(id) ? directoryOf(id) : id, isHeld), runsBack = ({ from, to }: Thread): boolean => back.has(JSON.stringify([from.thing, to.thing]));
    const split = cheapestSplit(threads, runsBack, id => isHeld.has(id), new Set((undo ? undo.places : old?.places ?? new Map<string, Box>()).keys()), way => roughPrice(way, id => isHeld.has(id), id => files.get(id)?.publicSymbols?.length ?? 0, id => files.has(id) ? directoryOf(id) : id));
    threads = split.threads;
    for (const [key, twin] of split.twins) twins.set(key, twin);
    // A file that left its folder's list stands where its lines are now. Asked once of all lines: a file that uses 250 others has 2,000 of them.
    const ends = new Map<string, string[]>(); for (const { from, to } of threads) for (const { file, thing } of [from, to]) { const list = ends.get(file); if (list) list.push(thing); else ends.set(file, [thing]); }
    for (const [directory, inside] of folders) for (const file of [...inside]) {
      if (isHeld.has(file)) continue;
      const at = ends.get(file) ?? [];
      if (!at.length || at.includes(directory)) continue;
      inside.delete(file);
      standsIn.set(file, at.find(thing => thing === file) ?? at[0]);
    }
  }
  // A file pressed in the second list of a folder is held, and its line stays, as in the first, so that the same press lets it go.
  const pressedIn = new Map([...splits && old ? old.twins : []].flatMap(([key, twin]) => { const lines = !twin.list ? [] : [...old!.names.get(key)?.keys() ?? []].filter(id => isHeld.has(id)); return lines.length ? [[key, lines] as const] : []; }));
  for (const key of pressedIn.keys()) if (!twins.has(key)) twins.set(key, old!.twins.get(key)!);
  /** The names lines end at on each card, the files on each list. */
  const said = new Map<string, Set<string>>(), endsAt = new Map(threads.map(({ link, from, to }) => [link, [from.thing, to.thing] as const]));
  for (const { from, to } of threads) for (const { thing, file, name } of [from, to]) {
    const key = files.has(originOf(thing)) ? name : file;
    if (key !== null) (said.get(thing) ?? said.set(thing, new Set()).get(thing)!).add(key);
  }
  /** Where else a file stands. */
  const elsewhere = (thing: string): string | null => {
    const of = originOf(thing);
    if (thing !== of) return standsIn.get(of) === of || !files.has(of) ? of : [...twins.keys()].find(key => key !== thing && originOf(key) === of) ?? standsIn.get(of) ?? null;
    return [...twins].find(([key, twin]) => originOf(key) === of && !twin.list)?.[0] ?? null;
  };
  const opened = controller.openFolders;
  const others = [...standsIn].flatMap(([id, at]) => id === at && !isHeld.has(id) ? [id] : []), withOwn = new Set([...held, ...others].map(directoryOf));
  const out = foldersOut(opened, folder => withOwn.has(folder) || folders.has(folder));
  const sheets = new Map<string, Sheet>();
  for (const key of controller.openSheets) {
    const sheet = sheetOf(key, fileOf);
    if (!sheet || sheet.from !== sheetFile(key) && !sheets.has(sheet.from)) continue;
    sheets.set(key, sheet);
    out.set(key, { thing: sheet.from, key: sheets.has(sheet.from) ? key : sheetSymbol(key) });
  }

  /** A neighbour's touched names, in the order of the rows they join on the held card it stands beside, so that fewer lines cross. */
  const orderOf = (id: string): string[] | undefined => {
    const own = threads.flatMap(({ from, to }) => from.thing === id ? [{ name: from.name, other: to }] : to.thing === id ? [{ name: to.name, other: from }] : []);
    const near = isTwin(id) ? undefined : beside.get(id)?.of, by = files.get(near ?? own.find(({ other }) => isHeld.has(other.file))?.other.file ?? "");
    if (!by || context.presentation(by).symbolOrder !== "layout") return undefined;
    const rows = by.publicSymbols ?? [], reach = new Map<string, number[]>();
    for (const { name, other } of own) if (name !== null && other.file === by.id) (reach.get(name) ?? reach.set(name, []).get(name)!).push(other.name === null ? -1 : other.name === INTERNAL_SYMBOL ? rows.length : rows.indexOf(other.name));
    const mean = (all: readonly number[]): number => all.reduce((sum, each) => sum + each, 0) / all.length;
    return [...reach].map(([name, all]) => ({ name, at: name === INTERNAL_SYMBOL ? Infinity : mean(all) })).sort((a, b) => a.at === b.at ? 0 : a.at - b.at).map(({ name }) => name);
  };

  // What joins each two things, which is drawn from name to name. What nobody asked about is kept for the pointer and for Show connections.
  const isAsked = new Set(touching), lines = new Map<string, PairLine>();
  for (const link of graph.links) {
    const [from, to] = endsAt.get(link) ?? [standsIn.get(end(link.target)), standsIn.get(end(link.source))];
    if (from === undefined || to === undefined || from === to) continue;
    const key = JSON.stringify([from, to]), line = lines.get(key) ?? { from, to, links: [], count: 0, asked: false };
    lines.set(key, line);
    if (isAsked.has(link) && !line.asked) { line.asked = true; line.links = []; line.count = 0; }
    if (line.asked && !isAsked.has(link)) continue;
    line.links.push(link);
    line.count += referencesOf(link);
  }

  const screen = screenOf(controller), { frame, room } = screen;

  const busiest = busiestOf([...lines.values()], directoryOf), lineWide = roadWidthOf(busiest, state.tuning.localMap.roadWidth), usual = room.width / READ_SCALE >= 3 * CARD + 2 * LANES ? LANES : LANES / 2;
  // A busy road has more room, in whole steps.
  const lanes = usual + (state.tuning.localMap.roads > 0 ? Math.max(0, Math.ceil((busiest * lineWide - 2 * STEP) / STEP)) * STEP : 0);
  /**
   * The columns a list of so many names is read down in. It fills those its folder has already before it is higher than a
   * third of the window, so that what is held stays in sight below it, and takes more of its own only where it is long;
   * but never more than fit this window beside the card they join.
   */
  const columnsFor = (count: number, across: number): number => Math.max(1, Math.min(COLUMNS, Math.floor((room.width / READ_SCALE + lanes) / (CARD + lanes)) - 1,
    Math.max(Math.ceil(count / LONG), Math.min(across, Math.ceil(count * STEP * READ_SCALE / (room.height / 3))))));
  const wideOf = (columns: number): number => columns * CARD + (columns - 1) * lanes;

  // Build or keep each thing's card.
  const contents = directoryContents(controller.graph, controller);
  const weight = (id: string): number => (files.get(id)?.dependencies.length ?? 0) + (files.get(id)?.dependents.length ?? 0);
  const focus = focusedLine(root);
  const entering: HTMLElement[] = [], rebuilt = new Set<string>();
  const wanted = new Map<string, { kind: "file" | "folder" | "sheet"; signature: string; build: () => HTMLElement }>();
  const wide = new Map<string, number>();
  const context = { ...controller.cardContext, registerAnchor: () => undefined };
  const alone = unconnectedOf(graph);
  const openNames = (file: string): Set<string> => new Set([...sheets.values()].filter(sheet => sheet.from === file).map(sheet => sheetSymbol(sheet.key)));
  for (const id of [...[...standsIn].flatMap(([file, at]) => file === at ? [file] : []), ...[...twins].flatMap(([key, twin]) => twin.list ? [] : [key])]) {
    const file = originOf(id), other = elsewhere(id), again = id !== file;
    const node = files.get(file)!, standsHeld = isHeld.has(file) && !again, names = (standsHeld ? touched.get(file) : said.get(id)) ?? new Set<string>(), open = again ? new Set<string>() : openNames(file);
    const unconnected = aloneOn(node, alone.get(file));
    const order = standsHeld ? undefined : orderOf(id);
    const columns = standsHeld && controller.quietShown.has(id) && quietNames(node, { alone: unconnected, touched: names }) > LONG && room.width / READ_SCALE >= wideOf(TWICE) ? TWICE : 1;
    if (columns > 1) wide.set(id, columns);
    const presentation = context.presentation(node), about = standsHeld && state.showDescriptions !== false ? controller.aboutOf(node) : undefined;
    wanted.set(id, {
      kind: "file",
      signature: JSON.stringify([other, standsHeld, [...names].sort(), order, [...open], controller.quietShown.has(id), columns, about, filtered.get(id), presentation.subject, presentation.filePinned, presentation.retained, presentation.showTests,
        presentation.testBacking.map(test => test.id), presentation.docBacking.length, presentation.symbolOrder, (node.publicSymbols ?? []).filter(symbol => presentation.isDirectlyPinned(symbol))]),
      build: () => isMissing(file) ? createMissingThing(node, () => context.holdNode(node)) : createFileThing(context, node, { held: standsHeld, touched: names, order, open, alone: unconnected, about, filtered: standsHeld ? filtered.get(id) : undefined, toggleSheet: symbol => controller.toggleSheet(sheetKey(file, symbol)),
        quiet: { shown: controller.quietShown.has(id), toggle: () => controller.toggleQuiet(id) }, columns,
        ...(other !== null ? { twin: { id: again ? id : undefined, held: isHeld.has(file), go: () => controller.goToThing(other, file) } } : {}) })
    });
  }
  // A folder says by name only what does not stand in it as a card, or as a folder of its own; but a line that was pressed
  // stays for as long as its list does, so that the same press in the same place takes back what it brought.
  const standing = new Set([...withOwn, ...folders.keys(), ...opened]);
  const isDrawn = (folder: string): boolean => standing.has(folder) || new Set([...standing].flatMap(each => each.startsWith(`${folder}/`) ? [each.slice(folder.length + 1).split("/")[0]] : [])).size > 1;
  const directories = new Set([...folders.keys(), ...opened]);
  for (const directory of directories) {
    const linked = folders.get(directory) ?? new Set<string>(), whole = opened.has(directory), inside = contents.get(directory), before = old?.names.get(directory);
    // What stands as a card of its own takes no line here, nor the place of another's.
    const isLine = (id: string): boolean => standsIn.get(id) !== id || before?.has(id) === true, lines = [...linked].filter(isLine);
    const mostLinked = new Set(lines.sort((a, b) => Number(isHeld.has(b)) - Number(isHeld.has(a)) || weight(b) - weight(a) || (a < b ? -1 : 1)).slice(0, lines.length <= NAMED.all ? NAMED.all : NAMED.most));
    const members = [...whole ? new Set([...linked, ...inside?.files ?? []]) : linked].filter(isLine);
    const bare = new Map<string, number>();
    for (const id of members) bare.set(files.get(id)!.name, (bare.get(files.get(id)!.name) ?? 0) + 1);
    // The lines that stood before all of it was asked for keep their places, above the line that asked.
    const first = whole && linked.size ? mostLinked : new Set<string>();
    const entries: FolderEntry[] = [
      ...(whole ? (inside?.subdirectories ?? []) : []).filter(path => !isDrawn(path) || before?.has(path)).map(path => ({ id: path, name: path.split("/").pop()!, path, kind: "directory", folder: true, said: true,
        touched: [...standsIn.keys()].some(file => file.startsWith(`${path}/`)), out: opened.has(path), holds: contents.get(path)?.files.length ?? 0 })),
      ...members.map(id => {
        const node = files.get(id)!, twin = bare.get(node.name)! > 1, folder = directoryOf(id).split("/").pop();
        return { id, name: twin && folder ? `${folder}/${node.name}` : node.name, path: node.codeRelativePath, kind: kindOf(node), folder: false,
          said: whole || mostLinked.has(id), touched: linked.has(id), out: isHeld.has(id), holds: 0, twice: [...twins].some(([key, each]) => each.list && each.of === directory && said.get(key)?.has(id)) || elsewhere(id) !== null };
      }).sort((a, b) => a.name.localeCompare(b.name))
    ].sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)));
    if (!entries.length) continue;
    const name = directory === "" ? controller.rootLabel : directory.split("/").pop()!, early = entries.filter(entry => first.has(entry.id)).length, columns = columnsFor(entries.filter(entry => entry.said).length, old?.folders.find(folder => folder.directory === directory)?.segments.length ?? 1);
    wide.set(directory, columns);
    wanted.set(directory, {
      kind: "folder", signature: JSON.stringify([name, whole, early, columns, entries]),
      build: () => createFolderThing({ path: directory, name, columns, early, entries, toggle: () => controller.toggleFolder(directory),
        press: entry => entry.folder ? controller.toggleFolder(entry.id) : controller.hold({ thing: directory, key: entry.id }) })
    });
  }
  // A list whose folder has files of both sides stands in two parts.
  const inBoth = (list: string, file: string): boolean => [...twins].some(([key, twin]) => twin.list && originOf(key) === originOf(list) && said.get(key)?.has(file)) && (folders.get(originOf(list))?.has(file) ?? false);
  for (const [key, twin] of twins) if (twin.list) {
    const inside = [...new Set([...said.get(key) ?? [], ...pressedIn.get(key) ?? []])], named = new Set([...inside].sort((a, b) => weight(b) - weight(a) || (a < b ? -1 : 1)).slice(0, inside.length <= NAMED.all ? NAMED.all : NAMED.most).concat(pressedIn.get(key) ?? []));
    const entries = inside.map((id): FolderEntry => ({ id, name: files.get(id)!.name, path: files.get(id)!.codeRelativePath, kind: kindOf(files.get(id)!), folder: false, said: named.has(id), touched: said.get(key)?.has(id) === true, out: isHeld.has(id), holds: 0, twice: inBoth(key, id) })).sort((a, b) => a.name.localeCompare(b.name));
    const name = twin.of === "" ? controller.rootLabel : twin.of.split("/").pop()!;
    wide.set(key, 1);
    wanted.set(key, { kind: "folder", signature: JSON.stringify([name, entries]), build: () => { const card = createFolderThing({ path: twin.of, name, columns: 1, early: 0, entries, toggle: () => controller.toggleFolder(twin.of), press: entry => controller.hold({ thing: key, key: entry.id }) }); card.dataset.twin = key; return card; } });
  }
  for (const folder of [...out.keys()]) if (!sheets.has(folder) && !wanted.has(folder)) out.delete(folder);
  // What was pressed may stand elsewhere now, or once and no longer twice.
  if (press && isTwin(press.thing) !== wanted.has(press.thing) || press && !wanted.has(press.thing)) {
    const { thing, key } = press, of = originOf(thing), places = [of, ...twins.keys()].filter(id => originOf(id) === of && wanted.has(id));
    const now = places.find(id => key === null || said.get(id)?.has(key)) ?? places[0];
    if (now !== undefined && !wanted.has(thing)) press = { ...press, thing: now };
  }
  const shows = new Map<string, { thing: string; file: string }>();
  if (splits) for (const [key, { home: { id } }] of sheets) { const thing = standsIn.get(id); if (id !== sheetFile(key) && thing !== undefined) shows.set(key, { thing, file: id }); }
  for (const [key, sheet] of sheets) {
    const open = new Set([...sheets.values()].filter(each => each.from === key).map(each => each.key));
    const symbol = sheet.home.publicSymbolsExtended?.find(each => each.anchor === sheet.anchor && sheet.anchor !== undefined)?.name;
    const pinned = new Set(controller.pins.entries.filter(pin => pin.nodeId === sheet.home.id).map(pin => pin.symbol));
    const about = (symbol !== undefined ? controller.aboutOf(sheet.home, symbol) : undefined) ?? sheet.summary;
    wanted.set(key, { kind: "sheet", signature: JSON.stringify([about, [...open], [...pinned], sheet.many, shows.get(key)]),
      build: () => createSheet(sheet, about, { open, pinned, close: () => controller.toggleSheet(key), toggle: part => controller.toggleSheet(part), hold: part => controller.hold({ thing: key, key: part }), read: () => controller.readNode(sheet.home, symbol), toHome: () => controller.options.onPressPin(sheet.home.id, "*"), ...(shows.has(key) ? { twin: () => controller.goToThing(shows.get(key)!.thing, sheet.home.id) } : {}) }) });
  }

  const boxesBefore = stage.pose ? new Map([...stage.wrappers].flatMap(([id, wrapper]) => old?.names.has(id) || wrapper.firstElementChild ? [[id, old?.names.get(id) ?? namesIn(wrapper, mirrored)] as const] : [])) : new Map<string, Map<string, NameBox>>();
  for (const [id, { kind, signature, build }] of wanted) {
    let wrapper = stage.wrappers.get(id);
    if (!wrapper) {
      wrapper = document.createElement("div");
      stage.wrappers.set(id, wrapper);
      if (previousPose) entering.push(wrapper);
    }
    wrapper.className = `local-column center thing thing--${kind}`;
    wrapper.classList.toggle("thing--held", isHeld.has(originOf(id)) || out.has(id));
    delete wrapper.dataset.column;
    const cached = stage.cardCache.get(id), key = `${kind}\0${signature}`;
    if (cached?.kind !== "thing" || cached.signature !== key || cached.nodeRef !== files.get(originOf(id))) {
      wrapper.replaceChildren(build());
      stage.cardCache.set(id, { kind: "thing", signature: key, nodeRef: files.get(originOf(id)), anchors: [] });
      rebuilt.add(id);
    }
    if (wrapper.parentElement !== root) root.append(wrapper);
  }
  const leaving: HTMLElement[] = [];
  for (const [id, wrapper] of stage.wrappers) if (!wanted.has(id)) { stage.wrappers.delete(id); stage.cardCache.delete(id); leaving.push(wrapper); }
  for (const map of [stage.innerShapes, stage.corners, stage.disclosures, stage.closed]) map.clear();
  root.classList.add("branch-mode", "local-placed", "things");
  root.classList.remove("path-mode");
  Object.assign(root.style, { gridTemplateColumns: "", alignItems: "" });

  // Measure every card once at the one width there is, whatever the zoom does to its title meanwhile. Its height is whole
  // rows, and so is that of its author's words, so that names stand level with names from card to card.
  root.classList.add("things--measuring");
  const sizes = new Map<string, { width: number; height: number; rows: number }>(), names = new Map<string, Map<string, NameBox>>();
  for (const id of wanted.keys()) Object.assign(stage.wrappers.get(id)!.style, { width: `${wideOf(wide.get(id) ?? 1)}px`, height: "" });
  root.style.setProperty("--column", String(CARD));
  root.style.setProperty("--lanes", String(lanes));
  for (const id of rebuilt) {
    const wrapper = stage.wrappers.get(id)!, words = wrapper.querySelector<HTMLElement>(".thing-about");
    if (words) words.style.marginBottom = `${Math.ceil(words.offsetHeight / STEP) * STEP - words.offsetHeight}px`;
    cutMiddles(wrapper);
  }
  for (const id of wanted.keys()) {
    const wrapper = stage.wrappers.get(id)!, rows = Math.ceil((wrapper.offsetHeight + BELOW) / STEP - 0.05), size = { width: wideOf(wide.get(id) ?? 1), height: rows * STEP - BELOW, rows };
    (wrapper.firstElementChild as HTMLElement).style.minHeight = `${size.height}px`;
    sizes.set(id, size);
    names.set(id, namesIn(wrapper, mirrored));
  }
  root.classList.remove("things--measuring");

  const nameAt: ThingsPicture["nameAt"] = (thing, file, symbol, uses) => {
    const here = names.get(thing);
    if (!here) return null;
    if (originOf(thing) === file) { const name = nameHere(files.get(file), symbol) ?? (uses ? INTERNAL_SYMBOL : null); return name && here.has(name) ? name : null; }
    if (here.has(file)) return file;
    for (let up = directoryOf(file); up !== ""; up = parentDirectory(up)) if (here.has(up)) return up;
    return here.has(REST) ? REST : null;
  };
  const all = [...lines.values()];
  /** A file's card that no window this high shows whole. */
  const isHigh = (id: string): boolean => files.has(originOf(id)) && sizes.get(id)!.height * READ_SCALE > room.height;
  /** Which row of its card a line stands in, counted from the title or the first line. */
  const rowOf = (thing: string, name: string | null): number => {
    const line = name === null ? undefined : names.get(thing)?.get(name);
    return line ? Math.max(0, Math.round((line.top + line.height / 2 - TITLE_MIDDLE) / STEP)) : 0;
  };
  /** The column a folder's name stands in now, counted from the first held card's, where its list then comes out. */
  const columnOf = (directory: string): number | undefined => {
    const folder = old?.folders.find(each => each.directory === directory), from = old?.places.get(held[0]);
    return folder && from && Math.round((folder.segments[folder.named].left - from.left) / (CARD + lanes));
  };
  // What an open name is made of comes out under its card, and beside one that is higher than the window, level with the name.
  const isAside = (key: string): boolean => sheets.has(key) && isHigh(out.get(key)!.thing);
  const standingCards = [...wanted].map(([id, { kind }]): HeldCard => ({ id, column: kind === "folder" ? columnOf(id) : undefined, rows: sizes.get(id)!.rows, held: isHeld.has(id), wide: wide.get(id),
    folder: twins.has(id) ? twins.get(id)!.list ? originOf(id) : directoryOf(originOf(id)) : kind === "sheet" ? directoryOf(sheetFile(id)) : kind === "folder" ? id : directoryOf(id), under: kind === "sheet" && !isAside(id) ? out.get(id)!.thing : undefined, list: kind === "folder" && !twins.has(id) && !folders.has(id) }));
  const joining = new Map<string, HeldLine>();
  for (const line of all) if (line.asked) for (const link of line.links) {
    const at = rowOf(line.from, nameAt(line.from, end(link.target), link.targetSymbol, false)), on = rowOf(line.to, nameAt(line.to, end(link.source), link.sourceSymbol, true));
    joining.set(JSON.stringify([line.from, at, line.to, on]), { from: line.from, at, to: line.to, on });
  }

  const standingLines = [...joining.values()], weights = { ...startCostsOf(state.tuning.localMap), tightness: TIGHTNESS, through: state.tuning.localMap.through, stay: state.tuning.localMap.stay, roadWidth: state.tuning.localMap.roads > 0 ? lineWide : 0 };
  const broughtOut = [...directories.keys()].flatMap(list => [...names.get(list)?.keys() ?? []].flatMap(id => id !== REST && (standsIn.get(id) === id || wanted.has(id)) ? [{ list, at: rowOf(list, id), card: id }] : []))
    .concat([...sheets.keys()].filter(isAside).map(key => ({ list: out.get(key)!.thing, at: rowOf(out.get(key)!.thing, out.get(key)!.key), card: key })));

  const laid = JSON.stringify([standingCards, standingLines, broughtOut, lanes, weights]);

  const { offsetLeft: padLeft, offsetTop: padTop } = root;
  // A reflected picture is reasoned about as laid out, on a screen reflected about the middle of the room.
  const middle = 2 * room.left + room.width;
  const viewOf = (camera: MapTransform, origin: ThingsPicture["origin"]): View =>
    ({ k: camera.k, dx: mirrored ? middle - frame.originX - camera.x - (padLeft + origin.left) * camera.k : frame.originX + camera.x + (padLeft - origin.left) * camera.k, dy: frame.originY + camera.y + (padTop - origin.top) * camera.k });
  const cameraOf = (view: View, origin: ThingsPicture["origin"], { frame, room } = screen): MapTransform =>
    ({ k: view.k, x: mirrored ? 2 * room.left + room.width - frame.originX - view.dx - (padLeft + origin.left) * view.k : view.dx - frame.originX - (padLeft - origin.left) * view.k, y: view.dy - frame.originY - (padTop - origin.top) * view.k });

  // Where everything stood. What the folder picture already drew starts from there, so the pressed card does not jump.
  const was = new Map<string, Box>(old?.places ?? []);
  if (!old && previousPose) for (const file of held) {
    const item = previousPose.items.get(file);
    if (item) was.set(file, { left: item.left, top: item.top, width: item.width, height: item.height });
  }
  const fromOrigin = old?.origin ?? { left: 0, top: 0 };
  const camera = { ...controller.mapTransform }, view = viewOf(camera, fromOrigin);
  /** What was pressed, and the room the window has above and below it once the view has stepped back as far as it does by itself. */
  const handOf = (): Hand | null => {
    const top = !press ? undefined : press.key === NAME ? old?.folders.find(({ directory }) => directory === press.thing)?.top : was.get(press.thing)?.top;
    if (top === undefined) return null;
    // A name stays under the hand though its card says more above it: the card's top then stands that much higher.
    const { thing, key } = press!, line = key === null || key === NAME ? undefined : names.get(thing)?.get(key), before = line && old?.names.get(thing)?.get(key!), lower = line && before ? line.top - before.top : 0;
    const k = Math.min(view.k, READ_SCALE), y = press!.top - (press!.top - (top - lower) * view.k - view.dy) / view.k * k;
    return { id: thing, folder: key === NAME, above: (y - room.top) / k, below: (room.top + room.height - y) / k, lower };
  };
  /** Whether the same files stand here as before, so that only a list or a sheet came or went. */
  const isMore = !!old && [...wanted].every(([id, { kind }]) => kind !== "file" || old.places.has(id)) && [...old.places.keys()].every(id => !files.has(originOf(id)) || wanted.has(id));
  // Where everything stands now. The same press again puts everything back where it was.
  const isSame = undo !== null && undo.places.size === wanted.size && [...wanted.keys()].every(id => undo.places.has(id));
  const { places, folders: outlines } = isSame ? { places: new Map([...undo.places].map(([id, place]) => [id, { ...place, height: sizes.get(id)!.height }])), folders: undo.folders }
    // What asks for the same cards and lines again, a word unfolded or a window drawn wider, moves nothing.
    : old?.laid === laid ? { places: new Map(old.places), folders: old.folders }
    : inPlace(layoutHeld(standingCards, standingLines, broughtOut, old ? { places: old.places } : null, { lanes, hand: handOf(), weights: { ...weights, churn: weights.churn * (isMore ? UNMOVED : old ? KEPT : 1) } }), was, [press?.thing, ...held]);
  const outlineOf = (directory: string, all: readonly HeldFolder[] = outlines): HeldFolder | undefined => all.find(folder => folder.directory === directory);

  /** What of a thing is in view while something comes out of its line: all of it, or that line where its card is higher than the window. */
  const about = (thing: string, key: string | null): Box[] => {
    const place = places.get(thing), line = key !== null && isHigh(thing) ? names.get(thing)?.get(key) : undefined;
    return !place ? [] : [line ? { ...place, top: place.top + line.top, height: line.height } : place];
  };
  /** A thing and all it came out of, up to the file the way begins in. */
  const wayDown = (thing: string, key: string | null): Box[] => {
    const from = out.get(thing);
    return [...about(thing, key), ...from ? wayDown(from.thing, from.key) : []];
  };
  const brought = (id: string): boolean => isHeld.has(id) || out.has(id) || opened.has(id);
  /** What is under the hand, on the map and on the screen; null where nothing pressed is in the picture any more. */
  const underHand = ((): Pressed | null => {
    if (!press) return null;
    const { thing, key, control, left, top, across, down } = press, place = places.get(thing), line = key !== null ? names.get(thing)?.get(key) : undefined;
    if (key === NAME) {
      const folder = outlineOf(thing);
      return folder ? { x: folder.segments[folder.named].left + NAME_IN + across, y: folder.segments[folder.named].top + down, screenX: mirrored ? middle - left : left, screenY: top } : null;
    }
    if (!place) return null;
    // A press on a line is held at the very letter pressed, whatever the scale does to it; a pin by itself: where it stands on
    // the card now, or, where it shows only while it is pointed at, as far from the card's end as it stood.
    const stood = was.has(thing) || line ? press.pin : undefined, pin = stood && { ...stood, ...pinIn(stage.wrappers.get(thing)!, key, control) }, screenX = pin?.x ?? left;
    const into = Math.min(across, line?.width ?? across);
    const inside = pin ? mirrored ? pin.in : place.width - pin.in : mirrored ? (line ? line.left + line.width : place.width - 14) - into : (line?.left ?? 14) + into;
    return { ...line || !pin ? { y: place.top + (line?.top ?? 12) + down, screenY: top } : { y: place.top + pin.down, screenY: pin.y }, x: place.left + inside, screenX: mirrored ? middle - screenX : screenX };
  })();
  /** What of a thing that came out must be seen: all of it, or its beginning where it is a list, or a file's card higher than the window. */
  const toShow = (id: string, at: Box): Box => isHigh(id) || wanted.get(id)!.kind === "folder" ? beginning(at) : at;
  /** The view after a press: what was pressed stays under the hand, and the view steps back as far as what came out needs. */
  const viewAfter = (): View => {
    const { thing, key } = press!, place = places.get(thing), fresh = [...places.keys()].filter(id => !was.has(id)), grew = place !== undefined && place.height !== was.get(thing)?.height;
    const came = [...fresh.filter(brought), ...[...opened].filter(id => places.has(id) && old?.places.has(id) && !old.opened.has(id))];
    // A pin pressed on a path leaves it for a picture that is new as a whole: of that, only the pressed card must be seen.
    // A line pressed is in view already, under the hand; the rest of its card need not be.
    // A file that is pinned is asked for its answer, and one that fits is shown whole.
    const answer = outlines[0], fits = key === null && fresh.length > 0 && answer.width * READ_SCALE <= room.width && answer.height * READ_SCALE <= room.height;
    const widened = place !== undefined && was.has(thing) && place.width > was.get(thing)!.width;
    const shown = came.map(id => toShow(id, places.get(id)!));
    const must = fits ? [answer] : widened ? [...shown, beginning(place)] : !previousPose ? key === null && place ? [place] : [] : shown.length ? shown : key === null && place && (fresh.length || grew) ? [old ? beginning(place) : toShow(thing, place)] : [];
    const keep = key === NAME ? outlineOf(thing) : undefined;
    const near = fresh.some(id => !out.has(id) && !opened.has(id)) ? nearestFirst(thing, places, out, all, held) : [], stays = keep ? [{ ...keep.segments[keep.named], width: CARD, height: HEAD }] : wayDown(thing, key);
    const showing = (what: readonly Box[], titles: readonly Box[] = []): View => stepBack(view, underHand, what, near, stays, room, key !== NAME, titles);
    const isStill = ({ k, dx, dy }: View): boolean => !underHand || Math.abs(underHand.x * k + dx - underHand.screenX) < 1 && Math.abs(underHand.y * k + dy - underHand.screenY) < 1;
    // Where all of a file's card can be seen only by taking what was pressed from under the hand, its beginning is enough.
    const goal = showing(must), less = isStill(goal) || fits || !came.every(id => files.has(id)) ? goal : showing(must.map(beginning)), still = isStill(less) ? less : goal;
    // A press leaves in sight something that a person knows the place by: some of a card that was held already and in sight. Of a
    // picture that is new, it shows the title of something that the pressed name reaches. Only for these does what was pressed leave the hand, by the least.
    const titled = (id: string): Box[] => { const at = places.get(id); return at ? [{ ...at, height: TITLE }] : []; };
    const isPartSeen = (at: Box | undefined, { k, dx, dy }: View): boolean => {
      if (!at) return false;
      const { frame: { left, top, width, height } } = screen, across = Math.min(left + width, (at.left + at.width) * k + dx) - Math.max(left, at.left * k + dx), down = Math.min(top + height, (at.top + at.height) * k + dy) - Math.max(top, at.top * k + dy);
      return across >= 2 * STEP * k && down >= Math.min(at.height, 4 * STEP) * k - 1;
    };
    const others = old ? held.filter(id => id !== thing && places.has(id) && isPartSeen(was.get(id), view)) : [];
    const known = old ? others.flatMap(titled) : key === null ? [] : all.flatMap(line => !line.asked ? [] : line.from === thing ? titled(line.to) : line.to === thing ? titled(line.from) : []);
    if (!known.length || (old ? others.some(id => isPartSeen(places.get(id), still)) : known.some(at => inView(at, still, screen.frame)))) return still;
    const from = place ?? known[0], nearest = [...known].sort((a, b) => Math.abs(a.top - from.top) + Math.abs(a.left - from.left) - Math.abs(b.top - from.top) - Math.abs(b.left - from.left));
    return showing(must, [...place ? about(thing, key).map(at => ({ ...at, height: Math.min(at.height, TITLE) })) : [], ...old ? nearest.slice(0, 1) : nearest]);
  };
  // A new picture is entered at the file that was just held, as from a folder on a path; else at the newest pin, which the
  // search field names and a path starts at.
  const heldSince = controller.heldBefore ? held.filter(id => !controller.heldBefore!.has(id)) : [], entry = heldSince.length === 1 ? heldSince[0] : controller.pins.entries.at(-1)?.nodeId ?? controller.subject?.id;
  const heldNow = (): Box[] => [...held].sort((a, b) => Number(b === entry) - Number(a === entry)).flatMap(id => places.get(id) ?? []);

  const whole = outlines[0], origin = { left: whole.left, top: whole.top - BUTTONS };
  // The sign beside a folder's name says whether it holds more than is here, or shows all it has.
  const outlinesDrawn = drawFolders(controller, stage, outlines, directory => {
    if (opened.has(directory)) return "open";
    const inside = contents.get(directory);
    return (inside?.files ?? []).some(id => !standsIn.has(id)) || (inside?.subdirectories ?? []).some(path => !isDrawn(path)) || names.get(directory)?.has(REST) ? "more" : null;
  });
  leaving.push(...outlinesDrawn.leaving);
  if (previousPose) entering.push(...outlinesDrawn.entering);
  const items = new Map<string, PosedItem>([...places].map(([id, place]) => [id, { id, host: "", left: place.left - origin.left, top: place.top - origin.top, width: place.width, height: place.height, ...(files.has(originOf(id)) ? { above: BUTTONS } : {}) }]));
  const pose: Pose = { items, boxes: new Map(outlines.map(folder => [folderKey(folder.directory), posedFolder(folder, origin)])), pictureWidth: whole.width, pictureHeight: whole.height + BUTTONS };

  // The camera: what was pressed stays under the pointer while the view steps back only as far as what came out needs.
  const boxes: Box[] = [whole];
  let goal: View;
  if (undo) goal = undo.view;
  // Every place of one name was asked for: all of them are shown, beside the panel that lists them, however small that makes them.
  else if (allAsked) {
    const lines = [allAsked.from, ...allAsked.places.map(part => openLine(part, { sheets }))].flatMap(at => at && places.has(at.thing) ? [at] : []);
    const tooHigh = (at: Box): boolean => at.height * READ_SCALE > room.height;
    // Of a thing higher than the window its line is enough; a sheet is shown with the card it hangs from, whose title names its file.
    const must = lines.flatMap(({ thing, key }): Box[] => {
      const at = places.get(thing)!, line = names.get(thing)?.get(key ?? ""), above = places.get(sheets.get(thing)?.from ?? "");
      return [tooHigh(at) && line ? { ...at, top: at.top + line.top - STEP, height: line.height + 2 * STEP } : at, ...above && !tooHigh(above) ? [above] : []];
    });
    const panel = document.getElementById("small-panel")?.getBoundingClientRect(), clear = !panel?.width ? room : besidePanel(room, { left: (mirrored ? middle - panel.right : panel.left) - EDGE, top: panel.top - EDGE, width: panel.width + 2 * EDGE, height: panel.height + 2 * EDGE }, must);
    goal = stepBack(view, null, must, [], [], clear, true, [], 0);
  }
  // A press on another picture's card, a path's, brings this one about round the same card under the same pointer.
  else if (underHand) goal = viewAfter();
  else if (!previousPose) goal = firstView(boxes, heldNow(), room);
  else {
    // Held from outside the map: slide, or step back, the least that shows it. The pointer is on nothing here.
    // Where not all of it fits, the file the person asked for last is what must be seen, whether or not it stood here before.
    const came = [...places.keys()].filter(id => brought(id) && (!was.has(id) || isHeld.has(id) && !old?.held.has(id))).sort((a, b) => held.indexOf(b) - held.indexOf(a)), must = came.map(id => toShow(id, places.get(id)!));
    goal = stepBack(view, null, must, must.length ? nearestFirst(came[0], places, out, all, held) : [], [], room);
  }
  trail = undo ? trail.slice(0, -1) : old && (pressName !== null || old.asks !== asksNow) ? [...trail, { press: pressName, asks: old.asks, view, places: old.places, folders: old.folders }].slice(-40) : trail;
  const goalCamera = cameraOf(goal, origin);

  const things: ThingsPicture = { places, folders: outlines, laid, columns: new Map([...wide].flatMap(([id, count]) => count > 1 && directories.has(id) ? [[id, Array.from({ length: count }, (_, column) => column * (CARD + lanes))] as const] : [])), origin, lines: all, busiest, names, sheets, out, opened: new Set(opened), nameAt, apart: disambiguateHopContexts([...standsIn.keys()]), held: isHeld, twins, shows, isFile: id => files.has(id), isMaybe: link => asks(link) === "maybe", camera: goalCamera, first: !previousPose && !press, mirrored, asks: asksNow, trail,
    arrival: () => { const now = screenOf(controller); return cameraOf(firstView(boxes, heldNow(), now.room), origin, now); },
    about: (file, across, { x, y }) => {
      const now = screenOf(controller), place = places.get(file), { left, width } = now.room;
      if (!place) return null;
      const pressed = { x: place.left + (mirrored ? place.width - across : across), y: place.top + HEAD / 2, screenX: mirrored ? 2 * left + width - x : x, screenY: y };
      return cameraOf(stepBack({ k: 1, dx: pressed.screenX - pressed.x, dy: pressed.screenY - pressed.y }, pressed, [isHigh(file) ? beginning(place) : place], nearestFirst(file, places, out, all, held), [], now.room), origin, now);
    } };
  stage.things = things;
  stage.turned = previousPose !== null && stage.picture !== null && stage.picture !== "things";
  stage.framed = true;
  stage.picture = "things";
  root.dataset.picture = "things";
  root.dataset.layoutSettled = "true";
  root.dataset.searchStatus = "settled";
  controller.branches = graphOf(controller, standsIn, files, all, touched);
  controller.currentSubgraph = controller.branches.subgraph;
  controller.previousTops = null;
  controller.keepHold();
  // What is closed from the keyboard gives the focus back to the line it came out of.
  for (let from = focus && old?.out.get(focus.thing); focus && from && !stage.wrappers.has(focus.thing); from = old?.out.get(focus.thing)) Object.assign(focus, from, { button: "thing-opens" });
  if (focus) {
    const thing = stage.wrappers.get(focus.thing), line = focus.key === null ? thing : thing?.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus.key)}"]`);
    const same = focus.button ? line?.querySelector<HTMLElement>(`.${CSS.escape(focus.button)}`) : null;
    (same ?? line?.querySelector<HTMLElement>(focus.key === null ? "button" : ".symbol-label") ?? line)?.focus({ preventScroll: true });
  }

  const reduced = standsAtOnce();
  const moveMs = reduced || !previousPose ? 0 : Math.max(0, state.tuning.localMap.moveMs);
  if (!previousPose || !moveMs) {
    for (const element of leaving) element.remove();
    applyPose(stage, pose, SIDE);
    stage.pose = pose;
    controller.placeCamera(goalCamera);
    controller.drawConnections();
    return true;
  }
  // The page's coordinates begin at the picture's own corner: shift the old picture and the camera together, unseen.
  const dx = fromOrigin.left - origin.left, dy = fromOrigin.top - origin.top;
  const from: Pose = { ...previousPose, items: new Map([...previousPose.items].map(([id, item]) => [id, { ...item, host: "", left: item.left + dx, top: item.top + dy }])),
    boxes: new Map([...previousPose.boxes].map(([key, box]) => [key, { ...box, left: box.left + dx, right: box.right + dx, top: box.top + dy, bottom: box.bottom + dy, segments: box.segments.map(each => ({ ...each, left: each.left + dx, right: each.right + dx, top: each.top + dy, bottom: each.bottom + dy })) }])) };
  const startCamera = cameraOf(view, origin), parts: Part[] = [];
  for (const [id, item] of items) {
    const before = from.items.get(id), wrapper = stage.wrappers.get(id)!;
    if (before) {
      const grew = item.width - before.width;
      parts.push(...uncovering(wrapper, before, item, mirrored), ...slidingNames(wrapper, boxesBefore.get(id), names.get(id)!, mirrored ? grew : 0, mirrored ? grew : null));
      before.width = item.width;
      continue;
    }
    const came = out.get(id), source = from.items.get(came?.thing ?? (isTwin(id) ? originOf(id) : undefined) ?? press?.thing ?? beside.get(id)?.of ?? "") ?? items.get(came?.thing ?? "");
    const line = source && names.get(source.id)?.get(came?.key ?? press?.key ?? "");
    if (source) from.items.set(id, { ...item, left: source.left + (line?.left ?? Math.max(0, (source.width - item.width) / 2)), top: source.top + (line?.top ?? 0) });
  }
  // A new outline comes with its cards: from round where they stood to round where they stand.
  for (const [key, box] of pose.boxes) if (!from.boxes.has(key)) {
    const own = outlineOf(box.directory)!.holds.filter(id => from.items.has(id)), before = own.map(id => from.items.get(id)!), now = own.map(id => items.get(id)!);
    if (!own.length) continue;
    const [was, is] = [extent(before), extent(now)], across = (x: number): number => was.left + (x - is.left) * (was.right - was.left) / (is.right - is.left), down = (y: number): number => was.top + (y - is.top) * (was.bottom - was.top) / (is.bottom - is.top);
    from.boxes.set(key, { ...box, left: across(box.left), right: across(box.right), top: down(box.top), bottom: down(box.bottom), name: box.name && { ...box.name, left: across(box.name.left), top: down(box.name.top) },
      segments: box.segments.map(each => ({ ...each, left: across(each.left), right: across(each.right), top: down(each.top), bottom: down(each.bottom) })) });
  }
  for (const element of leaving) element.style.pointerEvents = "none";
  const by = press && items.has(press.thing) ? press.thing : held.find(id => from.items.has(id)) ?? "";
  // What leaves stands in the shifted coordinates too.
  for (const element of leaving) if (element.classList.contains("thing")) Object.assign(element.style, { left: `${parseFloat(element.style.left || "0") + dx}px`, top: `${parseFloat(element.style.top || "0") + dy}px` });
    else element.style.translate = `${dx}px ${dy}px`;
  controller.placeCamera(startCamera);
  startMove(controller, stage, from, pose, moveMs, { to: pose, bandPadding: SIDE, leaving, entering, rows: [], parts, frame: 0, held: null, by, camera: { from: startCamera, to: goalCamera } });
  return true;
}

const sameView = (a: MapTransform, b: MapTransform): boolean => Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.k - b.k) < 1e-4;

/** Shift a new layout so that the first of these cards that stood before stands there still, on the rows and columns it had. */
function inPlace<T extends { places: Map<string, Box>; folders: HeldFolder[] }>(layout: T, was: ReadonlyMap<string, Box>, still: ReadonlyArray<string | undefined>): T {
  const id = still.find(each => each !== undefined && was.has(each) && layout.places.has(each));
  if (id === undefined) return layout;
  const before = was.get(id)!, now = layout.places.get(id)!, x = before.left - now.left, y = before.top - now.top;
  for (const box of layout.places.values()) { box.left += x; box.top += y; }
  for (const folder of layout.folders) { folder.left += x; folder.top += y; for (const each of folder.segments) { each.left += x; each.right += x; each.top += y; each.bottom += y; } }
  return layout;
}

/** The way back from what was pressed, then the other held things, then what it touches, then the rest. */
function nearestFirst(thing: string, places: ReadonlyMap<string, Box>, out: ReadonlyMap<string, CameOut>, lines: readonly PairLine[], held: readonly string[]): Box[] {
  const order: string[] = [];
  for (let up = out.get(thing)?.thing; up !== undefined; up = out.get(up)?.thing) order.push(up);
  order.push(...out.keys(), ...held, ...lines.flatMap(line => line.from === thing ? [line.to] : line.to === thing ? [line.from] : []), ...places.keys());
  return [...new Set(order)].flatMap(id => places.get(id) ?? []);
}

/** The name a symbol is found under on its file's card; null for a reference that names none. */
export function nameHere(node: ExplorerNodePayload | undefined, symbol: string | undefined): string | null {
  if (!node || symbol === undefined) return null;
  const symbols = node.publicSymbols ?? [];
  return symbols.includes(symbol) ? symbol : symbols.find(each => normalizeSymbolIdentifier(each) === normalizeSymbolIdentifier(symbol)) ?? null;
}

/** The names of a card that no reference of the scan touches. */
export function aloneOn(node: ExplorerNodePayload, unconnected: ReadonlySet<string> | undefined): Set<string> {
  return new Set(unconnected ? (node.publicSymbols ?? []).filter(symbol => unconnected.has(normalizeSymbolIdentifier(symbol) ?? "")) : []);
}

/** Whether a file has insides that can use something unnamed: a document, a picture or a file nobody read is used and uses as a whole. */
export const hasInternals = (node: ExplorerNodePayload): boolean => unsupportedReason(node) === null && !["related-doc", "document", "asset"].includes((node.archetype ?? "").toLowerCase());

const kindOf = (node: ExplorerNodePayload): string => {
  const kind = (node.archetype ?? "").toLowerCase();
  return kind === "related-doc" ? "document" : kind;
};

const contentsByGraph = new WeakMap<ExplorerGraphPayload, { filters: string; index: ReturnType<typeof directoryIndex> }>();
function directoryContents(graph: ExplorerGraphPayload, controller: LocalViewController): ReturnType<typeof directoryIndex> {
  const filters = JSON.stringify(controller.options.state.filters), kept = contentsByGraph.get(graph);
  if (kept?.filters === filters) return kept.index;
  const index = directoryIndex(graph.nodes.filter(node => controller.shouldIncludeNode(node)));
  contentsByGraph.set(graph, { filters, index });
  return index;
}

/** Turn a line's box over with its card: from the card's other edge. */
const reflected = (box: NameBox, width: number): NameBox => ({ ...box, left: width - box.left - box.width });

/** Keep a standing picture's lines true to the way it is drawn now. */
function facePicture(things: ThingsPicture, mirrored: boolean): void {
  if (things.mirrored === mirrored) return;
  things.mirrored = mirrored;
  things.trail = [];
  for (const [id, lines] of things.names) for (const [key, box] of lines) lines.set(key, reflected(box, things.places.get(id)?.width ?? 0));
}

/** Each pressable line's box from its card's corner, read without a transform so that the camera's scale plays no part. */
function namesIn(wrapper: HTMLElement, mirrored: boolean): Map<string, NameBox> {
  const found = new Map<string, NameBox>(), across = wrapper.offsetWidth;
  for (const element of wrapper.querySelectorAll<HTMLElement>("[data-key], .symbol-row[data-symbol]")) {
    let left = 0, top = 0;
    for (let at: HTMLElement | null = element; at && at !== wrapper; at = at.offsetParent as HTMLElement | null) { left += at.offsetLeft + (at === element ? 0 : at.clientLeft); top += at.offsetTop + (at === element ? 0 : at.clientTop); }
    const box = { left, top, width: element.offsetWidth, height: element.offsetHeight };
    if (box.width) found.set(element.dataset.key ?? element.dataset.symbol!, mirrored ? reflected(box, across) : box);
  }
  return found;
}

/** Where the middle of a pin that shows by itself stands on a card, from the card's upper right corner as `Press.pin` has it. */
function pinIn(wrapper: HTMLElement, key: string | null, control: string): { in: number; down: number } | undefined {
  const name = control.split(" ")[0], line = key === null ? wrapper : wrapper.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
  const pin = name ? line?.querySelector<HTMLElement>(`.${CSS.escape(name)}[aria-pressed="true"]`) : null;
  if (!pin?.offsetWidth) return undefined;
  let left = pin.offsetWidth / 2, down = pin.offsetHeight / 2;
  for (let at: HTMLElement | null = pin; at && at !== wrapper; at = at.offsetParent as HTMLElement | null) { left += at.offsetLeft + (at === pin ? 0 : at.clientLeft); down += at.offsetTop + (at === pin ? 0 : at.clientTop); }
  return { in: wrapper.offsetWidth - left, down };
}

/** One part of a card that is on its way: stand it with this much of its way still to go, 1 to 0; at 0 it stands plain. */
type Part = (toGo: number) => void;

/** Uncover a card that grew from the size it had, to the left on the screen or to the right. */
function uncovering(wrapper: HTMLElement, before: PosedItem, now: PosedItem, leftward: boolean): Part[] {
  const card = wrapper.firstElementChild as HTMLElement | null, across = Math.max(0, now.width - before.width), down = Math.max(0, now.height - before.height);
  if (!card || across < 1 && down < 1) return [];
  return [toGo => { card.style.clipPath = toGo ? `inset(0 ${leftward ? 0 : across * toGo}px ${down * toGo}px ${leftward ? across * toGo : 0}px round 8px)` : ""; }];
}

/**
 * Slide each name a card kept, its title first, from where it stood to where it stands. A card that grew to the left has
 * its new left edge `moved` further off than the one its names stood by; boxes read from a mirrored picture count from
 * the right, so there `mirrored` says how much the card grew. A name that was not there comes by degrees in the second
 * half of the way, when the others have left the place it takes.
 */
function slidingNames(wrapper: HTMLElement, before: ReadonlyMap<string, NameBox> | undefined, now: ReadonlyMap<string, NameBox>, moved: number, mirrored: number | null): Part[] {
  const parts: Part[] = [];
  const slide = (element: HTMLElement, x: number, y: number, fades = false): void => {
    if (Math.abs(x) < 1 && Math.abs(y) < 1 && !fades) return;
    parts.push(toGo => { element.style.transform = toGo ? `translate(${x * toGo}px, ${y * toGo}px)` : ""; if (fades) element.style.opacity = toGo ? String(Math.max(0, 1 - 2 * toGo)) : ""; });
  };
  for (const title of wrapper.querySelectorAll<HTMLElement>(":is(.node-title, .thing-head) > :is(.local-file-name, .thing-name, .thing-home)")) slide(title, moved, 0);
  if (before) for (const element of wrapper.querySelectorAll<HTMLElement>("[data-key]")) {
    const was = before.get(element.dataset.key!), is = now.get(element.dataset.key!);
    if (is && !was) slide(element, 0, 0, true);
    else if (is && was) slide(element, moved + (mirrored === null ? was.left - is.left : is.left + is.width - was.left - was.width - mirrored), was.top - is.top);
  }
  return parts;
}

/** The line of a card the keyboard is on, and the button in it, so that a rebuilt card gives them back. */
function focusedLine(root: HTMLElement): { thing: string; key: string | null; button?: string } | null {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !root.contains(active)) return null;
  const thing = thingOf(active);
  return thing === null ? null : { thing, key: active.closest<HTMLElement>("[data-key]")?.dataset.key ?? null, button: active.classList[0] };
}

/** The thing an element belongs to: a file, a folder or an open name's sheet. */
export function thingOf(element: Element): string | null {
  const card = element.closest<HTMLElement>(".node-card, .thing-sheet, .thing-folder, .local-directory-closed");
  return card ? card.dataset.twin ?? card.dataset.id ?? card.dataset.sheet ?? card.dataset.directory ?? null : null;
}

/** The pairs of things whose lines lead back while each thing stands once, by their names. */
function circlesOf(threads: readonly Thread[], folder: (thing: string) => string, held: ReadonlySet<string>): Set<string> {
  const pairs = new Map<string, { key: string; line: HeldLine }>(), rows = new Map<string, Map<string, number>>();
  const rowOf = ({ thing, file, name }: Thread["from"]): number => { const own = rows.get(thing) ?? rows.set(thing, new Map()).get(thing)!, key = thing === file ? name ?? "" : file; return own.get(key) ?? own.set(key, own.size).get(key)!; };
  for (const { from, to } of threads) { const line = { from: from.thing, at: rowOf(from), to: to.thing, on: rowOf(to) }; pairs.set(JSON.stringify(line), { key: JSON.stringify([from.thing, to.thing]), line }); }
  const all = [...pairs.values()], back = linesBack([...rows.keys()].sort((a, b) => Number(held.has(b)) - Number(held.has(a))).map(id => ({ id, folder: folder(id), rows: 1, held: held.has(id) })), all.map(({ line }) => line));
  return new Set([...back].map(index => all[index].key));
}

/** What a picture split so would cost, by as many rows as its cards have names, and by its width, which the layout itself does not count. */
function roughPrice({ threads, twins }: Split<Thread>, isHeld: (file: string) => boolean, own: (file: string) => number, folder: (thing: string) => string): number {
  const rows = new Map<string, Map<string, number>>();
  const rowOf = ({ thing, file, name }: Thread["from"]): number => { const all = rows.get(thing) ?? rows.set(thing, new Map()).get(thing)!, key = originOf(thing) === file ? name ?? "" : file; return 1 + Math.min(all.get(key) ?? all.set(key, all.size).get(key)!, originOf(thing) === file ? Infinity : NAMED.most); };
  const lines = threads.map(({ from, to }): HeldLine => ({ from: from.thing, at: rowOf(from), to: to.thing, on: rowOf(to) }));
  const cards = [...rows].map(([id, names]): HeldCard => ({ id, held: isHeld(id), rows: 3 + (isHeld(id) ? Math.min(30, own(id)) : twins.get(id)?.list || folder(originOf(id)) === originOf(id) ? Math.min(NAMED.all, names.size) : names.size), folder: folder(originOf(id)) }));
  // A search this short picks what the whole one picks in nearly all pictures; none at all picks by chance.
  const { price, folders } = layoutHeld(cards.sort((a, b) => Number(b.held) - Number(a.held)), lines, [], null, ROUGH);
  return price + WEIGHTS.height * folders[0].width;
}

/** The picture as the rest of the map reads it: its files, and what joins them. */
function graphOf(controller: LocalViewController, standsIn: ReadonlyMap<string, string>, files: ReadonlyMap<string, ExplorerNodePayload>, lines: readonly PairLine[], touched: ReadonlyMap<string, Set<string>>): BranchGraph {
  const nodes = [...standsIn].flatMap(([id, at]) => id === at ? [files.get(id)!] : []), shown = new Set(nodes.map(node => node.id));
  const links: LocalEdge[] = [], unshown: LocalEdge[] = [];
  for (const line of lines) {
    const from = originOf(line.from), to = originOf(line.to), edge: LocalEdge = { sourceId: to, targetId: from, direction: "inbound", kind: line.links[0].kind, gathered: line.links.length,
      standsFor: line.links.map(({ sourceSymbol, targetSymbol, referenceCount, kind }) => ({ sourceSymbol, targetSymbol, referenceCount, kind })) };
    if (!line.asked) unshown.push(edge);
    else if (shown.has(from) && shown.has(to)) links.push(edge);
  }
  return {
    subgraph: { center: controller.subject, nodes, links, inboundIds: new Set(), outboundIds: new Set() },
    columns: [], hiddenConnections: new Map(), relevantSymbols: new Map(touched), back: new Set(), rows: new Map(nodes.map(node => [node.id, []])),
    order: { columns: [], bands: [], lanes: new Map(), rows: new Map(), crossings: 0, edges: [] } as unknown as BranchGraph["order"],
    unshownConnections: unshown.length, unshownPairs: unshown
  };
}

/** How thoroughly a picture is laid out only to be priced against another: enough to tell them apart, in a small part of the time. */
const ROUGH = { starts: 2, turns: 0, straightened: 0 };

/** Close a sheet with everything opened from it, or open it; the sheets above it stay. */
export function toggled(open: ReadonlySet<string>, key: string): Set<string> {
  return open.has(key) ? new Set([...open].filter(each => !isUnder(each, key))) : new Set([...open, key]);
}

/** How wide one line of a road is: as asked, or less in a picture whose busiest road would then be wider than the room it can have. */
const WIDEST = 168;
/** The width that a line of this picture has. */
export function roadWidthOf(busiest: number, asked: number): number {
  return Math.min(asked, WIDEST / Math.max(1, busiest));
}
/** How many lines the busiest road can have. What joins only one other thing stands beside it, and needs no road there. */
export function busiestOf(lines: readonly PairLine[], folderOf: (file: string) => string): number {
  const drawn = lines.filter(({ asked }) => asked), joins = new Map<string, number>(), roads = new Map<string, Set<string>>();
  for (const { from, to } of drawn) for (const id of [from, to]) joins.set(id, (joins.get(id) ?? 0) + 1);
  // A list of a folder's files stands in that folder.
  const chain = (id: string, link: PairLine["links"][number]): string[] => { const of = originOf(id), folder = of === end(link.source) || of === end(link.target) ? folderOf(of) : of; return folder.split("/").map((_, index, all) => all.slice(0, index + 1).join("/")); };
  for (const { from, to, links } of drawn) {
    if (joins.get(from)! < 2 || joins.get(to)! < 2) continue;
    const road = JSON.stringify(roadEnds(from, to, new Map([[from, chain(from, links[0])], [to, chain(to, links[0])]]))), all = roads.get(road) ?? roads.set(road, new Set()).get(road)!;
    // A line ends at a name of a card, or at a file of a list.
    for (const link of links) all.add(JSON.stringify([from, from === end(link.target) ? link.targetSymbol : end(link.target), to, to === end(link.source) ? link.sourceSymbol : end(link.source)]));
  }
  return Math.max(0, ...[...roads.values()].map(all => all.size));
}

/** Draw the lines of the picture as it stands on this frame, and light what the attended line reaches. */
export function drawPicture(controller: LocalViewController, stage: BranchStage): void {
  const { things, pose, root } = stage;
  if (!things || !pose) return;
  facePicture(things, isMirrored(effectiveReads(controller.options.state)));
  const files = controller.options.nodesById, bare = (id: string): string => files.get(id)?.name ?? (id.split("/").pop() || controller.rootLabel);
  const name = (id: string): string => { const folder = things.apart.get(id); return folder === undefined ? bare(id) : `${folder === "/" ? "" : folder}/${bare(id)}`; };
  // What passes under a pointer that lies still while the picture moves is not pointed at.
  const pointed = controller.attention && things.places.has(controller.attention.thing) && (!stage.move || controller.attention.thing === stage.move.by) ? controller.attention : null;
  // A folder's line whose file or folder stands on its own is about that one, wherever it stands.
  const stands = pointed?.key != null && !files.has(originOf(pointed.thing)) && !things.sheets.has(pointed.thing) && things.places.has(pointed.key);
  const attention = stands ? { thing: pointed.key!, key: null } : pointed;
  // The name held in an open sheet is tied to where the same name stands here.
  const followed = attention !== null ? controller.followedAt(attention) : null, alike = followed ? threadsHere(followed, attention!, things) : [];
  const reached = drawThingWires({
    runtime: controller.runtime, picture: things, items: inParts(pose.items, things.columns), standing: inParts(stage.move?.to.items ?? pose.items, things.columns), offset: { left: root.offsetLeft, top: root.offsetTop },
    size: { width: pose.pictureWidth, height: pose.pictureHeight }, attention, everything: controller.showsEverything, held: controller.heldLine, moving: stage.move !== null, roads: controller.options.state.tuning.localMap.roads, roadWidth: roadWidthOf(things.busiest, controller.options.state.tuning.localMap.roadWidth), lit: controller.litLines, alike, mirrorAxis: things.mirrored ? root.offsetLeft : null,
    presence: id => { const opacity = stage.wrappers.get(id)?.style.opacity; return opacity ? Number(opacity) : 1; },
    answer: carries => ({ words: wireWords(carries, name), carries: [...carries], names: new Map(carries.flatMap(edge => [[edge.sourceId, name(edge.sourceId)], [edge.targetId, name(edge.targetId)]] as const)) })
  });
  if (stands) reached.things.add(pointed.thing);
  // The names of the same file that use the one pointed at, or that it uses, are lit beside it.
  const own = attention?.key != null && !stage.move && !things.sheets.has(attention.thing) ? files.get(originOf(attention.thing)) : undefined;
  if (own) for (const { sourceSymbol, targetSymbol } of buildSelfLoopEdges(own)) {
    const ends = [sourceSymbol, targetSymbol].map(symbol => things.nameAt(attention!.thing, own.id, symbol, false));
    if (ends.includes(attention!.key) && ends[0] !== ends[1]) for (const key of ends) if (key !== null) reached.names.push({ thing: attention!.thing, key });
  }
  // Pointing at a sheet's own line changes nothing beyond the sheet. What was opened, and what it came out of, never steps back.
  const lights = attention !== null && (!things.sheets.has(attention.thing) || alike.length > 0) && reached.things.size > 1;
  root.classList.toggle("things--attended", lights);
  const opened = new Set([...things.out].flatMap(([id, from]) => [id, from.thing]));
  for (const [id, wrapper] of stage.wrappers) wrapper.classList.toggle("thing--reached", lights && (reached.things.has(id) || opened.has(id)));
  for (const { directory, holds } of things.folders) stage.boxes.get(folderKey(directory))?.classList.toggle("thing--reached", lights && holds.some(id => reached.things.has(id) || opened.has(id)));
  const lit = new Set(reached.names.flatMap(({ thing, key }) => stage.wrappers.get(thing)?.querySelector(`[data-key="${CSS.escape(key)}"]`) ?? []));
  for (const element of root.querySelectorAll(".thing-lit")) if (!lit.has(element)) element.classList.remove("thing-lit");
  for (const element of lit) element.classList.add("thing-lit");
  controller.markHeld();
  fillPins(controller.runtime.container, pinsAt(stage, reached.ends));
}

/** The pins that lines end at, by the ends the drawing named. */
function pinsAt(stage: BranchStage, ends: ReadonlySet<string>): Set<Element> {
  return new Set([...ends].flatMap(end => {
    const [thing, name, side] = JSON.parse(end) as [string, string | null, string], wrapper = stage.wrappers.get(thing);
    return wrapper?.querySelector(name === null ? `.symbol-anchor.hub.${side}` : `[data-key="${CSS.escape(name)}"] > .symbol-anchor.${side}`) ?? [];
  }));
}

/** Lead the eye back to a thing that is already open, instead of opening it a second time. */
export function flashThing(controller: LocalViewController, id: string): void {
  const card = controller.stageWrapper(id)?.firstElementChild;
  if (card) flashLine(controller, card);
}

/** Bring a card, or one line of one, into view by the least slide, and light it for a moment. */
export function flashLine(controller: LocalViewController, element: Element): void {
  const box = element.getBoundingClientRect(), { room } = screenOf(controller), things = controller.stage?.things, stood = !!things?.camera && sameView(things.camera, controller.mapTransform);
  const slide = (low: number, high: number, near: number, size: number): number => low < near ? near - low : high > near + size && high - low < size ? near + size - high : 0;
  controller.panBy(slide(box.left, box.right, room.left, room.width), slide(box.top, box.bottom, room.top, room.height));
  // The slide is the map's own, not the person's: the way back from here still leads to what stood before.
  if (stood) things.camera = { ...controller.mapTransform };
  element.animate([{ filter: "none" }, { filter: "brightness(1.9)" }, { filter: "none" }], { duration: 900, easing: "ease-out" });
}
