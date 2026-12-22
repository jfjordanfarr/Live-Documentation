/// <reference lib="dom" />
/**
 * @file browser.ts
 * @description What both of the motion sheet's clocks share: a built Explorer served on a port of its own, a browser
 * context with the scenario's tuning written before the page loads, CPU throttling, the steps that bring a page to a
 * scenario's start, and the breakpoint-agnostic per-frame DOM telemetry reader used by motion oracles.
 */
import { type Browser, type BrowserContext, type CDPSession, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { localMapStill } from "../../tests/e2e/still-picture";
import type { FrameCardTelemetry, FrameTelemetry, FrameWireTelemetry } from "./oracles";
import type { Prepare, Scenario } from "./scenarios";

/** The window every capture is taken at unless a scenario specifies its own viewport (`local-map-directories.spec.ts`). */
export const VIEWPORT = { width: 1800, height: 1100 };

/** The viewport size for one scenario. */
export const viewportOf = (scenario: Pick<Scenario, "viewport">): { width: number; height: number } => scenario.viewport ?? VIEWPORT;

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
  /** The 2D map's Starts Before The Picture (`orderStarts`): the seeds the first draw tries; unset leaves the page's default, 8 since 2026-11-30 (2 before). */
  orderStarts?: number;
  /** The 2D map's Least Gain, in per cent of the shown picture's price; unset leaves the page's default, 0.1 since 2026-11-30 (0 before). */
  leastGain?: number;
}

/** The real and stepped clocks must agree on which words actually paint and how tall they are. */
function textProbe() {
  const cumulativeOpacity = (el: Element | null): number => {
    if (!el) return 0;
    let op = 1;
    for (let atEl: Element | null = el; atEl && atEl !== document.body; atEl = atEl.parentElement) {
      if (atEl.classList.contains("view-container")) break;
      const cs = getComputedStyle(atEl);
      if (cs.display === "none" || cs.visibility === "hidden") return 0;
      op *= Number(cs.opacity || "1");
      // Unsupported files stand back via filter opacity, independent of the card's own fade.
      if (cs.filter !== "none") {
        for (const m of cs.filter.matchAll(/opacity\(([.\d]+)(%)?\)/gu)) op *= Number(m[1]) / (m[2] ? 100 : 1);
      }
    }
    return op;
  };

  // Chromium serializes a translucent foreground as rgba(..., a) or color(... / a).
  // A transparent title can still have a box and fully opaque ancestors.
  const ink = (style: CSSStyleDeclaration): number => {
    if (style.display === "none" || style.visibility === "hidden") return 0;
    const color = style.color;
    const alpha = /(?:^rgba\(.+,|\/)\s*([.\d]+)(%)?\)$/u.exec(color);
    return alpha ? Number(alpha[1]) / (alpha[2] ? 100 : 1) : color === "transparent" ? 0 : 1;
  };

  const effectiveScaleY = (el: Element): number => {
    let scale = 1;
    for (let atEl: Element | null = el; atEl && atEl !== document.body; atEl = atEl.parentElement) {
      if (atEl.classList.contains("view-container")) break;
      const t = getComputedStyle(atEl).transform;
      if (t && t !== "none") {
        const m = new DOMMatrix(t);
        scale *= Math.hypot(m.c, m.d) || 1;
      }
    }
    return scale;
  };

  const text = (el: HTMLElement | null, pseudo?: "::before" | "::after") => {
    const style = el && getComputedStyle(el, pseudo);
    const content = pseudo ? style?.content?.match(/^"(.+)"$/u)?.[1] : el?.textContent;
    if (!el || !style || !content?.trim()) return null;
    const box = el.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1) return null;
    const opacity = cumulativeOpacity(el) * ink(style) * (pseudo ? Number(style.opacity) : 1);
    return { text: content, opacity, px: Math.round(parseFloat(style.fontSize) * effectiveScaleY(el) * 100) / 100 };
  };

  const titlesFor = (card: Element, id: string) => {
    const held = card.querySelector<HTMLElement>(".local-file-name-held");
    const caption = card.querySelector<HTMLElement>(".local-schematic-name");
    const pill = document.querySelector<HTMLElement>(`[data-file-pill][data-node-id="${CSS.escape(id)}"], [data-pin-pill][data-node-id="${CSS.escape(id)}"]`);
    const heldAfter = text(held, "::after"), heldBefore = text(held, "::before");
    const captionText = text(caption, "::before");
    const titles = [
      text(card.querySelector(".local-file-name-text")),
      heldAfter, heldBefore, captionText,
      text(pill?.querySelector<HTMLElement>(".local-pin-pill__name") ?? pill)
    ];
    const brightest = titles.reduce((best, t) => t && t.opacity > (best?.opacity ?? 0) ? t : best, null);
    const titleOpacity = brightest?.opacity ?? 0;
    const titleVisible = titleOpacity >= 0.35;
    const titlePx = titleVisible && brightest ? brightest.px : null;
    const dualTitleOverlap = titles.filter(t => t && t.opacity >= 0.20).length > 1;
    const heldText = (heldAfter?.opacity ?? 0) > (heldBefore?.opacity ?? 0) ? heldAfter : heldBefore;
    return { titlePx, titleOpacity, titleVisible, dualTitleOverlap, held, caption, heldText, captionText };
  };
  return { cumulativeOpacity, text, titlesFor };
}

