/**
 * Films the moving pictures of the README from the product itself, so that they show what it does today and can be made again
 * by one command. The page's clock moves only when a picture has been taken, so a film is as smooth on a slow machine as on a
 * fast one; a drawn pointer stands for the hand, since a browser's own is in no picture.
 *
 * ## Usage
 *
 * ```bash
 * npm run readme:films -- [--only enter,grow] [--site dist/explorer] [--with-history <site>] [--out docs/films] [--keep <folder>]
 * ```
 *
 * Needs a built site (`npm run live-documentation:visualize`) and ImageMagick's
 * `convert`, which the development container has. `--with-history` names a site that carries a prepared history (`--scene`).
 */
import { chromium, type CDPSession, type Page } from "@playwright/test";
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { browserLaunchOptions } from "../../tests/e2e/browser-launch";
import { optionValue, runCommand, UsageError } from "../live-documentation/cli";
import { serve } from "../motion-sheet/browser";

/** Pictures in a second of film. */
const RATE = 15;
/** One picture of the page's own time, in milliseconds. */
const FRAME = 1000 / RATE;
/** How large the page is while it is filmed, and how wide the film. */
const SIZE = { width: 1360, height: 765 }, WIDE = 1200;

/** What a film may do; everything that takes time takes the page's time, and is filmed. */
class Hand {
  private at = { x: SIZE.width * 0.72, y: SIZE.height * 0.82 };
  private pictures = 0;
  private spent = 0;
  constructor(readonly page: Page, private readonly cdp: CDPSession, private readonly folder: string) {}

  /** Draws the pointer where it is, on a page that has none yet or has built itself anew. */
  private async draw(scale = 1): Promise<void> {
    await this.page.evaluate(({ x, y, scale }) => {
      let pointer = document.getElementById("film-pointer");
      if (!pointer) {
        pointer = document.createElement("div"); pointer.id = "film-pointer"; pointer.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:26px;height:26px";
        pointer.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))"><path d="M3 2l15 11-6.6.9L15 21l-3 1.3-3.4-7.2L3 19Z" fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round"/></svg>'; document.body.append(pointer);
      }
      pointer.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    }, { ...this.at, scale });
  }
  /** Stops the page's clocks and puts the drawn pointer on it. */
  async begin(): Promise<void> {
    await this.draw();
    await this.page.clock.pauseAt(await this.page.evaluate(() => Date.now()) + 250); await this.cdp.send("Animation.setPlaybackRate", { playbackRate: 0 });
  }
  /** Lets so much of the page's time go by without a picture. */
  async skip(ms: number): Promise<void> {
    await this.page.clock.runFor(Math.max(1, Math.round(ms)));
    await this.page.evaluate(dt => {
      const seen = ((window as unknown as { __filmed?: WeakSet<Animation> }).__filmed ??= new WeakSet()), all = [document, ...[...document.querySelectorAll("*")].flatMap(each => each.shadowRoot ?? [])].flatMap(root => root.getAnimations());
      for (const animation of all) { if (!seen.has(animation)) { seen.add(animation); continue; } if (animation.playState !== "running" || animation.currentTime === null) continue; const { endTime } = animation.effect!.getComputedTiming(), next = Number(animation.currentTime) + dt; if (next >= Number(endTime)) animation.finish(); else animation.currentTime = next; }
    }, ms);
  }
  /** Lets so much time go by, taking pictures; `fast` is how many times faster than life the film shows it. */
  async wait(ms: number, each?: (t: number) => Promise<void> | void, fast = 1): Promise<void> {
    const steps = Math.max(1, Math.round(ms / FRAME / fast));
    for (let i = 1; i <= steps; i++) {
      await each?.(i / steps); if (!each) await this.draw(); this.spent += FRAME * fast; const whole = Math.round(this.spent); this.spent -= whole; await this.skip(whole);
      await this.page.screenshot({ path: path.join(this.folder, `${String(this.pictures++).padStart(5, "0")}.png`) });
    }
  }
  /** Moves the pointer, slowly off and slowly in. */
  async move(to: { x: number; y: number }, ms = 700, by?: { button?: "left" | "right" }): Promise<void> {
    const from = { ...this.at }; if (by?.button) await this.page.mouse.down({ button: by.button });
    await this.wait(ms, async t => { const e = t * t * t * (10 + t * (6 * t - 15)); await this.to({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e }); });
    if (by?.button) await this.page.mouse.up({ button: by.button });
  }
  private async to(at: { x: number; y: number }): Promise<void> {
    this.at = at; await this.page.mouse.move(at.x, at.y); await this.draw();
  }
  /** Goes to the middle of something and presses it. */
  async press(selector: string, ms = 700, then = 200): Promise<void> {
    const box = await this.page.locator(selector).first().boundingBox(); if (!box) throw new Error(`Nothing to press at ${selector}`);
    await this.move({ x: box.x + Math.min(box.width / 2, 120), y: box.y + box.height / 2 }, ms); await this.click(then);
  }
  /** Presses where the pointer is. */
  async click(then = 200): Promise<void> {
    await this.draw(0.82); await this.wait(FRAME); await this.page.mouse.down(); await this.page.mouse.up(); await this.draw(); await this.wait(then);
  }
  /** Turns the wheel for a while, so many notches a second. */
  async wheel(notches: number, ms: number): Promise<void> {
    let turned = 0; await this.wait(ms, async t => { const due = Math.round(Math.abs(notches) * t); while (turned < due) { turned++; await this.page.mouse.wheel(0, notches > 0 ? 100 : -100); } });
  }
  /** Types as somebody does. */
  async type(text: string): Promise<void> { for (const letter of text) { await this.page.keyboard.type(letter); await this.wait(FRAME * 1.5); } }
  /** Waits in real time, with no picture, for what is worked out beside the page. */
  async until(ready: () => boolean | Promise<boolean>, what: string): Promise<void> {
    for (let i = 0; i < 600; i++) { if (await ready()) return; await this.skip(16); await new Promise(done => setTimeout(done, 40)); } throw new Error(`Waited in vain for ${what}.`);
  }
}

