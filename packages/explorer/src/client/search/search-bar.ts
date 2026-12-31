/**
 * The search bar at the top of the Explorer: one field that finds directories, files and symbols, and, once anything
 * is pinned, a second field under a map marker for the end of a path from the newest pin. The second field offers
 * files the newest pin reaches and choices inside a pinned directory. It folds the files the words match but
 * no path connects. The bar also owns the path's report in the Local Map: the status line, and the strip of the
 * path's hops, told from the end asked from to the end asked for (until 2026-11-22 the status carried the reverse
 * question as a link when the files connected only against the drawing; such a path is now answered).
 * While the 3D Local Map shows a moment of the history, a chosen thing that does not stand there is said so, faded,
 * beside its field, in the pin tray's words, and the report names the commit its path was asked at (2026-10-30).
 */

import type { ExplorerNodePayload } from "../../shared/types";
import { announce, withdraw } from "../announce";
import { requireElement } from "../dom";
import { iconButton, TELL_ICON } from "../panels/icon-button";
import type { PathHop, Reach } from "../pathfind";
import { extractCompressedFromInput, isValidCompressedSnapshot } from "../persistence/view-code";
import { destinationScope, type SearchHit, type SearchIndex, type SearchScope } from "./graph-search";
import { disambiguateHopContexts } from "./path-hops";
import { createSearchField, isDroppedSearchFocus, restoreSearchFocus, scrollFades } from "./search-field";

/** The words a field shows for a pinned thing or a destination: its name, and where it stands for the tooltip. */
export interface SearchWords {
  name: string;
  context: string;
  /** Why the thing does not stand at the moment the picture shows, and the moment, for the tooltip; absent when it stands. */
  absence?: { words: string; moment: string };
}

/**
 *
 */
export type StatusTone = "" | "success" | "error";

/**
 *
 */
export interface SearchBarOptions {
  index: SearchIndex;
  /** A thing chosen in the first field: pinned, and the path's start. */
  onChooseSubject: (hit: SearchHit) => void;
  /** Release the active subject shown in the first field. */
  onClearSubject?: () => void;
  /** A thing chosen in the second field: the path's end, asked at once. */
  onChooseDestination: (hit: SearchHit) => void;
  onClearDestination: () => void;
  /** A hop of the strip clicked. */
  onHopClick: (node: ExplorerNodePayload, index: number) => void;
  /** Step to the previous (`-1`) or next (`+1`) hop along the active path. */
  onStepPath?: (delta: -1 | 1) => void;
  /** Tell the path shown as a story, a step at a time. */
  onTellPath?: () => void;
  /**
   * Called when a person pastes or types a valid `ld:...` view code or Live Docs `?s=`/`#s=` URL
   * into `#search-subject` and chooses the "Open shared view" row; returns true when applied.
   */
  onOpenSharedView?: (compressed: string, typed: string) => boolean;
  /**
   * Validates an extracted compressed snapshot before offering "Open shared view" in the subject dropdown.
   * Defaults to {@link isValidCompressedSnapshot} so ordinary file and symbol searches never trigger it.
   */
  validateSharedCode?: (compressed: string) => boolean;
}

/**
 * Recognize a pasted or typed Live Docs view code (`ld:...`) or `?s=`/`#s=` link from the subject search box.
 * Returns the validated compressed snapshot string, or `null` for ordinary searches and invalid inputs.
 */
export function recognizeSharedViewInput(
  raw: string,
  validate: (compressed: string) => boolean = isValidCompressedSnapshot
): string | null {
  return extractCompressedFromInput(raw, validate);
}

/** True when a keyboard event targets a text-entry control where `/` belongs to the field. */
function isEditableTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof target !== "object") return false;
  const element = target as { tagName?: string; isContentEditable?: boolean; closest?: (selector: string) => unknown };
  const tag = element.tagName?.toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (element.isContentEditable) return true;
  if (typeof element.closest === "function" && element.closest('[contenteditable]:not([contenteditable="false"])')) {
    return true;
  }
  return false;
}

