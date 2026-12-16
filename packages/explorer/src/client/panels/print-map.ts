/** Offer the same 2D map sheets through the Explorer button and the browser's Print menu. */
import { renderLocalPrintSheets } from "../views/localView/print-sheets";
import { iconButton } from "./icon-button";

/** Print mode offered when a stationary two-row comparison is mounted on the 2D map. */
export type PrintCompareMode = "facing" | "visible";

/** Row labels read from the live `.row-comparison` control group on the 2D map. */
export interface ActiveComparisonLabels {
  rows: readonly [string, string];
  activeRow: string;
}

/** Non-blocking next step after measuring the current 2D map's printable sheets. */
export type PrintPromptAction =
  | { kind: "print" }
  | { kind: "notice"; message: string }
  | { kind: "confirm"; count: number; message: string; confirmLabel: string };

/** Returns the exact radio option labels for printing while a row comparison is mounted. */
export function comparisonPrintOptions(labels: ActiveComparisonLabels): readonly { mode: PrintCompareMode; label: string }[] {
  return [
    { mode: "facing", label: `Facing sheets \u00b7 ${labels.rows[0]} + ${labels.rows[1]}` },
    { mode: "visible", label: `Visible answer \u00b7 ${labels.activeRow}` }
  ];
}

/** Reads the active row comparison labels from the live 2D map DOM, or `null` when none is mounted. */
export function readActiveComparisonLabels(root: ParentNode = document): ActiveComparisonLabels | null {
  const view = root.querySelector("#view-map.active");
  if (!view || !view.querySelector("#map-viewport[data-comparing]")) return null;
  const buttons = Array.from(view.querySelectorAll<HTMLButtonElement>(".row-comparison button[aria-pressed]"));
  if (buttons.length < 2) return null;
  const rowA = buttons[0].textContent?.trim() ?? "";
  const rowB = buttons[1].textContent?.trim() ?? "";
  if (!rowA || !rowB) return null;
  const activeRow = buttons[1].getAttribute("aria-pressed") === "true" ? rowB : rowA;
  return { rows: [rowA, rowB], activeRow };
}

