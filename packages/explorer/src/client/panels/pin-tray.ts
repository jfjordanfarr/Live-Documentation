/**
 * Collapsible working-set tray showing held files, symbols, opened folders, and
 * World Map board items newest-first across Local Map (2D/3D) and World Map.
 *
 * Reuses existing row elements across state updates so keyboard focus survives
 * list changes, groups current-scale holds ahead of holds from the other scale
 * behind a quiet divider and home badge, marks items absent at a historical
 * commit instead of dropping them, and delegates all state mutations back to
 * the application.
 */

import { formatHeld, isReference, type Held } from "@live-documentation/engine/live-docs/address";

import type { ExplorerNodePayload } from "../../shared/types";
import { setSeamedText } from "../dom";
import { activeRootName, displayDirectoryName } from "../root-name";
import { describeHeld, isBoardHeld, type HeldList, type HeldWords } from "../views/held-list";
import { INTERNAL_SYMBOL } from "../views/pin-state";
import { CLOSE_ICON, DIRECTORY_ICON, FILE_ICON, iconButton, MORE_ICON } from "./icon-button";
import type { ItemCommand } from "./item-menu";

/** Scale that owns a held item or is currently open in the Explorer viewport. */
export type PinTrayScale = "map" | "world";

/** Two buildings linked by a road: distinguishes World Map holds from Local Map files and folders. */
const WORLD_BOARD_ICON = '<rect x="3.5" y="4.5" width="7" height="15" rx="1"/><rect x="13.5" y="9" width="7" height="10.5" rx="1"/><path d="M10.5 13h3"/>';

/** Whether the unified pin tray should stay visible for the active Explorer view. */
export function shouldShowPinTray(view: string): boolean {
  return view === "map" || view === "world";
}

/** Splits a path strictly after `/` separators so long paths wrap between folders instead of mid-filename. */
export function slashBreakSegments(text: string): string[] {
  if (!text) return [];
  const parts = text.split("/");
  return parts.map((part, index) => (index < parts.length - 1 ? `${part}/` : part)).filter(Boolean);
}

function setSlashBreakText(element: HTMLElement, text: string): void {
  const segments = slashBreakSegments(text);
  const nodes: Array<Text | HTMLElement> = [];
  segments.forEach((segment, index) => {
    nodes.push(document.createTextNode(segment));
    if (index < segments.length - 1) nodes.push(document.createElement("wbr"));
  });
  element.replaceChildren(...nodes);
}

/** One projected row for the unified pin tray, derived from a held address or reference. */
export interface PinTrayRowModel extends HeldWords {
  /** Canonical formatted held text placed in `data-held`. */
  key: string;
  held: Held;
  /** Scale this held item lives on (`"map"` for Local Map, `"world"` for World Map). */
  scale: PinTrayScale;
  isDirectory: boolean;
  isBoard: boolean;
  copyDirectory?: string;
  copyFile?: string;
  copySymbol?: string;
}

/**
 * Projects every held item (both Local Map and World Map) into tray rows:
 * current-scale items newest-first, followed by items from the other scale newest-first.
 */
export function pinTrayRows(
  list: HeldList,
  nameOf: (path: string) => string | undefined,
  rootName = ".",
  activeScale: PinTrayScale = "map",
  boardLabelOf?: (held: Held) => string | undefined
): PinTrayRowModel[] {
  const projected = [...list.things]
    .reverse()
    .map((held): PinTrayRowModel => {
      const key = formatHeld(held);
      const baseWords = describeHeld(held, nameOf, rootName);
      const isBoard = isBoardHeld(held);
      const overrideLabel = isBoard ? boardLabelOf?.(held)?.trim() : undefined;
      const words = overrideLabel
        ? {
          ...baseWords,
          name: overrideLabel,
          description: baseWords.description === `${baseWords.name} on ${baseWords.context}`
            ? `${overrideLabel} on ${baseWords.context}`
            : overrideLabel
        }
        : baseWords;
      const scale: PinTrayScale = isBoard ? "world" : "map";
      const isDirectory = !isBoard && !isReference(held) && held.kind === "folder";
      if (isDirectory) {
        return { ...words, key, held, scale, isDirectory: true, isBoard: false, copyDirectory: words.path };
      }
      if (!isBoard && !isReference(held) && (held.kind === "file" || held.kind === "row" || held.kind === "internals")) {
        return {
          ...words,
          key,
          held,
          scale,
          isDirectory: false,
          isBoard: false,
          copyFile: words.path,
          ...(held.kind === "row" ? { copySymbol: held.row } : held.kind === "internals" ? { copySymbol: INTERNAL_SYMBOL } : {})
        };
      }
      return { ...words, key, held, scale, isDirectory: false, isBoard };
    });
  const primary: PinTrayRowModel[] = [];
  const secondary: PinTrayRowModel[] = [];
  for (const row of projected) {
    if (row.scale === activeScale) primary.push(row);
    else secondary.push(row);
  }
  return [...primary, ...secondary];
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
  /** Optional dynamic label override for World Map board holds (e.g. `"18 unmatched references"`). */
  boardLabelOf?: (held: Held) => string | undefined;
  /** Sanitized display basename for the scan root (defaults to active root basename or `"."`). */
  rootName?: string;
}

