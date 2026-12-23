/** Pure unit tests for the 2D and 3D Local Map help popover copy, drag-mode switch, and editable-target guard. */
import { describe, expect, it } from "vitest";

import { SPATIAL_DRAG_MODE, isEditableKeyboardTarget, localMapHelpHtml, spatialDragHelpLines } from "./map-help";

describe("local map help controls copy", () => {
  it("keeps the 3D default drag mode wired to a single exported constant", () => {
    expect(SPATIAL_DRAG_MODE).toBe("pan");
    expect(spatialDragHelpLines("orbit")).toEqual([
      "<b>Drag</b> orbits the scene.",
      "<b>Right-drag</b> or <kbd>Shift</kbd>-drag pans."
    ]);
    expect(spatialDragHelpLines()).toEqual([
      "<b>Drag</b> pans the scene.",
      "<b>Right-drag</b> or <kbd>Shift</kbd>-drag orbits."
    ]);
  });

  it("renders truthful static HTML for both 2D and 3D perspectives", () => {
    const html2d = localMapHelpHtml("2d");
    expect(html2d).toContain("<h3>2D Local Map</h3>");
    expect(html2d).toContain("pan");
    expect(html2d).not.toContain("orbits");
    expect(html2d, "2D has had no Structure and Flow since 2026-12-22").not.toContain("Flow");

    const html3dOrbit = localMapHelpHtml("3d", "orbit");
    expect(html3dOrbit).toContain("<h3>3D Local Map</h3>");
    expect(html3dOrbit).toContain("<b>Drag</b> orbits");
    expect(html3dOrbit).toContain("again to let it go");

    const html3dPan = localMapHelpHtml("3d");
    expect(html3dPan).toContain("<b>Drag</b> pans");
    expect(html3dPan).toContain("orbits.");
  });

  it("suppresses shortcuts inside editable controls while allowing plain surfaces", () => {
    expect(isEditableKeyboardTarget(null)).toBe(false);
    expect(isEditableKeyboardTarget({ tagName: "DIV" } as unknown as EventTarget)).toBe(false);
    expect(isEditableKeyboardTarget({ tagName: "BODY" } as unknown as EventTarget)).toBe(false);
    expect(isEditableKeyboardTarget({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true);
    expect(isEditableKeyboardTarget({ tagName: "TEXTAREA" } as unknown as EventTarget)).toBe(true);
    expect(isEditableKeyboardTarget({ tagName: "SELECT" } as unknown as EventTarget)).toBe(true);
    expect(isEditableKeyboardTarget({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget)).toBe(true);
    expect(isEditableKeyboardTarget({ tagName: "SPAN", closest: () => ({}) } as unknown as EventTarget)).toBe(true);
  });
});
