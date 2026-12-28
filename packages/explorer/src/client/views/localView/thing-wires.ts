/**
 * Draws what joins the things of a held picture: a line for each two names that are joined, from the pin at the right of
 * the one that offers to the pin at the left of the one that uses. Nothing is drawn that does not begin and end at a
 * name, at Internals, or at the title of a file that is used as a whole. A name that is pointed at lights its own lines.
 * What was opened is tied to the line it came out of.
 *
 * Every place comes from the picture's pose, so a moving frame reads nothing from the page.
 */

import { isMissing } from "../../missing-files";
import type { PosedItem } from "./branch-motion";
import { attendWire, elementFor, gradientFor, layerOf, placeOverlay } from "./connections";
import { layRoads, roadShape, trackOf, type Laid, type RoadLine, type Track } from "./line-roads";
import { drawWay, findWay, isClear, roomBetween, type Port, type Room, type Way } from "./line-ways";
import { returningReferences } from "./returning-connections";
import type { LocalViewRuntime } from "./runtime";
import type { NameBox, PairLine, ThingsPicture } from "./thing-renderer";
import { originOf } from "./twins";
import type { LocalEdge } from "./types";
import type { WireAnswer } from "./wire-answers";
import { referencesOf } from "./wire-gathering";

/** What is pointed at or has the keyboard: a thing, and the line of it. */
export interface Attention { thing: string; key: string | null }

/** Everything a drawing needs; nothing here is read from the page. */
export interface ThingWires {
  runtime: LocalViewRuntime;
  picture: ThingsPicture;
  /** Where each thing stands on this frame, in the picture's coordinates. */
  items: ReadonlyMap<string, PosedItem>;
  /** Where each thing will stand once the picture is still, which is what a line's way round the cards is chosen from. */
  standing: ReadonlyMap<string, PosedItem>;
  /** The picture's corner in its layer. */
  offset: { left: number; top: number };
  size: { width: number; height: number };
  attention: Attention | null;
  /** Whether the lines nobody asked for are drawn too (Show connections). */
  everything: boolean;
  /** The line whose words a press pinned: it stays drawn as it was pressed while they stand. */
  held: string | null;
  moving: boolean;
  /** What a pixel of road costs; at 0 every line goes its own way. */
  roads: number;
  /** How wide one line of a road is. */
  roadWidth: number;
  /** The lines a panel holds lit, by their keys; null where it holds none. */
  lit: ReadonlySet<string> | null;
  /** The places here where the name followed stands, each tied to the one before it. */
  alike: ReadonlyArray<readonly [Attention, Attention]>;
  mirrorAxis: number | null;
  /** How present a thing is while it fades in, from 0 to 1. */
  presence(thing: string): number;
  /** What a line says when it is pointed at. */
  answer(carries: readonly LocalEdge[]): WireAnswer | null;
}

/** How far inside its card's edge a line meets its pin, and how far down its card that of the file as a whole. */
const PIN = 9, TITLE = 20;
const SVG = "http://www.w3.org/2000/svg";

/** What has been worked out for a still picture: each line's way, and which references lead back. */
interface Worked { roads: Map<string, Map<string, Laid>>; ways: Map<string, Way | null>; rooms: Map<string, Room | undefined>; back: Map<boolean, ReadonlySet<PairLine["links"][number]>> }
const workedOut = new WeakMap<ReadonlyMap<string, PosedItem>, Worked>();
const workOf = (standing: ReadonlyMap<string, PosedItem>): Worked => {
  const kept = workedOut.get(standing);
  if (kept) return kept;
  const made: Worked = { roads: new Map(), ways: new Map(), rooms: new Map(), back: new Map() };
  workedOut.set(standing, made);
  return made;
};

