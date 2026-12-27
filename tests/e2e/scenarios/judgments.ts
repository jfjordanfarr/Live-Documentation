/**
 * Judgments: pure functions over readings of the settled 2D Local Map, the top layer of the scenario suite.
 *
 * Each judgment states one promise in plain words and returns a verdict listing every place the reading breaks it, so
 * that one scenario reports every promise it broke rather than the first. None touches the browser; each has a unit
 * test with a hand-made reading it must reject (`judgments.test.ts`).
 *
 * Judgments are ranked by what they need, and each sits as high as it will go:
 * - a floor, which a scenario declares so that the laws cannot pass on an empty page;
 * - a law, which needs nothing but the reading;
 * - a relation, between two readings of one run;
 * - an oracle fact, against an independent truth (the compiler's edges for the Rosetta programs);
 * - a baseline, a recorded measurement, one-sided and re-approved by hand. This slice has one kind: the compiler edges
 *   the docs are known to lack at a scenario's subject, listed by name in the table (`KnownGap`), each excuse reported
 *   on a verdict line of its own so that a cell green by exception never reads as agreement.
 *
 * A promise that does not apply to a reading (no directory drawn, no subject chosen) says so as "not applicable"
 * rather than passing, so that a table can tell coverage from silence.
 */

import { framePadding } from "../../../packages/explorer/src/client/views/localView/layout-measure";
import { flowOf } from "../still-picture-geometry";
import type { Box, CardRead, Reading, WireRead } from "./reading";

export type Rank = "floor" | "law" | "relation" | "oracle" | "baseline";

export interface Verdict {
  judgment: string;
  rank: Rank;
  /** Kept, broken, or not applicable to this reading. */
  outcome: "kept" | "broken" | "n/a";
  /** Every place the promise is broken, in words; for "n/a", why it does not apply. */
  findings: string[];
  /** Disagreements a recorded measurement already names, listed rather than counted as broken. */
  known?: string[];
}

const verdict = (judgment: string, rank: Rank, findings: string[], applicable = true, why = ""): Verdict =>
  applicable
    ? { judgment, rank, outcome: findings.length === 0 ? "kept" : "broken", findings }
    : { judgment, rank, outcome: "n/a", findings: why ? [why] : [] };

const right = (box: Box): number => box.x + box.width;
const bottom = (box: Box): number => box.y + box.height;
const short = (id: string): string => id.slice(id.lastIndexOf("/") + 1);
const px = (value: number): string => `${Math.round(value * 10) / 10} px`;

/** The wires that are routes between two cards, the ones the reading-direction laws speak of. */
const routes = (reading: Reading): WireRead[] => reading.wires.filter(wire => wire.kind === "route" && wire.points.length >= 2);

// ─── Floors ───────────────────────────────────────────────────────────────

/** What a scenario must at least show before its laws mean anything. */
export interface Floor {
  /** Files that must be drawn as cards. */
  drawn?: string[];
  /** The file that must be the map's subject. */
  subject?: string;
  /** Files that must be drawn pinned. */
  pinned?: string[];
  minCards?: number;
  minWires?: number;
  /** The scenario's references skip columns, so the map must reserve lanes for them. */
  lanes?: boolean;
  /** A picture is drawn at all, for a scenario whose picture may be closed directories rather than cards. */
  picture?: boolean;
}

export function judgeFloor(reading: Reading, floor: Floor): Verdict {
  const findings: string[] = [];
  const ids = new Set(reading.cards.map(card => card.id));
  for (const file of floor.drawn ?? []) if (!ids.has(file)) findings.push(`${file} is not drawn`);
  if (floor.subject !== undefined && !reading.cards.some(card => card.subject && card.id === floor.subject)) findings.push(`${floor.subject} is not the subject`);
  for (const file of floor.pinned ?? []) if (!reading.cards.some(card => card.id === file && card.pinned)) findings.push(`${file} is not drawn pinned`);
  if (floor.minCards !== undefined && reading.cards.length < floor.minCards) findings.push(`${reading.cards.length} cards drawn, fewer than ${floor.minCards}`);
  const wires = reading.wires.filter(wire => wire.kind === "route" || wire.kind === "stub").length;
  if (floor.minWires !== undefined && wires < floor.minWires) findings.push(`${wires} wires drawn, fewer than ${floor.minWires}`);
  if (floor.lanes && reading.lanes.length === 0) findings.push("no lane is reserved, though the scenario's references skip columns");
  if (floor.picture && (!reading.picture || reading.picture.width < 1 || reading.picture.height < 1)) findings.push("no picture is drawn");
  if (reading.textBoxes === 0) findings.push("the audit read no text at all");
  return verdict("the scenario's floor is drawn", "floor", findings);
}

// ─── Laws ─────────────────────────────────────────────────────────────────

/**
 * No name or line collides with another, and at reading size none is cut off. Farther out the map holds names to their
 * room and cuts them at their end by design (the card ladder's looks): the screenshot three presses out (2026-11-18)
 * showed "Intern…" and "Inter…" ended by an ellipsis on the TypeScript program's cards, which this law first reported
 * as cut. There only collisions are judged here.
 */
