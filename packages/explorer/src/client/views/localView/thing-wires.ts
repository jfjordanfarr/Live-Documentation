/**
 * Draws what joins the things of a held picture: one line between any two, from the side of one that faces the other,
 * spread along that side in the order of the far ends so that no two lie on each other. A name that is pointed at, or
 * open, draws its own lines in place of its pair's. A sheet is tied to the name it came out of.
 *
 * Every place comes from the picture's pose, so a moving frame reads nothing from the page.
 */

import type { PosedItem } from "./branch-motion";
import { attendWire, elementFor, gradientFor, layerOf, placeOverlay } from "./connections";
import { across, drawWay, findWay, isClear, type Edge, type Port, type Way } from "./line-ways";
import { returningReferences } from "./returning-connections";
import type { LocalViewRuntime } from "./runtime";
import { sheetSymbol } from "./sheets";
import type { NameBox, PairLine, ThingsPicture } from "./thing-renderer";
import type { LocalEdge } from "./types";
import type { WireAnswer } from "./wire-answers";
import { gatheredWidth, referencesOf } from "./wire-gathering";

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
  mirrorAxis: number | null;
  /** How present a thing is while it fades in, from 0 to 1. */
  presence(thing: string): number;
  /** What a line says when it is pointed at. */
  answer(carries: readonly LocalEdge[]): WireAnswer | null;
}

/** The room between two lines' ends on one side, and between the outermost ends and a card's corners. */
const PORT = 12;
/** Up to this many of a name's own lines are drawn to one card, each to the name it ends at. */
const MOST_THREADS = 3;
const SVG = "http://www.w3.org/2000/svg";

const facing = (a: PosedItem, b: PosedItem): [Edge, Edge] => a.left + a.width <= b.left + 8 ? ["right", "left"]
  : b.left + b.width <= a.left + 8 ? ["left", "right"]
    : a.top + a.height <= b.top ? ["bottom", "top"] : b.top + b.height <= a.top ? ["top", "bottom"] : ["right", "left"];

/** What it costs a line to leave what offers other than on its right, or to reach what uses it other than on its left. */
const AGAINST = 260;
type Ends = readonly [Edge, Edge];
/** What has been worked out for a still picture: which sides each pair's line leaves from, each line's way, and which references lead back. */
interface Worked { sides: Map<string, Ends>; ways: Map<string, Way | null>; back: Map<boolean, ReadonlySet<PairLine["links"][number]>> }
const workedOut = new WeakMap<ReadonlyMap<string, PosedItem>, Worked>();
const workOf = (standing: ReadonlyMap<string, PosedItem>): Worked => {
  const kept = workedOut.get(standing);
  if (kept) return kept;
  const made: Worked = { sides: new Map(), ways: new Map(), back: new Map() };
  workedOut.set(standing, made);
  return made;
};

const sidePort = (item: PosedItem, edge: Edge): Port => across(edge) ? { edge, x: item.left + (edge === "right" ? item.width : 0), y: item.top + Math.min(24, item.height / 2) }
  : { edge, x: item.left + item.width / 2, y: item.top + (edge === "bottom" ? item.height : 0) };

/** The sides a pair's line leaves from: those that face each other, or, where cards stand between, those its shortest way round leaves from. */
function sidesOf(line: Pick<PairLine, "from" | "to">, standing: ReadonlyMap<string, PosedItem>): Ends | null {
  const { sides } = workOf(standing), key = JSON.stringify([line.from, line.to]), a = standing.get(line.from), b = standing.get(line.to);
  if (!a || !b) return null;
  const known = sides.get(key);
  if (known) return known;
  let best: Ends = facing(a, b);
  if (!isClear(sidePort(a, best[0]), sidePort(b, best[1]), [line.from, line.to], standing)) {
    let least = Infinity;
    for (const ends of [best, ["right", "left"], ["left", "right"], ["right", "right"], ["left", "left"]] as Ends[]) {
      const cost = (findWay(sidePort(a, ends[0]), sidePort(b, ends[1]), standing)?.cost ?? Infinity) + (ends[0] === "right" && ends[1] === "left" ? 0 : AGAINST);
      if (cost < least) { least = cost; best = ends; }
    }
  }
  sides.set(key, best);
  return best;
}

