/**
 * The card model: a card's height and the place of each of its pins at any
 * width, composed by arithmetic from a capture of the page. The texts are
 * laid out again by Pretext from the segments and widths the page measured;
 * the blocks between them are the stylesheet's constants, read from the page
 * with the capture. The model is held to the page by the drift check of the
 * capture and by the lab's baseline, which must give the page's own numbers.
 *
 * @module layout-lab/card-model
 */
import { layout, walkLineRanges } from "@chenglou/pretext";

import { chooseNameHeader, CONTROLS_GAP, heldTitle, type TitleRooms } from "../../packages/explorer/src/client/views/localView/held-lines";
import { FILE_KEPT_AIR, fileLineRoom, footHold, footStackHold, headHeight, NAME_LINE, type FootCount } from "../../packages/explorer/src/client/views/localView/ladder-rooms";
import { LOOK_SCALES } from "../../packages/explorer/src/client/views/localView/ladder-steps";
import { hubLine } from "../../packages/explorer/src/client/views/localView/wire-gathering";
import { buildNormalizedAnchorKey } from "../../packages/explorer/src/client/views/symbolAnchors";
import type { Capture, CardCapture, ChipCapture, PreparedText, RowCapture } from "./capture";
import { readingHeight } from "./reading-model";

/** Structural role of a note under a card, matching `card-reading.ts` (`footWrites`) and `measureDisclosureGroups`. */
export type CardFootNote =
  | { kind: "single-pill"; width: number }
  | { kind: "pill-group"; widths: readonly number[]; lineHeight: number; gapX: number; gapY: number }
  | { kind: "reveal"; width: number }
  | { kind: "static" };

/** What a card shows under a configuration: its rows in order, and the lines under it. */
export interface CardView {
  rows: RowCapture[];
  /** Original card construction order: moving rows does not re-register their endpoint names. */
  registration: RowCapture[];
  /** Each note's height at a content width. */
  notes: Array<(width: number) => number>;
  /** Parallel role metadata for each entry in `notes`, used to recompute `--foot-gap` on slot cards. */
  footNotes?: readonly CardFootNote[];
}

/**
 * The card's height, and every anchor's distance from its top, before rounding; `rowKeys` names the anchors that
 * are a row's dots, and `hiddenKeys` the anchors of collapsed rows, which the page has but cannot measure.
 */
export interface CardMetrics {
  /** Actual card width after its cap; a column's slot can be wider. Absent for standalone pin-registration tests. */
  width?: number;
  height: number;
  pins: Map<string, number>;
  rowKeys: Set<string>;
  hiddenKeys: Set<string>;
}

/**
 * How far a text may overflow its box and still stay on one line, in CSS pixels: one of Chromium's layout units.
 * The estate's "Portal/Controllers/PaymentsController.cs" is 201.015625 px wide in a 201 px box and stands on one
 * line; the repository's "…/branch-renderer.ts" is 319.078 px wide in a 319 px box and wraps. Pretext's arithmetic
 * breaks at the box's edge, so the lab lends it the unit.
 */
export const TEXT_TOLERANCE = 1 / 64;

/** The height of a prepared text set in a width, by Pretext's arithmetic, with the browser's tolerance. */
export function textHeight(capture: Capture, text: PreparedText, width: number): number {
  const font = capture.fonts[text.font];
  return layout(text.prepared, Math.max(0, width) + TEXT_TOLERANCE, font.lineHeight).height;
}

/**
 * The room a card's header keeps for the node's controls after the file's name (the header round of 2026-11-08), as the
 * page measures it at capture: how many controls the header holds, a control's size, and how large they are held at the
 * reading band's last step. Absent in a capture of a page from before it.
 */
export interface TitleRoom {
  count: number;
  /** A control's side, in CSS pixels: the stylesheet's --action-size. */
  size: number;
  /** The stylesheet's --actions-hold: 1, or STEP_RATIO on a slot card. */
  hold: number;
}

