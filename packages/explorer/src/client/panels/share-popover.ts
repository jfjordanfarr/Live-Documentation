/**
 * Context-aware Share popover reusable from both the Local Map and World Map.
 *
 * Adapts honestly to the current surface: hosted HTTP(S) origins offer both a
 * shareable `?s=...` link and an `ld:<compressed>` view code, while standalone
 * read-only HTML exports, `file://`/`blob:` opens, SharePoint viewers, and
 * in-page local folder scans omit the broken link section completely and lead
 * with copying and pasting view codes.
 */

import { announce as defaultAnnounce } from "../announce";
import { COPIED_MS, writeClipboard as defaultWriteClipboard } from "../copy/clipboard";
import { encodeViewCode, extractCompressedFromInput, isValidCompressedSnapshot } from "../persistence/view-code";
import { CLOSE_ICON, iconButton, SHARE_ICON } from "./icon-button";

export { SHARE_ICON };

/** Inline validation message shown when the Open shared view input cannot be decoded or applied. */
export const INVALID_SHARE_INPUT_ERROR = "That isn't a valid Live Documentation view code or link.";

/** Concise one-line guidance shown beneath Copy view code when no shareable link exists. */
export const OFFLINE_VIEW_CODE_HINT = "Send this code to a colleague with a copy of this map.";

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

