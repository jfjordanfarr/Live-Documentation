/**
 * Pure, DOM-free choreography, 2D smooth-min concave SDF marching-squares engine,
 * and Canvas2D renderer for Track 3's Tandem 3D Flow <-> 2D Isolate Fold/Untangle Trial.
 *
 * Reuses real Explorer geometry (`perspectiveGeometry.ts`, `membrane-outline.ts`, `branch-motion.ts`)
 * and guarantees exact `0.00 px` endpoint anchoring at `t = 0` (settled 3D Flow) and `t = 1`
 * (canonical 2D Isolate) across all four matched variants (`A`, `B`, `C`, `D`).
 */
import { easeInOutCubic } from "../../../../../../../packages/explorer/src/client/views/localView/branch-motion";
import {
  directoryOpacity,
  gatherWire,
  perspectivePhases,
  tiltedMap,
  tokenLabelPresence,
  transitionEase,
  type TransitionPoint
} from "../../../../../../../packages/explorer/src/client/views/perspectiveGeometry";
import type {
  CapturedCard2D,
  CapturedDir2D,
  CapturedLink3D,
  CapturedNode3D,
  CapturedScenario,
  CapturedWire2D
} from "./capture.mts";

export type VariantId = "A" | "B" | "C" | "D";

export interface TrialPalette {
  groundPage: string;
  groundDeep: string;
  groundSurface: string;
  groundCard: string;
  groundScene: string;
  groundShade: string;
  groundSheen: string;
  lineBorder: string;
  lineMembrane: string;
  textStrong: string;
  textNormal: string;
  textMuted: string;
  textSubtle: string;
  roleOffers: string;
  roleUses: string;
  stateSelected: string;
  skin: string;
  wire: string;
  travellingName: string;
  kindImplementation: string;
  kindTest: string;
  kindDocument: string;
  kindAsset: string;
  hasTests: string;
  hasDocs: string;
  doorwayBeam: string;
  doorwayWash: string;
  doorwayText: string;
  lightGround: boolean;
}

export interface VariantMeta {
  id: VariantId;
  shortLabel: string;
  fullTitle: string;
}

export const VARIANTS: readonly VariantMeta[] = [
  { id: "A", shortLabel: "A · Dissolve", fullTitle: "A · Dissolve-and-reveal (HEAD baseline)" },
  { id: "B", shortLabel: "B · Fission", fullTitle: "B · Pinch-and-split fission (0 ms blackout)" },
  { id: "C", shortLabel: "C · Soft wash", fullTitle: "C · Soft connectivity wash + early contours" },
  { id: "D", shortLabel: "D · Hybrid", fullTitle: "D · Hybrid fission + severed-bridge wash" }
];

// ─── Colour Helpers (Zero Hardcoded Palette Literals) ───────────────────────

