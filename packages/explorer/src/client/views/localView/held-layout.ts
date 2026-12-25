/**
 * Stands the cards of a held picture in their folders, with the steps every 2D picture is laid out by: columns by the
 * fewest that lines have to cross, an order in them by the fewest crossings, and heights solved exactly for the shortest
 * lines. What is its own is the measure: every card has one width, and every height is a whole number of rows.
 *
 * What is drawn is chosen by contest, and nothing in it is a law but these: what is used stands left of what uses it, a
 * folder goes round all of its own and nothing else, and no two folders cross. Above that lines are to be short, a
 * folder's edge is to be straight, and cards of one folder are to stand level, each at the price `WEIGHTS` puts on it.
 *
 * Pure geometry: no DOM, so the unit tests and the renderer run the same code.
 */

import type { ExplorerNodePayload } from "../../../shared/types";
import { alignmentCandidates } from "./branch-alignments";
import { orderBranches, type BranchOrder, type ForwardReference, type OrderInput } from "./branch-order";
import { placeBranches, type BoundaryAlignment, type PlacementBand, type PlacementWire } from "./branch-placement";
import { candidateStarts, churnOf, scoreOf, startOrder, type StartCosts } from "./branch-restarts";
import { hostOf, planBranches, rowItemsOf, type SceneBox, type ScenePlan } from "./branch-scene";
import { shapeSignalsOf } from "./branch-shape";
import { rankBranches } from "./branches";
import type { DirectoryBand } from "./directory-bands";
import type { OutlineSegment } from "./membrane-outline";
import type { LocalEdge } from "./types";

/** One row, in the map's own units: a line of a card, or the name of a folder. */
export const STEP = 24;
/** The one width a card has. */
export const CARD = 12 * STEP;
/** The room between two columns, in which the lines turn. */
export const LANES = 6 * STEP;
/** The room below a card, which is part of its last row. */
export const BELOW = STEP / 2;
/** How far a folder's edge lies outside what is in it: at its sides and below. */
export const SIDE = 16;
const FOOT = 8;
/** And how far above, where its name stands. */
export const HEAD = 20;

/** What a pixel of a picture's height costs its lines: a fifth of the height goes for one part in a hundred of their climb. */
export const TIGHTNESS = 4;
/** What it costs that a line passes through a folder that holds neither of its ends. */
const THROUGH = 400;
/**
 * What it is worth that a thing stays where it stood while a picture grows: twice what a line pays to climb as far. Counted
 * over 24 maps grown pin by pin, what stands moves up or down half as far for it, at the price of a step more in every
 * third picture's outlines, and the lines are as short. No choice of the other prices comes near that.
 */
const STAY = 2;
/** The prices of every 2D picture, and that of the picture's own height, which pulls it together while its lines are laid. */
export interface HeldWeights extends StartCosts { tightness: number; /** What it costs that a line passes through a folder that holds neither of its ends. */ through: number; /** How wide a line is that passes others' columns or runs back on a road; 0 without roads. */ roadWidth: number; /** What a pixel costs that something moves from where it stood, seen from what was pressed. */ stay: number }

/**
 * What the forces weigh against one another where nobody has said otherwise, each in pixels of one line's climb; the
 * page's own come from Tuning → 2D Layout. A crossing, a card that changes places
 * with another, and a step in a folder's edge cost so many each; a picture's height, the depth of a step, and the
 * difference between two cards that could stand level cost so much for each pixel.
 */
export const WEIGHTS: HeldWeights = { crossing: 80, height: 5, width: 0, churn: 100, evenness: 5, levelness: 2, steps: 500, tightness: TIGHTNESS, through: THROUGH, roadWidth: 0, stay: STAY };
/** What a pixel between a folder's name and the list that came out of it costs: as much as so many lines, so that a short list comes under the hand and a long one leaves what is held in its place. */
const UNDER_NAME = 4;
/** What keeps the columns of one list level: more than any lines ask. */
const LEVEL = 1_000;
/** How many orders are tried beside the ranking's own and the last picture's. */
const STARTS = 8;
/** How many exchanges of neighbours are tried from the best of those. */
const TURNS = 120;
/** How many of a folder's steps are tried for being straightened, the smallest first. */
const STRAIGHTENED = 24;
/** The least that two neighbouring columns of a folder overlap, in rows, so that it is one shape. */
const NECK = 2;
/** What a pixel of the picture that the window has no room for costs, above what was pressed and below: less than a line's climb, so that it only chooses between orders that are as good as one another. */
const OUTSIDE = 0.5;
/** And what it costs for each pixel that the title of something else that is held is out of the window: more than its lines, since what was asked about before is what a person knows the place by. */
const LOST = 4;
/** The rows that so many lines need which pass a column together, or run back along a folder's foot, at the width a line has on a road. */
const rowsFor = (count: number, width: number, clear = 8): number => !count ? 0 : width ? Math.ceil((count * width + clear) / STEP) : Math.ceil(count / LINES_A_ROW);
/** What a road keeps clear of the two cards it passes between, one of which may show its buttons. */
const BETWEEN_CARDS = 20;
/** Without roads so many lines share a row. */
const LINES_A_ROW = 4;

