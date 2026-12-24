/**
 * Walks through a picture with the mouse alone: presses where a thing is, presses again at the same pixel, and says what
 * changed and what is under the pointer after each. Written to count whether a press on an outline's name takes itself back.
 *
 *   node scripts/browser-lane.mjs --label walk --max-seconds 110 -- npx tsx --tsconfig tsconfig.base.json \
 *     AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-24/Research/folder-outlines/walk.mts <pages> <out> <forms> <walks.json>
 *
 * The pages are those of `pictures.mts`, the walks those of `walks.json` beside this file or others like them.
 */
import { chromium, type Page } from "@playwright/test";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { linkCode } from "../../../../../../../tests/e2e/link-state";
import { readFileSync } from "node:fs";
const [dir, out, forms, file] = process.argv.slice(2);
interface Walk { name: string; page: string; held: string[]; size?: [number, number]; steps: string[] }
const walks: Walk[] = JSON.parse(readFileSync(file, "utf8"));
const jobs = walks.flatMap(walk => forms.split(",").map(form => ({ ...walk, form })));
const browser = await chromium.launch(browserLaunchOptions());
const state = (page: Page) => page.evaluate(() => {
  const of = (e: Element) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
  return {
    pins: document.body.innerText.match(/(\d+) pins?/)?.[0] ?? "",
    cards: Object.fromEntries([...document.querySelectorAll("#map-container .thing")].map((e, i) => [`${(e.querySelector(".local-file-name, .thing-name")?.textContent ?? e.className).trim()}#${i}`, of(e)])),
    outlines: [...document.querySelectorAll<HTMLElement>(".thing-outline")].map(e => [(e.firstElementChild as HTMLElement).title, ...of(e)].join(" "))
  };
});
const said = (page: Page, x: number, y: number) => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? `${e.tagName.toLowerCase()}.${(e.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")} "${(e.textContent ?? "").trim().slice(0, 40)}"` : "nothing"; }, [x, y]);
let next = 0;
await Promise.all([1, 2, 3].map(async () => {
  for (let job = jobs[next++]; job; job = jobs[next++]) {
    const context = await browser.newContext({ viewport: { width: job.size?.[0] ?? 1440, height: job.size?.[1] ?? 900 } }), page = (await context.addInitScript("globalThis.__name = f => f"), await context.newPage()), log: string[] = [];
    try {
      await page.goto(`file://${dir}/${job.page}${job.form === "now" ? "" : `-${job.form}`}.html#s=${linkCode({ start: "cards", held: job.held })}`);
      await page.locator("#map-container .thing-card").first().waitFor({ timeout: 15000 });
      await page.waitForTimeout(900);
      let at: [number, number] = [0, 0], before = await state(page); const first = before;
      const shot = async (n: number) => page.screenshot({ path: `${out}/${job.name}-${job.form}-${n}.png` });
      await shot(0);
      for (const [index, step] of job.steps.entries()) {
        const [kind, what] = step.split(/:(.*)/su);
        if (kind === "again") { await page.mouse.click(...at); }
        else if (kind === "wheel") { await page.mouse.move(720, 440); for (let i = 0; i < Math.abs(Number(what)); i++) { await page.mouse.wheel(0, Math.sign(Number(what)) * 120); await page.waitForTimeout(60); } }
        else if (kind === "drag") { const [x, y, dx, dy] = what.split(",").map(Number); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 8 }); await page.mouse.up(); }
        else {
          const [selector, text] = what.split("|"), exact = text && new RegExp(`^\\s*${text.replace(/[.*+?^${}()[\]\\]/gu, "\\$&")}\\s*$`, "u");
          const box = await (exact ? page.locator(selector, { hasText: exact }) : page.locator(selector)).filter({ visible: true }).first().boundingBox({ timeout: 4000 });
          if (!box) throw new Error(`no box for ${what}`);
          at = [Math.round(box.x + Math.min(box.width / 2, 40)), Math.round(box.y + box.height / 2)];
          await page.mouse.move(...at, { steps: 6 });
          await page.waitForTimeout(250);
          if (kind === "press") await page.mouse.click(...at);
        }
        await page.waitForTimeout(kind === "hover" ? 500 : 1300);
        const now = await state(page), names = (s: typeof now) => Object.keys(s.cards).map(k => k.replace(/#\d+$/u, ""));
        const gone = names(before).filter(n => !names(now).includes(n)), came = names(now).filter(n => !names(before).includes(n));
        log.push(`  ${index + 1} ${step} at ${at}: ${now.pins}, cards ${Object.keys(now.cards).length}, outlines ${now.outlines.length}${came.length ? `, came ${came.join(", ").slice(0, 160)}` : ""}${gone.length ? `, gone ${gone.join(", ").slice(0, 160)}` : ""}; under the pointer ${await said(page, ...at)}${JSON.stringify(now) === JSON.stringify(before) ? " [NOTHING CHANGED]" : JSON.stringify(now) === JSON.stringify(first) ? " [BACK TO THE START]" : ""}`);
        await shot(index + 1);
        before = now;
      }
    } catch (error) { log.push(`  FAILED ${String(error).slice(0, 200)}`); }
    console.log([`${job.name} ${job.form}`, ...log].join("\n"));
    await context.close();
  }
}));
await browser.close();