/** The sample estate, whose systems are scanned one by one. */
const ESTATE = "tests/integration/programs/csharp/estate";

/** One film: where it plays (a code after `s=` is one of `npm run live-documentation:link -- --pin <file>`) and what is done. */
interface Film { name: string; quality?: number; site: "own" | "history"; where: string; /** Before the clock is stopped and the first picture taken. */ ready?(page: Page): Promise<void>; play(hand: Hand): Promise<void> }

/** What the scene says of itself to whoever films it. */
interface Scene { state(): { flat: number }; fly(to: unknown): void; home(): unknown; goTo(file: unknown): void; byPath: Map<string, unknown>; eye: { span: number }; systems: { name: string; at: { x: number; y: number; z: number } }[]; screenOf(x: number, y: number, z: number): { x: number; y: number } }
const inScene = (page: Page): Promise<unknown> => page.waitForFunction(() => "__scene" in window, undefined, { timeout: 60_000 });

/** Where the middle of a building is in the picture. */
const buildingIn = (page: Page, name: string): Promise<{ x: number; y: number }> => page.evaluate(name => {
  const { systems, screenOf } = (window as unknown as { __scene: Scene }).__scene, { at } = systems.find(system => system.name === name)!, { x, y } = screenOf(at.x, at.y, at.z), { left, top } = document.getElementById("view-scene")!.getBoundingClientRect(); return { x: left + x, y: top + y };
}, name);