/** A card to stand: `rows` high with the room below it. */
export interface HeldCard {
  id: string;
  /** The folder it is told by: a file's own, or the one a list stands for. The scan's root is "". */
  folder: string;
  rows: number;
  held?: boolean;
  /** How many columns it reaches over from there: more than one for a long list, whose names stand in each, and for a card that says one. */
  wide?: number;
  /** The card it comes right under. */
  under?: string;
  /** Whether it is the rest of its folder, as a list: it stands where the folder's name does, and near that name as far as the lines let it. */
  list?: boolean;
  /** For a list: the column its folder's name stood in, counted from the first held card's, so that it comes out under that name. */
  column?: number;
}

/** One line: from a row of the card that offers, which stands left, to a row of the one that uses. Rows count from a card's top. */
export interface HeldLine { from: string; at: number; to: string; on: number }

/** A line of a list or of a card, and the card a press on it brought out, which is to stand beside it. Nothing is drawn between them. */
export interface Brought { list: string; at: number; card: string }

/** Where a card or a folder stands, in the map's own units. */
export interface Box { left: number; top: number; width: number; height: number }

/** A folder drawn round what it holds here. */
export interface HeldFolder extends Box {
  directory: string;
  /** Its path from the folder it stands in, or from the scan's root for the outermost. */
  name: string;
  /** How many folders go round it. */
  depth: number;
  /** The cards in it. */
  holds: string[];
  /** Its shape: a rectangle, or more than one, column by column, where straight edges cost too much. */
  segments: OutlineSegment[];
  /** Which of these its name stands on: the one its list is in, or the highest, so that the name is above what is most looked at. */
  named: number;
  /** How far beside its cards the lines go up and down that stay in it: between its own edge and those of the folders in it. */
  beside: number;
}

/** A picture laid out. */
export interface HeldLayout {
  places: Map<string, Box>;
  folders: HeldFolder[];
  /** The price of the picture, in pixels of one line's climb. */
  price: number;
}

/** The steps shared with the other pictures read an empty name as no card at all, and the list of the scan's own root has one. */
const named = (id: string): string => id || "/";

/** A card with what comes right under it, which stand as one. */
interface Pile { id: string; folder: string; rows: number; held: boolean; list: boolean; column?: number; cards: Array<{ id: string; at: number }>; /** The list this keeps the room of in a further column, and how many columns on. */ beside?: { id: string; by: number } }

/** How the room is named that a wide list takes in each further column. */
const BESIDE = "\u0002";

function pilesOf(cards: readonly HeldCard[]): { piles: Map<string, Pile>; inPile: Map<string, { pile: string; at: number }> } {
  const byId = new Map(cards.map(card => [card.id, card])), piles = new Map<string, Pile>(), inPile = new Map<string, { pile: string; at: number }>();
  const pile = (top: HeldCard): Pile => ({ id: named(top.id), folder: top.folder, rows: 0, held: false, list: top.list === true, column: top.column, cards: [] });
  const add = (to: Pile, card: HeldCard): void => {
    if (inPile.has(card.id)) return;
    inPile.set(card.id, { pile: to.id, at: to.rows });
    to.cards.push({ id: card.id, at: to.rows });
    to.rows += card.rows;
    to.held ||= card.held === true;
    for (const each of cards) if (each.under === card.id) add(to, each);
  };
  for (const card of cards) if (card.under === undefined || !byId.has(card.under)) {
    const made = pile(card);
    piles.set(made.id, made);
    add(made, card);
    for (let by = 1; by < (card.wide ?? 1); by++) piles.set(`${made.id}${BESIDE}${by}`, { ...made, id: `${made.id}${BESIDE}${by}`, cards: [], beside: { id: made.id, by } });
  }
  return { piles, inPile };
}