/** A line's way between two ports of a still picture; null where one plain curve is clear. */
function wayOf(line: Pick<PairLine, "from" | "to">, from: Port, to: Port, picture: ThingsPicture, standing: ReadonlyMap<string, PosedItem>): Way | null {
  const { ways, rooms } = workOf(standing), key = [from.x, from.y, from.edge, to.x, to.y, to.edge].join();
  let way = ways.get(key);
  if (way === undefined) {
    const pair = JSON.stringify([line.from, line.to]), thingOf = (id: string): string => id.split(COLUMN)[0];
    if (!rooms.has(pair)) rooms.set(pair, roomBetween(line.from, line.to, picture.folders, picture.origin, standing, thingOf));
    const room = rooms.get(pair), own = [...standing.keys()].filter(id => [line.from, line.to].includes(thingOf(id)));
    // Where the folder leaves no way inside it, a line passes between two cards that stand close, and only then round the cards alone.
    way = isClear(from, to, own, standing, room) ? null : ((room && (findWay(from, to, standing, room) ?? findWay(from, to, standing, { ...room, narrow: true }))) ?? findWay(from, to, standing))?.way ?? null;
    ways.set(key, way);
  }
  return way;
}

const roomOf = (line: Pick<PairLine, "from" | "to">, picture: ThingsPicture, standing: ReadonlyMap<string, PosedItem>): Room | undefined => {
  const { rooms } = workOf(standing), pair = JSON.stringify([line.from, line.to]);
  if (!rooms.has(pair)) rooms.set(pair, roomBetween(line.from, line.to, picture.folders, picture.origin, standing, id => id.split(COLUMN)[0]));
  return rooms.get(pair);
};
/** The room between two roads that pass one another, and how wide a line on a road turns. */
const APART = 10, BEND = 30;
/** From which folder a road that joins two things runs to which: the outermost that holds the one and not the other, or the thing itself where there is none. */
export function roadEnds(from: string, to: string, chainOf: ReadonlyMap<string, readonly string[]>): [string, string] {
  const outer = (id: string, other: string): string => chainOf.get(id)?.find(folder => !chainOf.get(other)?.includes(folder)) ?? id;
  return [outer(from, to), outer(to, from)];
}
/** So many lines from one folder to another, and so far on the average in the map's own units, are worth a road. */
const MANY = 4, FAR = 900;

/** The ways of all lines that are drawn at rest, laid out together; and of those a pointer brings, beside them. */
function roadsOf(some: ReadonlyArray<{ line: PairLine; thread: Thread; back: boolean }>, picture: ThingsPicture, standing: ReadonlyMap<string, PosedItem>, name: string, price: number, width: number): Map<string, Laid> {
  const { roads } = workOf(standing), kept = roads.get(name);
  if (kept) return kept;
  // A road runs from one folder to another: from the outermost that holds the one end and not the other, to the same at the other end. So all that is on it does have something in common.
  const chainOf = new Map<string, string[]>();
  for (const { directory, holds } of picture.folders) for (const id of holds) (chainOf.get(id) ?? chainOf.set(id, []).get(id)!).push(directory);
  const groups = new Map<string, { far: number; lines: RoadLine[] }>();
  for (const { line, thread, back } of some) {
    const a = standing.get(line.from), b = standing.get(line.to);
    if (!a || !b) continue;
    const [near, far] = roadEnds(line.from, line.to, chainOf), road = JSON.stringify([near, back ? "back" : "", line.asked && thread.links.every(link => picture.isMaybe(link)) ? "maybe" : "", far]);
    const from = pinAt(a, picture.names.get(line.from)?.get(thread.a ?? ""), "right", thread.a === null).port, to = pinAt(b, picture.names.get(line.to)?.get(thread.b ?? ""), "left", thread.b === null).port, group = groups.get(road) ?? groups.set(road, { far: 0, lines: [] }).get(road)!;
    group.far += Math.abs(from.x - to.x) + Math.abs(from.y - to.y);
    group.lines.push({ id: thread.key, road, from, to, room: roomOf(line, picture, standing), ownItems: [...standing.keys()].filter(id => [line.from, line.to].includes(id.split(COLUMN)[0])) });
  }
  // Near by, or for a few, a line of its own is easier to follow than a road.
  const lines = [...groups.values()].filter(({ far, lines }) => lines.length >= MANY && far / lines.length >= FAR).flatMap(({ lines }) => lines);
  const made = layRoads(lines, standing, { price, width, apart: APART }, picture.folders.flatMap(({ segments }) => segments.map(({ left, right, top, bottom }) => ({ left: left - picture.origin.left, right: right - picture.origin.left, top: top - picture.origin.top, bottom: bottom - picture.origin.top }))));
  roads.set(name, made);
  return made;
}

