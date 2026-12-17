/**
 * Pure-GPU far-zoom screen-space HUD and monotonic directory-handle layout for the 2D Local Map.
 *
 * Replaces CSS zoom-look breakpoints and DOM-reflowing `Files only` layouts with pure arithmetic driven from
 * cached unscaled map coordinates:
 * - Directory handles scale monotonically up to stay legible (`>= 9.2 px` on screen) without ever clipping parent
 *   prefixes mid-word or colliding with neighbouring handles.
 * - Pinned cards gain crisp screen-space pills (`[data-pin-pill]`) below `PIN_PILL_THRESHOLD` (`k < 0.65`), matching
 *   3D's immediate pin salience across every zoom scale and palette.
 * - Hovered unpinned cards below `HOVER_PILL_THRESHOLD` (`k < 0.65`) show a quiet screen-space filename pill.
 *
 * Pure layout math functions (`computeDirectoryHandleLayout`, `computePinPillPositions`) are exported for unit
 * testing with zero DOM dependency.
 *
 * @module far-zoom-overlay
 */

import { HANDLE_BASE_FONT_PX, HANDLE_INDENT, HANDLE_LINE } from "./directory-handle";
import { withTransformReset, type Bounds, type Frame } from "./layout-measure";
import type { MapTransform } from "./types";

/** Zoom scale below which pinned cards show screen-space pills (`13 * 0.65 ≈ 8.45 px` card text, so pills appear only once card titles get small). */
export const PIN_PILL_THRESHOLD = 0.65;

/** Zoom scale below which hovering an unpinned card shows a quiet screen-space filename pill. */
export const HOVER_PILL_THRESHOLD = 0.65;

/** Target minimum screen font size (px) for visible directory handles across zoom levels. */
export const DIR_HANDLE_MIN_FONT_PX = 9.2;

/** Absolute minimum rendered screen font size (px) below which an extremely zoomed-out handle is culled. */
export const DIR_HANDLE_CULL_FONT_PX = 8.4;

/**
 * Maximum CSS scale factor applied to a directory handle row at far zoom (`15 * 3.8 = 57 px <= 60 px` strip height),
 * keeping every handle strictly inside its header strip with clean air above the first card below it.
 */
export const DIR_HANDLE_EXTREME_MAX_SCALE = 3.8;

/** Scale threshold above which secondary handle chrome (ancestry button, under-handle cell field) yields for room. */
export const DIR_HANDLE_FAR_CHROME_SCALE = 1.35;

/** Default horizontal / vertical inset when clamping HUD pills inside the safe viewport. */
const PILL_SAFE_INSET = 8;

/** Estimated height (px) of a screen-space pin pill for overlap avoidance and clamping. */
const PIN_PILL_HEIGHT = 24;

/** Vertical clearance (px) placing a pin pill cleanly above its card's top border instead of overlapping its header row. */
const PIN_PILL_OFFSET = 4;

/** Vertical gap (px) between nudged overlapping pin pills. */
const PIN_PILL_GAP = 4;

/** Margin (px) kept between visible directory handle text boxes during collision culling. */
const HANDLE_COLLISION_PAD = 3;

/** Pre-measured whole-segment parent-path candidate for a directory handle. */
export interface ParentPathCandidate {
  text: string;
  width: number;
}

/** Cached unscaled map-space metrics for one `.local-directory-label`. */
export interface DirectoryHandleMetric {
  directory: string;
  left: number;
  top: number;
  width: number;
  depth: number;
  hasPinnedDescendant: boolean;
  /** Unscaled width of chevron + gap + leaf name (in CSS px at `dirScale = 1`). */
  leafWidth: number;
  /** Unscaled width of non-parent chrome (controls + inline cells/joined reserve) at reading scale. */
  controlsNear: number;
  /** Unscaled width of non-parent chrome at far scale (after ancestry/under-field yield). */
  controlsFar: number;
  /** Unscaled width of inline hub-folding Show/Fold pill at far scale (`--dir-joined`), when present. */
  joinedWidth?: number;
  /** Whole-segment parent candidates ordered longest-first (`"packages/explorer/src/"`, `"…/src/"`). */
  parentCandidates: readonly ParentPathCandidate[];
}

