/**
 * Builds the 3D Local Map's live legend from what is currently drawn and keeps
 * the 2D legend's file-kind and gathered-wire rows synchronized with the map.
 *
 * Every legend entry stays compact on screen (a swatch and at most two words)
 * with its full explanation in tooltips and `aria-description`, omitting marks
 * whose visual encoding is not present in the active filter or history commit.
 */

import { requireElement } from "../dom";
import { activePalette, marblesDrawn, whenPaletteChanges } from "../palette";
import { spatialNodeStyle, spatialNodeStyles } from "../views/forceGraphAppearance";
import type { SpatialGraphData } from "../views/forceGraphData";
import { UNSUPPORTED_KIND } from "../views/localView/branches";
import { TURNING_ATTRIBUTE } from "../views/localView/mirror-motion";
import { UNSUPPORTED } from "./sources-facts";

/** What the 3D picture draws beyond its data: the key says only what is on screen (2026-10-30). */
export interface SpatialLegendDrawn {
  /** Whether reference wires are drawn: always in the connections layout, on demand in the structure layout. */
  references: boolean;
  /** Whether a path's wires are drawn at full strength. */
  path: boolean;
  /** Whether the picture ends in a frontier: a last hop of connections drawn dimmed, a click on which shows more (2026-10-31). */
  frontier: boolean;
  /** Whether any sphere wears a ring: connections the picture does not show, a click on which shows them (2026-11-02). */
  rings: boolean;
  /** Whether any group is drawn wrapped, the Group Wrappers experiment: its files hidden in a shape a click opens (2026-11-05). */
  wrapped?: boolean;
  /** Whether any directory shell is drawn, the same experiment's second rule: a directory's hidden files as one body (2026-11-05). */
  shells?: boolean;
  /**
   * The archetypes of the files drawn as cells within wrapped groups and directory shells, which are no spheres of the
   * graph: the kinds' row names theirs too (2026-11-16; on the tidepool sample's Structure the bags held the tests and
   * assets, and the key named neither).
   */
  inside?: readonly string[];
  /** Whether a sphere wears the tests' ring, and whether a documented sphere wears its rim. */
  tested?: boolean;
  documented?: "rim" | null;
  /** Whether any sphere stands in a cloud: many files use it. */
  clouds?: boolean;
}

/** A sample of the key and the words beside it, two at most. */
export interface SpatialLegendMark {
  label: string;
  color: string;
  /** Whether the sample draws as a hollow outline matching its 3D sphere (unsupported files, 2026-12-05). */
  hollow?: true;
}

/**
 * One row of the key (2026-11-16): the sample the stylesheet draws from its shape, the mark's words, and the sentence
 * that says what the mark means, which is drawn nowhere: a pointer reads it as the row's tooltip and assistive
 * technology as its description. A row samples one mark; the kinds' row alone has a mark for each kind drawn, each
 * with its one word.
 */
export interface SpatialLegendRow {
  shape: "node" | "veins" | "tested" | "documented" | "size" | "cloud" | "width" | "wire" | "arrow" | "path" | "frontier" | "ring" | "wrapped" | "shell";
  marks: SpatialLegendMark[];
  description: string;
}

/** The kinds whose colours are drawn, in the table's order. */
const kindMarks = (drawn: ReadonlySet<SpatialLegendMark>): SpatialLegendMark[] => Object.values(spatialNodeStyles()).filter(style => drawn.has(style));