/**
 * The room's box, by local.css's rule for `.local-file-name-room`: as wide as the controls side by side with their 2 px
 * gaps, held, and 4 px of air; as tall as one control held. The stylesheet counts the controls by the header's own
 * children, one to five.
 */
export function titleRoomBox(room: TitleRoom): { width: number; height: number } {
  const count = Math.min(5, Math.max(1, room.count));
  return { width: (count * (room.size + 2) - 2) * room.hold + 4, height: room.size * room.hold };
}

/**
 * A title's height from its text's lines, by the header's layout: the room is the name's button's last inline box,
 * bottom-aligned, so it shares the name's last line where the line leaves it its width, making that line as tall as the
 * taller of the two, and otherwise wraps to a line of its own after the name. Without a room, the lines alone.
 */
export function titleHeight(lineWidths: readonly number[], lineHeight: number, width: number, room: TitleRoom | null | undefined): number {
  const lines = Math.max(1, lineWidths.length);
  if (!room) return lines * lineHeight;
  const box = titleRoomBox(room);
  const tallest = Math.max(lineHeight, box.height);
  const shared = (lineWidths.at(-1) ?? 0) + box.width <= width;
  return (shared ? lines - 1 : lines) * lineHeight + tallest;
}

/** A card's title's height at a width: its text laid out by Pretext, with the room for the controls after it. */
export function titleTextHeight(capture: Capture, text: PreparedText, width: number, room: TitleRoom | null | undefined): number {
  const font = capture.fonts[text.font];
  const widths: number[] = [];
  const max = Math.max(0, width) + TEXT_TOLERANCE;
  walkLineRanges(text.prepared, max, line => { widths.push(line.width); });
  return titleHeight(widths, font.lineHeight, max, room);
}

/** The height of a text the page never showed, set in a font from its glyphs' widths: as many lines as its words need. */
export function synthesizedHeight(capture: Capture, fontKey: string, text: string): (width: number) => number {
  const font = capture.fonts[fontKey];
  const words = text.split(" ").map(word => [...word].reduce((sum, glyph) => sum + (font.glyphs[glyph] ?? font.glyphs.a ?? 0), 0));
  const space = font.glyphs[" "] ?? 0;
  return width => {
    let lines = 1, x = 0;
    for (const word of words) {
      if (x > 0 && x + space + word > width) { lines++; x = word; }
      else x += (x > 0 ? space : 0) + word;
    }
    return lines * font.lineHeight;
  };
}

/** How many lines a row of chips wraps to, and the height they take: each line as tall as its tallest chip, the lines a gap apart. */
export function chipsHeight(items: readonly ChipCapture[], width: number, gap: number): number {
  const lines: number[] = [];
  let x = 0, tallest = 0;
  for (const item of items) {
    if (x > 0 && x + gap + item.width > width) { lines.push(tallest); x = item.width; tallest = item.height; }
    else { x += (x > 0 ? gap : 0) + item.width; tallest = Math.max(tallest, item.height); }
  }
  lines.push(tallest);
  return lines.reduce((sum, h) => sum + h, 0) + gap * (lines.length - 1);
}

/**
 * The card at a width: border, padding, the title with its right padding and
 * margin, the path, the symbols block (its margin swallowing the meta line's),
 * each row as tall as its dot, its label's lines, its badges or its controls
 * (the label narrowed by the badges and controls beside it), the rows a gap
 * apart, the test chips wrapped, the directory line, and the notes. A pin is
 * at the middle of its row, the Internals row's a margin lower; the hubs where
 * the capture read them.
 */
