/**
 * Print the part of the settled 2D map in view. Take positions and routed paths directly from
 * the live drawing before the browser changes media. Only map text is copied to the new SVGs.
 */
import { mix, PAPER } from "../../palette";
import { DRAWING, extent, intersects, notesArea, printLayout, type PrintBox, type PrintTile } from "./print-layout";
import { READS_ATTRIBUTE } from "./reading-direction";

const NS = "http://www.w3.org/2000/svg";
const ink = PAPER.text.strong, secondary = PAPER.text.secondary, white = PAPER.line.flow;
const rule = mix(secondary, white, 0.42);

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

function words(element: Element | null): string {
  return element?.textContent?.replace(/[\u200b\u00ad]/gu, "").replace(/\s+/gu, " ").trim() ?? "";
}

function readCard(element: HTMLElement) {
  const folder = element.classList.contains("local-directory-closed");
  const title = element.querySelector(folder ? ".local-directory-closed__text" : ".local-file-name-text");
  const rows = Array.from(element.querySelectorAll(".symbol-row")).flatMap(row => {
    const name = row.querySelector(".symbol-label");
    if (!name || !visible(name)) return [];
    const caption = row.querySelector(".symbol-label-text");
    return [{
      ...box(name), title: words(caption ?? name), selected: row.classList.contains("symbol-pinned-named"),
      badge: words(shown(row, ".symbol-doorway-badge")[0])
    }];
  });
  const pins = shown(element, ".symbol-anchor").map(a => ({
    ...box(a), offers: a.classList.contains("outbound"), internals: a.classList.contains("internals-anchor")
  }));
  const counts = folder
    ? words(element.querySelector(".local-directory-closed__count")).split(", ").filter(Boolean)
    : shown(element, ".local-disclosure")
      .filter(n => n.dataset.symbolDisclosure !== "fold" && !n.closest(".local-cells-picker"))
      .map(words).filter(Boolean);
  return {
    ...box(element), folder, title: words(title), focus: element.matches(".local-focus, .file-pinned"),
    directory: words(shown(element, ".node-path")[0]).split("/").slice(0, -1).join(" / "),
    badge: words(shown(element, ".card-doorway-badge")[0]), rows, pins, counts
  };
}

function geometry(path: SVGPathElement) {
  const m = path.getScreenCTM();
  const d = path.getAttribute("d");
  if (!m || !d || !visible(path)) return [];
  const bounds = box(path);
  // Horizontal and vertical lines have no area. Give them their ink width for clipping and notes.
  return [{ ...bounds, w: Math.max(1, bounds.w), h: Math.max(1, bounds.h), d, m,
    conduit: path.classList.contains("directory-conduit"), selected: path.dataset.pathWire === "true" }];
}

function snapshot(view: HTMLElement, layer: HTMLElement) {
  const viewport = box(view);
  const reader = document.querySelector("#detail-panel.visible");
  if (reader) viewport.w = Math.min(viewport.w, box(reader).x - viewport.x);
  const zoom = layer.getBoundingClientRect().width / layer.offsetWidth;
  const mirrored = layer.getAttribute(READS_ATTRIBUTE) === "usesFirst";
  const all = shown(layer, ".node-card, .local-directory-closed");
  const selected = all.filter(e => intersects(viewport, box(e)));
  const cards = selected.map(readCard);
  const groups = shown(layer, ".local-directory-band:not(.local-directory-root)").flatMap(element => {
    const shape = element.querySelector<SVGPathElement>(":scope > .local-membrane .local-membrane-shape");
    const caption = element.querySelector(":scope > .local-directory-label .local-directory-caption");
    if (!shape || !intersects(viewport, box(element))) return [];
    const name = caption && visible(caption) ? { ...box(caption), text: words(caption) } : undefined;
    return geometry(shape).map(g => ({ ...g, name }));
  });
  const wires = Array.from(layer.querySelectorAll<SVGPathElement>(
    "#map-connections path:is(.connection-path:not(.bundle-run), .directory-conduit)"))
    .filter(p => Number(getComputedStyle(p).strokeOpacity) > 0)
    .flatMap(geometry);
  const bounds = extent([...cards, ...groups, ...wires]);
  const partial = cards.length < all.length;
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
  return { cards, groups, wires: wires.filter(w => intersects(w, bounds)), bounds, zoom, mirrored, partial, hidden, quiet };
}

type MapReading = ReturnType<typeof snapshot>;
type Layout = NonNullable<ReturnType<typeof printLayout>>;

