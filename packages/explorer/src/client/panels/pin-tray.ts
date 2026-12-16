/**
 * Collapsible working-set tray showing pinned files, symbols, and opened
 * directories newest-first across both 2D and 3D Local Map perspectives.
 *
 * Reuses existing row elements across state updates so keyboard focus survives
 * list changes, marks items that do not exist at a historical commit instead of
 * dropping them, and delegates all state mutations back to the application.
 */

import { formatHeld, isReference, type Held } from "@live-documentation/engine/live-docs/address";

import type { ExplorerNodePayload } from "../../shared/types";
import { setSeamedText } from "../dom";
import { activeRootName, displayDirectoryName } from "../root-name";
import { describeHeld, isBoardHeld, type HeldList, type HeldWords } from "../views/held-list";
import { INTERNAL_SYMBOL } from "../views/pin-state";
import { CLOSE_ICON, DIRECTORY_ICON, FILE_ICON, iconButton, MORE_ICON } from "./icon-button";
import type { ItemCommand } from "./item-menu";

/** One projected row for the Local Map pin tray, derived from a held address. */
export interface PinTrayRowModel extends HeldWords {
  /** Canonical formatted held text placed in `data-held`. */
  key: string;
  held: Held;
  isDirectory: boolean;
  copyDirectory?: string;
  copyFile?: string;
  copySymbol?: string;
}

/** Projects the Local Map entries of a held list into newest-first tray rows, omitting World Map board items. */
export function pinTrayRows(
  list: HeldList,
  nameOf: (path: string) => string | undefined,
  rootName = "."
): PinTrayRowModel[] {
  return list.things
    .filter((thing) => !isBoardHeld(thing))
    .reverse()
    .map((held): PinTrayRowModel => {
      const key = formatHeld(held);
      const words = describeHeld(held, nameOf, rootName);
      const isDirectory = !isReference(held) && held.kind === "folder";
      if (isDirectory) {
        return { ...words, key, held, isDirectory: true, copyDirectory: words.path };
      }
      if (!isReference(held) && (held.kind === "file" || held.kind === "row" || held.kind === "internals")) {
        return {
          ...words,
          key,
          held,
          isDirectory: false,
          copyFile: words.path,
          ...(held.kind === "row" ? { copySymbol: held.row } : held.kind === "internals" ? { copySymbol: INTERNAL_SYMBOL } : {})
        };
      }
      return { ...words, key, held, isDirectory: false };
    });
}

/** One eligible stationary row-comparison candidate offered by `#pin-tray-compare-btn`. */
export interface PinTrayCompareCandidate {
  readonly sourceId: string;
  readonly targetId: string;
  readonly targetAddress: string;
  readonly symbols: readonly [string, string];
  readonly rowAddresses: readonly [string, string];
  readonly label: string;
  readonly targetLabel: string;
}

/** Pure description of `#pin-tray-compare-btn` state for a given list of eligible comparison candidates. */
export function describeCompareControl(candidates: readonly PinTrayCompareCandidate[]): {
  visible: boolean;
  hasMenu: boolean;
  description: string;
} {
  if (candidates.length === 0) return { visible: false, hasMenu: false, description: "" };
  if (candidates.length === 1) return { visible: true, hasMenu: false, description: candidates[0].label };
  return {
    visible: true,
    hasMenu: true,
    description: `Choose among ${candidates.length} row comparisons (${candidates.map(c => c.targetLabel).join(", ")})`
  };
}

/** Actions operate on the shared selection; opening the tray or focusing a row does not retain anything. */
export interface PinTrayOptions {
  parent: HTMLElement;
  nodes: ReadonlyMap<string, ExplorerNodePayload>;
  onRelease(item: Held): void;
  onClearDirectory(directory: string): void;
  onClear(): void;
  /** The commands a row's More offers for the thing kept, Fold others away and Unpin others (2026-11-19); none hides it. */
  othersCommands(item: Held): readonly ItemCommand[];
  /** Open the item menu of those commands beside the row's More. */
  onShowOthers(item: Held, anchor: { x: number; y: number }, onClose?: () => void): void;
  onFocus(item: Held): void;
  /** Returns currently eligible stationary comparison candidates (empty hides `#pin-tray-compare-btn`). */
  compareCandidates?: () => readonly PinTrayCompareCandidate[];
  /** Launches stationary comparison for the chosen candidate. */
  onCompare?: (candidate: PinTrayCompareCandidate) => void;
  /** Opens a choice menu beside `#pin-tray-compare-btn` when multiple pairs or targets are eligible. */
  onShowCompareMenu?: (commands: readonly ItemCommand[], anchor: { x: number; y: number }, onClose?: () => void) => void;
  /** The application closes any open reader before the tray takes the shared edge. */
  onOpen?: () => void;
  /** An unpinned subject or discovered neighborhood can also be cleared. */
  canClear?: () => boolean;
  /** Sanitized display basename for the scan root (defaults to active root basename or `"."`). */
  rootName?: string;
}

