/**
 * Print the part of the settled 2D map in view. Take positions and routed paths directly from
 * the live drawing before the browser changes media. Only map text is copied to the new SVGs.
 */
import { activePalette, mix, PAPER, type Palette } from "../../palette";
import {
  extent,
  FILLS,
  intersects,
  locatorPositions,
  MAX_PAGES,
  narrowestFor,
  printCardInsets,
  printLayout,
  printSheetGeometry,
  seamLocators,
  seamText,
  sharedNotesArea,
  shouldDrawPrintNotes,
  type PrintBox,
  type PrintInkMode,
  type PrintOrientation,
  type PrintPaperId,
  type PrintSheetGeometry,
  type PrintTile,
  type SeamLocator
} from "./print-layout";
import { READS_ATTRIBUTE } from "./reading-direction";
import { comparedRows, comparisonEnds, comparisonVerdict } from "./row-comparison";
import { pathPoints } from "./wire-marks";

const NS = "http://www.w3.org/2000/svg";
/** The width a wire prints at, in page units. */
const WIRE_WIDTH = 1.6;
// Keep all channels equal on a monochrome printer, including fine rules and the notes area.
const paperWhite = PAPER.line.flow;
const grey = (colour: string) => "#" + colour.slice(3, 5).repeat(3);

/** Resolved vector print palette for either office monochrome or white-paper colour output. */
export interface PrintInkTokens {
  readonly mode: PrintInkMode;
  readonly paper: string;
  readonly ink: string;
  readonly secondary: string;
  readonly rule: string;
  readonly notesRule: string;
  readonly cardFill: string;
  readonly cardStroke: string;
  readonly cardFocusStroke: string;
  readonly folderFill: string;
  readonly folderStroke: string;
  readonly wire: string;
  readonly wireSelected: string;
  readonly wireConduit: string;
  readonly offersMarkStroke: string;
  readonly offersMarkFill: string;
  readonly usesMarkStroke: string;
  readonly usesMarkFill: string;
  readonly doorwayText: string;
  readonly doorwayFill: string;
  readonly doorwayStroke: string;
  readonly selectedRowStroke: string;
  readonly selectedRowFill: string;
}

/**
 * Derive print-safe SVG colours strictly from the palette table (never hardcoded literals).
 * Monochrome keeps all RGB channels equal; colour projects the active palette's light-paper
 * offering/using roles and restrained doorway tint onto clean paper ground.
 */
export function printInkTokens(mode: PrintInkMode = "monochrome", palette: Palette = activePalette()): PrintInkTokens {
  if (mode === "color") {
    const light = palette.world.light;
    return {
      mode,
      paper: paperWhite,
      ink: PAPER.text.strong,
      secondary: PAPER.text.secondary,
      rule: PAPER.line.border,
      notesRule: PAPER.line.border,
      cardFill: PAPER.ground.card,
      cardStroke: PAPER.line.interactive,
      cardFocusStroke: light.offers,
      folderFill: mix(PAPER.line.membrane, paperWhite, 0.86),
      folderStroke: PAPER.line.membrane,
      wire: mix(PAPER.text.secondary, light.offers, 0.25),
      wireSelected: light.offers,
      wireConduit: light.warm,
      offersMarkStroke: light.offers,
      offersMarkFill: mix(light.offers, paperWhite, 0.82),
      usesMarkStroke: light.uses,
      usesMarkFill: mix(light.uses, paperWhite, 0.82),
      doorwayText: PAPER.doorway.sun.text,
      doorwayFill: mix(PAPER.doorway.sun.wash, paperWhite, 0.84),
      doorwayStroke: PAPER.doorway.sun.beam,
      selectedRowStroke: light.offers,
      selectedRowFill: mix(light.offers, paperWhite, 0.9)
    };
  }
  const ink = grey(PAPER.text.strong);
  const secondary = grey(PAPER.text.secondary);
  const rule = mix(secondary, paperWhite, 0.42);
  return {
    mode: "monochrome",
    paper: paperWhite,
    ink,
    secondary,
    rule,
    notesRule: grey(PAPER.line.border),
    cardFill: paperWhite,
    cardStroke: secondary,
    cardFocusStroke: ink,
    folderFill: "none",
    folderStroke: rule,
    wire: secondary,
    wireSelected: ink,
    wireConduit: secondary,
    offersMarkStroke: ink,
    offersMarkFill: paperWhite,
    usesMarkStroke: ink,
    usesMarkFill: paperWhite,
    doorwayText: secondary,
    doorwayFill: "none",
    doorwayStroke: secondary,
    selectedRowStroke: ink,
    selectedRowFill: "none"
  };
}

/** Options controlling sheet sizing, orientation, colour treatment, and comparison printing. */
export interface PrintSheetOptions {
  mode?: "facing" | "visible";
  paper?: PrintPaperId;
  orientation?: PrintOrientation;
  ink?: PrintInkMode;
}

/** What the pin at the end of a line needs, on paper. */
const PIN_ROOM = 18;
/** From one line of a card's counts to the next, on paper. */
const COUNT_LINE = 13;

function box(element: Element): PrintBox {
  const { x, y, width: w, height: h } = element.getBoundingClientRect();
  return { x, y, w, h };
}

function visible(node: Element): boolean {
  return node.checkVisibility({ opacityProperty: true, visibilityProperty: true });
}