/** The references that close a circle of files using one another and lead back against the reading order, of those drawn at rest. */
function backOf(picture: ThingsPicture, everything: boolean, standing: ReadonlyMap<string, PosedItem>): ReadonlySet<PairLine["links"][number]> {
  const { back } = workOf(standing), known = back.get(everything);
  if (known) return known;
  const made = returningReferences(picture.lines.filter(line => line.asked || everything), standing);
  back.set(everything, made);
  return made;
}

/** A line's references by the files they join, whatever cards those files stand in. */
const carried = (links: PairLine["links"]): LocalEdge[] => links.map(link => ({ sourceId: idOf(link.source), targetId: idOf(link.target), direction: "inbound", kind: link.kind,
  sourceSymbol: link.sourceSymbol, targetSymbol: link.targetSymbol, referenceCount: link.referenceCount }));

/** The connections of one pair of names. */
interface Thread { key: string; line: PairLine; a: string | null; b: string | null; links: PairLine["links"]; edge: LocalEdge }

/** The lines of a pair of things, one for each two of their names that are joined. */
function threadsOf(line: PairLine, picture: ThingsPicture): Thread[] {
  const threads = new Map<string, Thread>();
  for (const link of line.links) {
    const a = picture.nameAt(line.from, idOf(link.target), link.targetSymbol, false), b = picture.nameAt(line.to, idOf(link.source), link.sourceSymbol, true);
    const key = JSON.stringify([line.from, a, line.to, b]), kept = threads.get(key);
    if (kept) kept.links.push(link);
    else threads.set(key, { key, line, a, b, links: [link], edge: { sourceId: line.to, targetId: line.from, direction: "inbound", kind: link.kind } });
  }
  for (const { edge, links } of threads.values()) {
    if (links.length === 1) Object.assign(edge, { sourceSymbol: links[0].sourceSymbol, targetSymbol: links[0].targetSymbol, referenceCount: links[0].referenceCount });
    else Object.assign(edge, { gathered: links.length, standsFor: links.map(({ sourceSymbol, targetSymbol, referenceCount, kind }) => ({ sourceSymbol, targetSymbol, referenceCount, kind })) });
  }
  return [...threads.values()];
}

/** What a drawing of the lines found: the things and names that an attended line reaches, and the pins lines end at. */
export interface Reached {
  things: Set<string>;
  names: Array<{ thing: string; key: string }>;
  ends: Set<string>;
}
/** How a pin is named among the ends: its thing, its line, and its side. */
export const endKey = (thing: string, name: string | null, side: "inbound" | "outbound"): string => JSON.stringify([thing, name, side]);