/** The last part of a card that reaches over several columns, which its lines leave from; a list's lines leave from the names in it. */
const lastOf = (id: string, piles: ReadonlyMap<string, Pile>): string => { let last = id; for (let by = 1; !piles.get(id)!.list && piles.has(`${id}${BESIDE}${by}`); by++) last = `${id}${BESIDE}${by}`; return last; };

interface PileLine { key: string; from: string; at: number; to: string; on: number }
interface Pull { from: string; at: number; to: string; on: number; weight: number }

/**
 * The column of each pile, counted from the one held first. What is used stands left of what uses it, at the fewest columns
 * for all lines together; of files that use one another in a circle, the fewest lines run back. What no line joins to the
 * first stands so that what is held of it is in the first one's column.
 */
function columnsOf(piles: ReadonlyMap<string, Pile>, lines: readonly PileLine[], pulls: readonly Pull[]): Map<string, number> {
  const ends = new Set(lines.flatMap(({ from, to }) => [from, to])), [first] = [...piles.values()].filter(pile => pile.held);
  // A list, and a card that no line joins to anything, stand by their folder alone.
  const byFolder = (pile: Pile): boolean => pile.list || pile !== first && !ends.has(pile.id);
  const joined = [...piles.values()].filter(pile => !byFolder(pile)), column = new Map<string, number>();
  // The parts of one card are never on two sides of what uses it.
  const isReach = (to: string): boolean => piles.get(to)?.beside !== undefined, weigh = (some: readonly PileLine[]): number => some.reduce((sum, { to }) => sum + (isReach(to) ? LEVEL : 1), 0);
  const nodes = joined.map(({ id }) => ({ id, name: id, codeRelativePath: id }) as ExplorerNodePayload);
  const links = lines.map(({ from, to }): LocalEdge => ({ sourceId: to, targetId: from, direction: "inbound", kind: "dependency", ...(isReach(to) ? { gathered: LEVEL } : {}) }));
  // Files that use one another in a circle cannot all read forward: they stand in the order in which the fewest lines run back.
  const back = (order: readonly string[]): number => weigh(lines.filter(({ from, to }) => order.includes(from) && order.indexOf(from) > order.indexOf(to) && order.includes(to)));
  const ranked = rankBranches(nodes, links), orders = new Map(ranked.cycles.map(({ key, candidates }) => [key, candidates.reduce((best, order) => back(order) < back(best) ? order : best)]));
  (orders.size ? rankBranches(nodes, links, { orders }) : ranked).columns.forEach((some, index) => some.forEach(node => column.set(node.id, index)));
  const group = new Map(joined.map(({ id }) => [id, id]));
  const root = (id: string): string => { let at = id; while (group.get(at) !== at) at = group.get(at)!; return at; };
  for (const { from, to } of lines) group.set(root(from), root(to));
  const zero = new Map<string, number>();
  for (const { id } of [...joined].sort((a, b) => Number(b.held) - Number(a.held))) if (!zero.has(root(id))) zero.set(root(id), column.get(id)!);
  for (const { id } of joined) column.set(id, column.get(id)! - zero.get(root(id))!);
  // These stand in the first column of their folder, where its name does; those of a folder with nothing else here, in that of the folder round it.
  // What a line of a list brought stands beside the list.
  for (const list of [...piles.values()].filter(pile => byFolder(pile) && !pile.beside).sort((a, b) => Number(b.list) - Number(a.list) || a.folder.length - b.folder.length)) {
    const holds = (folder: string): Pile[] => [...piles.values()].filter(pile => pile !== list && column.has(pile.id) && (pile.folder === folder || folder === "" || pile.folder.startsWith(`${folder}/`)));
    let folder = list.folder, own = holds(folder);
    while (!own.length && folder !== "") own = holds(folder = folder.slice(0, Math.max(0, folder.lastIndexOf("/"))));
    const pull = pulls.find(({ to, weight }) => to === list.id && weight === UNDER_NAME), across = own.map(pile => column.get(pile.id)!);
    column.set(list.id, pull && column.has(pull.from) ? column.get(pull.from)! + 1 : !own.length ? 0 : Math.max(Math.min(...across), Math.min(Math.max(...across), list.column ?? -Infinity)));
  }
  for (const { id, beside } of piles.values()) if (beside) column.set(id, column.get(beside.id)! + beside.by);
  return column;
}