function shown(parent: ParentNode, selector: string): HTMLElement[] {
  return Array.from(parent.querySelectorAll<HTMLElement>(selector)).filter(visible);
}

/** What an element says, whole where the screen had room for only its two ends. */
function words(element: Element | null): string {
  const whole = element instanceof HTMLElement ? element.dataset.whole ?? element.closest<HTMLElement>("[data-whole]")?.dataset.whole : undefined;
  if (whole !== undefined) return whole;
  return element?.textContent?.replace(/[\u200b\u00ad]/gu, "").replace(/\s+/gu, " ").trim() ?? "";
}

type Reading = ReturnType<typeof comparedRows>[number];

function readCard(element: HTMLElement, comparison?: Reading) {
  const controller = comparison && element.dataset.id === comparison.sourceId;
  const provider = comparison && element.dataset.id === comparison.targetId;
  const ends = comparison && comparisonEnds(comparison.answer);
  const folder = element.classList.contains("local-directory-closed");
  const title = element.querySelector(folder ? ".local-directory-closed__text" : ".local-file-name-text, .thing-name");
  // At Fit the screen can hide tiny text while keeping the rows, badges and ports in
  // the layout. Paper has its own readable scale. Still exclude folded and faded rows.
  const far = !!element.closest("[data-far]");
  const printable = (caption: Element) => caption.checkVisibility({ opacityProperty: true, visibilityProperty: !far });
  const badge = (parent: Element, selector: string) => Array.from(Array.from(parent.querySelectorAll(selector)).find(printable)?.querySelectorAll("span") ?? [], words).join(" ");
  const rows = Array.from(element.querySelectorAll(".symbol-row, .thing-row:not(.thing-rest)")).flatMap(row => {
    const name = row.querySelector(".symbol-label") ?? row.querySelector(".thing-part") ?? row.querySelector("span:not(.thing-type)") ?? row;
    if (!printable(name)) return [];
    const line = box(row), type = words(row.querySelector(".thing-type"));
    return [{
      x: box(name).x, y: line.y, w: line.x + line.w - box(name).x, h: line.h, title: words(name.querySelector(".symbol-label-text") ?? name),
      type: type && row.querySelector(".thing-gives") ? `→ ${type}` : type,
      selected: comparison ? !!controller && row.getAttribute("data-symbol") === comparison.answer.symbol : row.matches(".symbol-pinned-named, .thing-pinned"),
      twice: row.querySelector(":scope > .thing-twin-sign") !== null, open: row.classList.contains("thing-open"), badge: badge(row, ".symbol-doorway-badge")
    }];
  });
  const about = element.querySelector(".thing-about");
  const pins = Array.from(element.querySelectorAll<HTMLElement>(".symbol-anchor")).filter(a => {
    if (!comparison) return visible(a) && a.matches(".ends-wire, .conduit-ends-pin");
    if (!ends || (!controller && !provider) || a.classList.contains("inbound") !== controller) return false;
    const symbol = controller ? ends.uses : ends.offers;
    return symbol ? a.closest<HTMLElement>(".symbol-row")?.dataset.symbol === symbol : a.classList.contains("hub");
  }).map(a => ({
    ...box(a), offers: a.classList.contains("outbound")
  }));
  const counts = folder
    ? words(element.querySelector(".local-directory-closed__count")).split(", ").filter(Boolean)
    : shown(element, ".local-disclosure")
      .filter(n => !n.closest(".local-cells-picker"))
      .map(words).filter(Boolean);
  return {
    ...box(element), folder, list: element.classList.contains("thing-folder"), file: element.classList.contains("node-card"), sheet: element.classList.contains("thing-sheet"), title: words(title), focus: comparison ? !!controller : element.matches(".local-focus, .file-pinned"),
    directory: (element.dataset.id ?? "").split("/").slice(0, -1).join(" / "), about: about && printable(about) ? { ...box(about), text: words(about) } : null,
    badge: badge(element, ".card-doorway-badge"), twice: element.querySelector(".node-title > .thing-twin-sign, .thing-head > .thing-twin-sign") !== null, again: element.dataset.twin !== undefined || element.classList.contains("thing-twin"), rows, pins, spacingPins: pins, counts
  };
}

function geometry(path: SVGPathElement, comparing = false) {
  const m = path.getScreenCTM();
  const d = path.getAttribute("d");
  // A line that runs in a road is not drawn by itself, yet it is there: the road is drawn for it.
  const carried = !comparing && path.classList.contains("thing-line--carried");
  if (!m || !d || (!comparing && !carried && !visible(path))) return [];
  const bounds = box(path);
  // Horizontal and vertical lines have no area. Give them their ink width for clipping and notes.
  return [{ ...bounds, w: Math.max(1, bounds.w), h: Math.max(1, bounds.h), d, m,
    ordinal: Number(path.dataset.ordinal),
    carried, road: path.classList.contains("thing-road"),
    conduit: path.classList.contains("directory-conduit"),
    selected: comparing || path.dataset.pathWire === "true" || path.classList.contains("peeled-wire") }];
}