/** A line's way between two ports of a still picture; null where one plain curve is clear. */
function wayOf(line: Pick<PairLine, "from" | "to">, from: Port, to: Port, standing: ReadonlyMap<string, PosedItem>): Way | null {
  const { ways } = workOf(standing), key = [from.x, from.y, from.edge, to.x, to.y, to.edge].join();
  let way = ways.get(key);
  if (way === undefined) ways.set(key, way = isClear(from, to, [line.from, line.to], standing) ? null : findWay(from, to, standing)?.way ?? null);
  return way;
}

/** The references that close a circle of files using one another and lead back against the reading order, of those drawn at rest. */
function backOf(picture: ThingsPicture, everything: boolean, standing: ReadonlyMap<string, PosedItem>): ReadonlySet<PairLine["links"][number]> {
  const { back } = workOf(standing), known = back.get(everything);
  if (known) return known;
  const made = returningReferences(picture.lines.filter(line => line.asked || everything), standing);
  back.set(everything, made);
  return made;
}

/** Each line's two ends, spread along the sides they leave from. */
export function portsOf(lines: readonly Pick<PairLine, "from" | "to">[], items: ReadonlyMap<string, PosedItem>, standing: ReadonlyMap<string, PosedItem> = items): Map<number, { from: Port; to: Port }> {
  const ends = new Map<string, Array<{ line: number; end: "from" | "to"; item: PosedItem; other: PosedItem; edge: Edge }>>();
  lines.forEach((line, index) => {
    const a = items.get(line.from), b = items.get(line.to);
    if (!a || !b) return;
    const [edgeA, edgeB] = sidesOf(line, standing) ?? facing(a, b);
    for (const [end, item, other, edge] of [["from", a, b, edgeA], ["to", b, a, edgeB]] as const) {
      const key = JSON.stringify([item.id, edge]);
      (ends.get(key) ?? ends.set(key, []).get(key)!).push({ line: index, end, item, other, edge });
    }
  });
  const ports = new Map<number, { from: Port; to: Port }>();
  for (const list of ends.values()) {
    const { item, edge } = list[0], side = across(edge);
    const middle = (other: PosedItem): number => side ? other.top + other.height / 2 : other.left + other.width / 2;
    list.sort((a, b) => middle(a.other) - middle(b.other) || a.line - b.line);
    const length = side ? item.height : item.width, step = Math.min(PORT, (length - 2 * PORT) / Math.max(1, list.length));
    const aim = side ? 24 : length / 2, spread = step * (list.length - 1);
    const start = Math.max(PORT, Math.min(length - PORT - spread, aim - spread / 2));
    list.forEach(({ line, end }, index) => {
      const at = start + step * index;
      const port: Port = side ? { edge, x: item.left + (edge === "right" ? item.width : 0), y: item.top + at } : { edge, x: item.left + at, y: item.top + (edge === "bottom" ? item.height : 0) };
      const both = ports.get(line) ?? { from: port, to: port };
      both[end] = port;
      ports.set(line, both);
    });
  }
  return ports;
}

/** A line's references by the files they join, whatever cards those files stand in. */
const carried = (links: PairLine["links"]): LocalEdge[] => links.map(link => ({ sourceId: idOf(link.source), targetId: idOf(link.target), direction: "inbound", kind: link.kind,
  sourceSymbol: link.sourceSymbol, targetSymbol: link.targetSymbol, referenceCount: link.referenceCount }));

const edgeOf = (line: PairLine, link?: PairLine["links"][number]): LocalEdge => link
  ? { sourceId: line.to, targetId: line.from, direction: "inbound", kind: link.kind, sourceSymbol: link.sourceSymbol, targetSymbol: link.targetSymbol, referenceCount: link.referenceCount }
  : { sourceId: line.to, targetId: line.from, direction: "inbound", kind: line.links[0].kind, gathered: line.links.length,
    standsFor: line.links.map(({ sourceSymbol, targetSymbol, referenceCount, kind }) => ({ sourceSymbol, targetSymbol, referenceCount, kind })) };

const pairKey = (line: Pick<PairLine, "from" | "to">): string => JSON.stringify([line.from, line.to]);

