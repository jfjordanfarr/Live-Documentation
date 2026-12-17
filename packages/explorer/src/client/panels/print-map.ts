/** Offer the same 2D Local Map and World Map sheets through Export to PDF and the browser's Print menu. */
import {
  buildPrintPageCss,
  isPrintInkMode,
  isPrintOrientation,
  isPrintPaperId,
  paperPreset,
  PRINT_PAPER_PRESETS,
  printSheetGeometry,
  type PrintInkMode,
  type PrintOrientation,
  type PrintPaperId,
  type PrintSheetGeometry
} from "../views/localView/print-layout";
import { printInkTokens, renderLocalPrintSheets } from "../views/localView/print-sheets";
import { iconButton } from "./icon-button";

/** Live World Map SVG (or standalone serialized SVG snapshot) supplied when exporting the World Map to PDF. */
export interface WorldPrintSource {
  svg: SVGSVGElement | string;
  width?: number;
  height?: number;
  title?: string;
  subtitle?: string;
  /** Optional active board filter/slice caption (for example `"Showing 2 of 7"`). */
  filterLabel?: string;
}

/** Optional providers wired by the shell so Export to PDF works across both 2D Local Map and World Map. */
export interface MapPrintingOptions {
  getWorldPrintSource?: () => WorldPrintSource | null;
}

/** Print mode offered when a stationary two-row comparison is mounted on the 2D map. */
export type PrintCompareMode = "facing" | "visible";

/** Viewer-local print sheet preferences remembered across prints (never encoded into share links). */
export interface PrintPreferences {
  paper: PrintPaperId;
  orientation: PrintOrientation;
  ink: PrintInkMode;
}

/** Office-friendly default print preferences matching monochrome landscape output. */
export const DEFAULT_PRINT_PREFERENCES: PrintPreferences = {
  paper: "auto",
  orientation: "landscape",
  ink: "monochrome"
};

const PRINT_PREFS_STORAGE_KEY = "live-docs:print-options";
const PRINT_PAGE_STYLE_ID = "map-print-page-style";

/** Read remembered viewer-local print preferences, ignoring unknown or corrupted values. */
export function readPrintPreferences(storage?: Pick<Storage, "getItem"> | null): PrintPreferences {
  try {
    const store = storage === undefined ? (typeof window !== "undefined" ? window.localStorage : null) : storage;
    const raw = store?.getItem(PRINT_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PRINT_PREFERENCES };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { ...DEFAULT_PRINT_PREFERENCES };
    const record = parsed as Record<string, unknown>;
    return {
      paper: isPrintPaperId(record.paper) ? record.paper : DEFAULT_PRINT_PREFERENCES.paper,
      orientation: isPrintOrientation(record.orientation) ? record.orientation : DEFAULT_PRINT_PREFERENCES.orientation,
      ink: isPrintInkMode(record.ink) ? record.ink : DEFAULT_PRINT_PREFERENCES.ink
    };
  } catch {
    return { ...DEFAULT_PRINT_PREFERENCES };
  }
}

/** Save viewer-local print preferences without ever putting them into shareable links. */
export function writePrintPreferences(prefs: PrintPreferences, storage?: Pick<Storage, "setItem"> | null): void {
  try {
    const store = storage === undefined ? (typeof window !== "undefined" ? window.localStorage : null) : storage;
    store?.setItem(PRINT_PREFS_STORAGE_KEY, JSON.stringify({
      paper: prefs.paper,
      orientation: prefs.orientation,
      ink: prefs.ink
    }));
  } catch {
    // Opaque or restricted origins simply keep the in-memory choice for this tab.
  }
}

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

