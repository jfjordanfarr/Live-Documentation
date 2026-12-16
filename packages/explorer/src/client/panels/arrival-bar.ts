/**
 * Independent shared-view arrival strip (`#arrival-bar`) placed after `#search-bar` and before `#path-report`.
 *
 * Surfaces scan-tag mismatch, missing link names, ambiguous recipient-side matches, dropped unknown settings,
 * or an explicit unsupported-link refusal without altering map geometry, introducing a fourth map mark,
 * or echoing raw foreign text as HTML. Capped inert `<bdi>` rendering guarantees hostile links with thousands
 * of missing names add a bounded number of DOM nodes and report the exact remainder.
 *
 * @module arrival-bar
 */

import { announce as defaultAnnounce } from "../announce";
import { CLOSE_ICON, iconButton } from "./icon-button";

/** Hard ceiling on rendered DOM items per disclosure section so hostile links cannot bloat the document. */
export const MAX_ARRIVAL_DISPLAY_ITEMS = 50;

/** One link item that matched several targets in the recipient's scan, requiring an explicit choice. */
export interface ArrivalAmbiguousItem {
  /** Stable identifier passed back to `onChooseMatch` so the caller knows which slot was resolved. */
  id: string;
  /** Inert display text for the asked name (never rendered as HTML). */
  asked: string;
  /** Distinct recipient-side candidate addresses/labels offered as clickable choices (zero auto-substitution). */
  candidates: readonly { label: string; value: string }[];
  /** Count of indistinguishable matches when fewer than two distinct candidate spellings exist. */
  indistinguishableCount?: number;
}

/** Complete arrival notice payload driven by the single link-resolution gate. */
export interface ArrivalNoticeState {
  /** Explicit one-line refusal (for example an unsupported format version); clears all other sections. */
  refusal?: string | null;
  /** True when both the incoming link and the loaded scan carry known 8-hex tags that differ. */
  scanMismatch?: boolean;
  /** Validated names present in the link that do not exist in this scan (rendered strictly as inert text). */
  notFound?: readonly string[];
  /** Valid destinations in this scan whose path was not opened because the starting pin is missing. */
  pathWithheld?: readonly string[];
  /** Asked items matching multiple recipient-side candidates. */
  ambiguous?: readonly ArrivalAmbiguousItem[];
  /** Number of unknown or invalid `look.settings` entries skipped (count only — never names). */
  droppedSettings?: number;
}

/** One formatted segment of the arrival strip's summary line. */
export interface ArrivalSummaryPart {
  kind: "mismatch" | "not-found" | "path-withheld" | "ambiguous" | "indistinguishable" | "dropped-settings";
  text: string;
}

/** Computed pure presentation model for the arrival strip. */
export interface ArrivalSummaryModel {
  visible: boolean;
  refusal: string | null;
  parts: ArrivalSummaryPart[];
  /** Sum of not-found, ambiguous, and dropped-settings counts. */
  totalIssues: number;
  /** Compact phone summary (e.g. `"Details (4)"` or `"Different scan · Details (4)"`). */
  compactLabel: string;
  /** Full accessible description read by assistive technology and announced once on arrival. */
  accessibleLabel: string;
  /** True when pressing the summary opens `#arrival-bar-popover`. */
  hasDetails: boolean;
}

/** Configuration for {@link createArrivalBar}. */
export interface ArrivalBarOptions {
  /** Element after which `#arrival-bar` is inserted (typically `#search-bar`). */
  after: HTMLElement;
  /** Called when the viewer picks a recipient-side candidate for an ambiguous link entry. */
  onChooseMatch?: (id: string, candidateValue: string) => void;
  /** Called when the viewer dismisses this visit's notice (hides UI only; does not alter link state). */
  onDismiss?: () => void;
  /** Optional status announcer override for tests. */
  announce?: (words: string) => void;
}

/** Handle to the mounted arrival strip. */
export interface ArrivalBar {
  readonly element: HTMLElement;
  /** Replace the shown arrival notice; empty state hides the strip cleanly. */
  sync(state: ArrivalNoticeState | null): void;
  /** Fold the disclosure popover if open. */
  closePopover(restoreFocus?: boolean): void;
  /** Hide the notice for the current visit without clearing caller link state. */
  dismiss(): void;
  dispose(): void;
}