/** Computed per-frame visual state for one directory handle. */
export interface DirectoryHandlePlacement {
  directory: string;
  scale: number;
  farChrome: boolean;
  parentText: string;
  visible: boolean;
  screenFontPx: number;
}

/** Cached unscaled map-space metrics for one pinned card. */
export interface PinnedCardMetric {
  id: string;
  label: string;
  bounds: Bounds;
  isPrimary: boolean;
  estimatedPillWidth: number;
}

/** Screen-space viewport safe-area rectangle inside `#view-map` (coordinates relative to `#view-map`). */
export interface SafeRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Positioned screen-space pill for one pinned card. */
export interface PinPillPlacement {
  id: string;
  label: string;
  isPrimary: boolean;
  /** Left edge in `#view-map` CSS pixels. */
  left: number;
  /** Top edge in `#view-map` CSS pixels. */
  top: number;
  /** Estimated width in CSS pixels (used for obstacle avoidance by directory handles). */
  width: number;
}

interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function boxesOverlap(a: ScreenBox, b: ScreenBox, pad: number): boolean {
  return a.left < b.right + pad && a.right + pad > b.left && a.top < b.bottom + pad && a.bottom + pad > b.top;
}

/**
 * Compute monotonic scale, whole-segment parent prefix, and collision-free visibility for every opened directory
 * handle in pure arithmetic from cached unscaled map boxes.
 *
 * Guarantees:
 * - Screen font size `HANDLE_BASE_FONT_PX * k * scale` is monotonically non-decreasing as `k` increases.
 * - No visible handle ever renders below `DIR_HANDLE_CULL_FONT_PX` (`8.4 px`).
 * - Parent prefix is chosen from pre-measured whole-segment candidates so mid-word clipping (`pacsrc`) cannot occur.
 * - Overcrowded or colliding handles yield cleanly in priority order (pinned ancestors → shallower → wider → reading order).
 */
export function computeDirectoryHandleLayout(
  handles: readonly DirectoryHandleMetric[],
  camera: MapTransform,
  obstacles: readonly ScreenBox[] = []
): DirectoryHandlePlacement[] {
  const k = Math.max(camera.k, 1e-4);
  const rawScale = Math.max(1, DIR_HANDLE_MIN_FONT_PX / (HANDLE_BASE_FONT_PX * k));
  const clampedScale = Math.min(DIR_HANDLE_EXTREME_MAX_SCALE, rawScale);
  // Quantize to 0.02 steps (exact 1.0 at reading zoom) so smooth wheel zoom stays monotonic while halving handle updates.
  const scale = clampedScale <= 1.01 ? 1 : Math.round(clampedScale * 50) / 50;
  const screenFontPx = HANDLE_BASE_FONT_PX * scale * k;
  const farChrome = scale > DIR_HANDLE_FAR_CHROME_SCALE;

  const indexed = handles.map((metric, index) => ({ metric, index }));
  // Priority: pinned descendants first, then shallower directories, then wider membranes, then top-to-bottom.
  indexed.sort((a, b) => {
    if (a.metric.hasPinnedDescendant !== b.metric.hasPinnedDescendant) {
      return a.metric.hasPinnedDescendant ? -1 : 1;
    }
    if (a.metric.depth !== b.metric.depth) return a.metric.depth - b.metric.depth;
    if (Math.abs(b.metric.width - a.metric.width) > 1) return b.metric.width - a.metric.width;
    if (Math.abs(a.metric.top - b.metric.top) > 1) return a.metric.top - b.metric.top;
    return a.metric.left - b.metric.left;
  });

  const placed: ScreenBox[] = [...obstacles];
  const results = new Array<DirectoryHandlePlacement>(handles.length);

  for (const { metric, index } of indexed) {
    const baseControls = farChrome ? metric.controlsFar : metric.controlsNear;
    const rowRoom = metric.width / scale;
    // Mirror local.css `--joined-fits`: at far zoom (`data-far-handles="true"`), the hub-folding Show/Fold pill moves
    // inline when room permits, consuming `joinedWidth + 4` px of the row.
    const joinedWidth = metric.joinedWidth ?? 0;
    const joinedInline = farChrome && joinedWidth > 0 && rowRoom - baseControls - metric.leafWidth - joinedWidth - 2 > 0
      ? joinedWidth + 4
      : 0;
    const controls = baseControls + joinedInline;
    // Leave a 6 px cushion so canvas measureText vs HarfBuzz DOM shaping rounding never clips the leaf span.
    const parentRoom = rowRoom - metric.leafWidth - controls - 6;
    let parentText = "";
    let parentWidth = 0;
    if (parentRoom > 0) {
      for (const candidate of metric.parentCandidates) {
        if (candidate.width <= parentRoom) {
          parentText = candidate.text;
          parentWidth = candidate.width;
          break;
        }
      }
    }

    // At reading zoom (`scale === 1`), keep every handle visible so all directories remain directly interactive.
    // When zoomed out (`scale > 1.05`), cull handles that are too narrow to hold a legible name or would render < 8.4 px.
    let visible = true;
    if (screenFontPx < DIR_HANDLE_CULL_FONT_PX) {
      visible = false;
    } else if (scale > 1.05) {
      const minUsableRoom = Math.min(metric.leafWidth, 64) + controls;
      if (rowRoom < minUsableRoom) visible = false;
    }

    if (visible && scale > 1.05) {
      const textUnscaledW = Math.min(Math.max(0, rowRoom - controls), metric.leafWidth + parentWidth);
      const sx = camera.x + metric.left * k;
      const sy = camera.y + metric.top * k;
      const sw = Math.max(0, textUnscaledW * scale * k);
      const sh = HANDLE_LINE * scale * k;
      const screenBox: ScreenBox = { left: sx, top: sy, right: sx + sw, bottom: sy + sh };
      if (placed.some(existing => boxesOverlap(existing, screenBox, HANDLE_COLLISION_PAD))) {
        visible = false;
      } else {
        placed.push(screenBox);
      }
    }

    results[index] = {
      directory: metric.directory,
      scale,
      farChrome,
      parentText,
      visible,
      screenFontPx
    };
  }

  return results;
}

