/**
 * The motion-reading probe of 2026-11-27: real transitions of the built Explorer captured as time-ordered frames, some
 * with one defect planted at capture time, so that how well a model reads motion from frames can be measured blind.
 * The method is in README.md beside this file; the clips and their plants are in clips.ts.
 *
 *   npx tsx <this folder>/capture.ts --probe [--only id,id] --out <dir>    dense frames, to learn a clip's timing
 *   npx tsx <this folder>/capture.ts [--only id,id] --out <dir>            the clip's 16 frames, full size
 *
 * Run inside the browser lane (`node scripts/browser-lane.mjs --label motion-builder -- npx tsx …`), a few clips a
 * hold. The site is this checkout's `dist/explorer`, built beforehand, served on a free port of the script's own.
 *
 * Time. The page's clock is Playwright's fake clock, installed before the page loads, so that `performance.now`,
 * `Date`, timers and `requestAnimationFrame` run only when the script moves them; and the document timeline of CSS
 * transitions, CSS animations and Web Animations is stopped (`Animation.setPlaybackRate` 0 through the DevTools
 * protocol) and every animation is moved on by hand by the same amount at each step. Both clocks move together, in
 * steps of one 16 ms frame, and a frame is taken between steps, so that every frame shows the page at a known instant
 * of the transition's own time and none is torn.
 */
import { chromium, type CDPSession, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions } from "../../../../../../../../tests/e2e/browser-launch";
import { CLIPS, type Clip, type Run } from "./clips";

export const REPO = path.resolve(__dirname, "../../../../../../../..");
const SITE = path.join(REPO, "dist/explorer");
/** One frame of the page's own time, the step both clocks move by. */
export const TICK = 16;
export const VIEWPORT = { width: 1440, height: 900 };
export const FRAMES = 16;

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const port = (server.address() as net.AddressInfo).port;
      server.close(() => resolve(port));
    });
  });
}

async function answers(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const socket = net.connect({ host: "127.0.0.1", port });
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", () => resolve(false));
  });
}

async function serve(): Promise<{ origin: string; stop(): void }> {
  const port = await freePort();
  const server: ChildProcess = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), SITE, "-p", String(port), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
  for (let i = 0; i < 100 && !(await answers(port)); i++) await new Promise(resolve => setTimeout(resolve, 100));
  if (!(await answers(port))) { server.kill(); throw new Error(`the site's server did not answer on ${port}`); }
  return { origin: `http://127.0.0.1:${port}`, stop: () => { server.kill(); } };
}

/** Both of the page's clocks, moved together a frame at a time once frozen. */
export class Time {
  /** Milliseconds of the transition's own time since the trigger, as stamped on the frames. */
  stamp = 0;
  /** Milliseconds the page's clocks have moved since the freeze; differs from the stamp only where a plant warps time. */
  moved = 0;
  constructor(readonly page: Page, private readonly cdp: CDPSession) {}

  async freeze(): Promise<void> {
    const now = await this.page.evaluate(() => Date.now());
    await this.page.clock.pauseAt(now + TICK);
    await this.cdp.send("Animation.setPlaybackRate", { playbackRate: 0 });
    await this.page.evaluate(() => {
      const seen = new WeakSet<Animation>();
      for (const animation of document.getAnimations()) seen.add(animation);
      (window as unknown as { __motionSeen: WeakSet<Animation> }).__motionSeen = seen;
    });
  }

  /** Moves the page's clocks on by `ms`, the script's timers and frames first, then every animation by the same amount. */
  async move(ms: number): Promise<void> {
    if (ms > 0) await this.page.clock.runFor(ms);
    await this.page.evaluate(dt => {
      const seen = (window as unknown as { __motionSeen: WeakSet<Animation> }).__motionSeen;
      for (const animation of document.getAnimations()) {
        // An animation first met now began inside the step just run, at its end for a style changed by a frame's
        // callback: it is left at its start, within one frame of the truth.
        if (!seen.has(animation)) { seen.add(animation); continue; }
        if (animation.playState !== "running" || dt <= 0) continue;
        const current = animation.currentTime;
        if (current === null) continue;
        animation.currentTime = Number(current) + dt * (animation.playbackRate || 1);
      }
    }, ms);
    this.moved += ms;
  }
}

/** The page side of the clock's warp and of a plant's per-frame work, installed before the page's own scripts. */
const PLANT_HOOK = `(() => {
  const fakeFrame = window.requestAnimationFrame;
  const fakeNow = performance.now.bind(performance);
  const warp = t => (window.__warp ? window.__warp(t) : t);
  performance.now = () => warp(fakeNow());
  window.requestAnimationFrame = callback => fakeFrame.call(window, now => {
    const t = warp(now);
    if (window.__plantFrame) window.__plantFrame(t, "before");
    try { return callback(t); } finally { if (window.__plantFrame) window.__plantFrame(t, "after"); }
  });
})();`;

export async function shot(page: Page, file: string, probe: boolean): Promise<void> {
  await page.screenshot({ path: file, type: probe ? "jpeg" : "png", quality: probe ? 55 : undefined, caret: "initial", animations: "allow" });
}