/** The rows of the key for a filtered graph at the moment shown, in reading order; pure, so that a test can read them. */
export function spatialLegendRows(graph: SpatialGraphData, symbolScale: number, drawn: SpatialLegendDrawn): SpatialLegendRow[] {
  const styles = new Set([...graph.nodes.map(node => spatialNodeStyle(node.archetype)), ...(drawn.inside ?? []).map(archetype => spatialNodeStyle(archetype))]);
  const kinds = new Set(graph.links.map(link => link.kind));
  const { scene, kind, role } = activePalette(), grey = scene.keySample;
  const rows: SpatialLegendRow[] = styles.size ? [{ shape: "node", marks: kindMarks(styles), description: "Colour: the kind of file, directory or document a sphere stands for." }] : [];
  // With the marbles on (2026-11-17), what a ball's veins mean, in the two words the 2D key gives the roles.
  if (marblesDrawn() && [...styles].some(style => style !== spatialNodeStyles().directory)) {
    rows.push({ shape: "veins", marks: [{ label: "Offers", color: role.offers }, { label: "Uses", color: role.uses }],
      description: "A file's veins: in the offering colour as many as the files that use it, in the using colour as many as the files it uses; its glass is its kind." });
  }
  const row = (shape: SpatialLegendRow["shape"], label: string, color: string, description: string): void => { rows.push({ shape, marks: [{ label, color }], description }); };
  // A sphere's backing (the trial of 2026-11-27), in the two words and the shapes the 2D key gives a card's.
  const { hasTests, hasDocs } = activePalette();
  if (drawn.tested) row("tested", "Test-backed", hasTests.mark, "A sphere in this ring: tests use the file.");
  if (drawn.documented === "rim") row("documented", "Documented", hasDocs.mark, "A sphere edged in this colour: hand-authored documentation cites or is linked from this file.");
  if (graph.nodes.length && symbolScale > 0) {
    // Folders and documents offer no symbols and are drawn at one size, the same for both (2026-11-27); the sentence names those drawn.
    const folders = styles.has(spatialNodeStyles().directory), documents = styles.has(spatialNodeStyles().document);
    const fixed = folders && documents ? " Folders and documents are all one size." : folders ? " Folders are all one size." : documents ? " Documents are all one size." : "";
    row("size", "Size", grey, `Size: how much is in a file, by its public symbols and its bytes.${fixed}`);
  }
  if (drawn.clouds) row("cloud", "Most used", grey, "Haze: how many files use this one. The thicker it is, the more do; a bare sphere has two users at most.");
  const references = [...kinds].some(kind => kind !== "containment" && kind !== "related-doc" && kind !== "cited-by");
  if (references && drawn.references) row("width", "References", scene.wire, "Width: the number of references between two files.");
  if (drawn.path) row("path", "Path", scene.wire, "The path asked for, wide and bright. What is not on it is faded.");
  if (drawn.frontier) row("frontier", "Beyond", grey, "Dimmed: a hop beyond, or another group. Press one to see more.");
  if (drawn.rings) row("ring", "More connected", grey, "A ring: more is connected to this file than the picture shows. Press the file to see it.");
  if (drawn.wrapped) row("wrapped", "Wrapped group", grey, "A wrapped group: its files are not shown. Press it to open it.");
  if (drawn.shells) row("shell", "Directory shell", grey, "A shell: the files of a directory, drawn as one body. Press it to open it.");
  if (kinds.has("containment")) row("wire", "Contains", kind.directory, "A directory holds the file or the directory at the line's other end.");
  if (kinds.has("related-doc")) row("arrow", "Cites", kind.document, "From a file to a document that the file's own words cite.");
  if (kinds.has("cited-by")) row("arrow", "Cited by", scene.citedBy, "From a document to a file that the document's links name.");
  return rows;
}

/** A row's samples, each with its words beside it. */
function marksOf(shape: SpatialLegendRow["shape"], marks: readonly SpatialLegendMark[]): HTMLElement[] {
  return marks.map(({ label, color, hollow }) => {
    const mark = document.createElement("span");
    mark.className = "legend-mark";
    const sample = document.createElement("span");
    sample.className = `spatial-legend-sample spatial-legend-sample--${shape}${hollow ? " spatial-legend-sample--unsupported" : ""}`;
    sample.setAttribute("aria-hidden", "true");
    sample.style.setProperty("--legend-color", color);
    const word = document.createElement("span");
    word.className = "legend-word";
    word.textContent = label;
    mark.append(sample, word);
    return mark;
  });
}

/**
 * The 2D key's hollow mark (2026-12-03): a file no reader read is drawn among a directory's cells sunk and of no kind's
 * colour, whatever Display's Show Unsupported Files says, and the key says so in the kind's word beside the kinds; a mark
 * on the picture the key does not explain is one a person must guess.
 */
function unsupportedMark(): HTMLElement {
  const [mark] = marksOf("node", [{ label: UNSUPPORTED, color: "transparent" }]);
  mark.querySelector(".spatial-legend-sample")!.classList.add("spatial-legend-sample--unsupported");
  return mark;
}

const previous = new WeakMap<HTMLElement, string>();

/** Describe the spatial map's filtered, current-moment encodings without changing its geometry or attention. */
export function renderSpatialLegend(graph: SpatialGraphData, symbolScale: number, drawn: SpatialLegendDrawn): void {
  const legend = requireElement("spatial-legend");
  const rows = spatialLegendRows(graph, symbolScale, drawn);
  const signature = JSON.stringify(rows);
  if (previous.get(legend) === signature) return;
  previous.set(legend, signature);
  drawLegend(legend, rows);
}

/** Draws the rows of a key into its element. */
export function drawLegend(legend: HTMLElement, rows: readonly SpatialLegendRow[]): void {
  legend.replaceChildren(...rows.map(({ shape, marks, description }) => {
    const row = document.createElement("div");
    row.className = shape === "node" || shape === "veins" ? "legend-row legend-row--kinds" : "legend-row";
    row.setAttribute("role", "listitem");
    row.title = description;
    row.setAttribute("aria-description", description);
    row.append(...marksOf(shape, marks));
    return row;
  }));
}