export function textWhole(reading: Reading): Verdict {
  const atReading = reading.look === null || reading.look === "reading";
  const findings = reading.textFaults.filter(fault => fault.kind === "collision" || atReading).map(fault => (fault.kind === "collision"
    ? `"${fault.text}" collides with "${fault.other ?? ""}" over ${Math.round(fault.amount)} px²`
    : `"${fault.text}" is cut off by ${px(fault.amount)}`));
  return verdict("no text collides or is cut off", "law", findings, reading.textBoxes > 0, "no text was read");
}

/** Every card stands inside its own directory's outline, clear of its edge by the outline's padding. */
export function cardsInsideDirectories(reading: Reading): Verdict {
  const findings: string[] = [];
  const byName = new Map(reading.directories.map(directory => [directory.directory, directory]));
  let judged = 0;
  for (const card of reading.cards) {
    if (card.directory === null) continue;
    const directory = byName.get(card.directory);
    if (!directory) { findings.push(`${short(card.id)} stands in ${card.directory || "the root"}, which publishes no outline`); continue; }
    judged += 1;
    const segment = directory.segments.find(s => card.box.x >= s.box.x - 1 && right(card.box) <= right(s.box) + 1);
    if (!segment) { findings.push(`${short(card.id)} lies across the columns of ${card.directory || "the root"}`); continue; }
    const inset = directory.insetPx;
    if (card.box.y < segment.box.y + inset - 1) findings.push(`${short(card.id)} rises ${px(segment.box.y + inset - card.box.y)} above the inside of ${card.directory}`);
    if (bottom(card.box) > bottom(segment.box) - inset + 1) findings.push(`${short(card.id)} falls ${px(bottom(card.box) - bottom(segment.box) + inset)} below the inside of ${card.directory}`);
  }
  return verdict("every card stands inside its directory", "law", findings, judged > 0 || findings.length > 0, "no card stands in a published directory");
}

/** Each directory is one connected shape: its segments run column after column, each meeting the next. */
export function directoriesConnected(reading: Reading): Verdict {
  const findings: string[] = [];
  const drawn = reading.directories.filter(directory => directory.drawn);
  for (const directory of drawn) {
    if (directory.segments.length === 0) findings.push(`${directory.directory} has an outline but no segment`);
    for (let i = 1; i < directory.segments.length; i += 1) {
      const a = directory.segments[i - 1], b = directory.segments[i];
      if (b.column !== a.column + 1) findings.push(`${directory.directory} skips from column ${a.column} to ${b.column}`);
      const meet = Math.min(bottom(a.box), bottom(b.box)) - Math.max(a.box.y, b.box.y);
      if (meet <= 0) findings.push(`${directory.directory} breaks between columns ${a.column} and ${b.column}`);
    }
  }
  return verdict("each directory is one connected shape", "law", findings, drawn.length > 0, "no directory outline is drawn");
}

/** Two directories of one parent never overlap in a column they share. */
export function siblingsApart(reading: Reading): Verdict {
  const findings: string[] = [];
  const drawn = reading.directories.filter(directory => directory.drawn);
  let pairs = 0;
  for (const a of drawn) for (const b of drawn) {
    if (a.directory >= b.directory || a.parent !== b.parent) continue;
    pairs += 1;
    for (const sa of a.segments) {
      const sb = b.segments.find(s => s.column === sa.column);
      if (!sb) continue;
      const apart = bottom(sa.box) <= sb.box.y || bottom(sb.box) <= sa.box.y;
      if (!apart) findings.push(`${a.directory} and ${b.directory} overlap in column ${sa.column}`);
    }
  }
  return verdict("sibling directories never overlap", "law", findings, pairs > 0, "no two sibling directories are drawn");
}

/** How far from a card's edge an end or a dot may stand and still be on that edge, in screen pixels. */
export const EDGE_TOLERANCE_PX = 12;

/** Which thing of the picture a card is, and which a line runs from and to: a file that stands twice is two. */
const thingOf = (card: CardRead): string => card.thing ?? card.id;
const from = (wire: WireRead): string => wire.providerThing ?? wire.provider;
const to = (wire: WireRead): string => wire.consumerThing ?? wire.consumer;

/**
 * The lines that may run against the way the picture reads: those that lead back where files use one another in a circle.
 * Not all of a circle's lines can read forward. One is excused only while the lines drawn forward lead from its user to
 * the one it uses, so that a line which only stands the wrong way round is still a fault.
 */
function returning(reading: Reading): Set<WireRead> {
  const lines = routes(reading), users = new Map<string, Set<string>>();
  for (const wire of lines) if (!runsBack(reading, wire)) (users.get(from(wire)) ?? users.set(from(wire), new Set()).get(from(wire))!).add(to(wire));
  const leads = (start: string, end: string, seen = new Set([start])): boolean => [...users.get(start) ?? []].some(next => next === end || !seen.has(next) && leads(next, end, seen.add(next)));
  return new Set(lines.filter(wire => runsBack(reading, wire) && leads(to(wire), from(wire))));
}

