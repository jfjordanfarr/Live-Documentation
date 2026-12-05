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
 * Structure, how a picture is arranged by its folders, in the 2D map and the 3D map alike (2026-12-04): a folder and the
 * two it holds, on the straight elbows of a file tree.
 */
export const STRUCTURE_ICON = '<rect x="3.5" y="3.5" width="7" height="5" rx="1.2"/><rect x="13.5" y="9.5" width="7" height="4.5" rx="1.2"/><rect x="13.5" y="16.5" width="7" height="4.5" rx="1.2"/><path d="M7 8.5V18.75h6.5M7 11.75h6.5"/>';

/**
 * Flow, how a picture is arranged by the connections among its files, in the 2D map and the 3D map alike (2026-12-05,
 * replacing the 1-to-2 fan of 2026-12-04 that read as Share at 18 px): two staggered stages connected by directional
 * left-to-right streams and a stepped forward wire, with arrowheads showing flow direction.
 */
export const FLOW_ICON = '<rect x="2.5" y="3.5" width="6" height="5" rx="1.2"/><rect x="15.5" y="15.5" width="6" height="5" rx="1.2"/><path d="M8.5 6h12m-2.8-2.5L20.5 6l-2.8 2.5M10 6c3 0 1.4 12 4.7 12M3.5 18h11.2m-2.6-2.4 2.6 2.4-2.6 2.4"/>';

/** The item's additional commands. */
export const MORE_ICON = '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></g>';
