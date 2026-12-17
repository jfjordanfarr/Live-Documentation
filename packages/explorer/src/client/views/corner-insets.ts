/**
 * Pure top-left corner panel inset geometry shared by the 2D and 3D Local Maps.
 *
 * Kept dependency-free (no Three.js import) so 2D framing reuses the exact same
 * rule as 3D when reserving space beside or beneath floating overlays such as
 * the open History step panel.
 */

/** Safe-area frame dimensions and layer-space left/top offsets after clearing a top-left panel. */
export interface CornerInsetFrame {
  width: number;
  height: number;
  insetLeft: number;
  insetTop: number;
}

/** Default breathing gap (CSS px) kept between a top-left corner panel and the framed map area. */
export const CORNER_PANEL_CLEARANCE_PX = 16;

/**
 * What a panel standing in the picture's top left corner takes from the camera's room (2026-11-11): the room beside it,
 * as the view has always framed the picture, while that leaves the picture `least` pixels of width; where it does not,
 * the room above the panel's lower edge, so that the picture is framed below the panel and never under it. The history's
 * step panel was as tall as the picture, and where nothing was left beside it the panel was hidden or the picture drawn
 * under it; a few lines high since this date, it can stand above the picture instead. The room beside is kept wherever
 * it serves because it is the taller one: a picture as tall as it is wide is drawn larger there than below (measured on
 * this repository's root Structure picture, which a rule by the larger area had drawn a fifth smaller). `room` is the
 * picture's room before the panel, `panel` the panel's right and bottom edges within it.
 */
export function cornerPanelInsets(
  room: { width: number; height: number },
  panel: { right: number; bottom: number },
  least = 320
): { left: number; top: number } {
  const right = Math.max(0, Math.min(room.width, panel.right));
  const bottom = Math.max(0, Math.min(room.height, panel.bottom));
  return room.width - right >= least ? { left: right, top: 0 } : { left: 0, top: bottom };
}

/**
 * Shrinks a `{ width, height }` room (already reduced for right/bottom obstructions) around an optional
 * top-left corner panel plus `clearance` pixels, returning at least `1×1` dimensions and layer offsets.
 */
export function insetCornerFrame(
  room: { width: number; height: number },
  panel: { right: number; bottom: number } | null,
  clearance = CORNER_PANEL_CLEARANCE_PX,
  least = 320
): CornerInsetFrame {
  const width = Math.max(1, room.width);
  const height = Math.max(1, room.height);
  if (!panel || panel.right <= 0 || panel.bottom <= 0) {
    return { width, height, insetLeft: 0, insetTop: 0 };
  }
  const inset = cornerPanelInsets(
    { width, height },
    { right: panel.right + clearance, bottom: panel.bottom + clearance },
    least
  );
  return {
    width: Math.max(1, width - inset.left),
    height: Math.max(1, height - inset.top),
    insetLeft: inset.left,
    insetTop: inset.top
  };
}
