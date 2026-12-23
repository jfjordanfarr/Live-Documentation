/**
 * Draws the 2D map once something is held: the held files, what they touch beside them, and the sheets of the names that
 * are open. It builds and measures the cards, asks `things.ts` where they stand, and moves the picture there with the
 * pressed name under the pointer, using the same stage, move and wires layer as the folder pictures.
 */

import type { ExplorerGraphPayload, ExplorerLinkPayload, ExplorerNodePayload } from "../../../shared/types";
import { unsupportedReason } from "../../panels/sources-facts";
import { disambiguateHopContexts } from "../../search/path-hops";
import { askedByPins, getVisibleConnections, INTERNAL_SYMBOL, retainFile, type PinSet } from "../pin-state";
import { normalizeSymbolIdentifier } from "../symbolAnchors";
import type { Pose, PosedItem } from "./branch-motion";
import { applyPose, quietStage, startMove, unconnectedOf, type BranchStage } from "./branch-renderer";
import { directoryIndex, type BranchGraph } from "./branches";
import { fillPins } from "./connections";
import type { LocalViewController } from "./controller";
import { parentDirectory } from "./directory-bands";
import { effectiveReads, isMirrored } from "./reading-direction";
import { isUnder, sheetFile, sheetKey, sheetOf, sheetSymbol, type Sheet } from "./sheets";
import { buildSelfLoopEdges } from "./subgraph-builder";
import { createFileThing, createFolderThing, createSheet, fitColumns, REST, type FolderEntry } from "./thing-card";
import { drawThingWires } from "./thing-wires";
import { ABOVE, firstView, foldersOut, gather, inView, placesNear, READ_SCALE, roomFor, standThings, stepBack, type Band, type CameOut, type Place, type Pressed, type Room, type Standing, type View } from "./things";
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

/** What a press landed on: a thing, the line of it pressed, and the point pressed, on the screen and from the line's own corner in the map's units. */
export interface Press {
  thing: string;
  key: string | null;
  control: string;
  left: number;
  top: number;
  across: number;
  down: number;
  /** The pin or other control pressed: where its middle stands on the screen, and how far in from its card's upper right corner, in the map's units. */
  pin?: { x: number; y: number; in: number; down: number };
}

/** The picture as it stands, in the map's own lasting coordinates; the page's are these from `origin`. */
export interface ThingsPicture {
  places: Map<string, Place>;
  origin: { left: number; top: number };
  lines: PairLine[];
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
  /** Whether a reference is only maybe one of those held: a name of its file is pinned, and the scan cannot say which name it belongs to. */
  isMaybe(link: ExplorerLinkPayload): boolean;
  camera: MapTransform | null;
  /** Whether this is the first view of a place, in which nothing has been pressed. */
  first: boolean;
  /** The camera a person who opens this picture arrives at, in the window as it is now. */
  arrival(): MapTransform;
  /** Whether the picture is drawn reflected. Every box here is in the layout's own across, so a reflected card's lines are measured from its other edge. */
  mirrored: boolean;
  /** What is asked for: what is held, and what is open. */
  asks: string;
  /** Each change and what stood before it, so that the same press again, or Back, puts everything back. */
  trail: Array<{ press: string | null; asks: string; view: View; places: Map<string, Place> }>;
}