/** The first of the names that say where one is: all of the board. */
const OUT = "#scene-crumbs .frame-crumb";
const FILMS: readonly Film[] = [
  {
    // From the whole board through a wall and a folder's skin down to one file's 2D map, and out again.
    name: "enter", site: "own", where: "?scene=/", quality: 58, async play(hand) {
      const { page } = hand, flat = (): Promise<number> => page.evaluate(() => (window as unknown as { __scene: Scene }).__scene.state().flat);
      await hand.wait(900); await hand.move(await buildingIn(page, "live-documentation"), 900); await hand.wheel(-9, 2600); await hand.wait(900);
      await hand.move({ x: 760, y: 380 }, 500); await hand.move({ x: 560, y: 350 }, 1700, { button: "right" }); await hand.wait(300);
      await page.evaluate(() => { const { __scene } = window as unknown as { __scene: Scene }; __scene.goTo(__scene.byPath.get("packages/engine/src/live-docs/dependencies.ts")); });
      for (let i = 0; i < 90 && await flat() < 1; i++) await hand.wait(FRAME); await hand.move({ x: 725, y: 470 }, 900); await hand.wait(900);
      await hand.press(OUT, 600, 5200);
    }
  },
  {
    // What one file touches: its neighbours, and what of it each of them uses.
    name: "touches", site: "own", where: "?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIADgoSggOb5ID0+AdrQJYv6NIBOhjADbsw+ALQATAPaEmSBAFt8AOUX4AdMSQh4AC3yCJUANoUqNek1YcuPfkJHjpsnmtVLN2gLoBfeEmIEXlJIUHJ2EkxefDJCIIltHx8gA", async play(hand) {
      await hand.wait(900); const cards = hand.page.locator("#view-map .node-card"), most = Math.min(8, await cards.count());
      for (let i = 1; i < most; i += 2) { const box = await cards.nth(i).boundingBox(); if (box && box.y > 60 && box.y < SIZE.height - 90) { await hand.move({ x: box.x + box.width / 2, y: box.y + 14 }, 700); await hand.wait(1100); } }
      await hand.move({ x: 1120, y: 560 }, 700); await hand.wait(700);
    }
  },
  {
    // How one file reaches another: somebody asks, and the way between them lies there.
    name: "path", site: "own", where: "?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIShATgJYAOxSA9ADbVj4C0AJgPaGYBbfADtiCYtR7DGAcxH5K4-ADoGIeAAt8zLlADa5KnQYs2nXvyGjxk6XOEKlqpCAC6AX3hIxlUpFC01CSYlPhkhAiUXC7u7kA", async play(hand) {
      const goal = "packages/engine/src/live-docs/graph.ts"; await hand.wait(700); await hand.press("#search-destination", 900, 300); await hand.type("graph.ts"); await hand.until(async () => await hand.page.locator("#search-destination-results .search-row", { hasText: goal }).count() > 0, "the files called graph.ts"); await hand.wait(700);
      const row = hand.page.locator("#search-destination-results .search-row", { hasText: goal }).first(), box = (await row.boundingBox())!; await hand.move({ x: box.x + 90, y: box.y + box.height / 2 }, 600); await hand.click(1500);
      await hand.press('button[aria-label="Fit current scope"]', 900, 2600);
    }
  },
  {
    // Somebody puts a second folder on the board, in the scanning page, and the way between the two is found.
    name: "plant", site: "own", where: "live-documentation-scanner.html", async ready(page) {
      await page.evaluate(() => { delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker; });
      await page.setInputFiles("#scanner-folder-input", path.resolve(ESTATE, "Portal")); await page.locator("#scanner-start-scan").click(); await page.locator(".frame-scene").click(); await inScene(page); await page.waitForTimeout(1500); await page.locator(OUT).first().click(); await page.waitForTimeout(4000);
    }, async play(hand) {
      const { page } = hand, panel = ".scene-card"; await hand.wait(600); await hand.move({ x: 262, y: 566 }, 1100); await hand.wait(700); await hand.click(1700);
      await hand.press(`${panel} .scene-act`, 700, 300); await page.setInputFiles(".scene-card #newcomer-folder", path.resolve(ESTATE, "Gateway")); await hand.until(async () => /Read them/u.test(await page.locator(panel).innerText()), "the list of what is read"); await hand.wait(900);
      await page.evaluate(() => { (window as unknown as { __before: unknown }).__before = (window as unknown as { __scene: unknown }).__scene; }); await hand.press(`${panel} .scene-act`, 500, 700); await hand.until(() => page.evaluate(() => { const { __before, __scene } = window as unknown as { __before: unknown; __scene: unknown }; return Boolean(__scene) && __scene !== __before; }), "the board with both"); await hand.wait(5200);
      await hand.press(OUT, 900, 4200);
    }
  },
  {
    // A year in a quarter of a minute: every day of a repository's past, in the room it fills.
    name: "grow", site: "history", where: "?scene=live-documentation&day=2025-10-16", quality: 52, async play(hand) {
      await hand.wait(500); await hand.press('.scene-time button[aria-label="Play"]', 700, 0); await hand.wait(178_000, undefined, 14);
    }
  }
];