/**
 * Keep the 2D legend's gathered-wire width row synced with whether `#map-connections` currently draws any gathered
 * pair-lines (`[data-gathered="true"]`, e.g. unpinned Flow directory pair wires).
 */
export function syncLocalGatheredLegend(): void {
  const legend = document.getElementById("local-legend");
  if (!legend) return;
  const connections = document.getElementById("map-connections");
  const gathered = connections?.dataset.active === "true" && Boolean(connections.querySelector('[data-gathered="true"]'));
  if (gathered) legend.dataset.gathered = "true";
  else delete legend.dataset.gathered;
}

/**
 * The 2D map's kinds (2026-11-16): the template's `local-legend-kinds` row, where the template has one, holds a mark
 * for each kind whose colour a closed directory's cells are drawn in, and stands empty, which the stylesheet hides,
 * while no coloured cell is drawn. The kinds are read from the cells themselves, whose kinds the 2D map writes and whose
 * colours this key shares with it: a cell hidden at the look shown, or drawn in the one grey, counts for nothing. A
 * palette chosen later draws the row again in its colours.
 */
export function watchLocalKinds(): () => void {
  syncLocalGatheredLegend();
  const row = document.getElementById("local-legend-kinds"), map = document.getElementById("map-container");
  if (!row || !map) return () => {};
  const layer = map.parentElement;
  const view = map.closest<HTMLElement>(".view-container");
  const isActive = (): boolean => !view || view.classList.contains("active");
  let pending = 0, shown = "";
  const draw = (): void => {
    pending = 0;
    // Never inspect or mutate the 2D legend while #view-map is put away (for example when releaseCover() removes
    // .perspective-held during the transition to 3D, which otherwise ran checkVisibility() on every cell and triggered
    // a ~180 ms second-frame style-invalidation stall, 2026-11-24). During a 3D Mirror turn, rotateY(90deg) and edge-on
    // opacity make checkVisibility() transiently report false; hold the standing kinds until the turn finishes.
    if (!isActive() || layer?.hasAttribute(TURNING_ATTRIBUTE)) return;
    const styles: Readonly<Record<string, SpatialLegendMark>> = spatialNodeStyles(), drawn = new Set<SpatialLegendMark>();
    let unsupported = false;
    for (const cell of map.querySelectorAll<SVGElement>(".local-cell")) {
      if (cell.dataset.kind === UNSUPPORTED_KIND) {
        if (!unsupported && cell.checkVisibility({ visibilityProperty: true })) unsupported = true;
        continue;
      }
      const kind = styles[cell.dataset.kind ?? ""];
      if (kind && !drawn.has(kind) && cell.checkVisibility({ visibilityProperty: true })) drawn.add(kind);
    }
    if (!drawn.has(styles.document)) {
      for (const docCard of map.querySelectorAll<HTMLElement>(".node-card.local-file-document")) {
        if (docCard.checkVisibility({ visibilityProperty: true })) {
          drawn.add(styles.document);
          break;
        }
      }
    }
    const marks = kindMarks(drawn), signature = `${marks.map(mark => `${mark.label}${mark.color}`).join()}${unsupported ? `,${UNSUPPORTED}` : ""}`;
    if (signature === shown) return;
    shown = signature;
    row.replaceChildren(...marksOf("node", marks), ...(unsupported ? [unsupportedMark()] : []));
  };
  const schedule = (): void => {
    if (!pending && isActive()) pending = requestAnimationFrame(draw);
  };
  // The cells are drawn and redrawn inside closed boxes and encasing directory handles, Document cards appear directly on
  // the map when Show Docs is ticked, and a look shows or hides cells by the map's attributes.
  const concerns = (node: Node): boolean => node instanceof Element
    && (node.matches(".local-directory-closed, .local-directory-closed *, .local-handle-cells, .local-handle-cells *, .node-card.local-file-document")
      || !!node.querySelector(".local-directory-closed, .local-handle-cells, .node-card.local-file-document"));
  const cells = new MutationObserver(changes => {
    if (isActive() && !pending && changes.some(change => concerns(change.target) || [...change.addedNodes, ...change.removedNodes].some(concerns))) {
      pending = requestAnimationFrame(draw);
    }
  });
  cells.observe(map, { childList: true, subtree: true });
  // Catch up after Mirror or a return to 2D.
  const visibility = new MutationObserver(() => { if (!layer?.hasAttribute(TURNING_ATTRIBUTE)) schedule(); });
  if (layer) visibility.observe(layer, { attributes: true, attributeFilter: [TURNING_ATTRIBUTE] });
  if (view) visibility.observe(view, { attributes: true, attributeFilter: ["class"] });
  const stopPalette = whenPaletteChanges(schedule);
  draw();
  return () => {
    cells.disconnect();
    visibility.disconnect();
    stopPalette();
    cancelAnimationFrame(pending);
  };
}