function hexToRgb(color: string): [number, number, number] {
  const trimmed = color.trim();
  if (trimmed.startsWith("rgb")) {
    const parts = trimmed.match(/\d+/g);
    if (parts && parts.length >= 3) {
      return [Number(parts[0]) & 255, Number(parts[1]) & 255, Number(parts[2]) & 255];
    }
  }
  const clean = trimmed.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean;
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbaOf(color: string, alpha: number): string {
  const [r, g, b] = hexToRgb(color);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

function mixHex(a: string, b: string, t: number): string {
  const u = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 + (r2 - r1) * u);
  const g = Math.round(g1 + (g2 - g1) * u);
  const bl = Math.round(b1 + (b2 - b1) * u);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${bl.toString(16).padStart(2, "0")}`;
}

function kindColor(palette: TrialPalette, arch: CapturedCard2D["archetype"]): string {
  if (arch === "test") return palette.kindTest;
  if (arch === "document") return palette.kindDocument;
  if (arch === "asset") return palette.kindAsset;
  return palette.kindImplementation;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/** Crisp ellipsis truncation using `measureText` — never horizontally squashes glyphs with `fillText(..., maxWidth)`. */
function truncateText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (maxW <= 6 || !text) return "";
  if (ctx.measureText(text).width <= maxW) return text;
  const ell = "…";
  const ellW = ctx.measureText(ell).width;
  if (ellW >= maxW) return "";
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(text.slice(0, mid)).width + ellW <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? text.slice(0, lo) + ell : "";
}

/** Module-level cached half-res offscreen buffer for non-stacking Gaussian wash compositing (0 per-frame GC). */
let cachedWashCanvas: HTMLCanvasElement | null = null;
let cachedWashCtx: CanvasRenderingContext2D | null = null;

function getWashBuffer(stageW: number, stageH: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; scale: number } | null {
  if (typeof document === "undefined") return null;
  const scale = 0.5;
  const w = Math.max(64, Math.round(stageW * scale));
  const h = Math.max(64, Math.round(stageH * scale));
  if (!cachedWashCanvas) {
    cachedWashCanvas = document.createElement("canvas");
    cachedWashCtx = cachedWashCanvas.getContext("2d");
  }
  if (!cachedWashCanvas || !cachedWashCtx) return null;
  if (cachedWashCanvas.width !== w || cachedWashCanvas.height !== h) {
    cachedWashCanvas.width = w;
    cachedWashCanvas.height = h;
  }
  cachedWashCtx.setTransform(scale, 0, 0, scale, 0, 0);
  cachedWashCtx.clearRect(0, 0, stageW, stageH);
  return { canvas: cachedWashCanvas, ctx: cachedWashCtx, scale };
}

function polygonAreaAbs(pts: readonly TransitionPoint[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

function pointInPolygon(pt: TransitionPoint, poly: readonly TransitionPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const cross = ((yi > pt.y) !== (yj > pt.y))
      && (pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi);
    if (cross) inside = !inside;
  }
  return inside;
}

// ─── Pure 2D Smooth-Min Concave SDF + Marching-Squares Isoline Engine ───────

function smin(a: number, b: number, k: number): number {
  if (k <= 1e-4) return Math.min(a, b);
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b * (1 - h) + a * h - k * h * (1 - h);
}

function sdRoundedBox(px: number, py: number, cx: number, cy: number, hx: number, hy: number, r: number): number {
  const rad = Math.min(r, hx, hy);
  const qx = Math.abs(px - cx) - (hx - rad);
  const qy = Math.abs(py - cy) - (hy - rad);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - rad;
}

function sdPolygon(px: number, py: number, poly: readonly TransitionPoint[]): number {
  const n = poly.length;
  if (n < 3) return Infinity;
  let d2 = Infinity;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = poly[j].x, ay = poly[j].y;
    const bx = poly[i].x, by = poly[i].y;
    const ex = bx - ax, ey = by - ay;
    const wx = px - ax, wy = py - ay;
    const denom = ex * ex + ey * ey;
    const u = denom > 1e-6 ? clamp01((wx * ex + wy * ey) / denom) : 0;
    const dx = wx - ex * u;
    const dy = wy - ey * u;
    const segD2 = dx * dx + dy * dy;
    if (segD2 < d2) d2 = segD2;
    if (((ay > py) !== (by > py)) && (px < ((bx - ax) * (py - ay)) / (by - ay + 1e-12) + ax)) {
      inside = !inside;
    }
  }
  const dist = Math.sqrt(d2);
  return inside ? -dist : dist;
}

function downsampleClosedPolygon(pts: readonly TransitionPoint[], maxVerts: number): TransitionPoint[] {
  if (pts.length <= maxVerts) return [...pts];
  const out: TransitionPoint[] = [];
  const step = pts.length / maxVerts;
  for (let i = 0; i < maxVerts; i++) {
    out.push(pts[Math.floor(i * step)]);
  }
  return out;
}

function sdCapsule(px: number, py: number, ax: number, ay: number, bx: number, by: number, r: number): number {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay;
  const h = denom > 1e-6 ? Math.max(0, Math.min(1, (pax * bax + pay * bay) / denom)) : 0;
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}

interface SdfPrimitive {
  cx: number;
  cy: number;
  hx: number;
  hy: number;
  r: number;
}

interface SdfBond {
  sourceId: string;
  targetId: string;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r: number;
  crossFolder: boolean;
}

interface MarchingLoop {
  points: TransitionPoint[];
}

/**
 * Extracts smooth closed contours (`f(x, y) = 0`) from a 2D scalar field using marching squares
 * with linear edge interpolation, exact segment chaining, and 2-pass Chaikin smoothing.
 */
function extractContours(
  evalField: (x: number, y: number) => number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  nx: number,
  ny: number
): MarchingLoop[] {
  const cols = nx + 1;
  const rows = ny + 1;
  const dx = (maxX - minX) / nx;
  const dy = (maxY - minY) / ny;
  const values = new Float32Array(cols * rows);
  for (let iy = 0; iy < rows; iy++) {
    const y = minY + iy * dy;
    const rowOff = iy * cols;
    for (let ix = 0; ix < cols; ix++) {
      values[rowOff + ix] = evalField(minX + ix * dx, y);
    }
  }

  // Edge table: edges 0=top(0-1), 1=right(1-2), 2=bottom(2-3), 3=left(3-0); corners: 0=TL, 1=TR, 2=BR, 3=BL
  const CASE_EDGES: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [],             // 0
    [[3, 2]],       // 1: BL
    [[2, 1]],       // 2: BR
    [[3, 1]],       // 3: BL+BR
    [[1, 0]],       // 4: TR
    [[3, 0], [1, 2]], // 5: saddle BL+TR
    [[2, 0]],       // 6: BR+TR
    [[3, 0]],       // 7: all except TL
    [[0, 3]],       // 8: TL
    [[0, 2]],       // 9: TL+BL
    [[0, 1], [2, 3]], // 10: saddle TL+BR
    [[0, 1]],       // 11: all except TR
    [[1, 3]],       // 12: TL+TR
    [[1, 2]],       // 13: all except BR
    [[2, 3]],       // 14: all except BL
    []              // 15
  ];

  const interp = (v0: number, v1: number): number => {
    const d = v1 - v0;
    return Math.abs(d) > 1e-6 ? Math.max(0.02, Math.min(0.98, -v0 / d)) : 0.5;
  };

  interface Seg { aKey: string; bKey: string; ax: number; ay: number; bx: number; by: number }
  const segments: Seg[] = [];

  for (let iy = 0; iy < ny; iy++) {
    const y0 = minY + iy * dy;
    const y1 = y0 + dy;
    const row0 = iy * cols;
    const row1 = row0 + cols;
    for (let ix = 0; ix < nx; ix++) {
      const vTL = values[row0 + ix];
      const vTR = values[row0 + ix + 1];
      const vBR = values[row1 + ix + 1];
      const vBL = values[row1 + ix];
      const mask = (vBL < 0 ? 1 : 0) | (vBR < 0 ? 2 : 0) | (vTR < 0 ? 4 : 0) | (vTL < 0 ? 8 : 0);
      if (mask === 0 || mask === 15) continue;
      const x0 = minX + ix * dx;
      const x1 = x0 + dx;
      const pairs = CASE_EDGES[mask];
      const edgePt = (e: number): { key: string; x: number; y: number } => {
        if (e === 0) {
          const u = interp(vTL, vTR);
          return { key: `h:${ix}:${iy}`, x: x0 + u * dx, y: y0 };
        }
        if (e === 1) {
          const u = interp(vTR, vBR);
          return { key: `v:${ix + 1}:${iy}`, x: x1, y: y0 + u * dy };
        }
        if (e === 2) {
          const u = interp(vBL, vBR);
          return { key: `h:${ix}:${iy + 1}`, x: x0 + u * dx, y: y1 };
        }
        const u = interp(vTL, vBL);
        return { key: `v:${ix}:${iy}`, x: x0, y: y0 + u * dy };
      };
      for (const [eA, eB] of pairs) {
        const pA = edgePt(eA);
        const pB = edgePt(eB);
        segments.push({ aKey: pA.key, bKey: pB.key, ax: pA.x, ay: pA.y, bx: pB.x, by: pB.y });
      }
    }
  }

  // Chain segments into closed loops
  const adj = new Map<string, number[]>();
  const addAdj = (k: string, idx: number): void => {
    const list = adj.get(k);
    if (list) list.push(idx);
    else adj.set(k, [idx]);
  };
  for (let i = 0; i < segments.length; i++) {
    addAdj(segments[i].aKey, i);
    addAdj(segments[i].bKey, i);
  }

  const used = new Uint8Array(segments.length);
  const loops: MarchingLoop[] = [];
  for (let i = 0; i < segments.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const pts: TransitionPoint[] = [{ x: segments[i].ax, y: segments[i].ay }, { x: segments[i].bx, y: segments[i].by }];
    let curKey = segments[i].bKey;
    const startKey = segments[i].aKey;
    let guard = 0;
    while (curKey !== startKey && guard++ < segments.length) {
      const nexts = adj.get(curKey);
      if (!nexts) break;
      let picked = -1;
      for (const cand of nexts) {
        if (!used[cand]) { picked = cand; break; }
      }
      if (picked < 0) break;
      used[picked] = 1;
      const seg = segments[picked];
      if (seg.aKey === curKey) {
        pts.push({ x: seg.bx, y: seg.by });
        curKey = seg.bKey;
      } else {
        pts.push({ x: seg.ax, y: seg.ay });
        curKey = seg.aKey;
      }
    }
    if (pts.length >= 6) {
      // 2-pass Chaikin corner-cutting smooth for glass-smooth organic curves
      let smoothed = pts;
      for (let pass = 0; pass < 2; pass++) {
        const next: TransitionPoint[] = [];
        const n = smoothed.length;
        for (let k = 0; k < n; k++) {
          const p0 = smoothed[k];
          const p1 = smoothed[(k + 1) % n];
          next.push({ x: p0.x * 0.75 + p1.x * 0.25, y: p0.y * 0.75 + p1.y * 0.25 });
          next.push({ x: p0.x * 0.25 + p1.x * 0.75, y: p0.y * 0.25 + p1.y * 0.75 });
        }
        smoothed = next;
      }
      loops.push({ points: smoothed });
    }
  }
  if (loops.length <= 1) return loops;
  // Discard interior cavity/donut holes enclosed inside a strictly larger outer contour so the
  // 3D Flow Tunnel reads as one pure hole-free silhouette while keeping every disjoint outer lobe.
  const ranked = loops
    .map(loop => ({ loop, area: polygonAreaAbs(loop.points) }))
    // Reject sub-cell Nyquist aliasing droplets (`< 260 px^2`; even the smallest single-file pod is `> 1,400 px^2`)
    .filter(item => item.area >= 260)
    .sort((a, b) => b.area - a.area);
  const outerLoops: MarchingLoop[] = [];
  for (const item of ranked) {
    const probe = item.loop.points[0];
    const isInteriorHole = outerLoops.some(outer => pointInPolygon(probe, outer.points));
    if (!isInteriorHole) outerLoops.push(item.loop);
  }
  return outerLoops;
}

// ─── Computed Frame Geometry & Quantitative Endpoint/Continuity Oracle ──────

export interface FilePose {
  id: string;
  card: CapturedCard2D;
  node3D: CapturedNode3D;
  /** Screen position of the travelling file token/card-title center. */
  x: number;
  y: number;
  /** Morphing bounding box (exact 3D circle at t=0, exact 2D card at t=1). */
  boxCx: number;
  boxCy: number;
  boxHx: number;
  boxHy: number;
  boxRadius: number;
  sphereRadius: number;
  cardOpacity: number;
  sphereOpacity: number;
  tiltScaleY: number;
  tiltScaleX: number;
  pillOpacity: number;
}

export interface FrameTelemetry {
  variant: VariantId;
  t: number;
  /** Effective visible grouping contour alpha in `[0, 1]` (0 => mid-flight blackout). */
  contourVisibility: number;
  /** Number of distinct topological SDF loops currently drawn (tracks monotonic `1 -> N` fission). */
  sdfLoopCount: number;
  /** Total alpha-weighted area (`px^2`) of active grouping contours for 60 fps `C^1` pop detection. */
  contourAreaPx2: number;
  /** Exact count of overlapping travelling pill pairs or pill-over-sphere overlaps on this frame (target: 0). */
  labelOverlapCount: number;
  /** Maximum distance (`px`) any drawn travelling pill sits from its own sphere edge. */
  maxPillAnchorDistPx: number;
  /** Live screen positions of focal card and landmark cards (for 60 fps `Cards / Glance` speed audit). */
  focalCenter: TransitionPoint;
  landmarkCenters: Record<string, TransitionPoint>;
  /** Maximum card corner/center drift at endpoints (`0.00 px` invariant at `t=0` and `t=1`). */
  maxEndpointErrorPx: number;
}

export function computeFilePoses(scenario: CapturedScenario, t: number): {
  progress: number;
  fold: number;
  move: number;
  background: number;
  plane: ReturnType<typeof tiltedMap>;
  poses: Map<string, FilePose>;
} {
  const clamped = Math.max(0, Math.min(1, t));
  // progress = 1 at 3D Flow (t = 0), progress = 0 at 2D Isolate (t = 1)
  const progress = 1 - clamped;
  const { fold, move, background } = perspectivePhases(progress);
  const focusCard = scenario.cards2D.find(c => c.id === scenario.focusId) ?? scenario.cards2D[0];
  const pivot: TransitionPoint = { x: focusCard.titleX, y: focusCard.titleY };
  const plane = tiltedMap(progress, pivot, scenario.stageH);
  const nodeMap = new Map(scenario.nodes3D.map(n => [n.id, n]));
  const poses = new Map<string, FilePose>();

  // Smooth card-box unfold factor: 0 at 3D sphere, 1 at flat 2D card
  const unfold = 1 - fold;
  const tiltTurn = transitionEase(progress / 0.35);
  const tiltScaleY = Math.cos((52 * Math.PI / 180) * tiltTurn);

  for (const card of scenario.cards2D) {
    const node3D = nodeMap.get(card.id)!;
    const p2Title = plane.project({ x: card.titleX, y: card.titleY });
    const p2Center = plane.project({ x: card.x + card.w * 0.5, y: card.y + card.h * 0.5 });
    const p2TL = plane.project({ x: card.x, y: card.y });
    const p2BR = plane.project({ x: card.x + card.w, y: card.y + card.h });

    // Exact 0.00 px anchor at both t=0 (move=1 -> node3D) and t=1 (move=0, progress=0 -> exact card)
    const x = p2Title.x + (node3D.x - p2Title.x) * move;
    const y = p2Title.y + (node3D.y - p2Title.y) * move;
    const projHx = Math.max(node3D.radius, Math.abs(p2BR.x - p2TL.x) * 0.5);
    const projHy = Math.max(node3D.radius, Math.abs(p2BR.y - p2TL.y) * 0.5);

    // Scroll-unfold: stay centered RIGHT ON the travelling sphere `(x, y)` while `unfold = 0`,
    // then unfurl smoothly downward/outward into `p2Center` as the card opens (`unfold: 0 -> 1`).
    const boxCx = x + (p2Center.x - x) * unfold;
    const boxCy = y + (p2Center.y - y) * unfold;
    const boxHx = node3D.radius + (projHx - node3D.radius) * unfold;
    const boxHy = node3D.radius + (projHy - node3D.radius) * unfold;
    const boxRadius = node3D.radius + (7 - node3D.radius) * unfold;

    const tiltScaleX = card.w > 0 ? Math.abs(p2BR.x - p2TL.x) / card.w : 1;
    const cardOpacity = easeInOutCubic(clamp01((unfold - 0.04) / 0.78));
    const sphereOpacity = easeInOutCubic(clamp01((fold - 0.14) / 0.68));
    const pillOpacity = tokenLabelPresence(fold);

    poses.set(card.id, {
      id: card.id,
      card,
      node3D,
      x,
      y,
      boxCx,
      boxCy,
      boxHx,
      boxHy,
      boxRadius,
      sphereRadius: node3D.radius,
      cardOpacity,
      sphereOpacity,
      tiltScaleY,
      tiltScaleX,
      pillOpacity
    });
  }

  return { progress, fold, move, background, plane, poses };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawLoopPath(ctx: CanvasRenderingContext2D, pts: readonly TransitionPoint[]): void {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

/**
 * Renders one frame of a single variant (`A`, `B`, `C`, or `D`) onto a Canvas2D context in
 * logical stage coordinates (`scenario.stageW x scenario.stageH`).
 */
export function renderChoreographyFrame(
  ctx: CanvasRenderingContext2D,
  scenario: CapturedScenario,
  palette: TrialPalette,
  variant: VariantId,
  t: number,
  options: { highDetail?: boolean } = {}
): FrameTelemetry {
  const { stageW, stageH } = scenario;
  const clamped = Math.max(0, Math.min(1, t));
  const { progress, fold, move, background, plane, poses } = computeFilePoses(scenario, clamped);
  const gridNx = options.highDetail ? 148 : 96;
  const gridNy = options.highDetail ? 84 : 56;
  const maxDepth = Math.max(1, ...scenario.dirs2D.map(d => d.depth + 1));

  // 1. Background ground morph (exact 3D scene ground at t=0 -> exact 2D surface ground at t=1)
  ctx.fillStyle = mixHex(palette.groundSurface, palette.groundScene, background);
  ctx.fillRect(0, 0, stageW, stageH);

  // Subtle 3D Terrarium room vignette fading cleanly with background (t=0 -> t=1)
  if (background > 0.02) {
    const grad = ctx.createRadialGradient(stageW * 0.5, stageH * 0.44, 30, stageW * 0.5, stageH * 0.5, stageW * 0.62);
    if (palette.lightGround) {
      grad.addColorStop(0, rgbaOf(palette.groundCard, 0.24 * background));
      grad.addColorStop(1, rgbaOf(palette.groundShade, 0.06 * background));
    } else {
      grad.addColorStop(0, rgbaOf(palette.groundSheen, 0.035 * background));
      grad.addColorStop(1, rgbaOf(palette.groundShade, 0.28 * background));
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, stageW, stageH);
  }

  // Helper: project a directory's exact captured 2D outline polygon through `tiltedMap`
  const projectDirOutline = (dir: CapturedDir2D): TransitionPoint[] => {
    if (dir.outlinePoints.length >= 4) {
      return dir.outlinePoints.map(pt => plane.project(pt));
    }
    const p0 = plane.project({ x: dir.x, y: dir.y });
    const p1 = plane.project({ x: dir.x + dir.w, y: dir.y });
    const p2 = plane.project({ x: dir.x + dir.w, y: dir.y + dir.h });
    const p3 = plane.project({ x: dir.x, y: dir.y + dir.h });
    return [p0, p1, p2, p3];
  };

  // Helper: draw crisp native 2D Directory Contours (`membrane-outline.ts` captured polygons) + folder titles
  const drawNativeDirectories = (
    alphaOf: (dir: CapturedDir2D) => number,
    polyOf: (dir: CapturedDir2D) => TransitionPoint[] = projectDirOutline
  ): { maxAlpha: number; areaPx2: number } => {
    let maxAlpha = 0;
    let areaPx2 = 0;
    const sorted = [...scenario.dirs2D].sort((a, b) => a.depth - b.depth);
    for (const dir of sorted) {
      const a = Math.max(0, Math.min(1, alphaOf(dir)));
      if (a <= 0.006) continue;
      maxAlpha = Math.max(maxAlpha, a);
      const pts = polyOf(dir);
      const isParent = scenario.dirs2D.some(other => other.directory !== dir.directory && other.directory.startsWith(`${dir.directory}/`));
      if (!isParent) {
        areaPx2 += polygonAreaAbs(pts) * a;
      }
      drawLoopPath(ctx, pts);
      // Tonal depth stepping matching `local.css` (`0.012` depth 0, `0.022` depth 1)
      const fillBase = palette.lightGround
        ? (dir.depth === 0 ? 0.024 : 0.038)
        : (dir.depth === 0 ? 0.014 : 0.026);
      ctx.fillStyle = rgbaOf(palette.groundSheen, fillBase * a);
      ctx.fill();
      ctx.strokeStyle = rgbaOf(palette.lineMembrane, (palette.lightGround ? 0.92 : 0.95) * a);
      ctx.lineWidth = dir.depth === 0 ? 1.25 : 1.1;
      ctx.lineJoin = "round";
      ctx.stroke();

      // Subtle top-left corner bracket on nested contours (`depth >= 1`) matching `local.css:587`
      if (dir.depth >= 1) {
        let bx = Infinity, by = Infinity;
        for (const pt of pts) { bx = Math.min(bx, pt.x); by = Math.min(by, pt.y); }
        ctx.strokeStyle = rgbaOf(palette.lineMembrane, 0.72 * a);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx + 2, by + 12);
        ctx.lineTo(bx + 2, by + 2);
        ctx.lineTo(bx + 12, by + 2);
        ctx.stroke();
      }

      // Folder header label fading in smoothly once the contour stabilizes (`architecture` fits untruncated!)
      const lblAlpha = a * easeInOutCubic(clamp01((clamped - 0.64) / 0.26));
      if (lblAlpha > 0.02) {
        const lp = plane.project({ x: dir.labelX, y: dir.labelY });
        const rp = plane.project({ x: dir.x + dir.w - 2, y: dir.labelY });
        const maxLblW = Math.max(44, rp.x - lp.x + 4);
        ctx.save();
        ctx.font = `600 ${dir.depth === 0 ? 9.0 : 8.8}px system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = rgbaOf(palette.textMuted, lblAlpha);
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(truncateText(ctx, dir.label, maxLblW), lp.x + 1, lp.y);
        ctx.restore();
      }
    }
    return { maxAlpha, areaPx2 };
  };

  // Helper: card-hugging directory contour transform for Variant C (eliminates early dangling empty parallelograms!)
  const projectCardHuggingDirOutline = (dir: CapturedDir2D, hugFactor: number): TransitionPoint[] => {
    const target = projectDirOutline(dir);
    const h = clamp01(hugFactor);
    if (h <= 0.005) return target;
    let tx0 = Infinity, ty0 = Infinity, tx1 = -Infinity, ty1 = -Infinity;
    for (const pt of target) {
      tx0 = Math.min(tx0, pt.x); ty0 = Math.min(ty0, pt.y);
      tx1 = Math.max(tx1, pt.x); ty1 = Math.max(ty1, pt.y);
    }
    let lx0 = Infinity, ly0 = Infinity, lx1 = -Infinity, ly1 = -Infinity;
    for (const mid of dir.memberIds) {
      const mp = poses.get(mid);
      if (!mp) continue;
      lx0 = Math.min(lx0, mp.boxCx - mp.boxHx - 10);
      ly0 = Math.min(ly0, mp.boxCy - mp.boxHy - 10);
      lx1 = Math.max(lx1, mp.boxCx + mp.boxHx + 10);
      ly1 = Math.max(ly1, mp.boxCy + mp.boxHy + 10);
    }
    if (!Number.isFinite(lx0) || tx1 - tx0 < 2 || ty1 - ty0 < 2) return target;
    const x0 = tx0 + (lx0 - tx0) * h;
    const y0 = ty0 + (ly0 - ty0) * h;
    const x1 = tx1 + (lx1 - tx1) * h;
    const y1 = ty1 + (ly1 - ty1) * h;
    return target.map(pt => {
      const u = (pt.x - tx0) / (tx1 - tx0);
      const v = (pt.y - ty0) / (ty1 - ty0);
      return { x: x0 + u * (x1 - x0), y: y0 + v * (y1 - y0) };
    });
  };

  // Helper: draw Slice 2B styled concave SDF membrane loops with perceptual ΔL*-calibrated Dark & Paper contrast!
  const paintSdfLoops = (
    loops: readonly MarchingLoop[],
    alpha: number,
    dirBlend: number
  ): number => {
    if (alpha <= 0.006 || loops.length === 0) return 0;
    const b = clamp01(dirBlend);
    let totalArea = 0;
    for (const loop of loops) {
      totalArea += polygonAreaAbs(loop.points) * alpha;
      drawLoopPath(ctx, loop.points);
      // Calibrated ΔL* interior fill: keeps Dark mid-fission contours unmistakably readable at 1x even in 2x2!
      const fillFlow = palette.lightGround ? 0.088 : 0.115;
      const fillDir = palette.lightGround ? 0.036 : 0.028;
      const fillAlpha = (fillFlow + (fillDir - fillFlow) * b) * alpha;
      const fillTint = palette.lightGround
        ? mixHex(palette.groundShade, palette.groundSheen, b * 0.45)
        : mixHex(palette.skin, palette.groundSheen, b * 0.48);
      ctx.fillStyle = rgbaOf(fillTint, fillAlpha);
      ctx.fill();

      // Subtle inner Fresnel glow pass fading out cleanly as SDF squares into crisp 2D Directory Contour
      const fresnelA = (1 - b) * (palette.lightGround ? 0.13 : 0.19) * alpha;
      if (fresnelA > 0.006) {
        const fresnelTint = palette.lightGround ? mixHex(palette.skin, palette.groundShade, 0.30) : palette.skin;
        ctx.strokeStyle = rgbaOf(fresnelTint, fresnelA);
        ctx.lineWidth = palette.lightGround ? 4.0 : 4.4;
        ctx.lineJoin = "round";
        ctx.stroke();
      }

      // Crisp architectural rim stroke: keep Dark silver-pearl (#b4bcc8) vivid through fission,
      // only stepping down to `#3d3d45` hairline once cards are open (`b > 0.45`).
      const darkRimB = palette.lightGround ? b : easeInOutCubic(clamp01((b - 0.35) / 0.65));
      const flowRim = palette.lightGround ? mixHex(palette.skin, palette.groundShade, 0.38) : palette.skin;
      const rimColor = mixHex(flowRim, palette.lineMembrane, darkRimB);
      const rimFlow = palette.lightGround ? 0.70 : 0.78;
      const rimDir = palette.lightGround ? 0.92 : 0.94;
      ctx.strokeStyle = rgbaOf(rimColor, (rimFlow + (rimDir - rimFlow) * b) * alpha);
      ctx.lineWidth = (palette.lightGround ? 1.55 : 1.75) + (1.15 - (palette.lightGround ? 1.55 : 1.75)) * b;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
    return totalArea;
  };

  // Helper: compute live bounds + primitives + bonds for SDF evaluation
  const buildLiveSdfData = (crossBondScale: number, padExtra: number) => {
    const prims: SdfPrimitive[] = [];
    const primById = new Map<string, SdfPrimitive>();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const pose of poses.values()) {
      const p: SdfPrimitive = {
        cx: pose.boxCx,
        cy: pose.boxCy,
        hx: pose.boxHx + padExtra,
        hy: pose.boxHy + padExtra,
        r: Math.min(pose.boxRadius + padExtra * 0.65, pose.boxHx + padExtra, pose.boxHy + padExtra)
      };
      prims.push(p);
      primById.set(pose.id, p);
      minX = Math.min(minX, p.cx - p.hx);
      minY = Math.min(minY, p.cy - p.hy);
      maxX = Math.max(maxX, p.cx + p.hx);
      maxY = Math.max(maxY, p.cy + p.hy);
    }
    const bonds: SdfBond[] = [];
    for (const link of scenario.links3D) {
      const pa = primById.get(link.source);
      const pb = primById.get(link.target);
      if (!pa || !pb) continue;
      const strength = link.crossFolder ? crossBondScale : 1;
      if (strength <= 0.01) continue;
      const weightBoost = Math.min(1.45, 0.92 + 0.16 * Math.log2(Math.max(1, link.count)));
      bonds.push({
        sourceId: link.source,
        targetId: link.target,
        ax: pa.cx,
        ay: pa.cy,
        bx: pb.cx,
        by: pb.cy,
        r: (link.crossFolder ? 11.5 * strength : 13.0) * weightBoost,
        crossFolder: link.crossFolder
      });
    }
    const margin = 44;
    return {
      prims,
      primById,
      bonds,
      minX: Math.max(8, minX - margin),
      minY: Math.max(8, minY - margin),
      maxX: Math.min(stageW - 8, maxX + margin),
      maxY: Math.min(stageH - 8, maxY + margin)
    };
  };

  // Helper: evaluate exact tilted directory SDF directly against the single connected `membrane-outline.ts` polygon!
  // Guarantees every leaf directory morphs into ONE unified stepped contour (never fracturing across multi-column gaps!).
  const makeDirectorySdf = (dir: CapturedDir2D): ((x: number, y: number) => number) => {
    const projectedPoly = downsampleClosedPolygon(projectDirOutline(dir), 32);
    return (x: number, y: number): number => sdPolygon(x, y, projectedPoly);
  };

  // Helper: sleek, tight non-stacking offscreen Gaussian wash for Variant C (calibrated for Dark & Paper — zero white puff cloud!)
  const drawSoftConnectivityWash = (strength: number): void => {
    if (strength <= 0.006) return;
    const buf = getWashBuffer(stageW, stageH);
    const washTint = palette.lightGround
      ? mixHex(palette.roleOffers, palette.skin, 0.42)
      : mixHex(palette.roleOffers, palette.skin, 0.32);

    if (buf) {
      const wctx = buf.ctx;
      wctx.save();
      wctx.fillStyle = washTint;
      wctx.strokeStyle = washTint;
      wctx.lineCap = "round";
      // Sleek Flow-bond-hugging solid silhouette at opacity=1 so overlapping links NEVER stack!
      for (const pose of poses.values()) {
        const rx = pose.boxHx + 10;
        const ry = pose.boxHy + 10;
        drawRoundedRectPath(wctx, pose.boxCx - rx, pose.boxCy - ry, rx * 2, ry * 2, Math.min(rx, ry));
        wctx.fill();
      }
      for (const link of scenario.links3D) {
        const pa = poses.get(link.source);
        const pb = poses.get(link.target);
        if (!pa || !pb) continue;
        wctx.lineWidth = Math.min(24, 15 + 3.2 * Math.log2(Math.max(1, link.count)));
        wctx.beginPath();
        wctx.moveTo(pa.boxCx, pa.boxCy);
        wctx.lineTo(pb.boxCx, pb.boxCy);
        wctx.stroke();
      }
      wctx.restore();

      ctx.save();
      ctx.filter = "blur(11px)";
      ctx.globalAlpha = strength;
      ctx.drawImage(buf.canvas, 0, 0, stageW, stageH);
      ctx.restore();
    }
  };

  // Precompute live gathered polylines for every 2D wire (shared cleanly by BOTH the wire layer
  // AND Variant D's routed severed-bridge wash so Variant D follows open inter-folder channels instead
  // of slashing straight across unrelated intermediate cards on dense graphs like `history`!).
  const cardById = new Map(scenario.cards2D.map(c => [c.id, c]));
  const liveWireMap = new Map<string, TransitionPoint[][]>();
  const computeLiveWirePoints = (wire: CapturedWire2D): TransitionPoint[] | null => {
    const provider = cardById.get(wire.targetId);
    const consumer = cardById.get(wire.sourceId);
    const poseProv = poses.get(wire.targetId);
    const poseCons = poses.get(wire.sourceId);
    if (!provider || !consumer || !poseProv || !poseCons) return null;
    const p2Prov = plane.project({ x: provider.titleX, y: provider.titleY });
    const p2Cons = plane.project({ x: consumer.titleX, y: consumer.titleY });
    const dxProv = poseProv.x - p2Prov.x;
    const dyProv = poseProv.y - p2Prov.y;
    const dxCons = poseCons.x - p2Cons.x;
    const dyCons = poseCons.y - p2Cons.y;
    const rawGathered = gatherWire(
      wire.points,
      { x: provider.titleX, y: provider.titleY },
      { x: consumer.titleX, y: consumer.titleY },
      fold
    );
    const nPts = rawGathered.length;
    if (nPts < 2) return null;
    return rawGathered.map((pt, i) => {
      const proj = plane.project(pt);
      const along = i / (nPts - 1);
      return {
        x: proj.x + dxProv + (dxCons - dxProv) * along,
        y: proj.y + dyProv + (dyCons - dyProv) * along
      };
    });
  };
  for (const wire of scenario.wires2D) {
    const pts = computeLiveWirePoints(wire);
    if (!pts) continue;
    const key = [wire.sourceId, wire.targetId].sort().join("\0");
    const list = liveWireMap.get(key) ?? [];
    list.push(pts);
    liveWireMap.set(key, list);
  }

  // Helper: draw non-stacking offscreen severed-bridge wash for Variant D!
  // Routes directly along each severed cross-folder bond's live `gatherWire` path (mid-flight straight
  // pinched neck -> resting open-channel gutter halo), composited in ONE offscreen pass so 12 bridges
  // on `history` NEVER stack into neon soup or slash diagonally across intermediate cards!
  const drawSeveredBridgeWash = (strength: number, settle: number): void => {
    if (strength <= 0.005) return;
    const buf = getWashBuffer(stageW, stageH);
    if (!buf) return;
    const wctx = buf.ctx;
    wctx.save();
    wctx.lineCap = "round";
    wctx.lineJoin = "round";

    const cOffers = mixHex(palette.roleOffers, palette.skin, palette.lightGround ? 0.28 : 0.32);
    const cUses = mixHex(palette.roleUses, palette.skin, palette.lightGround ? 0.28 : 0.32);
    const cMid = mixHex(cOffers, cUses, 0.5);

    for (const link of scenario.links3D) {
      if (!link.crossFolder) continue;
      const key = [link.source, link.target].sort().join("\0");
      const routes = liveWireMap.get(key);
      const pa = poses.get(link.source);
      const pb = poses.get(link.target);
      if (!pa || !pb) continue;

      const baseWidth = Math.min(20, 11 + 2.8 * Math.log2(Math.max(1, link.count))) * (1.25 - 0.40 * settle);

      if (routes && routes.length > 0) {
        // Average/representative route per cross-folder bond keeps multi-symbol bundles as one calm ribbon!
        const sample = routes[Math.floor(routes.length * 0.5)];
        const start = sample[0];
        const end = sample[sample.length - 1];
        const grad = wctx.createLinearGradient(start.x, start.y, end.x, end.y);
        grad.addColorStop(0.0, rgbaOf(cOffers, 0));
        grad.addColorStop(0.16, rgbaOf(cOffers, 0.92));
        grad.addColorStop(0.50, rgbaOf(cMid, 0.78));
        grad.addColorStop(0.84, rgbaOf(cUses, 0.92));
        grad.addColorStop(1.0, rgbaOf(cUses, 0));

        wctx.strokeStyle = grad;
        wctx.lineWidth = baseWidth;
        wctx.beginPath();
        wctx.moveTo(sample[0].x, sample[0].y);
        for (let i = 1; i < sample.length; i++) wctx.lineTo(sample[i].x, sample[i].y);
        wctx.stroke();
      } else {
        const ax = pa.boxCx, ay = pa.boxCy, bx = pb.boxCx, by = pb.boxCy;
        const grad = wctx.createLinearGradient(ax, ay, bx, by);
        grad.addColorStop(0.0, rgbaOf(cOffers, 0));
        grad.addColorStop(0.20, rgbaOf(cOffers, 0.90));
        grad.addColorStop(0.50, rgbaOf(cMid, 0.75));
        grad.addColorStop(0.80, rgbaOf(cUses, 0.90));
        grad.addColorStop(1.0, rgbaOf(cUses, 0));
        wctx.strokeStyle = grad;
        wctx.lineWidth = baseWidth;
        wctx.beginPath();
        wctx.moveTo(ax, ay);
        wctx.lineTo(bx, by);
        wctx.stroke();
      }
    }
    wctx.restore();

    ctx.save();
    ctx.filter = "blur(6px)";
    ctx.globalAlpha = strength;
    ctx.drawImage(buf.canvas, 0, 0, stageW, stageH);
    ctx.restore();
  };

  // Helper: shortest-edge minimum spanning tree (MST) capsules connecting same-folder siblings
  // so multi-file folders WITHOUT direct intra-folder wires (e.g. `Portal/Models`, `generator/history`,
  // `live-docs`) NEVER split apart mid-fission (`sdfLoops` stays strictly monotonic `1 -> ... -> 4`!).
  const buildSiblingMst = (members: readonly SdfPrimitive[]): Array<[SdfPrimitive, SdfPrimitive]> => {
    if (members.length <= 1) return [];
    const inTree = new Uint8Array(members.length);
    inTree[0] = 1;
    const edges: Array<[SdfPrimitive, SdfPrimitive]> = [];
    for (let step = 1; step < members.length; step++) {
      let bestA = -1, bestB = -1, bestD2 = Infinity;
      for (let i = 0; i < members.length; i++) {
        if (!inTree[i]) continue;
        for (let j = 0; j < members.length; j++) {
          if (inTree[j]) continue;
          const dx = members[i].cx - members[j].cx;
          const dy = members[i].cy - members[j].cy;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) { bestD2 = d2; bestA = i; bestB = j; }
        }
      }
      if (bestA >= 0 && bestB >= 0) {
        inTree[bestB] = 1;
        edges.push([members[bestA], members[bestB]]);
      }
    }
    return edges;
  };

  // ─── 2. Variant-Specific Grouping / Membrane Layer (A vs B vs C vs D) ─────
  let contourVisibility = 0;
  let sdfLoopCount = 0;
  let contourAreaPx2 = 0;
  const leafDirs = scenario.dirs2D.filter(d => !scenario.dirs2D.some(other => other.directory !== d.directory && other.directory.startsWith(`${d.directory}/`)));
  const parentDirs = scenario.dirs2D.filter(d => scenario.dirs2D.some(other => other.directory !== d.directory && other.directory.startsWith(`${d.directory}/`)));

  if (variant === "A") {
    // A · Dissolve-and-reveal (`HEAD` baseline):
    // 3D Flow Tunnel fades rapidly as `progress` drops below 1 (`t > 0.16` => gone),
    // and 2D Directory Contours only emerge once `progress < 0.22` (`t > 0.78`) -> ~65% blackout (`3.66 Glances`)!
    const flowAlpha = transitionEase((progress - 0.84) / 0.16);
    if (flowAlpha > 0.01) {
      const sdf = buildLiveSdfData(1, 14);
      const loops = extractContours((x, y) => {
        let d = Infinity;
        for (const p of sdf.prims) {
          const pd = sdRoundedBox(x, y, p.cx, p.cy, p.hx, p.hy, p.r);
          d = d === Infinity ? pd : smin(d, pd, 24);
        }
        for (const b of sdf.bonds) {
          const bd = sdCapsule(x, y, b.ax, b.ay, b.bx, b.by, b.r);
          d = smin(d, bd, 22);
        }
        return d;
      }, sdf.minX, sdf.minY, sdf.maxX, sdf.maxY, gridNx, gridNy);
      sdfLoopCount = loops.length;
      contourAreaPx2 += paintSdfLoops(loops, flowAlpha, 0);
      contourVisibility = Math.max(contourVisibility, flowAlpha);
    }
    const dirRes = drawNativeDirectories(dir => directoryOpacity(progress, dir.depth, maxDepth));
    contourAreaPx2 += dirRes.areaPx2;
    contourVisibility = Math.max(contourVisibility, dirRes.maxAlpha);
  } else if (variant === "B" || variant === "D") {
    // B · Pinch-and-split fission & D · Hybrid fission + routed severed-bridge wash:
    // Strictly monotonic `1 -> ... -> leafDirCount` topological fission with `C^1` seamless handoff at `T_SPLIT = 0.46`:
    // - `kinshipRamp` welds same-folder siblings via MST (`t ∈ [0.06, 0.30]`) BEFORE cross-folder necks sever (`t ∈ [0.14, 0.46]`),
    //   guaranteeing same-folder siblings NEVER split apart (`maxSdfLoops === leafDirCount`!).
    // - At `t = 0.46`, Phase 1 (`t <= 0.46`) and Phase 2 (`t > 0.46`) evaluate IDENTICAL `pad = 10`, `kIntra = 20`,
    //   and MST kinship capsules (`0.00%` jump!).
    // - Phase 3 (`t ∈ [0.84, 0.96]`) hands off onto exact native `membrane-outline.ts` leaf contours (`0.00 px` at `t = 1`).
    // - Parent contours (`Portal`, `packages`) draw ONCE smoothly across `t ∈ [0.68, 0.92]` (zero double-draw!).
    const T_SPLIT = 0.46;
    const kinshipRamp = easeInOutCubic(clamp01((clamped - 0.06) / 0.24));
    const crossBondScale = 1 - easeInOutCubic(clamp01((clamped - 0.22) / (T_SPLIT - 0.22)));
    const nativeLeafAlpha = easeInOutCubic(clamp01((clamped - 0.84) / 0.12));
    const dirSdfAlpha = clamped > T_SPLIT ? 1 - nativeLeafAlpha : 0;
    const parentAlpha = easeInOutCubic(clamp01((clamped - 0.68) / 0.24));

    // Variant D: routed `Offers -> Uses` severed-bridge ghost wash blooms across fission (`t ∈ [0.28, 0.50]`),
    // stays vivid through card unfold (`t ≈ 0.50..0.72`), then recedes cleanly to exact `0.00` by `t = 0.96`
    // so `D` lands on `B`'s spotless, bloom-free canonical 2D Isolate!
    if (variant === "D") {
      const bloom = easeInOutCubic(clamp01((clamped - 0.28) / 0.20));
      const fadeOut = 1 - easeInOutCubic(clamp01((clamped - 0.70) / 0.26));
      const peakAlpha = palette.lightGround ? 0.25 : 0.27;
      const washStrength = bloom * fadeOut * peakAlpha;
      const settle = easeInOutCubic(clamp01((clamped - 0.48) / 0.36));
      drawSeveredBridgeWash(washStrength, settle);
    }

    // Parent contours (`Portal`, `packages`) rendered ONCE cleanly behind leaf contours (zero double-draw!)
    if (parentAlpha > 0.006 && parentDirs.length > 0) {
      const parentSet = new Set(parentDirs.map(d => d.directory));
      drawNativeDirectories(dir => (parentSet.has(dir.directory) ? parentAlpha : 0));
    }

    // 2a. Phase 1 (`t <= 0.46`): Unified pinching Flow Tunnel SDF with pre-split sibling MST weld!
    if (clamped <= T_SPLIT) {
      const pad = 14 - 4 * clamp01(clamped / T_SPLIT);
      const sdf = buildLiveSdfData(crossBondScale, pad);
      const kCross = 26 * crossBondScale;
      const kIntra = 20;
      const leafGroups = leafDirs.map(dir => {
        const members = dir.memberIds.map(id => sdf.primById.get(id)).filter((p): p is SdfPrimitive => Boolean(p));
        return { members, mst: buildSiblingMst(members) };
      }).filter(g => g.members.length > 0);
      const intraBonds = sdf.bonds.filter(b => !b.crossFolder);
      const crossBonds = sdf.bonds.filter(b => b.crossFolder);

      const loops = extractContours((x, y) => {
        let dAll = Infinity;
        for (const group of leafGroups) {
          let dGroup = Infinity;
          for (const p of group.members) {
            const pd = sdRoundedBox(x, y, p.cx, p.cy, p.hx, p.hy, p.r);
            dGroup = dGroup === Infinity ? pd : smin(dGroup, pd, kIntra);
          }
          if (kinshipRamp > 0.01) {
            for (const [ma, mb] of group.mst) {
              const kd = sdCapsule(x, y, ma.cx, ma.cy, mb.cx, mb.cy, 13.5 * kinshipRamp);
              dGroup = smin(dGroup, kd, 20 * kinshipRamp);
            }
          }
          dAll = dAll === Infinity ? dGroup : smin(dAll, dGroup, kCross);
        }
        for (const b of intraBonds) {
          const bd = sdCapsule(x, y, b.ax, b.ay, b.bx, b.by, b.r);
          dAll = smin(dAll, bd, kIntra * 0.85);
        }
        if (crossBondScale > 0.01) {
          // Positive-offset pinch keeps the Flow Tunnel intact as spheres converge (`t <= 0.36`), then
          // smoothly severs cross-folder necks across `t ∈ [0.38, 0.46]` with zero Nyquist beads or early bounces!
          const pinchOffset = (1 - crossBondScale) * 12.4;
          for (const b of crossBonds) {
            const bd = sdCapsule(x, y, b.ax, b.ay, b.bx, b.by, 11.5) + pinchOffset;
            dAll = smin(dAll, bd, Math.max(2, kCross * 0.95));
          }
        }
        return dAll;
      }, sdf.minX, sdf.minY, sdf.maxX, sdf.maxY, gridNx, gridNy);

      sdfLoopCount = loops.length;
      const styleBlend = clamp01((clamped - 0.16) / (T_SPLIT - 0.16)) * 0.35;
      contourAreaPx2 += paintSdfLoops(loops, 1, styleBlend);
      contourVisibility = 1;
    }

    // 2b. Phase 2 (`t > 0.46`): Strictly directory-scoped SDFs morphing smoothly -> exact `Directory Contour`!
    if (dirSdfAlpha > 0.008) {
      const dirMorph = easeInOutCubic(clamp01((clamped - 0.52) / 0.32));
      const sdf = buildLiveSdfData(0, 10);

      for (const dir of leafDirs) {
        const members = dir.memberIds.map(id => sdf.primById.get(id)).filter((p): p is SdfPrimitive => Boolean(p));
        if (members.length === 0) continue;
        const memberSet = new Set(dir.memberIds);
        const dirBonds = sdf.bonds.filter(b => !b.crossFolder && memberSet.has(b.sourceId) && memberSet.has(b.targetId));
        const dirSdf = makeDirectorySdf(dir);
        const mst = buildSiblingMst(members);

        let lx0 = Infinity, ly0 = Infinity, lx1 = -Infinity, ly1 = -Infinity;
        for (const m of members) {
          lx0 = Math.min(lx0, m.cx - m.hx); ly0 = Math.min(ly0, m.cy - m.hy);
          lx1 = Math.max(lx1, m.cx + m.hx); ly1 = Math.max(ly1, m.cy + m.hy);
        }
        for (const pt of projectDirOutline(dir)) {
          lx0 = Math.min(lx0, pt.x); ly0 = Math.min(ly0, pt.y);
          lx1 = Math.max(lx1, pt.x); ly1 = Math.max(ly1, pt.y);
        }
        const padBox = 24;
        const subNx = Math.max(26, Math.round(((lx1 - lx0 + padBox * 2) / stageW) * gridNx));
        const subNy = Math.max(20, Math.round(((ly1 - ly0 + padBox * 2) / stageH) * gridNy));
        const loops = extractContours((x, y) => {
          let dMem = Infinity;
          for (const m of members) {
            const md = sdRoundedBox(x, y, m.cx, m.cy, m.hx, m.hy, m.r);
            dMem = dMem === Infinity ? md : smin(dMem, md, 20 * (1 - dirMorph * 0.65));
          }
          for (const b of dirBonds) {
            const bd = sdCapsule(x, y, b.ax, b.ay, b.bx, b.by, b.r * (1 - dirMorph));
            dMem = smin(dMem, bd, 17 * (1 - dirMorph * 0.5));
          }
          for (const [ma, mb] of mst) {
            const kd = sdCapsule(x, y, ma.cx, ma.cy, mb.cx, mb.cy, 13.5 * (1 - dirMorph * 0.5));
            dMem = smin(dMem, kd, 20 * (1 - dirMorph * 0.5));
          }
          const dTarget = dirSdf(x, y);
          return dMem * (1 - dirMorph) + dTarget * dirMorph;
        }, lx0 - padBox, ly0 - padBox, lx1 + padBox, ly1 + padBox, subNx, subNy);

        sdfLoopCount += loops.length;
        contourAreaPx2 += paintSdfLoops(loops, dirSdfAlpha, 0.35 + 0.65 * dirMorph);
      }
      contourVisibility = Math.max(contourVisibility, dirSdfAlpha);
    }

    // 2c. Phase 3 (`t ∈ [0.84, 1.00]`): Crisp native leaf `Directory Contour` handoff (`0.00 px` snap at `t = 1`!)
    if (nativeLeafAlpha > 0.006) {
      const leafSet = new Set(leafDirs.map(d => d.directory));
      const leafRes = drawNativeDirectories(dir => (leafSet.has(dir.directory) ? nativeLeafAlpha : 0));
      contourAreaPx2 += leafRes.areaPx2;
      // Complementary crossfade (`dirSdfAlpha + nativeLeafAlpha === 1.0`) preserves constant 1.0 visibility!
      contourVisibility = Math.min(1, contourVisibility + leafRes.maxAlpha);
    }
  } else {
    // C · Soft connectivity wash + card-hugging emerging 2D Directory Contours:
    // 1) Crisp 3D Flow Tunnel rim dissolves softly (`t ∈ [0.00, 0.34]`), leaving ONE sleek, non-stacking
    //    Gaussian connectivity mist (`drawSoftConnectivityWash`) receding cleanly to 0 by `t = 0.96`.
    // 2) Crisp 2D Directory Contours emerge leaf-first (`t ∈ [0.32, 0.72]`) tightly hugging the live
    //    unfolding cards (ZERO empty dangling slanted parallelograms!), landing at exact `0.00 px`!
    const flowRimAlpha = 1 - easeInOutCubic(clamp01(clamped / 0.34));
    const washIn = 0.45 + 0.55 * easeInOutCubic(clamp01(clamped / 0.16));
    const washOut = 1 - easeInOutCubic(clamp01((clamped - 0.58) / 0.36));
    const washStrength = (palette.lightGround ? 0.16 : 0.15) * washIn * washOut;

    if (washStrength > 0.006) {
      drawSoftConnectivityWash(washStrength);
      contourVisibility = Math.max(contourVisibility, (washIn * washOut) * 0.75);
    }

    if (flowRimAlpha > 0.01) {
      const sdf = buildLiveSdfData(1, 14);
      const loops = extractContours((x, y) => {
        let d = Infinity;
        for (const p of sdf.prims) {
          const pd = sdRoundedBox(x, y, p.cx, p.cy, p.hx, p.hy, p.r);
          d = d === Infinity ? pd : smin(d, pd, 24);
        }
        for (const b of sdf.bonds) {
          const bd = sdCapsule(x, y, b.ax, b.ay, b.bx, b.by, b.r);
          d = smin(d, bd, 22);
        }
        return d;
      }, sdf.minX, sdf.minY, sdf.maxX, sdf.maxY, gridNx, gridNy);
      sdfLoopCount = loops.length;
      contourAreaPx2 += paintSdfLoops(loops, flowRimAlpha, 0);
      contourVisibility = Math.max(contourVisibility, flowRimAlpha);
    }

    const hugFactor = 1 - easeInOutCubic(clamp01((clamped - 0.48) / 0.34));
    const parentSet = new Set(parentDirs.map(d => d.directory));
    const dirRes = drawNativeDirectories(
      dir => {
        const start = parentSet.has(dir.directory) ? 0.64 : 0.32;
        return easeInOutCubic(clamp01((clamped - start) / 0.34));
      },
      dir => (parentSet.has(dir.directory) ? projectDirOutline(dir) : projectCardHuggingDirOutline(dir, hugFactor))
    );
    contourAreaPx2 += dirRes.areaPx2;
    contourVisibility = Math.max(contourVisibility, dirRes.maxAlpha);
  }

  // ─── 3. Shared Connections Layer (Exact `gatherWire` + 3D Flow quiet chords) ─
  // Identical across A, B, C, and D so only grouping/membrane choreography differs!
  if (fold < 0.999) {
    for (const wire of scenario.wires2D) {
      const gathered = computeLiveWirePoints(wire);
      if (!gathered || gathered.length < 2) continue;
      const a = gathered[0];
      const b = gathered[gathered.length - 1];
      const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      const cStart = mixHex(palette.roleOffers, palette.wire, fold * 0.72);
      const cEnd = mixHex(palette.roleUses, palette.wire, fold * 0.72);
      grad.addColorStop(0, cStart);
      grad.addColorStop(1, cEnd);

      ctx.save();
      ctx.strokeStyle = grad;
      ctx.globalAlpha = (1 - fold) * 0.88 + fold * 0.30;
      ctx.lineWidth = (1 - fold) * 1.55 + fold * 1.1;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(gathered[0].x, gathered[0].y);
      for (let i = 1; i < gathered.length; i++) ctx.lineTo(gathered[i].x, gathered[i].y);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3D straight Flow chords during travel phase (`fold >= 0.85` -> seamless handoff to 3D C-quiet focus wires!)
  const chord3DAlpha = easeInOutCubic(Math.max(0, Math.min(1, (fold - 0.72) / 0.28)));
  if (chord3DAlpha > 0.01) {
    ctx.save();
    for (const link of scenario.links3D) {
      const pa = poses.get(link.source);
      const pb = poses.get(link.target);
      if (!pa || !pb) continue;
      const touchesFocus = link.source === scenario.focusId || link.target === scenario.focusId;
      // Match Slice 2A/Track 2 `C`-quiet 3D Flow: focus/bridge wires stay legible, peer chords stay whispered
      const baseA = touchesFocus ? 0.34 : 0.105;
      ctx.strokeStyle = rgbaOf(palette.wire, baseA * chord3DAlpha);
      ctx.lineWidth = touchesFocus ? Math.min(2.2, 1.0 + 0.3 * Math.log2(Math.max(1, link.count))) : 0.85;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ─── 4. Shared Unfolding 2D Cards (Smooth scroll-unfold directly out of each sphere -> exact canonical 2D Isolate!) ─
  for (const pose of poses.values()) {
    if (pose.cardOpacity <= 0.008) continue;
    const { card } = pose;
    // Physically unfurl box directly from the sphere diameter (`boxHx*2 x boxHy*2`) into exact canonical 2D card (`0.00 px` at t=1)!
    const drawW = Math.max(8, pose.boxHx * 2);
    const drawH = Math.max(8, pose.boxHy * 2);
    const drawX = pose.boxCx - drawW * 0.5;
    const drawY = pose.boxCy - drawH * 0.5;
    const scaleFactor = drawW / Math.max(1, card.w);
    const cornerR = pose.boxRadius;

    ctx.save();
    ctx.globalAlpha = pose.cardOpacity;

    // Subtle card elevation shadow
    ctx.fillStyle = rgbaOf(palette.groundShade, palette.lightGround ? 0.08 : 0.30);
    drawRoundedRectPath(ctx, drawX + 1, drawY + 2, drawW, drawH, cornerR);
    ctx.fill();

    // Card surface fill
    drawRoundedRectPath(ctx, drawX, drawY, drawW, drawH, cornerR);
    ctx.fillStyle = palette.groundCard;
    ctx.fill();

    // Archetype & backing border (focus card gets subtle selected glow, test-backed gets test hue ring)
    ctx.strokeStyle = card.isFocus
      ? palette.stateSelected
      : card.testBacked
        ? rgbaOf(palette.hasTests, 0.82)
        : card.docBacked
          ? rgbaOf(palette.hasDocs, 0.82)
          : palette.lineBorder;
    ctx.lineWidth = card.isFocus ? 1.8 : 1.1;
    ctx.stroke();

    // Clip card internals cleanly while unfolding
    ctx.save();
    drawRoundedRectPath(ctx, drawX, drawY, drawW, drawH, cornerR);
    ctx.clip();

    // Crisp top archetype accent bar
    ctx.fillStyle = kindColor(palette, card.archetype);
    ctx.fillRect(drawX, drawY, drawW, Math.max(2.2, 2.8 * scaleFactor));

    // Card title using exact stage-scaled CSS font size from live Explorer (100% untruncated on Estate!)
    const contentAlpha = easeInOutCubic(clamp01((pose.cardOpacity - 0.18) / 0.72));
    if (contentAlpha > 0.04 && drawH > 16) {
      ctx.globalAlpha = pose.cardOpacity * contentAlpha;
      ctx.fillStyle = palette.textStrong;
      const baseTitlePx = card.titleFontPx > 0 ? card.titleFontPx : 8.8;
      const titleFontPx = Math.max(6.2, Math.min(11.5, baseTitlePx * scaleFactor));
      ctx.font = `600 ${titleFontPx}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      const titlePadX = Math.max(3.5, 6 * scaleFactor);
      ctx.fillText(truncateText(ctx, card.name, drawW - titlePadX * 2), drawX + titlePadX, drawY + Math.max(3.5, 5.5 * scaleFactor));

      // Symbol rows + doorway warm highlight pills + Offers/Uses pins
      const rowH = Math.max(8.5, Math.min(16, (card.symFontPx > 0 ? card.symFontPx * 1.75 : 13) * scaleFactor));
      const baseSymPx = card.symFontPx > 0 ? card.symFontPx : 7.6;
      const symFontPx = Math.max(5.8, Math.min(9.5, baseSymPx * scaleFactor));
      for (const sym of card.symbols) {
        const sy = drawY + sym.relY * drawH;
        if (sy < drawY + Math.max(12, (titleFontPx + 7) * scaleFactor) || sy > drawY + drawH - 3.5 * scaleFactor) continue;
        if (sym.isDoorway) {
          drawRoundedRectPath(ctx, drawX + 4 * scaleFactor, sy - rowH * 0.5, drawW - 8 * scaleFactor, rowH, 3 * scaleFactor);
          ctx.fillStyle = rgbaOf(palette.doorwayWash, palette.lightGround ? 0.34 : 0.24);
          ctx.fill();
          ctx.strokeStyle = rgbaOf(palette.doorwayBeam, 0.75);
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
        const portR = Math.max(1.5, 2.3 * scaleFactor);
        ctx.fillStyle = palette.roleUses;
        ctx.beginPath();
        ctx.arc(drawX + 3.5 * scaleFactor, sy, portR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.roleOffers;
        ctx.fillRect(drawX + drawW - 3.5 * scaleFactor - portR, sy - portR, portR * 2, portR * 2);

        ctx.fillStyle = sym.isDoorway ? palette.doorwayText : palette.textNormal;
        ctx.font = `${sym.isDoorway ? "600 " : ""}${symFontPx}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        const rowText = sym.isDoorway && sym.doorwayText ? `${sym.label} · ${sym.doorwayText}` : sym.label;
        ctx.fillText(truncateText(ctx, rowText, drawW - Math.max(12, 18 * scaleFactor)), drawX + Math.max(7, 9 * scaleFactor), sy);
      }
    }
    ctx.restore();
    ctx.restore();
  }

  // ─── 5. Shared Slice 2B 3D Shaded Spheres + Doorway Crown Glow + Backing Rings ─
  // Depth-sorted back-to-front so overlapping spheres read authentically in 3D!
  const sortedSpheres = [...poses.values()].sort((a, b) => b.node3D.z - a.node3D.z);
  for (const pose of sortedSpheres) {
    if (pose.sphereOpacity <= 0.008) continue;
    const { x, y, sphereRadius: r, node3D } = pose;
    const baseColor = kindColor(palette, node3D.archetype);

    ctx.save();
    ctx.globalAlpha = pose.sphereOpacity;

    // Soft grounded shadow ellipse (subtle depth grounding matching 3D chamber floor shadow)
    if (background > 0.2) {
      ctx.fillStyle = rgbaOf(palette.groundShade, (palette.lightGround ? 0.14 : 0.36) * background);
      ctx.beginPath();
      ctx.ellipse(x + r * 0.18, y + r * 1.05, r * 0.78, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Track 1 sunlit Doorway halo (subtle warm daylight aura behind Gateway/Controllers/PaymentsController.cs
    // so twin PaymentsController.cs identity is instantly trackable even in 2x2 Paper & Dark without invented labels!)
    if (node3D.isDoorway) {
      const halo = ctx.createRadialGradient(x, y - r * 0.15, r * 0.5, x, y, r * 2.25);
      halo.addColorStop(0, rgbaOf(palette.doorwayBeam, palette.lightGround ? 0.34 : 0.42));
      halo.addColorStop(0.55, rgbaOf(palette.doorwayWash, palette.lightGround ? 0.14 : 0.18));
      halo.addColorStop(1, rgbaOf(palette.doorwayWash, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Slice 2B 3D lit sphere shading (key light top-left, crisp catchlight, preserved Paper navy ink!)
    const sphGrad = ctx.createRadialGradient(x - r * 0.34, y - r * 0.36, r * 0.08, x, y, r * 1.04);
    if (node3D.isDoorway) {
      if (palette.lightGround) {
        // Track 1 Paper doorway lighting: deep navy ink body + crisp warm apical crown sheen!
        sphGrad.addColorStop(0, mixHex(palette.groundScene, palette.doorwayWash, 0.50));
        sphGrad.addColorStop(0.28, mixHex(baseColor, palette.groundCard, 0.16));
        sphGrad.addColorStop(0.75, baseColor);
        sphGrad.addColorStop(1, mixHex(baseColor, palette.groundShade, 0.32));
      } else {
        sphGrad.addColorStop(0, mixHex(palette.doorwayBeam, palette.doorwayWash, 0.35));
        sphGrad.addColorStop(0.55, baseColor);
        sphGrad.addColorStop(1, mixHex(baseColor, palette.groundShade, 0.45));
      }
    } else {
      sphGrad.addColorStop(0, mixHex(baseColor, "#ffffff", palette.lightGround ? 0.34 : 0.48));
      sphGrad.addColorStop(0.55, baseColor);
      sphGrad.addColorStop(1, mixHex(baseColor, palette.groundShade, palette.lightGround ? 0.30 : 0.52));
    }
    ctx.fillStyle = sphGrad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Paper doorway warm crown crescent arc (exact Track 1 fix!)
    if (node3D.isDoorway && palette.lightGround) {
      ctx.strokeStyle = mixHex(palette.doorwayBeam, palette.doorwayWash, 0.45);
      ctx.lineWidth = Math.max(1.4, r * 0.14);
      ctx.beginPath();
      ctx.arc(x, y, r - ctx.lineWidth * 0.5, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();
    }

    // Test-backed / Documented backing rings matching `forceGraphBackingMarks`
    if (node3D.docBacked) {
      ctx.strokeStyle = palette.hasDocs;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, r - 0.8, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (node3D.testBacked) {
      ctx.strokeStyle = rgbaOf(palette.hasTests, 0.88);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 3.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ─── 6. Shared Travelling 3D File-Name Pills (ZERO pill-vs-pill AND ZERO pill-vs-sphere overlaps!) ─
  // Uses alternating above/below horizontal stagger + bounded multi-slot sphere/pill clearance + Bouma crowding fade
  // so `labelOverlapCount === 0` across all 85 60 fps ticks on both `estate` and 9-node `history`!
  let labelOverlapCount = 0;
  let maxPillAnchorDistPx = 0;
  const pillEntries = [...poses.values()].filter(p => p.pillOpacity > 0.02);
  if (pillEntries.length > 0) {
    const ph = 18;
    const focusPose = poses.get(scenario.focusId);
    const allSpheres = [...poses.values()]
      .filter(p => p.sphereOpacity > 0.05)
      .map(p => ({ id: p.id, x: p.x, y: p.y, r: p.sphereRadius }));
    // Assign alternating stagger index by X order so compressed horizontal bands stagger cleanly above/below
    const xRank = new Map<string, number>();
    [...pillEntries].sort((a, b) => a.x - b.x || a.y - b.y).forEach((p, idx) => xRank.set(p.id, idx));

    // Priority order: Focus first, Doorway cards second, non-implementation archetypes third, then outer landmarks
    const priorityOrder = [...pillEntries].sort((a, b) =>
      Number(b.card.isFocus) - Number(a.card.isFocus)
      || Number(b.node3D.isDoorway) - Number(a.node3D.isDoorway)
      || Number(b.card.archetype !== "implementation") - Number(a.card.archetype !== "implementation")
      || a.x - b.x
    );

    interface PlacedPillRect { l: number; r: number; t: number; b: number }
    const placedRects: PlacedPillRect[] = [];
    const pillHitsPlaced = (l: number, r: number, top: number, bot: number, gap = 3): boolean =>
      placedRects.some(o => r + gap > o.l && l - gap < o.r && top < o.b + gap && bot + gap > o.t);
    const pillHitsSphere = (l: number, r: number, top: number, bot: number, pad = 2.5): boolean =>
      allSpheres.some(s => {
        const cx = Math.max(l, Math.min(s.x, r));
        const cy = Math.max(top, Math.min(s.y, bot));
        return Math.hypot(s.x - cx, s.y - cy) < s.r + pad;
      });

    for (const pose of priorityOrder) {
      const label = pose.card.name;
      ctx.font = `${pose.card.isFocus ? "600 " : "500 "}10.5px system-ui, -apple-system, sans-serif`;
      const pw = ctx.measureText(label).width + 12;
      const basePx = Math.max(8 + pw * 0.5, Math.min(stageW - 8 - pw * 0.5, pose.x));
      const rank = xRank.get(pose.id) ?? 0;
      const besideFocus = !pose.card.isFocus
        && focusPose !== undefined
        && pose.y <= focusPose.y + 6
        && (focusPose.y - pose.y) < 58
        && Math.abs(pose.x - focusPose.x) < 100;
      const preferAbove = !pose.card.isFocus && (besideFocus || (pillEntries.length >= 6 && rank % 2 === 1));

      const yBelow1 = pose.y + pose.sphereRadius + 6;
      const yAbove1 = pose.y - pose.sphereRadius - ph - 6;
      const yBelow2 = yBelow1 + ph + 5;
      const yAbove2 = yAbove1 - ph - 5;
      const yOrder = preferAbove ? [yAbove1, yBelow1, yAbove2, yBelow2] : [yBelow1, yAbove1, yBelow2, yAbove2];
      const xShifts = [0, -18, 18, -34, 34];

      let chosen: { px: number; py: number } | null = null;
      for (const cy of yOrder) {
        if (cy < 6 || cy + ph > stageH - 6) continue;
        for (const dx of xShifts) {
          const cx = Math.max(8 + pw * 0.5, Math.min(stageW - 8 - pw * 0.5, basePx + dx));
          const l = cx - pw * 0.5;
          const r = cx + pw * 0.5;
          if (!pillHitsPlaced(l, r, cy, cy + ph) && !pillHitsSphere(l, r, cy, cy + ph)) {
            chosen = { px: cx, py: cy };
            break;
          }
        }
        if (chosen) break;
      }

      // Focus card always renders; crowded non-focus peripheral pills yield cleanly (Bouma crowding law)
      // instead of stamping unreadably over another label or green sphere!
      if (!chosen && pose.card.isFocus) {
        chosen = { px: basePx, py: Math.max(6, Math.min(stageH - ph - 6, yBelow1)) };
      }
      if (!chosen) continue;

      const { px, py } = chosen;
      const l = px - pw * 0.5;
      const r = px + pw * 0.5;
      if (pillHitsPlaced(l, r, py, py + ph, 0) || pillHitsSphere(l, r, py, py + ph, 0)) {
        labelOverlapCount++;
      }
      const anchorDist = Math.max(0, Math.hypot(px - pose.x, (py + ph * 0.5) - pose.y) - pose.sphereRadius - ph * 0.5);
      maxPillAnchorDistPx = Math.max(maxPillAnchorDistPx, anchorDist);
      placedRects.push({ l, r, t: py, b: py + ph });

      ctx.save();
      ctx.globalAlpha = pose.pillOpacity;
      ctx.font = `${pose.card.isFocus ? "600 " : "500 "}10.5px system-ui, -apple-system, sans-serif`;
      drawRoundedRectPath(ctx, l, py, pw, ph, 4);
      ctx.fillStyle = rgbaOf(palette.travellingName, palette.lightGround ? 0.94 : 0.90);
      ctx.fill();
      ctx.strokeStyle = pose.card.isFocus ? palette.stateSelected : palette.lineBorder;
      ctx.lineWidth = pose.card.isFocus ? 1.3 : 0.9;
      ctx.stroke();

      ctx.fillStyle = palette.textStrong;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, px, py + ph * 0.5 + 0.5);
      ctx.restore();
    }
  }

  // Exact endpoint fidelity measurement (`0.00 px` at t=0 and t=1) + landmark tracking positions
  let maxEndpointErrorPx = 0;
  if (clamped === 0) {
    for (const pose of poses.values()) {
      maxEndpointErrorPx = Math.max(maxEndpointErrorPx, Math.hypot(pose.x - pose.node3D.x, pose.y - pose.node3D.y));
    }
  } else if (clamped === 1) {
    for (const pose of poses.values()) {
      const cx = pose.card.x + pose.card.w * 0.5;
      const cy = pose.card.y + pose.card.h * 0.5;
      maxEndpointErrorPx = Math.max(maxEndpointErrorPx, Math.hypot(pose.boxCx - cx, pose.boxCy - cy));
    }
  }

  const focusPoseOut = poses.get(scenario.focusId) ?? [...poses.values()][0];
  const landmarkCenters: Record<string, TransitionPoint> = {};
  for (const pose of poses.values()) {
    if (pose.card.isFocus || pose.node3D.isDoorway || pose.card.name === "PaymentsController.cs") {
      landmarkCenters[pose.id] = { x: Math.round(pose.boxCx * 100) / 100, y: Math.round(pose.boxCy * 100) / 100 };
    }
  }

  return {
    variant,
    t: clamped,
    contourVisibility,
    sdfLoopCount,
    contourAreaPx2: Math.round(contourAreaPx2),
    labelOverlapCount,
    maxPillAnchorDistPx: Math.round(maxPillAnchorDistPx * 10) / 10,
    focalCenter: { x: Math.round(focusPoseOut.boxCx * 100) / 100, y: Math.round(focusPoseOut.boxCy * 100) / 100 },
    landmarkCenters,
    maxEndpointErrorPx: Math.round(maxEndpointErrorPx * 1000) / 1000
  };
}
