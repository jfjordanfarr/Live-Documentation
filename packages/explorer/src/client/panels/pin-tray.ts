/**
 * Collapsible working-set tray showing pinned files, symbols, and opened
 * directories newest-first across both 2D and 3D Local Map perspectives.
 *
 * Reuses existing row elements across state updates so keyboard focus survives
 * list changes, marks items that do not exist at a historical commit instead of
 * dropping them, and delegates all state mutations back to the application.
 */

import type { ExplorerNodePayload } from "../../shared/types";
import { setSeamedText } from "../dom";
import { activeRootName, displayDirectoryName } from "../root-name";
import { describeRetained, retainedItems, retainedKey, type RetainedItem, type RetainedState } from "../views/retained-state";
import { CLOSE_ICON, DIRECTORY_ICON, FILE_ICON, iconButton, MORE_ICON } from "./icon-button";
import type { ItemCommand } from "./item-menu";

/** Actions operate on the shared selection; opening the tray or focusing a row does not retain anything. */
export interface PinTrayOptions {
  parent: HTMLElement;
  nodes: ReadonlyMap<string, ExplorerNodePayload>;
  onRelease(item: RetainedItem): void;
  onClearDirectory(directory: string): void;
  onClear(): void;
  /** The commands a row's More offers for the thing kept, Fold others away and Unpin others (2026-11-19); none hides it. */
  othersCommands(item: RetainedItem): readonly ItemCommand[];
  /** Open the item menu of those commands beside the row's More. */
  onShowOthers(item: RetainedItem, anchor: { x: number; y: number }, onClose?: () => void): void;
  onFocus(item: RetainedItem): void;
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
  sync(state: RetainedState, visible: boolean, busy: boolean, absent?: (item: RetainedItem) => string | null): void;
  close(): void;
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
  const heading = document.createElement("strong");
  heading.textContent = "Pins";
  const clear = document.createElement("button");
  clear.type = "button";
  clear.textContent = "Clear all";
  // The name begins with the words shown, so that a person using speech can say what they see (WCAG 2.2 SC 2.5.3).
  clear.setAttribute("aria-label", "Clear all pins");
  clear.title = "Release all file, symbol and directory pins";
  clear.addEventListener("click", () => options.onClear());
  header.append(heading, clear);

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

  function createRow(item: RetainedItem): HTMLLIElement {
    const row = document.createElement("li");
    row.className = "pin-tray-row";
    row.dataset.retainedKey = retainedKey(item);
    const directory = item.kind === "directory";
    const rootName = options.rootName || activeRootName();
    const { name, context, description, symbol, path } = describeRetained(item, id => options.nodes.get(id)?.name, id => options.nodes.get(id)?.codeRelativePath ?? id, rootName);
    // What Ctrl+C copies on the row (copy/keyboard.ts): the thing kept, as the map copies it.
    if (directory) row.dataset.copyDirectory = path;
    else {
      row.dataset.copyFile = path;
      if (item.pin.symbol !== "*") row.dataset.copySymbol = item.pin.symbol;
    }

    const focus = iconButton(`Show ${description}`, directory ? DIRECTORY_ICON : FILE_ICON);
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
    if (!directory && !symbol) focus.title = `${path} · All symbols`;
    words.append(title, where, absence);
    focus.append(words);
    focus.addEventListener("click", () => options.onFocus(item));
    row.append(focus);

    if (directory) {
      const bulk = iconButton(`Clear pins inside ${displayDirectoryName(path, rootName)}`,
        '<path d="M3 5h6l2 2h10v13H3ZM10 11l6 6m0-6-6 6"/>');
      bulk.className = "pin-tray-bulk";
      bulk.addEventListener("click", () => options.onClearDirectory(item.directory));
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
    sync(state, visible, busy, absent) {
      tray.hidden = !visible;
      const items = retainedItems(state).reverse();
      const present = new Set(items.map(retainedKey));
      const focusedRow = document.activeElement?.closest<HTMLLIElement>(".pin-tray-row");
      const oldIndex = focusedRow ? [...list.children].indexOf(focusedRow) : -1;

      for (const [key, row] of rows) {
        if (!present.has(key)) {
          row.remove();
          rows.delete(key);
        }
      }
      items.forEach((item, index) => {
        const key = retainedKey(item);
        const row = rows.get(key) ?? createRow(item);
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
      clear.disabled = busy || items.length === 0 && !options.canClear?.();
      empty.hidden = items.length > 0;
    }
  };
}
