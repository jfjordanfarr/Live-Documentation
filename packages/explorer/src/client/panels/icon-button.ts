/**
 * Builds accessible SVG icon buttons and exports the shared control glyphs
 * (close, pin, centre, structure, flow, file, folder, and menu) used across
 * the Local Map chrome.
 *
 * Glyphs are static application-owned SVG paths rather than graph data, so the
 * Explorer keeps identical iconography across cards, trays, and 3D overlays
 * without violating its content security policy.
 */

/** A named, keyboard-accessible icon action. SVG content is supplied by the application, never by graph data. */
export function iconButton(label: string, drawing: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawing}</svg>`;
  return button;
}

/** The shared release glyph. */
export const CLOSE_ICON = '<path d="m6 6 12 12M18 6 6 18"/>';

/** A directory has containment, rather than the exposed-symbol marker of a file. */
export const DIRECTORY_ICON = '<path d="M3 7V5h6l2 2h10v13H3Z"/>';

/** A file: a page with its corner turned. */
export const FILE_ICON = '<path d="M6 3h8l4 4v14H6ZM14 3v5h4"/>';

/** Retain the file or symbol's connections. */
export const PIN_ICON = '<path d="M8 3h8l-1 6 3 3v2H6v-2l3-3-1-6ZM12 14v7"/>';

/** Bring the named item to the centre of the map. */
export const CENTRE_ICON = '<circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>';

/**
 * Structure, how the 3D map is arranged by its folders (2026-12-05, owner Turn 5; the 2D map until 2026-12-22):
 * a calm 2×2 grid of rounded squares.
 */
export const STRUCTURE_ICON = '<rect x="3.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.4"/>';

/**
 * Flow, how the 3D map is arranged by the connections among its files (2026-12-05, owner Turn 5, Candidate 3; the 2D
 * map until 2026-12-22): two open-ring pins joined by a horizontal-tangent S-curve Bézier wire.
 */
export const FLOW_ICON = '<circle cx="5.5" cy="6.5" r="2.5"/><circle cx="18.5" cy="17.5" r="2.5"/><path d="M8 6.5c5.5 0 2.5 11 8 11"/>';

/**
 * Show Connections, resting connection visibility across World Map, 3D Local Map, and 2D Local Map (2026-12-15):
 * one pin fanning smoothly into two partner pins via horizontal-tangent Bézier wires — visually distinct from
 * Flow's diagonal S-curve, Structure's 2×2 grid, and Connected Group's five-node hub-and-spokes X.
 */
export const CONNECTIONS_ICON = '<circle cx="5.5" cy="12" r="2.2"/><circle cx="18" cy="7" r="2.1"/><circle cx="18" cy="17" r="2.1"/><path d="M7.7 12h1.8c2.6 0 2.9-5 6.4-5M9.5 12c2.6 0 2.9 5 6.4 5"/>';

/** The item's additional commands. */
export const MORE_ICON = '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></g>';

/** Begin a story: one the board's author wrote, or a found path told step by step. */
export const TELL_ICON = '<path d="M8 5.5v13l10.5-6.5z"/>';

/** Share or open the current view (hosted link and/or portable view code). */
export const SHARE_ICON = '<path d="M4 13v6h16v-6M12 3v12M8 7l4-4 4 4"/>';

/** Palette and visual appearance switcher shared by the header trigger and World Map dock. */
export const APPEARANCE_ICON = '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor"/>';