const end = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;
/** How many linked files a folder's card names before it names only those joined the most. */
const NAMED = { all: 9, most: 6 } as const;
/** The clear room kept inside the window, in screen pixels; less at the sides of a narrow one. */
const EDGE = 24;
/** How much of a high card is its beginning: its title, its author's words and about seven names. */
const BEGINNING = 260;
const beginning = (place: Place): Place => ({ ...place, height: Math.min(place.height, BEGINNING) });
/** How far a held card's pressed pin stands above its top edge. */
const PRESSED_PIN = 13;
/** How wide a card may be; a folder that shows all its files is the table of a whole folder, and may be wider. */
const WIDEST = 900, WIDEST_FOLDER = 1440, COLUMN = 180;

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
  const { root } = stage, { state } = controller.options, graph = controller.graph;
  const press = controller.takePress();
  quietStage(controller, stage);
  const old = stage.things, previousPose = stage.pose;
  if (!old) controller.forgetHover();
  const files = new Map(graph.nodes.map(node => [node.id, node])), fileOf = (id: string): ExplorerNodePayload | undefined => files.get(id);
  const held = heldFiles(controller);
  if (!held.length) return false;
  const include = (id: string): boolean => { const node = files.get(id); return !!node && controller.shouldIncludeNode(node); };
  const directoryOf = (id: string): string => parentDirectory(files.get(id)?.codeRelativePath ?? id);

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
  const opened = controller.openFolders;
  // What was opened, and the line it came out of: the one just pressed, else the one the last picture had it come out of.
  const cameFrom = new Map(old?.out), pressed = press === null ? null : press.key === ABOVE ? files.has(press.thing) ? directoryOf(press.thing) : parentDirectory(press.thing) : press.key;
  if (press && pressed !== null && opened.has(pressed) && !cameFrom.has(pressed)) cameFrom.set(pressed, { thing: press.thing, key: press.key! });
  const others = [...standsIn].flatMap(([id, at]) => id === at && !isHeld.has(id) ? [id] : []);
  const out = foldersOut(opened, [...held, ...others], new Set(folders.keys()), directoryOf, cameFrom);
  const sheets = new Map<string, Sheet>();
  for (const key of controller.openSheets) {
    const sheet = sheetOf(key, fileOf);
    if (!sheet || sheet.from !== sheetFile(key) && !sheets.has(sheet.from)) continue;
    sheets.set(key, sheet);
    out.set(key, { thing: sheet.from, key: sheets.has(sheet.from) ? key : sheetSymbol(key) });
  }

  /** A neighbour's touched names, in the order of the rows they join on the held card it stands beside, so that fewer lines cross. */
  const orderOf = (id: string): string[] | undefined => {
    const by = files.get(beside.get(id)?.of ?? "");
    if (!by || context.presentation(by).symbolOrder !== "layout") return undefined;
    const rows = by.publicSymbols ?? [], reach = new Map<string, number[]>();
    const note = (own: string | null, other: string | null): void => {
      if (own !== null) (reach.get(own) ?? reach.set(own, []).get(own)!).push(other === null ? -1 : other === INTERNAL_SYMBOL ? rows.length : rows.indexOf(other));
    };
    for (const { source, target, sourceName, targetName } of touches) {
      if (source === id && target === by.id) note(sourceName, targetName);
      else if (target === id && source === by.id) note(targetName, sourceName);
    }
    const mean = (all: readonly number[]): number => all.reduce((sum, each) => sum + each, 0) / all.length;
    return [...reach].map(([name, all]) => ({ name, at: name === INTERNAL_SYMBOL ? Infinity : mean(all) })).sort((a, b) => a.at === b.at ? 0 : a.at - b.at).map(({ name }) => name);
  };

  // What joins each two things, which is drawn from name to name. What nobody asked about is kept for the pointer and for Show connections.
  const isAsked = new Set(touching), lines = new Map<string, PairLine>();
  for (const link of graph.links) {
    const from = standsIn.get(end(link.target)), to = standsIn.get(end(link.source));
    if (from === undefined || to === undefined || from === to) continue;
    const key = JSON.stringify([from, to]), line = lines.get(key) ?? { from, to, links: [], count: 0, asked: false };
    lines.set(key, line);
    if (isAsked.has(link) && !line.asked) { line.asked = true; line.links = []; line.count = 0; }
    if (line.asked && !isAsked.has(link)) continue;
    line.links.push(link);
    line.count += referencesOf(link);
  }

  const screen = screenOf(controller), { frame, room } = screen;
  // No card is wider than the room at the smallest scale the picture takes by itself.
  const most = Math.floor(room.width / READ_SCALE), widest = Math.min(WIDEST, most), widestFolder = Math.min(WIDEST_FOLDER, most), columns = Math.floor(widestFolder / COLUMN);

  // Build or keep each thing's card.
  const contents = directoryContents(graph, controller);
  const weight = (id: string): number => (files.get(id)?.dependencies.length ?? 0) + (files.get(id)?.dependents.length ?? 0);
  const focus = focusedLine(root);
  const entering: HTMLElement[] = [], rebuilt = new Set<string>();
  const wanted = new Map<string, { kind: "file" | "folder" | "sheet"; signature: string; build: () => HTMLElement }>();
  const context = { ...controller.cardContext, registerAnchor: () => undefined };
  const alone = unconnectedOf(graph);
  const openNames = (file: string): Set<string> => new Set([...sheets.values()].filter(sheet => sheet.from === file).map(sheet => sheetSymbol(sheet.key)));
  /** The folder a card says beside its title, and whether it is open: out of this card, or whole where it stood beside what is held. */
  const aboveOf = (thing: string, folder: string): { open: boolean; press: () => void } => ({ open: out.has(folder) ? out.get(folder)!.thing === thing : opened.has(folder) && folders.has(folder), press: () => controller.toggleFolderAbove(thing, folder) });
  for (const [id, at] of standsIn) {
    if (id !== at) continue;
    const node = files.get(id)!, standsHeld = isHeld.has(id), names = touched.get(id) ?? new Set<string>(), open = openNames(id);
    const unconnected = aloneOn(node, alone.get(id));
    const above = aboveOf(id, directoryOf(id));
    const order = standsHeld ? undefined : orderOf(id);
    const presentation = context.presentation(node), about = standsHeld && state.showDescriptions !== false ? controller.aboutOf(node) : undefined;
    wanted.set(id, {
      kind: "file",
      signature: JSON.stringify([standsHeld, [...names].sort(), order, [...open], controller.quietShown.has(id), above.open, about, filtered.get(id), presentation.subject, presentation.filePinned, presentation.retained, presentation.showTests,
        presentation.testBacking.map(test => test.id), presentation.docBacking.length, presentation.symbolOrder, (node.publicSymbols ?? []).filter(symbol => presentation.isDirectlyPinned(symbol))]),
      build: () => createFileThing(context, node, { held: standsHeld, touched: names, order, open, alone: unconnected, about, filtered: filtered.get(id), above, toggleSheet: symbol => controller.toggleSheet(sheetKey(id, symbol)),
        quiet: { shown: controller.quietShown.has(id), toggle: () => controller.toggleQuiet(id) } })
    });
  }
  const directories = new Set([...folders.keys(), ...opened]);
  for (const directory of directories) {
    const linked = folders.get(directory) ?? new Set<string>(), whole = opened.has(directory), inside = contents.get(directory);
    // What is held is always named: its line is where it is let go.
    const mostLinked = new Set([...linked].sort((a, b) => Number(isHeld.has(b)) - Number(isHeld.has(a)) || weight(b) - weight(a) || (a < b ? -1 : 1)).slice(0, linked.size <= NAMED.all ? NAMED.all : NAMED.most));
    const members = whole ? new Set([...linked, ...inside?.files ?? []]) : linked;
    const bare = new Map<string, number>();
    for (const id of members) bare.set(files.get(id)!.name, (bare.get(files.get(id)!.name) ?? 0) + 1);
    const entries: FolderEntry[] = [
      ...(whole ? (inside?.subdirectories ?? []).map(path => ({ id: path, name: path.split("/").pop()!, path, kind: "directory", folder: true, said: true,
        touched: [...standsIn.keys()].some(file => file.startsWith(`${path}/`)), out: opened.has(path), holds: contents.get(path)?.files.length ?? 0 })) : []),
      ...[...members].map(id => {
        const node = files.get(id)!, twin = bare.get(node.name)! > 1, folder = directoryOf(id).split("/").pop();
        return { id, name: twin && folder ? `${folder}/${node.name}` : node.name, path: node.codeRelativePath, kind: kindOf(node), folder: false,
          said: whole || mostLinked.has(id), touched: linked.has(id), out: isHeld.has(id), holds: 0 };
      }).sort((a, b) => a.name.localeCompare(b.name))
    ];
    const name = directory === "" ? controller.rootLabel : directory.split("/").pop()!, gathered = folders.has(directory), above = aboveOf(directory, parentDirectory(directory));
    wanted.set(directory, {
      kind: "folder", signature: JSON.stringify([name, whole, gathered, above.open, columns, entries]),
      build: () => createFolderThing(context, { path: directory, name, whole, gathered, columns, above, entries, toggle: () => controller.toggleFolder(directory),
        press: entry => entry.folder ? controller.toggleFolder(entry.id) : entry.out ? controller.options.onCloseNode(entry.id) : controller.options.onPressPin(entry.id, "*") })
    });
  }
  for (const [key, sheet] of sheets) {
    const open = new Set([...sheets.values()].filter(each => each.from === key).map(each => each.key));
    const symbol = sheet.home.publicSymbolsExtended?.find(each => each.anchor === sheet.anchor && sheet.anchor !== undefined)?.name;
    const pinned = new Set(controller.pins.entries.filter(pin => pin.nodeId === sheet.home.id).map(pin => pin.symbol));
    const about = (symbol !== undefined ? controller.aboutOf(sheet.home, symbol) : undefined) ?? sheet.summary;
    wanted.set(key, { kind: "sheet", signature: JSON.stringify([about, [...open], [...pinned], sheet.many]),
      build: () => createSheet(sheet, about, { open, pinned, close: () => controller.toggleSheet(key), toggle: part => controller.toggleSheet(part), read: () => controller.readNode(sheet.home, symbol), toHome: () => controller.options.onPressPin(sheet.home.id, "*") }) });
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
    wrapper.classList.toggle("thing--held", isHeld.has(id) || out.has(id));
    delete wrapper.dataset.column;
    const cached = stage.cardCache.get(id), key = `${kind}\0${widest}\0${signature}`;
    if (cached?.kind !== "thing" || cached.signature !== key || cached.nodeRef !== files.get(id)) {
      wrapper.replaceChildren(build());
      stage.cardCache.set(id, { kind: "thing", signature: key, nodeRef: files.get(id), anchors: [] });
      rebuilt.add(id);
    }
    if (wrapper.parentElement !== root) root.append(wrapper);
  }
  const leaving: HTMLElement[] = [];
  for (const [id, wrapper] of stage.wrappers) if (!wanted.has(id)) { stage.wrappers.delete(id); stage.cardCache.delete(id); leaving.push(wrapper); }
  for (const [key, element] of stage.boxes) { stage.boxes.delete(key); leaving.push(element); }
  for (const map of [stage.shapes, stage.innerShapes, stage.corners, stage.labels, stage.disclosures, stage.closed]) map.clear();
  root.classList.add("branch-mode", "local-placed", "things");
  root.classList.remove("path-mode");
  Object.assign(root.style, { gridTemplateColumns: "", alignItems: "" });

  // Measure every card once at the width its content asks for, whatever the zoom does to its title meanwhile.
  root.classList.add("things--measuring");
  const sizes = new Map<string, { width: number; height: number }>(), names = new Map<string, Map<string, NameBox>>();
  for (const [id, { kind }] of wanted) Object.assign(stage.wrappers.get(id)!.style, { width: "max-content", maxWidth: `${kind === "folder" || controller.quietShown.has(id) ? widestFolder : widest}px`, height: "" });
  for (const id of rebuilt) fitColumns(stage.wrappers.get(id)!);
  for (const id of wanted.keys()) {
    const wrapper = stage.wrappers.get(id)!;
    sizes.set(id, { width: Math.ceil(wrapper.offsetWidth) + (rebuilt.has(id) ? 1 : 0), height: Math.ceil(wrapper.offsetHeight) });
    if (!rebuilt.has(id)) { const was = old?.places.get(id); if (was) sizes.set(id, { width: was.width, height: was.height }); }
    names.set(id, namesIn(wrapper, mirrored));
  }
  root.classList.remove("things--measuring");

  const nameAt: ThingsPicture["nameAt"] = (thing, file, symbol, uses) => {
    const here = names.get(thing);
    if (!here) return null;
    if (thing === file) { const name = nameHere(files.get(file), symbol) ?? (uses ? INTERNAL_SYMBOL : null); return name && here.has(name) ? name : null; }
    if (here.has(file)) return file;
    for (let up = directoryOf(file); up !== ""; up = parentDirectory(up)) if (here.has(up)) return up;
    return here.has(REST) ? REST : null;
  };
  const all = [...lines.values()];
  /** A file's card that no window this high shows whole. */
  const isHigh = (id: string): boolean => files.has(id) && sizes.get(id)!.height * READ_SCALE > room.height;
  const standing: Standing[] = [...wanted].map(([id, { kind }]) => {
    const size = sizes.get(id)!, from = out.get(id);
    if (from) {
      const line = names.get(from.thing)?.get(from.key);
      return { id, ...size, held: true, from: { thing: from.thing, below: files.has(from.thing), left: line?.left ?? 0, bottom: (line?.top ?? 0) + (line?.height ?? 0) } };
    }
    // A folder opened where it stood keeps its place while it grows, as what is held does.
    if (isHeld.has(id) || kind === "folder" && opened.has(id) && old?.places.has(id)) return { id, ...size, held: true };
    const by = beside.get(id) ?? { of: held[0], side: 1 as const };
    const ends = all.flatMap(line => line.from === id && line.to === by.of ? line.links.map(link => nameAt(by.of, end(link.source), link.sourceSymbol, true))
      : line.to === id && line.from === by.of ? line.links.map(link => nameAt(by.of, end(link.target), link.targetSymbol, false)) : []);
    const tops = ends.map(name => name === null ? 30 : names.get(by.of)?.get(name)?.top ?? 30);
    return { id, ...size, held: false, beside: { ...by, reach: tops.length ? tops.reduce((sum, top) => sum + top, 0) / tops.length : 0 } };
  });

  const { offsetLeft: padLeft, offsetTop: padTop } = root;
  // A reflected picture is reasoned about as laid out, on a screen reflected about the middle of the room.
  const middle = 2 * room.left + room.width;
  const viewOf = (camera: MapTransform, origin: ThingsPicture["origin"]): View =>
    ({ k: camera.k, dx: mirrored ? middle - frame.originX - camera.x - (padLeft + origin.left) * camera.k : frame.originX + camera.x + (padLeft - origin.left) * camera.k, dy: frame.originY + camera.y + (padTop - origin.top) * camera.k });
  const cameraOf = (view: View, origin: ThingsPicture["origin"], { frame, room } = screen): MapTransform =>
    ({ k: view.k, x: mirrored ? 2 * room.left + room.width - frame.originX - view.dx - (padLeft + origin.left) * view.k : view.dx - frame.originX - (padLeft - origin.left) * view.k, y: view.dy - frame.originY - (padTop - origin.top) * view.k });

  // Where everything stands. What the folder picture already drew starts from there, so the pressed card does not jump.
  const was = new Map<string, Place>(old?.places ?? []);
  if (!old && previousPose) for (const file of held) {
    const item = previousPose.items.get(file);
    if (item) was.set(file, { left: item.left, top: item.top, width: item.width, height: item.height, side: 1 });
  }
  const fromOrigin = old?.origin ?? { left: 0, top: 0 };
  const camera = { ...controller.mapTransform }, view = viewOf(camera, fromOrigin);
  let trail = old && old.camera && sameView(old.camera, camera) ? old.trail : [];
  const pressName = press ? JSON.stringify([press.thing, press.key, press.control]) : null;
  const asksNow = JSON.stringify([held, controller.pins.entries.map(pin => [pin.nodeId, pin.symbol]), [...opened], [...sheets.keys()], [...controller.quietShown]]);
  const last = trail.at(-1), undo = last && (pressName === null ? last.asks === asksNow && old!.asks !== asksNow : last.press === pressName) ? last : null;
  // Each thing opened since stands where it is in view with the line pressed held still; one opened from elsewhere, as if it had been pressed.
  const unopened = standing.filter(thing => thing.from && !was.has(thing.id)).map(thing => thing.id);
  const without = (rest: readonly string[], list = standing): Standing[] => list.filter(thing => !rest.includes(thing.id));
  let places = new Map(was);
  /** What of a thing is in view while something comes out of its line: all of it, or that line where its card is higher than the window. */
  const about = (thing: string, key: string | null): Place[] => {
    const place = places.get(thing), line = key !== null && isHigh(thing) ? names.get(thing)?.get(key) : undefined;
    return !place ? [] : [line ? { ...place, top: place.top + line.top, height: line.height } : place];
  };
  /** A thing and all it came out of, up to the file the way begins in. */
  const wayDown = (thing: string, key: string | null): Place[] => {
    const from = out.get(thing);
    return [...about(thing, key), ...from ? wayDown(from.thing, from.key) : []];
  };
  const brought = (id: string): boolean => isHeld.has(id) || out.has(id) || opened.has(id);
  /** What is under the hand, on the map and on the screen, were things to stand so. */
  const underHand = (places: ReadonlyMap<string, Place>): Pressed => {
    const { thing, key, left, top, across, down } = press!, place = places.get(thing)!, line = key !== null ? names.get(thing)?.get(key) : undefined;
    // A press on a line is held at the very letter pressed, whatever the scale does to it; a pin by itself, which stands as far
    // from its card's end however wide the card gets, level with its line, or at the card's corner.
    const pin = was.has(thing) || line ? press!.pin : undefined, screenX = pin?.x ?? left;
    const into = Math.min(across, line?.width ?? across);
    const inside = pin ? mirrored ? pin.in : place.width - pin.in : mirrored ? (line ? line.left + line.width : place.width - 14) - into : (line?.left ?? 14) + into;
    return { ...line || !pin ? { y: place.top + (line?.top ?? 12) + down, screenY: top } : { y: place.top + pin.down, screenY: pin.y }, x: place.left + inside, screenX: mirrored ? middle - screenX : screenX };
  };
  /** What of a thing that came out must be seen: all of it, or its beginning where it is a file's card higher than the window. */
  const toShow = (id: string, at: Place): Place => isHigh(id) ? beginning(at) : at;
  /** The view after a press, were things to stand so, and whether the pressed name leaves the hand in it. */
  const viewAfter = (places: ReadonlyMap<string, Place>): { goal: View; moved: boolean } => {
    const { thing } = press!, place = places.get(thing)!, point = underHand(places);
    const fresh = [...places.keys()].filter(id => !was.has(id)), grew = place.height !== was.get(thing)?.height;
    const came = [...fresh.filter(brought), ...[...opened].filter(id => id !== thing && old?.places.has(id) && !old.opened.has(id))];
    // A pin pressed on a path leaves it for a picture that is new as a whole: of that, only the pressed card must be seen.
    // A line pressed is in view already, under the hand; the rest of its card need not be.
    const must = !previousPose ? press!.key === null ? [place] : [] : came.length ? came.flatMap(id => { const at = places.get(id); return at ? [toShow(id, at)] : []; }) : press!.key === null && (fresh.length || grew) ? [old ? beginning(place) : toShow(thing, place)] : [];
    const goal = stepBack(view, point, must, fresh.some(id => !out.has(id)) ? nearestFirst(thing, places, out, all, held) : [], wayDown(thing, press!.key), room);
    return { goal, moved: Math.hypot(point.x * goal.k + goal.dx - point.screenX, point.y * goal.k + goal.dy - point.screenY) > 4 };
  };
  // A new picture is entered at the file that was just held, as from a folder on a path; else at the one the address names.
  const heldSince = controller.heldBefore ? held.filter(id => !controller.heldBefore!.has(id)) : [], entry = heldSince.length === 1 ? heldSince[0] : controller.subject?.id;
  const heldNow = (): Place[] => [...held].sort((a, b) => Number(b === entry) - Number(a === entry)).flatMap(id => places.get(id) ?? []);
  const standAll = (band?: Band): void => {
    places = new Map(was);
    if (!was.size && held.length > 1) {
      // Opened from a link: hold each file in the order it was held, as the person who sent it did.
      places = new Map<string, Place>();
      for (let count = 1; count <= held.length; count++) {
        const files = new Set(held.slice(0, count));
        places = standThings(without(unopened).filter(thing => thing.held ? files.has(thing.id)
          : !thing.beside || files.has(thing.beside.of) || !isHeld.has(thing.beside.of) && count === held.length), places, null);
      }
    } else if (unopened.length !== 1 || !press) {
      const pressedIn = press && was.has(press.thing) ? press.thing : null, things = without(unopened), first = standThings(things, places, pressedIn, { band });
      const came = things.filter(thing => thing.held && !thing.from && !was.has(thing.id));
      if (pressedIn !== null && came.length === 1) {
        // A file held from a folder's line may stand on any side of the folder or of what is held already. Of those places, the
        // one that leaves the pressed line under the hand and the file in view; of these, the one that shows more, larger.
        const [{ id }] = came, point = underHand(places);
        const near = placesNear(came[0], [pressedIn, ...things.flatMap(thing => thing.held ? [thing.id] : [])], places).filter(at => roomFor(point, [toShow(id, at)], [], room).still >= READ_SCALE);
        const stood = [first, standThings(things, places, null, { band }), ...near.map(at => standThings(things, places, pressedIn, { at, band }))];
        const worth = stood.map((way, index) => {
          const { goal, moved } = viewAfter(way), isSeen = (each: string): boolean => inView(toShow(each, way.get(each)!), goal, room), brought = [...way.keys()].filter(each => !was.has(each));
          return (moved ? 0 : 3) + (isSeen(id) ? 2 : 0) + brought.filter(isSeen).length / brought.length + goal.k + (index < 2 ? 0.1 : 0);
        });
        places = stood[worth.indexOf(Math.max(...worth))];
      } else places = first;
    }
    unopened.forEach((id, index) => {
      const from = standing.find(thing => thing.id === id)!.from!, parent = places.get(from.thing);
      const now = previousPose ? view : firstView([...places.values()], heldNow(), room);
      const at = parent && { x: parent.left + from.left, y: parent.top + from.bottom };
      const point = at && { ...at, screenX: at.x * now.k + now.dx, screenY: at.y * now.k + now.dy };
      places = standThings(without(unopened.slice(index + 1)), places, press && was.has(press.thing) ? press.thing : null,
        { band, seen: box => point && parent ? roomFor(point, [...about(from.thing, out.get(id)!.key), box], wayDown(from.thing, out.get(id)!.key), room) : { still: Infinity, risen: Infinity, slid: Infinity } });
    });
  };
  standAll();
  if (press && previousPose && !undo && was.has(press.thing) && [...places.keys()].some(id => !was.has(id))) {
    // What came moves up or down, and closer, as far as the part of the map that will be on the screen has room for it.
    const { k, dx, dy } = viewAfter(places).goal;
    standAll({ left: (room.left - dx) / k, top: (room.top - dy) / k, right: (room.left + room.width - dx) / k, bottom: (room.top + room.height - dy) / k });
  }
  if (undo) for (const [id, place] of undo.places) { const now = places.get(id); if (now) places.set(id, { ...place, width: now.width, height: now.height }); }

  const origin = { left: Math.min(...[...places.values()].map(place => place.left)), top: Math.min(...[...places.values()].map(place => place.top)) };
  const items = new Map<string, PosedItem>([...places].map(([id, place]) => [id, { id, host: "", left: place.left - origin.left, top: place.top - origin.top, width: place.width, height: place.height, ...(isHeld.has(id) ? { above: PRESSED_PIN } : {}) }]));
  const pose: Pose = { items, boxes: new Map(), pictureWidth: Math.max(...[...items.values()].map(item => item.left + item.width)), pictureHeight: Math.max(...[...items.values()].map(item => item.top + item.height)) };

  // The camera: the pressed name stays under the pointer while the view steps back only as far as what came out needs.
  const boxes = [...places.values()];
  let goal: View;
  if (undo) goal = undo.view;
  // A press on another picture's card, a path's, brings this one about round the same card under the same pointer.
  else if (press && places.has(press.thing)) goal = viewAfter(places).goal;
  else if (!previousPose) goal = firstView(boxes, heldNow(), room);
  else {
    // Held from outside the map: slide, or step back, the least that shows it. The pointer is on nothing here.
    // Where not all of it fits, the file the person asked for last is what must be seen, whether or not it stood here before.
    const came = [...places.keys()].filter(id => brought(id) && (!was.has(id) || isHeld.has(id) && !old?.held.has(id))).sort((a, b) => held.indexOf(b) - held.indexOf(a)), must = came.map(id => toShow(id, places.get(id)!));
    goal = stepBack(view, null, must, must.length ? nearestFirst(came[0], places, out, all, held) : [], [], room);
  }
  trail = undo ? trail.slice(0, -1) : old && (pressName !== null || old.asks !== asksNow) ? [...trail, { press: pressName, asks: old.asks, view, places: old.places }].slice(-40) : trail;
  const goalCamera = cameraOf(goal, origin);

  const things: ThingsPicture = { places, origin, lines: all, names, sheets, out, opened: new Set(opened), nameAt, apart: disambiguateHopContexts([...standsIn.keys()]), held: isHeld, isMaybe: link => asks(link) === "maybe", camera: goalCamera, first: !previousPose && !press, mirrored, asks: asksNow, trail,
    arrival: () => { const now = screenOf(controller); return cameraOf(firstView(boxes, heldNow(), now.room), origin, now); } };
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
  // What is closed from the keyboard gives the focus back to the line it came out of.
  for (let from = focus && old?.out.get(focus.thing); focus && from && !stage.wrappers.has(focus.thing); from = old?.out.get(focus.thing)) Object.assign(focus, from, { button: "thing-opens" });
  if (focus) {
    const thing = stage.wrappers.get(focus.thing), line = focus.key === null ? thing : thing?.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus.key)}"]`);
    const same = focus.button ? line?.querySelector<HTMLElement>(`.${CSS.escape(focus.button)}`) : null;
    (same ?? line?.querySelector<HTMLElement>(focus.key === null ? "button" : ".symbol-label") ?? line)?.focus({ preventScroll: true });
  }

  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const moveMs = reduced || !previousPose ? 0 : Math.max(0, state.tuning.localMap.moveMs);
  if (!previousPose || !moveMs) {
    for (const element of leaving) element.remove();
    applyPose(stage, pose, 0);
    stage.pose = pose;
    controller.placeCamera(goalCamera);
    controller.drawConnections();
    return true;
  }
  // The page's coordinates begin at the picture's own corner: shift the old picture and the camera together, unseen.
  const dx = fromOrigin.left - origin.left, dy = fromOrigin.top - origin.top;
  const from: Pose = { ...previousPose, boxes: new Map(), items: new Map([...previousPose.items].map(([id, item]) => [id, { ...item, host: "", left: item.left + dx, top: item.top + dy }])) };
  const startCamera = cameraOf(view, origin), parts: Part[] = [];
  for (const [id, item] of items) {
    const before = from.items.get(id), wrapper = stage.wrappers.get(id)!;
    if (before) {
      const grew = item.width - before.width, inward = places.get(id)!.side < 0, leftward = inward !== mirrored;
      parts.push(...uncovering(wrapper, before, item, leftward), ...slidingNames(wrapper, boxesBefore.get(id), names.get(id)!, leftward ? grew : 0, mirrored ? grew : null));
      before.width = item.width;
      if (inward) before.left -= grew;
      continue;
    }
    const came = out.get(id), source = from.items.get(came?.thing ?? press?.thing ?? beside.get(id)?.of ?? "") ?? items.get(came?.thing ?? "");
    const line = source && names.get(source.id)?.get(came?.key ?? press?.key ?? "");
    if (source) from.items.set(id, { ...item, left: source.left + (line?.left ?? Math.max(0, (source.width - item.width) / 2)), top: source.top + (line?.top ?? 0) });
  }
  for (const element of leaving) element.style.pointerEvents = "none";
  const by = press && items.has(press.thing) ? press.thing : held.find(id => from.items.has(id)) ?? "";
  // What leaves stands in the shifted coordinates too.
  for (const element of leaving) if (element.classList.contains("thing")) Object.assign(element.style, { left: `${parseFloat(element.style.left || "0") + dx}px`, top: `${parseFloat(element.style.top || "0") + dy}px` });
    else element.style.translate = `${dx}px ${dy}px`;
  controller.placeCamera(startCamera);
  startMove(controller, stage, from, pose, moveMs, { to: pose, bandPadding: 0, leaving, entering, rows: [], parts, frame: 0, held: null, by, camera: { from: startCamera, to: goalCamera } });
  return true;
}