const CHEVRON_DOWN_ICON = '<path d="m6 9 6 6 6-6"/>';

function countEn(n: number): string {
  return n.toLocaleString("en-US");
}

/** Pure summary formatter shared by the arrival bar DOM and tests. */
export function formatArrivalSummary(state: ArrivalNoticeState | null | undefined): ArrivalSummaryModel {
  const refusal = state?.refusal?.trim() || null;
  if (refusal) {
    return {
      visible: true,
      refusal,
      parts: [],
      totalIssues: 0,
      compactLabel: refusal,
      accessibleLabel: refusal,
      hasDetails: false
    };
  }
  const notFoundCount = state?.notFound?.length ?? 0;
  const pathWithheldCount = state?.pathWithheld?.length ?? 0;
  const ambiguousItems = state?.ambiguous ?? [];
  let actionableAmbiguousCount = 0;
  let indistinguishableAmbiguousCount = 0;
  for (const item of ambiguousItems) {
    const distinctValues = new Set(item.candidates.map(candidate => candidate.value));
    const isIndistinguishable = (item.indistinguishableCount !== undefined && distinctValues.size < 2)
      || (item.candidates.length >= 2 && distinctValues.size < 2);
    if (isIndistinguishable) indistinguishableAmbiguousCount += 1;
    else actionableAmbiguousCount += 1;
  }
  const ambiguousCount = ambiguousItems.length;
  const droppedCount = Math.max(0, Math.floor(state?.droppedSettings ?? 0));
  const scanMismatch = Boolean(state?.scanMismatch);

  const parts: ArrivalSummaryPart[] = [];
  if (scanMismatch) parts.push({ kind: "mismatch", text: "Different scan" });
  if (notFoundCount > 0) parts.push({ kind: "not-found", text: `${countEn(notFoundCount)} not in this scan` });
  if (pathWithheldCount > 0) {
    parts.push({
      kind: "path-withheld",
      text: pathWithheldCount === 1 ? "1 path not opened" : `${countEn(pathWithheldCount)} paths not opened`
    });
  }
  if (actionableAmbiguousCount > 0) {
    parts.push({
      kind: "ambiguous",
      text: actionableAmbiguousCount === 1 ? "1 needs a choice" : `${countEn(actionableAmbiguousCount)} need a choice`
    });
  }
  if (indistinguishableAmbiguousCount > 0) {
    parts.push({
      kind: "indistinguishable",
      text: `${countEn(indistinguishableAmbiguousCount)} could not be distinguished`
    });
  }
  if (droppedCount > 0) {
    parts.push({
      kind: "dropped-settings",
      text: droppedCount === 1 ? "1 setting skipped" : `${countEn(droppedCount)} settings skipped`
    });
  }

  const totalIssues = notFoundCount + pathWithheldCount + ambiguousCount + droppedCount;
  const hasDetails = totalIssues > 0;
  const visible = parts.length > 0;
  const accessibleLabel = parts.map(part => part.text).join(", ");
  const compactLabel = hasDetails
    ? (scanMismatch ? `Different scan \u00b7 Details (${countEn(totalIssues)})` : `Details (${countEn(totalIssues)})`)
    : (scanMismatch ? "Different scan" : "");

  return {
    visible,
    refusal: null,
    parts,
    totalIssues,
    compactLabel,
    accessibleLabel,
    hasDetails
  };
}

/**
 * Mounts `#arrival-bar` immediately after `options.after` (`#search-bar`) and before `#path-report`.
 * Uses inert `textContent` inside `<bdi>` for every link-supplied name and caps rendered DOM nodes.
 */