/**
 * A newest-first working set with stable row elements and a persistent collapse handle. At a moment of the history a
 * pin whose thing does not stand there is said so on its row, never dropped (the plan's scenario 9, 2026-10-18); `absent`
 * gives the words, or null when the pin stands.
 */
export function createPinTray(options: PinTrayOptions): {
  sync(list: HeldList, visible: boolean, busy: boolean, absent?: (item: Held) => string | null): void;
  close(): void;
  focusToggle(): void;
} {
  const tray = document.createElement("section");
  tray.className = "pin-tray";
  tray.setAttribute("aria-label", "Retained selections");

  const panel = document.createElement("div");
  panel.className = "pin-tray-panel";
  panel.id = "pin-tray-panel";
  panel.hidden = true;

  const header = document.createElement("div");
  header.className = "pin-tray-header";
  header.style.gap = "8px";
  const heading = document.createElement("strong");
  heading.textContent = "Pins";
  heading.style.marginRight = "auto";
  const compareDesc = document.createElement("span");
  compareDesc.id = "pin-tray-compare-desc";
  compareDesc.className = "visually-hidden";
  const compareBtn = document.createElement("button");
  compareBtn.id = "pin-tray-compare-btn";
  compareBtn.type = "button";
  compareBtn.className = "action-btn ghost pin-tray-compare";
  compareBtn.textContent = "Compare";
  compareBtn.setAttribute("aria-describedby", compareDesc.id);
  compareBtn.hidden = true;
  let currentCompareCandidates: readonly PinTrayCompareCandidate[] = [];
  compareBtn.addEventListener("click", () => {
    if (currentCompareCandidates.length === 1) {
      options.onCompare?.(currentCompareCandidates[0]);
      return;
    }
    if (currentCompareCandidates.length > 1) {
      if (options.onShowCompareMenu) {
        const box = compareBtn.getBoundingClientRect();
        options.onShowCompareMenu(
          currentCompareCandidates.map(candidate => ({
            label: candidate.label,
            run: () => options.onCompare?.(candidate)
          })),
          { x: box.left, y: box.bottom },
          () => { if (compareBtn.isConnected && !compareBtn.hidden) compareBtn.focus({ preventScroll: true }); }
        );
      } else {
        options.onCompare?.(currentCompareCandidates[0]);
      }
    }
  });
  const clear = document.createElement("button");
  clear.type = "button";
  clear.textContent = "Clear all";
  // The name begins with the words shown, so that a person using speech can say what they see (WCAG 2.2 SC 2.5.3).
  clear.setAttribute("aria-label", "Clear all pins");
  clear.title = "Release all file, symbol and directory pins";
  clear.addEventListener("click", () => options.onClear());
  header.append(heading, compareBtn, compareDesc, clear);

  const list = document.createElement("ol");
  list.className = "pin-tray-list";
  const empty = document.createElement("p");
  empty.className = "pin-tray-empty";
  empty.textContent = "No retained selections.";
  panel.append(header, list, empty);

  const toggle = iconButton("Show pins", '<path d="m9 3 6 0-1 6 4 4v2H6v-2l4-4ZM12 15v6"/>');
  toggle.className = "pin-tray-toggle";
  toggle.setAttribute("aria-controls", panel.id);
  toggle.setAttribute("aria-expanded", "false");
  const count = document.createElement("span");
  count.id = "pin-tray-count";
  toggle.setAttribute("aria-describedby", count.id);
  toggle.append(count);
  const setOpen = (open: boolean): void => {
    const heldFocus = !open && panel.contains(document.activeElement);
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Hide pins" : "Show pins");
    toggle.title = open ? "Hide pins" : "Show pins";
    if (heldFocus) toggle.focus({ preventScroll: true });
  };
  toggle.addEventListener("click", () => {
    if (panel.hidden) {
      options.onOpen?.();
      setOpen(true);
    } else setOpen(false);
  });
  tray.append(panel, toggle);
  options.parent.append(tray);
  // Escape closes the open tray (the first-visit review of 2026-11-12, finding 15), after every surface above it: the
  // listener stands on the window, so that the search field, a menu and the reader, which take their Escape on the way up
  // and mark it used, act first, and an open popover or modal dialog keeps the Escape the browser gives it.
  window.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented || panel.hidden || tray.hidden) return;
    if (document.querySelector(":popover-open, dialog:modal") || (event.target instanceof Element && event.target.closest('[aria-modal="true"]'))) return;
    event.preventDefault();
    setOpen(false);
  });

  const rows = new Map<string, HTMLLIElement>();

  function createRow(model: PinTrayRowModel, rootName: string): HTMLLIElement {
    const { key, held: item, isDirectory, name, context, description, symbol, path, copyDirectory, copyFile, copySymbol } = model;
    const row = document.createElement("li");
    row.className = "pin-tray-row";
    row.dataset.held = key;
    // What Ctrl+C copies on the row (copy/keyboard.ts): the thing kept, as the map copies it.
    if (copyDirectory !== undefined) row.dataset.copyDirectory = copyDirectory;
    else if (copyFile !== undefined) {
      row.dataset.copyFile = copyFile;
      if (copySymbol !== undefined) row.dataset.copySymbol = copySymbol;
    }

    const focus = iconButton(`Show ${description}`, isDirectory ? DIRECTORY_ICON : FILE_ICON);
    focus.className = "pin-tray-subject";
    const words = document.createElement("span");
    words.className = "pin-tray-words";
    const title = document.createElement("span");
    title.className = "pin-tray-name";
    setSeamedText(title, name);
    const where = document.createElement("span");
    where.className = "pin-tray-context";
    setSeamedText(where, context);
    const absence = document.createElement("span");
    absence.className = "pin-tray-absent";
    absence.hidden = true;
    if (!isDirectory && !symbol) focus.title = `${path} · All symbols`;
    words.append(title, where, absence);
    focus.append(words);
    focus.addEventListener("click", () => options.onFocus(item));
    row.append(focus);

    if (isDirectory) {
      const bulk = iconButton(`Clear pins inside ${displayDirectoryName(path, rootName)}`,
        '<path d="M3 5h6l2 2h10v13H3ZM10 11l6 6m0-6-6 6"/>');
      bulk.className = "pin-tray-bulk";
      bulk.addEventListener("click", () => options.onClearDirectory(path));
      row.append(bulk);
    }

    // A row's More opens the menu of the thing kept, as a card's does, with what releases the others (2026-11-19).
    const more = iconButton(`More actions for ${description}`, MORE_ICON);
    more.className = "pin-tray-more";
    more.setAttribute("aria-haspopup", "menu");
    more.addEventListener("click", () => {
      const box = more.getBoundingClientRect();
      options.onShowOthers(item, { x: box.left, y: box.bottom });
    });
    row.append(more);

    const release = iconButton(`Release ${description}`, CLOSE_ICON);
    release.className = "pin-tray-release";
    release.addEventListener("click", () => options.onRelease(item));
    row.append(release);
    return row;
  }

  return {
    close: () => setOpen(false),
    focusToggle: () => { if (toggle.isConnected && !tray.hidden) toggle.focus({ preventScroll: true }); },
    sync(heldList, visible, busy, absent) {
      tray.hidden = !visible;
      const rootName = options.rootName || activeRootName();
      const items = pinTrayRows(heldList, id => options.nodes.get(id)?.name, rootName);
      const present = new Set(items.map(item => item.key));
      const focusedRow = document.activeElement?.closest<HTMLLIElement>(".pin-tray-row");
      const oldIndex = focusedRow ? [...list.children].indexOf(focusedRow) : -1;

      for (const [key, row] of rows) {
        if (!present.has(key)) {
          row.remove();
          rows.delete(key);
        }
      }
      items.forEach((model, index) => {
        const { key, held: item } = model;
        const row = rows.get(key) ?? createRow(model, rootName);
        rows.set(key, row);
        if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
        row.querySelectorAll<HTMLButtonElement>("button").forEach(button => { button.disabled = busy; });
        const more = row.querySelector<HTMLButtonElement>(".pin-tray-more")!;
        const alone = options.othersCommands(item).length === 0;
        // A hidden control drops the keyboard's focus to the page; the row's own entry takes it instead.
        if (alone && more === document.activeElement) row.querySelector<HTMLButtonElement>(".pin-tray-subject")?.focus({ preventScroll: true });
        more.hidden = alone;
        const words = absent?.(item) ?? null;
        const absence = row.querySelector<HTMLElement>(".pin-tray-absent")!;
        absence.hidden = words === null;
        absence.textContent = words ?? "";
        // The words are part of the row's name, so that a reader of the page hears what the eye sees (2026-11-19).
        const focus = row.querySelector<HTMLButtonElement>(".pin-tray-subject")!;
        focus.dataset.name ??= focus.getAttribute("aria-label") ?? "";
        focus.setAttribute("aria-label", words === null ? focus.dataset.name : `${focus.dataset.name}, ${words.toLowerCase()}`);
      });

      if (focusedRow && !focusedRow.isConnected) {
        const next = list.children[Math.min(oldIndex, list.children.length - 1)];
        (next?.querySelector<HTMLButtonElement>(".pin-tray-release") ?? toggle).focus({ preventScroll: true });
      }
      count.textContent = `${items.length} ${items.length === 1 ? "pin" : "pins"}`;
      currentCompareCandidates = options.compareCandidates?.() ?? [];
      const compareMeta = describeCompareControl(currentCompareCandidates);
      if (!compareMeta.visible && compareBtn === document.activeElement) {
        toggle.focus({ preventScroll: true });
      }
      compareBtn.hidden = !compareMeta.visible;
      compareBtn.disabled = busy || !compareMeta.visible;
      compareBtn.title = compareMeta.description;
      compareDesc.textContent = compareMeta.description;
      if (compareMeta.hasMenu) compareBtn.setAttribute("aria-haspopup", "menu");
      else compareBtn.removeAttribute("aria-haspopup");
      clear.disabled = busy || items.length === 0 && !options.canClear?.();
      empty.hidden = items.length > 0;
    }
  };
}