export function cardMetrics(capture: Capture, card: CardCapture, width: number, view: CardView): CardMetrics {
  const c = card.constants ?? capture.constants;
  width = Math.min(width, card.maxWidth ?? Infinity);
  const edge = card.borderWidth + card.padding;
  const content = width - 2 * (card.borderWidth + (card.paddingInline ?? card.padding));
  const text = (t: PreparedText, w: number): number => textHeight(capture, t, w);
  let y = edge;
  y += titleTextHeight(capture, card.title, content - c.titlePaddingRight, card.titleRoom) + c.titleMarginBottom + (c.titlePaddingTop ?? 0);
  y += text(card.path, content);
  const sr = card.slot ? card.slotRooms : undefined;
  const fixed1 = (value: number): number => Number(value.toFixed(1));
  const measureName = sr
    ? (textValue: string): number => sr.nameWidths[textValue]
      ?? [...textValue].reduce((sum, ch) => sum + (sr.nameWidths[ch] ?? capture.fonts[sr.nameFont]?.glyphs[ch] ?? 0), 0)
    : null;
  const doorwayBadgeH = card.doorwayBadgeHeight ?? 0;
  let headGap = card.headGap ?? 0;
  let rawHeadH = 0;
  let titleTop = edge;
  let roomW = 0;
  if (sr && measureName) {
    titleTop = Math.round(edge + sr.titleTopOffset);
    roomW = fixed1(Math.round(content) - sr.titleLeftOffset);
    const purposeH = card.purpose ? card.slot!.purposeHeight : 0;
    const metaH = card.meta ? text(card.meta, content) + (c.metaMarginBottom ?? 0) : 0;
    rawHeadH = fixed1(Math.round(y + purposeH + doorwayBadgeH + c.symbolsMarginTop + metaH) - titleTop);
    headGap = 0;
    if (!sr.hasPurposeEl) {
      const twoLineRooms: TitleRooms = {
        roomW, headH: Math.max(rawHeadH, 2 * sr.line * LOOK_SCALES.connections), cardH: 0,
        actionsW: sr.actionsW, moreW: sr.moreW, moreH: sr.moreH, controlCeiling: sr.controlCeiling, line: sr.line
      };
      const connTitle = heldTitle(twoLineRooms, "far", { text: LOOK_SCALES.connections, control: LOOK_SCALES.connections }, null);
      const connHeader = chooseNameHeader(sr.name, connTitle.room, measureName);
      const neededHeadH = Math.max(connHeader.lines.length * connTitle.room.line, connHeader.controls.top + connTitle.room.controlsHeight) * connTitle.scale + 6;
      if (neededHeadH > rawHeadH + 0.5) headGap = Math.ceil(neededHeadH - rawHeadH);
    }
  }
  y += headGap;
  if (card.footer?.position === "after-path") y += card.footer.top + chipsHeight(card.footer.items, content, card.footer.gap) + (card.footer.bottom ?? 0);
  // A slot card's Purpose has a fixed allotment, whatever its text (2026-11-06).
  if (card.purpose) y += card.slot ? card.slot.purposeHeight : readingHeight(card.purpose, content);
  y += doorwayBadgeH;
  y += c.symbolsMarginTop;
  if (card.meta) y += text(card.meta, content) + (c.metaMarginBottom ?? 0);
  const cell = content - 2 * c.gridSideColumn - 2 * c.gridColumnGap;
  const centres = new Map<RowCapture, number>();
  let lastRowTop = 0;
  let lastRowHeight = 0;
  let lastIsInternals = false;
  view.rows.forEach((row, i) => {
    const frame = row.frame ?? { width: 0, height: 0 };
    const labelWidth = cell - frame.width - (row.badgesWidth > 0 ? row.badgesWidth + c.badgeGap : 0) - (row.controls?.width ?? 0);
    // The Internals row's dot and placeholder carry a top margin, so the row is taller by it and the dot sits below the row's middle.
    const internals = row.symbol === "__internals__";
    const dotMargin = internals ? c.internalsDotMarginTop : 0;
    const wrapper = frame.height + Math.max(text(row.label, labelWidth), row.badgesWidth > 0 ? c.badgeHeight : 0, row.controls?.height ?? 0);
    const natural = Math.max(c.dotHeight + dotMargin, internals ? c.placeholderHeight : 0, wrapper);
    // A slot card's public row keeps its fixed allotment, its name and dot in the first track at the top, its slot in
    // the rest (2026-11-06); the Internals row and every row of the other compositions take their content.
    const height = card.slot && !internals
      ? (row.short
        ? card.slot.shortHeight ?? card.slot.rowHeight
        : row.doorway
          ? card.slot.doorwayRowHeight ?? card.slot.rowHeight
          : card.slot.rowHeight)
      : natural;
    if (i > 0) y += c.gridRowGap;
    lastRowTop = y;
    lastRowHeight = height;
    lastIsInternals = internals;
    const centre = y + Math.floor((natural - c.dotHeight - dotMargin) / 2 * 64 + 1e-3) / 64 + dotMargin + c.dotHeight / 2;
    centres.set(row, centre);
    y += height;
    if (row.reading && !card.slot) y += c.gridRowGap + readingHeight(row.reading, cell);
  });
  const gridBottom = y;
  if (card.tests) {
    y += c.testsMarginTop + chipsHeight([card.tests.label, ...card.tests.chips], content, c.testsGap);
    y += Math.max(c.testsMarginBottom, card.directoryHidden ? 0 : c.directoryMarginTop);
  } else if (!card.directoryHidden) {
    y += c.directoryMarginTop;
  }
  if (!card.directoryHidden) y += text(card.directory, content);
  const hasBottomFooter = !!card.footer && card.footer.position !== "after-path";
  if (hasBottomFooter) y += card.footer!.top + chipsHeight(card.footer!.items, content, card.footer!.gap) + (card.footer!.bottom ?? 0)
    - (card.directoryHidden && card.tests ? Math.min(c.testsMarginBottom, card.footer!.marginTop) : 0);
  // When .node-directory is hidden (growing reading cards), .node-tests' bottom margin collapses with the first disclosure's top margin.
  if (view.notes.length && card.directoryHidden && card.tests && !hasBottomFooter) {
    y -= Math.min(c.testsMarginBottom, c.disclosureMarginTop);
  }
  const noteBoxes: Array<{ top: number; bottom: number }> = [];
  for (const note of view.notes) {
    const top = y + c.disclosureMarginTop;
    const bottom = top + note(content);
    noteBoxes.push({ top, bottom });
    y = bottom;
  }
  const contentBottomNoFootGap = y;
  let footGap = card.footGap ?? 0;
  if (sr && measureName && view.footNotes) {
    // Match `card-reading.ts` and `measureDisclosureGroups`, which read untransformed integer CSSOM `offsetTop`/`offsetHeight`.
    const contentLeft = card.borderWidth + (card.paddingInline ?? card.padding);
    const contentRight = Math.round(width) - card.borderWidth - (card.paddingInline ?? card.padding);
    const footCounts: FootCount[] = [];
    let revealBox: FootCount | null = null;
    let pillGroup: { pills: FootCount[]; below: FootCount[] } | null = null;
    view.footNotes.forEach((fn, idx) => {
      const box = noteBoxes[idx];
      if (!box) return;
      const top = Math.round(box.top);
      const bottom = top + Math.round(box.bottom - box.top);
      if (fn.kind === "single-pill") {
        footCounts.push({ top, bottom, left: contentLeft, width: Math.min(fn.width, contentRight - contentLeft), frame: 2 });
      } else if (fn.kind === "reveal") {
        revealBox = { top, bottom, left: contentLeft, width: Math.min(fn.width, contentRight - contentLeft), frame: 3 };
        footCounts.push(revealBox);
      } else if (fn.kind === "pill-group") {
        const pills: FootCount[] = [];
        const pillH = Math.round(fn.lineHeight);
        let x = 0, topY = box.top;
        for (const pw of fn.widths) {
          const w = Math.min(pw, contentRight - contentLeft);
          if (x > 0 && x + fn.gapX + w > content + TEXT_TOLERANCE) { topY += fn.lineHeight + fn.gapY; x = 0; }
          const pTop = Math.round(topY);
          pills.push({ top: pTop, bottom: pTop + pillH, left: contentLeft + Math.round(x), width: w, frame: 2 });
          x += w + fn.gapX;
        }
        pillGroup = { pills, below: [] };
      }
    });
    if (pillGroup && revealBox) (pillGroup as { pills: FootCount[]; below: FootCount[] }).below.push(revealBox);
    const internalsNeeded = sr.internalsHead ? Math.ceil(headHeight(sr.internalsHead, 1, LOOK_SCALES.connections)) : 0;
    const gridBottomInt = Math.round(gridBottom);
    const lastRowTopInt = Math.round(lastRowTop);
    const lastRowHeightInt = Math.round(lastRowHeight);
    let freeForFoot: number;
    let freeForGroup: number;
    if (view.rows.length > 0) {
      const internalsBottomFoot = lastIsInternals && footCounts.length > 0 ? lastRowTopInt + Math.max(lastRowHeightInt, internalsNeeded) : 0;
      const internalsBottomGroup = lastIsInternals ? lastRowTopInt + Math.max(lastRowHeightInt, internalsNeeded) : 0;
      freeForFoot = Math.max(gridBottomInt, internalsBottomFoot);
      freeForGroup = Math.max(gridBottomInt, internalsBottomGroup);
    } else {
      const roomsAfterHead: TitleRooms = {
        roomW, headH: fixed1(rawHeadH + headGap), cardH: 0,
        actionsW: sr.actionsW, moreW: sr.moreW, moreH: sr.moreH, controlCeiling: sr.controlCeiling, line: sr.line
      };
      const connTitle = heldTitle(roomsAfterHead, "far", { text: LOOK_SCALES.connections, control: LOOK_SCALES.connections }, null);
      const connHeader = chooseNameHeader(sr.name, connTitle.room, measureName);
      const headerH = Math.max(connHeader.lines.length * connTitle.room.line, connHeader.controls.top + connTitle.room.controlsHeight) * connTitle.scale;
      const keptOn = sr.keptAsked && fileLineRoom(roomsAfterHead.headH, headerH, LOOK_SCALES.connections).fits;
      freeForFoot = titleTop + headerH + (keptOn ? FILE_KEPT_AIR + NAME_LINE * LOOK_SCALES.connections : 0);
      freeForGroup = freeForFoot;
    }
    footGap = 0;
    if (footCounts.length > 0) {
      footGap = footHold(footCounts, freeForFoot, contentRight, LOOK_SCALES.connections, 3, CONTROLS_GAP).extraGap;
    } else if (lastIsInternals && internalsNeeded > 0) {
      const avail = Math.floor(Math.round(contentBottomNoFootGap) - lastRowTopInt);
      if (internalsNeeded > avail) footGap = Math.ceil(internalsNeeded - avail);
    }
    if (pillGroup) {
      const group = pillGroup as { pills: FootCount[]; below: FootCount[] };
      const stacked = footStackHold(group.pills, group.below, freeForGroup, contentLeft, contentRight, LOOK_SCALES.connections, CONTROLS_GAP, 6);
      if (stacked.pills.some(item => item.held)) footGap = Math.max(footGap, stacked.extraGap);
    }
  }
  y += footGap;
  y += card.borderWidth + (card.paddingBottom ?? card.padding);
  if (Math.round(y - 2 * card.borderWidth) > (card.readingFrameHeight ?? Infinity)) {
    const extra = card.purpose ? readingHeight(card.purpose, content, true) - readingHeight(card.purpose, content)
      : card.overflow ? card.overflow.margin.top + readingHeight(card.overflow, content) + card.overflow.margin.bottom : 0;
    y += extra;
    for (const [row, centre] of centres) centres.set(row, centre + extra);
  }
  const metrics = registerPins(view.registration, centres, y);
  metrics.width = width;
  // Both node-level hubs, where a directory's pair lines and the overview's gathered wires end (wire-gathering.ts's
  // NODE_HUB), stand at the middle of the header's first line (2026-11-19); a file-level reference arrives at the
  // Internals dot where there is one.
  const hub = hubCentre(capture, card, content);
  if (hub !== undefined) {
    for (const side of ["inbound", "outbound"]) metrics.pins.set(`${side}:#hub`, hub);
    metrics.pins.set("outbound:*", hub);
    if (!view.registration.some(row => row.symbol === "__internals__")) metrics.pins.set("inbound:*", hub);
  }
  return metrics;
}

