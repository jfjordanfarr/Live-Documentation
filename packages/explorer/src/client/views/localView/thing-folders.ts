/**
 * Draws the folders of a held picture round their cards: an outline as every 2D picture draws a folder, with the
 * folder's path from the one it stands in for its name. A press on the name brings out what else the folder holds, under
 * the hand, and the same press takes it back.
 *
 * An outline is kept by its folder while pictures change, so that it moves with its cards and the keyboard stays on its
 * name.
 */

import type { PosedBox } from "./branch-motion";
import type { BranchStage } from "./branch-renderer";
import type { LocalViewController } from "./controller";
import { chevronMarkup, handleParts } from "./directory-handle";
import { HEAD, type HeldFolder } from "./held-layout";

/** What a press on an outline's name is noted as, in place of a line of a card. No name and no path is spelt so. */
export const NAME = "../name";
/** How far inside the outline's edge its name begins, in the map's own units. */
export const NAME_IN = 9;
const SVG = "http://www.w3.org/2000/svg";

/** How a folder's outline is known among the picture's boxes. */
export const folderKey = (directory: string): string => `directory\0${directory}`;

/** An outline, where it stands from the picture's corner. */
export function posedFolder(folder: HeldFolder, origin: { left: number; top: number }): PosedBox {
  const left = folder.left - origin.left, top = folder.top - origin.top, at = folder.segments[folder.named];
  return { key: folderKey(folder.directory), kind: "directory", directory: folder.directory, host: null, inset: 0, strip: HEAD, stripColumns: folder.segments.length, name: { left: at.left - origin.left, top: at.top - origin.top, column: folder.named },
    left, top, right: left + folder.width, bottom: top + folder.height,
    segments: folder.segments.map((segment, column) => ({ column, left: segment.left - origin.left, right: segment.right - origin.left, top: segment.top - origin.top, bottom: segment.bottom - origin.top })) };
}

/** Whether more of a folder can be brought out: "open" where it was, "more" where it can be, null where everything of it is here. */
export type FolderState = "open" | "more" | null;

/** The buttons of an outline's name: the folder itself, and what else can be done with it. */
function fillName(label: HTMLElement, controller: LocalViewController, folder: HeldFolder, state: FolderState): void {
  const { directory } = folder, said = directory || controller.rootLabel, { parent, leaf } = handleParts(folder.name || controller.rootLabel);
  const handle = document.createElement(state ? "button" : "span"), caption = document.createElement("span"), own = document.createElement("span");
  handle.className = "local-directory-handle";
  handle.title = state === "open" ? `Show less of ${said}` : state === "more" ? `Show everything in ${said}` : said;
  if (handle instanceof HTMLButtonElement) {
    handle.type = "button";
    handle.setAttribute("aria-label", handle.title);
    handle.setAttribute("aria-expanded", String(state === "open"));
    handle.addEventListener("click", event => { event.stopPropagation(); controller.toggleFolder(directory); });
  }
  caption.className = "local-directory-caption";
  if (state) caption.innerHTML = chevronMarkup(state === "open", 11);
  if (parent) {
    const path = document.createElement("span");
    path.className = "local-directory-parent";
    path.dataset.fullParent = path.textContent = parent;
    caption.append(path);
  }
  own.className = "local-directory-leaf";
  own.textContent = leaf;
  caption.append(own);
  handle.append(caption);
  const more = document.createElement("button"), controls = document.createElement("span"), row = document.createElement("span");
  more.type = "button";
  more.className = "local-directory-actions";
  more.title = `More actions for ${said}`;
  more.setAttribute("aria-label", more.title);
  more.setAttribute("aria-haspopup", "menu");
  more.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';
  more.addEventListener("click", event => {
    event.stopPropagation();
    const box = more.getBoundingClientRect();
    void controller.showDirectoryActions(directory, { x: box.left + box.width / 2, y: box.bottom });
  });
  controls.className = "local-directory-controls";
  controls.append(more);
  row.className = "local-directory-row";
  row.append(handle, controls);
  const focused = label.contains(document.activeElement) ? (document.activeElement as HTMLElement).className : null;
  label.replaceChildren(row);
  if (focused !== null) (label.getElementsByClassName(focused)[0] as HTMLElement | undefined ?? row.querySelector("button"))?.focus({ preventScroll: true });
}

/** Build or keep each folder's outline on the page, under the cards and the inner over the outer. Returns those that are new, and those no longer drawn. */
export function drawFolders(controller: LocalViewController, stage: BranchStage, folders: readonly HeldFolder[], stateOf: (directory: string) => FolderState): { entering: HTMLElement[]; leaving: HTMLElement[] } {
  const entering: HTMLElement[] = [], leaving: HTMLElement[] = [], drawn = new Set(folders.map(({ directory }) => folderKey(directory)));
  for (const [key, element] of stage.boxes) if (!drawn.has(key) || !element.classList.contains("thing-outline")) {
    stage.boxes.delete(key);
    stage.shapes.delete(key);
    stage.labels.delete(element.dataset.directory ?? "");
    // A folder's outline in another picture becomes this one's, which begins where that one stood: there are never two of it.
    if (drawn.has(key)) element.remove(); else leaving.push(element);
  }
  let next = stage.root.firstChild;
  for (const folder of folders) {
    const key = folderKey(folder.directory), state = stateOf(folder.directory);
    let element = stage.boxes.get(key), label = stage.labels.get(folder.directory);
    if (!element || !label) {
      element = document.createElement("section");
      element.className = "local-directory-band thing-outline";
      element.dataset.directory = folder.directory;
      const svg = document.createElementNS(SVG, "svg"), shape = document.createElementNS(SVG, "path");
      svg.classList.add("local-membrane");
      shape.classList.add("local-membrane-shape");
      svg.dataset.directory = shape.dataset.directory = folder.directory;
      svg.append(shape);
      label = document.createElement("div");
      label.className = "local-directory-label";
      label.dataset.directory = folder.directory;
      element.append(svg, label);
      stage.boxes.set(key, element);
      stage.shapes.set(key, shape);
      stage.labels.set(folder.directory, label);
      entering.push(element);
    }
    element.dataset.depth = String(Math.min(4, folder.depth));
    const says = JSON.stringify([folder.name, state, controller.rootLabel]);
    if (label.dataset.says !== says) { fillName(label, controller, folder, state); label.dataset.says = says; }
    // An element that stands in its place already is not moved, since that would take the keyboard from it.
    while (next && leaving.includes(next as HTMLElement)) next = next.nextSibling;
    if (element === next) next = element.nextSibling; else stage.root.insertBefore(element, next);
  }
  return { entering, leaving };
}
