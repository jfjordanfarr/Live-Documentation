/**
 * @file oracles.ts
 * @description Breakpoint-agnostic product-truth motion oracles for the 2D Local Map.
 *
 * Every check operates strictly on painted screen geometry, camera scale `k`, and browser task telemetry — never on
 * CSS look names (`data-look="connections"|"overview"` or `LOOK_SCALES`). That lets the exact same oracle suite catch
 * today's breakpoint defects (backwards zoom scaling, vanishing filenames/descriptions/rings, detached wires, off-screen
 * reset, main-thread stalls) AND remain valid when Pure-GPU Monotonic 2D Zoom removes CSS zoom breakpoints.
 */
import type { ScreenRect } from "../../tests/e2e/design-audit";

/** Per-card painted state sampled on one frame. */
export interface FrameCardTelemetry {
  id: string;
  pinned: boolean;
  focused: boolean;
  testBacked: boolean;
  /** True when the card intersects the safe viewport by at least 24 px or half its size on each axis. */
  onScreen: boolean;
  rect: ScreenRect;
  /** Actual cumulative card and strongest name opacity, sampled by the stepped clock. */
  cardOpacity?: number;
  titleOpacity?: number;
  /** Plain text, a pseudo-element or a pill with visible ink (at least 0.35 opacity on the stepped clock). */
  titleVisible: boolean;
  /** Effective rendered screen-space font height (px) of the visible title, or null if none is visible. */
  titlePx: number | null;
  /** True when two filename elements are painted simultaneously at opacity >= 0.20 (double-ghosting). */
  dualTitleOverlap: boolean;
  /** Median effective rendered screen-space font height (px) of visible symbol labels on this card, or null. */
  symbolPx: number | null;
  /** Median rendered screen-space height (px) of visible symbol anchor dots on this card, or null. */
  dotPx: number | null;
  /** True when the card carries description elements in the DOM. */
  hasDescriptionNodes: boolean;
  /** True when any description element (reading prose or kept line) is painted at opacity >= 0.25. */
  descriptionVisible: boolean;
  /** True when `.test-backed` has an external `::before` ring while the card applies `overflow: clip|hidden`. */
  testRingClipped: boolean;
  /** Worst visible text overlap (> 2 px tolerance) inside this card on this frame, if any. */
  intraCardOverlap: { a: string; b: string; area: number } | null;
}

/** Per-wire attachment measurement sampled on one frame. */
export interface FrameWireTelemetry {
  key: string;
  sourceId: string;
  targetId: string;
  /** Screen-px gap from wire endpoints to their connected visible anchors (0 when touching the dot/hub). */
  maxGapPx: number;
}

/** Complete per-frame telemetry read from the live page during a motion capture. */
export interface FrameTelemetry {
  frame: number;
  at: number;
  cameraScale: number;
  safeViewport: ScreenRect;
  cards: FrameCardTelemetry[];
  wires: FrameWireTelemetry[];
}

/** One structured oracle verdict. */
export interface OracleVerdict {
  name: string;
  passed: boolean;
  summary: string;
  violations: string[];
  metrics: Record<string, number | string | boolean | null>;
}

/** Roll-up of all oracles evaluated on one capture. */
export interface OracleReport {
  passed: boolean;
  failedCount: number;
  verdicts: OracleVerdict[];
  summaryLine: string;
}

/** Options controlling scale-monotonicity detection. */
export interface MonotonicityOptions {
  /** Minimum relative camera-scale change (`|k2 - k1| / k1`) required to test a direction; default 0.02 (2%). */
  minScaleChange?: number;
  /** Maximum allowed reverse-direction ratio drift before flagging (default 0.05 = 5%). */
  toleranceRatio?: number;
}

/**
 * Oracle 1: Scale Monotonicity.
 * Zooming out (`k` drops > 2%) must never inflate rendered screen-space height of titles, symbols, or dots by > +5%.
 * Zooming in (`k` rises > 2%) must never shrink them by > −5%. Constant-size screen-space far-zoom pills stay at 0%
 * delta and pass cleanly; backwards `LOOK_SCALES` jumps (+83% / −45% / +37% / −27%) fail loudly.
 */
