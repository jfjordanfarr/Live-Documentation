/**
 * Concise controls reference and shared drag-mode wording for the 2D and 3D Local Map help popover.
 *
 * Keeping the spatial drag-mode flag and its copy in one module guarantees the popover stays truthful
 * whenever the 3D default pointer binding changes (and avoids duplicating keyboard-target guards).
 */

import { activeSpatialDragMode, type SpatialDragMode } from "../views/forceGraphVariant";

export type { SpatialDragMode } from "../views/forceGraphVariant";

/** Active primary mouse-drag binding in the 3D Local Map (`"orbit"` = left-drag rotates; `"pan"` = left-drag pans). */
export const SPATIAL_DRAG_MODE: SpatialDragMode = activeSpatialDragMode();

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
      "<p><b>Click</b> a file to pin it, or click the active pinned file to open it in the reader.</p>",
      "<p>Use the pin tray or reader <b>Unpin</b> button to release a pin.</p>",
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
    "<p><b>Click</b> a filename or symbol to inspect it in the reader; use the pin button to hold its connections.</p>",
    "<p><b>Click</b> a wire to step through its callers and targets.</p>",
    "<p><b>Toolbar</b> switches Structure (folders), Flow (dependencies), resting connections, and <b>2D</b> / <b>3D</b>.</p>",
    "<h4>Shortcut</h4>",
    "<p><kbd>?</kbd> toggles this note. <kbd>/</kbd> searches files and symbols.</p>"
  ].join("");
}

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