/** Computes clamped border-box width and fixed coordinates for `#print-map-notice` inside the viewport. */
export function clampPrintNoticePosition(
  anchor: { right: number; bottom: number },
  measured: { width: number; height: number },
  viewport: { width: number; height: number },
  margin = 10
): { width: number; left: number; top: number } {
  const maxWidth = Math.max(180, viewport.width - margin * 2);
  const width = Math.min(300, maxWidth);
  const boxWidth = Math.min(measured.width > 0 ? measured.width : width, maxWidth);
  const left = Math.max(margin, Math.min(anchor.right - boxWidth, viewport.width - boxWidth - margin));
  const top = Math.max(margin, Math.min(anchor.bottom + 6, viewport.height - measured.height - margin));
  return { width, left: Math.round(left), top: Math.round(top) };
}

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
  let lastPairKey: string | null = null;
  let selectedCompareMode: PrintCompareMode = "facing";

  const syncComparePair = (labels: ActiveComparisonLabels | null): PrintCompareMode => {
    const key = labels ? `${labels.rows[0]}\u0000${labels.rows[1]}` : null;
    if (key !== lastPairKey) {
      lastPairKey = key;
      selectedCompareMode = "facing";
    }
    return selectedCompareMode;
  };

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
    const initialWidth = Math.min(300, Math.max(180, window.innerWidth - margin * 2));
    popover.style.boxSizing = "border-box";
    popover.style.maxWidth = `calc(100vw - ${margin * 2}px)`;
    popover.style.width = `${initialWidth}px`;
    const rect = popover.getBoundingClientRect();
    const placed = clampPrintNoticePosition(
      anchor,
      { width: rect.width, height: rect.height },
      { width: window.innerWidth, height: window.innerHeight },
      margin
    );
    popover.style.width = `${placed.width}px`;
    popover.style.left = `${placed.left}px`;
    popover.style.top = `${placed.top}px`;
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
    popover.style.boxSizing = "border-box";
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
    let pointerDownOnButton = false;
    window.addEventListener("resize", () => positionNotice(popover), { signal: localSignal });
    document.addEventListener("pointerdown", event => {
      const onButton = event.target instanceof Node && button.contains(event.target);
      pointerDownOnButton = onButton;
      if (!(event.target instanceof Node) || (!popover.contains(event.target) && !onButton)) {
        dismissNotice(false);
      }
    }, { capture: true, signal: localSignal });
    document.addEventListener("pointerup", () => { pointerDownOnButton = false; }, { capture: true, signal: localSignal });
    document.addEventListener("focusin", event => {
      if (event.target instanceof Node && !popover.contains(event.target) && !(pointerDownOnButton && button.contains(event.target))) {
        dismissNotice(false);
      }
    }, { capture: true, signal: localSignal });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        dismissNotice(true);
      }
    }, { capture: true, signal: localSignal });
  };

  const showComparisonPopover = (labels: ActiveComparisonLabels): void => {
    dismissNotice(false);
    syncComparePair(labels);
    const popover = document.createElement("div");
    popover.id = "print-map-notice";
    popover.className = "print-map-notice";
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", "Print comparison sheets");
    popover.style.position = "fixed";
    popover.style.zIndex = "260";
    popover.style.boxSizing = "border-box";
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

    const fieldset = document.createElement("fieldset");
    fieldset.style.border = "0";
    fieldset.style.margin = "0";
    fieldset.style.padding = "0";
    fieldset.style.display = "flex";
    fieldset.style.flexDirection = "column";
    fieldset.style.gap = "6px";

    const legend = document.createElement("legend");
    legend.textContent = "Print comparison";
    legend.style.fontWeight = "600";
    legend.style.color = "var(--text-strong)";
    legend.style.marginBottom = "4px";
    fieldset.append(legend);

    const status = document.createElement("p");
    status.className = "print-map-notice__message";
    status.setAttribute("role", "status");
    status.style.margin = "0";
    status.style.color = "var(--text-panel-muted)";

    const actions = document.createElement("div");
    actions.className = "print-map-notice__actions";
    actions.style.display = "flex";
    actions.style.justifyContent = "flex-end";
    actions.style.gap = "8px";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "action-btn ghost";
    cancelBtn.textContent = "Cancel";
    cancelBtn.addEventListener("click", () => dismissNotice(true));

    const confirmBtn = document.createElement("button");
    confirmBtn.type = "button";
    confirmBtn.className = "action-btn primary";

    let measured = renderLocalPrintSheets(selectedCompareMode);
    const updateMeasurement = (): void => {
      measured = renderLocalPrintSheets(selectedCompareMode);
      const count = measured.pages.length;
      if (count === 0) {
        status.textContent = measured.message?.trim() || "Nothing on the map to print.";
        confirmBtn.textContent = "Print";
        confirmBtn.disabled = true;
      } else {
        const noun = count === 1 ? "sheet" : "sheets";
        status.textContent = selectedCompareMode === "facing"
          ? `${count} facing ${noun} at shared scale.`
          : `${count} ${noun} for ${labels.activeRow}.`;
        confirmBtn.textContent = `Print ${count} ${noun}`;
        confirmBtn.disabled = false;
      }
      if (popover.isConnected) positionNotice(popover);
    };

    for (const option of comparisonPrintOptions(labels)) {
      const row = document.createElement("label");
      row.style.display = "flex";
      row.style.alignItems = "center";
      row.style.gap = "8px";
      row.style.minHeight = "32px";
      row.style.cursor = "pointer";
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "print-compare-mode";
      radio.value = option.mode;
      radio.checked = option.mode === selectedCompareMode;
      radio.style.margin = "0";
      radio.style.accentColor = "var(--state-selected)";
      radio.addEventListener("change", () => {
        if (!radio.checked) return;
        selectedCompareMode = option.mode;
        updateMeasurement();
      });
      const text = document.createElement("span");
      text.textContent = option.label;
      row.append(radio, text);
      fieldset.append(row);
    }

    confirmBtn.addEventListener("click", () => {
      if (measured.pages.length > 0) triggerPrint(measured);
    });
    actions.append(cancelBtn, confirmBtn);
    popover.append(fieldset, status, actions);
    document.body.append(popover);
    activeNotice = popover;
    button.setAttribute("aria-expanded", "true");
    updateMeasurement();
    positionNotice(popover);
    (confirmBtn.disabled ? cancelBtn : confirmBtn).focus({ preventScroll: true });

    const localAbort = new AbortController();
    noticeAbort = localAbort;
    const localSignal = localAbort.signal;
    let pointerDownOnButton = false;
    window.addEventListener("resize", () => positionNotice(popover), { signal: localSignal });
    document.addEventListener("pointerdown", event => {
      const onButton = event.target instanceof Node && button.contains(event.target);
      pointerDownOnButton = onButton;
      if (!(event.target instanceof Node) || (!popover.contains(event.target) && !onButton)) {
        dismissNotice(false);
      }
    }, { capture: true, signal: localSignal });
    document.addEventListener("pointerup", () => { pointerDownOnButton = false; }, { capture: true, signal: localSignal });
    document.addEventListener("focusin", event => {
      if (event.target instanceof Node && !popover.contains(event.target) && !(pointerDownOnButton && button.contains(event.target))) {
        dismissNotice(false);
      }
    }, { capture: true, signal: localSignal });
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
    const comparing = readActiveComparisonLabels();
    if (comparing) {
      showComparisonPopover(comparing);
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
    const comparing = readActiveComparisonLabels();
    const mode = comparing ? syncComparePair(comparing) : "facing";
    const { pages, message } = requested ?? renderLocalPrintSheets(mode);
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