/** The layout's unit, a sixty-fourth of a pixel, to which the branch renderer rounds what it writes for the page. */
const LAYOUT_UNIT = 64;

/**
 * A card's node-level hubs' centre from its top, at a content width, as the branch renderer's `standHubs` stands them:
 * below the card's padding edge, at the middle of the header's first line by `hubLine`, from the header's height, the
 * name's line and the controls' room, which wrap with the width (2026-11-19). A name that fits one line beside the room
 * shares a line with it; a narrower card's name breaks, and its first line is a line of the name. A growing card's hubs
 * keep their place whatever the width (reading.css), and a card the renderer does not stand keeps the stylesheet's
 * fallback: both as the capture read them.
 */
export function hubCentre(capture: Capture, card: CardCapture, content: number): number | undefined {
  if (card.hubY === undefined || card.readingWidth !== undefined || !card.titleRoom) return card.hubY;
  const c = card.constants ?? capture.constants;
  const header = titleTextHeight(capture, card.title, content - c.titlePaddingRight, card.titleRoom) + (c.titlePaddingTop ?? 0);
  const line = hubLine(header, capture.fonts[card.title.font].lineHeight, titleRoomBox(card.titleRoom).height);
  return card.borderWidth + Math.round((card.padding + line) * LAYOUT_UNIT) / LAYOUT_UNIT;
}