const sameView = (a: MapTransform, b: MapTransform): boolean => Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.k - b.k) < 1e-4;

/** The way back from what was pressed, then the other held things, then what it touches, then the rest. */
function nearestFirst(thing: string, places: ReadonlyMap<string, Place>, out: ReadonlyMap<string, CameOut>, lines: readonly PairLine[], held: readonly string[]): Place[] {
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
  for (const title of wrapper.querySelectorAll<HTMLElement>(":is(.node-title, .thing-head) > :is(.local-file-name, .node-path, .thing-name, .thing-home)")) slide(title, moved, 0);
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
  return card ? card.dataset.id ?? card.dataset.sheet ?? card.dataset.directory ?? null : null;
}

/** The picture as the rest of the map reads it: its files, and what joins them. */
function graphOf(controller: LocalViewController, standsIn: ReadonlyMap<string, string>, files: ReadonlyMap<string, ExplorerNodePayload>, lines: readonly PairLine[], touched: ReadonlyMap<string, Set<string>>): BranchGraph {
  const nodes = [...standsIn].flatMap(([id, at]) => id === at ? [files.get(id)!] : []), shown = new Set(nodes.map(node => node.id));
  const links: LocalEdge[] = [], unshown: LocalEdge[] = [];
  for (const line of lines) {
    const edge: LocalEdge = { sourceId: line.to, targetId: line.from, direction: "inbound", kind: line.links[0].kind, gathered: line.links.length,
      standsFor: line.links.map(({ sourceSymbol, targetSymbol, referenceCount, kind }) => ({ sourceSymbol, targetSymbol, referenceCount, kind })) };
    if (!line.asked) unshown.push(edge);
    else if (shown.has(line.from) && shown.has(line.to)) links.push(edge);
  }
  return {
    subgraph: { center: controller.subject, nodes, links, inboundIds: new Set(), outboundIds: new Set() },
    columns: [], hiddenConnections: new Map(), relevantSymbols: new Map(touched), back: new Set(), rows: new Map(nodes.map(node => [node.id, []])),
    order: { columns: [], bands: [], lanes: new Map(), rows: new Map(), crossings: 0, edges: [] } as unknown as BranchGraph["order"],
    unshownConnections: unshown.length, unshownPairs: unshown
  };
}