/** Format the live sheet count, oriented dimensions, effective text size, and ink label shown in the print popover. */
export function formatPrintSummary(input: {
  count: number;
  paper: PrintPaperId;
  orientation: PrintOrientation;
  ink: PrintInkMode;
  bodyPt: number;
  comparing?: ActiveComparisonLabels | null;
  compareMode?: PrintCompareMode;
}): string {
  const preset = paperPreset(input.paper);
  const noun = input.count === 1 ? "sheet" : "sheets";
  const lead = input.comparing
    ? (input.compareMode === "facing" ? `${input.count} facing ${noun}` : `${input.count} ${noun} for ${input.comparing.activeRow}`)
    : `${input.count} ${noun}`;
  const dims = input.orientation === "portrait" ? preset.portraitSize : preset.landscapeSize;
  const sizeText = `${preset.label} (${dims})`;
  const ptText = `~${Math.round(input.bodyPt)} pt`;
  const inkText = input.ink === "color" ? "Color" : "Monochrome";
  return `${lead} \u00b7 ${sizeText} \u00b7 ${ptText} \u00b7 ${inkText}`;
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

/** Decide whether clicking Export opens print preview directly, explains why nothing exports, or asks before many sheets. */
export function planPrintAction(sheets: { pages: readonly unknown[]; message?: string }): PrintPromptAction {
  if (sheets.pages.length === 0) {
    return { kind: "notice", message: sheets.message?.trim() || "Nothing on the map to export." };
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

const SVG_NS = "http://www.w3.org/2000/svg";
const WORLD_PRINT_PROPS = [
  "fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray",
  "stroke-linecap", "stroke-linejoin", "opacity", "font-family", "font-size", "font-weight",
  "text-anchor", "dominant-baseline", "visibility", "display"
] as const;

/** Wrap a live World Map SVG inside a framed vector print sheet matching 2D sheet geometry and paper presets. */
export function renderWorldPrintSheets(
  source: WorldPrintSource | null,
  options: { paper?: PrintPaperId; orientation?: PrintOrientation; ink?: PrintInkMode } = {}
): { pages: SVGSVGElement[]; message?: string; geometry: PrintSheetGeometry } {
  const geometry = printSheetGeometry(options.paper ?? "auto", options.orientation ?? "landscape");
  if (!source?.svg) {
    return { pages: [], message: "Open a World Map board to export it.", geometry };
  }
  const inkMode = options.ink ?? "monochrome";
  const tokens = printInkTokens(inkMode);
  const { pageW, pageH, drawing } = geometry;
  const rightX = pageW - 18;
  const footerRuleY = pageH - 34;
  const footerTextY = pageH - 12;

  const page = document.createElementNS(SVG_NS, "svg");
  page.setAttribute("viewBox", `0 0 ${pageW} ${pageH}`);
  page.setAttribute("font-family", "Arial, sans-serif");
  page.setAttribute("fill", tokens.ink);

  const draw = (tag: string, attrs: Record<string, string | number>, text?: string): SVGElement => {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    if (text !== undefined) node.textContent = text;
    page.append(node);
    return node;
  };

  // White paper background across the sheet frame.
  draw("rect", { x: 0, y: 0, width: pageW, height: pageH, fill: tokens.paper });
  const subtitleText = [source.subtitle || "WORLD MAP", source.filterLabel?.trim()].filter(Boolean).join(" · ");
  draw("text", { x: 18, y: 22, "font-size": 12.6, "font-weight": 700, fill: tokens.secondary }, subtitleText);
  draw("text", { x: 16, y: 56, "font-size": geometry.headingUnits, "font-weight": 700, fill: tokens.ink }, source.title || "World Map");

  // Offers □ — ○ Uses role key matching 2D print sheets.
  const leftLegendFill = inkMode === "color" ? tokens.offersMarkStroke : tokens.ink;
  const rightLegendFill = inkMode === "color" ? tokens.usesMarkStroke : tokens.ink;
  draw("text", { x: rightX - 150, y: 54, "font-size": 14, "font-weight": 700, fill: leftLegendFill, "text-anchor": "end" }, "Offers");
  draw("line", { x1: rightX - 134, y1: 49, x2: rightX - 62, y2: 49, stroke: tokens.wire, "stroke-width": 1.6 });
  draw("rect", { x: rightX - 139, y: 44, width: 10, height: 10, rx: 0.5, fill: tokens.offersMarkFill, stroke: tokens.offersMarkStroke, "stroke-width": 1.8 });
  draw("circle", { cx: rightX - 62, cy: 49, r: 5, fill: tokens.usesMarkFill, stroke: tokens.usesMarkStroke, "stroke-width": 1.8 });
  draw("text", { x: rightX - 46, y: 54, "font-size": 14, "font-weight": 700, fill: rightLegendFill }, "Uses");
  draw("line", { x1: 18, y1: 72, x2: rightX, y2: 72, stroke: tokens.ink, "stroke-width": 1.6 });

  // Build an embedded vector SVG copy from either a serialized export snapshot or the live World Map SVG element.
  let clone: SVGSVGElement | null = null;
  if (typeof source.svg === "string") {
    if (typeof DOMParser === "function") {
      const parsed = new DOMParser().parseFromString(source.svg, "image/svg+xml");
      const root = parsed.documentElement;
      if (root && root.localName === "svg") {
        clone = (typeof document.importNode === "function" ? document.importNode(root, true) : root.cloneNode(true)) as SVGSVGElement;
        for (const sky of clone.querySelectorAll(".world-sky, .w-moon, .w-star")) {
          sky.setAttribute("display", "none");
        }
        if (!clone.getAttribute("viewBox") && source.width && source.height) {
          clone.setAttribute("viewBox", `0 0 ${Math.round(source.width)} ${Math.round(source.height)}`);
        }
      }
    }
    if (!clone) {
      return { pages: [], message: "Open a World Map board to export it.", geometry };
    }
  } else {
    clone = source.svg.cloneNode(true) as SVGSVGElement;
    const origEls = [source.svg, ...source.svg.querySelectorAll("*")];
    const cloneEls = [clone, ...clone.querySelectorAll("*")];
    const canCompute = typeof window !== "undefined" && typeof window.getComputedStyle === "function";
    if (canCompute) {
      for (let i = 0; i < origEls.length && i < cloneEls.length; i++) {
        const origEl = origEls[i];
        const cloneEl = cloneEls[i] as SVGElement;
        if (origEl.classList.contains("world-sky") || origEl.classList.contains("w-moon") || origEl.classList.contains("w-star")) {
          cloneEl.setAttribute("display", "none");
          continue;
        }
        const computed = window.getComputedStyle(origEl);
        const isText = cloneEl.localName === "text" || cloneEl.localName === "tspan";
        for (const prop of WORLD_PRINT_PROPS) {
          if (isText && (prop === "stroke" || prop === "stroke-width" || prop === "stroke-opacity")) continue;
          const value = computed.getPropertyValue(prop);
          if (value) cloneEl.style.setProperty(prop, value);
        }
        if (isText) {
          cloneEl.style.setProperty("stroke", "none");
          cloneEl.style.setProperty("paint-order", "normal");
        }
        cloneEl.style.setProperty("animation", "none");
      }
    }
    const rect = source.svg.getBoundingClientRect?.();
    if (!clone.getAttribute("viewBox") && rect && rect.width > 0 && rect.height > 0) {
      clone.setAttribute("viewBox", `0 0 ${Math.round(rect.width)} ${Math.round(rect.height)}`);
    }
  }
  // Namespace internal <defs> IDs (gradients, filters, clips, markers) so they never collide with the live World Map SVG during window.print().
  const idMap = new Map<string, string>();
  const prefix = "print-wm-";
  for (const el of clone.querySelectorAll("[id]")) {
    const oldId = el.getAttribute("id");
    if (!oldId || oldId.startsWith(prefix) || oldId.startsWith("world-print-")) continue;
    const nextId = `${prefix}${oldId}`;
    idMap.set(oldId, nextId);
    el.setAttribute("id", nextId);
  }
  if (idMap.size > 0) {
    const rewriteUrls = (value: string): string =>
      value.replace(/url\((['"]?)#([^)'"]+)\1\)/gu, (match, quote: string, id: string) => {
        const mapped = idMap.get(id);
        return mapped ? `url(${quote}#${mapped}${quote})` : match;
      });
    for (const el of [clone, ...clone.querySelectorAll("*")]) {
      for (const attr of Array.from(el.attributes)) {
        if (attr.value.includes("url(#") || attr.value.includes("url('#") || attr.value.includes('url("#')) {
          el.setAttribute(attr.name, rewriteUrls(attr.value));
        } else if ((attr.name === "href" || attr.name === "xlink:href") && attr.value.startsWith("#")) {
          const mapped = idMap.get(attr.value.slice(1));
          if (mapped) el.setAttribute(attr.name, `#${mapped}`);
        }
      }
    }
  }
  clone.setAttribute("x", String(drawing.x));
  clone.setAttribute("y", String(drawing.y));
  clone.setAttribute("width", String(drawing.w));
  clone.setAttribute("height", String(drawing.h));
  clone.setAttribute("preserveAspectRatio", "xMidYMid meet");
  clone.setAttribute("data-world-ink", inkMode);
  clone.style.removeProperty("position");
  clone.style.removeProperty("inset");
  page.append(clone);

  draw("line", { x1: 18, y1: footerRuleY, x2: rightX, y2: footerRuleY, stroke: tokens.rule, "stroke-width": 1 });
  draw("text", { x: 18, y: footerTextY, "font-size": 12.5, "font-weight": 700, fill: tokens.secondary }, "Live Documentation");
  draw("text", { x: rightX, y: footerTextY, "font-size": 12.5, "font-weight": 400, fill: tokens.secondary, "text-anchor": "end" }, `${geometry.preset.label} · ${inkMode === "color" ? "Color" : "Monochrome"}`);
  return { pages: [page], geometry };
}

/** Capture the drawing while its screen geometry is intact, then leave the Explorer untouched behind the dialog. */
export function installMapPrinting(share: HTMLButtonElement, signal: AbortSignal, options?: MapPrintingOptions): void {
  const button = iconButton(
    "Export to PDF",
    '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6"/><path d="M12 12v6m-3-3 3 3 3-3"/>'
  );
  button.id = "print-map-btn";
  button.title = "Export visible map to PDF (via browser Print \u2192 Save as PDF)";
  share.after(button);

  const host = document.createElement("section");
  host.id = "map-print";
  let requested: ReturnType<typeof renderLocalPrintSheets> | undefined;
  let requestedPrefs: PrintPreferences | undefined;
  let activeNotice: HTMLElement | null = null;
  let noticeAbort: AbortController | null = null;
  let lastPairKey: string | null = null;
  let selectedCompareMode: PrintCompareMode = "facing";
  let preferences: PrintPreferences = readPrintPreferences();

  const applyPrintPageStyle = (prefs: PrintPreferences): void => {
    let style = document.getElementById(PRINT_PAGE_STYLE_ID) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement("style");
      style.id = PRINT_PAGE_STYLE_ID;
      (document.head ?? document.documentElement).append(style);
    }
    style.textContent = buildPrintPageCss(prefs.paper, prefs.orientation);
  };

  const removePrintPageStyle = (): void => {
    document.getElementById(PRINT_PAGE_STYLE_ID)?.remove();
  };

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

  const triggerPrint = (sheets: ReturnType<typeof renderLocalPrintSheets>, prefs: PrintPreferences): void => {
    dismissNotice(true);
    requested = sheets;
    requestedPrefs = { ...prefs };
    applyPrintPageStyle(prefs);
    try {
      window.print();
    } finally {
      requested = undefined;
      requestedPrefs = undefined;
    }
  };

  const positionNotice = (popover: HTMLElement): void => {
    const margin = 10;
    const anchor = button.getBoundingClientRect();
    const initialWidth = Math.min(300, Math.max(180, window.innerWidth - margin * 2));
    popover.style.boxSizing = "border-box";
    popover.style.maxWidth = `calc(100vw - ${margin * 2}px)`;
    popover.style.maxHeight = `calc(100vh - ${margin * 2}px)`;
    popover.style.overflowY = "auto";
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

  const buildInlineRadios = <T extends string>(
    legendText: string,
    name: string,
    options: readonly { value: T; label: string }[],
    current: T,
    onChange: (value: T) => void
  ): HTMLFieldSetElement => {
    const fieldset = document.createElement("fieldset");
    fieldset.style.border = "0";
    fieldset.style.margin = "0";
    fieldset.style.padding = "0";
    fieldset.style.display = "flex";
    fieldset.style.flexDirection = "column";
    fieldset.style.gap = "4px";

    const legend = document.createElement("legend");
    legend.textContent = legendText;
    legend.style.fontWeight = "600";
    legend.style.color = "var(--text-strong)";
    legend.style.marginBottom = "2px";
    fieldset.append(legend);

    const rowWrap = document.createElement("div");
    rowWrap.style.display = "flex";
    rowWrap.style.flexWrap = "wrap";
    rowWrap.style.gap = "12px";

    for (const option of options) {
      const label = document.createElement("label");
      label.style.display = "inline-flex";
      label.style.alignItems = "center";
      label.style.gap = "6px";
      label.style.minHeight = "28px";
      label.style.cursor = "pointer";
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = name;
      radio.value = option.value;
      radio.checked = option.value === current;
      radio.style.margin = "0";
      radio.style.accentColor = "var(--state-selected)";
      radio.addEventListener("change", () => {
        if (!radio.checked) return;
        onChange(option.value);
      });
      const text = document.createElement("span");
      text.textContent = option.label;
      label.append(radio, text);
      rowWrap.append(label);
    }
    fieldset.append(rowWrap);
    return fieldset;
  };

  const showPrintPopover = (comparing: ActiveComparisonLabels | null): void => {
    dismissNotice(false);
    preferences = readPrintPreferences();
    if (comparing) syncComparePair(comparing);

    const popover = document.createElement("div");
    popover.id = "print-map-notice";
    popover.className = "print-map-notice";
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", comparing ? "Export comparison to PDF" : "Export map to PDF");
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

    const status = document.createElement("p");
    status.className = "print-map-notice__message";
    status.setAttribute("role", "status");
    status.style.margin = "0";
    status.style.color = "var(--text-panel-muted)";

    const hint = document.createElement("p");
    hint.className = "print-map-notice__hint";
    hint.textContent = "Choose Save as PDF in your browser\u2019s print dialog.";
    hint.style.margin = "0";
    hint.style.fontSize = "12px";
    hint.style.color = "var(--text-panel-subtle)";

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

    const readWorldSource = (): WorldPrintSource | null => {
      if (!document.querySelector("#view-world.active")) return null;
      const provided = options?.getWorldPrintSource?.();
      if (provided) return provided;
      const svg = document.querySelector<SVGSVGElement>("#view-world.active .world svg");
      return svg ? { svg, title: "World Map" } : null;
    };

    const measureCurrent = (): ReturnType<typeof renderLocalPrintSheets> => {
      const worldSource = readWorldSource();
      if (worldSource) {
        return renderWorldPrintSheets(worldSource, {
          paper: preferences.paper,
          orientation: preferences.orientation,
          ink: preferences.ink
        });
      }
      return renderLocalPrintSheets({
        mode: comparing ? selectedCompareMode : "facing",
        paper: preferences.paper,
        orientation: preferences.orientation,
        ink: preferences.ink
      });
    };

    let measured = measureCurrent();
    const updateMeasurement = (): void => {
      measured = measureCurrent();
      const count = measured.pages.length;
      if (count === 0) {
        status.textContent = measured.message?.trim() || "Nothing on the map to export.";
        confirmBtn.textContent = "Export to PDF";
        confirmBtn.disabled = true;
      } else {
        const noun = count === 1 ? "sheet" : "sheets";
        status.textContent = formatPrintSummary({
          count,
          paper: preferences.paper,
          orientation: preferences.orientation,
          ink: preferences.ink,
          bodyPt: measured.geometry.bodyPt,
          comparing,
          compareMode: selectedCompareMode
        });
        confirmBtn.textContent = count === 1 ? "Export to PDF" : `Export ${count} ${noun}`;
        confirmBtn.disabled = false;
      }
      if (popover.isConnected) positionNotice(popover);
    };

    if (comparing) {
      const compareFieldset = document.createElement("fieldset");
      compareFieldset.style.border = "0";
      compareFieldset.style.margin = "0";
      compareFieldset.style.padding = "0";
      compareFieldset.style.display = "flex";
      compareFieldset.style.flexDirection = "column";
      compareFieldset.style.gap = "4px";
      const compareLegend = document.createElement("legend");
      compareLegend.textContent = "Export comparison";
      compareLegend.style.fontWeight = "600";
      compareLegend.style.color = "var(--text-strong)";
      compareLegend.style.marginBottom = "2px";
      compareFieldset.append(compareLegend);
      for (const option of comparisonPrintOptions(comparing)) {
        const row = document.createElement("label");
        row.style.display = "flex";
        row.style.alignItems = "center";
        row.style.gap = "8px";
        row.style.minHeight = "28px";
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
        compareFieldset.append(row);
      }
      popover.append(compareFieldset);
    }

    const sizeRow = document.createElement("div");
    sizeRow.style.display = "flex";
    sizeRow.style.flexDirection = "column";
    sizeRow.style.gap = "4px";
    const sizeLabel = document.createElement("label");
    sizeLabel.htmlFor = "print-paper-select";
    sizeLabel.textContent = "Size";
    sizeLabel.style.fontWeight = "600";
    sizeLabel.style.color = "var(--text-strong)";
    const sizeSelect = document.createElement("select");
    sizeSelect.id = "print-paper-select";
    sizeSelect.style.width = "100%";
    sizeSelect.style.boxSizing = "border-box";
    sizeSelect.style.padding = "5px 8px";
    sizeSelect.style.borderRadius = "4px";
    sizeSelect.style.border = "1px solid var(--line-interactive)";
    sizeSelect.style.background = "var(--ground-control)";
    sizeSelect.style.color = "var(--text-normal)";
    sizeSelect.style.font = "inherit";
    const officeGroup = document.createElement("optgroup");
    officeGroup.label = "Office";
    const posterGroup = document.createElement("optgroup");
    posterGroup.label = "Poster";
    for (const preset of PRINT_PAPER_PRESETS) {
      const option = document.createElement("option");
      option.value = preset.id;
      option.textContent = preset.id === "auto"
        ? "Auto (printer default)"
        : `${preset.label} (${preset.portraitSize})`;
      option.selected = preset.id === preferences.paper;
      (preset.group === "poster" ? posterGroup : officeGroup).append(option);
    }
    sizeSelect.append(officeGroup, posterGroup);
    sizeSelect.addEventListener("change", () => {
      if (!isPrintPaperId(sizeSelect.value)) return;
      preferences = { ...preferences, paper: sizeSelect.value };
      writePrintPreferences(preferences);
      updateMeasurement();
    });
    sizeRow.append(sizeLabel, sizeSelect);

    const orientationFieldset = buildInlineRadios<PrintOrientation>(
      "Orientation",
      "print-orientation",
      [
        { value: "landscape", label: "Landscape" },
        { value: "portrait", label: "Portrait" }
      ],
      preferences.orientation,
      value => {
        preferences = { ...preferences, orientation: value };
        writePrintPreferences(preferences);
        updateMeasurement();
      }
    );

    const inkFieldset = buildInlineRadios<PrintInkMode>(
      "Ink",
      "print-ink",
      [
        { value: "monochrome", label: "Monochrome" },
        { value: "color", label: "Color" }
      ],
      preferences.ink,
      value => {
        preferences = { ...preferences, ink: value };
        writePrintPreferences(preferences);
        updateMeasurement();
      }
    );

    confirmBtn.addEventListener("click", () => {
      if (measured.pages.length > 0) triggerPrint(measured, preferences);
    });
    actions.append(cancelBtn, confirmBtn);
    popover.append(sizeRow, orientationFieldset, inkFieldset, status, hint, actions);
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
    showPrintPopover(readActiveComparisonLabels());
  }, { signal });

  window.addEventListener("beforeprint", () => {
    dismissNotice(false);
    // Keep already-captured screen-geometry sheets when the browser fires a duplicate beforeprint
    // without a fresh explicit request (e.g. after @media print hides/resizes #view-world, which
    // would otherwise flush unsettled or collapsed label positions).
    if (host.isConnected && !requested) return;
    host.remove();
    const onLocal = !!document.querySelector("#view-map.active");
    const onWorld = !!document.querySelector("#view-world.active");
    if (!onLocal && !onWorld) return;
    const comparing = onLocal ? readActiveComparisonLabels() : null;
    const mode = comparing ? syncComparePair(comparing) : "facing";
    const activePrefs = requestedPrefs ?? readPrintPreferences();
    applyPrintPageStyle(activePrefs);
    const worldSource = onWorld
      ? (options?.getWorldPrintSource?.() ?? (() => {
        const svg = document.querySelector<SVGSVGElement>("#view-world.active .world svg");
        return svg ? { svg, title: "World Map" } : null;
      })())
      : null;
    const { pages, message } = requested ?? (onWorld
      ? renderWorldPrintSheets(worldSource, {
        paper: activePrefs.paper,
        orientation: activePrefs.orientation,
        ink: activePrefs.ink
      })
      : renderLocalPrintSheets({
        mode,
        paper: activePrefs.paper,
        orientation: activePrefs.orientation,
        ink: activePrefs.ink
      }));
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
    removePrintPageStyle();
  };
  window.addEventListener("afterprint", clear, { signal });
  signal.addEventListener("abort", () => {
    dismissNotice(false);
    clear();
    button.remove();
  }, { once: true });
}