/** Draw every line of the picture; returns the things and names a line that is attended to reaches. */
export function drawThingWires(wires: ThingWires): { things: Set<string>; names: Array<{ thing: string; key: string }> } {
  const { runtime, picture, items, offset, size, attention, everything, held, moving } = wires;
  const presenceOf = (thing: string): number => moving ? wires.presence(thing) : 1;
  const layer = layerOf(runtime, SVG), seen = new Set<string>();
  runtime.overlay.style.transformOrigin = wires.mirrorAxis === null ? "" : `${wires.mirrorAxis}px 0`;
  placeOverlay(layer, { left: offset.left, top: offset.top, width: size.width, height: size.height });
  const reached = { things: new Set<string>(), names: [] as Array<{ thing: string; key: string }> };
  if (attention) reached.things.add(attention.thing);

  const at = attention && !attention.thing.includes("#") ? attention : null;
  const touches = (line: PairLine): boolean => !!at && (line.from === at.thing || line.to === at.thing);
  const drawn = picture.lines.filter(line => line.asked || everything || touches(line) || pairKey(line) === held);
  const back = backOf(picture, everything, wires.standing);
  const ports = portsOf(drawn, items, wires.standing), final = moving ? portsOf(drawn, wires.standing) : ports;
  const waiting: Array<{ way: Way | null; draw: (way: Way | null) => void }> = [];
  // The names whose own lines are drawn: the one pointed at, and every open one.
  const hot = new Map<string, Set<string>>();
  const heat = (thing: string, key: string): void => { (hot.get(thing) ?? hot.set(thing, new Set()).get(thing)!).add(key); };
  for (const sheet of picture.sheets.values()) if (!picture.sheets.has(sheet.from)) heat(sheet.from, sheetSymbol(sheet.key));
  if (at?.key) { if (held === null) hot.clear(); heat(at.thing, at.key); }

  const path = (key: string, kind: string, edge: LocalEdge, index: number, width: number, from: Port, to: Port, faint: boolean, presence: number, links: PairLine["links"]): void => {
    const gradient = gradientFor(layer, key, from, to, SVG);
    const element = elementFor(layer, seen, key, () => {
      const made = document.createElementNS(SVG, "path");
      made.classList.add("connection-path", kind);
      made.setAttribute("stroke", `url(#${gradient})`);
      Object.assign(made.dataset, { kind: edge.kind, sourceId: edge.sourceId, targetId: edge.targetId, sourceSymbol: edge.sourceSymbol ?? "", targetSymbol: edge.targetSymbol ?? "" });
      return made;
    });
    const line = drawn[index], ends = final.get(index);
    // On a moving frame a name's own line borrows its pair's way.
    waiting.push({ way: ends ? moving ? wayOf(line, ends.from, ends.to, wires.standing) : wayOf(line, from, to, wires.standing) : null, draw: way => element.setAttribute("d", drawWay(from, to, way, items)) });
    element.dataset.references = String(referencesOf(edge));
    element.style.setProperty("--wire-width", `${width.toFixed(2)}px`);
    element.style.strokeOpacity = String(presence);
    element.classList.toggle("thing-line--faint", faint);
    element.classList.toggle("thing-line--back", links.some(link => back.has(link)));
    const answer = moving ? null : wires.answer(carried(links));
    attendWire(layer, seen, key, { providerId: edge.targetId, consumerId: edge.sourceId, from, to }, answer, "none", SVG, undefined, moving);
  };

  drawn.forEach((line, index) => {
    const ends = ports.get(index);
    if (!ends) return;
    const mine = !at || touches(line), presence = Math.min(presenceOf(line.from), presenceOf(line.to));
    if (at && mine && at.key === null) { reached.things.add(line.from); reached.things.add(line.to); }
    const own = pairKey(line) === held ? [] : line.links.flatMap(link => {
      const a = picture.nameAt(line.from, idOf(link.target), link.targetSymbol), b = picture.nameAt(line.to, idOf(link.source), link.sourceSymbol);
      return a !== null && hot.get(line.from)?.has(a) || b !== null && hot.get(line.to)?.has(b) ? [{ link, a, b }] : [];
    });
    if (!own.length) {
      const edge = edgeOf(line);
      path(pairKey(line), "thing-line", edge, index, gatheredWidth(line.count), ends.from, ends.to, !mine || !!at?.key, presence, line.links);
      return;
    }
    // A reference that names no symbol at one end says nothing that a named one between the same two does not.
    const whole = own.filter(({ a, b }) => a !== null && b !== null), told = whole.length ? whole : own;
    const threads = new Map<string, { a: string | null; b: string | null; links: PairLine["links"]; count: number }>();
    for (const { link, a, b } of told) {
      const key = JSON.stringify([line.from, a, line.to, b]), kept = threads.get(key);
      if (kept) { kept.count += referencesOf(link); kept.links.push(link); }
      else threads.set(key, { a, b, links: [link], count: referencesOf(link) });
    }
    // Many names at the far end are one line to their card, and the names themselves are lit.
    const names = new Set(told.flatMap(({ a, b }) => [a !== null && hot.get(line.from)?.has(a) ? null : `a${a}`, b !== null && hot.get(line.to)?.has(b) ? null : `b${b}`]).filter(Boolean));
    if (names.size > MOST_THREADS) {
      const kept = [...threads.values()];
      threads.clear();
      for (const { a, b, links, count } of kept) {
        if (at?.key) for (const [thing, name] of [[line.from, a], [line.to, b]] as const) if (name !== null) reached.names.push({ thing, key: name });
        const from = a !== null && hot.get(line.from)?.has(a) ? a : null, to = b !== null && hot.get(line.to)?.has(b) ? b : null, key = JSON.stringify([line.from, from, line.to, to]);
        const same = threads.get(key);
        if (same) { same.count += count; same.links.push(...links); }
        else threads.set(key, { a: from, b: to, links: [...links], count });
      }
    }
    for (const [key, { a, b, links, count }] of threads) {
      const from = nameEnd(items.get(line.from)!, a === null ? undefined : picture.names.get(line.from)?.get(a), ends.from);
      const to = nameEnd(items.get(line.to)!, b === null ? undefined : picture.names.get(line.to)?.get(b), ends.to);
      path(key, "thing-thread", links.length === 1 ? edgeOf(line, links[0]) : edgeOf({ ...line, links }), index, Math.min(4, gatheredWidth(count)), from, to, false, presence, links);
      reached.things.add(line.from).add(line.to);
      if (at?.key && a !== null) reached.names.push({ thing: line.from, key: a });
      if (at?.key && b !== null) reached.names.push({ thing: line.to, key: b });
    }
  });

  drawApart(waiting);

  for (const sheet of picture.sheets.values()) {
    const parent = items.get(sheet.from), item = items.get(sheet.key), nested = picture.sheets.has(sheet.from);
    const line = picture.names.get(sheet.from)?.get(nested ? sheet.key : sheetSymbol(sheet.key));
    if (!parent || !item) continue;
    const tie = elementFor(layer, seen, JSON.stringify(["tie", sheet.key]), () => {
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
  runtime.overlay.dataset.active = String(drawn.length > 0 || picture.sheets.size > 0);
  runtime.overlay.dataset.backwardConnections = String(back.size);
  runtime.overlay.dataset.foldedCycleConnections = "0";
  runtime.overlay.dataset.unshownConnections = String(everything ? 0 : picture.lines.filter(line => !line.asked).length);
  return reached;
}

/** Draw the lines, those that share a lane a little apart in it. */
function drawApart(lines: ReadonlyArray<{ way: Way | null; draw: (way: Way | null) => void }>): void {
  const lanes = new Map<string, number[]>(), legs = (way: Way): Array<[string, "x" | "y", number]> => way.slice(1).flatMap((point, index): Array<[string, "x" | "y", number]> => {
    const last = way[index], upright = last.x.by === point.x.by && last.x.edge === point.x.edge, lane = upright ? point.x : point.y;
    return lane.edge ? [[JSON.stringify([lane.by, lane.edge]), upright ? "x" : "y", index]] : [];
  });
  lines.forEach(({ way }, index) => { for (const [lane] of way ? legs(way) : []) { const list = lanes.get(lane) ?? lanes.set(lane, []).get(lane)!; if (!list.includes(index)) list.push(index); } });
  lines.forEach(({ way, draw }, index) => {
    if (!way) { draw(null); return; }
    const apart = way.map(point => ({ ...point }));
    for (const [lane, axis, at] of legs(way)) {
      const sharing = lanes.get(lane)!, shift = (sharing.indexOf(index) - (sharing.length - 1) / 2) * Math.min(5, 12 / sharing.length);
      for (const point of [apart[at], apart[at + 1]]) point[axis] = { ...point[axis], shift };
    }
    draw(apart);
  });
}

const idOf = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;

/** Where a name's own line leaves its card: level with the name, on its pair's side, or on the left between two that stand over one another. */
function nameEnd(item: PosedItem, line: NameBox | undefined, port: Port): Port {
  const edge: Edge = across(port.edge) ? port.edge : "left";
  if (!line || line.top + line.height > item.height + 2) return across(port.edge) ? port : sidePort(item, edge);
  return { edge, x: item.left + (edge === "right" ? item.width : 0), y: item.top + line.top + line.height / 2 };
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
