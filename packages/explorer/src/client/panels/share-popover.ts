/**
 * Context-aware Share popover reusable from both the Local Map and World Map.
 *
 * Adapts honestly to the current surface: hosted HTTP(S) origins offer both a
 * shareable `?s=...` link and an `ld:<compressed>` view code, while standalone
 * read-only HTML exports, `file://`/`blob:` opens, SharePoint viewers, and
 * in-page local folder scans omit the broken link section completely and lead
 * with copying and pasting view codes.
 *
 * Summarizes the exact outgoing link text via {@link summarizeLinkCode} before
 * every copy, separates forwarded absent names with a reversible `"Leave them out"`
 * / `"Include again"` toggle, offers `"Include how I arranged it"` (checked by
 * default), and surfaces explicit Format 4 refusal messages in Open shared view.
 */

import { announce as defaultAnnounce } from "../announce";
import { COPIED_MS, writeClipboard as defaultWriteClipboard } from "../copy/clipboard";
import { readLinkText } from "../persistence/link-format";
import { formatLinkSummary, summarizeLinkCode, type LinkSummary } from "../persistence/link-summary";
import { encodeViewCode, extractCompressedFromInput, isValidCompressedSnapshot } from "../persistence/view-code";
import { CLOSE_ICON, iconButton, SHARE_ICON } from "./icon-button";

export { SHARE_ICON };

/** Inline validation message shown when the Open shared view input is not a valid Live Documentation link. */
export const INVALID_SHARE_INPUT_ERROR = "That isn't a valid Live Documentation view code or link.";

/** Inline error shown when decoding the exact outgoing link text fails (never offers a broken link). */
export const FAILED_READBACK_ERROR = "Could not build a valid link for this view.";

/** Concise one-line guidance shown beneath Copy view code when no shareable link exists. */
export const OFFLINE_VIEW_CODE_HINT = "Send this code to a colleague with a copy of this map.";

/** Accessible description for the `"Include how I arranged it"` toggle. */
export const ARRANGE_TOGGLE_HELP =
  "Includes popped folders, descriptions, connections, and layout settings. Off shares only the question and starting view.";

