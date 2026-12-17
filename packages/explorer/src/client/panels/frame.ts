/**
 * Single-frame shell controller: drives the top breadcrumb bar (`#frame-crumbs`),
 * the Knowledge Center count trigger (`#knowledge-center-btn`), the segmented
 * Key popover (`#frame-key`: Appearance, Show, Legend), and the Tuning sheet
 * (`#frame-sheet`). Every control is authored once in `template.html` — zero
 * sidebar reparenting or duplicated controls.
 *
 * @module frame
 */

import { focusQuietly, hasProgrammaticFocus } from "../dom";
import { displayDirectoryName } from "../root-name";
import type { ViewName } from "../types";
import { crumbsOf, outwardCrumb, type Crumb, type CrumbSubject } from "./frame-crumbs";
import { DIRECTORY_ICON, iconButton } from "./icon-button";

/** What the single-frame shell reads from the page and what its controls ask of it. */
export interface FrameConfig {
  /** Whether the bundle carries a World Map to go out to. */
  hasBoard: boolean;
  /** Sanitized display basename for the scan root (never `"Scan root"`). */
  rootName: () => string;
  /** Optional display title for the active World Map board (shown beside the ◇ icon on World Map). */
  boardTitle?: () => string | undefined;
  /** Active map or overlay view (drives Key/Appearance and Tuning sheet availability). */
  view: () => ViewName;
  /** Place shown in `#frame-crumbs` (defaults to `view()`; keeps the underlying map place while Knowledge Center overlay is open). */
  crumbView?: () => ViewName;
  /** Active Local Map file or directory subject. */
  subject: () => CrumbSubject | null;
  /** Full count string for accessible descriptions and resting tooltips. */
  counts: () => string;
  onWorld: () => void;
  onDirectory: (path: string) => void;
  onFile: (path: string) => void;
  onKnowledgeCenter: () => void;
  /** The bottom strip's buttons that open the Key and Tuning popovers on Local Map. */
  keyButton: HTMLButtonElement;
  tuningButton: HTMLButtonElement;
}

/** Handle to the single-frame shell controller. */
export interface Frame {
  /** Sync breadcrumbs, outward button, Appearance trigger visibility, and Key section scoping. */
  sync(): void;
  toggleSheet(): void;
  toggleKey(trigger?: HTMLButtonElement): void;
  closePopovers(focusTrigger?: boolean): void;
}

const WORLD_ICON = '<path d="M12 3.5 20.5 12 12 20.5 3.5 12z"/>';
const SOURCES_ICON = '<path d="M6 3.5h9l4 4v13H6z"/><path d="M15 3.5v4h4M9 11h7M9 14.5h7M9 18h4"/>';
const KEY_ICON = '<rect x="4" y="5" width="4" height="4" rx="1"/><circle cx="6" cy="16" r="2"/><path d="M11 7h9M11 16h9"/>';

/** The key's drawing, for the bottom strip's button. */
export const FRAME_KEY_ICON = KEY_ICON;

/**
 * Wires the single-frame top bar (`#frame-crumbs`, `#knowledge-center-btn`,
 * `#frame-appearance-btn`) and bottom/top popovers (`#frame-key`, `#frame-sheet`).
 */
