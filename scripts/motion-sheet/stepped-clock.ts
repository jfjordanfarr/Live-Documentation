/// <reference lib="dom" />
/**
 * @file stepped-clock.ts
 * @description The motion sheet's stepped clock, the method of the blind trial of 2026-11-27: the page's clocks move
 * only when the capture moves them, together, one 16 ms frame at a time, and a picture is taken between steps. The
 * script's clock is Playwright's fake clock (`performance.now`, `Date`, timers and `requestAnimationFrame`), installed
 * before the page loads; the clock of CSS transitions, CSS animations and Web Animations is stopped through the DevTools
 * protocol and every running animation is moved on by hand by the same amount. Whatever the machine's speed, the
 * frames show the motion's own path at known instants: two builds whose paths agree give the same frames.
 */
import { type Browser, type CDPSession, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { addressOf, AWAY, mapStill, openPage, prepare, type CaptureOptions } from "./browser";
import type { Act, Scenario } from "./scenarios";

/** One frame of the page's own time. */
export const TICK = 16;

/** One stepped frame: its number from 1, its time in ms of the page's own clock from the act, its picture and what the page said. */
export interface SteppedFrame {
  frame: number;
  at: number;
  file: string;
  moving: boolean;
  places: Record<string, number[] | null>;
}

/** One build's stepped capture of one scenario. */
export interface SteppedCapture {
  scenario: string;
  label: string;
  step: number;
  frames: SteppedFrame[];
  load: { before: number; after: number };
  errors: string[];
}

/** Both of the page's clocks, moved together a frame at a time once frozen. */
class Time {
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

async function said(page: Page, tracked: readonly string[]): Promise<Pick<SteppedFrame, "moving" | "places">> {
  return page.evaluate(tracked => {
    const root = document.querySelector<HTMLElement>("#map-container .local-placed");
    const places: Record<string, number[] | null> = {};
    for (const id of tracked) {
      const card = document.querySelector(`#map-container .node-card[data-id="${CSS.escape(id)}"]`);
      places[id] = card ? (({ x, y, width, height }) => [x, y, width, height].map(v => Math.round(v * 10) / 10))(card.getBoundingClientRect()) : null;
    }
    return { moving: root?.dataset.moving === "true", places };
  }, tracked);
}

async function act(page: Page, the: Act): Promise<void> {
  if (the.kind === "leave") { await page.mouse.move(AWAY.x, AWAY.y); return; }
  if (the.kind === "load") throw new Error("A load cannot be stepped.");
  await page.evaluate(selector => {
    const button = document.querySelector<HTMLElement>(selector);
    if (!button) throw new Error(`Nothing to press at ${selector}`);
    button.click();
  }, the.selector);
}

/** Captures one scenario of one build on the stepped clock: `count` frames at the scenario's spacing, the first before the act. */
export async function captureStepped(browser: Browser, origin: string, label: string, scenario: Scenario, options: CaptureOptions & { work: string; count?: number }): Promise<SteppedCapture> {
  const how = scenario.stepped === undefined ? { prepare: scenario.prepare, act: scenario.act } : scenario.stepped;
  if (!how) throw new Error(`${scenario.name} has no stepped capture.`);
  if (scenario.step % TICK !== 0) throw new Error(`${scenario.name}: a spacing of ${scenario.step} ms is not a whole number of ${TICK} ms frames.`);
  const count = options.count ?? 16;
  const loadBefore = os.loadavg()[0];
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
    if (how.prepare[0]?.kind !== "hold-subject") await mapStill(page);
    await prepare(page, how.prepare);
    const time = new Time(page, cdp);
    await time.freeze();
    const frames: SteppedFrame[] = [];
    const shoot = async (frame: number, at: number): Promise<void> => {
      const file = path.join(dir, `f${String(frame).padStart(2, "0")}.png`);
      // The caret blinks on the browser's own clock, which the capture does not hold; it is hidden, so that two builds compare.
      await page.screenshot({ path: file, type: "png", caret: "hide", animations: "allow" });
      frames.push({ frame, at, file, ...await said(page, scenario.tracked) });
    };
    // Frame 1 is the picture as the act finds it; the act follows at once, at 0 ms.
    await shoot(1, 0);
    await act(page, how.act);
    for (let at = TICK, frame = 2; frame <= count; at += TICK) {
      await time.move(TICK);
      if (at % scenario.step === 0) await shoot(frame++, at);
    }
    return { scenario: scenario.name, label, step: scenario.step, frames, load: { before: loadBefore, after: os.loadavg()[0] }, errors };
  } finally {
    await context.close();
  }
}