/** Pure presentation model derived from the current share surface and snapshot callbacks. */
export interface SharePopoverModel {
  /** Whether a hosted Share link section is rendered; false omits the section completely. */
  showShareLink: boolean;
  /** The hosted `?s=...` share link when `showShareLink` is true; null otherwise. */
  shareLink: string | null;
  /** The canonical `ld:<compressed>` view code representing the current exploration state. */
  viewCode: string;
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
  /** Returns the current compressed snapshot string (raw or already `ld:`-prefixed). */
  getSnapshotCode: () => string;
  /** Returns the current shareable URL when available, or null when the surface cannot be linked. */
  getShareLink: () => string | null;
  /** Whether the current surface is a real hosted web origin where a shareable link works. */
  isShareableLinkAvailable: () => boolean;
  /** Applies a validated compressed snapshot string to the Explorer; returns true when applied. */
  onApplyCode: (compressed: string) => boolean;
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

/**
 * Derive the exact sections, labels, hints, and placeholders for the Share popover from the current surface.
 * When `isShareableLinkAvailable` is false — or `shareLink` is empty/null — the Share link section is omitted
 * completely so the UI never offers a broken `file://` or transient viewer URL.
 */
export function buildSharePopoverModel(input: {
  snapshotCode: string;
  shareLink: string | null;
  isShareableLinkAvailable: boolean;
}): SharePopoverModel {
  const normalizedLink = input.isShareableLinkAvailable ? (input.shareLink?.trim() || null) : null;
  const showShareLink = normalizedLink !== null;
  const trimmedCode = input.snapshotCode.trim();
  const viewCode = trimmedCode ? encodeViewCode(trimmedCode) : "";
  return {
    showShareLink,
    shareLink: normalizedLink,
    viewCode,
    viewCodeLabel: showShareLink ? "View code" : "Copy view code",
    viewCodeHint: showShareLink ? null : OFFLINE_VIEW_CODE_HINT,
    openPlaceholder: showShareLink ? "Paste view code or link…" : "Paste a view code…"
  };
}

/**
 * Validate pasted text from the Open shared view input and apply it via `onApplyCode`.
 * Never throws or blanks the map on malformed input; returns an inline error message instead.
 */
export function applySharedViewInput(
  raw: string,
  onApplyCode: (compressed: string) => boolean,
  validate: (compressed: string) => boolean = isValidCompressedSnapshot
): OpenSharedViewResult {
  const compressed = extractCompressedFromInput(raw, validate);
  if (!compressed) {
    return { ok: false, error: INVALID_SHARE_INPUT_ERROR };
  }
  try {
    return onApplyCode(compressed)
      ? { ok: true, compressed }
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
  const validateCode = options.validateCode ?? isValidCompressedSnapshot;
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

  const triggerCopy = async (
    button: HTMLButtonElement,
    input: HTMLInputElement,
    value: string,
    kind: "link" | "code"
  ): Promise<void> => {
    const prevTimer = feedbackTimers.get(button);
    if (prevTimer) {
      clearTimeout(prevTimer);
      feedbackTimers.delete(button);
    }
    const noun = kind === "link" ? "share link" : "view code";
    const copied = value.length > 0 && await copyToClipboard(value);
    if (popover.hidden || !button.isConnected) return;
    if (copied) {
      button.textContent = "Copied";
      button.setAttribute("aria-label", `Copied ${noun}`);
      button.classList.add("is-copied");
      announceFeedback(`Copied ${noun}`);
    } else {
      button.textContent = "Not copied";
      button.setAttribute("aria-label", `Not copied ${noun}`);
      button.classList.remove("is-copied");
      input.focus();
      input.select();
      announceFeedback(`Could not copy ${noun}`);
    }
    const timer = setTimeout(() => {
      feedbackTimers.delete(button);
      button.textContent = "Copy";
      button.setAttribute("aria-label", `Copy ${noun}`);
      button.classList.remove("is-copied");
    }, COPIED_MS);
    feedbackTimers.set(button, timer);
  };

  const buildCopySection = (spec: {
    sectionKey: "share-link" | "view-code";
    inputId: string;
    label: string;
    value: string;
    primary: boolean;
    kind: "link" | "code";
    hint?: string | null;
  }): { section: HTMLElement; button: HTMLButtonElement } => {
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
    input.value = spec.value;
    input.spellcheck = false;
    input.addEventListener("focus", () => input.select());
    input.addEventListener("click", () => input.select());

    const noun = spec.kind === "link" ? "share link" : "view code";
    const button = document.createElement("button");
    button.type = "button";
    button.className = spec.primary ? "share-popover-btn share-popover-btn--primary" : "share-popover-btn";
    button.dataset.action = spec.kind === "link" ? "copy-link" : "copy-code";
    button.textContent = "Copy";
    button.setAttribute("aria-label", `Copy ${noun}`);
    button.addEventListener("click", () => {
      void triggerCopy(button, input, input.value, spec.kind);
    });

    row.append(input, button);
    section.append(label, row);

    if (spec.hint) {
      const hint = document.createElement("p");
      hint.className = "share-popover-hint";
      hint.textContent = spec.hint;
      section.append(hint);
    }

    return { section, button };
  };

  const renderContent = (): HTMLButtonElement => {
    clearFeedbackTimers();
    const model = buildSharePopoverModel({
      snapshotCode: options.getSnapshotCode(),
      shareLink: options.getShareLink(),
      isShareableLinkAvailable: options.isShareableLinkAvailable()
    });

    popover.dataset.surface = model.showShareLink ? "web" : "offline";

    const header = document.createElement("div");
    header.className = "share-popover-header";
    const title = document.createElement("span");
    title.className = "share-popover-title";
    title.textContent = "Share view";
    const closeButton = iconButton("Close share dialog", CLOSE_ICON);
    closeButton.className = "share-popover-close";
    closeButton.addEventListener("click", () => close(true));
    header.append(title, closeButton);

    const sections: HTMLElement[] = [header];
    let primaryCopyButton: HTMLButtonElement | null = null;

    if (model.showShareLink && model.shareLink !== null) {
      const linkSection = buildCopySection({
        sectionKey: "share-link",
        inputId: `${idPrefix}-link`,
        label: "Share link",
        value: model.shareLink,
        primary: true,
        kind: "link"
      });
      sections.push(linkSection.section);
      primaryCopyButton = linkSection.button;
    }

    const codeSection = buildCopySection({
      sectionKey: "view-code",
      inputId: `${idPrefix}-code`,
      label: model.viewCodeLabel,
      value: model.viewCode,
      primary: !model.showShareLink,
      kind: "code",
      hint: model.viewCodeHint
    });
    sections.push(codeSection.section);
    if (!primaryCopyButton) primaryCopyButton = codeSection.button;

    // Open shared view section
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
    pasteInput.placeholder = model.openPlaceholder;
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
    return primaryCopyButton;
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

  document.addEventListener("pointerdown", event => {
    if (
      !popover.hidden &&
      event.target instanceof Node &&
      !popover.contains(event.target) &&
      !anchor.contains(event.target)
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
    open,
    close,
    toggle,
    isOpen: () => !popover.hidden,
    reposition,
    dispose(): void {
      close(false);
      lifetime.abort();
      popover.remove();
      anchor.removeAttribute("aria-haspopup");
      anchor.removeAttribute("aria-expanded");
      anchor.removeAttribute("aria-controls");
    }
  };
}