export function createFrame(config: FrameConfig): Frame {
  const main = document.getElementById("main")!;
  const nav = document.getElementById("frame-crumbs")!;
  const list = document.getElementById("frame-crumb-list") as HTMLOListElement;
  const outButton = document.getElementById("frame-out") as HTMLButtonElement;
  const knowledgeBtn = document.getElementById("knowledge-center-btn") as HTMLButtonElement | null;
  const appearanceBtn = document.getElementById("frame-appearance-btn") as HTMLButtonElement | null;
  const key = document.getElementById("frame-key")!;
  const sheet = document.getElementById("frame-sheet")!;
  const keyDisplaySection = document.getElementById("frame-key-display");
  const keyLegendSection = document.getElementById("frame-key-legend");

  config.keyButton.setAttribute("aria-controls", key.id);
  config.keyButton.setAttribute("aria-expanded", "false");
  config.tuningButton.setAttribute("aria-controls", sheet.id);
  config.tuningButton.setAttribute("aria-expanded", "false");
  appearanceBtn?.setAttribute("aria-controls", key.id);
  appearanceBtn?.setAttribute("aria-expanded", "false");

  let shownSignature = "";
  let outward: Crumb | null = null;
  let activeKeyTrigger: HTMLButtonElement = config.keyButton;

  const strip = config.keyButton.closest<HTMLElement>(".perspective-controls");

  /**
   * Positions `#frame-key` or `#frame-sheet` inside `#main`:
   * - From the bottom strip (Local Map): anchored upward above `.perspective-controls`.
   * - From `#frame-appearance-btn` (World Map / off-map): anchored downward right below the trigger.
   */
  const place = (element: HTMLElement, trigger?: HTMLButtonElement): void => {
    if (element.hidden) return;
    const room = main.getBoundingClientRect();
    const headerBottom = Math.max(
      nav.getBoundingClientRect().bottom,
      document.getElementById("search-bar")?.getBoundingClientRect().bottom ?? room.top
    );
    const downward = element === key && trigger === appearanceBtn && appearanceBtn !== null && !appearanceBtn.hidden;
    element.classList.toggle("frame-popover--down", downward);
    if (downward && appearanceBtn) {
      const btnRect = appearanceBtn.getBoundingClientRect();
      element.style.top = `${Math.round(Math.max(headerBottom, btnRect.bottom) - room.top + 8)}px`;
      element.style.bottom = "auto";
      element.style.left = "auto";
      element.style.right = `${Math.max(8, Math.round(room.right - btnRect.right))}px`;
      element.style.transform = "none";
      element.style.maxHeight = `${Math.max(120, Math.round(room.bottom - Math.max(headerBottom, btnRect.bottom) - 16))}px`;
    } else {
      const stripTop = strip && !strip.hidden ? strip.getBoundingClientRect().top : room.bottom;
      element.style.top = "";
      element.style.left = "";
      element.style.right = "";
      element.style.transform = "";
      element.style.bottom = `${Math.round(room.bottom - stripTop + 8)}px`;
      element.style.maxHeight = `${Math.max(120, Math.round(stripTop - 8 - (headerBottom + 8)))}px`;
    }
  };

  window.addEventListener("resize", () => {
    place(key, activeKeyTrigger);
    place(sheet);
  });

  const syncKeySections = (onLocalMap: boolean): void => {
    if (keyDisplaySection) keyDisplaySection.hidden = !onLocalMap;
    if (keyLegendSection) keyLegendSection.hidden = !onLocalMap;
  };

  const setOpen = (element: HTMLElement, button: HTMLButtonElement, open: boolean, focusButton = false): void => {
    element.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (element === key) {
      const other = button === config.keyButton ? appearanceBtn : config.keyButton;
      other?.setAttribute("aria-expanded", "false");
    }
    if (open) place(element, button);
    if (!open && focusButton && !button.hidden) button.focus();
  };

  const closePopovers = (focusTrigger = false): void => {
    if (!sheet.hidden) setOpen(sheet, config.tuningButton, false, focusTrigger);
    if (!key.hidden) setOpen(key, activeKeyTrigger, false, focusTrigger);
  };

  outButton.addEventListener("click", () => {
    if (outward) press(outward);
  });

  knowledgeBtn?.addEventListener("click", () => {
    closePopovers(false);
    config.onKnowledgeCenter();
  });

  appearanceBtn?.addEventListener("click", () => {
    toggleKey(appearanceBtn);
  });

  document.addEventListener("pointerdown", event => {
    const target = event.target instanceof Node ? event.target : null;
    if (!target) return;
    if (!key.hidden && !key.contains(target) && !config.keyButton.contains(target) && !(appearanceBtn?.contains(target))) {
      setOpen(key, activeKeyTrigger, false);
    }
    if (!sheet.hidden && !sheet.contains(target) && !config.tuningButton.contains(target)) {
      setOpen(sheet, config.tuningButton, false);
    }
  });

  // Escape closes the innermost open shell popover and returns focus to the button that opened it.
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (!sheet.hidden) {
      setOpen(sheet, config.tuningButton, false, true);
      event.stopPropagation();
      return;
    }
    if (!key.hidden) {
      setOpen(key, activeKeyTrigger, false, true);
      event.stopPropagation();
    }
  }, true);

  const nameOf = (crumb: Crumb): string =>
    crumb.kind === "view"
      ? (crumb.view === "world" ? "World Map" : "Knowledge Center")
      : crumb.kind === "directory"
        ? (crumb.path === "" ? displayDirectoryName("", config.rootName()) : crumb.name)
        : crumb.name;

  const press = (crumb: Crumb): void => {
    if (crumb.kind === "view") {
      if (crumb.view === "world") config.onWorld();
      else config.onKnowledgeCenter();
    } else if (crumb.kind === "directory") {
      config.onDirectory(crumb.path);
    } else {
      config.onFile(crumb.path);
    }
  };

  const worldLabel = (): string => {
    const custom = config.boardTitle?.()?.trim();
    if (custom) return custom;
    const root = config.rootName().trim();
    return root && root !== "." ? root : "World Map";
  };

  const buttonOf = (crumb: Crumb): HTMLButtonElement => {
    const name = nameOf(crumb);
    let button: HTMLButtonElement;
    if (crumb.kind === "view") {
      button = iconButton(name, crumb.view === "world" ? WORLD_ICON : SOURCES_ICON);
      if (crumb.view === "world" && crumb.current) {
        const label = worldLabel();
        const words = document.createElement("span");
        words.className = "frame-crumb-name";
        words.textContent = label;
        button.append(words);
        button.title = label === name ? name : `${name} — ${label}`;
      }
    } else {
      button = document.createElement("button");
      button.type = "button";
      if (crumb.kind === "directory" && crumb.path === "") {
        button.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DIRECTORY_ICON}</svg>`;
      }
      const words = document.createElement("span");
      words.className = "frame-crumb-name";
      words.textContent = name;
      button.append(words);
      button.title = crumb.path || name;
    }
    button.className = "frame-crumb";
    // What Ctrl+C copies on the crumb (copy/keyboard.ts): its directory's or file's path, as the map copies it.
    if (crumb.kind === "directory") button.dataset.copyDirectory = crumb.path;
    else if (crumb.kind !== "view") button.dataset.copyFile = crumb.path;
    if (crumb.current) button.setAttribute("aria-current", "location");
    button.addEventListener("click", () => press(crumb));
    return button;
  };

  const toggleKey = (trigger: HTMLButtonElement = config.view() === "map" ? config.keyButton : (appearanceBtn ?? config.keyButton)): void => {
    const onLocalMap = config.view() === "map";
    syncKeySections(onLocalMap);
    const opening = key.hidden || activeKeyTrigger !== trigger;
    if (!sheet.hidden) setOpen(sheet, config.tuningButton, false);
    activeKeyTrigger = trigger;
    setOpen(key, trigger, opening);
    if (opening) key.querySelector<HTMLElement>("select, input, button")?.focus();
  };

  const toggleSheet = (): void => {
    if (!key.hidden) setOpen(key, activeKeyTrigger, false);
    const opening = sheet.hidden;
    setOpen(sheet, config.tuningButton, opening);
    if (opening) sheet.querySelector<HTMLElement>(":is(select, input, summary, button):not(:disabled)")?.focus();
  };

  const sync = (): void => {
    const currentView = config.view();
    const onLocalMap = currentView === "map";
    const rootName = config.rootName();
    if (appearanceBtn) appearanceBtn.hidden = onLocalMap;
    syncKeySections(onLocalMap);
    if (!onLocalMap && !sheet.hidden) setOpen(sheet, config.tuningButton, false);
    if (!key.hidden) {
      activeKeyTrigger = onLocalMap ? config.keyButton : (appearanceBtn ?? config.keyButton);
      place(key, activeKeyTrigger);
    }

    const crumbs = crumbsOf({ view: (config.crumbView ?? config.view)(), hasBoard: config.hasBoard, subject: config.subject(), rootName });
    const signature = JSON.stringify([crumbs, worldLabel()]);
    if (signature !== shownSignature) {
      const hadCrumbFocus = list.contains(document.activeElement);
      const hadOutFocus = document.activeElement === outButton;
      const hadProgrammaticFocus = (hadCrumbFocus || hadOutFocus) && hasProgrammaticFocus(document.activeElement);
      shownSignature = signature;
      list.replaceChildren(...crumbs.map(crumb => {
        const item = document.createElement("li");
        item.className = "frame-crumb-item";
        item.append(buttonOf(crumb));
        return item;
      }));
      outward = outwardCrumb(crumbs);
      outButton.hidden = !outward;
      if (outward) {
        const label = `Out to ${nameOf(outward)}`;
        outButton.title = label;
        outButton.setAttribute("aria-label", label);
      }
      if (hadCrumbFocus || (hadOutFocus && outButton.hidden)) {
        const nextCurrent = list.querySelector<HTMLElement>('[aria-current="location"]');
        if (nextCurrent) {
          if (hadProgrammaticFocus) focusQuietly(nextCurrent);
          else nextCurrent.focus({ preventScroll: true });
        }
      }
    }
    if (knowledgeBtn) {
      const counts = config.counts();
      knowledgeBtn.title = counts ? `Knowledge Center — ${counts}` : "Knowledge Center";
      knowledgeBtn.setAttribute("aria-label", counts ? `Knowledge Center: ${counts}` : "Knowledge Center");
    }
  };

  sync();

  return {
    sync,
    toggleSheet,
    toggleKey,
    closePopovers
  };
}