export function checkScaleMonotonicity(
  frames: readonly FrameTelemetry[],
  options: MonotonicityOptions = {}
): OracleVerdict {
  const minChange = options.minScaleChange ?? 0.02;
  const tol = options.toleranceRatio ?? 0.05;
  const violations: string[] = [];
  let worstDeltaPct = 0;
  let worstDetail: string | null = null;
  let comparisons = 0;

  // Test consecutive frames plus end-to-end (first -> last) so both instant mid-step jumps and net inversions are caught.
  const pairs: Array<[FrameTelemetry, FrameTelemetry]> = [];
  for (let i = 1; i < frames.length; i++) pairs.push([frames[i - 1], frames[i]]);
  if (frames.length >= 2) pairs.push([frames[0], frames[frames.length - 1]]);

  const seenWorst = new Map<string, { pct: number; text: string }>();

  for (const [prev, curr] of pairs) {
    if (!(prev.cameraScale > 0 && curr.cameraScale > 0)) continue;
    const rel = (curr.cameraScale - prev.cameraScale) / prev.cameraScale;
    if (Math.abs(rel) < minChange) continue;
    const direction = rel > 0 ? "in" : "out";
    const prevById = new Map(prev.cards.map(c => [c.id, c]));

    for (const card of curr.cards) {
      if (!card.onScreen) continue;
      const before = prevById.get(card.id);
      if (!before || !before.onScreen) continue;

      const checks: Array<{ metric: "title" | "symbol" | "dot"; a: number | null; b: number | null }> = [
        { metric: "title", a: before.titlePx, b: card.titlePx },
        { metric: "symbol", a: before.symbolPx, b: card.symbolPx },
        { metric: "dot", a: before.dotPx, b: card.dotPx }
      ];
      for (const { metric, a, b } of checks) {
        if (a === null || b === null || a <= 0.5 || b <= 0.5) continue;
        comparisons++;
        const ratio = b / a;
        const inverted = direction === "out" ? ratio > 1 + tol : ratio < 1 - tol;
        if (!inverted) continue;
        const pct = Math.round((ratio - 1) * 100);
        const key = `${direction}:${metric}:${card.id}`;
        const text = `${card.id} ${metric} ${pct > 0 ? "+" : ""}${pct}% (${a.toFixed(1)} -> ${b.toFixed(1)} px) while zooming ${direction} (k ${prev.cameraScale.toFixed(3)} -> ${curr.cameraScale.toFixed(3)}, f${prev.frame}->f${curr.frame})`;
        const existing = seenWorst.get(key);
        if (!existing || Math.abs(pct) > Math.abs(existing.pct)) seenWorst.set(key, { pct, text });
        if (Math.abs(pct) > Math.abs(worstDeltaPct)) {
          worstDeltaPct = pct;
          worstDetail = text;
        }
      }
    }
  }

  for (const entry of [...seenWorst.values()].sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).slice(0, 12)) {
    violations.push(entry.text);
  }
  const passed = violations.length === 0;
  return {
    name: "scale-monotonicity",
    passed,
    summary: passed
      ? `monotonic across ${comparisons} metric checks`
      : `scale inversion (${seenWorst.size} card-metrics, worst ${worstDeltaPct > 0 ? "+" : ""}${worstDeltaPct}%: ${worstDetail})`,
    violations,
    metrics: { comparisons, invertedPairs: seenWorst.size, worstDeltaPct }
  };
}

/**
 * Oracle 2: Vanishing Essentials & Intra-Card Glitches.
 * Catches:
 * - visible cards losing their filename on any frame (blank headers / empty black cards);
 * - blank description blinks (cards whose description is visible at start AND end dropping blank mid-transition);
 * - `.test-backed` cards clipping their external `::before` green rings via `overflow: clip|hidden`;
 * - dual-title double-ghosting (two painted names visible simultaneously);
 * - intra-card text collisions (such as `.symbol-grid` unrolling over footer counts).
 */