/** Produce one SVG per physical sheet. Empty results explain what must change before printing. */
export function renderLocalPrintSheets(): { pages: SVGSVGElement[]; message?: string } {
  const view = document.querySelector<HTMLElement>("#view-map.active");
  const layer = view?.querySelector<HTMLElement>("#map-viewport");
  if (!view || !layer || !layer.querySelector(".local-placed") ||
      document.querySelector('[data-camera="moving"],[data-turning],[data-moving="true"],[data-directory-busy="true"],[data-search-status="running"],.local-look-fading,.perspective-transition')) {
    return { pages: [], message: "Wait for the map to settle before printing." };
  }
  const scene = snapshot(view, layer);
  if (!scene.cards.length && !scene.groups.length) {
    return { pages: [], message: "Bring a file or folder into view to print it." };
  }
  const layout = printLayout(scene.bounds, scene.cards, scene.zoom,
    scene.cards.some(card => card.badge || card.rows.some(row => row.badge)));
  if (!layout) return { pages: [], message: "This view needs more than 24 sheets. Zoom in to print a smaller area." };
  const pages = layout.tiles.map(tile => drawPage(scene, layout, tile));
  return { pages };
}

function drawPage(scene: MapReading, layout: Layout, tile: PrintTile): SVGSVGElement {
  const { scaleX: sx, scaleY: sy } = layout;
  const { mirrored } = scene;
  const page = document.createElementNS(NS, "svg");
  page.setAttribute("viewBox", "0 0 1000 690");
  page.setAttribute("font-family", "Arial, sans-serif");
  page.setAttribute("fill", ink);
  const x = (n: number): number => DRAWING.x + (n - tile.x) * sx + (layout.columns === 1 ? (DRAWING.w - tile.w * sx) / 2 : 0);
  const y = (n: number): number => DRAWING.y + (n - tile.y) * sy;
  const project = (b: PrintBox): PrintBox => ({ x: x(b.x), y: y(b.y), w: b.w * sx, h: b.h * sy });
  let parent: SVGElement = page;
  function draw(tag: string, attrs: Record<string, string | number>): SVGElement {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    parent.append(node);
    return node;
  }
  // Measure before emitting, since the sheet isn't mounted until beforeprint.
  const ruler = document.createElement("canvas").getContext("2d")!;
  const frame = project(tile);
  let shortened = false;
  function label(left: number, top: number, text: string, room: number, size = 13, weight = 400, fill = ink, end = false): void {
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
  function line(x1: number, y1: number, x2: number, y2: number, stroke: string = ink, width = 1): void {
    draw("line", { x1, y1, x2, y2, stroke, "stroke-width": width });
  }
  function mark(cx: number, cy: number, offers: boolean, internals = false): void {
    if (offers) draw("rect", { x: cx - 5, y: cy - 5, width: 10, height: 10, rx: 0.5 });
    else draw("circle", { cx, cy, r: 5, fill: white, stroke: internals ? secondary : ink,
      "stroke-width": 1.8, "stroke-dasharray": internals ? "3 1.5" : "none" });
  }
  function trace({ d, m, conduit, selected }: MapReading["wires"][number], folder: boolean): void {
    const weight = folder ? 1 : conduit ? 3.2 : selected ? 2.5 : 1.6;
    draw("path", { d, fill: "none", stroke: folder ? rule : selected ? ink : secondary, "stroke-width": weight / (Math.abs(m.a) * sx || 1),
      "stroke-dasharray": folder ? "4 3" : conduit ? "6 6" : "none", "stroke-linejoin": "round", "stroke-linecap": "round",
      transform: `matrix(${m.a * sx} ${m.b * sy} ${m.c * sx} ${m.d * sy} ${x(m.e)} ${y(m.f)})` });
  }

  const files = scene.cards.filter(c => !c.folder);
  const focus = files.find(c => c.focus) ?? (files.length === 1 ? files[0] : undefined);
  const folders = scene.cards.length - files.length;
  const count = [
    files.length && (files.length === 1 ? "1 file" : `${files.length} files`),
    folders && (folders === 1 ? "1 closed folder" : `${folders} closed folders`)
  ].filter(Boolean).join(", ");
  label(18, 22, focus?.directory || "LIVE DOCUMENTATION", 650, 12.6, 700, secondary);
  label(16, 56, focus?.title || "Local Map", 696, 29, 700);
  const scope = scene.partial ? "Visible area" : focus ? "Local Map" : "";
  label(982, 23, [scope, `${count || "Folders"} shown`].filter(Boolean).join("   /   "), 300, 14, 700, secondary, true);
  if (scene.wires.length) {
    label(832, 54, mirrored ? "Uses" : "Offers", 90, 14, 700, ink, true);
    line(848, 49, 920, 49, secondary, 1.6);
    mark(848, 49, !mirrored);
    mark(920, 49, mirrored);
    label(936, 54, mirrored ? "Offers" : "Uses", 49, 14, 700);
  } else label(982, 54, scene.quiet ? "Connections hidden" : "No connections shown", 232, 14, 700, ink, true);
  line(18, 72, 982, 72, ink, 1.6);

  // A nested viewport clips at a sheet seam. Keep all coordinates in the page's own units.
  const obstacles: PrintBox[] = [];
  if (scene.partial || layout.tiles.length > 1) {
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const cx = frame.x + (side > 0 ? frame.w + 4 : -4);
      const cy = frame.y + (end > 0 ? frame.h + 4 : -4);
      line(cx, cy, cx - side * 10, cy, secondary);
      line(cx, cy, cx, cy - end * 10, secondary);
      obstacles.push({ x: cx - 10, y: cy - 10, w: 20, h: 20 });
    }
  }
  parent = draw("svg", { x: frame.x - 3, y: frame.y - 3, width: frame.w + 6, height: frame.h + 6,
    viewBox: `${frame.x - 3} ${frame.y - 3} ${frame.w + 6} ${frame.h + 6}`, overflow: "hidden" });
  for (const group of scene.groups.filter(g => intersects(tile, g))) {
    const b = project(group);
    obstacles.push(b);
    trace(group, true);
    if (group.name && intersects(group.name, tile)) {
      // Nested folders can share an edge. Use the map's collision-free caption position.
      const name = project(group.name);
      const top = Math.max(frame.y + 15, name.y + name.h / 2 + 5);
      if (name.y + name.h >= frame.y) {
        label(name.x, top, group.name.text.replaceAll("/", " / "), b.x + b.w - name.x - 8, 13.4, 700, secondary);
      }
    }
  }
  const cards = scene.cards.filter(c => intersects(c, tile));
  for (const card of cards) {
    const b = project(card);
    obstacles.push(b);
    draw("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 5, fill: white, "stroke-dasharray": card.folder ? "4 3" : "none",
      stroke: card.focus ? ink : secondary, "stroke-width": card.focus ? 2.8 : 1.15 });
  }
  for (const wire of scene.wires.filter(w => intersects(w, tile))) {
    obstacles.push(project(wire));
    trace(wire, false);
  }
  for (const card of cards) {
    const b = project(card);
    const first = card.rows[0];
    const header = Math.min(31, first ? y(first.y + first.h / 2) - b.y - 12 : b.h - 4);
    const pad = card.pins.some(p => y(p.y + p.h / 2) - b.y < header) ? 24 : 10;
    label(b.x + pad, b.y + Math.min(header - 6, 22), card.title, b.w - pad * 2, 15.4, 700);
    if (first) line(b.x + 1, b.y + header, b.x + b.w - 1, b.y + header, rule);
    if (card.badge) label(b.x + 10, b.y + header + 15, card.badge, b.w - 20, 12.6, 700, secondary);
    let bottom = b.y + header + (card.badge ? 15 : 0);
    // Pins belong to the projected drawing, letters and the five-unit marks stay at print size.
    const inset = card.pins.reduce((margin, p) => {
      const offset = x(p.x + p.w / 2) - b.x;
      return Math.max(margin, Math.min(offset, b.w - offset) + 11);
    }, 12);
    for (const row of card.rows) {
      const cy = y(row.y + row.h / 2);
      const left = mirrored ? b.x + b.w - inset : b.x + inset;
      label(left, cy + 4, row.title, b.w - 2 * inset, 13.2, row.selected ? 700 : 400, ink, mirrored);
      if (row.badge) label(left, cy + 20, row.badge, b.w - inset - 8, 12.5, 700, secondary, mirrored);
      bottom = cy + (row.badge ? 20 : 4);
    }
    for (const pin of card.pins) mark(x(pin.x + pin.w / 2), y(pin.y + pin.h / 2), pin.offers, pin.internals);
    const lines = card.counts.length > 1 && b.y + b.h - bottom >= 38
      ? [card.counts.slice(0, -1).join(" · "), card.counts[card.counts.length - 1]] : [card.counts.join(" · ")];
    if (b.y + b.h - bottom >= 21) {
      lines.forEach((value, i) => label(b.x + 10, b.y + b.h - 8 - 15 * (lines.length - 1 - i), value, b.w - 20, 12.6, 400, secondary));
    }
  }
  parent = page;
  const notes = notesArea(obstacles);
  if (notes) {
    label(notes.x, notes.y + 14, "NOTES", notes.w, 12.6, 700, secondary);
    for (let yy = notes.y + 47; yy <= notes.y + notes.h; yy += 32) line(notes.x, yy, notes.x + notes.w, yy, PAPER.line.border, 0.85);
  }
  line(18, 656, 982, 656, rule);
  label(18, 678, "Live Documentation", 150, 12.5, 700, secondary);
  const hints = [
    scene.hidden ? `${scene.hidden} hidden connection${scene.hidden === 1 ? "" : "s"}` : "",
    files.some(c => c.counts.length) ? "Folded rows omitted" : "",
    shortened ? "Labels shortened" : "",
    layout.tiles.length > 1 ? `Row ${tile.row} of ${layout.rows}   /   Column ${tile.column} of ${layout.columns}` : ""
  ];
  label(982, 678, hints.filter(Boolean).join("    /    "), 800, 12.5, 400, secondary, true);
  return page;
}