/** Every order that differs from this one by two neighbours in one folder: two of its cards in a column, or two things that stand over one another in it. */
function* neighbours(order: BranchOrder): Generator<string[][]> {
  const { columns } = order;
  const exchanged = (a: ReadonlySet<string>, b: ReadonlySet<string>): string[][] => columns.map(ids => {
    const from = ids.findIndex(id => a.has(id) || b.has(id));
    if (from < 0) return [...ids];
    const rest = ids.filter(id => !a.has(id) && !b.has(id));
    return [...rest.slice(0, from), ...ids.filter(id => b.has(id)), ...ids.filter(id => a.has(id)), ...rest.slice(from)];
  });
  const visit = function* (bands: readonly DirectoryBand[]): Generator<string[][]> {
    const rows = [...bands].sort((a, b) => a.bandRow - b.bandRow);
    for (const [index, band] of rows.entries()) {
      const next = rows.slice(index + 1).find(other => other.minColumn <= band.maxColumn && band.minColumn <= other.maxColumn);
      if (next) yield exchanged(new Set(band.allNodeIds), new Set(next.allNodeIds));
      if (band.children.length) yield* visit(band.children);
      for (const ids of band.nodesByColumn.values()) for (let at = 1; at < ids.length; at++) yield exchanged(new Set([ids[at - 1]]), new Set([ids[at]]));
    }
  };
  yield* visit(order.bands);
}

/** Where a folder's own list is ordered from: a place among what the folder holds, so that it may stand above, between or below. */
const LIST = "\u0001";
const orderedFrom = ({ folder, list }: Pile): string => !list ? folder : folder === "" ? LIST : `${folder}/${LIST}`;

/** Give a list back to its folder: inside the folder's outline, or, where the folder has nothing else here, as what the outline goes round. */
function listsHome(plan: ScenePlan): void {
  for (const box of plan.boxes) if (box.directory.endsWith(LIST)) {
    box.directory = box.directory.slice(0, -LIST.length - 1);
    if (box.parent?.directory === box.directory) box.kind = "files";
  }
}

/** How many folders end together below a box's last card, itself included; and the rows their edges need beyond the card's own room. */
const closesOf = (box: SceneBox): number => box.kind === "lane" || box.kind === "files" ? 0 : 1 + Math.max(0, ...box.children.map(closesOf));
const rowsBelow = (closes: number): number => Math.max(0, Math.ceil((closes - 1) * FOOT / STEP));

/** A box as the solver takes it, in rows: its name takes the first, along its whole edge. */
function bandOf(box: SceneBox, back: ReadonlyMap<string, number>, width: number): PlacementBand {
  const drawn = box.kind === "directory", closes = closesOf(box), base = { key: box.key, minColumn: box.minColumn, maxColumn: box.maxColumn, row: box.row, items: box.items };
  const child = (inner: SceneBox): PlacementBand => {
    const band = bandOf(inner, back, width), more = drawn ? rowsBelow(closes) - rowsBelow(closesOf(inner)) : 0;
    return more ? { ...band, key: `${band.key}\0room`, insetTop: 0, insetBottom: more, shaped: false, items: [], rowItems: undefined, children: [band] } : band;
  };
  return { ...base, insetTop: drawn ? 1 : 0, insetBottom: rowsFor(back.get(box.key) ?? 0, width), stripColumns: box.maxColumn - box.minColumn + 1, shaped: drawn, rowItems: rowItemsOf(box), children: box.children.map(child) };
}

/** Which column of a folder its name stands on: that of its own list, or the highest of all, the first of those as high. */
function namedAt(box: SceneBox, plan: ScenePlan, piles: ReadonlyMap<string, Pile>): number {
  const own = [box, ...box.children.filter(child => child.kind === "files")].flatMap(({ items }) => items).find(id => piles.get(id)?.list && piles.get(id)!.folder === box.directory && !piles.get(id)!.beside);
  const list = own === undefined ? -1 : box.segments.findIndex(({ column }) => column === plan.items.get(own)!.column), high = Math.min(...box.segments.map(({ top }) => top));
  return list >= 0 ? list : box.segments.findIndex(({ top }) => top <= high);
}