function snapshot(view: HTMLElement, layer: HTMLElement, comparison?: Reading) {
  const viewport = box(view);
  const reader = document.querySelector("#detail-panel.visible");
  if (reader) viewport.w = Math.min(viewport.w, box(reader).x - viewport.x);
  const zoom = layer.getBoundingClientRect().width / layer.offsetWidth;
  const mirrored = layer.getAttribute(READS_ATTRIBUTE) === "usesFirst";
  const all = shown(layer, ".node-card, .local-directory-closed, .thing-folder, .thing-sheet");
  const selected = all.filter(e => comparison ? e.dataset.id === comparison.sourceId || e.dataset.id === comparison.targetId : intersects(viewport, box(e)));
  const cards = selected.map(e => readCard(e, comparison));
  const groups = comparison ? [] : shown(layer, ".local-directory-band:not(.local-directory-root)").flatMap(element => {
    const shape = element.querySelector<SVGPathElement>(":scope > .local-membrane .local-membrane-shape");
    const caption = element.querySelector(":scope > .local-directory-label .local-directory-caption");
    if (!shape || !intersects(viewport, box(element))) return [];
    const name = caption && visible(caption) ? { ...box(caption), text: words(caption) } : undefined;
    return geometry(shape).map(g => ({ ...g, name }));
  });
  const wires = comparison ? comparison.path ? geometry(comparison.path, true) : []
    : Array.from(layer.querySelectorAll<SVGPathElement>(
      "#map-connections path:is(.connection-path:not(.bundle-run), .directory-conduit, .peeled-wire)"))
      .filter(p => p.dataset.remainder !== "0" && Number(getComputedStyle(p).strokeOpacity) > 0)
      .flatMap(p => geometry(p));
  // What ties an open name to its sheet.
  const ties = comparison ? [] : Array.from(layer.querySelectorAll<SVGPathElement>("#map-connections .thing-tie")).flatMap(p => geometry(p));
  // A road is one wire on paper too, as wide as its lines are many.
  const roads = comparison ? [] : Array.from(layer.querySelectorAll<SVGPathElement>("#map-connections .thing-road:not(.thing-road--lit)")).flatMap(p => geometry(p));
  const bounds = extent([...cards, ...groups, ...wires, ...roads]);
  const partial = !comparison && cards.length < all.length;
  if (partial) {
    // Keep clipped folders and lines within the current field, extending it only to finish an edge card.
    const frame = extent([viewport, ...cards]);
    const x = Math.max(bounds.x, frame.x), y = Math.max(bounds.y, frame.y);
    bounds.w = Math.min(bounds.x + bounds.w, frame.x + frame.w) - x;
    bounds.h = Math.min(bounds.y + bounds.h, frame.y + frame.h) - y;
    bounds.x = x;
    bounds.y = y;
  }
  const hidden = Number(layer.querySelector<HTMLElement>("#map-connections")?.dataset.unshownConnections ?? 0);
  const quiet = !!document.querySelector('.perspective-controls [aria-label="Show connections"][aria-pressed="false"]');
  const scanFiles = view.dataset.scanFiles;
  const peeled = layer.querySelector<SVGPathElement>(".peeled-wire")?.dataset.ordinal;
  const remaining = view.querySelector<HTMLElement>(".wire-choices [role=status]")?.textContent;
  const selectedPair = peeled && view.querySelector<HTMLSelectElement>(".wire-choices select")?.selectedOptions[0]?.text;
  return { comparison, scanFiles, selectedPair, peel: peeled && remaining ? "R" + peeled + " · " + remaining : "", cards, groups, ties, roads: roads.filter(w => intersects(w, bounds)), wires: wires.filter(w => intersects(w, bounds)), bounds, zoom, mirrored, partial, hidden, quiet };
}

type MapReading = ReturnType<typeof snapshot>;
type Layout = NonNullable<ReturnType<typeof printLayout>>;

interface PlacedSeamTag {
  readonly text: string;
  readonly edge: SeamLocator["edge"];
  readonly cx: number;
  readonly cy: number;
  readonly end: number | null;
  readonly tag: PrintBox;
}

function tileProjectors(layout: Layout, tile: PrintTile, drawing: PrintBox) {
  const { scaleX: sx, scaleY: sy } = layout;
  const x = (n: number): number => drawing.x + (tile.column > 1 ? layout.gutterX : 0) + (n - tile.x) * sx + (layout.columns === 1 ? (drawing.w - tile.w * sx) / 2 : 0);
  const y = (n: number): number => drawing.y + (tile.row > 1 ? layout.gutterY : 0) + (n - tile.y) * sy;
  const project = (b: PrintBox): PrintBox => ({ x: x(b.x), y: y(b.y), w: b.w * sx, h: b.h * sy });
  return { x, y, project, frame: project(tile) };
}

