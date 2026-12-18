/**
 * A directory's handle in the 2D Local Map: the disclosure chevron, optional parent-path prefix, and directory name
 * standing in the fixed-height strip above an opened directory's cards. Pure-function module (no DOM).
 *
 * @module directory-handle
 */

/** A line of the handle at reading size, in the map's own units. */
export const HANDLE_LINE = 20;

/** Base font size of a directory handle at reading size, in CSS px. */
export const HANDLE_BASE_FONT_PX = 15;

/** The air between a directory handle strip and the first card below it, in the map's own units. */
export const HANDLE_AIR = 6;

/** Maximum scale factor applied to an opened directory's handle so it remains inside its strip (`20 * 3 = 60`). */
export const HANDLE_MAX_SCALE = 3;

/**
 * The height of the strip a drawn directory keeps above its cards, a constant of the layout (`60` map units): tall
 * enough for a single-line handle scaled up to stay legible at far zoom without ever overlapping the first card below.
 */
export const HANDLE_STRIP = 60;

/** The chevron and the air after it before the name, in the name's own units. */
export const HANDLE_INDENT = 16;

/** The disclosure chevron in a 24-unit box, pointing right: pressing it opens. */
export const CHEVRON_RIGHT = "m9 5 7 7-7 7";
/** The disclosure chevron pointing down: pressing it closes. */
export const CHEVRON_DOWN = "m5 9 7 7 7-7";

/** The chevron's drawing for a state, hidden from assistive technology: its button says the act. */
export function chevronMarkup(open: boolean, size = 12): string {
  return `<svg class="local-directory-chevron" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${open ? CHEVRON_DOWN : CHEVRON_RIGHT}"/></svg>`;
}

/**
 * A directory's path as its handle draws it: the directory's own name, which is cut last, and the path of its parent
 * before it, with its closing slash, which is drawn muted and gives way first, from its start.
 */
export function handleParts(directory: string): { parent: string; leaf: string } {
  const slash = directory.lastIndexOf("/");
  return { parent: directory.slice(0, slash + 1), leaf: directory.slice(slash + 1) };
}

/**
 * Fit a directory handle's parent path (e.g. `"packages/explorer/src/"`) into `available` width (in the
 * span's own unscaled CSS pixels) by dropping whole leading path segments (`"…/explorer/src/"`, `"…/src/"`).
 * Never chops mid-word (`"…odules/"`, `"pac"`): if even the innermost segment (`"…/<last>/"`) does not
 * fit, returns `""` so the directory's own name stands clean (its full path remains on hover/title).
 */
export function fitParentPath(
  parent: string,
  available: number,
  measure: (text: string) => number
): string {
  if (!parent || !(available > 0)) return "";
  if (measure(parent) <= available + 0.5) return parent;
  const parts = parent.split("/").filter(Boolean);
  for (let start = 1; start < parts.length; start += 1) {
    const candidate = `\u2026/${parts.slice(start).join("/")}/`;
    if (measure(candidate) <= available + 0.5) return candidate;
  }
  return "";
}

/** What the strip's run reads of a box of the picture: its columns, its row among its siblings, and the boxes around and inside it. */
export interface StripBox {
  key: string;
  kind: string;
  minColumn: number;
  maxColumn: number;
  row: number;
  parent: StripBox | null;
  children: readonly StripBox[];
  /** The parent's own run, set before its children's are asked. */
  stripColumns?: number;
}

/**
 * How many of a drawn directory's leading columns keep the strip for its handle: those in the same situation as its
 * leftmost, by what stands above the directory there.
 */
export function stripColumns(box: StripBox): number {
  const situation = (of: StripBox, column: number): string => {
    const parent = of.parent;
    if (!parent) return "";
    const above = parent.children.filter(sibling => sibling !== of && sibling.row < of.row && sibling.minColumn <= column && column <= sibling.maxColumn);
    if (above.length) return `below ${above.map(sibling => sibling.key).join(" ")}`;
    const room = parent.kind !== "directory" ? "top" : column < parent.minColumn + (parent.stripColumns ?? 1) ? "strip" : "padding";
    return `${room} of ${parent.key} ${situation(parent, column)}`;
  };
  const first = situation(box, box.minColumn);
  let run = 1;
  for (let column = box.minColumn + 1; column <= box.maxColumn && situation(box, column) === first; column++) run++;
  return run;
}

/** Something standing in a membrane, as placed: a card, a closed box, or a column of a membrane or a lane inside it. */
export interface Standing { left: number; right: number; top: number }

/**
 * The handle's room across, from its membrane's segments as placed, left to right: from the leftmost's left edge to
 * the right of the last of the leading segments it reaches.
 */
export function handleReach(segments: readonly { left: number; right: number; top: number }[], stripColumns: number, clear: number, standing: readonly Standing[]): number {
  const first = segments[0];
  if (!first) return 0;
  let right = first.right;
  for (const [index, segment] of segments.entries()) {
    if (index === 0) continue;
    if (Math.abs(segment.top - first.top) > 0.5) break;
    const free = index < stripColumns
      || standing.every(thing => thing.right <= segment.left + 0.5 || thing.left >= segment.right - 0.5 || thing.top - segment.top >= clear - 0.5);
    if (!free) break;
    right = segment.right;
  }
  return right - first.left;
}