/** Close a sheet with everything opened from it, or open it; the sheets above it stay. */
export function toggled(open: ReadonlySet<string>, key: string): Set<string> {
  return open.has(key) ? new Set([...open].filter(each => !isUnder(each, key))) : new Set([...open, key]);
}

/** Draw the lines of the picture as it stands on this frame, and light what the attended line reaches. */
export function drawPicture(controller: LocalViewController, stage: BranchStage): void {
  const { things, pose, root } = stage;
  if (!things || !pose) return;
  facePicture(things, isMirrored(effectiveReads(controller.options.state)));
  const files = controller.options.nodesById, bare = (id: string): string => files.get(id)?.name ?? (id.split("/").pop() || controller.rootLabel);
  const name = (id: string): string => { const folder = things.apart.get(id); return folder === undefined ? bare(id) : `${folder === "/" ? "" : folder}/${bare(id)}`; };
  const pointed = controller.attention && things.places.has(controller.attention.thing) ? controller.attention : null;
  // A folder's line whose file or folder stands on its own is about that one, wherever it stands.
  const stands = pointed?.key != null && !files.has(pointed.thing) && !things.sheets.has(pointed.thing) && things.places.has(pointed.key);
  const attention = stands ? { thing: pointed.key!, key: null } : pointed;
  const reached = drawThingWires({
    runtime: controller.runtime, picture: things, items: pose.items, standing: stage.move?.to.items ?? pose.items, offset: { left: root.offsetLeft, top: root.offsetTop },
    size: { width: pose.pictureWidth, height: pose.pictureHeight }, attention, everything: controller.showsEverything, held: controller.heldLine, moving: stage.move !== null, mirrorAxis: things.mirrored ? root.offsetLeft : null,
    presence: id => { const opacity = stage.wrappers.get(id)?.style.opacity; return opacity ? Number(opacity) : 1; },
    answer: carries => ({ words: wireWords(carries, name), carries: [...carries], names: new Map(carries.flatMap(edge => [[edge.sourceId, name(edge.sourceId)], [edge.targetId, name(edge.targetId)]] as const)) })
  });
  if (stands) reached.things.add(pointed.thing);
  // The names of the same file that use the one pointed at, or that it uses, are lit beside it.
  const own = attention?.key != null && !stage.move && !things.sheets.has(attention.thing) ? files.get(attention.thing) : undefined;
  if (own) for (const { sourceSymbol, targetSymbol } of buildSelfLoopEdges(own)) {
    const ends = [sourceSymbol, targetSymbol].map(symbol => things.nameAt(own.id, own.id, symbol, false));
    if (ends.includes(attention!.key) && ends[0] !== ends[1]) for (const key of ends) if (key !== null) reached.names.push({ thing: own.id, key });
  }
  // Pointing at a sheet's own line changes nothing beyond the sheet. What was opened, and what it came out of, never steps back.
  const lights = attention !== null && !things.sheets.has(attention.thing) && reached.things.size > 1;
  root.classList.toggle("things--attended", lights);
  const opened = new Set([...things.out].flatMap(([id, from]) => [id, from.thing]));
  for (const [id, wrapper] of stage.wrappers) wrapper.classList.toggle("thing--reached", lights && (reached.things.has(id) || opened.has(id)));
  const lit = new Set(reached.names.flatMap(({ thing, key }) => stage.wrappers.get(thing)?.querySelector(`[data-key="${CSS.escape(key)}"]`) ?? []));
  for (const element of root.querySelectorAll(".thing-lit")) if (!lit.has(element)) element.classList.remove("thing-lit");
  for (const element of lit) element.classList.add("thing-lit");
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