function placeSeamTags(
  layout: Layout, tile: PrintTile, cuts: readonly SeamLocator[], drawing: PrintBox, ruler: CanvasRenderingContext2D
): PlacedSeamTag[] | null {
  const { x, y, frame } = tileProjectors(layout, tile, drawing);
  const placed: PlacedSeamTag[] = [];
  ruler.font = "700 12px Arial, sans-serif";
  const boxWidth = (text: string) => Math.max(16, Math.ceil(ruler.measureText(text).width)) + 8;
  for (const edge of ["left", "right", "top", "bottom"] as const) {
    const vertical = edge === "left" || edge === "right";
    const sorted = cuts.filter(c => c.edge === edge).sort((a, b) => a.at - b.at);
    if (!sorted.length) continue;
    // Top and bottom labels lie entirely outside both side columns, even on a short tile.
    const start = vertical ? frame.y : drawing.x;
    const space = vertical ? frame.h : drawing.w;
    const ends = sorted.map(c => vertical
      ? Math.max(frame.y, Math.min(frame.y + frame.h, y(c.at)))
      : Math.max(frame.x, Math.min(frame.x + frame.w, x(c.at))));
    const wanted = ends.map(end => end - start);
    const full = sorted.map(seamText);
    // Every wire on this edge goes to the same sheet. If crowded, print that destination once
    // beside the row of references. Keep each leader and every suffix at full reading size.
    const shared = !vertical && full.reduce((sum, text) => sum + boxWidth(text) + 3, 0) > space;
    const labels = shared
      ? [(edge === "top" ? "↑" : "↓") + " Sheet " + sorted[0].sheet, ...sorted.map(c => c.route)]
      : full;
    const widths = labels.map(boxWidth);
    if (vertical && widths.some(w => w > 78)) return null;
    const steps = widths.map(w => vertical ? 20 : w + 3);
    if (shared) {
      // A shared heading belongs to one contiguous row. Centre it on the crossings as far as the margins allow.
      let left = (wanted[0] + wanted[wanted.length - 1] - steps.reduce((sum, w) => sum + w, 0)) / 2;
      for (const [i, step] of steps.entries()) {
        wanted[i] = left + step / 2;
        left += step;
      }
    }
    const positions = locatorPositions(wanted, space, steps);
    if (!positions) return null;
    for (const [i, text] of labels.entries()) {
      const cx = vertical ? (edge === "left" ? frame.x - 45 : frame.x + frame.w + 45) : start + positions[i];
      const cy = vertical ? start + positions[i] : (edge === "top" ? frame.y - 15 : frame.y + frame.h + 15);
      const w = vertical ? 78 : widths[i];
      const tag = { x: cx - w / 2, y: cy - 9, w, h: 18 };
      placed.push({ text, edge, cx, cy, end: shared ? ends[i - 1] ?? null : ends[i], tag });
    }
  }
  return placed;
}

/** Whether a folder's outline goes round every card of the picture. */
function goesRoundAll(group: PrintBox, scene: MapReading): boolean {
  const all = extent(scene.cards);
  return group.x <= all.x && group.y <= all.y && group.x + group.w >= all.x + all.w && group.y + group.h >= all.y + all.h;
}

/** The part of a sheet that lies inside every outline that goes round the whole picture, clear of its line. */
function insideOf(scene: MapReading, layout: Layout, tile: PrintTile, drawing: PrintBox): PrintBox {
  const { project } = tileProjectors(layout, tile, drawing);
  let { x, y, w, h } = drawing;
  for (const group of scene.groups) if (goesRoundAll(group, scene)) {
    const round = project(group), right = Math.min(x + w, round.x + round.w - 10), bottom = Math.min(y + h, round.y + round.h - 10);
    x = Math.max(x, round.x + 10); y = Math.max(y, round.y + 10); w = right - x; h = bottom - y;
  }
  return { x, y, w, h };
}

function collectTileObstacles(
  scene: MapReading,
  layout: Layout,
  tile: PrintTile,
  seamTags: readonly PlacedSeamTag[],
  drawing: PrintBox
): PrintBox[] {
  const { project, frame } = tileProjectors(layout, tile, drawing);
  const obstacles: PrintBox[] = [];
  if (scene.partial || layout.tiles.length > 1) {
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const cx = frame.x + (side > 0 ? frame.w + 4 : -4);
      const cy = frame.y + (end > 0 ? frame.h + 4 : -4);
      obstacles.push({ x: cx - 10, y: cy - 10, w: 20, h: 20 });
    }
  }
  // Nothing is written over a folder, unless it goes round everything here: then its empty part is the picture's own.
  for (const group of scene.groups) {
    const own = goesRoundAll(group, scene) ? group.name : group;
    if (own && intersects(tile, own)) obstacles.push(project(own));
  }
  for (const card of scene.cards) {
    if (intersects(card, tile)) obstacles.push(project(card));
  }
  for (const wire of scene.wires) {
    if (intersects(wire, tile)) obstacles.push(project(wire));
  }
  for (const placed of seamTags) obstacles.push(placed.tag);
  return obstacles;
}