/** What the tray holds, in two words. An opened folder is listed and is no pin: the pins are counted, or the folders where nothing is pinned. */
export function heldCountWords(items: ReadonlyArray<{ isDirectory: boolean }>): string {
  const pins = items.filter(item => !item.isDirectory).length;
  const [count, noun] = pins || !items.length ? [pins, "pin"] : [items.length, "folder"];
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/**
 * A newest-first working set with stable row elements and a persistent collapse handle. At a moment of the history a
 * pin whose thing does not stand there is said so on its row, never dropped (the plan's scenario 9, 2026-10-18); `absent`
 * gives the words, or null when the pin stands.
 */
export function createPinTray(options: PinTrayOptions): {
  sync(list: HeldList, visible: boolean, busy: boolean, absent?: (item: Held) => string | null, activeScale?: PinTrayScale): void;
  close(): void;
  focusToggle(): void;
} {
  const tray = document.createElement("section");
  tray.className = "pin-tray";
  tray.setAttribute("aria-label", "Pinned items");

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
  clear.title = "Clear all pins";
  clear.hidden = true;
  clear.addEventListener("click", () => options.onClear());
  header.append(heading, compareBtn, compareDesc, clear);

  const list = document.createElement("ol");
  list.className = "pin-tray-list";
  const empty = document.createElement("p");
  empty.className = "pin-tray-empty";
  empty.textContent = "No pins yet.";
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
  const divider = document.createElement("li");
  divider.className = "pin-tray-divider";
  divider.setAttribute("role", "separator");
  divider.style.listStyle = "none";
  divider.style.padding = "6px 8px 4px";
  divider.style.marginTop = "4px";
  divider.style.borderTop = "1px solid var(--line-border)";
  divider.style.fontSize = "11px";
  divider.style.fontWeight = "600";
  divider.style.letterSpacing = "0.04em";
  divider.style.textTransform = "uppercase";
  divider.style.color = "var(--text-panel-subtle)";

  function createRow(model: PinTrayRowModel, rootName: string): HTMLLIElement {
    const { key, held: item, isBoard, isDirectory, name, context, description, symbol, path, copyDirectory, copyFile, copySymbol } = model;
    const row = document.createElement("li");
    row.className = "pin-tray-row";
    row.dataset.held = key;
    row.dataset.label = name;
    row.dataset.scale = model.scale;
    // What Ctrl+C copies on the row (copy/keyboard.ts): the thing kept, as the map copies it.
    if (copyDirectory !== undefined) row.dataset.copyDirectory = copyDirectory;
    else if (copyFile !== undefined) {
      row.dataset.copyFile = copyFile;
      if (copySymbol !== undefined) row.dataset.copySymbol = copySymbol;
    }

    const icon = isBoard ? WORLD_BOARD_ICON : isDirectory ? DIRECTORY_ICON : FILE_ICON;
    const focus = iconButton(`Show ${description}`, icon);
    focus.className = "pin-tray-subject";
    const words = document.createElement("span");
    words.className = "pin-tray-words";
    const title = document.createElement("span");
    title.className = "pin-tray-name";
    if (name.includes("/")) setSlashBreakText(title, name);
    else setSeamedText(title, name);
    const where = document.createElement("span");
    where.className = "pin-tray-context";
    setSlashBreakText(where, context);
    const scaleBadge = document.createElement("span");
    scaleBadge.className = "pin-tray-scale";
    scaleBadge.hidden = true;
    scaleBadge.style.alignSelf = "flex-start";
    scaleBadge.style.fontSize = "11px";
    scaleBadge.style.color = "var(--text-panel-muted)";
    scaleBadge.style.padding = "1px 6px";
    scaleBadge.style.marginTop = "2px";
    scaleBadge.style.borderRadius = "999px";
    scaleBadge.style.border = "1px solid var(--line-border)";
    const absence = document.createElement("span");
    absence.className = "pin-tray-absent";
    absence.hidden = true;
    if (!isBoard && !isDirectory && !symbol) focus.title = `${path} · All symbols`;
    words.append(title, where, scaleBadge, absence);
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
    sync(heldList, visible, busy, absent, activeScale: PinTrayScale = "map") {
      tray.hidden = !visible;
      const rootName = options.rootName || activeRootName();
      const items = pinTrayRows(heldList, id => options.nodes.get(id)?.name, rootName, activeScale, options.boardLabelOf);
      const present = new Set(items.map(item => item.key));
      const rowElementsBefore = [...list.querySelectorAll<HTMLLIElement>(".pin-tray-row")];
      const focusedRow = document.activeElement?.closest<HTMLLIElement>(".pin-tray-row") ?? null;
      const oldIndex = focusedRow ? rowElementsBefore.indexOf(focusedRow) : -1;

      for (const [key, row] of rows) {
        if (!present.has(key)) {
          row.remove();
          rows.delete(key);
        }
      }

      const primaryItems = items.filter(item => item.scale === activeScale);
      const secondaryItems = items.filter(item => item.scale !== activeScale);
      const showDivider = primaryItems.length > 0 && secondaryItems.length > 0;
      if (showDivider) {
        divider.textContent = activeScale === "world" ? "From Local Map" : "From World Map";
        divider.setAttribute("aria-label", divider.textContent);
      } else if (divider.isConnected) {
        divider.remove();
      }

      const orderedChildren: HTMLLIElement[] = [];
      for (const model of primaryItems) {
        const row = rows.get(model.key) ?? createRow(model, rootName);
        rows.set(model.key, row);
        orderedChildren.push(row);
      }
      if (showDivider) orderedChildren.push(divider);
      for (const model of secondaryItems) {
        const row = rows.get(model.key) ?? createRow(model, rootName);
        rows.set(model.key, row);
        orderedChildren.push(row);
      }

      orderedChildren.forEach((child, index) => {
        if (list.children[index] !== child) list.insertBefore(child, list.children[index] ?? null);
      });

      for (const model of items) {
        const { key, held: item, scale, name, description } = model;
        const row = rows.get(key)!;
        row.querySelectorAll<HTMLButtonElement>("button").forEach(button => { button.disabled = busy; });
        const titleEl = row.querySelector<HTMLElement>(".pin-tray-name");
        if (titleEl && row.dataset.label !== name) {
          if (name.includes("/")) setSlashBreakText(titleEl, name);
          else setSeamedText(titleEl, name);
          row.dataset.label = name;
        }
        const more = row.querySelector<HTMLButtonElement>(".pin-tray-more")!;
        const alone = options.othersCommands(item).length === 0;
        // A hidden control drops the keyboard's focus to the page; the row's own entry takes it instead.
        if (alone && more === document.activeElement) row.querySelector<HTMLButtonElement>(".pin-tray-subject")?.focus({ preventScroll: true });
        more.hidden = alone;
        const otherScaleLabel = scale !== activeScale ? (scale === "world" ? "World Map" : "Local Map") : null;
        const scaleBadge = row.querySelector<HTMLElement>(".pin-tray-scale")!;
        scaleBadge.hidden = otherScaleLabel === null;
        scaleBadge.textContent = otherScaleLabel ?? "";
        const words = absent?.(item) ?? null;
        const absence = row.querySelector<HTMLElement>(".pin-tray-absent")!;
        absence.hidden = words === null;
        absence.textContent = words ?? "";
        // The words are part of the row's name, so that a reader of the page hears what the eye sees (2026-11-19).
        const focus = row.querySelector<HTMLButtonElement>(".pin-tray-subject")!;
        const baseName = `Show ${description}`;
        if (focus.dataset.name !== baseName) {
          focus.dataset.name = baseName;
          more.setAttribute("aria-label", `More actions for ${description}`);
          more.title = `More actions for ${description}`;
          const release = row.querySelector<HTMLButtonElement>(".pin-tray-release");
          if (release) {
            release.setAttribute("aria-label", `Release ${description}`);
            release.title = `Release ${description}`;
          }
        }
        const qualifiers = [
          ...(otherScaleLabel ? [otherScaleLabel] : []),
          ...(words !== null ? [words.toLowerCase()] : [])
        ];
        focus.setAttribute("aria-label", qualifiers.length > 0 ? `${focus.dataset.name}, ${qualifiers.join(", ")}` : focus.dataset.name);
      }

      if (focusedRow && !focusedRow.isConnected) {
        const remainingRows = [...list.querySelectorAll<HTMLLIElement>(".pin-tray-row")];
        const next = remainingRows[Math.min(oldIndex, remainingRows.length - 1)];
        (next?.querySelector<HTMLButtonElement>(".pin-tray-release") ?? toggle).focus({ preventScroll: true });
      }
      count.textContent = heldCountWords(items);
      tray.dataset.count = String(items.length);
      currentCompareCandidates = activeScale === "map" ? (options.compareCandidates?.() ?? []) : [];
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
      const hasClearable = items.length > 0 || Boolean(options.canClear?.());
      if (!hasClearable && clear === document.activeElement) {
        toggle.focus({ preventScroll: true });
      }
      clear.hidden = !hasClearable;
      clear.disabled = busy || !hasClearable;
      empty.hidden = items.length > 0;
    }
  };
}