/**
 * Whether a keyboard event should focus the Explorer search field: `Ctrl+K` / `⌘K` anywhere (case-insensitive for
 * Caps Lock), or `/` outside editable controls. `Ctrl+P` / `⌘P` is intentionally left free for native browser Print.
 */
export function isSearchShortcut(event: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target?: EventTarget | null;
}): boolean {
  if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k") {
    return true;
  }
  if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key === "/" && !isEditableTarget(event.target)) {
    return true;
  }
  return false;
}

/**
 *
 */
export interface SearchBar {
  /** Replace the available subjects with the graph at the moment being viewed. */
  setIndex(index: SearchIndex): void;
  /**
   * The first field shows the newest pin; the second appears once there is one, shows the destination asked, and
   * offers what the reach from the newest pin holds.
   */
  sync(subject: SearchWords | null, destination: SearchWords | null, reach: Reach | null, localMapShown: boolean, named?: SearchScope["named"]): void;
  /**
   * A line in the report's place while no path is asked, or none: what a way down from the World Map could not pin
   * (Tuning's Way Down, a trial of 2026-11-22). A path's own status takes the line while one is asked.
   */
  setNote(text: string | null): void;
  /**
   * Draw the strip of a path's hops, in the order given, which is from the end asked from to the end asked for; an
   * empty path hides it. `told` says what joins each hop to the next, and the hops are parted by it in words:
   * "used-by", the drawing's own order, "is used by"; or "uses", a path told against the drawing (2026-11-22).
   * `story` offers to tell it step by step.
   */
  showPath(hops: readonly PathHop[], told?: "used-by" | "uses", activeIndex?: number, story?: boolean): void;
  /** Highlight and scroll to the active hop index in the path stepper without rebuilding the strip. */
  setActiveHop(index: number | null): void;
  /** Write the status line; `tone` colours it, and `at` names the commit it was asked at when that is not today. Returns the element so that a link can be appended. */
  setStatus(text: string, tone: StatusTone, at?: string | null): HTMLElement;
  /** Hide the status and the strip. */
  clearPath(): void;
  focusSubject(): void;
}

/**
 *
 */