/** Draw every line of the picture; returns the things and names a line that is attended to reaches. */
export function drawThingWires(wires: ThingWires): Reached {
  const { runtime, picture, items, offset, size, attention, everything, held, moving } = wires;
  const presenceOf = (thing: string): number => moving ? wires.presence(thing) : 1;
  const layer = layerOf(runtime, SVG), seen = new Set<string>();
  runtime.overlay.style.transformOrigin = wires.mirrorAxis === null ? "" : `${wires.mirrorAxis}px 0`;
  placeOverlay(layer, { left: offset.left, top: offset.top, width: size.width, height: size.height });
  const reached: Reached = { things: new Set(), names: [], ends: new Set() };
  if (attention) reached.things.add(attention.thing);

  const at = attention && !attention.thing.includes("#") ? attention : null;
  const standings = at ? standingsOf(at, picture, items) : [];
  const touches = (line: PairLine): boolean => standings.some(({ thing }) => line.from === thing || line.to === thing);
  const kept = held === null ? null : JSON.parse(held) as [string, string | null, string, string | null];
  const drawn = picture.lines.filter(line => line.asked || everything || touches(line) || kept !== null && line.from === kept[0] && line.to === kept[2]);
  const back = backOf(picture, everything, wires.standing);
  const waiting: Waiting[] = [];
  const isOn = ({ line, a, b }: Thread): boolean => standings.some(({ thing, key }) => key === null ? line.from === thing || line.to === thing : line.from === thing && a === key || line.to === thing && b === key);

  const all = drawn.flatMap(line => threadsOf(line, picture).map(thread => ({ line, thread, back: thread.links.some(link => back.has(link)) }))), atRest = ({ line }: { line: PairLine }): boolean => line.asked || everything;
  const roads = wires.roads > 0 ? new Map([...roadsOf(all.filter(atRest), picture, wires.standing, String(everything), wires.roads, wires.roadWidth), ...at ? roadsOf(all.filter(each => !atRest(each)), picture, wires.standing, `at ${at.thing}`, wires.roads, wires.roadWidth) : []]) : null;
  const onRoads = new Map<string, Array<{ key: string; track: Track; on: boolean; lit: boolean; atRest: boolean; presence: number }>>();
  for (const line of drawn) {
    const from = items.get(line.from), to = items.get(line.to), last = [wires.standing.get(line.from) ?? from, wires.standing.get(line.to) ?? to] as const;
    if (!from || !to || !last[0] || !last[1]) continue;
    const presence = Math.min(presenceOf(line.from), presenceOf(line.to));
    for (const thread of threadsOf(line, picture)) {
      const { key, a, b, edge, links } = thread, on = isOn(thread);
      // Of what nobody asked for, a name draws its own lines and a card all of its lines.
      if (!line.asked && !everything && !on && key !== held) continue;
      const boxes = [picture.names.get(line.from)?.get(a ?? ""), picture.names.get(line.to)?.get(b ?? "")] as const;
      const start = pinAt(from, boxes[0], "right", a === null), finish = pinAt(to, boxes[1], "left", b === null);
      const gradient = gradientFor(layer, key, start.port, finish.port, SVG);
      const element = elementFor(layer, seen, key, () => {
        const made = document.createElementNS(SVG, "path");
        made.classList.add("connection-path", "thing-line");
        made.setAttribute("stroke", `url(#${gradient})`);
        Object.assign(made.dataset, { kind: edge.kind, sourceId: edge.sourceId, targetId: edge.targetId, sourceSymbol: b ?? "", targetSymbol: a ?? "" });
        return made;
      });
      const standing = [pinAt(last[0], boxes[0], "right", a === null).port, pinAt(last[1], boxes[1], "left", b === null).port] as const;
      const laid = roads?.get(key);
      if (laid) {
        const track = trackOf(start.port, finish.port, laid.way, items), lit = wires.lit?.has(key) ?? false;
        track[0] = { x: start.x, y: start.port.y }; track[track.length - 1] = { x: finish.x, y: finish.port.y };
        (onRoads.get(laid.road) ?? onRoads.set(laid.road, []).get(laid.road)!).push({ key, track, on, lit, atRest: line.asked || everything, presence });
      }
      element.classList.toggle("thing-line--carried", !!laid);
      waiting.push({ from: JSON.stringify([line.from, a]), way: laid ? laid.way.map(corner => ({ ...corner, bend: BEND })) : wayOf(line, standing[0], standing[1], picture, wires.standing), laid: !!laid,
        draw: way => element.setAttribute("d", `M ${start.x} ${start.port.y} L ${drawWay(start.port, finish.port, way, items).slice(2)} L ${finish.x} ${finish.port.y}`) });
      element.dataset.references = String(referencesOf(edge));
      element.style.strokeOpacity = String(presence);
      element.classList.toggle("thing-line--faint", at !== null ? !on : false);
      element.classList.toggle("thing-line--maybe", line.asked && links.every(link => picture.isMaybe(link)));
      element.classList.toggle("thing-line--bright", on && at?.key !== null);
      element.classList.toggle("thing-line--back", links.some(link => back.has(link)));
      element.classList.toggle("thing-line--missing", isMissing(edge.targetId));
      attendWire(layer, seen, key, { providerId: edge.targetId, consumerId: edge.sourceId, from: start.port, to: finish.port }, moving ? null : wires.answer(carried(links)), "none", SVG, undefined, moving);
      reached.ends.add(endKey(line.from, a, "outbound")).add(endKey(line.to, b, "inbound"));
      if (!on) continue;
      reached.things.add(line.from).add(line.to);
      if (at?.key && a !== null) reached.names.push({ thing: line.from, key: a });
      if (at?.key && b !== null) reached.names.push({ thing: line.to, key: b });
    }
  }

  drawApart(waiting);
  for (const band of layer.elements.values()) if (band.classList.contains("wire-band")) delete band.dataset.road;
  for (const [road, tracks] of onRoads) {
    const [, back, maybe] = JSON.parse(road) as [string, string, string], [{ track: first }] = tracks;
    // One road has one colour at each place across the page, so that it is one wire to the eye: the turn from the one role to the other lies in the room beside where it begins.
    const start = first[0], near = Math.min(...tracks.map(({ track }) => (track.length > 2 ? track[1].x : track.at(-1)!.x)));
    const ends = [{ x: start.x, y: 0 }, { x: start.x + 2 * (near - start.x), y: 0 }];
    for (const { key, track } of tracks) { const band = layer.elements.get(JSON.stringify([key, "band"])); if (band) Object.assign(band.dataset, { road, fromY: String(Math.round(track[0].y)), toY: String(Math.round(track.at(-1)!.y)) }); }
    const draw = (name: string, some: typeof tracks): void => {
      if (!some.length) return;
      const key = JSON.stringify([name, road]), gradient = gradientFor(layer, key, ends[0], ends[1], SVG), path = elementFor(layer, seen, key, () => {
        const made = document.createElementNS(SVG, "path");
        made.classList.add("thing-road");
        made.setAttribute("fill", `url(#${gradient})`);
        return made;
      }, name === "road");
      path.setAttribute("d", roadShape(some.map(({ track }) => track), wires.roadWidth));
      path.dataset.lines = String(some.length);
      path.classList.toggle("thing-road--back", back !== "");
      path.classList.toggle("thing-road--maybe", maybe !== "");
      path.classList.toggle("thing-road--lit", name !== "road");
      path.classList.toggle("thing-road--faint", name === "road" && (wires.lit !== null || at !== null));
      path.style.fillOpacity = String(Math.min(...some.map(({ presence }) => presence)));
    };
    draw("road", tracks.filter(each => each.atRest));
    draw("road lit", tracks.filter(each => wires.lit ? each.lit : each.on));
  }

  // Two standings of one file are tied while either is pointed at, by a thread that keeps clear of the cards as every line does.
  const tie = (a: Attention, b: Attention, alike = false): void => {
    const [first, last] = [a, b].sort((p, q) => items.get(p.thing)!.left - items.get(q.thing)!.left), ends = [first, last].map(({ thing, key }, index) => pinAt(items.get(thing)!, key === null ? undefined : picture.names.get(thing)?.get(key), index ? "left" : "right", key === null).port);
    const tether = elementFor(layer, seen, JSON.stringify(alike ? ["alike", first, last] : ["tether", first.thing, last.thing]), () => { const made = document.createElementNS(SVG, "path"); made.classList.add(alike ? "thing-alike" : "thing-tether"); return made; });
    tether.setAttribute("d", drawWay(ends[0], ends[1], moving ? null : wayOf({ from: first.thing, to: last.thing }, ends[0], ends[1], picture, wires.standing), items));
  };
  if (standings.length > 1) {
    tie(standings[0], standings[1]);
    for (const { thing, key } of standings) { reached.things.add(thing); if (key !== null) reached.names.push({ thing, key }); }
  }
  for (const [sheet, { thing, file }] of picture.shows) if (attention && items.has(sheet) && items.has(thing) && (attention.thing === sheet || standings.some(each => each.thing === thing && (each.key === null || thing !== file && each.key === file)))) tie({ thing: sheet, key: null }, { thing, key: thing === file ? null : file });

  for (const ends of wires.alike) if (ends.every(({ thing }) => items.has(thing))) {
    tie(...ends, true);
    for (const { thing, key } of ends) { reached.things.add(thing); if (key !== null) reached.names.push({ thing, key }); }
  }

  for (const [id, from] of picture.out) {
    const parent = items.get(from.thing), item = items.get(id), line = picture.names.get(from.thing)?.get(from.key);
    // A folder says by its outline where it lies; a sheet is tied to the name it came out of.
    if (!parent || !item || !picture.sheets.has(id)) continue;
    const tie = elementFor(layer, seen, JSON.stringify(["tie", id]), () => {
      const made = document.createElementNS(SVG, "path");
      made.classList.add("thing-tie");
      return made;
    }, true);
    tie.setAttribute("d", tieShape(parent, line ?? { left: 0, top: 0, width: parent.width, height: parent.height }, item));
    tie.style.opacity = String(presenceOf(item.id));
  }

  for (const [key, element] of layer.elements) {
    if (seen.has(key)) continue;
    element.remove();
    layer.elements.delete(key);
    layer.gradients.get(key)?.remove();
    layer.gradients.delete(key);
  }
  layer.fileWiresDrawn = drawn.length;
  runtime.overlay.dataset.active = String(drawn.length > 0 || picture.out.size > 0);
  runtime.overlay.dataset.backwardConnections = String(back.size);
  runtime.overlay.dataset.foldedCycleConnections = "0";
  runtime.overlay.dataset.unshownConnections = String(everything ? 0 : picture.lines.filter(line => !line.asked).length);
  return reached;
}