interface Options { only?: string[]; site: string; history?: string; out: string; keep?: string }
function parse(args: string[]): Options {
  const options: Options = { site: "dist/explorer", out: "docs/films" };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--only") options.only = optionValue(args, ++i, arg).split(","); else if (arg === "--site") options.site = optionValue(args, ++i, arg); else if (arg === "--with-history") options.history = optionValue(args, ++i, arg);
    else if (arg === "--out") options.out = optionValue(args, ++i, arg); else if (arg === "--keep") options.keep = optionValue(args, ++i, arg); else throw new UsageError(`${arg} is not an option.`);
  }
  const unknown = options.only?.filter(name => !FILMS.some(film => film.name === name)) ?? []; if (unknown.length) throw new UsageError(`There is no film called ${unknown.join(", ")}: there are ${FILMS.map(({ name }) => name).join(", ")}.`);
  return options;
}

async function main(): Promise<void> {
  const { only, site, history, out, keep } = parse(process.argv.slice(2)), films = FILMS.filter(({ name }) => !only || only.includes(name)), work = keep ?? fs.mkdtempSync(path.join(os.tmpdir(), "readme-films-")), options = browserLaunchOptions();
  // Put together on the processor, a panel that has just been opened leaves an empty tile over itself for some pictures.
  const browser = await chromium.launch({ ...options, ...(options.args ? { args: options.args.filter(arg => arg !== "--disable-gpu-compositing") } : {}) });
  fs.mkdirSync(out, { recursive: true });
  try {
    for (const film of films) {
      const root = film.site === "history" ? history ?? site : site, served = await serve(path.resolve(root)), folder = path.join(work, film.name); fs.rmSync(folder, { recursive: true, force: true }); fs.mkdirSync(folder, { recursive: true });
      const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 1 }), page = await context.newPage(), started = performance.now(); page.on("pageerror", error => console.error(`${film.name}: ${error.message}`));
      try {
        await page.clock.install(); await page.goto(`${served.origin}/${film.where.startsWith("?") ? "index.html" : ""}${film.where}`); if (film.where.includes("scene")) await inScene(page); await film.ready?.(page); await page.waitForTimeout(3000);
        const hand = new Hand(page, await context.newCDPSession(page), folder); await hand.begin(); await film.play(hand);
      } finally { await context.close(); served.stop(); }
      const pictures = fs.readdirSync(folder).filter(name => name.endsWith(".png")).sort().map(name => path.join(folder, name)), target = path.join(out, `${film.name}.webp`);
      await promisify(execFile)("convert", ["-delay", `1x${RATE}`, "-loop", "0", ...pictures, "-filter", "Lanczos", "-resize", `${WIDE}x`, "-quality", String(film.quality ?? 60), "-define", "webp:method=6", target], { maxBuffer: 1 << 26 });
      console.log(`${target}: ${(pictures.length / RATE).toFixed(1)} s, ${(fs.statSync(target).size / 1e6).toFixed(1)} MB, made in ${((performance.now() - started) / 1000).toFixed(0)} s`);
    }
  } finally { await browser.close(); if (!keep) fs.rmSync(work, { recursive: true, force: true }); }
}

runCommand("readme:films", main);