export function createSearchBar(options: SearchBarOptions): SearchBar {
  const subjectInput = requireElement<HTMLInputElement>("search-subject");
  const subjectClear = document.getElementById("search-subject-clear") as HTMLButtonElement | null;
  const subjectResults = requireElement("search-subject-results");
  const destinationGroup = requireElement("search-destination-field");
  const destinationInput = requireElement<HTMLInputElement>("search-destination");
  const destinationClear = requireElement<HTMLButtonElement>("search-destination-clear");
  const subjectAbsence = requireElement("search-subject-absence");
  const destinationAbsence = requireElement("search-destination-absence");
  const report = requireElement("path-report");
  const status = requireElement("pathfind-status");
  const strip = requireElement("pathfind-path");
  const localMap = requireElement("view-map");
  const askWords = destinationInput.placeholder;
  const fullSubjectPlaceholder = subjectInput.placeholder || "Search files, symbols and directories";
  const syncSubjectPlaceholder = (width?: number): void => {
    const measured = width ?? subjectInput.getBoundingClientRect().width;
    const next = measured <= 0 || measured >= 290
      ? fullSubjectPlaceholder
      : measured >= 210
        ? "Search files & symbols…"
        : "Search…";
    if (subjectInput.placeholder !== next) subjectInput.placeholder = next;
  };
  syncSubjectPlaceholder();
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(entries => {
      syncSubjectPlaceholder(entries[0]?.contentRect.width);
    }).observe(subjectInput);
  }

  // Compact `‹ 1 / N ›` stepper pinned cleanly at the left of `#pathfind-path` so long scrollable paths never hide it.
  const stripRow = document.createElement("div");
  stripRow.className = "pathfind-strip-row";
  stripRow.hidden = true;
  const stepper = document.createElement("div");
  stepper.className = "pathfind-stepper";
  stepper.setAttribute("role", "group");
  stepper.setAttribute("aria-label", "Step through path");
  const prevStepBtn = document.createElement("button");
  prevStepBtn.type = "button";
  prevStepBtn.className = "pathfind-step-btn";
  prevStepBtn.dataset.step = "-1";
  prevStepBtn.setAttribute("aria-label", "Previous hop in path");
  prevStepBtn.title = "Previous hop ([ or Alt+Left)";
  prevStepBtn.textContent = "‹";
  const stepCounter = document.createElement("span");
  stepCounter.className = "pathfind-step-counter";
  stepCounter.setAttribute("aria-live", "polite");
  const nextStepBtn = document.createElement("button");
  nextStepBtn.type = "button";
  nextStepBtn.className = "pathfind-step-btn";
  nextStepBtn.dataset.step = "1";
  nextStepBtn.setAttribute("aria-label", "Next hop in path");
  nextStepBtn.title = "Next hop (] or Alt+Right)";
  nextStepBtn.textContent = "›";
  // The sign a story of the board is begun by.
  const tellBtn = iconButton("Tell this path step by step", TELL_ICON);
  tellBtn.className = "pathfind-step-btn pathfind-tell";
  tellBtn.addEventListener("click", () => options.onTellPath?.());
  stepper.append(tellBtn, prevStepBtn, stepCounter, nextStepBtn);
  strip.parentElement?.insertBefore(stripRow, strip);
  stripRow.append(stepper, strip);

  let hopButtons: HTMLButtonElement[] = [];
  let activeHopIndex: number | null = null;

  const syncStepperUi = (): void => {
    const total = hopButtons.length;
    if (total === 0) {
      stripRow.hidden = true;
      stepCounter.textContent = "";
      prevStepBtn.disabled = true;
      nextStepBtn.disabled = true;
      return;
    }
    const idx = activeHopIndex !== null ? Math.max(0, Math.min(total - 1, activeHopIndex)) : 0;
    stepCounter.textContent = `${idx + 1} / ${total}`;
    prevStepBtn.disabled = idx <= 0;
    nextStepBtn.disabled = idx >= total - 1;
    hopButtons.forEach((btn, i) => {
      const current = activeHopIndex !== null && i === idx;
      btn.classList.toggle("is-active-hop", current);
      if (current) btn.setAttribute("aria-current", "step");
      else btn.removeAttribute("aria-current");
    });
  };

  prevStepBtn.addEventListener("click", () => options.onStepPath?.(-1));
  nextStepBtn.addEventListener("click", () => options.onStepPath?.(1));

  const syncStripFade = scrollFades(strip, "x");
  const revealActiveHop = (): void => {
    if (activeHopIndex === null || report.hidden || strip.hidden) return;
    if (activeHopIndex === 0) strip.scrollLeft = 0;
    else hopButtons[activeHopIndex]?.scrollIntoView({ block: "nearest", inline: "center" });
    syncStripFade();
  };
  // A shared route can be restored before the report is visible. Reveal the active step when it has a width.
  new ResizeObserver(revealActiveHop).observe(strip);

  let everything: SearchScope = { index: options.index };
  let reachShown: Reach | null = null;
  let destinationScopeShown: SearchScope | undefined;
  // Things the second field offers by a name of their own, above what it finds (a World Map thing by its board name).
  let namedShown: SearchScope["named"];
  let note: string | null = null;
  let lastErrorAnnouncement: string | null = null;

  // Shared-view paste recognition runs ahead of normal graph search on `#search-subject` so a valid `ld:` code
  // or `?s=`/`#s=` URL surfaces one crisp "Open shared view" row instead of announcing "Nothing found".
  let pendingSharedCode: string | null = null;
  const validateSharedCode = options.validateSharedCode ?? isValidCompressedSnapshot;
  let settleSubject = (): void => {};
  let dismissSubject = (): void => {
    settleSubject();
    subjectInput.blur();
  };

  const renderSharedViewRow = (compressed: string): void => {
    pendingSharedCode = compressed;
    withdraw("Nothing found");
    const row = document.createElement("div");
    row.id = `${subjectResults.id}-shared`;
    row.className = "search-row search-row--shared-view selected";
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", "true");
    row.dataset.sharedView = "true";

    const name = document.createElement("span");
    name.className = "search-row-name";
    name.textContent = "Open shared view";

    const badge = document.createElement("span");
    badge.className = "search-row-badge";
    badge.textContent = "shared";

    row.append(name, badge);
    subjectResults.replaceChildren(row);
    subjectResults.hidden = false;
    subjectResults.dataset.scrollStart = "false";
    subjectResults.dataset.scrollEnd = "false";
    subjectInput.setAttribute("aria-expanded", "true");
    subjectInput.setAttribute("aria-activedescendant", row.id);
  };

  const openPendingSharedView = (): void => {
    const code = pendingSharedCode, typed = subjectInput.value;
    if (!code || !options.onOpenSharedView) return;
    pendingSharedCode = null;
    settleSubject();
    subjectInput.blur();
    options.onOpenSharedView(code, typed);
    if (isDroppedSearchFocus(subjectInput)) restoreSearchFocus(subjectInput, null);
  };

  const syncSharedViewRecognition = (): boolean => {
    if (!options.onOpenSharedView) return false;
    const recognized = recognizeSharedViewInput(subjectInput.value, validateSharedCode);
    if (recognized) {
      renderSharedViewRow(recognized);
      return true;
    }
    pendingSharedCode = null;
    return false;
  };

  if (options.onOpenSharedView) {
    subjectInput.addEventListener("input", event => {
      if (syncSharedViewRecognition()) {
        event.stopImmediatePropagation();
      }
    });
    subjectInput.addEventListener("keydown", event => {
      if (!pendingSharedCode) return;
      if (event.key === "Enter") {
        event.preventDefault();
        event.stopImmediatePropagation();
        openPendingSharedView();
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        pendingSharedCode = null;
        dismissSubject();
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    });
    subjectInput.addEventListener("blur", () => {
      setTimeout(() => {
        if (document.activeElement !== subjectInput) pendingSharedCode = null;
      }, 150);
    });
    subjectResults.addEventListener("click", event => {
      if (!pendingSharedCode) return;
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-shared-view]") : null;
      if (!target) return;
      event.stopImmediatePropagation();
      openPendingSharedView();
    });
  }

  const subject = createSearchField({
    input: subjectInput, results: subjectResults, scope: () => everything, onChoose: options.onChooseSubject
  });
  settleSubject = (): void => {
    subject.settle();
  };
  dismissSubject = (): void => {
    subject.dismiss();
  };
  // A field widens as it takes the focus, and its cross would go from under the hand before the press is over.
  for (const cross of [subjectClear, destinationClear]) cross?.addEventListener("mousedown", event => event.preventDefault());
  subjectClear?.addEventListener("click", event => {
    pendingSharedCode = null;
    subject.settle();
    options.onClearSubject?.();
    if (event.detail === 0) subject.focus();
  });
  if (options.onOpenSharedView && document.activeElement === subjectInput && subjectInput.value) {
    syncSharedViewRecognition();
  }
  const destination = createSearchField({
    input: destinationInput, results: requireElement("search-destination-results"),
    scope: () => {
      // A pin or a shared route need not enumerate destinations until someone types in the second field.
      destinationScopeShown ??= reachShown ? destinationScope(everything.index, reachShown) : everything;
      return namedShown?.length ? { ...destinationScopeShown, named: namedShown } : destinationScopeShown;
    },
    onChoose: options.onChooseDestination
  });
  destinationClear.addEventListener("click", event => {
    options.onClearDestination();
    // Clear removes its own button; keyboard use continues in the destination field.
    if (event.detail === 0) destination.focus();
  });

  // Ctrl+K (⌘K on Apple systems) and `/` outside text fields focus the subject search field; Ctrl+P stays free for native Print.
  const mac = isApple();
  subjectInput.setAttribute("aria-keyshortcuts", mac ? "Meta+K /" : "Control+K /");
  const hint = subjectInput.parentElement?.querySelector(".search-shortcut");
  if (hint) hint.textContent = mac ? "⌘K" : "Ctrl+K";
  document.addEventListener("keydown", event => {
    if (isSearchShortcut(event)) {
      event.preventDefault();
      subject.focus();
    }
  });

  return {
    setIndex(index): void {
      if (everything.index === index) return;
      everything = { index };
      destinationScopeShown = undefined;
    },
    setNote(text): void {
      if (text === note) return;
      note = text;
      // The note has the status line only while no path's status stands there; a path asked writes over it.
      if (text) {
        status.replaceChildren(text);
        status.removeAttribute("title");
        status.className = "pathfind-status";
        status.hidden = false;
      } else if (strip.hidden) {
        status.hidden = true;
        status.textContent = "";
      }
    },

    sync(newest, asked, reach, localMapShown, named): void {
      namedShown = named;
      report.hidden = !localMapShown || !(asked || note);
      subject.show(newest?.name ?? "");
      subjectInput.title = newest ? `${newest.context}: the newest pin, where a path starts` : "";
      subjectInput.classList.toggle("has-selection", !!newest);
      if (subjectClear) {
        subjectClear.hidden = !(newest && options.onClearSubject);
        subjectClear.setAttribute("aria-label", newest ? `Clear ${newest.name}` : "Clear pinned subject");
        subjectClear.title = newest ? `Clear ${newest.name}` : "Clear pinned subject";
      }
      destinationGroup.hidden = !newest;
      if (reach !== reachShown) {
        reachShown = reach;
        destinationScopeShown = undefined;
      }
      const connects = !reach || reach.forward.size + reach.reverse.size > 0 || !!reach.within?.size;
      destinationInput.placeholder = connects || !newest ? askWords : `Nothing connects to ${newest.name}`;
      destination.show(asked?.name ?? "");
      destinationInput.title = asked ? asked.context : "";
      destinationInput.classList.toggle("has-selection", !!asked);
      destinationClear.hidden = !asked;
      sayAbsence(subjectInput, subjectAbsence, newest);
      sayAbsence(destinationInput, destinationAbsence, asked);
    },

    showPath(hops, told = "used-by", activeIndex = 0, story = false): void {
      strip.innerHTML = "";
      tellBtn.hidden = !story;
      hopButtons = [];
      if (hops.length === 0) {
        activeHopIndex = null;
        strip.hidden = true;
        stripRow.hidden = true;
        syncStepperUi();
        localMap.classList.remove("has-path");
        return;
      }
      strip.setAttribute("aria-label", told === "uses" ? "Path files, each uses the next" : "Path files, each is used by the next");
      const contexts = disambiguateHopContexts(hops.map(hop => hop.node.id));
      hops.forEach((hop, index) => {
        const item = document.createElement("li");
        item.className = "pathfind-path-item";
        if (index > 0) {
          // The hops are parted by the relation in words, the product's two phrases for it and the command line's
          // ("each file uses the next", "each file is used by the next"), read with the names. Until 2026-11-22 a bare
          // arrow stood here, which in the one order then told meant "is used by" and now would mean either.
          const relation = document.createElement("span");
          relation.className = "pathfind-path-relation";
          relation.textContent = told === "uses" ? "uses" : "is used by";
          item.append(relation);
        }
        const element = document.createElement("button");
        element.type = "button";
        element.className = "pathfind-path-hop";
        const identity = hop.symbol ? `${hop.node.id}#${hop.symbol}` : hop.node.id;
        element.setAttribute("aria-label", `Inspect path file ${index + 1} of ${hops.length}: ${identity}`);
        element.title = identity;
        if (hop.symbol) element.dataset.copySymbol = hop.symbol;
        element.dataset.copyFile = hop.node.codeRelativePath;
        if (index === 0 || index === hops.length - 1) element.classList.add("endpoint");
        const name = document.createElement("span");
        name.className = "pathfind-path-hop-name";
        name.textContent = hop.node.id.split("/").pop() || hop.node.id;
        name.title = identity;
        element.append(name);
        const context = contexts.get(hop.node.id);
        if (context) {
          const qualifier = document.createElement("span");
          qualifier.className = "pathfind-path-hop-context";
          qualifier.textContent = context;
          element.append(qualifier);
        }
        if (hop.symbol) {
          const symbol = document.createElement("span");
          symbol.className = "pathfind-path-hop-symbol";
          symbol.textContent = hop.symbol;
          element.append(symbol);
        }
        // Native Tab may leave a partly visible button clipped. Reveal the complete hop without moving the map.
        element.addEventListener("focus", () => element.scrollIntoView({ block: "nearest", inline: "nearest" }));
        element.addEventListener("click", () => options.onHopClick(hop.node, index));
        hopButtons.push(element);
        item.append(element);
        strip.append(item);
      });
      activeHopIndex = Math.max(0, Math.min(hops.length - 1, activeIndex));
      stripRow.hidden = false;
      strip.hidden = false;
      syncStepperUi();
      localMap.classList.add("has-path");
      revealActiveHop();
    },

    setActiveHop(index): void {
      if (index === null || !hopButtons.length) {
        activeHopIndex = null;
        syncStepperUi();
        return;
      }
      activeHopIndex = Math.max(0, Math.min(hopButtons.length - 1, index));
      syncStepperUi();
      revealActiveHop();
    },

    setStatus(text, tone, at = null): HTMLElement {
      status.replaceChildren();
      status.removeAttribute("title");
      if (at) {
        const moment = document.createElement("span");
        moment.className = "pathfind-at";
        moment.textContent = at;
        status.append(moment, " ");
      }
      status.append(text);
      status.className = tone ? `pathfind-status ${tone}` : "pathfind-status";
      status.hidden = false;
      // `#pathfind-status` starts `hidden`; mirror error outcomes (such as "No path found either way") into the
      // always-mounted `#page-status` region so assistive tech announces them reliably on the same tick.
      const errorMessage = tone === "error" ? (at ? `${at} ${text}` : text) : null;
      if (errorMessage) {
        if (errorMessage !== lastErrorAnnouncement) {
          lastErrorAnnouncement = errorMessage;
          announce(errorMessage);
        }
      } else if (lastErrorAnnouncement) {
        withdraw(lastErrorAnnouncement);
        lastErrorAnnouncement = null;
      }
      return status;
    },

    clearPath(): void {
      if (lastErrorAnnouncement) {
        withdraw(lastErrorAnnouncement);
        lastErrorAnnouncement = null;
      }
      status.hidden = true;
      status.textContent = "";
      status.removeAttribute("title");
      note = null;
      hopButtons = [];
      activeHopIndex = null;
      strip.innerHTML = "";
      strip.hidden = true;
      stripRow.hidden = true;
      syncStepperUi();
      syncStripFade();
      localMap.classList.remove("has-path");
    },

    focusSubject(): void {
      subject.focus();
    }
  };
}

/** Whether the browser runs on Apple's systems, where the command key, ⌘, does what Ctrl does elsewhere. */
function isApple(): boolean {
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || "";
  return /mac|iphone|ipad|ipod/iu.test(platform);
}

/** Say beside a field, faded, that its thing does not stand at the moment shown, the moment on hover and to a screen reader. */
function sayAbsence(input: HTMLInputElement, element: HTMLElement, words: SearchWords | null): void {
  const absence = words?.absence;
  element.hidden = !absence;
  element.textContent = absence?.words ?? "";
  element.title = absence?.moment ?? "";
  if (absence) input.setAttribute("aria-describedby", element.id);
  else input.removeAttribute("aria-describedby");
}
