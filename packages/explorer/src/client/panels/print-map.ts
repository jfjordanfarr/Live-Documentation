/** Offer the same 2D map sheets through the Explorer button and the browser's Print menu. */
import { renderLocalPrintSheets } from "../views/localView/print-sheets";
import { iconButton } from "./icon-button";

/** Non-blocking next step after measuring the current 2D map's printable sheets. */
export type PrintPromptAction =
  | { kind: "print" }
  | { kind: "notice"; message: string }
  | { kind: "confirm"; count: number; message: string; confirmLabel: string };

/** Decide whether clicking Print opens print preview directly, explains why nothing prints, or asks before many sheets. */
export function planPrintAction(sheets: { pages: readonly unknown[]; message?: string }): PrintPromptAction {
  if (sheets.pages.length === 0) {
    return { kind: "notice", message: sheets.message?.trim() || "Nothing on the map to print." };
  }
  if (sheets.pages.length === 1) {
    return { kind: "print" };
  }
  return {
    kind: "confirm",
    count: sheets.pages.length,
    message: `The visible map fills ${sheets.pages.length} sheets.`,
    confirmLabel: `Print ${sheets.pages.length} sheets`
  };
}

/** Capture the drawing while its screen geometry is intact, then leave the Explorer untouched behind the dialog. */
export function installMapPrinting(share: HTMLButtonElement, signal: AbortSignal): void {
  const button = iconButton("Print visible map", '<path d="M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6zM17 11.5h1"/>');
  button.id = "print-map-btn";
  button.title = "Print visible map. Fit the map first to include everything.";
  share.after(button);

  const host = document.createElement("section");
  host.id = "map-print";
  let requested: ReturnType<typeof renderLocalPrintSheets> | undefined;
  let activeNotice: HTMLElement | null = null;
  let noticeAbort: AbortController | null = null;

  const dismissNotice = (restoreFocus = false): void => {
    noticeAbort?.abort();
    noticeAbort = null;
    if (activeNotice) {
      activeNotice.remove();
      activeNotice = null;
    }
    button.removeAttribute("aria-expanded");
    if (restoreFocus) button.focus({ preventScroll: true });
  };

  const triggerPrint = (sheets: ReturnType<typeof renderLocalPrintSheets>): void => {
    dismissNotice(false);
    requested = sheets;
    try {
      window.print();
    } finally {
      requested = undefined;
    }
  };

  const positionNotice = (popover: HTMLElement): void => {
    const margin = 10;
    const anchor = button.getBoundingClientRect();
    const width = Math.min(300, Math.max(180, window.innerWidth - margin * 2));
    popover.style.width = `${width}px`;
    const rect = popover.getBoundingClientRect();
    const left = Math.max(margin, Math.min(anchor.right - rect.width, window.innerWidth - rect.width - margin));
    const top = Math.max(margin, Math.min(anchor.bottom + 6, window.innerHeight - rect.height - margin));
    popover.style.left = `${Math.round(left)}px`;
    popover.style.top = `${Math.round(top)}px`;
  };

  const showInlinePopover = (
    plan: Exclude<PrintPromptAction, { kind: "print" }>,
    sheets: ReturnType<typeof renderLocalPrintSheets>
  ): void => {
    dismissNotice(false);
    const popover = document.createElement("div");
    popover.id = "print-map-notice";
    popover.className = "print-map-notice";
    if (plan.kind === "confirm") {
      popover.setAttribute("role", "dialog");
      popover.setAttribute("aria-label", "Print multiple sheets");
    } else {
      popover.setAttribute("role", "status");
      popover.setAttribute("aria-live", "polite");
    }
    // Style through CSSOM with the active theme tokens so it needs no separate stylesheet rule or inline style attribute.
    popover.style.position = "fixed";
    popover.style.zIndex = "260";
    popover.style.padding = "12px 14px";
    popover.style.borderRadius = "8px";
    popover.style.background = "var(--ground-card)";
    popover.style.color = "var(--text-normal)";
    popover.style.border = "1px solid var(--line-border)";
    popover.style.boxShadow = "0 12px 32px rgba(var(--ground-shade-rgb), 0.42)";
    popover.style.display = "flex";
    popover.style.flexDirection = "column";
    popover.style.gap = "10px";
    popover.style.fontSize = "13px";
    popover.style.lineHeight = "1.4";

    const copy = document.createElement("p");
    copy.className = "print-map-notice__message";
    copy.textContent = plan.message;
    copy.style.margin = "0";

    const actions = document.createElement("div");
    actions.className = "print-map-notice__actions";
    actions.style.display = "flex";
    actions.style.justifyContent = "flex-end";
    actions.style.gap = "8px";

    let focusTarget: HTMLButtonElement;
    if (plan.kind === "confirm") {
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "action-btn ghost";
      cancelBtn.textContent = "Cancel";
      cancelBtn.addEventListener("click", () => dismissNotice(true));

      const confirmBtn = document.createElement("button");
      confirmBtn.type = "button";
      confirmBtn.className = "action-btn primary";
      confirmBtn.textContent = plan.confirmLabel;
      confirmBtn.addEventListener("click", () => triggerPrint(sheets));

      actions.append(cancelBtn, confirmBtn);
      focusTarget = confirmBtn;
    } else {
      const dismissBtn = document.createElement("button");
      dismissBtn.type = "button";
      dismissBtn.className = "action-btn ghost";
      dismissBtn.textContent = "Dismiss";
      dismissBtn.addEventListener("click", () => dismissNotice(true));

      actions.append(dismissBtn);
      focusTarget = dismissBtn;
    }

    popover.append(copy, actions);
    document.body.append(popover);
    activeNotice = popover;
    button.setAttribute("aria-expanded", "true");
    positionNotice(popover);
    focusTarget.focus({ preventScroll: true });

    const localAbort = new AbortController();
    noticeAbort = localAbort;
    const localSignal = localAbort.signal;
    window.addEventListener("resize", () => positionNotice(popover), { signal: localSignal });
    document.addEventListener("pointerdown", event => {
      if (!(event.target instanceof Node) || (!popover.contains(event.target) && !button.contains(event.target))) {
        dismissNotice(false);
      }
    }, { signal: localSignal });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        dismissNotice(true);
      }
    }, { capture: true, signal: localSignal });
  };

  button.addEventListener("click", () => {
    if (activeNotice) {
      dismissNotice(true);
      return;
    }
    const sheets = renderLocalPrintSheets();
    const plan = planPrintAction(sheets);
    if (plan.kind === "print") {
      triggerPrint(sheets);
      return;
    }
    showInlinePopover(plan, sheets);
  }, { signal });

  window.addEventListener("beforeprint", () => {
    dismissNotice(false);
    if (!document.querySelector("#view-map.active")) return;
    const { pages, message } = requested ?? renderLocalPrintSheets();
    host.replaceChildren();
    for (const page of pages) {
      const sheet = document.createElement("div");
      sheet.append(page);
      host.append(sheet);
    }
    // A menu command cannot be cancelled by the page. Explain an empty result in the preview itself.
    if (!pages.length) host.textContent = message ?? "";
    document.body.append(host);
  }, { signal });
  const clear = (): void => {
    host.remove();
    host.replaceChildren();
  };
  window.addEventListener("afterprint", clear, { signal });
  signal.addEventListener("abort", () => {
    dismissNotice(false);
    clear();
    button.remove();
  }, { once: true });
}