export function createArrivalBar(options: ArrivalBarOptions): ArrivalBar {
  const notifyStatus = options.announce ?? defaultAnnounce;
  const lifetime = new AbortController();

  const bar = document.createElement("aside");
  bar.id = "arrival-bar";
  bar.className = "arrival-bar";
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Shared view arrival notices");
  bar.hidden = true;

  const contentSlot = document.createElement("div");
  contentSlot.className = "arrival-bar-content";

  const dismissBtn = iconButton("Dismiss arrival notice", CLOSE_ICON);
  dismissBtn.id = "arrival-bar-dismiss-btn";
  dismissBtn.className = "arrival-bar-dismiss-btn";

  const popover = document.createElement("div");
  popover.id = "arrival-bar-popover";
  popover.className = "arrival-bar-popover";
  popover.setAttribute("role", "region");
  popover.setAttribute("aria-label", "Shared view details");
  popover.hidden = true;

  bar.append(contentSlot, dismissBtn, popover);
  options.after.after(bar);

  let detailsBtn: HTMLButtonElement | null = null;
  let lastAnnounced = "";

  const closePopover = (restoreFocus = false): void => {
    if (popover.hidden) return;
    const hadFocus = popover.contains(document.activeElement);
    popover.hidden = true;
    detailsBtn?.setAttribute("aria-expanded", "false");
    if ((restoreFocus || hadFocus) && detailsBtn && detailsBtn.isConnected) {
      detailsBtn.focus({ preventScroll: true });
    }
  };

  const dismiss = (): void => {
    closePopover(false);
    bar.hidden = true;
    options.onDismiss?.();
  };

  dismissBtn.addEventListener("click", () => dismiss(), { signal: lifetime.signal });

  const renderParts = (parts: readonly ArrivalSummaryPart[]): HTMLElement => {
    const wrap = document.createElement("span");
    wrap.className = "arrival-bar-parts";
    parts.forEach((part, index) => {
      if (index > 0) {
        const sep = document.createElement("span");
        sep.className = "arrival-bar-sep";
        sep.setAttribute("aria-hidden", "true");
        sep.textContent = "\u00b7";
        wrap.append(sep);
      }
      const seg = document.createElement("span");
      seg.className = part.kind === "mismatch" ? "arrival-bar-part arrival-bar-part--mismatch" : "arrival-bar-part";
      seg.dataset.arrivalPart = part.kind;
      seg.textContent = part.text;
      wrap.append(seg);
    });
    return wrap;
  };

  const renderPopoverBody = (state: ArrivalNoticeState): void => {
    const sections: HTMLElement[] = [];
    const notFound = state.notFound ?? [];
    if (notFound.length > 0) {
      const section = document.createElement("section");
      section.className = "arrival-bar-section";
      section.dataset.arrivalSection = "not-found";

      const heading = document.createElement("h3");
      heading.className = "arrival-bar-section-title";
      const titleText = document.createElement("span");
      titleText.textContent = "Not in this scan";
      const count = document.createElement("span");
      count.className = "arrival-bar-count";
      count.textContent = countEn(notFound.length);
      heading.append(titleText, count);

      const list = document.createElement("ul");
      list.className = "arrival-bar-list";
      const shown = notFound.slice(0, MAX_ARRIVAL_DISPLAY_ITEMS);
      for (const name of shown) {
        const li = document.createElement("li");
        li.className = "arrival-bar-item";
        const bdi = document.createElement("bdi");
        bdi.className = "arrival-bar-name";
        bdi.textContent = name;
        li.append(bdi);
        list.append(li);
      }
      section.append(heading, list);

      if (notFound.length > MAX_ARRIVAL_DISPLAY_ITEMS) {
        const more = document.createElement("p");
        more.className = "arrival-bar-more";
        more.dataset.arrivalMore = "not-found";
        more.textContent = `and ${countEn(notFound.length - MAX_ARRIVAL_DISPLAY_ITEMS)} more`;
        section.append(more);
      }
      sections.push(section);
    }

    const pathWithheld = state.pathWithheld ?? [];
    if (pathWithheld.length > 0) {
      const section = document.createElement("section");
      section.className = "arrival-bar-section";
      section.dataset.arrivalSection = "path-withheld";

      const heading = document.createElement("h3");
      heading.className = "arrival-bar-section-title";
      const titleText = document.createElement("span");
      titleText.textContent = "Path not opened";
      const count = document.createElement("span");
      count.className = "arrival-bar-count";
      count.textContent = countEn(pathWithheld.length);
      heading.append(titleText, count);

      const note = document.createElement("p");
      note.className = "arrival-bar-note";
      note.textContent = pathWithheld.length === 1
        ? "Destination exists here, but its starting item is not in this scan."
        : "Destinations exist here, but their starting item is not in this scan.";

      const list = document.createElement("ul");
      list.className = "arrival-bar-list";
      const shown = pathWithheld.slice(0, MAX_ARRIVAL_DISPLAY_ITEMS);
      for (const name of shown) {
        const li = document.createElement("li");
        li.className = "arrival-bar-item";
        const bdi = document.createElement("bdi");
        bdi.className = "arrival-bar-name";
        bdi.textContent = name;
        li.append(bdi);
        list.append(li);
      }
      section.append(heading, note, list);

      if (pathWithheld.length > MAX_ARRIVAL_DISPLAY_ITEMS) {
        const more = document.createElement("p");
        more.className = "arrival-bar-more";
        more.dataset.arrivalMore = "path-withheld";
        more.textContent = `and ${countEn(pathWithheld.length - MAX_ARRIVAL_DISPLAY_ITEMS)} more`;
        section.append(more);
      }
      sections.push(section);
    }

    const ambiguous = state.ambiguous ?? [];
    if (ambiguous.length > 0) {
      const section = document.createElement("section");
      section.className = "arrival-bar-section";
      section.dataset.arrivalSection = "ambiguous";

      const heading = document.createElement("h3");
      heading.className = "arrival-bar-section-title";
      const titleText = document.createElement("span");
      const hasActionable = ambiguous.some(item => new Set(item.candidates.map(candidate => candidate.value)).size >= 2);
      titleText.textContent = hasActionable ? "Choose a match" : "Matches";
      const count = document.createElement("span");
      count.className = "arrival-bar-count";
      count.textContent = countEn(ambiguous.length);
      heading.append(titleText, count);

      const list = document.createElement("ul");
      list.className = "arrival-bar-list";
      const shown = ambiguous.slice(0, MAX_ARRIVAL_DISPLAY_ITEMS);
      for (const entry of shown) {
        const li = document.createElement("li");
        li.className = "arrival-bar-ambiguous-item";
        const asked = document.createElement("bdi");
        asked.className = "arrival-bar-name";
        asked.textContent = entry.asked;
        li.append(asked);

        const seenValues = new Set<string>();
        const distinctCandidates: Array<{ label: string; value: string }> = [];
        for (const candidate of entry.candidates) {
          if (seenValues.has(candidate.value)) continue;
          seenValues.add(candidate.value);
          distinctCandidates.push(candidate);
        }

        if (distinctCandidates.length >= 2) {
          const choices = document.createElement("div");
          choices.className = "arrival-bar-choices";
          for (const candidate of distinctCandidates) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "arrival-bar-choice-btn";
            btn.textContent = candidate.label;
            btn.addEventListener("click", () => {
              options.onChooseMatch?.(entry.id, candidate.value);
            });
            choices.append(btn);
          }
          li.append(choices);
        } else if (entry.indistinguishableCount !== undefined || entry.candidates.length >= 2) {
          const matchCount = Math.max(2, entry.indistinguishableCount ?? entry.candidates.length);
          const note = document.createElement("p");
          note.className = "arrival-bar-note";
          note.dataset.arrivalIndistinguishable = "true";
          note.textContent = `${countEn(matchCount)} indistinguishable matches in this scan.`;
          li.append(note);
        }
        list.append(li);
      }
      section.append(heading, list);

      if (ambiguous.length > MAX_ARRIVAL_DISPLAY_ITEMS) {
        const more = document.createElement("p");
        more.className = "arrival-bar-more";
        more.dataset.arrivalMore = "ambiguous";
        more.textContent = `and ${countEn(ambiguous.length - MAX_ARRIVAL_DISPLAY_ITEMS)} more`;
        section.append(more);
      }
      sections.push(section);
    }

    const dropped = Math.max(0, Math.floor(state.droppedSettings ?? 0));
    if (dropped > 0) {
      const section = document.createElement("section");
      section.className = "arrival-bar-section";
      section.dataset.arrivalSection = "dropped-settings";

      const heading = document.createElement("h3");
      heading.className = "arrival-bar-section-title";
      const titleText = document.createElement("span");
      titleText.textContent = "Settings skipped";
      const count = document.createElement("span");
      count.className = "arrival-bar-count";
      count.textContent = countEn(dropped);
      heading.append(titleText, count);

      const note = document.createElement("p");
      note.className = "arrival-bar-note";
      note.textContent = dropped === 1
        ? "1 layout setting from this link is not in this version and was skipped."
        : `${countEn(dropped)} layout settings from this link are not in this version and were skipped.`;
      section.append(heading, note);
      sections.push(section);
    }

    popover.replaceChildren(...sections);
  };

  const sync = (state: ArrivalNoticeState | null): void => {
    closePopover(false);
    detailsBtn = null;
    const model = formatArrivalSummary(state);
    if (!model.visible) {
      bar.hidden = true;
      contentSlot.replaceChildren();
      popover.replaceChildren();
      lastAnnounced = "";
      return;
    }

    if (model.refusal) {
      const refusalEl = document.createElement("span");
      refusalEl.className = "arrival-bar-refusal";
      refusalEl.setAttribute("role", "alert");
      refusalEl.textContent = model.refusal;
      contentSlot.replaceChildren(refusalEl);
      popover.replaceChildren();
    } else if (!model.hasDetails) {
      // Mismatch alone is static: no disclosure button or empty popover.
      const staticWrap = document.createElement("span");
      staticWrap.className = "arrival-bar-static";
      staticWrap.append(renderParts(model.parts));
      contentSlot.replaceChildren(staticWrap);
      popover.replaceChildren();
    } else {
      const btn = document.createElement("button");
      btn.id = "arrival-bar-details-btn";
      btn.type = "button";
      btn.className = "arrival-bar-details-btn";
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-controls", popover.id);
      btn.setAttribute("aria-label", model.accessibleLabel);

      const compact = document.createElement("span");
      compact.className = "arrival-bar-compact";
      compact.textContent = model.compactLabel;

      const chevron = document.createElement("span");
      chevron.className = "arrival-bar-chevron";
      chevron.setAttribute("aria-hidden", "true");
      chevron.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${CHEVRON_DOWN_ICON}</svg>`;

      btn.append(renderParts(model.parts), compact, chevron);
      btn.addEventListener("click", () => {
        const opening = popover.hidden;
        popover.hidden = !opening;
        btn.setAttribute("aria-expanded", String(opening));
      });
      detailsBtn = btn;
      contentSlot.replaceChildren(btn);
      renderPopoverBody(state!);
    }

    bar.hidden = false;
    if (model.accessibleLabel && model.accessibleLabel !== lastAnnounced) {
      lastAnnounced = model.accessibleLabel;
      notifyStatus(model.accessibleLabel);
    }
  };

  document.addEventListener("keydown", event => {
    if (!popover.hidden && event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closePopover(true);
    }
  }, { capture: true, signal: lifetime.signal });

  document.addEventListener("pointerdown", event => {
    if (popover.hidden) return;
    const target = event.target instanceof Node ? event.target : null;
    if (!target || (!popover.contains(target) && !(detailsBtn?.contains(target)))) {
      closePopover(false);
    }
  }, { capture: true, signal: lifetime.signal });

  document.addEventListener("focusin", event => {
    if (popover.hidden) return;
    const target = event.target instanceof Node ? event.target : null;
    if (target && !popover.contains(target) && !(detailsBtn?.contains(target))) {
      closePopover(false);
    }
  }, { capture: true, signal: lifetime.signal });

  return {
    element: bar,
    sync,
    closePopover,
    dismiss,
    dispose(): void {
      closePopover(false);
      lifetime.abort();
      bar.remove();
    }
  };
}