/** Axis-aligned rectangle matching `DOMRectReadOnly` for viewport-clamped placement calculations. */
export interface RectLike {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Width and height pair used for viewport-clamped placement calculations. */
export interface SizeLike {
  width: number;
  height: number;
}

/** Computed fixed-position geometry for the Share popover after clamping to the viewport. */
export interface PopoverPlacement {
  left: number;
  top: number;
  maxHeight: number;
  side: "below" | "above";
}

/** Options passed to `getShareValues` when regenerating the outgoing link and view code. */
export interface ShareRequestOptions {
  /** True to include Format 4 `look` (arrangement, popped shells, layout settings); false omits all `look`. */
  includeLook: boolean;
  /** True when the sender clicked `"Leave them out"` to drop forwarded names missing from this scan. */
  omitAbsent: boolean;
}

/** Both copy fields use a single snapshot. Only a hosted page supplies a link. */
export interface ShareValues {
  snapshotCode: string;
  /** What the code says after itself, as an address would: where one stands in the scene. */
  beyond?: string;
  shareLink: string | null;
  /** Distinct link spellings from an incoming link that are absent on this scan (never echoed as raw text). */
  absentNames?: readonly string[];
}

/** Which sections and copy values to show on this surface. */
export interface SharePopoverModel {
  /** Whether a hosted Share link section is rendered; false omits the section completely. */
  showShareLink: boolean;
  /** The hosted `?s=...` share link when `showShareLink` is true; null otherwise. */
  shareLink: string | null;
  /** The canonical `ld:<compressed>` view code representing the current exploration state. */
  viewCode: string;
  /** Decoded summary of the exact outgoing code, or null when readback failed. */
  summary: LinkSummary | null;
  /** Human summary line decoded from the exact outgoing code, or null when readback failed. */
  summaryLine: string | null;
  /** Section heading for the view code input (`"View code"` on hosted web; `"Copy view code"` when linkless). */
  viewCodeLabel: string;
  /** Concise offline guidance when no shareable link is available; null when hosted link is shown. */
  viewCodeHint: string | null;
  /** Placeholder text for the Open shared view paste input. */
  openPlaceholder: string;
}

/** Result of parsing, validating, and applying a pasted view code or link. */
export type OpenSharedViewResult =
  | { ok: true; compressed: string }
  | { ok: false; error: string };

/** Configuration for {@link createSharePopover}. */
export interface SharePopoverOptions {
  /** Produces the outgoing link & code for the requested arrangement and missing-name flags. */
  getShareValues: (request: ShareRequestOptions) => ShareValues;
  /** Applies a validated compressed snapshot string to the Explorer, with the text it was found in; returns true when applied. */
  onApplyCode: (compressed: string, raw: string) => boolean;
  /** Reapply the viewer's own display settings while keeping the shared question open. */
  onUseOwnSettings: () => void;
  /** Optional predicate validating extracted compressed snapshots; defaults to {@link isValidCompressedSnapshot}. */
  validateCode?: (compressed: string) => boolean;
  /** Trigger element the popover anchors to and returns focus to when dismissed by Escape. */
  anchor: HTMLElement;
  /** Host element into which the popover is appended; defaults to `document.body`. */
  container?: HTMLElement;
  /** Optional clipboard writer override for testing; defaults to {@link defaultWriteClipboard}. */
  writeClipboard?: (text: string) => Promise<boolean>;
  /** Optional status announcer override for testing; defaults to {@link defaultAnnounce}. */
  announce?: (words: string) => void;
  /** Optional callback fired whenever the popover closes. */
  onClose?: () => void;
}

/** Handle returned by {@link createSharePopover}. */
export interface SharePopover {
  /** Refresh the quiet cue on the trigger whenever the displayed or saved choices change. */
  setSharedSettings(changes: readonly string[]): void;
  /** The dialog root element mounted in the DOM. */
  readonly element: HTMLElement;
  /** Open the popover with fresh link/code values and viewport-clamped placement. */
  open(): void;
  /** Close the popover; restores focus to `anchor` when `returnFocus` is true (or omitted while focus is inside). */
  close(returnFocus?: boolean): void;
  /** Toggle open/closed state. */
  toggle(): void;
  /** Whether the popover is currently open. */
  isOpen(): boolean;
  /** Recompute and apply viewport-clamped coordinates relative to `anchor`. */
  reposition(): void;
  /** Tear down all timers, event listeners, ARIA attributes, and DOM nodes. */
  dispose(): void;
}

/** Lead with the portable view code whenever the page cannot offer a link; verify readback on the exact code. */
export function buildSharePopoverModel(input: ShareValues): SharePopoverModel {
  const normalizedLink = input.shareLink?.trim() || null;
  const showShareLink = normalizedLink !== null;
  const trimmedCode = input.snapshotCode.trim();
  const viewCode = trimmedCode ? encodeViewCode(trimmedCode) : "";
  const summary = viewCode
    ? summarizeLinkCode(viewCode, input.absentNames?.length ? { absent: input.absentNames } : undefined)
    : null;
  return {
    showShareLink,
    shareLink: summary ? normalizedLink : null,
    viewCode: summary ? viewCode + (input.beyond ? `&${input.beyond}` : "") : "",
    summary,
    summaryLine: summary ? formatLinkSummary(summary) : null,
    viewCodeLabel: showShareLink ? "View code" : "Copy view code",
    viewCodeHint: showShareLink ? null : OFFLINE_VIEW_CODE_HINT,
    openPlaceholder: showShareLink ? "Paste view code or link…" : "Paste a view code…"
  };
}

/**
 * Validate pasted text from the Open shared view input and apply it via `onApplyCode`.
 * Distinguishes unsupported link versions / oversized / malformed Format 4 codes (returning the exact one-line
 * refusal without echoing untrusted input) from non-link text. Never throws or blanks the map.
 */
export function applySharedViewInput(
  raw: string,
  onApplyCode: (compressed: string, raw: string) => boolean,
  validate?: (compressed: string) => boolean
): OpenSharedViewResult {
  const candidate = extractCompressedFromInput(raw, () => true);
  if (!candidate) {
    return { ok: false, error: INVALID_SHARE_INPUT_ERROR };
  }
  const reading = readLinkText(candidate);
  if (!reading.ok) {
    return {
      ok: false,
      error: reading.why === "not a link" ? INVALID_SHARE_INPUT_ERROR : reading.line
    };
  }
  const check = validate ?? isValidCompressedSnapshot;
  if (!check(candidate)) {
    return { ok: false, error: INVALID_SHARE_INPUT_ERROR };
  }
  try {
    return onApplyCode(candidate, raw)
      ? { ok: true, compressed: candidate }
      : { ok: false, error: INVALID_SHARE_INPUT_ERROR };
  } catch {
    return { ok: false, error: INVALID_SHARE_INPUT_ERROR };
  }
}

/**
 * Clamp fixed-position popover coordinates so the dialog stays fully inside the viewport at any screen size
 * (desktop `1280×720` and narrow mobile `390×844`), flipping above `anchor` when space below is insufficient.
 */
export function clampSharePopoverPosition(
  anchor: RectLike,
  popover: SizeLike,
  viewport: SizeLike,
  margin = 8,
  gap = 8
): PopoverPlacement {
  const maxHeight = Math.max(160, Math.floor(viewport.height - margin * 2));
  const effectiveHeight = Math.min(popover.height, maxHeight);
  const effectiveWidth = Math.min(popover.width, Math.max(0, viewport.width - margin * 2));

  const anchorCenterX = (anchor.left + anchor.right) / 2;
  const idealLeft = anchorCenterX >= viewport.width / 2
    ? anchor.right - effectiveWidth
    : anchor.left;
  const maxLeft = Math.max(margin, viewport.width - effectiveWidth - margin);
  const left = Math.round(Math.max(margin, Math.min(idealLeft, maxLeft)));

  const spaceBelow = viewport.height - anchor.bottom - gap - margin;
  const spaceAbove = anchor.top - gap - margin;
  const placeAbove = spaceBelow < effectiveHeight && spaceAbove >= spaceBelow;
  const side: "below" | "above" = placeAbove ? "above" : "below";
  const idealTop = placeAbove
    ? anchor.top - effectiveHeight - gap
    : anchor.bottom + gap;
  const maxTop = Math.max(margin, viewport.height - effectiveHeight - margin);
  const top = Math.round(Math.max(margin, Math.min(idealTop, maxTop)));

  return { left, top, maxHeight, side };
}

let nextPopoverId = 1;

/**
 * Create a themed, keyboard-accessible Share popover anchored to `options.anchor`.
 * Reusable from both Local Map and World Map toolbars; callers toggle it from their Share button click handler.
 */
export function createSharePopover(options: SharePopoverOptions): SharePopover {
  const { anchor } = options;
  const host = options.container ?? document.body;
  const copyToClipboard = options.writeClipboard ?? defaultWriteClipboard;
  const notifyStatus = options.announce ?? defaultAnnounce;
  const validateCode = options.validateCode;
  const idPrefix = `share-popover-${nextPopoverId++}`;

  const lifetime = new AbortController();
  const feedbackTimers = new Map<HTMLButtonElement, ReturnType<typeof setTimeout>>();

  const popover = document.createElement("div");
  popover.id = idPrefix;
  popover.className = "share-popover";
  popover.setAttribute("role", "dialog");
  popover.setAttribute("aria-label", "Share view");
  popover.hidden = true;
  host.append(popover);

  anchor.setAttribute("aria-haspopup", "dialog");
  anchor.setAttribute("aria-expanded", "false");
  anchor.setAttribute("aria-controls", popover.id);

  const plainTitle = anchor.title;
  // A focusable trigger needs its description while the dialog is closed and its contents are being rebuilt.
  const sharedHelp = document.createElement("span");
  sharedHelp.id = `${idPrefix}-display-help`;
  sharedHelp.hidden = true;
  host.append(sharedHelp);
  const list = new Intl.ListFormat("en");
  let sharedSettings = "";
  const setSharedSettings = (changes: readonly string[]): void => {
    const next = list.format(changes);
    if (next === sharedSettings) return;
    sharedSettings = next;
    anchor.classList.toggle("has-shared-settings", !!sharedSettings);
    if (sharedSettings) {
      const description = `Using shared ${sharedSettings}. Open to use your own settings.`;
      anchor.title = `${plainTitle} · ${description}`;
      sharedHelp.textContent = description;
      anchor.setAttribute("aria-describedby", sharedHelp.id);
    } else {
      anchor.title = plainTitle;
      anchor.removeAttribute("aria-describedby");
    }
  };

  // Fallback polite status span for standalone mounts where `#page-status` is absent.
  const fallbackLive = document.createElement("span");
  fallbackLive.className = "share-popover-live";
  fallbackLive.setAttribute("role", "status");
  fallbackLive.setAttribute("aria-live", "polite");
  fallbackLive.setAttribute("aria-atomic", "true");
  let fallbackLiveTimer: ReturnType<typeof setTimeout> | null = null;

  const announceFeedback = (words: string): void => {
    notifyStatus(words);
    if (!document.getElementById("page-status")) {
      if (fallbackLiveTimer) clearTimeout(fallbackLiveTimer);
      fallbackLive.textContent = "";
      fallbackLiveTimer = setTimeout(() => {
        fallbackLiveTimer = null;
        fallbackLive.textContent = words;
      }, 50);
    }
  };

  const clearFeedbackTimers = (): void => {
    for (const timer of feedbackTimers.values()) clearTimeout(timer);
    feedbackTimers.clear();
    if (fallbackLiveTimer) {
      clearTimeout(fallbackLiveTimer);
      fallbackLiveTimer = null;
    }
  };

  const buildCopySection = (spec: {
    sectionKey: "share-link" | "view-code";
    inputId: string;
    label: string;
    value: string;
    enabled: boolean;
    primary: boolean;
    kind: "link" | "code";
    hint?: string | null;
  }) => {
    const section = document.createElement("div");
    section.className = "share-popover-section";
    section.dataset.section = spec.sectionKey;

    const label = document.createElement("label");
    label.className = "share-popover-label";
    label.htmlFor = spec.inputId;
    label.textContent = spec.label;

    const row = document.createElement("div");
    row.className = "share-popover-row";

    const input = document.createElement("input");
    input.type = "text";
    input.id = spec.inputId;
    input.className = "share-popover-input share-popover-input--code";
    input.readOnly = true;
    input.spellcheck = false;
    input.addEventListener("focus", () => input.select());
    input.addEventListener("click", () => input.select());

    const noun = spec.kind === "link" ? "share link" : "view code";
    const button = document.createElement("button");
    button.type = "button";
    button.className = spec.primary ? "share-popover-btn share-popover-btn--primary" : "share-popover-btn";
    button.dataset.action = spec.kind === "link" ? "copy-link" : "copy-code";
    const reset = (): void => {
      feedbackTimers.delete(button);
      button.textContent = "Copy";
      button.setAttribute("aria-label", `Copy ${noun}`);
      button.classList.remove("is-copied");
    };
    const setValue = (value: string, enabled: boolean): void => {
      input.value = enabled ? value : "";
      button.disabled = !enabled || value.length === 0;
      reset();
    };
    setValue(spec.value, spec.enabled);
    const triggerCopy = async (): Promise<void> => {
      clearTimeout(feedbackTimers.get(button));
      const value = input.value;
      const copied = !button.disabled && value.length > 0 && await copyToClipboard(value);
      // Toggling arrangement or missing names may have replaced both values while copying.
      if (popover.hidden || !button.isConnected || input.value !== value) return;
      button.textContent = copied ? "Copied" : "Not copied";
      button.setAttribute("aria-label", `${button.textContent} ${noun}`);
      button.classList.toggle("is-copied", copied);
      if (!copied) {
        input.focus();
        input.select();
      }
      announceFeedback(copied ? `Copied ${noun}` : `Could not copy ${noun}`);
      feedbackTimers.set(button, setTimeout(reset, COPIED_MS));
    };
    button.addEventListener("click", () => { void triggerCopy(); });

    row.append(input, button);
    section.append(label, row);

    if (spec.hint) {
      const hint = document.createElement("p");
      hint.className = "share-popover-hint";
      hint.textContent = spec.hint;
      section.append(hint);
    }

    return { section, button, setValue };
  };

  const renderContent = (): HTMLButtonElement => {
    clearFeedbackTimers();
    let includeLook = true;
    let omitAbsent = false;

    const initialRaw = options.getShareValues({ includeLook, omitAbsent });
    const initialModel = buildSharePopoverModel(initialRaw);
    const initialAbsentCount = initialModel.summary?.absentCount ?? initialRaw.absentNames?.length ?? 0;

    popover.dataset.surface = initialModel.showShareLink ? "web" : "offline";

    // Header: Title and Close alone on top (WAVE2B2-ASTRA.md §Share).
    const header = document.createElement("div");
    header.className = "share-popover-header";
    const title = document.createElement("span");
    title.className = "share-popover-title";
    title.textContent = "Share view";
    const closeButton = iconButton("Close share dialog", CLOSE_ICON);
    closeButton.className = "share-popover-close";
    closeButton.addEventListener("click", () => close(true));
    header.append(title, closeButton);

    // Live decoded summary strip
    const summaryEl = document.createElement("p");
    summaryEl.id = "share-popover-summary";
    summaryEl.className = "share-popover-summary";
    summaryEl.setAttribute("aria-live", "polite");

    const readbackErrorEl = document.createElement("p");
    readbackErrorEl.className = "share-popover-build-error";
    readbackErrorEl.setAttribute("role", "alert");
    readbackErrorEl.hidden = true;

    // Separate missing-names row (kept in place after clicking Leave them out so Include again stays reachable)
    const absentRow = document.createElement("div");
    absentRow.id = "share-popover-absent";
    absentRow.className = "share-popover-absent";
    absentRow.hidden = initialAbsentCount === 0;
    const absentText = document.createElement("span");
    absentText.className = "share-popover-absent-text";
    const absentToggleBtn = document.createElement("button");
    absentToggleBtn.type = "button";
    absentToggleBtn.className = "share-popover-absent-btn";
    absentToggleBtn.dataset.action = "toggle-absent";
    absentRow.append(absentText, absentToggleBtn);

    // Include how I arranged it toggle (starts checked on each opening; aria-describedby replaces aria-description)
    const arrangeWrap = document.createElement("div");
    arrangeWrap.className = "share-popover-arrange";
    const arrangeHelp = document.createElement("span");
    arrangeHelp.id = `${idPrefix}-arrange-help`;
    arrangeHelp.className = "share-popover-live";
    arrangeHelp.textContent = ARRANGE_TOGGLE_HELP;
    const settingsLabel = document.createElement("label");
    settingsLabel.className = "share-popover-settings";
    settingsLabel.title = ARRANGE_TOGGLE_HELP;
    const includeArrange = document.createElement("input");
    includeArrange.type = "checkbox";
    includeArrange.checked = true;
    includeArrange.setAttribute("aria-describedby", arrangeHelp.id);
    settingsLabel.append(includeArrange, "Include how I arranged it");
    arrangeWrap.append(settingsLabel, arrangeHelp);

    const sections: HTMLElement[] = [header];
    if (sharedSettings) {
      const settingsRow = document.createElement("div");
      settingsRow.className = "share-popover-restore";
      const explanation = document.createElement("span");
      explanation.id = `${idPrefix}-shared-settings`;
      explanation.textContent = `Using shared ${sharedSettings}`;
      const restore = document.createElement("button");
      restore.type = "button";
      restore.className = "share-popover-restore-btn";
      restore.textContent = "Use my settings";
      restore.setAttribute("aria-describedby", explanation.id);
      restore.addEventListener("click", () => {
        close(true);
        options.onUseOwnSettings();
        announceFeedback("Using your display settings");
      });
      settingsRow.append(explanation, restore);
      sections.push(settingsRow);
    }
    sections.push(summaryEl, readbackErrorEl, absentRow, arrangeWrap);

    const linkSection = initialModel.showShareLink ? buildCopySection({
      sectionKey: "share-link",
      inputId: `${idPrefix}-link`,
      label: "Share link",
      value: initialModel.shareLink ?? "",
      enabled: initialModel.summary !== null,
      primary: true,
      kind: "link"
    }) : null;
    if (linkSection) sections.push(linkSection.section);

    const codeSection = buildCopySection({
      sectionKey: "view-code",
      inputId: `${idPrefix}-code`,
      label: initialModel.viewCodeLabel,
      value: initialModel.viewCode,
      enabled: initialModel.summary !== null,
      primary: !initialModel.showShareLink,
      kind: "code",
      hint: initialModel.viewCodeHint
    });
    sections.push(codeSection.section);

    const applyModel = (model: SharePopoverModel): void => {
      const valid = model.summary !== null;
      if (valid && model.summaryLine) {
        summaryEl.textContent = model.summaryLine;
        summaryEl.hidden = false;
        readbackErrorEl.hidden = true;
        readbackErrorEl.textContent = "";
      } else {
        summaryEl.textContent = "";
        summaryEl.hidden = true;
        readbackErrorEl.textContent = FAILED_READBACK_ERROR;
        readbackErrorEl.hidden = false;
      }

      if (initialAbsentCount > 0) {
        absentRow.hidden = false;
        if (omitAbsent) {
          absentText.textContent = `${initialAbsentCount} missing ${initialAbsentCount === 1 ? "name" : "names"} left out`;
          absentToggleBtn.textContent = "Include again";
          absentToggleBtn.setAttribute("aria-label", `Include ${initialAbsentCount} missing ${initialAbsentCount === 1 ? "name" : "names"} again`);
        } else {
          const shownCount = model.summary?.absentCount ?? initialAbsentCount;
          absentText.textContent = `${shownCount} ${shownCount === 1 ? "name" : "names"} missing here`;
          absentToggleBtn.textContent = "Leave them out";
          absentToggleBtn.setAttribute("aria-label", `Leave ${shownCount} missing ${shownCount === 1 ? "name" : "names"} out`);
        }
      } else {
        absentRow.hidden = true;
      }

      if (linkSection) linkSection.setValue(model.shareLink ?? "", valid);
      codeSection.setValue(model.viewCode, valid);
    };

    const refresh = (): void => {
      clearFeedbackTimers();
      const raw = options.getShareValues({ includeLook, omitAbsent });
      const updated = buildSharePopoverModel(raw);
      applyModel(updated);
      reposition();
    };

    applyModel(initialModel);

    includeArrange.addEventListener("change", () => {
      includeLook = includeArrange.checked;
      refresh();
    });

    absentToggleBtn.addEventListener("click", () => {
      omitAbsent = !omitAbsent;
      refresh();
      announceFeedback(omitAbsent ? "Left missing names out of share link" : "Included missing names in share link");
    });

    // Open shared view section (preserved cleanly across toggle refreshes)
    const openSection = document.createElement("form");
    openSection.className = "share-popover-section share-popover-section--open";
    openSection.dataset.section = "open-shared";
    openSection.noValidate = true;

    const openLabel = document.createElement("label");
    openLabel.className = "share-popover-label";
    openLabel.htmlFor = `${idPrefix}-open`;
    openLabel.textContent = "Open shared view";

    const openRow = document.createElement("div");
    openRow.className = "share-popover-row";

    const pasteInput = document.createElement("input");
    pasteInput.type = "text";
    pasteInput.id = `${idPrefix}-open`;
    pasteInput.className = "share-popover-input";
    pasteInput.placeholder = initialModel.openPlaceholder;
    pasteInput.autocomplete = "off";
    pasteInput.spellcheck = false;

    const openButton = document.createElement("button");
    openButton.type = "submit";
    openButton.className = "share-popover-btn share-popover-btn--open";
    openButton.dataset.action = "open-code";
    openButton.textContent = "Open";

    const errorEl = document.createElement("p");
    errorEl.id = `${idPrefix}-error`;
    errorEl.className = "share-popover-error";
    errorEl.setAttribute("role", "alert");
    errorEl.hidden = true;

    const clearError = (): void => {
      if (errorEl.hidden) return;
      errorEl.hidden = true;
      errorEl.textContent = "";
      pasteInput.removeAttribute("aria-invalid");
      pasteInput.removeAttribute("aria-describedby");
    };

    pasteInput.addEventListener("input", clearError);

    openSection.addEventListener("submit", event => {
      event.preventDefault();
      const result = applySharedViewInput(pasteInput.value, options.onApplyCode, validateCode);
      if (result.ok) {
        clearError();
        pasteInput.value = "";
        announceFeedback("Opened shared view");
        close(false);
        return;
      }
      errorEl.textContent = result.error;
      errorEl.hidden = false;
      pasteInput.setAttribute("aria-invalid", "true");
      pasteInput.setAttribute("aria-describedby", errorEl.id);
      pasteInput.focus();
      reposition();
    });

    openRow.append(pasteInput, openButton);
    openSection.append(openLabel, openRow, errorEl);
    sections.push(openSection, fallbackLive);

    popover.replaceChildren(...sections);
    const primary = linkSection ? linkSection.button : codeSection.button;
    return primary.disabled ? closeButton : primary;
  };

  const reposition = (): void => {
    if (popover.hidden) return;
    popover.style.left = "0px";
    popover.style.top = "0px";
    popover.style.maxHeight = "";
    const anchorRect = anchor.getBoundingClientRect();
    const box = popover.getBoundingClientRect();
    const placement = clampSharePopoverPosition(
      anchorRect,
      { width: box.width, height: box.height },
      { width: window.innerWidth, height: window.innerHeight }
    );
    popover.style.left = `${placement.left}px`;
    popover.style.top = `${placement.top}px`;
    popover.style.maxHeight = `${placement.maxHeight}px`;
    popover.dataset.side = placement.side;
  };

  const close = (returnFocus?: boolean): void => {
    if (popover.hidden) return;
    const heldFocus = popover.contains(document.activeElement);
    clearFeedbackTimers();
    popover.hidden = true;
    anchor.setAttribute("aria-expanded", "false");
    const shouldRestoreFocus = returnFocus ?? heldFocus;
    if (shouldRestoreFocus && anchor.isConnected) {
      anchor.focus({ preventScroll: true });
    }
    options.onClose?.();
  };

  const open = (): void => {
    const primaryButton = renderContent();
    popover.hidden = false;
    anchor.setAttribute("aria-expanded", "true");
    reposition();
    primaryButton.focus({ preventScroll: true });
  };

  const toggle = (): void => {
    if (popover.hidden) open();
    else close(true);
  };

  document.addEventListener("keydown", event => {
    if (!popover.hidden && event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  }, { capture: true, signal: lifetime.signal });

  let pointerDownOnAnchor = false;

  document.addEventListener("pointerdown", event => {
    const onAnchor = event.target instanceof Node && anchor.contains(event.target);
    pointerDownOnAnchor = onAnchor;
    if (
      !popover.hidden &&
      event.target instanceof Node &&
      !popover.contains(event.target) &&
      !onAnchor
    ) {
      close(false);
    }
  }, { capture: true, signal: lifetime.signal });

  document.addEventListener("pointerup", () => {
    pointerDownOnAnchor = false;
  }, { capture: true, signal: lifetime.signal });

  document.addEventListener("focusin", event => {
    if (
      !popover.hidden &&
      event.target instanceof Node &&
      !popover.contains(event.target) &&
      !(pointerDownOnAnchor && anchor.contains(event.target))
    ) {
      close(false);
    }
  }, { capture: true, signal: lifetime.signal });

  window.addEventListener("resize", () => {
    if (!popover.hidden) reposition();
  }, { signal: lifetime.signal });

  window.addEventListener("popstate", () => close(false), { signal: lifetime.signal });

  return {
    element: popover,
    setSharedSettings,
    open,
    close,
    toggle,
    isOpen: () => !popover.hidden,
    reposition,
    dispose(): void {
      close(false);
      setSharedSettings([]);
      sharedHelp.remove();
      lifetime.abort();
      popover.remove();
      anchor.removeAttribute("aria-haspopup");
      anchor.removeAttribute("aria-expanded");
      anchor.removeAttribute("aria-controls");
    }
  };
}