/** The stretch of a line between two neighbouring columns, the left one of which it names. */
interface Stretch { line: string; column: number; from: PlacementWire["from"]; to: PlacementWire["to"] }
/** How often lines pass between two columns through a folder that reaches over both and holds neither end. */
function throughOf(stretches: readonly Stretch[], ends: ReadonlyMap<string, readonly [string, string]>, plan: ScenePlan, tops: ReadonlyMap<string, number>): number {
  let count = 0;
  const holds = (box: SceneBox, id: string): boolean => { for (let at: SceneBox | null = plan.items.get(id)!.box; at; at = at.parent) if (at === box) return true; return false; };
  const across = plan.boxes.filter(box => box.kind === "directory" && box.segments.length > 1);
  for (const { line, column, from, to } of stretches) {
    const a = (tops.get(from.item)! + from.offset) * STEP, b = (tops.get(to.item)! + to.offset) * STEP, [first, last] = ends.get(line)!;
    for (const box of across) {
      const left = box.segments.find(each => each.column === column), right = box.segments.find(each => each.column === column + 1);
      if (!left || !right) continue;
      const top = Math.max(left.top, right.top), bottom = Math.min(left.bottom, right.bottom);
      if (Math.min(a, b) < top && Math.max(a, b) > bottom && !holds(box, first) && !holds(box, last)) count++;
    }
  }
  return count;
}

/** One order of the picture, solved: the rows things stand in, the folders' edges, and what it all costs. */
interface Solved { plan: ScenePlan; rows: ReadonlyMap<string, number>; price: number; alignments: readonly BoundaryAlignment[] }

/** How many lines run back inside each folder, by its box: of files that use one another in a circle, those that close it. They go along the folder's foot. */
function closing(plan: ScenePlan, back: readonly PileLine[]): Map<string, number> {
  const count = new Map<string, number>();
  const round = (id: string): SceneBox[] => { const all: SceneBox[] = []; for (let box: SceneBox | null = plan.items.get(id)!.box; box; box = box.parent) if (box.kind === "directory") all.push(box); return all; };
  for (const { from, to } of back) {
    const others = round(to), home = round(from).find(box => others.includes(box));
    if (home) count.set(home.key, (count.get(home.key) ?? 0) + 1);
  }
  return count;
}