/** What the page says of its motion, for the probe's log. */
async function state(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(() => {
    const map = document.querySelector<HTMLElement>("#map-container");
    const root = map?.querySelector<HTMLElement>(".local-placed");
    const graph = document.getElementById("graph-svg");
    return {
      arrival: map?.dataset.arrival ?? null,
      camera: map?.dataset.camera ?? null,
      fading: !!map?.classList.contains("local-look-fading"),
      moving: root?.dataset.moving ?? null,
      turning: document.querySelector("[data-turning]")?.getAttribute("data-turning") ?? null,
      transition: !!document.querySelector(".perspective-transition"),
      busy: graph?.getAttribute("aria-busy") ?? null,
      building: graph?.dataset.building ?? null,
      substeps: graph?.dataset.motionSubsteps ?? null,
      running: document.getAnimations().filter(animation => animation.playState === "running").length
    };
  });
}

async function runClip(clip: Clip, origin: string, out: string, probe: boolean): Promise<Record<string, unknown>> {
  const browser = await chromium.launch(browserLaunchOptions());
  const log: Record<string, unknown> = { id: clip.id, began: new Date().toISOString() };
  try {
    const persisted = { version: PERSISTED_UI_VERSION, tuning: { ...clip.tuning, localMap: { searchStarts: 0, ...(clip.tuning?.localMap as object | undefined) } } };
    const context = await browser.newContext({
      viewport: VIEWPORT, deviceScaleFactor: 1,
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify(persisted) }] }] }
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(String(error)));
    await page.clock.install();
    // tsx keeps functions' names by wrapping them in a helper the page does not have; functions sent to the page need it.
    await page.addInitScript({ content: "window.__name = (target) => target;" });
    // The same hook in every clip, planted or not: each frame's callbacks see the clock through an optional warp, and an
    // optional plant runs before and after each of them. Unset, as in every unplanted clip, it changes nothing.
    await page.addInitScript({ content: PLANT_HOOK });
    await clip.before?.(page);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Animation.enable");
    const time = new Time(page, cdp);
    const run: Run = { page, time, origin, log };
    await page.goto(`${origin}${clip.url}`);
    await clip.prepare(run);
    await time.freeze();
    const dir = path.join(out, clip.id);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const step = clip.step;
    if (step % TICK !== 0) throw new Error(`${clip.id}: a step of ${step} ms is not a whole number of frames`);
    const frames: { frame: number; stamp: number; moved: number; state?: Record<string, unknown> }[] = [];
    // Frame 1 is the picture as it stands before the trigger; the trigger follows at once, at 0 ms.
    const total = probe ? clip.probeMs : step * (FRAMES - 1);
    const every = probe ? (clip.probeEvery ?? TICK) : step;
    let frame = 0;
    for (let stamp = 0; stamp <= total; stamp += TICK) {
      if (stamp > 0) {
        const want = clip.plant?.clock ? clip.plant.clock(stamp) : stamp;
        await time.move(want - time.moved);
        time.stamp = stamp;
        await clip.plant?.tick?.(run, stamp);
      }
      if (stamp % every === 0) {
        frame++;
        await clip.plant?.beforeFrame?.(run, frame, stamp);
        const file = path.join(dir, probe ? `t${String(stamp).padStart(5, "0")}.jpg` : `frame-${String(frame).padStart(2, "0")}.png`);
        await shot(page, file, probe);
        await clip.plant?.afterFrame?.(run, frame, stamp);
        frames.push({ frame, stamp, moved: time.moved, state: await state(page), ...(clip.plant?.measure ? { measure: await clip.plant.measure(run) } : null) });
      }
      if (stamp === 0) {
        log.hooked = await page.evaluate(() => ({ frame: String(window.requestAnimationFrame).includes("__plantFrame"), now: String(performance.now).includes("warp(") }));
        await clip.plant?.arm?.(run);
        await clip.trigger(run);
        log.afterTrigger = await state(page);
      }
    }
    log.frames = frames;
    log.errors = errors;
    log.ended = new Date().toISOString();
    await context.close();
  } finally {
    await browser.close();
  }
  return log;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const probe = args.includes("--probe");
  const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null;
  const out = path.resolve(args.includes("--out") ? args[args.indexOf("--out") + 1] : ".");
  const clips = CLIPS.filter(clip => !only || only.includes(clip.id));
  if (only && clips.length !== only.length) throw new Error(`unknown clip among ${only.join(", ")}`);
  const server = await serve();
  const stop = (): void => { server.stop(); process.exit(1); };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  try {
    for (const clip of clips) {
      const started = Date.now();
      const log = await runClip(clip, server.origin, out, probe);
      fs.mkdirSync(path.join(out, "logs"), { recursive: true });
      fs.writeFileSync(path.join(out, "logs", `${clip.id}${probe ? ".probe" : ""}.json`), JSON.stringify(log, null, 1));
      console.log(`${clip.id} ${probe ? "probed" : "captured"} in ${((Date.now() - started) / 1000).toFixed(1)} s; page errors: ${(log.errors as string[]).length}`);
    }
  } finally {
    server.stop();
  }
}

if (require.main === module) main().catch(error => { console.error(error); process.exit(1); });