/** Produce one SVG per physical sheet. Empty results explain what must change before printing. */
export function renderLocalPrintSheets(
  options: "facing" | "visible" | PrintSheetOptions = "facing"
): { pages: SVGSVGElement[]; message?: string; geometry: PrintSheetGeometry } {
  const normalized: PrintSheetOptions = typeof options === "string" ? { mode: options } : options;
  const mode = normalized.mode ?? "facing";
  const geometry = printSheetGeometry(normalized.paper ?? "auto", normalized.orientation ?? "landscape");
  const tokens = printInkTokens(normalized.ink ?? "monochrome");
  const view = document.querySelector<HTMLElement>("#view-map.active");
  const layer = view?.querySelector<HTMLElement>("#map-viewport");
  if (!view || !layer || !layer.querySelector(".local-placed") ||
      document.querySelector('[data-camera="moving"],[data-turning],[data-moving="true"],[data-directory-busy="true"],[data-search-status="running"],.local-look-fading,.perspective-transition')) {
    return { pages: [], message: "Wait for the map to settle before printing.", geometry };
  }
  const readings = comparedRows(layer, mode === "facing");
  const scenes = readings.length ? readings.map(answer => snapshot(view, layer, answer)) : [snapshot(view, layer)];
  const scene = scenes[0];
  if (!scene.cards.length && !scene.groups.length) {
    return { pages: [], message: "Bring a file or folder into view to print it.", geometry };
  }
  if (scenes.some(s => s.comparison && (s.cards.length !== 2 || s.comparison.path && !s.wires.length))) {
    return { pages: [], message: "Bring both comparison cards into view.", geometry };
  }
  if (scenes.length === 2) {
    // Both snapshots read the same two elements in DOM order. Keep their lettering
    // registered while drawing only the active question's own pins and line.
    for (const [i, card] of scene.cards.entries()) {
      const partner = scenes[1].cards[i];
      card.spacingPins = partner.spacingPins = [...card.pins, ...partner.pins];
    }
  }
  const drawNotes = shouldDrawPrintNotes(geometry.preset);
  const pages: SVGSVGElement[] = [];
  const ruler = document.createElement("canvas").getContext("2d")!;
  /** The view cut into sheets, with the references at every cut: null where there are too many sheets, or no `tags` where an edge has no room for its references. */
  const cut = (fill: number, narrowest?: number): { layout: Layout; tags: PlacedSeamTag[][][] | null } | null => {
    const layout = printLayout(extent(scenes.map(s => s.bounds)), scene.cards, scene.zoom, scenes.some(s => s.wires.length > 0), geometry.drawing, fill, narrowest);
    if (!layout || layout.tiles.length * scenes.length > MAX_PAGES) return null;
    const cutsBySide = scenes.map((pose, side) => cutsOf(layout, pose, side));
    const tags = layout.tiles.map((tile, i) => cutsBySide.map(cuts => placeSeamTags(layout, tile, cuts[i] ?? [], geometry.drawing, ruler)));
    return { layout, tags: tags.every((sides): sides is PlacedSeamTag[][] => !sides.includes(null)) ? tags : null };
  };
  const cutsOf = (layout: Layout, pose: typeof scene, side: number): SeamLocator[][] => {
    const sheet = (i: number) => i * scenes.length + side + 1;
    const reserved = pose.wires.find(w => w.ordinal)?.ordinal;
    let next = 0;
    return layout.tiles.length > 1 ? seamLocators(layout.tiles, pose.wires.map(w => {
      if (!w.ordinal && ++next === reserved) next++;
      const { a, b, c, d, e, f } = w.m;
      return { peeled: !!w.ordinal, number: w.ordinal || next, points: pathPoints(w.d).map(({ x, y }) => ({
        x: a * x + c * y + e, y: b * x + d * y + f
      })) };
    }), sheet, { x: WIRE_WIDTH / layout.scaleX, y: WIRE_WIDTH / layout.scaleY }) : [];
  };
  const whole = cut(FILLS[0]);
  if (!whole) return { pages: [], message: "This view needs more than 24 sheets. Zoom in to print a smaller area.", geometry };
  let sheets = whole;
  for (const fill of FILLS.slice(1)) if (!sheets.tags) sheets = cut(fill) ?? sheets;
  for (const fill of FILLS) if (!sheets.tags && scene.cards.length) sheets = cut(fill, narrowestFor(scene.cards, scene.zoom)) ?? sheets;
  const { layout, tags } = sheets;
  if (!tags) return { pages: [], message: "Too many wires cross one sheet edge. Zoom in to print a smaller area.", geometry };
  for (const [i, tile] of layout.tiles.entries()) {
    const seamTagsBySide = tags[i];
    const sharedNotes = drawNotes
      ? sharedNotesArea(
        scenes.map((pose, side) => collectTileObstacles(pose, layout, tile, seamTagsBySide[side], geometry.drawing)),
        insideOf(scene, layout, tile, geometry.drawing)
      )
      : undefined;
    for (const [side, pose] of scenes.entries()) {
      const number = i * scenes.length + side + 1;
      const partner = scenes.length === 2 ? number + (side ? -1 : 1) : undefined;
      pages[number - 1] = drawPage(
        pose,
        ruler,
        layout,
        tile,
        seamTagsBySide[side],
        sharedNotes,
        number,
        layout.tiles.length * scenes.length,
        geometry,
        tokens,
        partner
      );
    }
  }
  return { pages, geometry };
}