function solve(order: BranchOrder, piles: ReadonlyMap<string, Pile>, lines: readonly PileLine[], back: readonly PileLine[], pulls: readonly Pull[], before: ReadonlyMap<string, number> | null, weights: HeldWeights, alignments: readonly BoundaryAlignment[], hand: Hand | null): Solved {
  const columns = order.columns.map(ids => ids.map(id => ({ id }) as ExplorerNodePayload)), nodes = columns.flat();
  const plan = planBranches({ order, columns, subgraph: { nodes } });
  listsHome(plan);
  // The folder that everything here has in common is drawn too, also where it is the scan itself.
  if (plan.root.children.length !== 1 || plan.root.children[0].kind !== "directory") plan.root.kind = "directory";
  const heights = new Map([...piles].map(([id, pile]) => [id, pile.rows]));
  // The room for what passes is as high as the lines in it are many.
  const passing = new Map<string, number>();
  for (const { lane } of order.passages.values()) passing.set(lane, (passing.get(lane) ?? 0) + 1);
  for (const [key, box] of plan.lanes) box.slots!.forEach((slot, index, all) => heights.set(slot, weights.roadWidth ? index === all.length - 1 ? rowsFor(passing.get(key) ?? all.length, weights.roadWidth, BETWEEN_CARDS) : 0 : index % LINES_A_ROW === LINES_A_ROW - 1 || index === all.length - 1 ? 1 : 0));
  const stretches: Stretch[] = [], wires: PlacementWire[] = lines.map(({ key, from, at, to, on }) => ({ key, from: { item: from, offset: at }, to: { item: to, offset: on }, weight: 1 })).flatMap(wire => {
    const parts: PlacementWire[] = [], columnOf = (id: string): number => plan.items.get(id)!.column;
    let last = wire.from;
    for (let column = columnOf(wire.from.item) + 1; column < columnOf(wire.to.item); column++) {
      const passage = order.passages.get(`${wire.key}\0${column}`), slots = passage && plan.lanes.get(passage.lane)?.slots;
      if (!slots) continue;
      // A road keeps to the middle of the room that is left for it.
      const slot = { item: slots[passage.index], offset: weights.roadWidth ? rowsFor(passing.get(passage.lane) ?? slots.length, weights.roadWidth, BETWEEN_CARDS) / 2 : 0 };
      parts.push({ from: last, to: slot, weight: 1 });
      stretches.push({ line: wire.key, column: column - 1, from: last, to: slot });
      last = slot;
    }
    stretches.push({ line: wire.key, column: columnOf(wire.to.item) - 1, from: last, to: wire.to });
    return [...parts, { from: last, to: wire.to, weight: 1 }];
  });
  for (const { from, at, to, on, weight } of pulls) wires.push({ from: { item: from, offset: at }, to: { item: to, offset: on }, weight });
  const placed = placeBranches({ columns: plan.columns, heights, wires, bands: [{ ...bandOf(plan.root, closing(plan, back), weights.roadWidth), tightness: weights.tightness / plan.columnCount }], alignments, gap: 0, bandGap: 0, neck: NECK, evenness: weights.evenness, levelness: weights.levelness,
    ...(before ? { stood: new Map([...before].map(([id, top]) => [id, top / STEP])) } : null) });
  let high = 0;
  for (const box of plan.boxes) box.segments = placed.boxes.get(box.key)!.map(({ column, top, bottom }) => { high = Math.max(high, bottom); return { column, left: column, right: column + 1, top: top * STEP, bottom: bottom * STEP }; });
  const shape = shapeSignalsOf({ boxes: plan.boxes, tops: new Map([...placed.top].map(([id, top]) => [id, top * STEP])) }, { columns });
  const away = plan.boxes.flatMap(box => box.items.filter(id => piles.get(id)?.list && !piles.get(id)!.beside).map(id => { const round = box.kind === "directory" && box.parent ? box.parent : hostOf(box); return placed.top.get(id)! * STEP - round.segments[namedAt(round, plan, piles)].top; }));
  const pressed = hand?.folder ? plan.boxes.find(box => box.kind === "directory" && box.directory === hand.id) : undefined;
  const at = !hand ? undefined : hand.folder ? pressed?.segments[namedAt(pressed, plan, piles)].top : placed.top.has(hand.id) ? placed.top.get(hand.id)! * STEP : undefined;
  const outside = at === undefined ? 0 : Math.max(0, at - hand!.above) + Math.max(0, high * STEP - at - hand!.below);
  const lost = at === undefined ? 0 : [...piles.values()].filter(pile => pile.held && !pile.beside && pile.id !== hand!.id).reduce((sum, { id }) => { const top = placed.top.get(id)! * STEP - at; return sum + Math.max(0, -hand!.above - top) + Math.max(0, top + STEP - hand!.below); }, 0);
  const price = (weights.through ? weights.through * throughOf(stretches, new Map(lines.map(({ key, from, to }) => [key, [from, to] as const])), plan, placed.top) : 0) + LOST * lost + away.reduce((sum, far) => sum + UNDER_NAME * Math.max(0, far), 0) + OUTSIDE * outside + scoreOf({ vertical: placed.cost * STEP, crossings: order.crossings, height: high * STEP, width: 0, churn: churnOf(order.columns, before), ...shape }, weights);
  return { plan, rows: placed.top, price, alignments };
}

/** What a picture may take from the one before it: where things stood, so that what stands over what changes only for good reason. */
export interface HeldBefore { places: ReadonlyMap<string, Pick<Box, "left" | "top">> }

/**
 * What was pressed, a card or a folder's name, which stays where it is on the screen, and the room the window has above and
 * below its top, in the map's own units; and how much farther down its card the pressed line stands now that the card says more.
 */
export interface Hand { id: string; folder: boolean; above: number; below: number; lower?: number }

/** Of these lines, by their place among them, the ones that lead back in the columns the cards would take: files use one another in a circle, or a list gathers files of both sides. */
export function linesBack(cards: readonly HeldCard[], lines: readonly HeldLine[]): Set<number> {
  const { piles, inPile } = pilesOf(cards);
  const joined = lines.flatMap(({ from, at, to, on }, index): PileLine[] => { const a = inPile.get(from), b = inPile.get(to); return !a || !b || a.pile === b.pile ? [] : [{ key: String(index), from: a.pile, at, to: b.pile, on }]; });
  if (!joined.length) return new Set();
  const column = columnsOf(piles, joined, []);
  return new Set(joined.filter(({ from, to }) => column.get(from)! >= column.get(to)!).map(({ key }) => Number(key)));
}