/** Install the page-side measurements and the helper tsx uses to name nested functions. */
export async function installTextProbe(page: Page): Promise<void> {
  await page.addInitScript({ content: `globalThis.__name = value => value; globalThis.__motionText = (${textProbe})();` });
}

/** A fresh context and page for one capture, the scenario's tuning written before the page's own scripts run. */
export async function openPage(browser: Browser, origin: string, scenario: Scenario, options: CaptureOptions): Promise<{ context: BrowserContext; page: Page; cdp: CDPSession; errors: string[] }> {
  const localMap = { ...(options.search ? {} : { searchStarts: 0 }),
    ...(options.orderStarts !== undefined ? { orderStarts: options.orderStarts } : null), ...(options.leastGain !== undefined ? { searchLeastGain: options.leastGain } : null), ...scenario.tuning };
  const context = await browser.newContext({
    viewport: viewportOf(scenario), deviceScaleFactor: 1,
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap } }) }] }] }
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error)));
  await installTextProbe(page);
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

/** Current CSS transform scale `k` of `#map-viewport`. */
export async function currentScale(page: Page): Promise<number> {
  return page.evaluate(() => {
    const vp = document.getElementById("map-viewport");
    if (!vp) return 1;
    const m = new DOMMatrix(getComputedStyle(vp).transform);
    return Math.hypot(m.a, m.b) || 1;
  });
}