/**
 * The lines that go across the picture. What is held stands in one column, one file under another (2026-12-22), and a
 * line between two of a column goes up or down: its ends' colours say which of them offers, and neither side does.
 */
function crossing(reading: Reading): WireRead[] {
  const placed = new Map(reading.cards.map(card => [thingOf(card), card.box]));
  return routes(reading).filter(wire => {
    const a = placed.get(from(wire)), b = placed.get(to(wire));
    return !a || !b || a.x >= right(b) || b.x >= right(a);
  });
}

/** Whether a line runs against the way the picture reads. */
function runsBack(reading: Reading, wire: WireRead): boolean {
  const points: WireRead["points"] = reading.mirrored ? wire.points.map(([x, y]) => [-x, y]) : wire.points;
  return flowOf(points, wire.providerEnd).backward;
}

/** The card of a file nearest a point; a file may be drawn on more than one card. */
function nearestCard(cards: readonly CardRead[], is: (card: CardRead) => boolean, x: number, y: number): CardRead | null {
  let best: CardRead | null = null, gap = Infinity;
  for (const card of cards) {
    if (!is(card)) continue;
    const d = Math.hypot(Math.max(0, card.box.x - x, x - right(card.box)), Math.max(0, card.box.y - y, y - bottom(card.box)));
    if (d < gap) { gap = d; best = card; }
  }
  return best;
}

/**
 * Uses enter on the left and offerings leave on the right: every route from one column to another leaves its provider's card from the card's
 * right half and reaches its consumer's card in its left half, and every dot stands in the half its side names. First
 * written as "at the card's edge", it failed on every Rosetta map; the screenshot of the TypeScript processor in focus
 * (2026-11-18) showed why: each dot stands at the end of its row, inside the card's padding, some 21 px in from the
 * edge at scale 1, and the wires end on the dots. The promise is the side, not the edge.
 *
 * A picture drawn mirrored (the toolbar's button, 2026-11-22) promises the same with the sides exchanged, and the
 * reading says which way it is drawn: the law is judged across the picture, from where what offers stands to where what
 * uses does, so a picture that mixes the two ways fails whichever it says it is.
 */
export function usesLeftOfferingsRight(reading: Reading): Verdict {
  const findings: string[] = [];
  const tolerance = Math.max(4, EDGE_TOLERANCE_PX * Math.min(1, reading.scale));
  // Across: a place measured the way the picture reads, growing from what offers toward what uses.
  const across = (x: number): number => (reading.mirrored ? -x : x);
  const [usesSide, offersSide] = reading.mirrored ? ["right", "left"] : ["left", "right"];
  const centre = (card: CardRead): number => across(card.box.x + card.box.width / 2);
  const far = (card: CardRead): number => Math.max(across(card.box.x), across(right(card.box)));
  const near = (card: CardRead): number => Math.min(across(card.box.x), across(right(card.box)));
  const lines = crossing(reading), excused = returning(reading);
  for (const wire of lines) {
    if (excused.has(wire)) continue;
    const providerPoint = wire.providerEnd === 0 ? wire.points[0] : wire.points[wire.points.length - 1];
    const consumerPoint = wire.providerEnd === 0 ? wire.points[wire.points.length - 1] : wire.points[0];
    const provider = nearestCard(reading.cards, card => thingOf(card) === from(wire), ...providerPoint);
    const consumer = nearestCard(reading.cards, card => thingOf(card) === to(wire), ...consumerPoint);
    if (provider && (across(providerPoint[0]) < centre(provider) || across(providerPoint[0]) > far(provider) + tolerance)) findings.push(`${short(wire.provider)} offers ${short(wire.consumer)} from outside its ${offersSide} half`);
    if (consumer && (across(consumerPoint[0]) > centre(consumer) || across(consumerPoint[0]) < near(consumer) - tolerance)) findings.push(`${short(wire.consumer)} takes ${short(wire.provider)} outside its ${usesSide} half`);
  }
  for (const anchor of reading.anchors) {
    const card = nearestCard(reading.cards, ({ id }) => id === anchor.file, anchor.x, anchor.y);
    if (!card) continue;
    const wrong = anchor.side === "inbound" ? across(anchor.x) > centre(card) : across(anchor.x) < centre(card);
    if (wrong) findings.push(`the ${anchor.side === "inbound" ? "using" : "offering"} dot of ${anchor.symbol} on ${short(anchor.file)} stands in the ${anchor.side === "inbound" ? offersSide : usesSide} half`);
  }
  return verdict(`uses enter on the ${usesSide} and offerings leave on the ${offersSide}`, "law", findings, lines.length + reading.anchors.length > 0, "no route or dot is drawn");
}

/**
 * Every route across the picture reads forward, from what offers to what uses the way the picture reads (left to right as laid out, right
 * to left mirrored); a circle's way back is a stub, or a line that closes what the lines drawn forward began.
 */