/** Registers row endpoints in construction order, retaining exact and normalized names separately as the browser does. */
export function registerPins<Row extends { symbol: string }>(rows: readonly Row[], centres: ReadonlyMap<Row, number>, height: number): CardMetrics {
  const pins = new Map<string, number>([["inbound:*", height / 2], ["outbound:*", height / 2]]);
  const rowKeys = new Set<string>();
  const hiddenKeys = new Set<string>();
  const register = (key: string, centre: number | undefined): void => {
    pins.delete(key);
    hiddenKeys.delete(key);
    rowKeys.add(key);
    if (centre === undefined) hiddenKeys.add(key);
    else pins.set(key, centre);
  };
  for (const row of rows) {
    const centre = centres.get(row);
    for (const direction of ["inbound", "outbound"] as const) {
      if (direction === "outbound" && row.symbol === "__internals__") continue;
      register(`${direction}:${row.symbol}`, centre);
      const normalized = buildNormalizedAnchorKey(direction, row.symbol);
      if (normalized) register(normalized, centre);
    }
    if (row.symbol === "__internals__") register("inbound:*", centre);
  }
  return { height, pins, rowKeys, hiddenKeys };
}

/**
 * The anchor a wire finds for a symbol, as the page's registry resolves it:
 * the symbol's own row, by its name or its normalized name; else the card's
 * default for that direction (the hub, or the Internals row's dot); else the
 * card's middle. A row the page collapses resolves to no offset at all.
 */
export function resolvePin(metrics: CardMetrics, direction: "inbound" | "outbound", symbol: string | undefined): { offset: number | null; key: string | null } {
  const found = (key: string): { offset: number | null; key: string } | null => {
    if (metrics.pins.has(key)) return { offset: metrics.pins.get(key)!, key };
    // The page has the anchor but cannot measure a collapsed row: the wire is neither placed nor drawn.
    if (metrics.hiddenKeys.has(key)) return { offset: null, key };
    return null;
  };
  if (symbol) {
    const exact = found(`${direction}:${symbol}`);
    if (exact) return exact;
    const normalized = buildNormalizedAnchorKey(direction, symbol);
    const byName = normalized ? found(normalized) : null;
    if (byName) return byName;
  }
  return found(`${direction}:*`) ?? { offset: metrics.height / 2, key: null };
}

/** A pin's offset, or null where the page would place no wire. */
export const pinOffset = (metrics: CardMetrics, direction: "inbound" | "outbound", symbol: string | undefined): number | null => resolvePin(metrics, direction, symbol).offset;

