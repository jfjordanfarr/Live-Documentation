/** Pointer and keyboard controls for the help note of the map, in the scene and in its 2D and 3D views. */

/** Primary drag binding described in the spatial help. */
export type SpatialDragMode = "pan" | "orbit";
/** Active primary mouse-drag binding in the 3D Local Map (`"orbit"` = left-drag rotates; `"pan"` = left-drag pans). */
export const SPATIAL_DRAG_MODE: SpatialDragMode = "pan";

/** Returns the two concise pointer lines describing 3D drag bindings for `mode`. */
export function spatialDragHelpLines(mode: SpatialDragMode = SPATIAL_DRAG_MODE): readonly [string, string] {
  if (mode === "pan") {
    return [
      "<b>Drag</b> pans the scene.",
      "<b>Right-drag</b> or <kbd>Shift</kbd>-drag orbits."
    ];
  }
  return [
    "<b>Drag</b> orbits the scene.",
    "<b>Right-drag</b> or <kbd>Shift</kbd>-drag pans."
  ];
}

/**
 * Returns static, application-owned HTML for the 2D or 3D Local Map help popover.
 * No graph or scan data is interpolated into the returned markup.
 */
export function localMapHelpHtml(perspective: "2d" | "3d", mode: SpatialDragMode = SPATIAL_DRAG_MODE): string {
  if (perspective === "3d") {
    const [primary, secondary] = spatialDragHelpLines(mode);
    return [
      "<h3>3D Local Map</h3>",
      "<h4>Move</h4>",
      `<p>${primary}</p>`,
      `<p>${secondary}</p>`,
      "<p><b>Wheel</b> zooms toward the pointer. <kbd>Escape</kbd> closes this note or clears focus.</p>",
      "<h4>Explore</h4>",
      "<p><b>Click</b> a file to hold it, and again to let it go. The panel says what it is joined to: click one to go there. Two quick clicks open the reader.</p>",
      "<p><b>Toolbar</b> switches Structure (folders), Flow (dependencies), resting connections, and <b>2D</b> / <b>3D</b>.</p>",
      "<h4>Shortcut</h4>",
      "<p><kbd>?</kbd> toggles this note. <kbd>/</kbd> searches files and symbols.</p>"
    ].join("");
  }
  return [
    "<h3>2D Local Map</h3>",
    "<h4>Move</h4>",
    "<p><b>Drag</b> open space to pan. <b>Wheel</b> zooms toward the pointer.</p>",
    "<p><kbd>Escape</kbd> closes this note or clears the open panel.</p>",
    "<h4>Explore</h4>",
    "<p><b>Click</b> a name, a file or a wire to keep its lines lit, and again to let go. The panel says what is at the other ends: click one to go there.</p>",
    "<p>A <b>pin</b> brings all that a file or a name is joined to. A <b>folder</b> shows what is in it. Both take it back when clicked again.</p>",
    "<h4>Shortcut</h4>",
    "<p><kbd>?</kbd> toggles this note. <kbd>/</kbd> searches files and symbols.</p>"
  ].join("");
}

/** The help note of the one scene, from the whole board to a file. */
export const sceneHelpHtml = (): string => [
  "<h3>The map</h3>",
  "<h4>Move</h4>",
  "<p><b>Wheel</b> goes in, to what the pointer is on: a building, a folder in it, a file. The other way it leads out again.</p>",
  "<p><b>Drag</b> moves the picture. <b>Right-drag</b> or <kbd>Shift</kbd>-drag turns it.</p>",
  "<p><b>Press</b> a building or a folder to go in. Press a file to see what it is joined to; two quick presses open it.</p>",
  "<p><kbd>Esc</kbd> closes what is open and then leads out, step by step.</p>",
  "<h4>Keys</h4>",
  "<p><kbd>F</kbd> all of it &middot; <kbd>Q</kbd> <kbd>E</kbd> turn &middot; <kbd>T</kbd> from above &middot; <kbd>D</kbd> night &middot; <kbd>M</kbd> sound &middot; <kbd>/</kbd> search &middot; <kbd>?</kbd> this note</p>"
].join("");

/** Returns true when a keyboard event originates inside an editable field where single-character shortcuts must not fire. */
export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") {
    return false;
  }
  const candidate = target as { tagName?: unknown; isContentEditable?: unknown; closest?: unknown };
  if (candidate.isContentEditable === true) {
    return true;
  }
  if (typeof candidate.tagName === "string") {
    const tag = candidate.tagName.toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
      return true;
    }
  }
  if (typeof candidate.closest === "function") {
    return (candidate.closest as (selector: string) => unknown)('input, textarea, select, [contenteditable=""], [contenteditable="true"]') !== null;
  }
  return false;
}