/** Takes the steps from an opened, still page to the scenario's start, waiting the picture still after each. */
export async function prepare(page: Page, steps: readonly Prepare[]): Promise<void> {
  for (const step of steps) {
    if (step.kind === "press") {
      await page.locator(step.selector).first().waitFor({ state: "attached", timeout: 30_000 });
      // The map does not scroll and the picture may be wider than the frame, so the press is dispatched, as the case does.
      await page.locator(step.selector).first().evaluate(button => (button as HTMLElement).click());
      await localMapStill(page);
    } else if (step.kind === "zoom-to-scale") {
      const selector = step.direction === "out" ? '#controls [data-zoom="out"]' : '#controls [data-zoom="in"]';
      const maxClicks = step.maxClicks ?? 20;
      for (let i = 0; i < maxClicks; i++) {
        const k = await currentScale(page);
        if (step.direction === "out" ? k <= step.targetK : k >= step.targetK) break;
        const enabled = await page.locator(selector).first().isEnabled().catch(() => false);
        if (!enabled) break;
        await page.locator(selector).first().evaluate(button => (button as HTMLElement).click());
        await localMapStill(page);
      }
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

/**
 * Reads breakpoint-agnostic painted geometry for one frame: camera scale `k`, chrome-aware safe viewport, per-card
 * rendered title/symbol/dot sizes, description visibility, `.test-backed` ring clipping, intra-card text overlaps,
 * and SVG wire-endpoint-to-anchor detachment distances.
 */
export async function readFrameTelemetry(page: Page, frame: number, at: number): Promise<FrameTelemetry> {
  return page.evaluate(({ frame, at }) => {
    const view = document.querySelector<HTMLElement>("#view-map") ?? document.querySelector<HTMLElement>("#main") ?? document.body;
    const viewRect = view.getBoundingClientRect();
    const safeLeft = viewRect.left;
    let safeTop = viewRect.top;
    let safeRight = viewRect.right;
    let safeBottom = viewRect.bottom;

    const shownChrome = (el: Element | null): el is HTMLElement => {
      if (!(el instanceof HTMLElement)) return false;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity || "1") < 0.1) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };
    const search = document.querySelector("#search-bar");
    if (shownChrome(search)) {
      const r = search.getBoundingClientRect();
      if (r.bottom > safeTop && r.top < viewRect.top + 200) safeTop = Math.max(safeTop, r.bottom);
    }
    const dock = document.querySelector(".perspective-controls");
    if (shownChrome(dock)) {
      const r = dock.getBoundingClientRect();
      if (r.top < safeBottom && r.bottom > viewRect.bottom - 200) safeBottom = Math.min(safeBottom, r.top);
    }
    const scrubber = document.querySelector(".history-scrubber");
    if (shownChrome(scrubber)) {
      const r = scrubber.getBoundingClientRect();
      if (r.top < safeBottom && r.bottom > viewRect.bottom - 260) safeBottom = Math.min(safeBottom, r.top);
    }
    const detail = document.querySelector("#detail-panel");
    if (shownChrome(detail) && detail.getAttribute("aria-hidden") !== "true") {
      const r = detail.getBoundingClientRect();
      if (r.left < safeRight && r.right >= viewRect.right - 20) safeRight = Math.min(safeRight, r.left);
    }
    const safeViewport = { left: safeLeft, top: safeTop, right: safeRight, bottom: safeBottom };

    const viewport = document.getElementById("map-viewport");
    const vpMatrix = viewport ? new DOMMatrix(getComputedStyle(viewport).transform) : new DOMMatrix();
    const cameraScale = Math.hypot(vpMatrix.a, vpMatrix.b) || 1;

    const { cumulativeOpacity, text, titlesFor } = (window as unknown as { __motionText: ReturnType<typeof textProbe> }).__motionText;

    const median = (values: number[]): number | null => {
      if (!values.length) return null;
      const sorted = [...values].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      const value = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      return Math.round(value * 100) / 100;
    };

    /** A row on its way stands in front of the rows at rest, on a ground of its own (`.local-row-moving` in reading.css). */
    const passesOnSolidGround = (row: HTMLElement): boolean => {
      if (!row.classList.contains("local-row-moving")) return false;
      const ground = getComputedStyle(row, "::before");
      return ground.content !== "none" && ground.backgroundColor.startsWith("rgb(");
    };
    const clippedInCard = (el: HTMLElement, card: HTMLElement): { left: number; top: number; right: number; bottom: number } | null => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      let left = r.left, top = r.top, right = r.right, bottom = r.bottom;
      for (let p: HTMLElement | null = el.parentElement; p && p !== card.parentElement; p = p.parentElement) {
        const cs = getComputedStyle(p);
        const pr = p.getBoundingClientRect();
        if (cs.overflowX === "hidden" || cs.overflowX === "clip") {
          left = Math.max(left, pr.left);
          right = Math.min(right, pr.right);
        }
        if (cs.overflowY === "hidden" || cs.overflowY === "clip") {
          top = Math.max(top, pr.top);
          bottom = Math.min(bottom, pr.bottom);
        }
        if (p === card) break;
      }
      if (right - left < 1 || bottom - top < 1) return null;
      return { left, top, right, bottom };
    };

    const cards: FrameCardTelemetry[] = [];
    const onScreenIds = new Set<string>();
    const symbolAnchors = new Map<string, Map<string, DOMRect[]>>();
    const allDots = new Map<string, DOMRect[]>();
    const hubAnchors = new Map<string, DOMRect[]>();

    for (const card of document.querySelectorAll<HTMLElement>("#map-container .node-card")) {
      const id = card.dataset.id ?? "";
      if (!id) continue;
      const cardCs = getComputedStyle(card);
      if (cardCs.display === "none" || cardCs.visibility === "hidden") continue;
      const cr = card.getBoundingClientRect();
      const rect = { left: cr.left, top: cr.top, right: cr.right, bottom: cr.bottom };
      const ix = Math.max(0, Math.min(cr.right, safeRight) - Math.max(cr.left, safeLeft));
      const iy = Math.max(0, Math.min(cr.bottom, safeBottom) - Math.max(cr.top, safeTop));
      const onScreen = ix > 0 && iy > 0 && ix >= Math.min(24, cr.width * 0.5) && iy >= Math.min(24, cr.height * 0.5);
      if (onScreen) onScreenIds.add(id);

      // Anchors for wire-attachment oracle.
      const symMap = new Map<string, DOMRect[]>();
      const dots: DOMRect[] = [];
      const hubs: DOMRect[] = [];
      for (const anchor of card.querySelectorAll<HTMLElement>(".symbol-anchor")) {
        if (cumulativeOpacity(anchor) < 0.2) continue;
        const ar = anchor.getBoundingClientRect();
        if (ar.width < 0.5 || ar.height < 0.5) continue;
        if (anchor.classList.contains("hub")) {
          hubs.push(ar);
        } else {
          dots.push(ar);
          const sym = (anchor.dataset.symbol ?? anchor.closest<HTMLElement>(".symbol-row")?.dataset.symbol ?? "").trim().toLowerCase();
          if (sym) {
            const list = symMap.get(sym) ?? [];
            list.push(ar);
            symMap.set(sym, list);
          }
        }
      }
      symbolAnchors.set(id, symMap);
      allDots.set(id, dots);
      hubAnchors.set(id, hubs);

      // Read the label that actually paints, including a caption made by ::before.
      const cardOpacity = cumulativeOpacity(card);
      const { titlePx, titleOpacity, titleVisible, dualTitleOverlap, held, caption, heldText, captionText } = titlesFor(card, id);

      // Visible symbol heights & anchor dot sizes.
      const symHeights: number[] = [];
      for (const symEl of card.querySelectorAll<HTMLElement>(".symbol-row .symbol-label-text")) {
        const label = text(symEl);
        if (label && label.opacity >= 0.25 && label.px > 0.5) symHeights.push(label.px);
      }
      const dotHeights = dots.map(d => d.height).filter(h => h > 0.5);

      // Descriptions visibility.
      const descNodes = [...card.querySelectorAll<HTMLElement>(".local-reading-purpose, .local-reading-prose, .local-file-kept, .local-row-kept")];
      const hasDescriptionNodes = descNodes.some(d => (d.textContent ?? "").trim().length > 0);
      const descriptionVisible = descNodes.some(d => {
        if ((d.textContent ?? "").trim().length === 0) return false;
        if ((text(d)?.opacity ?? 0) < 0.25) return false;
        const dr = clippedInCard(d, card);
        return Boolean(dr && dr.right - dr.left > 2 && dr.bottom - dr.top > 2);
      });

      // Clipped `.test-backed::before` ring check.
      const testBacked = card.classList.contains("test-backed");
      let testRingClipped = false;
      if (testBacked && (cardCs.overflowX === "clip" || cardCs.overflowX === "hidden" || cardCs.overflowY === "clip" || cardCs.overflowY === "hidden")) {
        const before = getComputedStyle(card, "::before");
        if (before.content && before.content !== "none") {
          const insetOut = (parseFloat(before.top) || 0) < -0.5 || (parseFloat(before.left) || 0) < -0.5
            || (parseFloat(before.right) || 0) < -0.5 || (parseFloat(before.bottom) || 0) < -0.5;
          if (insetOut) testRingClipped = true;
        }
      }

      // Intra-card text overlap check (only on screen, to keep telemetry fast).
      let intraCardOverlap: FrameCardTelemetry["intraCardOverlap"] = null;
      if (onScreen) {
        const blocks: Array<{ el: HTMLElement; label: string; box: { left: number; top: number; right: number; bottom: number } }> = [];
        for (const el of card.querySelectorAll<HTMLElement>(".local-file-name-held, .local-file-name-text, .local-schematic-name, .node-path, .local-reading-purpose, .local-file-kept, .symbol-label-text, .local-row-kept, .local-disclosure")) {
          const content = el === held ? heldText : el === caption ? captionText : text(el);
          if (!content || content.opacity < 0.25) continue;
          const label = content.text.replace(/\s+/gu, " ").trim().slice(0, 32);
          const box = clippedInCard(el, card);
          if (!box) continue;
          blocks.push({ el, label, box });
        }
        let worstArea = 0;
        for (let i = 0; i < blocks.length; i++) {
          for (let j = i + 1; j < blocks.length; j++) {
            const a = blocks[i], b = blocks[j];
            if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
            // Skip plain vs held title pair inside the same `.local-file-name` (already reported as `dualTitleOverlap`).
            if (a.el.closest(".local-file-name") && a.el.closest(".local-file-name") === b.el.closest(".local-file-name")) continue;
            // Rows changing places pass one in front of the other on a solid ground, which hides the text behind it.
            const rowA = a.el.closest<HTMLElement>(".symbol-row"), rowB = b.el.closest<HTMLElement>(".symbol-row");
            if (rowA && rowB && rowA !== rowB && (passesOnSolidGround(rowA) || passesOnSolidGround(rowB))) continue;
            const w = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) - 2;
            const h = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) - 2;
            if (w > 1 && h > 1 && w * h > worstArea) {
              worstArea = Math.round(w * h);
              intraCardOverlap = { a: a.label, b: b.label, area: worstArea };
            }
          }
        }
      }

      cards.push({
        id,
        pinned: card.classList.contains("file-pinned"),
        focused: card.classList.contains("local-focus"),
        testBacked,
        onScreen,
        rect,
        cardOpacity,
        titleOpacity,
        titleVisible,
        titlePx,
        dualTitleOverlap,
        symbolPx: median(symHeights),
        dotPx: median(dotHeights),
        hasDescriptionNodes,
        descriptionVisible,
        testRingClipped,
        intraCardOverlap
      });
    }

    // Wire-to-anchor attachment measurements for visible wires connected to on-screen cards.
    // Wires terminate at the dot's left/right horizontal rim (inbound/outbound) or center on the anchor's vertical
    // midline `cy` — measuring to the nearest of `(left, cy)`, `(right, cy)`, `(cx, cy)` gives ~0.0 px at rest across
    // all zoom scales while immediately catching vertical or horizontal detachment > 3 px mid-transition.
    const distToRects = (px: number, py: number, rects: readonly DOMRect[]): number | null => {
      if (!rects.length) return null;
      let best = Infinity;
      for (const r of rects) {
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const gap = Math.min(
          Math.hypot(px - r.left, py - cy),
          Math.hypot(px - r.right, py - cy),
          Math.hypot(px - cx, py - cy)
        );
        if (gap < best) best = gap;
      }
      return best;
    };

    const targetsFor = (cardId: string, sym: string): DOMRect[] => {
      const symMap = symbolAnchors.get(cardId);
      const dots = allDots.get(cardId) ?? [];
      const hubs = hubAnchors.get(cardId) ?? [];
      if (sym && sym !== "#hub") {
        const exact = symMap?.get(sym);
        if (exact && exact.length) return exact;
      }
      // When a wire is frozen at `#hub` while the card's symbol rows & dots are already visible, judge against the
      // visible symbol dots so frozen overview wires snapping late to symbol rows are caught.
      if (sym === "#hub" && dots.length > 0) return dots;
      return hubs.length ? [...hubs, ...dots] : dots;
    };

    const wires: FrameWireTelemetry[] = [];
    for (const wire of document.querySelectorAll<SVGGeometryElement>("#map-connections .connection-path:not(.self-loop):not(.hover-wire)")) {
      if (cumulativeOpacity(wire) < 0.2) continue;
      if (typeof wire.getTotalLength !== "function") continue;
      const len = wire.getTotalLength();
      if (!(len > 2)) continue;
      const ctm = wire.getScreenCTM();
      if (!ctm) continue;
      const sourceId = wire.dataset.sourceId ?? "";
      const targetId = wire.dataset.targetId ?? "";
      if (!sourceId || !targetId) continue;
      if (!onScreenIds.has(sourceId) && !onScreenIds.has(targetId)) continue;
      const sourceSym = (wire.dataset.sourceSymbol ?? "").trim().toLowerCase();
      const targetSym = (wire.dataset.targetSymbol ?? "").trim().toLowerCase();
      const srcTargets = targetsFor(sourceId, sourceSym);
      const dstTargets = targetsFor(targetId, targetSym);
      if (!srcTargets.length || !dstTargets.length) continue;

      const p0 = new DOMPoint(wire.getPointAtLength(0).x, wire.getPointAtLength(0).y).matrixTransform(ctm);
      const p1 = new DOMPoint(wire.getPointAtLength(len).x, wire.getPointAtLength(len).y).matrixTransform(ctm);
      const direct = Math.max(distToRects(p0.x, p0.y, srcTargets) ?? 0, distToRects(p1.x, p1.y, dstTargets) ?? 0);
      const reversed = Math.max(distToRects(p0.x, p0.y, dstTargets) ?? 0, distToRects(p1.x, p1.y, srcTargets) ?? 0);
      const maxGapPx = Math.round(Math.min(direct, reversed) * 10) / 10;
      wires.push({
        key: `${sourceId}|${targetId}|${sourceSym}|${targetSym}`,
        sourceId,
        targetId,
        maxGapPx
      });
    }

    return {
      frame,
      at,
      cameraScale: Math.round(cameraScale * 10000) / 10000,
      safeViewport,
      cards,
      wires
    };
  }, { frame, at });
}

/** Where the pointer goes when it leaves the subject's card: the window's right edge, clear of the map's cards. */
export const AWAY = { x: VIEWPORT.width - 6, y: VIEWPORT.height / 2 };

/** Scenario-aware away pointer position (right edge of the scenario's viewport). */
export const awayOf = (scenario: Pick<Scenario, "viewport">): { x: number; y: number } => {
  const vp = viewportOf(scenario);
  return { x: vp.width - 6, y: vp.height / 2 };
};
