/** The scanner's folder button, drawn in the World Map's projection even before a scan exists. */
import { project, REST_ELEVATION } from "./projection";

/** Browser permissions and data stay with the scanner that supplies these actions. */
export interface EmptyBoardOptions {
  onPickFolder: () => void;
  onDrop?: (event: DragEvent) => void;
  ariaLabel?: string;
}

/** Restore focus after a cancelled scan or free the button when the welcome closes. */
export interface EmptyBoardHandle {
  focusBuilding(): void;
  dispose(): void;
}

/** Project the four walls from back to front. Leave the roof open for the folder mark. */
export function emptyBuildingFaces(): string[] {
  const corner = (x: number, y: number, z: number) => {
    const [u, v] = project({ theta: 0, phi: REST_ELEVATION }, { x: 0, y: 0 }, x, y, z);
    return [104 + u, 96 + v].join(",");
  };
  const corners = [[-70, -70], [70, -70], [70, 70], [-70, 70]];
  const base = corners.map(([x, y]) => corner(x, y, 0));
  const rim = corners.map(([x, y]) => corner(x, y, 48));
  return [3, 0, 2, 1].map(i => {
    const j = (i + 1) % 4;
    return [base[i], rim[i], rim[j], base[j]].join(" ");
  });
}

/** Options for the ground-level "+ Add another folder" lot mounted on a live scanned World Map. */
export interface AddFolderLotOptions {
  onAddFolder: () => void;
  ariaLabel?: string;
}

/** Handle to remove the ground-level add-folder lot when the scanner view resets. */
export interface AddFolderLotHandle {
  dispose(): void;
}

/**
 * Mount a compact dashed isometric lot on the World Map ground in `Scanner.html` so a viewer
 * can add a second folder directly from the board without hunting inside `Scan → Add Folder`.
 */
export function mountAddFolderLot(container: HTMLElement, options: AddFolderLotOptions): AddFolderLotHandle {
  container.querySelector("#world-add-folder-lot")?.remove();
  const button = document.createElement("button");
  button.id = "world-add-folder-lot";
  button.className = "empty-board-add-lot";
  button.type = "button";
  button.setAttribute("aria-label", options.ariaLabel || "Add another folder to this World Map");
  button.title = "Add another folder to this World Map";

  const ns = "http://www.w3.org/2000/svg";
  const glyph = document.createElementNS(ns, "svg");
  glyph.setAttribute("viewBox", "0 0 208 152");
  glyph.setAttribute("width", "30");
  glyph.setAttribute("height", "22");
  glyph.setAttribute("aria-hidden", "true");
  for (const points of emptyBuildingFaces()) {
    const face = document.createElementNS(ns, "polygon");
    face.setAttribute("points", points);
    glyph.append(face);
  }
  const text = document.createElement("span");
  text.textContent = "+ Add another folder";
  button.append(glyph, text);
  container.append(button);

  const events = new AbortController();
  button.addEventListener("click", () => options.onAddFolder(), { signal: events.signal });
  return {
    dispose() {
      events.abort();
      button.remove();
    }
  };
}

/** Add one keyboard and drop target without replacing any neighbouring scanner controls. */
export function mountEmptyBoard(container: HTMLElement, options: EmptyBoardOptions): EmptyBoardHandle {
  const ground = document.createElement("div");
  ground.className = "empty-board";
  const button = document.createElement("button");
  button.className = "empty-building";
  button.type = "button";
  button.setAttribute("aria-label", options.ariaLabel || "Choose a folder to scan");
  const ns = "http://www.w3.org/2000/svg";
  const building = document.createElementNS(ns, "svg");
  building.setAttribute("viewBox", "0 0 208 152");
  building.setAttribute("aria-hidden", "true");
  for (const points of emptyBuildingFaces()) {
    const face = document.createElementNS(ns, "polygon");
    face.setAttribute("points", points);
    building.append(face);
  }
  const mark = document.createElementNS(ns, "svg");
  mark.setAttribute("viewBox", "0 0 40 40");
  mark.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M4 34V8Q4 6 6 6H15L19 11H27M4 34H31L37 17H10ZM32 3V13M27 8H37");
  mark.append(path);
  const caption = document.createElement("span");
  caption.textContent = "Choose folder";
  button.append(building, mark, caption);
  ground.append(button);
  container.append(ground);

  const events = new AbortController();
  const { signal } = events;
  button.addEventListener("click", () => options.onPickFolder(), { signal });
  const drop = options.onDrop;
  if (drop) {
    container.addEventListener("dragover", event => {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
      ground.classList.add("drag-over");
    }, { signal });
    container.addEventListener("dragleave", event => {
      if (!(event.relatedTarget instanceof Node && container.contains(event.relatedTarget))) ground.classList.remove("drag-over");
    }, { signal });
    container.addEventListener("drop", event => {
      event.preventDefault();
      event.stopPropagation();
      ground.classList.remove("drag-over");
      drop(event);
    }, { signal });
  }
  return {
    focusBuilding: () => button.focus(),
    dispose() {
      events.abort();
      ground.remove();
    }
  };
}