/** A line still to be drawn: the name it leaves, and its way. */
interface Waiting { from: string; laid: boolean; way: Way | null; draw: (way: Way | null) => void }

/** Draw the lines, those that share a lane a little apart in it. Lines of one name are one line for as long as they go the same way. */
function drawApart(lines: readonly Waiting[]): void {
  const lanes = new Map<string, string[]>(), legs = (way: Way): Array<[string, "x" | "y", number]> => way.slice(1).flatMap((point, index): Array<[string, "x" | "y", number]> => {
    const last = way[index], upright = last.x.by === point.x.by && last.x.edge === point.x.edge && last.x.off === point.x.off, lane = upright ? point.x : point.y;
    return lane.edge ? [[JSON.stringify([lane.by, lane.edge, Math.round(lane.off ?? 0)]), upright ? "x" : "y", index]] : [];
  });
  for (const { from, way, laid } of lines) for (const [lane] of way && !laid ? legs(way) : []) { const list = lanes.get(lane) ?? lanes.set(lane, []).get(lane)!; if (!list.includes(from)) list.push(from); }
  for (const { from, way, laid, draw } of lines) {
    if (!way || laid) { draw(way); continue; }
    const apart = way.map(point => ({ ...point }));
    for (const [lane, axis, at] of legs(way)) {
      const sharing = lanes.get(lane)!, shift = (sharing.indexOf(from) - (sharing.length - 1) / 2) * Math.min(5, 9 / sharing.length);
      for (const point of [apart[at], apart[at + 1]]) point[axis] = { ...point[axis], shift };
    }
    draw(apart);
  }
}