/** Stand the cards in their folders: where each has its corner, and the folders round them, the outer ones first. */
export function layoutHeld(cards: readonly HeldCard[], lines: readonly HeldLine[], brought: readonly Brought[] = [], before: HeldBefore | null = null, { lanes = LANES, weights = WEIGHTS, starts = STARTS, turns = TURNS, straightened = STRAIGHTENED, hand = null as Hand | null } = {}): HeldLayout {
  if (!cards.length) return { places: new Map(), folders: [], price: 0 };
  const { piles, inPile } = pilesOf(cards);
  const joined: PileLine[] = lines.flatMap(({ from, at, to, on }, index) => {
    const a = inPile.get(from), b = inPile.get(to);
    return !a || !b || a.pile === b.pile ? [] : [{ key: String(index), from: lastOf(a.pile, piles), at: a.at + at, to: b.pile, on: b.at + on }];
  });
  const wide: Pull[] = [...piles.values()].flatMap(({ id, beside }) => beside ? [{ from: beside.id, at: 0, to: id, on: 0, weight: LEVEL }] : []);
  const pulls = wide.concat(brought.flatMap(({ list, at, card }): Pull[] => {
    const a = inPile.get(list), b = inPile.get(card);
    return a && b ? [{ from: lastOf(a.pile, piles), at: a.at + at, to: b.pile, on: b.at, weight: UNDER_NAME }] : [];
  }));
  // What uses such a card stands past the whole of it.
  const reach = [...piles.values()].flatMap(({ id, list, beside }): PileLine[] => beside && !list ? [{ key: id, from: beside.by > 1 ? `${beside.id}${BESIDE}${beside.by - 1}` : beside.id, at: 0, to: id, on: 0 }] : []);
  const width = CARD + lanes, column = columnsOf(piles, joined.concat(reach), pulls), first = Math.min(...column.values()), count = Math.max(...column.values()) - first + 1;
  const ranked = Array.from({ length: count }, (_, index): string[] => [...piles.keys()].filter(id => column.get(id)! - first === index));
  const forward = joined.filter(({ from, to }) => column.get(from)! < column.get(to)!), back = joined.filter(line => !forward.includes(line));
  const tops = before && new Map([...before.places].flatMap(([id, { top }]) => piles.has(named(id)) ? [[named(id), top] as const] : []));
  // Everything that stood is tied to what was pressed, or else to the first thing held, by how far apart the two stood.
  const pressed = hand && !hand.folder ? inPile.get(hand.id)?.pile : undefined, from = pressed !== undefined && tops?.has(pressed) ? pressed : [...piles.values()].find(({ id, held: isHeld }) => isHeld && tops?.has(id))?.id;
  const stood = from === undefined ? 0 : tops!.get(from)! - (from === pressed ? hand!.lower ?? 0 : 0);
  const stays = !weights.stay || from === undefined ? pulls : pulls.concat([...tops!].flatMap(([to, top]) => to === from ? [] : [{ from, at: Math.round((top - stood) / STEP), to, on: 0, weight: weights.stay }]));
  const input = {
    columns: ranked, directoryOf: (id: string) => orderedFrom(piles.get(id)!), rows: new Map([...piles].map(([id, { rows }]) => [id, Array.from({ length: rows }, (_, row) => String(row))])),
    edges: forward.map(({ key, from, at, to, on }): ForwardReference => ({ key, provider: from, consumer: to, pin: `${from}\0${at}`, providerRow: String(at), consumerRow: String(on) }))
  };
  const held = !hand ? null : hand.folder ? hand : inPile.has(hand.id) ? { ...hand, id: inPile.get(hand.id)!.pile, above: hand.above + inPile.get(hand.id)!.at * STEP, below: hand.below - inPile.get(hand.id)!.at * STEP } : null;
  let best: { order: BranchOrder; solved: Solved } | null = null;
  const tried = new Set<string>();
  /** Lay one order out, and keep it where it is the cheapest yet. */
  const attempt = (options: Pick<OrderInput, "sweeps" | "seed" | "start" | "heights">): boolean => {
    const order = orderBranches({ ...input, ...options });
    const same = JSON.stringify([order.columns, [...order.lanes.keys()]]);
    if (tried.has(same)) return false;
    tried.add(same);
    const solved = solve(order, piles, forward, back, stays, tops, weights, [], held);
    if (best && solved.price >= best.solved.price - 1e-6) return false;
    best = { order, solved };
    return true;
  };
  // The picture that stands is itself one of those to beat.
  if (tops?.size) attempt({ sweeps: 0, heights: new Map([...piles].flatMap(([id, { rows }]) => tops.has(id) ? [[id, tops.get(id)! / STEP + rows / 2] as const] : [])) });
  for (const start of candidateStarts(starts, null, tops, ranked)) attempt(startOrder(start));
  // Upside down the lines are as short, and the window may have more room for it so.
  if (held) attempt({ start: best!.order.columns.map(ids => [...ids].reverse()), sweeps: 0 });
  // No line says where a list goes: try each above and below what its folder holds.
  for (const { id, list, beside } of piles.values()) if (list && !beside) for (const side of [-1, 1]) {
    const isIt = (one: string): number => Number(one === id || piles.get(one)!.beside?.id === id);
    attempt({ start: best!.order.columns.map(ids => [...ids].sort((a, b) => side * (isIt(b) - isIt(a)))), sweeps: 0 });
  }
  // From the cheapest of these, neighbours change places, a card with a card or a folder with a folder, while that is cheaper.
  for (let left = turns, again = true; again && left > 0;) {
    again = false;
    for (const start of neighbours(best!.order)) {
      if (left-- <= 0) break;
      if (attempt({ start, sweeps: 0 })) again = true;
    }
  }
  const { order } = best!;
  let { solved } = best!;
  // A step in a folder's edge is straightened wherever that is worth what the lines then cost more.
  for (let left = straightened, again = true; again && left > 0;) {
    again = false;
    for (const alignments of alignmentCandidates({ boxes: solved.plan.boxes })) {
      if (left-- <= 0) break;
      const straight = solve(order, piles, forward, back, stays, tops, weights, alignments, held);
      if (straight.price < solved.price - 1e-6) { solved = straight; again = true; break; }
    }
  }
  return drawn(solved, piles, new Map(cards.map(card => [card.id, card])), first, width);
}

