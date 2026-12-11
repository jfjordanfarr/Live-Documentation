/// <reference lib="dom" />
/**
 * @file real-clock.ts
 * @description The motion sheet's real clock: an act of the built Explorer captured as the browser presents it, with no
 * fake clock. Every picture the browser presents comes over the DevTools protocol's screencast with the time it was
 * drawn; on the same clock the page logs the act, every frame it is given (whether the map says it is moving, its own
 * report of its layout's time, the tracked cards' places and rendered sizes as drawn in that frame) and its long tasks.
 * A freeze, a late start, a continuous wheel-zoom stall and a move drawn in three pictures are what this clock shows
 * and the stepped clock cannot.
 *
 * Its means is proved by plants (`plant`): a stall of a known length and a one-frame flash, made by the capture's own
 * frame loop in the page and never by the product's code, whose times the log keeps beside the pictures that show them.
 */
import { type Browser, type CDPSession, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { addressOf, awayOf, mapStill, openPage, prepare, readFrameTelemetry, viewportOf, type CaptureOptions } from "./browser";
import { checkRealClockBudget, checkScaleMonotonicity, checkSubjectContinuity, summarizeOracles, type FrameTelemetry, type OracleReport, type OracleVerdict } from "./oracles";
import type { Act, Scenario } from "./scenarios";

/** A fault planted to prove the capture can see: the page stalls `ms` at its `frame`th frame after the act, or flashes one frame there. */
export type Plant = { kind: "stall"; ms: number; frame: number } | { kind: "flash"; frame: number };

/** Lightweight rendered-scale probe of one tracked card captured cleanly after rendering (zero forced reflow). */
export interface TrackedScaleSample {
  titlePx: number | null;
  symbolPx: number | null;
  dotPx: number | null;
  onScreen: boolean;
}

/**
 * One frame the page was given, as its frame loop logged it, in ms from the act: `at` is the time the browser stamped
 * the frame with, `ran` when its callbacks ran. They differ after a long task: the browser stamps the frame it began to
 * prepare when the page first asked for one, before the task, and runs its callbacks after the task.
 */
export interface LoggedFrame {
  at: number;
  ran: number;
  moving: boolean;
  layoutMs: number | null;
  camera: string | null;
  /** Viewport CSS transform scale `k` as drawn in this frame. */
  cameraScale?: number;
  arrival: string | null;
  fading: boolean;
  search: string | null;
  /** When the frame's rendering was done on the page's thread, in ms from the act; its picture is presented after it. */
  drawn?: number;
  /** The map's look (`data-look`: reading, connections or overview). */
  look: string | null;
  /**
   * The most any card seen in the window moved since the frame read before, in CSS pixels; how many cards came into the
   * window since then; and how many cards were drawn.
   */
  cardsMoved?: number;
  cardsEntered?: number;
  cards?: number;
  /** The frame's places were never read: a long task held the reading back past a later frame, which was read instead. */
  unread?: boolean;
  /** Each tracked card's box as drawn in this frame, [x, y, width, height] in CSS pixels, or null where it is not drawn. */
  places?: Record<string, number[] | null>;
  /** Rendered screen-space title/symbol/dot sizes for tracked cards on this frame (used for continuous monotonicity checks). */
  scales?: Record<string, TrackedScaleSample>;
}

/**
 * One presented picture: when it was drawn, in ms from the act, and where its file is in the run's work folder; `same`
 * where it is the picture before it to the byte, which the browser presents when something changed that draws nothing
 * new, such as a frame of the compositor's own while the page's thread is held.
 */
export interface Picture {
  at: number;
  file: string;
  same: boolean;
}

/** Everything one build's real-clock capture of one scenario logged. */
export interface RealCapture {
  scenario: string;
  label: string;
  viewport: { width: number; height: number };
  /** The act's moment on the wall clock, ms since 1970, which every `at` counts from. */
  actEpochMs: number;
  /** How long the press's handler held the page, from the page's own clock; for a load or wheel sweep, null. */
  actTaskMs: number | null;
  /** The page's own report of its layout after the act (`data-layout-ms`), when it gave one. */
  layoutMs: number | null;
  pictures: Picture[];
  frames: LoggedFrame[];
  /** The page's long tasks after the act began, [start, duration] in ms from the act. */
  tasks: [number, number][];
  /** Automated product-truth real-clock oracle verdicts (long-task budget, scale monotonicity, subject continuity). */
  oracles: OracleReport;
  /** The plant's own times, in ms from the act, where one was planted. */
  plant: (Plant & { from?: number; to?: number; on?: number; off?: number }) | null;
  /** The machine's one-minute load before and after the capture. */
  load: { before: number; after: number };
  cpuThrottle: number;
  search: boolean;
  errors: string[];
  /** Why the capture stopped: the picture still, or the time cap. */
  ended: "still" | "cap";
}

/** The page side: the frame loop, the long-task observer and the plants, installed before the page's own scripts. */
function pageHook(tracked: readonly string[], plant: Plant | null, auto: boolean): string {
  return `(() => {
  const M = { began: null, act: null, frames: [], tasks: [], plant: ${JSON.stringify(plant)}, marks: {}, stopped: false };
  window.__motion = M;
  const tracked = ${JSON.stringify(tracked)};
  const pending = [];
  const channel = new MessageChannel();
  const scaleYOf = el => {
    let s = 1;
    for (let at = el; at && at !== document.body; at = at.parentElement) {
      if (at.classList.contains('view-container')) break;
      const t = getComputedStyle(at).transform;
      if (t && t !== 'none') {
        const m = new DOMMatrix(t);
        s *= Math.hypot(m.c, m.d) || 1;
      }
    }
    return s;
  };
  const visibleOp = el => {
    if (!el) return 0;
    let op = 1;
    for (let at = el; at && at !== document.body; at = at.parentElement) {
      if (at.classList.contains('view-container')) break;
      const cs = getComputedStyle(at);
      if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
      op *= Number(cs.opacity || '1');
    }
    return op;
  };
  const place = id => {
    const card = document.querySelector('#map-container .node-card[data-id="' + CSS.escape(id) + '"]');
    if (!card) return null;
    const r = card.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map(v => Math.round(v * 10) / 10);
  };
  const scaleSample = id => {
    const card = document.querySelector('#map-container .node-card[data-id="' + CSS.escape(id) + '"]');
    if (!card) return null;
    const cr = card.getBoundingClientRect();
    const onScreen = cr.right > 0 && cr.left < innerWidth && cr.bottom > 0 && cr.top < innerHeight && cr.width > 4 && cr.height > 4;
    if (!onScreen) return { titlePx: null, symbolPx: null, dotPx: null, onScreen: false };
    const held = card.querySelector('.local-file-name-held');
    const plain = card.querySelector('.local-file-name-text');
    const heldContent = held ? getComputedStyle(held, '::after').content : '';
    const heldVis = held && visibleOp(held) >= 0.25 && heldContent && heldContent.startsWith('"') && heldContent.length > 2;
    const plainVis = plain && visibleOp(plain) >= 0.25;
    let titlePx = null;
    if (heldVis) titlePx = Math.round((parseFloat(getComputedStyle(held).fontSize) || 0) * scaleYOf(held) * 100) / 100;
    else if (plainVis) titlePx = Math.round((parseFloat(getComputedStyle(plain).fontSize) || 0) * scaleYOf(plain) * 100) / 100;
    const sym = card.querySelector('.symbol-row .symbol-label-text');
    let symbolPx = null;
    if (sym && visibleOp(sym) >= 0.25) {
      const sr = sym.getBoundingClientRect();
      if (sr.width > 1 && sr.height > 1) symbolPx = Math.round((parseFloat(getComputedStyle(sym).fontSize) || 0) * scaleYOf(sym) * 100) / 100;
    }
    const dot = card.querySelector('.symbol-anchor.dot');
    let dotPx = null;
    if (dot && visibleOp(dot) >= 0.25) {
      const dr = dot.getBoundingClientRect();
      if (dr.height > 0.5) dotPx = Math.round(dr.height * 100) / 100;
    }
    return { titlePx, symbolPx, dotPx, onScreen: true };
  };
  // The places are read in the task after the frame's rendering, where the layout the frame drew is still clean: what
  // was drawn in the frame, at no cost of a layout of the capture's own. A long task can hold that task back past a later
  // frame's rendering; what is read then is the latest frame's, so it is logged as the latest frame's, and the frames
  // before it as unread (2026-11-30: a landing's frame, read behind a task of 541 ms, logged the next frame's places).
  channel.port1.onmessage = () => {
    if (!pending.length) return;
    const entry = pending.pop();
    for (const skipped of pending) skipped.unread = true;
    pending.length = 0;
    readCards(entry);
  };
  const readCards = entry => {
    // When the frame's rendering was done on the page's thread: its picture is presented after this, and a picture
    // presented before it is an earlier frame's, though this frame's callbacks may already have run.
    entry.drawn = performance.now();
    const vp = document.getElementById('map-viewport');
    if (vp) {
      const m = new DOMMatrix(getComputedStyle(vp).transform);
      entry.cameraScale = Math.round((Math.hypot(m.a, m.b) || 1) * 10000) / 10000;
    }
    entry.places = {};
    entry.scales = {};
    for (const id of tracked) {
      entry.places[id] = place(id);
      const s = scaleSample(id);
      if (s) entry.scales[id] = s;
    }
    // How far any drawn card's box moved since the frame before, at the most: a change of look redraws every card where
    // it stood, a move carries them, and a sheet must tell the two apart (2026-11-30, when a landing's last picture, the
    // reading look giving way to the connections look, was read as the cards rearranging).
    const boxes = new Map();
    for (const card of document.querySelectorAll('#map-container .node-card')) {
      const id = card.dataset.id;
      if (!id || boxes.has(id)) continue;
      const r = card.getBoundingClientRect();
      boxes.set(id, [r.left, r.top, r.right, r.bottom]);
    }
    // Only a card seen in the window where it was and where it is counts as moved: a card moved out of sight or into it
    // from far off moves nothing a person sees; it leaves or comes into view (an Open's first picture, the old picture
    // redrawn, read "moved 4319 px" from cards placed far off; a landing's first map, its cards placed 3,669 px below the
    // window a frame before, read "moved 3669 px"). A card seen now and not before, in the window or drawn at all, came
    // into view.
    const seen = box => box[2] > 0 && box[0] < innerWidth && box[3] > 0 && box[1] < innerHeight;
    let most = 0, entered = 0;
    for (const [id, box] of boxes) {
      const was = lastBoxes && lastBoxes.get(id);
      if (was && seen(was) && seen(box)) for (let i = 0; i < 4; i++) most = Math.max(most, Math.abs(box[i] - was[i]));
      else if (seen(box) && !(was && seen(was))) entered += 1;
    }
    entry.cardsMoved = Math.round(most * 10) / 10;
    entry.cardsEntered = entered;
    entry.cards = boxes.size;
    lastBoxes = boxes;
  };
  let lastBoxes = null;
  // The page as the act finds it, logged as a frame of its own just before the act, so that the first picture after
  // the act is measured against what stood before it (without it, a press's first picture was measured against the
  // first frame after the press, whose new cards had not yet been placed: "moved 5904 px" on an Open).
  M.snapshot = () => {
    const now = performance.now();
    const entry = Object.assign({ at: now, ran: now }, say());
    readCards(entry);
    entry.cardsMoved = 0;
    entry.cardsEntered = 0;
    M.frames.push(entry);
  };
  const say = () => {
    const map = document.querySelector('#map-container');
    const root = map && map.querySelector('.local-placed');
    return {
      moving: !!root && root.dataset.moving === 'true',
      layoutMs: root && root.dataset.layoutMs ? Number(root.dataset.layoutMs) : null,
      camera: (map && map.dataset.camera) || null,
      arrival: (map && map.dataset.arrival) || null,
      fading: !!map && map.classList.contains('local-look-fading'),
      search: (root && root.dataset.searchStatus) || null,
      look: (map && map.dataset.look) || null
    };
  };
  let count = 0, band = null;
  const planted = now => {
    const p = M.plant;
    if (!p) return;
    if (band) { band.remove(); band = null; M.marks.off = now; }
    if (count !== p.frame) return;
    if (p.kind === 'stall') {
      M.marks.from = performance.now();
      while (performance.now() - M.marks.from < p.ms) { /* the stall */ }
      M.marks.to = performance.now();
    } else {
      band = document.createElement('div');
      band.setAttribute('style', 'position:fixed;left:0;right:0;top:40%;height:20%;background:#ff00ff;z-index:2147483647;pointer-events:none');
      document.documentElement.append(band);
      M.marks.on = now;
    }
  };
  const tick = now => {
    if (M.stopped) return;
    count += 1;
    planted(now);
    const entry = Object.assign({ at: now, ran: performance.now() }, say());
    M.frames.push(entry);
    pending.push(entry);
    channel.port2.postMessage(0);
    requestAnimationFrame(tick);
  };
  M.begin = () => {
    if (M.began !== null) return;
    M.began = performance.now();
    try {
      new PerformanceObserver(list => { for (const e of list.getEntries()) M.tasks.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
    } catch (error) { M.marks.noLongTasks = String(error); }
    requestAnimationFrame(tick);
  };
  if (${auto}) { M.act = 0; M.begin(); }
})();`;
}

interface PageLog {
  timeOrigin: number;
  act: number;
  actEnd: number | null;
  layoutBefore: number | null;
  frames: (Omit<LoggedFrame, "at"> & { at: number })[];
  tasks: [number, number][];
  marks: Record<string, number | string>;
}

/** Whether the page's last logged frame says the picture is at rest. */
async function atRest(page: Page, search: boolean): Promise<boolean> {
  return page.evaluate(search => {
    const M = (window as unknown as { __motion: { frames: { moving: boolean; camera: string | null; arrival: string | null; fading: boolean; search: string | null }[] } }).__motion;
    const last = M.frames[M.frames.length - 1];
    if (!last || !document.querySelector("#map-container .local-placed")) return false;
    return !last.moving && last.camera !== "moving" && !last.arrival && !last.fading && (!search || last.search !== "running");
  }, search);
}

/** Does the act inside the page (a press) or on it (a load, the pointer leaving, or a continuous wheel sweep). */
async function act(page: Page, scenario: Scenario, address: string, the: Act): Promise<void> {
  if (the.kind === "load") {
    await page.goto(address);
    return;
  }
  if (the.kind === "leave") {
    await page.evaluate(() => {
      const M = (window as unknown as { __motion: { begin(): void; snapshot(): void; act: number | null } }).__motion;
      M.snapshot();
      M.begin();
      M.act = performance.now();
    });
    const away = awayOf(scenario);
    await page.mouse.move(away.x, away.y);
    return;
  }
  if (the.kind === "wheel-sweep") {
    const point = await page.evaluate(cardId => {
      const view = document.querySelector<HTMLElement>("#view-map") ?? document.body;
      const vr = view.getBoundingClientRect();
      if (cardId) {
        const card = document.querySelector<HTMLElement>(`#map-container .node-card[data-id="${CSS.escape(cardId)}"]`);
        if (card) {
          const r = card.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          if (cx > vr.left + 40 && cx < vr.right - 40 && cy > vr.top + 80 && cy < vr.bottom - 80) {
            return { x: Math.round(cx), y: Math.round(cy) };
          }
        }
      }
      return { x: Math.round(vr.left + vr.width / 2), y: Math.round(vr.top + vr.height / 2) };
    }, the.card ?? null);
    await page.mouse.move(point.x, point.y);
    await page.evaluate(() => {
      const M = (window as unknown as { __motion: { begin(): void; snapshot(): void; act: number | null } }).__motion;
      M.snapshot();
      M.begin();
      M.act = performance.now();
    });
    for (const leg of the.steps) {
      const interval = leg.intervalMs ?? 90;
      for (let i = 0; i < leg.count; i++) {
        await page.mouse.wheel(0, leg.deltaY);
        await new Promise(resolve => setTimeout(resolve, interval));
      }
    }
    return;
  }
  await page.evaluate(selector => {
    const M = (window as unknown as { __motion: { begin(): void; snapshot(): void; act: number | null; actEnd?: number; layoutBefore?: number | null } }).__motion;
    const button = document.querySelector<HTMLElement>(selector);
    if (!button) throw new Error(`Nothing to press at ${selector}`);
    const said = document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.layoutMs;
    M.layoutBefore = said ? Number(said) : null;
    M.snapshot();
    M.begin();
    M.act = performance.now();
    button.click();
    M.actEnd = performance.now();
  }, the.selector);
}

/** Convert logged real-clock frames with tracked scale samples into `FrameTelemetry[]` for monotonicity checking. */
function realFramesToTelemetry(frames: readonly LoggedFrame[], viewport: { width: number; height: number }): FrameTelemetry[] {
  const out: FrameTelemetry[] = [];
  let index = 0;
  for (const f of frames) {
    if (f.unread || !f.cameraScale || !f.scales) continue;
    const cards = Object.entries(f.scales).map(([id, sample]) => ({
      id,
      pinned: true,
      focused: false,
      testBacked: false,
      onScreen: sample.onScreen,
      rect: { left: 0, top: 0, right: 100, bottom: 100 },
      titleVisible: sample.titlePx !== null,
      titlePx: sample.titlePx,
      dualTitleOverlap: false,
      symbolPx: sample.symbolPx,
      dotPx: sample.dotPx,
      hasDescriptionNodes: false,
      descriptionVisible: false,
      testRingClipped: false,
      intraCardOverlap: null
    }));
    if (!cards.length) continue;
    out.push({
      frame: ++index,
      at: Math.round(f.ran),
      cameraScale: f.cameraScale,
      safeViewport: { left: 0, top: 0, right: viewport.width, bottom: viewport.height },
      cards,
      wires: []
    });
  }
  return out;
}

/**
 * Captures one scenario of one build on the real clock. The screencast runs from before the act until the picture has
 * been at rest for a while and no new picture has come for `quietMs`, or until the cap; each picture is written into
 * `work` as it comes.
 */
export async function captureReal(browser: Browser, origin: string, label: string, scenario: Scenario, options: CaptureOptions & { plant?: Plant | null; work: string; capMs?: number; quietMs?: number }): Promise<RealCapture> {
  const plant = options.plant ?? null;
  const loadBefore = os.loadavg()[0];
  const viewport = viewportOf(scenario);
  const { context, page, cdp, errors } = await openPage(browser, origin, scenario, options);
  const address = addressOf(origin, scenario);
  const isLoad = scenario.act.kind === "load";
  await page.addInitScript({ content: pageHook(scenario.tracked, plant, isLoad) });
  const dir = path.join(options.work, `${scenario.name}-${label}-real`.replace(/[^\w.-]+/gu, "_"));
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const raw: { ts: number; file: string; same: boolean }[] = [];
  let previous = "";
  let screencasting = false;
  try {
    if (!isLoad) {
      await page.goto(address);
      await mapStill(page);
      await prepare(page, scenario.prepare);
    }
    const onFrame = ({ data, metadata, sessionId }: { data: string; metadata: { timestamp?: number }; sessionId: number }): void => {
      // Acknowledged at once: the browser sends the next picture only when the one before is acknowledged.
      cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
      const file = path.join(dir, `p${String(raw.length).padStart(4, "0")}.jpg`);
      raw.push({ ts: (metadata.timestamp ?? Date.now() / 1000) * 1000, file, same: data === previous });
      previous = data;
      fs.writeFileSync(file, Buffer.from(data, "base64"));
    };
    cdp.on("Page.screencastFrame", onFrame);
    await startScreencast(cdp);
    screencasting = true;
    // The picture as it stands before the act: the screencast sends one at its start, and the act waits until the
    // browser has presented nothing new for a while, so that what follows is the act's.
    await waitFor(() => raw.length > 0, 3000).catch(error => { if (!isLoad) throw error; });
    if (!isLoad) await quietFor(() => raw[raw.length - 1].ts, 400, 5000);
    await act(page, scenario, address, scenario.act);
    const capMs = options.capMs ?? 30_000 * Math.max(1, options.cpuThrottle);
    const quietMs = options.quietMs ?? 800;
    const started = Date.now();
    let ended: RealCapture["ended"] = "cap";
    while (Date.now() - started < capMs) {
      await new Promise(resolve => setTimeout(resolve, 200));
      const lastPicture = raw[raw.length - 1]?.ts ?? 0;
      if (Date.now() - started <= 1000 || Date.now() - lastPicture <= quietMs || !await atRest(page, options.search).catch(() => false)) continue;
      // The page's answer waits for its thread, so it comes back as the page's last long task ends, before the picture
      // that task draws is presented. The screencast runs one more quiet period after the answer, and the capture ends
      // only if no picture came in it; until 2026-11-30 it stopped at the answer, and two of five landings lost their
      // last picture, the change of look 1.1 to 1.4 s after the one before (Probes/landing-jump of that day).
      const answered = Date.now(), count = raw.length;
      await quietFor(() => Math.max(answered, raw[raw.length - 1]?.ts ?? 0), quietMs, quietMs * 4);
      if (raw.length === count) { ended = "still"; break; }
    }
    await cdp.send("Page.stopScreencast");
    screencasting = false;
    const log = await page.evaluate(() => {
      const M = (window as unknown as { __motion: { act: number; actEnd?: number; layoutBefore?: number | null; frames: unknown[]; tasks: [number, number][]; marks: Record<string, number>; stopped: boolean } }).__motion;
      M.stopped = true;
      return { timeOrigin: performance.timeOrigin, act: M.act, actEnd: M.actEnd ?? null, layoutBefore: M.layoutBefore ?? null, frames: M.frames, tasks: M.tasks, marks: M.marks };
    }) as PageLog;
    const finalTelemetry = scenario.checkSubject ? await readFrameTelemetry(page, log.frames.length, Math.round(Date.now() - started)).catch(() => null) : null;
    const actEpochMs = log.timeOrigin + log.act;
    const rel = (t: number): number => Math.round((t - log.act) * 10) / 10;
    const frames = log.frames.map(frame => ({ ...frame, at: rel(frame.at), ran: rel(frame.ran), ...(frame.drawn === undefined ? null : { drawn: rel(frame.drawn) }) }));
    const lastLayout = frames.length ? frames[frames.length - 1].layoutMs : null;
    const marks = log.marks;
    const tasks: [number, number][] = log.tasks.filter(([start, duration]) => start + duration >= log.act).map(([start, duration]) => [rel(start), Math.round(duration)]);
    const pictures = raw.map(picture => ({ at: Math.round((picture.ts - actEpochMs) * 10) / 10, file: picture.file, same: picture.same }));

    // Evaluate real-clock oracles (long-task budget, continuous scale monotonicity, and subject continuity if asked).
    const freshAfter = pictures.filter(p => !p.same && p.at > 0).map(p => p.at);
    let maxGap: number | null = null;
    for (let i = 1; i < freshAfter.length; i++) maxGap = Math.max(maxGap ?? 0, freshAfter[i] - freshAfter[i - 1]);
    const verdicts: OracleVerdict[] = [
      checkRealClockBudget(tasks, scenario.act.kind === "wheel-sweep" ? maxGap : null, { cpuThrottle: options.cpuThrottle }),
      checkScaleMonotonicity(realFramesToTelemetry(frames, viewport))
    ];
    if (finalTelemetry) verdicts.push(checkSubjectContinuity([finalTelemetry], scenario.subjectId));
    const oracles = summarizeOracles(verdicts);

    const capture: RealCapture = {
      scenario: scenario.name, label, viewport, actEpochMs,
      actTaskMs: log.actEnd === null ? null : Math.round(log.actEnd - log.act),
      // The page's figure is its last layout's; a press that laid nothing out leaves the figure it found, which is not this act's.
      layoutMs: lastLayout !== null && (isLoad || lastLayout !== log.layoutBefore) ? lastLayout : null,
      pictures,
      frames,
      tasks,
      oracles,
      plant: plant ? { ...plant, ...Object.fromEntries(Object.entries(marks).filter(([, value]) => typeof value === "number").map(([key, value]) => [key, rel(value as number)])) } : null,
      load: { before: loadBefore, after: os.loadavg()[0] },
      cpuThrottle: options.cpuThrottle, search: options.search, errors, ended
    };
    return capture;
  } finally {
    if (screencasting) await cdp.send("Page.stopScreencast").catch(() => undefined);
    await context.close();
  }
}

/** Starts the screencast: every presented picture, at the window's own size, as JPEG. */
async function startScreencast(cdp: CDPSession): Promise<void> {
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 80, everyNthFrame: 1 });
}

/** Waits until the last picture came at least `ms` ago, or `cap` ms have passed. */
async function quietFor(last: () => number, ms: number, cap: number): Promise<void> {
  const started = Date.now();
  while (Date.now() - last() < ms && Date.now() - started < cap) await new Promise(resolve => setTimeout(resolve, 25));
}

async function waitFor(test: () => boolean, ms: number): Promise<void> {
  const started = Date.now();
  while (!test()) {
    if (Date.now() - started > ms) throw new Error("The screencast sent no picture.");
    await new Promise(resolve => setTimeout(resolve, 20));
  }
}