/**
 * Project pinned card bounds into clamped, non-overlapping screen-space HUD pill coordinates when zoomed below
 * `PIN_PILL_THRESHOLD`. Returns an empty array at reading zoom (`camera.k >= PIN_PILL_THRESHOLD`).
 */
export function computePinPillPositions(
  pins: readonly PinnedCardMetric[],
  camera: MapTransform,
  frame: Frame,
  safe: SafeRect
): PinPillPlacement[] {
  if (!pins.length || camera.k >= PIN_PILL_THRESHOLD || frame.width <= 0 || frame.height <= 0) return [];
  const k = camera.k;
  const minLeft = safe.left + PILL_SAFE_INSET;
  const maxRight = Math.max(minLeft + 40, safe.right - PILL_SAFE_INSET);
  const minTop = safe.top + PILL_SAFE_INSET;
  const maxBottom = Math.max(minTop + PIN_PILL_HEIGHT, safe.bottom - PILL_SAFE_INSET);

  interface Candidate {
    pin: PinnedCardMetric;
    width: number;
    left: number;
    top: number;
  }

  const candidates: Candidate[] = [];
  for (const pin of pins) {
    const cardLeft = camera.x + pin.bounds.left * k;
    const cardRight = camera.x + pin.bounds.right * k;
    const cardTop = camera.y + pin.bounds.top * k;
    const cardBottom = camera.y + pin.bounds.bottom * k;
    // Skip cards completely outside the viewport frame.
    if (cardRight < 0 || cardLeft > frame.width || cardBottom < 0 || cardTop > frame.height) continue;
    const width = Math.min(pin.estimatedPillWidth, maxRight - minLeft);
    const centerX = (cardLeft + cardRight) / 2;
    const rawLeft = centerX - width / 2;
    const left = Math.max(minLeft, Math.min(rawLeft, maxRight - width));
    // Sit cleanly above the card's top rim so the pill never overlaps its own card header row.
    const rawTop = cardTop - PIN_PILL_HEIGHT - PIN_PILL_OFFSET;
    const top = Math.max(minTop, Math.min(rawTop, maxBottom - PIN_PILL_HEIGHT));
    candidates.push({ pin, width, left, top });
  }

  // Primary subject first, then top-to-bottom, left-to-right for deterministic de-overlapping.
  candidates.sort((a, b) => {
    if (a.pin.isPrimary !== b.pin.isPrimary) return a.pin.isPrimary ? -1 : 1;
    if (Math.abs(a.top - b.top) > 1) return a.top - b.top;
    return a.left - b.left;
  });

  const placed: ScreenBox[] = [];
  const result: PinPillPlacement[] = [];

  for (const item of candidates) {
    let top = item.top;
    const makeBox = (t: number): ScreenBox => ({ left: item.left, top: t, right: item.left + item.width, bottom: t + PIN_PILL_HEIGHT });
    let box = makeBox(top);
    let attempts = 0;
    while (attempts < 8 && placed.some(other => boxesOverlap(other, box, PIN_PILL_GAP))) {
      const blocking = placed.find(other => boxesOverlap(other, box, PIN_PILL_GAP))!;
      const below = blocking.bottom + PIN_PILL_GAP;
      const above = blocking.top - PIN_PILL_GAP - PIN_PILL_HEIGHT;
      if (below + PIN_PILL_HEIGHT <= maxBottom) {
        top = below;
      } else if (above >= minTop) {
        top = above;
      } else {
        break;
      }
      box = makeBox(top);
      attempts += 1;
    }
    placed.push(box);
    result.push({
      id: item.pin.id,
      label: item.pin.label,
      isPrimary: item.pin.isPrimary,
      left: Math.round(item.left * 10) / 10,
      top: Math.round(top * 10) / 10,
      width: item.width
    });
  }

  return result;
}