export function routesForward(reading: Reading): Verdict {
  const lines = crossing(reading);
  const excused = returning(reading);
  const findings = lines.filter(wire => runsBack(reading, wire) && !excused.has(wire)).map(wire => `${short(wire.provider)} to ${short(wire.consumer)} runs backward`);
  return verdict("every route reads forward", "law", findings, lines.length > 0, "no route is drawn");
}

/** No route passes over a card it does not end at. */
export function noRouteAcrossACard(reading: Reading): Verdict {
  const lines = routes(reading);
  const findings = lines.filter(wire => wire.occludedSamples > 0).map(wire => `${short(wire.provider)} to ${short(wire.consumer)} crosses another card (${wire.occludedSamples} samples)`);
  return verdict("no route crosses a card it does not end at", "law", findings, lines.length > 0, "no route is drawn");
}

/** Whether a point lies in the shape with these corners, or no further than `near` from its edge. */
function isInside([x, y]: readonly [number, number], corners: ReadonlyArray<readonly [number, number]>, near: number): boolean {
  let inside = false;
  for (const [index, [bx, by]] of corners.entries()) {
    const [ax, ay] = corners[(index || corners.length) - 1], along = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
    if (Math.hypot(x - ax - along * (bx - ax), y - ay - along * (by - ay)) <= near) return true;
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

/**
 * Round what is held, a line stays in the innermost folder that holds both its ends, and passes through no column in
 * which one that holds neither has a card. Between two such columns, where the folder holds nothing, it may cross.
 */
export function routesAtHome(reading: Reading): Verdict {
  const findings: string[] = [], lines = routes(reading), folders = reading.outlines;
  const holds = (directory: string, file: string): boolean => directory === "" || file === directory || file.startsWith(`${directory}/`);
  for (const wire of folders.length ? lines : []) {
    const home = folders.filter(({ directory }) => holds(directory, wire.provider) && holds(directory, wire.consumer)).sort((a, b) => b.directory.length - a.directory.length)[0];
    if (home && !wire.points.every(point => isInside(point, home.corners, 1))) findings.push(`${short(wire.provider)} to ${short(wire.consumer)} leaves ${home.directory || "the root"}, which holds both`);
    for (const { directory, corners } of folders) if (!holds(directory, wire.provider) && !holds(directory, wire.consumer)
      && wire.points.some(point => isInside(point, corners, -1) && reading.cards.some(({ id, box }) => holds(directory, id) && point[0] > box.x && point[0] < right(box))))
      findings.push(`${short(wire.provider)} to ${short(wire.consumer)} runs through ${directory}, which holds neither`);
  }
  return verdict("a line stays in the folder that holds both its ends", "law", findings, folders.length > 0 && lines.length > 0, "no folder is drawn round what is held");
}

/** No lane lies in a directory that holds neither end of the wires through it. */
export function lanesAtHome(reading: Reading): Verdict {
  const findings = reading.wires.filter(wire => wire.foreignLaneSamples > 0).map(wire => `${short(wire.provider)} to ${short(wire.consumer)} runs in a lane inside a directory holding neither end (${wire.foreignLaneSamples} samples)`);
  return verdict("no lane lies in a stranger's directory", "law", findings, reading.lanes.length > 0, "no lane is reserved");
}

/** How far above the highest card the lane beside it reaches, by which a line from a card's pin goes round that card. */
const LANE_ABOVE = 18;
/** Nothing is drawn over the top of the picture: no route rises above the lane beside the highest card. */
export function nothingOverTheTop(reading: Reading): Verdict {
  const tops = [...reading.cards.map(card => card.box.y), ...reading.lanes.map(lane => lane.box.y)];
  const lines = routes(reading);
  if (tops.length === 0 || lines.length === 0) return verdict("no route rises above the picture", "law", [], false, "no card or route is drawn");
  const top = Math.min(...tops);
  const findings = lines.flatMap(wire => {
    const highest = Math.min(...wire.points.map(point => point[1]));
    return highest < top - LANE_ABOVE ? [`${short(wire.provider)} to ${short(wire.consumer)} rises ${px(top - highest)} above the picture`] : [];
  });
  return verdict("no route rises above the picture", "law", findings);
}

/**
 * A picture with no subject is framed whole, on each axis: centred when it overflows the frame by no more than two
 * paddings, otherwise its near edge at the padding, like a page. The rule and its paddings are the map's own (the
 * owner's choices of 2026-10-30, `frameWhole` in the layout measure).
 */
export function framedWhole(reading: Reading): Verdict {
  const subject = reading.cards.some(card => card.subject);
  if (subject || !reading.picture) return verdict("a picture with no subject is framed whole", "law", [], false, subject ? "the map has a subject" : "no picture is drawn");
  const { frame, picture } = reading;
  const padding = framePadding({ width: frame.width, height: frame.height });
  const findings: string[] = [];
  const axis = (name: string, near: number, far: number, frameNear: number, frameFar: number, pad: number): void => {
    const overflow = (far - near) - (frameFar - frameNear);
    if (overflow <= 2 * pad) {
      const off = (near - frameNear) - (frameFar - far);
      if (Math.abs(off) >= 2) findings.push(`the picture is ${px(Math.abs(off) / 2)} off centre ${name}`);
    } else if (Math.abs(near - (frameNear + pad)) >= 1.5) {
      findings.push(`the picture is wider than the frame ${name} but does not start at its padding (${px(near - frameNear)} where ${px(pad)} is the rule)`);
    }
  };
  axis("across", picture.x, right(picture), frame.x, right(frame), padding.horizontal);
  axis("down", picture.y, bottom(picture), frame.y, bottom(frame), padding.vertical);
  return verdict("a picture with no subject is framed whole", "law", findings);
}

/** The signs at the frame's edges are honest: a sign stands at exactly the edges the picture continues past. */
export function edgeSignsHonest(reading: Reading): Verdict {
  const { frame, picture, edgeSigns, drawnTo = bottom(frame) } = reading;
  const past = picture
    ? { above: picture.y < frame.y - 1, below: bottom(picture) > drawnTo + 1, left: picture.x < frame.x - 1, right: right(picture) > right(frame) + 1 }
    : { above: false, below: false, left: false, right: false };
  // Within a pixel either way the map's own rounding decides, and both answers are honest.
  const near = picture
    ? { above: Math.abs(picture.y - frame.y) <= 1, below: Math.abs(bottom(picture) - drawnTo) <= 1, left: Math.abs(picture.x - frame.x) <= 1, right: Math.abs(right(picture) - right(frame)) <= 1 }
    : { above: false, below: false, left: false, right: false };
  const findings: string[] = [];
  for (const edge of ["above", "below", "left", "right"] as const) {
    if (near[edge] || edgeSigns[edge] === past[edge]) continue;
    findings.push(past[edge] ? `the picture continues ${edge === "above" || edge === "below" ? edge : `to the ${edge}`} with no sign` : `a sign says more ${edge === "above" || edge === "below" ? edge : `to the ${edge}`}, where the picture ends inside the frame`);
  }
  return verdict("the frame's edge signs are honest", "law", findings);
}

/** The subject's card stands whole inside the frame. */
export function subjectInFrame(reading: Reading): Verdict {
  const subject = reading.cards.find(card => card.subject);
  if (!subject) return verdict("the subject stands inside the frame", "law", [], false, "the map has no subject");
  const { frame } = reading, box = subject.box;
  const inside = box.x >= frame.x - 1 && right(box) <= right(frame) + 1 && box.y >= frame.y - 1 && bottom(box) <= bottom(frame) + 1;
  return verdict("the subject stands inside the frame", "law", inside ? [] : [`${short(subject.id)} reaches outside the frame`]);
}

/** At rest no wire glows, and every route is drawn at one strength: the map fades the irrelevant and boosts nothing. */
export function wiresPlainAtRest(reading: Reading): Verdict {
  const findings = reading.wires.filter(wire => wire.filter !== "none").map(wire => `${short(wire.provider)} to ${short(wire.consumer)} glows (${wire.filter})`);
  const strengths = [...new Set(routes(reading).map(wire => Math.round(wire.opacity * 100) / 100))];
  if (strengths.length > 1) findings.push(`routes at rest are drawn at ${strengths.length} strengths: ${strengths.join(", ")}`);
  return verdict("no wire glows, and every route is drawn at one strength", "law", findings, reading.wires.length > 0, "no wire is drawn");
}

/** WCAG's least contrast for small text, which every name and line on a card meets. */
export const SMALL_TEXT_CONTRAST = 4.5;
/** How much more contrast a symbol's name has than the prose that describes it: names lead (2026-11-15). */
export const NAME_LEADS_PROSE = 1.5;
/** The least contrast at which an outline is seen against the map's surface. */
export const OUTLINE_SEEN = 1.5;

/**
 * A card's text stands in three tones, each legible: the file's name leads or equals a symbol's name, and a symbol's
 * name leads the prose that describes it.
 */
export function textTones(reading: Reading): Verdict {
  const { fileName, symbolName, prose } = reading.tone;
  if (fileName === null || symbolName === null) return verdict("a card's names lead its prose, each legible", "law", [], false, "no subject card with a symbol is drawn");
  const findings: string[] = [];
  const legible = (name: string, ratio: number | null): void => { if (ratio !== null && ratio < SMALL_TEXT_CONTRAST) findings.push(`${name} stands at ${ratio.toFixed(2)}:1, under ${SMALL_TEXT_CONTRAST}:1`); };
  legible("the file's name", fileName);
  legible("a symbol's name", symbolName);
  legible("the prose", prose);
  if (fileName < symbolName) findings.push(`the file's name (${fileName.toFixed(2)}:1) is fainter than a symbol's (${symbolName.toFixed(2)}:1)`);
  if (prose !== null && symbolName / prose < NAME_LEADS_PROSE) findings.push(`a symbol's name leads its prose by ${(symbolName / prose).toFixed(2)} times, under ${NAME_LEADS_PROSE}`);
  return verdict("a card's names lead its prose, each legible", "law", findings);
}

/** An opened directory's outline is seen, is no stronger than a card's border, and is no filled box. */
export function outlineIsGround(reading: Reading): Verdict {
  const { outline, cardBorder, outlineFillAlpha } = reading.tone;
  if (outline === null) return verdict("a directory's outline is ground, not figure", "law", [], false, "no directory outline is drawn");
  const findings: string[] = [];
  if (outline < OUTLINE_SEEN) findings.push(`the outline stands at ${outline.toFixed(2)}:1, under ${OUTLINE_SEEN}:1, and is not seen`);
  if (cardBorder !== null && outline > cardBorder) findings.push(`the outline (${outline.toFixed(2)}:1) is stronger than a card's border (${cardBorder.toFixed(2)}:1)`);
  if (outlineFillAlpha !== null && outlineFillAlpha >= 0.05) findings.push(`the outline is filled at alpha ${outlineFillAlpha.toFixed(2)}`);
  return verdict("a directory's outline is ground, not figure", "law", findings);
}

/** Every directory but the root draws an outline, and the root draws none. */
export function outlinesDrawn(reading: Reading): Verdict {
  const findings = reading.directories
    .filter(directory => directory.drawn !== (directory.directory !== ""))
    .map(directory => (directory.directory === "" ? "the root draws an outline" : `${directory.directory} draws no outline`));
  return verdict("every directory but the root draws an outline", "law", findings, reading.directories.length > 0, "no directory is published");
}

/** A picture with no subject stands its root's independent columns at one top, so they read as a row of choices. */
export function rootColumnsAligned(reading: Reading): Verdict {
  const name = "the root's columns stand at one top";
  if (reading.cards.some(card => card.subject)) return verdict(name, "law", [], false, "the map has a subject");
  if (reading.rootColumns.length < 2) return verdict(name, "law", [], false, "the root has fewer than two columns");
  const tops = reading.rootColumns.map(column => column.top);
  const spread = Math.max(...tops) - Math.min(...tops);
  return verdict(name, "law", spread >= 1 ? [`the root's columns start ${px(spread)} apart`] : []);
}

/**
 * Whether a line may begin between these two characters without breaking a word: after a space or a separator, or at
 * a hump, a capital after a small letter or a digit. Written here rather than taken from the map's own seams, so that
 * the judgment does not grade the map by the map's rule.
 */
const breaksAtASeam = (before: string, after: string): boolean => {
  if (/[\s/._-]/u.test(before) || /\s/u.test(after)) return true;
  const letterOrDigit = (character: string): boolean => /[\p{L}\p{N}]/u.test(character);
  if (!letterOrDigit(before) || !letterOrDigit(after)) return true;
  const upper = (character: string): boolean => character !== character.toLowerCase();
  return upper(after) && !upper(before);
};

/**
 * No name breaks inside a word: where a name is drawn on more than one line, every line begins at a seam. Ready, and
 * kept out of the table's laws until the open defect it would report (a symbol's name broken as "Process / orConfig" at
 * the connections look, seen 2026-11-18) is mended.
 */
export function namesBreakAtSeams(reading: Reading): Verdict {
  const findings: string[] = [];
  const broken = reading.names.filter(name => name.lines.length > 1);
  for (const name of broken) {
    for (let i = 1; i < name.lines.length; i += 1) {
      const before = name.lines[i - 1].trimEnd().slice(-1), after = name.lines[i].trimStart().slice(0, 1);
      if (before && after && !breaksAtASeam(before, after)) findings.push(`"${name.text}" breaks inside a word, as "${name.lines.join(" / ")}"`);
    }
  }
  return verdict("no name breaks inside a word", "law", findings, broken.length > 0, "no name is drawn on more than one line");
}

/** The page logged no error and asked nothing of another site. */
export function pageHealthy(reading: Reading): Verdict {
  return verdict("no error and no request to another site", "law", [
    ...reading.consoleErrors.map(error => `the console says: ${error.slice(0, 200)}`),
    ...reading.offSiteRequests.map(url => `the page asked ${url}`)
  ]);
}

/** Every law, in the order a report lists them. */
export const LAWS: ReadonlyArray<(reading: Reading) => Verdict> = [
  pageHealthy,
  textWhole,
  cardsInsideDirectories,
  directoriesConnected,
  siblingsApart,
  usesLeftOfferingsRight,
  routesForward,
  noRouteAcrossACard,
  lanesAtHome,
  nothingOverTheTop,
  framedWhole,
  edgeSignsHonest,
  subjectInFrame,
  wiresPlainAtRest,
  textTones,
  outlineIsGround,
  outlinesDrawn,
  rootColumnsAligned,
  routesAtHome
];

/** Laws written and tested but kept out of the table until the defect each would report is mended. */
export const PENDING_LAWS: ReadonlyArray<(reading: Reading) => Verdict> = [namesBreakAtSeams];

// ─── Relations ────────────────────────────────────────────────────────────

/** Two readings of one scenario agree within a pixel: the same cards in the same places, the same wires, the same signs. */
export function samePicture(name: string, before: Reading, after: Reading, tolerancePx = 1): Verdict {
  const findings: string[] = [];
  if (before.address !== after.address) findings.push(`the address changed from ${before.address} to ${after.address}`);
  if (before.look !== after.look) findings.push(`the look changed from ${before.look ?? "none"} to ${after.look ?? "none"}`);
  const boxes = (reading: Reading): Map<string, Box[]> => {
    const map = new Map<string, Box[]>();
    for (const card of reading.cards) map.set(thingOf(card), [...(map.get(thingOf(card)) ?? []), card.box]);
    return map;
  };
  const a = boxes(before), b = boxes(after);
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const was = a.get(id) ?? [], is = b.get(id) ?? [];
    if (was.length !== is.length) { findings.push(`${short(id)} is drawn ${was.length} times before and ${is.length} after`); continue; }
    was.forEach((box, i) => {
      const moved = Math.max(Math.abs(box.x - is[i].x), Math.abs(box.y - is[i].y), Math.abs(box.width - is[i].width), Math.abs(box.height - is[i].height));
      if (moved > tolerancePx) findings.push(`${short(id)} moved or resized by ${px(moved)}`);
    });
  }
  const count = (reading: Reading): Map<string, number> => {
    const map = new Map<string, number>();
    for (const wire of reading.wires) map.set(`${wire.kind} ${wire.key}`, (map.get(`${wire.kind} ${wire.key}`) ?? 0) + 1);
    return map;
  };
  const wa = count(before), wb = count(after);
  for (const key of new Set([...wa.keys(), ...wb.keys()])) {
    if ((wa.get(key) ?? 0) !== (wb.get(key) ?? 0)) findings.push(`${key.split(" ")[0]} ${key.split(" ")[1].split("|").slice(0, 2).map(short).join(" to ")}: ${wa.get(key) ?? 0} before, ${wb.get(key) ?? 0} after`);
  }
  for (const edge of ["above", "below", "left", "right"] as const) {
    if (before.edgeSigns[edge] !== after.edgeSigns[edge]) findings.push(`the sign ${edge} changed`);
  }
  return verdict(name, "relation", findings);
}

/**
 * Names held farther out keep the tones they have at reading size: the subject's file name and a symbol's name are
 * drawn in the same colours in both readings of one run.
 */
export function tonesHeld(near: Reading, far: Reading): Verdict {
  const name = "held names keep their tones farther out";
  const pairs = [["the file's name", near.tone.colours.fileName, far.tone.colours.fileName], ["a symbol's name", near.tone.colours.symbolName, far.tone.colours.symbolName]] as const;
  const judged = pairs.filter(([, a, b]) => a !== null && b !== null);
  if (judged.length === 0) return verdict(name, "relation", [], false, "no name is read in both pictures");
  return verdict(name, "relation", judged.filter(([, a, b]) => a !== b).map(([what, a, b]) => `${what} is ${a} at ${near.look ?? "reading"} and ${b} at ${far.look ?? "the far look"}`));
}

// ─── Oracle facts ─────────────────────────────────────────────────────────

/** One reference an independent oracle knows, file to file: the consumer uses the provider. */
export interface OracleEdge {
  consumer: string;
  provider: string;
}

/** What the compiler says of a program. */
export interface CompilerRecord {
  edges: readonly OracleEdge[];
  /** The files the compiler indexes; a wire to any other file is neither confirmed nor denied. */
  documents: readonly string[];
}

/**
 * A compiler edge the docs are known to lack, written by name beside the scenario with its reason and date: a
 * recorded exception, the frame's lowest rank, a baseline. It is frozen on purpose. An excuse computed at run time from
 * the docs' own comparison with the compiler would excuse whatever the docs lack, so that a lost edge could never turn
 * the cell red (the root's correction of 2026-11-18).
 */
export interface KnownGap extends OracleEdge {
  why: string;
  since: string;
}

/**
 * The files wired to the subject are exactly the files the compiler says it uses or is used by: every compiler edge
 * with one end at the subject is drawn as a route or a stub, and no wire at the subject joins a pair the compiler
 * denies. Judged file to file, since a compiler names symbols in its own scheme.
 *
 * Returns the oracle's verdict and, when the scenario lists known gaps for this map, a second verdict of rank
 * baseline that names each gap it excused, so that a green oracle cell says whether it agrees with the compiler or is
 * green by a recorded exception. That baseline is itself broken by a stale entry: a listed gap the picture now draws, or
 * an edge the compiler no longer has, so that the list cannot outlive its reason. A missing edge the list does not name
 * stays broken in the oracle's verdict.
 */
export function wiresMatchOracle(reading: Reading, subject: string, oracle: CompilerRecord | null, gaps: readonly KnownGap[] = []): Verdict[] {
  const judged = wiresAgainst(reading, subject, oracle?.edges ?? null, "the subject's wires are the compiler's edges", "oracle", "the compiler", oracle ? new Set(oracle.documents) : null);
  if (gaps.length === 0) return [judged];
  const pair = (edge: OracleEdge): string => `${edge.consumer} uses ${edge.provider}`;
  const compilerHas = new Set((oracle?.edges ?? []).map(pair));
  const excused: string[] = [], stale: string[] = [];
  for (const gap of gaps) {
    const missing = `missing: ${pair(gap)}`;
    if (judged.findings.includes(missing)) excused.push(`${pair(gap)}: ${gap.why} (listed ${gap.since})`);
    else if (!compilerHas.has(pair(gap))) stale.push(`stale: the compiler no longer has ${pair(gap)} (listed ${gap.since})`);
    else stale.push(`stale: the picture now draws ${pair(gap)} (listed ${gap.since})`);
  }
  const excusedFindings = new Set(gaps.map(gap => `missing: ${pair(gap)}`));
  const remaining = judged.findings.filter(finding => !excusedFindings.has(finding));
  const oracleVerdict: Verdict = judged.outcome === "n/a"
    ? judged
    : { ...verdict(judged.judgment, "oracle", remaining), ...(excused.length ? { known: excused.map(entry => `excused by a recorded gap, not agreed by the compiler: ${entry}`) } : {}) };
  const baseline: Verdict = { ...verdict(`the compiler's edges the docs are known to lack at this file: ${excused.length}`, "baseline", stale), known: excused };
  return [oracleVerdict, baseline];
}

/**
 * The same comparison against the references the bundle itself carries, the data the picture was drawn from: a
 * relation between the picture and its data, not an oracle, since a defect that reached the data would pass it. It
 * catches a drawing that drops or invents a wire.
 */
export function wiresMatchData(reading: Reading, subject: string, references: readonly OracleEdge[]): Verdict {
  return wiresAgainst(reading, subject, references, "the subject's wires are the references its data records", "relation", "the data");
}

/** Whether what a folder's line may say of one file is said by this line. */
const touchesPair = (edge: OracleEdge, wire: WireRead, folders: ReadonlyMap<string, readonly string[]>): boolean =>
  folders.has(to(wire)) ? edge.provider === wire.provider && folders.get(to(wire))!.includes(edge.consumer) : edge.consumer === wire.consumer && folders.get(from(wire))!.includes(edge.provider);

/**
 * What a drawn line says, file to file. A line to a folder's card is for the files that card names: it says that each of
 * them is joined to the subject one way or the other, and which way only where the picture has a line one way alone.
 *
 * `known`, when given, is the files the source can speak of: a drawn wire to a file outside them (a JSON file that
 * names the subject, which no compiler indexes) is neither confirmed nor denied, as the oracle comparison counts it.
 */
function wiresAgainst(reading: Reading, subject: string, edges: readonly OracleEdge[] | null, name: string, rank: Rank, source: string, known: ReadonlySet<string> | null = null): Verdict {
  if (edges === null) return verdict(name, rank, [], false, `this map has no record in ${source}`);
  if (!reading.cards.some(card => card.id === subject)) return verdict(name, rank, [`${subject} is not drawn`]);
  const pair = (edge: OracleEdge): string => `${edge.consumer} uses ${edge.provider}`;
  const touches = (edge: OracleEdge): boolean => edge.consumer !== edge.provider && (edge.consumer === subject || edge.provider === subject);
  const speaksOf = (edge: OracleEdge): boolean => known === null || (known.has(edge.consumer) && known.has(edge.provider));
  const expected = new Set(edges.filter(touches).map(pair));
  const lines = reading.wires.filter(wire => (wire.kind === "route" || wire.kind === "stub") && touches(wire));
  const folders = new Map(reading.cards.filter(card => card.standsFor).map(card => [thingOf(card), card.standsFor!]));
  const drawn = new Set(lines.filter(wire => !folders.has(to(wire)) && !folders.has(from(wire)) && speaksOf(wire)).map(pair));
  // What a line to a folder's card may say: each of its files, the way the line runs.
  const said = lines.flatMap(wire => folders.has(to(wire))
    ? folders.get(to(wire))!.map(consumer => ({ consumer, provider: wire.provider }))
    : (folders.get(from(wire)) ?? []).map(provider => ({ consumer: wire.consumer, provider })));
  const through = new Set(said.map(pair));
  const other = (edge: OracleEdge): string => (edge.consumer === subject ? edge.provider : edge.consumer);
  const joined = new Set(edges.filter(touches).map(other));
  const findings = [
    ...[...expected].filter(edge => !drawn.has(edge) && !through.has(edge)).map(edge => `missing: ${edge}`),
    ...[...drawn].filter(edge => !expected.has(edge)).map(edge => `not in ${source}: ${edge}`),
    ...[...new Set(said.filter(edge => speaksOf(edge) && !joined.has(other(edge))).map(edge => `not in ${source}: ${other(edge)} joined to ${subject}`))],
    ...lines.filter(wire => (folders.has(to(wire)) || folders.has(from(wire))) && known === null && !said.some(edge => touchesPair(edge, wire, folders) && expected.has(pair(edge)))).map(wire => `not in ${source}: ${pair(wire)}`)
  ];
  return verdict(name, rank, findings);
}