function drawPage(
  scene: MapReading,
  ruler: CanvasRenderingContext2D,
  layout: Layout,
  tile: PrintTile,
  seamTags: readonly PlacedSeamTag[],
  notes: PrintBox | undefined,
  number: number,
  total: number,
  geometry: PrintSheetGeometry,
  tokens: PrintInkTokens,
  partner?: number
): SVGSVGElement {
  const { scaleX: sx, scaleY: sy } = layout;
  const { mirrored } = scene;
  const { pageW, pageH, drawing } = geometry;
  const rightX = pageW - 18;
  const footerRuleY = pageH - 34;
  const footerTextY = pageH - 12;
  const page = document.createElementNS(NS, "svg");
  page.setAttribute("viewBox", `0 0 ${pageW} ${pageH}`);
  page.setAttribute("font-family", "Arial, sans-serif");
  page.setAttribute("fill", tokens.ink);
  const { x, y, project, frame } = tileProjectors(layout, tile, drawing);
  let parent: SVGElement = page;
  function draw(tag: string, attrs: Record<string, string | number>): SVGElement {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    parent.append(node);
    return node;
  }
  // Measure before emitting, since the sheet isn't mounted until beforeprint.
  let shortened = false;
  function label(left: number, top: number, text: string, room: number, size = 13, weight = 400, fill = tokens.ink, end = false): void {
    if (!text || room < 16) return;
    // Repeat complete lines in the overlap at a seam. A print viewer can find even
    // invisible SVG words, so never emit hidden text from the other side of a cut.
    if (parent !== page) {
      if (top < frame.y + size * 0.8 || top > frame.y + frame.h - 3) return;
      const start = Math.max(frame.x + 3, end ? left - room : left);
      const stop = Math.min(frame.x + frame.w - 3, end ? left : left + room);
      room = stop - start;
      if (room < 28) return;
      left = end ? stop : start;
    }
    ruler.font = `${weight} ${size}px Arial, sans-serif`;
    if (ruler.measureText(text).width > room) {
      const letters = Array.from(text);
      let lo = 0, hi = letters.length;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (ruler.measureText(letters.slice(0, mid).join("") + "…").width > room) hi = mid - 1;
        else lo = mid;
      }
      text = letters.slice(0, lo).join("") + "…";
      shortened = true;
    }
    draw("text", { x: left, y: top, "font-size": size, "font-weight": weight, fill, "text-anchor": end ? "end" : "start" }).textContent = text;
  }
  function line(x1: number, y1: number, x2: number, y2: number, stroke: string = tokens.ink, width = 1): void {
    draw("line", { x1, y1, x2, y2, stroke, "stroke-width": width });
  }
  function mark(cx: number, cy: number, offers: boolean): void {
    if (offers) {
      draw("rect", {
        x: cx - 5, y: cy - 5, width: 10, height: 10, rx: 0.5,
        fill: tokens.offersMarkFill, stroke: tokens.offersMarkStroke, "stroke-width": 1.8
      });
    } else {
      draw("circle", {
        cx, cy, r: 5,
        fill: tokens.usesMarkFill,
        stroke: tokens.usesMarkStroke,
        "stroke-width": 1.8
      });
    }
  }
  function trace({ d, m, conduit, selected, road }: MapReading["wires"][number], folder: boolean): void {
    const weight = folder ? 1 : conduit ? 3.2 : selected ? 2.5 : WIRE_WIDTH;
    const ctmScale = Math.hypot(m.a * sx, m.b * sy) || 1;
    const stroke = folder ? tokens.folderStroke : conduit ? tokens.wireConduit : selected ? tokens.wireSelected : tokens.wire;
    draw("path", {
      d,
      fill: road ? stroke : folder ? tokens.folderFill : "none",
      stroke: road ? "none" : stroke,
      "stroke-width": weight / ctmScale,
      "stroke-dasharray": folder ? "4 3" : conduit ? "6 6" : "none",
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
      transform: `matrix(${m.a * sx} ${m.b * sy} ${m.c * sx} ${m.d * sy} ${x(m.e)} ${y(m.f)})`
    });
  }

  // What stands twice is one file.
  const files = scene.cards.filter((c, at) => c.file && scene.cards.findIndex(o => o.file && o.title === c.title && o.directory === c.directory) === at);
  const focus = files.find(c => c.focus) ?? (files.length === 1 ? files[0] : undefined);
  const folders = scene.cards.filter(c => !c.file && !c.sheet && !c.again).length;
  const count = [
    files.length && (files.length === 1 ? "1 file" : `${files.length} files`),
    folders && (folders === 1 ? "1 folder" : `${folders} folders`)
  ].filter(Boolean).join(", ");
  const question = scene.comparison;
  const title = question ? question.sourceId + " · " + question.answer.symbol
    : scene.selectedPair ? "R" + scene.selectedPair : focus?.directory || "LIVE DOCUMENTATION";
  const scopeRoom = Math.min(400, Math.floor(drawing.w * 0.45));
  const titleRoom = Math.max(120, drawing.w - scopeRoom - 14);
  const headingRoom = Math.max(160, drawing.w - 268);
  label(18, 22, title, titleRoom, 12.6, 700, tokens.secondary);
  const headingText = question ? comparisonVerdict(question.answer) : focus?.title || "Local Map";
  let headingSize = question ? geometry.compareHeadingUnits : geometry.headingUnits;
  if (question && geometry.preset.group === "poster") {
    ruler.font = `700 ${headingSize}px Arial, sans-serif`;
    if (ruler.measureText(headingText).width > headingRoom) {
      headingSize = Math.round(Math.max(17, headingSize * 0.86) * 10) / 10;
    }
  }
  label(16, 56, headingText, headingRoom, headingSize, 700, tokens.ink);
  const scope = scene.partial ? "Visible area" : focus ? "Local Map" : "";
  label(rightX, 23, [scope, `${count || "Folders"} shown`].filter(Boolean).join("   /   "), scopeRoom, 14, 700, tokens.secondary, true);
  if (scene.wires.length || question) {
    const leftLegendFill = tokens.mode === "color" ? (mirrored ? tokens.usesMarkStroke : tokens.offersMarkStroke) : tokens.ink;
    const rightLegendFill = tokens.mode === "color" ? (mirrored ? tokens.offersMarkStroke : tokens.usesMarkStroke) : tokens.ink;
    label(rightX - 150, 54, mirrored ? "Uses" : "Offers", 90, 14, 700, leftLegendFill, true);
    line(rightX - 134, 49, rightX - 62, 49, tokens.wire, 1.6);
    mark(rightX - 134, 49, !mirrored);
    mark(rightX - 62, 49, mirrored);
    label(rightX - 46, 54, mirrored ? "Offers" : "Uses", 49, 14, 700, rightLegendFill);
  } else label(rightX, 54, scene.quiet ? "Connections hidden" : "No connections shown", 232, 14, 700, tokens.ink, true);
  line(18, 72, rightX, 72, tokens.ink, 1.6);

  // A nested viewport clips at a sheet seam. Keep all coordinates in the page's own units.
  if (scene.partial || layout.tiles.length > 1) {
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const cx = frame.x + (side > 0 ? frame.w + 4 : -4);
      const cy = frame.y + (end > 0 ? frame.h + 4 : -4);
      line(cx, cy, cx - side * 10, cy, tokens.secondary);
      line(cx, cy, cx, cy - end * 10, tokens.secondary);
    }
  }
  // Two frames, one half behind the other: this file stands a second time in the picture.
  const twin = (left: number, top: number): void => {
    draw("rect", { x: left + 0.75, y: top + 0.75, width: 9, height: 7.5, rx: 1.6, fill: "none", stroke: tokens.ink, "stroke-width": 1.2 });
    draw("rect", { x: left + 6.25, y: top + 3.75, width: 9, height: 7.5, rx: 1.6, fill: tokens.ink, stroke: tokens.cardFill, "stroke-width": 1 });
  };
  parent = draw("svg", { x: frame.x - 3, y: frame.y - 3, width: frame.w + 6, height: frame.h + 6,
    viewBox: `${frame.x - 3} ${frame.y - 3} ${frame.w + 6} ${frame.h + 6}`, overflow: "hidden" });
  for (const group of scene.groups.filter(g => intersects(tile, g))) {
    const b = project(group);
    trace(group, true);
    if (group.name && intersects(group.name, tile)) {
      // Nested folders can share an edge. Use the map's collision-free caption position.
      const name = project(group.name);
      const top = Math.max(frame.y + 15, name.y + name.h / 2 + 5);
      if (name.y + name.h >= frame.y) {
        label(name.x, top, group.name.text.replaceAll("/", " / "), b.x + b.w - name.x - 8, 13.4, 700, tokens.secondary);
      }
    }
  }
  for (const tie of scene.ties.filter(t => intersects(t, tile))) trace(tie, true);
  const cards = scene.cards.filter(c => intersects(c, tile));
  for (const card of cards) {
    // The lines a folder says beside its cards stand on the folder's own ground.
    if (card.list) continue;
    const b = project(card);
    draw("rect", {
      x: b.x, y: b.y, width: b.w, height: b.h, rx: 5,
      fill: card.folder && tokens.folderFill !== "none" ? tokens.folderFill : tokens.cardFill,
      "stroke-dasharray": card.folder ? "4 3" : card.again ? "1.5 2.5" : "none",
      stroke: card.focus ? tokens.cardFocusStroke : card.folder ? tokens.folderStroke : tokens.cardStroke,
      "stroke-width": card.focus ? 2.8 : 1.15
    });
  }
  for (const wire of [...scene.wires.filter(w => !w.carried), ...scene.roads].filter(w => intersects(w, tile))) {
    trace(wire, false);
  }
  for (const card of cards) {
    const b = project(card);
    const first = card.rows[0];
    const header = Math.min(31, first ? y(first.y) - b.y - 2 : b.h - 4);
    const { pad } = printCardInsets(b, header, card.spacingPins.map(project));
    const titleY = b.y + Math.min(header - 6, 22);
    label(b.x + pad, titleY, card.title, b.w - pad * 2 - (card.twice ? 24 : 0), 15.4, 700, tokens.ink);
    if (card.twice) twin(b.x + b.w - pad - 16, titleY - 11);
    if (first && !card.list) line(b.x + 1, b.y + header, b.x + b.w - 1, b.y + header, tokens.rule);
    if (card.badge) {
      if (tokens.doorwayFill !== "none") {
        draw("rect", { x: b.x + 6, y: b.y + header + 3, width: Math.max(0, b.w - 12), height: 15, rx: 2, fill: tokens.doorwayFill });
      }
      label(b.x + 10, b.y + header + 15, card.badge, b.w - 20, 12.6, 700, tokens.doorwayText);
    }
    if (card.about) {
      const room = b.w - 2 * pad, end = first ? y(first.y) : b.y + b.h - 4;
      let top = b.y + header + 15, line = "";
      ruler.font = "400 12px Arial, sans-serif";
      for (const word of `${card.about.text} `.split(" ")) {
        const longer = line ? `${line} ${word}` : word;
        if (word && ruler.measureText(longer).width <= room) { line = longer; continue; }
        // The last line there is room for says that more follows.
        const last = top + 14 > end - 3 && !!word;
        if (top > end - 3) break;
        label(b.x + pad, top, last ? `${line} …` : line, room, 12, 400, tokens.secondary);
        if (last) break;
        top += 14;
        line = word;
      }
    }
    // A closed folder has no rule below its name. Its count fits under the letters themselves.
    let bottom = card.folder ? titleY + 4 : b.y + header + (card.badge ? 15 : 0);
    for (const row of card.rows) {
      const cy = y(row.y + row.h / 2);
      const left = x(row.x), beside = card.rows.filter(other => other.x > row.x + 1).map(other => x(other.x) - 10);
      const right = (row.type ? Math.min(b.x + b.w - 8, x(row.x + row.w) - 2) : Math.min(b.x + b.w - 8, ...beside)) - (row.twice ? PIN_ROOM + 22 : 0);
      if (row.badge && tokens.doorwayFill !== "none") {
        draw("rect", {
          x: b.x + 4, y: cy - 11, width: Math.max(0, b.w - 8), height: 22, rx: 2,
          fill: tokens.doorwayFill
        });
        draw("line", {
          x1: b.x + 5, y1: cy - 10, x2: b.x + 5, y2: cy + 10,
          stroke: tokens.doorwayStroke, "stroke-width": 2.4
        });
      }
      if (question && row.selected) draw("rect", { x: b.x + 5, y: cy - 11, width: b.w - 10,
        height: 22, rx: 2, fill: tokens.selectedRowFill, stroke: tokens.selectedRowStroke, "stroke-width": 2 });
      const weight = (row.selected || row.open) && !partner ? 700 : 400;
      ruler.font = `${weight} 13.2px Arial, sans-serif`;
      const said = Math.min(right - left, ruler.measureText(row.title).width + 1);
      label(left, cy + 4, row.title, right - left, 13.2, weight, tokens.ink);
      if (row.twice) twin(right + 6, cy - 6);
      if (row.type) label(right, cy + 4, row.type, right - left - said - 10, 12, 400, tokens.secondary, true);
      // What the outside calls a name stands at the end of its line, clear of the pin there, as on the screen.
      if (row.badge) {
        // On paper nothing is pointed at to read the rest of a route, so its letters give way a little before its end does.
        const room = right - left - said - PIN_ROOM - 10;
        ruler.font = "700 12.5px Arial, sans-serif";
        label(right - PIN_ROOM, cy + 4, row.badge, room, Math.max(9.5, Math.min(12.5, 12.5 * (room - 1) / ruler.measureText(row.badge).width)), 700, tokens.doorwayText, true);
      }
      bottom = cy + 4;
    }
    for (const pin of card.pins) mark(x(pin.x + pin.w / 2), y(pin.y + pin.h / 2), pin.offers);
    let lines = card.counts.length > 1 && b.y + b.h - bottom >= 8 + 2 * COUNT_LINE
      ? [card.counts.slice(0, -1).join(" · "), card.counts[card.counts.length - 1]] : [card.counts.join(" · ")];
    if (card.folder && lines.length < card.counts.length) {
      // A low, narrow box has room for one line under its name: what does not fit there stands at the end of the name's own.
      const long = (text: string, font: string): number => { ruler.font = font; return ruler.measureText(text).width; };
      const [first, ...others] = card.counts, room = b.w - pad * 2, small = "400 12.6px Arial, sans-serif";
      if (long(lines[0], small) > b.w - 20 && long(card.title, "700 15.4px Arial, sans-serif") + 8 + long(first, small) <= room) {
        label(b.x + b.w - pad, titleY, first, room, 12.6, 400, tokens.secondary, true);
        lines = [others.join(" · ")];
      }
    }
    if (b.y + b.h - bottom >= 21) {
      lines.forEach((value, i) => label(b.x + 10, b.y + b.h - 8 - COUNT_LINE * (lines.length - 1 - i), value, b.w - 20, 12.6, 400, tokens.secondary));
    }
  }
  parent = page;
  // Paint leaders underneath the whole row. A long diagonal must never strike through a neighbouring label.
  for (const { edge, cx, cy, end } of seamTags) {
    if (end === null) continue;
    const vertical = edge === "left" || edge === "right";
    line(
      vertical ? (edge === "left" ? frame.x : frame.x + frame.w) : end,
      vertical ? end : (edge === "top" ? frame.y : frame.y + frame.h),
      cx,
      cy,
      tokens.secondary
    );
  }
  for (const { text, cy, tag } of seamTags) {
    draw("rect", { x: tag.x, y: tag.y, width: tag.w, height: tag.h, fill: tokens.paper, stroke: tokens.ink });
    label(tag.x + 4, cy + 4, text, tag.w - 8, 12, 700, tokens.ink);
  }
  if (notes) {
    label(notes.x, notes.y + 14, "NOTES", notes.w, 12.6, 700, tokens.secondary);
    for (let yy = notes.y + 47; yy <= notes.y + notes.h; yy += 32) line(notes.x, yy, notes.x + notes.w, yy, tokens.notesRule, 0.85);
  }
  line(18, footerRuleY, rightX, footerRuleY, tokens.rule);
  label(18, footerTextY, total > 1 ? "Sheet " + number + " of " + total + (partner ? " · Pair " + partner : "") : "Live Documentation", 165, 12.5, 700, tokens.secondary);
  const hints = [
    scene.peel,
    scene.scanFiles ? scene.scanFiles + " files in scan" : "",
    scene.hidden ? `${scene.hidden} hidden connection${scene.hidden === 1 ? "" : "s"}` : "",
    shortened ? "Labels shortened" : ""
  ];
  const coordinates = layout.tiles.length > 1 ? `Row ${tile.row} of ${layout.rows}   /   Column ${tile.column} of ${layout.columns}` : "";
  ruler.font = "400 12.5px Arial, sans-serif";
  const reserved = coordinates ? Math.ceil(ruler.measureText(coordinates).width) + 16 : 0;
  label(rightX, footerTextY, coordinates, reserved, 12.5, 400, tokens.secondary, true);
  label(rightX - reserved, footerTextY, hints.filter(Boolean).join("    /    "), Math.max(120, drawing.w - 178 - reserved), 12.5, 400, tokens.secondary, true);
  return page;
}