const PIN_ICON_SVG = '<svg class="local-pin-pill__icon" viewBox="0 0 16 16" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M9.8 1.4a.75.75 0 0 1 1.06 0l3.74 3.74a.75.75 0 0 1-.53 1.28h-1.82l-2.1 2.1.48 2.4a.75.75 0 0 1-1.26.68L6.8 9.03l-3.67 3.67a.75.75 0 1 1-1.06-1.06L5.74 7.97 3.17 5.4a.75.75 0 0 1 .68-1.26l2.4.48 2.1-2.1V1.93c0-.2.08-.39.22-.53Z"/></svg>';

interface CachedHandleDom {
  metric: DirectoryHandleMetric;
  label: HTMLElement;
  parentSpan: HTMLElement | null;
  lastScale: number;
  lastFarChrome: boolean;
  lastParentText: string;
  lastVisible: boolean;
}

interface CachedCardHoverMetric {
  id: string;
  label: string;
  bounds: Bounds;
  pinned: boolean;
}

/**
 * DOM controller for the 2D Local Map's `#map-hud` screen-space overlay and zero-reflow directory handle updates.
 * Reads DOM geometry ONLY inside `syncFromDom()` (after layout/render/move) and projects purely arithmetically on
 * every `update()` camera frame.
 */
export class FarZoomOverlay {
  private readonly hud: HTMLElement;
  private readonly viewport: HTMLElement;
  private readonly container: HTMLElement;
  private readonly onActivatePin: (nodeId: string) => void;

  private handles: CachedHandleDom[] = [];
  private pinnedCards: PinnedCardMetric[] = [];
  private cardsById = new Map<string, CachedCardHoverMetric>();
  private pinPillElements = new Map<string, HTMLButtonElement>();
  private hoverPill: HTMLDivElement | null = null;
  private hoveredCardId: string | null = null;
  private lastCamera: MapTransform = { x: 0, y: 0, k: 1 };
  private lastFrame: Frame = { width: 0, height: 0 };
  private lastSafe: SafeRect = { left: 0, top: 0, right: 0, bottom: 0 };
  private measureCanvas: CanvasRenderingContext2D | null = null;

  constructor(options: {
    hud: HTMLElement;
    viewport: HTMLElement;
    container: HTMLElement;
    onActivatePin: (nodeId: string) => void;
  }) {
    this.hud = options.hud;
    this.viewport = options.viewport;
    this.container = options.container;
    this.onActivatePin = options.onActivatePin;
  }

  /** Measure text width at the directory handle's reading font without touching DOM layout. */
  private measureText(text: string, font: string, letterSpacing = "0px"): number {
    if (!this.measureCanvas) {
      const canvas = document.createElement("canvas");
      this.measureCanvas = canvas.getContext("2d");
    }
    const ctx = this.measureCanvas;
    if (!ctx) return text.length * 7.2;
    ctx.font = font;
    ctx.letterSpacing = letterSpacing;
    return ctx.measureText(text).width;
  }

