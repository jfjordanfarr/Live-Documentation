/// <reference lib="dom" />
/**
 * @file stepped-clock.ts
 * @description The motion sheet's stepped clock, the method of the blind trial of 2026-11-27: the page's clocks move
 * only when the capture moves them, together, one 16 ms frame at a time, and a picture is taken between steps. The
 * script's clock is Playwright's fake clock (`performance.now`, `Date`, timers and `requestAnimationFrame`), installed
 * before the page loads; the clock of CSS transitions, CSS animations and Web Animations is stopped through the DevTools
 * protocol and every running animation is moved on by hand by the same amount. Whatever the machine's speed, the
 * frames show the motion's own path at known instants: two builds whose paths agree give the same frames, and every
 * frame carries breakpoint-agnostic telemetry for automated motion oracles.
 */
import { type Browser, type CDPSession, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { addressOf, awayOf, currentScale, mapStill, openPage, prepare, readFrameTelemetry, viewportOf, type CaptureOptions } from "./browser";
import { evaluateSteppedOracles, type FrameTelemetry, type OracleReport } from "./oracles";
import type { Act, Scenario } from "./scenarios";

/** One frame of the page's own time. */
export const TICK = 16;

/** Native pixel crop box inside the viewport, used when a scenario draws 1:1 close-up sheets. */
export interface CropBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One stepped frame: its number from 1, its time in ms of the page's own clock from the act, its picture and what the page said. */
export interface SteppedFrame {
  frame: number;
  at: number;
  file: string;
  moving: boolean;
  places: Record<string, number[] | null>;
  /** The camera's transform as the page wrote it, how many cards are drawn, and a weighted sum of every card's box. */
  layout: { camera: string | null; cards: number; sum: number };
  /** Breakpoint-agnostic per-frame geometry & wire telemetry for automated oracles. */
  telemetry: FrameTelemetry;
}

/** One build's stepped capture of one scenario. */
export interface SteppedCapture {
  scenario: string;
  label: string;
  step: number;
  viewport: { width: number; height: number };
  /** Native 1:1 pixel crop box resolved at frame 1, when the scenario declares `crop`. */
  cropBox: CropBox | null;
  /** Every animation the page held when its clocks were stopped, and how far through it was. */
  animating: { name: string; where: string; state: string; at: number; of: number }[];
  /** Every card's box [x, y, width, height] as the act found the page, by file. */
  atRest: Record<string, number[]>;
  /** Every wire's drawing (its path's `d`) as the act found the page; compared between captures, not written to the log whole. */
  wiresAtRest: Record<string, string>;
  frames: SteppedFrame[];
  /** Automated product-truth motion oracle verdicts for this capture. */
  oracles: OracleReport;
  load: { before: number; after: number };
  errors: string[];
}

/** Both of the page's clocks, moved together a frame at a time once frozen. */
export class Time {
  constructor(private readonly page: Page, private readonly cdp: CDPSession) {}

  /** Stops both clocks where they stand. */
  async freeze(): Promise<void> {
    const now = await this.page.evaluate(() => Date.now());
    await this.page.clock.pauseAt(now + TICK);
    await this.cdp.send("Animation.setPlaybackRate", { playbackRate: 0 });
    await this.page.evaluate(() => {
      const seen = new WeakSet<Animation>();
      for (const animation of document.getAnimations()) seen.add(animation);
      (window as unknown as { __motionSeen: WeakSet<Animation> }).__motionSeen = seen;
    });
    // The fake clock runs frames at whole 16 ms steps from where it was installed, and the freeze lands anywhere between
    // two of them, so the act would fall at a different place in the frame from one capture to the next and every frame
    // after it would show the move up to 16 ms earlier or later (a build against itself differed by 49 px, measured
    // 2026-11-30). The clock is moved on, a millisecond at a time, to the start of the next frame, and the act falls there.
    await this.page.evaluate(() => {
      const flag = window as unknown as { __motionFrame?: boolean };
      flag.__motionFrame = false;
      requestAnimationFrame(() => { flag.__motionFrame = true; });
    });
    for (let ms = 0; ms <= TICK; ms++) {
      if (await this.page.evaluate(() => (window as unknown as { __motionFrame?: boolean }).__motionFrame === true)) return;
      await this.page.clock.runFor(1);
    }
    throw new Error("The page's frame did not come within one frame of the fake clock.");
  }

  /**
   * Presses a button inside the page with the clocks stopped, then moves them on a frame at a time until the map has
   * been at rest for five frames running (no move, no camera motion, no fade, no search, no animation of a finite
   * length running), so that the press and everything it set going are drawn on the stepped clock.
   */
  async press(selector: string): Promise<void> {
    await this.page.evaluate(selector => {
      const button = document.querySelector<HTMLElement>(selector);
      if (!button) throw new Error(`Nothing to press at ${selector}`);
      button.click();
    }, selector);
    let quiet = 0;
    for (let step = 0; step < 900 && quiet < 5; step++) {
      await this.move(TICK);
      const still = await this.page.evaluate(() => {
        const map = document.querySelector<HTMLElement>("#map-container");
        const root = map?.querySelector<HTMLElement>(".local-placed");
        return !!root && root.dataset.moving !== "true" && map!.dataset.camera !== "moving" && !map!.classList.contains("local-look-fading")
          && root.dataset.searchStatus !== "running"
          && document.getAnimations().every(animation => animation.playState !== "running" || animation.effect?.getComputedTiming().endTime === Infinity);
      });
      quiet = still ? quiet + 1 : 0;
    }
    if (quiet < 5) throw new Error(`The map did not come to rest within ${900 * TICK} ms of the page's time after pressing ${selector}.`);
  }

  /** Steps Zoom Out / Zoom In buttons on the stepped clock until viewport scale `k` reaches `targetK`. */
  async zoomToScale(targetK: number, direction: "out" | "in", maxClicks = 20): Promise<void> {
    const selector = direction === "out" ? '#controls [data-zoom="out"]' : '#controls [data-zoom="in"]';
    for (let i = 0; i < maxClicks; i++) {
      const k = await currentScale(this.page);
      if (direction === "out" ? k <= targetK : k >= targetK) break;
      const enabled = await this.page.evaluate(sel => {
        const btn = document.querySelector<HTMLButtonElement>(sel);
        return Boolean(btn && !btn.disabled);
      }, selector);
      if (!enabled) break;
      await this.press(selector);
    }
  }

  /** Moves the clocks on by `ms`: the script's timers and frames first, then every running animation by the same amount. */
  async move(ms: number): Promise<void> {
    await this.page.clock.runFor(ms);
    await this.page.evaluate(dt => {
      const seen = (window as unknown as { __motionSeen: WeakSet<Animation> }).__motionSeen;
      for (const animation of document.getAnimations()) {
        // An animation first met now began inside the step just run: it is left at its start, within one frame of the truth.
        if (!seen.has(animation)) { seen.add(animation); continue; }
        if (animation.playState !== "running") continue;
        const current = animation.currentTime;
        if (current === null) continue;
        animation.currentTime = Number(current) + dt * (animation.playbackRate || 1);
      }
    }, ms);
  }
}

async function said(page: Page, tracked: readonly string[]): Promise<Pick<SteppedFrame, "moving" | "places" | "layout">> {
  return page.evaluate(tracked => {
    const root = document.querySelector<HTMLElement>("#map-container .local-placed");
    // To a thousandth of a pixel: a card a few hundredths apart draws its text's edges differently, which a tenth hid
    // (2026-11-30, when two captures of one build differed in thousands of pixels with places "identical" to 0.1 px).
    const exact = (value: number): number => Math.round(value * 1000) / 1000;
    const places: Record<string, number[] | null> = {};
    for (const id of tracked) {
      const card = document.querySelector(`#map-container .node-card[data-id="${CSS.escape(id)}"]`);
      places[id] = card ? (({ x, y, width, height }) => [x, y, width, height].map(exact))(card.getBoundingClientRect()) : null;
    }
    // The camera as the page wrote it, and every card's box summed, so that a difference anywhere in the layout shows.
    const viewport = document.getElementById("map-viewport");
    const cards = [...document.querySelectorAll("#map-container .node-card")].map(card => card.getBoundingClientRect());
    const layout = {
      camera: viewport ? viewport.style.transform || getComputedStyle(viewport).transform : null,
      cards: cards.length,
      sum: exact(cards.reduce((total, r) => total + r.x + 2 * r.y + 3 * r.width + 5 * r.height, 0))
    };
    return { moving: root?.dataset.moving === "true", places, layout };
  }, tracked);
}

async function act(page: Page, scenario: Scenario, the: Act): Promise<void> {
  if (the.kind === "leave") {
    const away = awayOf(scenario);
    await page.mouse.move(away.x, away.y);
    return;
  }
  if (the.kind === "load") throw new Error("A load cannot be stepped.");
  if (the.kind === "wheel-sweep") throw new Error("A wheel-sweep runs on the real clock.");
  await page.evaluate(selector => {
    const button = document.querySelector<HTMLElement>(selector);
    if (!button) throw new Error(`Nothing to press at ${selector}`);
    button.click();
  }, the.selector);
}

/** Resolve a native 1:1 pixel crop box centered horizontally on the requested card at frame 1. */
function resolveCropBox(scenario: Scenario, atRest: Readonly<Record<string, number[]>>): CropBox | null {
  if (!scenario.crop) return null;
  const vp = viewportOf(scenario);
  const width = Math.min(vp.width, scenario.crop.width ?? 440);
  const height = Math.min(vp.height, scenario.crop.height ?? 440);
  const cardBox = atRest[scenario.crop.card];
  const centerX = cardBox ? cardBox[0] + cardBox[2] / 2 : vp.width / 2;
  const topY = cardBox ? cardBox[1] + (scenario.crop.topOffset ?? -24) : (vp.height - height) / 2;
  const x = Math.max(0, Math.min(vp.width - width, Math.round(centerX - width / 2)));
  const y = Math.max(0, Math.min(vp.height - height, Math.round(topY)));
  return { x, y, width, height };
}

/** Captures one scenario of one build on the stepped clock: `count` frames at the scenario's spacing, the first before the act. */
export async function captureStepped(browser: Browser, origin: string, label: string, scenario: Scenario, options: CaptureOptions & { work: string; count?: number }): Promise<SteppedCapture> {
  const how = scenario.stepped === undefined ? { prepare: scenario.prepare, act: scenario.act } : scenario.stepped;
  if (!how) throw new Error(`${scenario.name} has no stepped capture.`);
  if (scenario.step % TICK !== 0) throw new Error(`${scenario.name}: a spacing of ${scenario.step} ms is not a whole number of ${TICK} ms frames.`);
  const count = options.count ?? 16;
  const loadBefore = os.loadavg()[0];
  const viewport = viewportOf(scenario);
  const { context, page, cdp, errors } = await openPage(browser, origin, scenario, options);
  const dir = path.join(options.work, `${scenario.name}-${label}-stepped`.replace(/[^\w.-]+/gu, "_"));
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  try {
    await page.clock.install();
    await cdp.send("Animation.enable");
    await page.goto(addressOf(origin, scenario));
    // An arrival is held while it rests, which it does only for its first moments: the hold is taken at once, as the
    // 2026-11-27 trial took it, and not after the picture is still, by when the arrival may have eased away.
    const held = how.prepare[0]?.kind === "hold-subject";
    if (!held) await mapStill(page);
    else await prepare(page, how.prepare);
    // Every animation of a finite length still running ends before the clocks stop. The suite's still picture waits out
    // fades of opacity and visibility, and a directory's outline still changing colour after the prepare step's Open was
    // caught part way at a different point in each capture: Pin's frames 1 to 7 differed in 2,360 to 7,636 px, all on
    // that outline, between two captures of one build (2026-11-30). An endless animation, such as a spinner, is left
    // running and named in the log.
    if (how.act.kind !== "leave") {
      await page.waitForFunction(() => document.getAnimations().every(animation =>
        animation.playState !== "running" || animation.effect?.getComputedTiming().endTime === Infinity), undefined, { timeout: 10_000, polling: 50 })
        .catch(() => undefined);
    }
    const time = new Time(page, cdp);
    await time.freeze();
    // The presses that bring the page to the scenario's start are made on the stepped clock too. Made on the real clock,
    // the move each starts was drawn in whichever frames the machine gave it, and the camera's hold on the held card,
    // which reads the card's place in whole 64ths of a pixel each frame, ended a few thousandths of a pixel elsewhere from
    // one capture to the next; every card at rest then stood that far off, and the act's own move tipped the same
    // rounding into hundredths, enough to draw text a pixel differently (Pin and Close, 2026-11-30).
    if (!held) {
      for (const step of how.prepare) {
        if (step.kind === "press") await time.press(step.selector);
        else if (step.kind === "zoom-to-scale") await time.zoomToScale(step.targetK, step.direction, step.maxClicks);
      }
    }
    // What was still animating when the clocks stopped: a run that froze it at another point draws other pictures.
    const animating = await page.evaluate(() => document.getAnimations().map(animation => {
      const target = (animation.effect as KeyframeEffect | null)?.target as Element | null;
      const name = animation instanceof CSSTransition ? `transition ${animation.transitionProperty}` : animation instanceof CSSAnimation ? `animation ${animation.animationName}` : "script animation";
      const where = target ? `${target.tagName.toLowerCase()}${target.id ? `#${target.id}` : ""}${[...target.classList].slice(0, 3).map(c => `.${c}`).join("")}` : "none";
      return { name, where, state: animation.playState, at: Math.round(Number(animation.currentTime ?? -1)), of: Math.round(Number(animation.effect?.getComputedTiming().endTime ?? -1)) };
    }));
    // Every card's box as the act finds the page, to a thousandth of a pixel, keyed by file (a second card of one file by
    // its order): two captures that differ at rest name here the cards that differ.
    const atRest = await page.evaluate(() => {
      const boxes: Record<string, number[]> = {};
      for (const card of document.querySelectorAll<HTMLElement>("#map-container .node-card")) {
        let key = card.dataset.id ?? "?";
        for (let n = 2; key in boxes; n++) key = `${card.dataset.id ?? "?"} #${n}`;
        const r = card.getBoundingClientRect();
        boxes[key] = [r.x, r.y, r.width, r.height].map(v => Math.round(v * 1000) / 1000);
      }
      // Every wire's drawing as the page wrote it, keyed by its ends and symbols (a second wire of one key by its order).
      const wires: Record<string, string> = {};
      for (const wire of document.querySelectorAll<SVGElement>("#map-connections .connection-path")) {
        const d = wire.dataset;
        let key = `${d.sourceId}|${d.targetId}|${d.sourceSymbol ?? ""}|${d.targetSymbol ?? ""}|${wire.getAttribute("class") ?? ""}`;
        for (let n = 2; key in wires; n++) key = `${key.replace(/ #\d+$/u, "")} #${n}`;
        wires[key] = wire.getAttribute("d") ?? wire.getAttribute("points") ?? "";
      }
      return { boxes, wires };
    });
    const cropBox = resolveCropBox(scenario, atRest.boxes);
    const frames: SteppedFrame[] = [];
    const shoot = async (frame: number, at: number): Promise<void> => {
      const file = path.join(dir, `f${String(frame).padStart(2, "0")}.png`);
      // The caret blinks on the browser's own clock, which the capture does not hold; it is hidden, so that two builds compare.
      await page.screenshot({ path: file, type: "png", caret: "hide", animations: "allow" });
      const [info, telemetry] = await Promise.all([said(page, scenario.tracked), readFrameTelemetry(page, frame, at)]);
      frames.push({ frame, at, file, ...info, telemetry });
    };
    // Frame 1 is the picture as the act finds it; the act follows at once, at 0 ms.
    await shoot(1, 0);
    await act(page, scenario, how.act);
    for (let at = TICK, frame = 2; frame <= count; at += TICK) {
      await time.move(TICK);
      if (at % scenario.step === 0) await shoot(frame++, at);
    }
    const oracles = evaluateSteppedOracles(frames.map(f => f.telemetry), {
      checkMonotonicity: true,
      checkSubject: scenario.checkSubject,
      subjectId: scenario.subjectId
    });
    return {
      scenario: scenario.name, label, step: scenario.step, viewport, cropBox, animating,
      atRest: atRest.boxes, wiresAtRest: atRest.wires, frames, oracles,
      load: { before: loadBefore, after: os.loadavg()[0] }, errors
    };
  } finally {
    await context.close();
  }
}