/** How a wide list's further columns are named among the things a line goes round. */
const COLUMN = "\u0002";
const parted = new WeakMap<ReadonlyMap<string, PosedItem>, ReadonlyMap<string, PosedItem>>();
/** A list read down in several columns, as so many things side by side, so that a line finds its way between them. */
export function inParts(items: ReadonlyMap<string, PosedItem>, columns: ReadonlyMap<string, readonly number[]>): ReadonlyMap<string, PosedItem> {
  if (!columns.size) return items;
  const kept = parted.get(items);
  if (kept) return kept;
  const made = new Map<string, PosedItem>();
  for (const [id, item] of items) {
    const starts = columns.get(id);
    if (!starts) { made.set(id, item); continue; }
    const wide = item.width - starts.at(-1)!;
    starts.forEach((left, index) => { const part = index ? `${id}${COLUMN}${index}` : id; made.set(part, { ...item, id: part, left: item.left + left, width: wide }); });
  }
  parted.set(items, made);
  return made;
}

/** Everywhere that what is pointed at stands: there, and, where its file stands twice, as its other card or its line of a folder's list. */
function standingsOf(at: Attention, picture: ThingsPicture, items: ReadonlyMap<string, PosedItem>): Attention[] {
  const isCard = (thing: string): boolean => picture.isFile(originOf(thing)), whole = isCard(at.thing) ? originOf(at.thing) : at.key;
  if (whole === null || !picture.isFile(whole) || picture.sheets.has(at.thing)) return [at];
  const cards = [...items.keys()].filter(thing => thing !== at.thing && !picture.sheets.has(thing) && originOf(thing) === whole);
  // A name is lit on each card that says it.
  if (isCard(at.thing) && at.key !== null) return [at, ...cards.filter(thing => picture.names.get(thing)?.has(at.key!)).map(thing => ({ thing, key: at.key }))];
  const hasLine = (list: string): boolean => picture.lines.some(({ asked, from, to, links }) => asked && links.some(link => from === list && idOf(link.target) === whole || to === list && idOf(link.source) === whole));
  const lists = [...picture.names].filter(([thing, lines]) => thing !== at.thing && items.has(thing) && !isCard(thing) && !picture.sheets.has(thing) && lines.has(whole) && hasLine(thing));
  return [at, ...cards.map(thing => ({ thing, key: null })), ...lists.map(([thing]) => ({ thing, key: whole }))];
}

