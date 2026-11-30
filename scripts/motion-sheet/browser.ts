/**
 * @file browser.ts
 * @description What both of the motion sheet's clocks share: a built Explorer served on a port of its own, a browser
 * context with the scenario's tuning written before the page loads, CPU throttling, and the steps that bring a page
 * to a scenario's start.
 */
import { type Browser, type BrowserContext, type CDPSession, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { localMapStill } from "../../tests/e2e/still-picture";
import type { Prepare, Scenario } from "./scenarios";

/** The window every capture is taken at, the browser case's own (`local-map-directories.spec.ts`). */
export const VIEWPORT = { width: 1800, height: 1100 };

/** A built Explorer, served. */
export interface Served {
  origin: string;
  stop(): void;
}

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

/**
 * Serves a built Explorer folder over HTTP on a free port, as a person's browser would read it, so that a load's
 * timing is a server's and not a route handler's in this process.
 */
export async function serve(site: string): Promise<Served> {
  const port = await freePort();
  const server: ChildProcess = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), site, "-p", String(port), "-a", "127.0.0.1", "-c-1", "--silent"], { stdio: "ignore" });
  for (let i = 0; i < 100 && !(await answers(port)); i++) await new Promise(resolve => setTimeout(resolve, 100));
  if (!(await answers(port))) { server.kill(); throw new Error(`The site's server did not answer on ${port}.`); }
  return { origin: `http://127.0.0.1:${port}`, stop: () => { server.kill(); } };
}

/** In a built Explorer's folder, the names that are its code; everything else in it is its data. */
const CODE = new Set(["index.html", "static"]);

/**
 * A site with one build's code and another's data, made of links in `out`: in the site's folder and in each sample's
 * under `samples/`, the page and its scripts (`index.html`, `static/`) come from `code` and every other file (the bundle's
 * `explorer-data.json`, its history and anything else the build wrote beside them) from `data`. A sample the code's
 * build lacks is left out, so that it is never drawn by the data's own code under the other's name.
 */
export function composeSite(code: string, data: string, out: string): void {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const name of fs.readdirSync(data)) {
    if (CODE.has(name)) continue;
    if (name === "samples" && fs.statSync(path.join(data, name)).isDirectory()) {
      for (const sample of fs.readdirSync(path.join(data, name))) {
        if (!fs.existsSync(path.join(code, name, sample, "index.html"))) continue;
        composeSite(path.join(code, name, sample), path.join(data, name, sample), path.join(out, name, sample));
      }
      continue;
    }
    fs.symlinkSync(path.join(data, name), path.join(out, name));
  }
  for (const name of CODE) if (fs.existsSync(path.join(code, name))) fs.symlinkSync(path.join(code, name), path.join(out, name));
}

/** How a capture runs, beside its scenario. */
export interface CaptureOptions {
  /** The Local Map's continuing search as shipped (true), or off as the browser suite has it (false). */
  search: boolean;
  /** The DevTools protocol's CPU throttling rate; 1 is none. */
  cpuThrottle: number;
  /** The 2D map's Move Clock (a trial of 2026-11-30): on time, the default, or every frame; unset leaves the page's default. */
  moveClock?: "on-time" | "every-frame";
  /** The 2D map's Starts Before The Picture (`orderStarts`): the seeds the first draw tries; unset leaves the page's default, 8 since 2026-11-30 (2 before). */
  orderStarts?: number;
  /** The 2D map's Least Gain, in per cent of the shown picture's price; unset leaves the page's default, 0.1 since 2026-11-30 (0 before). */
  leastGain?: number;
}

/** A fresh context and page for one capture, the scenario's tuning written before the page's own scripts run. */
export async function openPage(browser: Browser, origin: string, scenario: Scenario, options: CaptureOptions): Promise<{ context: BrowserContext; page: Page; cdp: CDPSession; errors: string[] }> {
  const localMap = { ...(options.search ? {} : { searchStarts: 0 }), ...(options.moveClock ? { moveClock: options.moveClock } : null),
    ...(options.orderStarts !== undefined ? { orderStarts: options.orderStarts } : null), ...(options.leastGain !== undefined ? { searchLeastGain: options.leastGain } : null), ...scenario.tuning };
  const context = await browser.newContext({
    viewport: VIEWPORT, deviceScaleFactor: 1,
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap } }) }] }] }
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error)));
  // tsx names the functions it compiles through a helper the page does not have; a function sent to the page needs it.
  await page.addInitScript({ content: "globalThis.__name = value => value;" });
  const cdp = await context.newCDPSession(page);
  if (options.cpuThrottle !== 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: options.cpuThrottle });
  return { context, page, cdp, errors };
}

/** The scenario's address under a served site. */
export const addressOf = (origin: string, scenario: Scenario): string => `${origin}/${scenario.bundle ? `${scenario.bundle}/` : ""}${scenario.address}`;

/** Waits for the Local Map to be drawn and still, as the browser suite does. */
export async function mapStill(page: Page): Promise<void> {
  await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 120_000 });
  await localMapStill(page);
}

/** Takes the steps from an opened, still page to the scenario's start, waiting the picture still after each. */
export async function prepare(page: Page, steps: readonly Prepare[]): Promise<void> {
  for (const step of steps) {
    if (step.kind === "press") {
      await page.locator(step.selector).first().waitFor({ state: "attached", timeout: 30_000 });
      // The map does not scroll and the picture may be wider than the frame, so the press is dispatched, as the case does.
      await page.locator(step.selector).first().evaluate(button => (button as HTMLElement).click());
      await page.waitForSelector("#map-container .branch-mode", { timeout: 30_000 });
      await localMapStill(page);
    } else {
      const name = `#map-container .node-card[data-id="${step.subject}"] .local-file-name`;
      await page.waitForSelector(name, { timeout: 60_000 });
      await page.waitForFunction(() => document.querySelector<HTMLElement>("#map-container")?.dataset.arrival === "resting", undefined, { timeout: 60_000, polling: 50 });
      const box = (await page.locator(name).boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForFunction(() => document.querySelector<HTMLElement>("#map-container")?.dataset.arrival === "waiting", undefined, { timeout: 60_000, polling: 50 });
    }
  }
}

/** Where the pointer goes when it leaves the subject's card: the window's right edge, clear of the map's cards. */
export const AWAY = { x: VIEWPORT.width - 6, y: VIEWPORT.height / 2 };