export function checkVanishingEssentials(frames: readonly FrameTelemetry[]): OracleVerdict {
  const violations: string[] = [];
  let missingTitleFrames = 0;
  let clippedRingFrames = 0;
  let maxClippedCardsInFrame = 0;
  let dualTitleFrames = 0;
  let intraOverlapFrames = 0;
  let blankDescBlinks = 0;

  const missingExamples: string[] = [];
  const ringExamples: string[] = [];
  const ghostExamples: string[] = [];
  const overlapExamples: string[] = [];
  const descExamples: string[] = [];

  // An added card may enter below the threshold only if the title comes with the card,
  // neither fades back out and the title is legible by the end of the capture.
  const seen = new Map(frames[0]?.cards.map(card => [card.id, 1]));
  const settled = new Set(frames.at(-1)?.cards.filter(card => card.titleVisible).map(card => card.id));
  // A card on its way out may fade below the threshold only if its title fades no sooner than the card,
  // neither comes back and the card is gone by the end of the capture.
  const kept = new Set(frames.at(-1)?.cards.map(card => card.id));
  const strength = new Map<string, number>();

  for (const frame of frames) {
    let clippedThisFrame = 0;
    for (const card of frame.cards) {
      const { cardOpacity, titleOpacity } = card;
      const entering = cardOpacity !== undefined && titleOpacity !== undefined
        && cardOpacity < 0.35 && cardOpacity >= (seen.get(card.id) ?? 0)
        && titleOpacity >= cardOpacity && settled.has(card.id);
      seen.set(card.id, entering ? cardOpacity : 1);
      const leaving = cardOpacity !== undefined && titleOpacity !== undefined
        && cardOpacity < 0.35 && cardOpacity <= (strength.get(card.id) ?? 0)
        && titleOpacity >= cardOpacity && !kept.has(card.id);
      if (cardOpacity !== undefined) strength.set(card.id, cardOpacity);
      if (!card.onScreen) continue;
      if (!card.titleVisible && !entering && !leaving) {
        missingTitleFrames++;
        if (missingExamples.length < 4) missingExamples.push(`${card.id} at f${frame.frame} (${frame.at} ms)`);
      }
      if (card.testRingClipped) {
        clippedThisFrame++;
        clippedRingFrames++;
      }
      if (card.dualTitleOverlap) {
        dualTitleFrames++;
        if (ghostExamples.length < 4) ghostExamples.push(`${card.id} at f${frame.frame} (${frame.at} ms)`);
      }
      if (card.intraCardOverlap) {
        intraOverlapFrames++;
        if (overlapExamples.length < 4) {
          overlapExamples.push(`${card.id} "${card.intraCardOverlap.a}" x "${card.intraCardOverlap.b}" (${card.intraCardOverlap.area} px²) at f${frame.frame} (${frame.at} ms)`);
        }
      }
    }
    if (clippedThisFrame > 0) {
      maxClippedCardsInFrame = Math.max(maxClippedCardsInFrame, clippedThisFrame);
      if (ringExamples.length < 3) ringExamples.push(`${clippedThisFrame} test-backed cards clipped at f${frame.frame} (${frame.at} ms)`);
    }
  }

  // Blank description blink: card shows visible description at frame 1 AND last frame, yet drops blank in between.
  if (frames.length >= 3) {
    const first = frames[0];
    const last = frames[frames.length - 1];
    const firstDesc = new Set(first.cards.filter(c => c.onScreen && c.descriptionVisible).map(c => c.id));
    const keptEndToEnd = new Set(last.cards.filter(c => c.onScreen && c.descriptionVisible && firstDesc.has(c.id)).map(c => c.id));
    for (const id of keptEndToEnd) {
      const darkFrames = frames.slice(1, -1).filter(f => {
        const card = f.cards.find(c => c.id === id && c.onScreen);
        return Boolean(card && card.hasDescriptionNodes && !card.descriptionVisible);
      });
      if (darkFrames.length > 0) {
        blankDescBlinks++;
        if (descExamples.length < 4) {
          descExamples.push(`${id} blank on ${darkFrames.length} frame(s) (${darkFrames.map(f => `${f.at}ms`).join(", ")})`);
        }
      }
    }
  }

  if (missingTitleFrames > 0) violations.push(`vanished filename in ${missingTitleFrames} card-frames (${missingExamples.join("; ")})`);
  if (blankDescBlinks > 0) violations.push(`blank description blink on ${blankDescBlinks} card(s) (${descExamples.join("; ")})`);
  if (clippedRingFrames > 0) violations.push(`test-backed rings clipped by overflow in ${clippedRingFrames} card-frames, up to ${maxClippedCardsInFrame} cards/frame (${ringExamples.join("; ")})`);
  if (dualTitleFrames > 0) violations.push(`dual-title double-ghosting in ${dualTitleFrames} card-frames (${ghostExamples.join("; ")})`);
  if (intraOverlapFrames > 0) violations.push(`intra-card text collision in ${intraOverlapFrames} card-frames (${overlapExamples.join("; ")})`);

  const passed = violations.length === 0;
  return {
    name: "vanishing-essentials",
    passed,
    summary: passed ? "all filenames, descriptions, rings, and card internals intact" : violations.join("; "),
    violations,
    metrics: { missingTitleFrames, blankDescBlinks, clippedRingFrames, maxClippedCardsInFrame, dualTitleFrames, intraOverlapFrames }
  };
}

/**
 * Oracle 3: Wire-to-Anchor Attachment.
 * Every visible SVG wire endpoint must stay within `maxGapPx` (default `3 px`) of its connected card's visible anchor
 * dot (or hub anchor when symbol anchors are hidden) across every frame — catching detached wires that snap late.
 */