/** The solved rows as boxes on the map. The edges of folders as far out as each other lie on one line, whatever is in them. */
function drawn({ plan, rows, price }: Solved, piles: ReadonlyMap<string, Pile>, cards: ReadonlyMap<string, HeldCard>, first: number, width: number): HeldLayout {
  const places = new Map<string, Box>(), folders: HeldFolder[] = [], whole = plan.root.kind === "directory" ? plan.root : plan.root.children[0], deep = closesOf(whole);
  // The edges of folders on both sides of the room between two columns leave the middle of it free, however deep they lie.
  const side = Math.min(SIDE, Math.floor((width - CARD - SIDE / 2) / 2 / deep));
  for (const { id, column } of plan.items.values()) for (const card of piles.get(id)!.cards)
    places.set(card.id, { left: (first + column) * width, top: (rows.get(id)! + card.at) * STEP, width: CARD + ((cards.get(card.id)!.wide ?? 1) - 1) * width, height: cards.get(card.id)!.rows * STEP - BELOW });
  const itemsOf = (box: SceneBox): string[] => [...box.kind === "lane" ? [] : box.items.flatMap(id => piles.get(id)!.cards.map(card => card.id)), ...box.children.flatMap(itemsOf)];
  const visit = (box: SceneBox, above: string | null, depth: number): void => {
    const reach = side * (deep - depth), closes = closesOf(box), foot = closes * FOOT - BELOW - rowsBelow(closes) * STEP;
    const segments = box.segments.map(({ column, top, bottom }): OutlineSegment => ({ left: (first + column) * width - reach, right: (first + column) * width + CARD + reach, top: top + STEP - HEAD, bottom: bottom + foot }));
    const left = segments[0].left, top = Math.min(...segments.map(each => each.top));
    folders.push({ directory: box.directory, name: above === null || above === "" ? box.directory : box.directory.slice(above.length + 1), depth, holds: itemsOf(box), segments, named: namedAt(box, plan, piles), beside: reach - side / 2,
      left, top, width: segments.at(-1)!.right - left, height: Math.max(...segments.map(each => each.bottom)) - top });
    for (const child of box.children) if (child.kind === "directory") visit(child, box.directory, depth + 1);
  };
  visit(whole, null, 0);
  return { places, folders: folders.sort((a, b) => a.depth - b.depth), price };
}