const idOf = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;

/** Where a line meets its pin, and where it crosses the edge of the card, level with the name. The file as a whole has its pins on the edge, beside its title. */
function pinAt(item: PosedItem, name: NameBox | undefined, edge: "left" | "right", whole: boolean): { x: number; port: Port } {
  // A name in a further column of a wide list has its pins at that column's edge.
  const inner = name !== undefined && name.left >= item.width;
  const side = item.left + (inner ? name.left + (edge === "right" ? name.width : 0) : edge === "right" ? item.width : 0), inward = edge === "right" ? -1 : 1;
  const y = item.top + (whole || !name || name.top + name.height > item.height + 2 ? Math.min(TITLE, item.height / 2) : name.top + name.height / 2);
  return { x: whole || !name ? side : item.left + name.left + (edge === "right" ? name.width : 0) + inward * PIN, port: { edge, x: side, y } };
}

/** The soft shape between a name's card and its sheet: down from a file's card under the name, across from another sheet. */
function tieShape(parent: PosedItem, line: NameBox, sheet: PosedItem): string {
  const bottom = parent.top + parent.height;
  if (sheet.top >= bottom - 1) {
    const left = parent.left + line.left, right = left + line.width, mid = (bottom + sheet.top) / 2;
    return `M ${left} ${bottom} C ${left} ${mid} ${sheet.left} ${mid} ${sheet.left} ${sheet.top} L ${sheet.left + sheet.width} ${sheet.top} C ${sheet.left + sheet.width} ${mid} ${right} ${mid} ${right} ${bottom} Z`;
  }
  const after = sheet.left >= parent.left + parent.width / 2, top = parent.top + line.top, end = top + line.height;
  const edge = after ? parent.left + parent.width : parent.left, near = after ? sheet.left : sheet.left + sheet.width, mid = (edge + near) / 2;
  return `M ${edge} ${top} C ${mid} ${top} ${mid} ${sheet.top} ${near} ${sheet.top} L ${near} ${sheet.top + sheet.height} C ${mid} ${sheet.top + sheet.height} ${mid} ${end} ${edge} ${end} Z`;
}