export function checkWireAttachment(frames: readonly FrameTelemetry[], maxGapPx = 3): OracleVerdict {
  let detachedCount = 0;
  let worstGapPx = 0;
  let worstDetail: string | null = null;
  let affectedFrames = 0;
  const examples: string[] = [];

  for (const frame of frames) {
    let frameBad = 0;
    for (const wire of frame.wires) {
      if (wire.maxGapPx <= maxGapPx) continue;
      detachedCount++;
      frameBad++;
      if (wire.maxGapPx > worstGapPx) {
        worstGapPx = Math.round(wire.maxGapPx * 10) / 10;
        worstDetail = `${wire.sourceId} -> ${wire.targetId} detached by ${worstGapPx} px at f${frame.frame} (${frame.at} ms)`;
      }
      if (examples.length < 4) {
        examples.push(`${wire.sourceId} -> ${wire.targetId} (${wire.maxGapPx.toFixed(1)} px at f${frame.frame}/${frame.at}ms)`);
      }
    }
    if (frameBad > 0) affectedFrames++;
  }

  const passed = detachedCount === 0;
  const violations = passed
    ? []
    : [`${detachedCount} detached wire-frames across ${affectedFrames} frame(s), worst ${worstDetail}`];
  return {
    name: "wire-attachment",
    passed,
    summary: passed
      ? `all sampled wires within ${maxGapPx} px of anchors`
      : `${detachedCount} detached wire-frames (max ${worstGapPx} px across ${affectedFrames} frames)`,
    violations,
    metrics: { detachedWireFrames: detachedCount, affectedFrames, worstGapPx }
  };
}

/**
 * Oracle 4: Subject Continuity.
 * After a framing act (such as `Fit -> ⟲ Reset` or zoom), the active subject must remain visible inside the safe
 * viewport rect (not stranded off-screen in an empty gutter).
 */
export function checkSubjectContinuity(frames: readonly FrameTelemetry[], subjectId?: string): OracleVerdict {
  if (frames.length === 0) {
    return {
      name: "subject-continuity",
      passed: false,
      summary: "no frames captured",
      violations: ["no frames captured"],
      metrics: { visibleFraction: 0, inSafeViewport: false }
    };
  }
  const last = frames[frames.length - 1];
  const card = subjectId
    ? last.cards.find(c => c.id === subjectId)
    : (last.cards.find(c => c.focused) ?? last.cards.find(c => c.pinned));
  if (!card) {
    const label = subjectId ?? "active subject";
    return {
      name: "subject-continuity",
      passed: false,
      summary: `${label} not drawn at end of transition`,
      violations: [`${label} is not present in the DOM at frame ${last.frame} (${last.at} ms)`],
      metrics: { visibleFraction: 0, inSafeViewport: false }
    };
  }
  const s = last.safeViewport;
  const r = card.rect;
  const ix = Math.max(0, Math.min(r.right, s.right) - Math.max(r.left, s.left));
  const iy = Math.max(0, Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top));
  const cardArea = Math.max(1, (r.right - r.left) * (r.bottom - r.top));
  const visibleFraction = Math.round((ix * iy) / cardArea * 1000) / 1000;
  // Subject must have meaningful visible area (at least 20% of card or >= 60×60 px) inside the safe viewport.
  const inSafeViewport = visibleFraction >= 0.2 || (ix >= 60 && iy >= 60);
  const violations = inSafeViewport
    ? []
    : [`${card.id} stranded off-screen after transition (visible fraction ${(visibleFraction * 100).toFixed(1)}%, card [${Math.round(r.left)},${Math.round(r.top)}..${Math.round(r.right)},${Math.round(r.bottom)}] vs safe [${Math.round(s.left)},${Math.round(s.top)}..${Math.round(s.right)},${Math.round(s.bottom)}])`];
  return {
    name: "subject-continuity",
    passed: inSafeViewport,
    summary: inSafeViewport
      ? `${card.id} visible in safe viewport (${Math.round(visibleFraction * 100)}%)`
      : `${card.id} stranded off-screen (${(visibleFraction * 100).toFixed(1)}% visible)`,
    violations,
    metrics: { subjectId: card.id, visibleFraction, inSafeViewport }
  };
}

/**
 * The screencast has no new picture to send while a wheel holds the camera at a zoom limit.
 * Discount only the spans between consecutive, promptly rendered frames proving the same stopped
 * pose and no card motion. A delayed, unread or missing frame still consumes its full time.
 */