  /**
   * Snapshot unscaled map-space boxes for all directory handles and cards once after layout or DOM mutation.
   * Must NOT be called on pan/zoom frames.
   */
  public syncFromDom(primaryId: string | null, pinnedIds: ReadonlySet<string>): void {
    this.handles = [];
    this.pinnedCards = [];
    this.cardsById.clear();

    const pinnedDirs = new Set<string>();
    withTransformReset(this.container, origin => {
      for (const card of this.container.querySelectorAll<HTMLElement>(".node-card")) {
        const id = card.dataset.id ?? "";
        if (!id) continue;
        const rect = card.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        const left = rect.left - origin.left;
        const top = rect.top - origin.top;
        const bounds: Bounds = { left, top, right: left + rect.width, bottom: top + rect.height, width: rect.width, height: rect.height };
        const nameEl = card.querySelector<HTMLElement>(".node-name, .local-file-name-text");
        const label = (nameEl?.textContent ?? id.split("/").pop() ?? id).trim();
        const pinned = card.classList.contains("file-pinned") || pinnedIds.has(id);
        this.cardsById.set(id, { id, label, bounds, pinned });
        if (pinned) {
          const slash = id.lastIndexOf("/");
          let dir = slash > 0 ? id.slice(0, slash) : "";
          while (dir) {
            pinnedDirs.add(dir);
            const next = dir.lastIndexOf("/");
            dir = next > 0 ? dir.slice(0, next) : "";
          }
          const estimatedPillWidth = Math.max(54, Math.min(220, Math.ceil(this.measureText(label, '600 11px "Segoe UI", system-ui, sans-serif')) + 30));
          this.pinnedCards.push({
            id,
            label,
            bounds,
            isPrimary: id === primaryId,
            estimatedPillWidth
          });
        }
      }

      // Snapshot every opened directory handle once in unscaled map units.
      for (const label of this.container.querySelectorAll<HTMLElement>(".local-directory-label")) {
        const directory = label.dataset.directory ?? "";
        if (!directory) continue;
        const rect = label.getBoundingClientRect();
        const width = parseFloat(label.style.width) || rect.width;
        if (width <= 0) continue;
        const left = rect.left - origin.left;
        const top = rect.top - origin.top;

        const parentSpan = label.querySelector<HTMLElement>(".local-directory-parent");
        const leafSpan = label.querySelector<HTMLElement>(".local-directory-leaf");
        const leafStyle = leafSpan ? getComputedStyle(leafSpan) : getComputedStyle(label);
        const leafFont = `${leafStyle.fontStyle || "normal"} ${leafStyle.fontWeight || "600"} ${leafStyle.fontSize || "13px"} ${leafStyle.fontFamily || "sans-serif"}`;
        const leafSpacing = leafStyle.letterSpacing === "normal" ? "0px" : leafStyle.letterSpacing;
        const parentStyle = parentSpan ? getComputedStyle(parentSpan) : getComputedStyle(label);
        const parentFont = `${parentStyle.fontStyle || "normal"} ${parentStyle.fontWeight || "400"} ${parentStyle.fontSize || "13px"} ${parentStyle.fontFamily || "sans-serif"}`;
        const parentSpacing = parentStyle.letterSpacing === "normal" ? "0px" : parentStyle.letterSpacing;

        const leafText = leafSpan?.textContent ?? "";
        const domDirName = parseFloat(label.style.getPropertyValue("--dir-name")) || 0;
        const leafWidth = Math.max(domDirName, HANDLE_INDENT + Math.ceil(this.measureText(leafText, leafFont, leafSpacing)));

        const fullParent = parentSpan?.dataset.fullParent ?? "";
        const parentCandidates: ParentPathCandidate[] = [];
        if (fullParent) {
          parentCandidates.push({ text: fullParent, width: Math.ceil(this.measureText(fullParent, parentFont, parentSpacing)) });
          const parts = fullParent.split("/").filter(Boolean);
          for (let start = 1; start < parts.length; start += 1) {
            const text = `\u2026/${parts.slice(start).join("/")}/`;
            parentCandidates.push({ text, width: Math.ceil(this.measureText(text, parentFont, parentSpacing)) });
          }
        }

        const row = label.querySelector<HTMLElement>(".local-directory-row");
        const hasRowCells = Boolean(row?.classList.contains("local-directory-row--cells"));
        const rawCellsWords = hasRowCells ? Math.min(parseFloat(label.style.getPropertyValue("--cells-words")) || 0, 56) : 0;
        const cellsNear = label.dataset.hiddenLook !== "under" && rawCellsWords > 0 ? rawCellsWords + 6 : 0;
        // At far zoom (`data-far-handles="true"`), hidden-file cells move inline even when `hiddenLook="under"`.
        const cellsFar = rawCellsWords > 0 ? rawCellsWords + 8 : 0;
        const hasAncestry = Boolean(label.querySelector(".local-directory-controls > .local-directory-ancestors"));
        const controlsNear = (hasAncestry ? 54 : 28) + cellsNear;
        const controlsFar = 28 + cellsFar;
        const joinedWidth = parseFloat(label.style.getPropertyValue("--dir-joined")) || 0;

        const depth = directory.split("/").filter(Boolean).length;
        const metric: DirectoryHandleMetric = {
          directory,
          left,
          top,
          width,
          depth,
          hasPinnedDescendant: pinnedDirs.has(directory),
          leafWidth,
          controlsNear,
          controlsFar,
          ...(joinedWidth > 0 ? { joinedWidth } : null),
          parentCandidates
        };
        this.handles.push({
          metric,
          label,
          parentSpan,
          lastScale: Number.NaN,
          lastFarChrome: false,
          lastParentText: parentSpan?.textContent ?? "",
          lastVisible: true
        });
      }
    });

    // Reconcile pin pill button pool in `#map-hud` so `update()` only flips `transform` & `hidden`.
    const activeIds = new Set(this.pinnedCards.map(p => p.id));
    for (const [id, button] of this.pinPillElements) {
      if (!activeIds.has(id)) {
        button.remove();
        this.pinPillElements.delete(id);
      }
    }
    for (const pin of this.pinnedCards) {
      let button = this.pinPillElements.get(pin.id);
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "local-pin-pill";
        button.dataset.pinPill = "true";
        button.dataset.pinned = "true";
        button.dataset.nodeId = pin.id;
        button.dataset.copyFile = pin.id;
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          this.onActivatePin(pin.id);
        });
        this.hud.appendChild(button);
        this.pinPillElements.set(pin.id, button);
      }
      button.classList.toggle("local-pin-pill--primary", pin.isPrimary);
      button.title = `Pinned: ${pin.id}`;
      button.setAttribute("aria-label", `Focus pinned file ${pin.label}`);
      button.innerHTML = `${PIN_ICON_SVG}<span class="local-pin-pill__name"></span>`;
      const nameSpan = button.querySelector<HTMLElement>(".local-pin-pill__name");
      if (nameSpan) nameSpan.textContent = pin.label;
      button.hidden = true;
    }
  }

  /** Track hovered card ID for far-zoom unpinned hover pill (`k < 0.65`). */
  public setHoveredCard(cardId: string | null): void {
    if (this.hoveredCardId === cardId) return;
    this.hoveredCardId = cardId;
    this.renderHoverPill();
  }

  /** Clear all HUD elements when the map is emptied. */
  public clear(): void {
    this.handles = [];
    this.pinnedCards = [];
    this.cardsById.clear();
    for (const button of this.pinPillElements.values()) button.remove();
    this.pinPillElements.clear();
    if (this.hoverPill) {
      this.hoverPill.remove();
      this.hoverPill = null;
    }
    this.hoveredCardId = null;
  }

  /**
   * Project cached geometry for the current camera transform. Pure arithmetic — performs ZERO DOM layout reads.
   */
  public update(camera: MapTransform, frame: Frame, safe: SafeRect): void {
    this.lastCamera = camera;
    this.lastFrame = frame;
    this.lastSafe = safe;

    // 1. Update screen-space pin pills below PIN_PILL_THRESHOLD first so directory handles can yield cleanly around them.
    const pillPositions = computePinPillPositions(this.pinnedCards, camera, frame, safe);
    const pillObstacles: ScreenBox[] = [];
    const shownIds = new Set<string>();
    for (const pos of pillPositions) {
      const button = this.pinPillElements.get(pos.id);
      if (!button) continue;
      shownIds.add(pos.id);
      if (button.hidden) button.hidden = false;
      button.style.transform = `translate3d(${pos.left}px, ${pos.top}px, 0)`;
      pillObstacles.push({
        left: pos.left,
        top: pos.top,
        right: pos.left + pos.width,
        bottom: pos.top + PIN_PILL_HEIGHT
      });
    }
    for (const [id, button] of this.pinPillElements) {
      if (!shownIds.has(id) && !button.hidden) button.hidden = true;
    }

    // 2. Update directory handles (scale, whole-segment parent text, per-label far-chrome flag, collision culling).
    // Attributes are written directly onto each contained `.local-directory-label` (never `#map-container`) so
    // crossing the far-chrome threshold never invalidates style across card/symbol subtrees.
    if (this.handles.length) {
      const placements = computeDirectoryHandleLayout(
        this.handles.map(h => h.metric),
        camera,
        pillObstacles
      );
      for (let i = 0; i < this.handles.length; i += 1) {
        const entry = this.handles[i];
        const next = placements[i];
        if (entry.lastScale !== next.scale) {
          entry.label.style.setProperty("--dir-scale", String(next.scale));
          entry.lastScale = next.scale;
        }
        if (entry.lastVisible !== next.visible) {
          if (next.visible) entry.label.removeAttribute("data-handle-culled");
          else entry.label.setAttribute("data-handle-culled", "true");
          entry.lastVisible = next.visible;
        }
        if (entry.lastFarChrome !== next.farChrome) {
          if (next.farChrome) entry.label.setAttribute("data-far-handles", "true");
          else entry.label.removeAttribute("data-far-handles");
          entry.lastFarChrome = next.farChrome;
        }
        if (entry.parentSpan && entry.lastParentText !== next.parentText) {
          entry.parentSpan.textContent = next.parentText;
          entry.lastParentText = next.parentText;
        }
      }
    }

    // 3. Update far-zoom unpinned hover pill if active.
    this.renderHoverPill();
  }

  private renderHoverPill(): void {
    const id = this.hoveredCardId;
    const card = id ? this.cardsById.get(id) : undefined;
    const shouldShow = Boolean(card && !card.pinned && this.lastCamera.k < HOVER_PILL_THRESHOLD && this.lastFrame.width > 0);
    if (!shouldShow || !card) {
      if (this.hoverPill && !this.hoverPill.hidden) this.hoverPill.hidden = true;
      return;
    }
    if (!this.hoverPill) {
      this.hoverPill = document.createElement("div");
      this.hoverPill.className = "local-hover-pill";
      this.hoverPill.dataset.hoverPill = "true";
      this.hoverPill.setAttribute("aria-hidden", "true");
      this.hud.appendChild(this.hoverPill);
    }
    if (this.hoverPill.textContent !== card.label) this.hoverPill.textContent = card.label;
    const k = this.lastCamera.k;
    const cardLeft = this.lastCamera.x + card.bounds.left * k;
    const cardRight = this.lastCamera.x + card.bounds.right * k;
    const cardTop = this.lastCamera.y + card.bounds.top * k;
    const estimatedW = Math.min(220, Math.max(48, card.label.length * 7 + 18));
    const minLeft = this.lastSafe.left + PILL_SAFE_INSET;
    const maxRight = Math.max(minLeft + 40, this.lastSafe.right - PILL_SAFE_INSET);
    const minTop = this.lastSafe.top + PILL_SAFE_INSET;
    const maxBottom = Math.max(minTop + PIN_PILL_HEIGHT, this.lastSafe.bottom - PILL_SAFE_INSET);
    const left = Math.max(minLeft, Math.min((cardLeft + cardRight) / 2 - estimatedW / 2, maxRight - estimatedW));
    const top = Math.max(minTop, Math.min(cardTop - PIN_PILL_HEIGHT - 4, maxBottom - PIN_PILL_HEIGHT));
    this.hoverPill.style.transform = `translate3d(${Math.round(left * 10) / 10}px, ${Math.round(top * 10) / 10}px, 0)`;
    if (this.hoverPill.hidden) this.hoverPill.hidden = false;
  }
}