export function activeWheelGap(
  freshPictures: readonly number[],
  frames: readonly { drawn?: number; idleAtLimit?: string; cardsMoved?: number; cardsEntered?: number }[]
): number | null {
  let longest: number | null = null;
  let cursor = 0;
  for (let i = 1; i < freshPictures.length; i++) {
    const start = freshPictures[i - 1], end = freshPictures[i];
    let idle = 0;
    for (; cursor < frames.length; cursor++) {
      const f = frames[cursor];
      if (f.drawn === undefined) continue;
      if (f.drawn > end) break;
      const prev = frames[cursor - 1];
      if (prev?.drawn === undefined || prev.drawn < start || !f.idleAtLimit || prev.idleAtLimit !== f.idleAtLimit
        || f.cardsMoved !== 0 || f.cardsEntered !== 0) continue;
      const span = f.drawn - prev.drawn;
      if (span > 0 && span < 50) idle += span;
    }
    longest = Math.max(longest ?? 0, end - start - idle);
  }
  return longest;
}

/**
 * Oracle 5: Real-Clock Main-Thread Budget.
 * Flags long tasks exceeding `maxTaskMs` (default `200 ms` at `1×` CPU) and active-motion frame gaps exceeding
 * `maxGapMs` (default `200 ms`).
 */
export function checkRealClockBudget(
  tasks: readonly (readonly [number, number])[],
  activeLongestGapMs: number | null,
  options: { maxTaskMs?: number; maxGapMs?: number; cpuThrottle?: number } = {}
): OracleVerdict {
  const scale = Math.max(1, options.cpuThrottle ?? 1);
  const maxTaskMs = (options.maxTaskMs ?? 200) * scale;
  const maxGapMs = (options.maxGapMs ?? 200) * scale;
  const badTasks = tasks.filter(([start, dur]) => start + dur > 0 && dur > maxTaskMs).sort((a, b) => b[1] - a[1]);
  const longestTaskMs = tasks.reduce((most, [start, dur]) => (start + dur > 0 ? Math.max(most, Math.round(dur)) : most), 0);
  const violations: string[] = [];
  if (badTasks.length > 0) {
    violations.push(`${badTasks.length} long task(s) over ${maxTaskMs} ms (worst ${Math.round(badTasks[0][1])} ms at +${Math.round(badTasks[0][0])} ms; top: ${badTasks.slice(0, 4).map(([, d]) => `${Math.round(d)} ms`).join(", ")})`);
  }
  if (activeLongestGapMs !== null && activeLongestGapMs > maxGapMs) {
    violations.push(`active frame gap ${Math.round(activeLongestGapMs)} ms exceeds ${maxGapMs} ms budget`);
  }
  const passed = violations.length === 0;
  return {
    name: "real-clock-budget",
    passed,
    summary: passed
      ? `longest task ${longestTaskMs} ms (<= ${maxTaskMs} ms)`
      : violations.join("; "),
    violations,
    metrics: { longestTaskMs, overBudgetTasks: badTasks.length, activeLongestGapMs: activeLongestGapMs === null ? null : Math.round(activeLongestGapMs), maxTaskMs, maxGapMs }
  };
}

/** Combine individual oracle verdicts into one report with a compact summary line. */
export function summarizeOracles(verdicts: readonly OracleVerdict[]): OracleReport {
  const failed = verdicts.filter(v => !v.passed);
  const summaryLine = failed.length === 0
    ? `oracles: PASS (${verdicts.length}/${verdicts.length})`
    : `oracles: FAIL (${failed.length}/${verdicts.length}: ${failed.map(v => `${v.name}: ${v.summary}`).join(" | ")})`;
  return {
    passed: failed.length === 0,
    failedCount: failed.length,
    verdicts: [...verdicts],
    summaryLine
  };
}

/** Evaluate all stepped-clock motion oracles on a captured frame sequence. */
export function evaluateSteppedOracles(
  frames: readonly FrameTelemetry[],
  options: { checkMonotonicity?: boolean; checkSubject?: boolean; subjectId?: string; maxWireGapPx?: number } = {}
): OracleReport {
  const verdicts: OracleVerdict[] = [];
  if (options.checkMonotonicity !== false) verdicts.push(checkScaleMonotonicity(frames));
  verdicts.push(checkVanishingEssentials(frames));
  verdicts.push(checkWireAttachment(frames, options.maxWireGapPx ?? 3));
  if (options.checkSubject) verdicts.push(checkSubjectContinuity(frames, options.subjectId));
  return summarizeOracles(verdicts);
}
