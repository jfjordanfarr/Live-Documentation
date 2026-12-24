/**
 * Presses through held pictures with the mouse alone and checks each one: nothing stops, no two cards overlap, every card
 * lies in its own folders' outlines and in no other, what was pressed is still under the pointer, and the same press
 * again puts everything back. Given presses first, then presses chosen at random from what can be seen.
 *
 *   node scripts/browser-lane.mjs --label journeys --max-seconds 100 -- npx tsx --tsconfig tsconfig.base.json <this file> <pages> <out> [seeds] [presses]
 */
import { chromium, type Page } from "@playwright/test";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { linkCode } from "../../../../../../../tests/e2e/link-state";
const [dir, out, seeds = "6", presses = "12"] = process.argv.slice(2);
interface Walk { name: string; page: string; held: string[]; size?: [number, number]; steps: string[] }
const NAME = ".thing-outline .local-directory-handle";
const SERVICE = ["PaymentService/PaymentService.cs"], PATHFIND = ["packages/explorer/src/client/pathfind.ts"], BUG = ["src/BugNET.BLL/IssueNotificationManager.cs"];
const given: Walk[] = [
  { name: "crash-1", page: "payments", held: SERVICE, steps: [`${NAME}|PaymentService`, ".thing-row|PaymentService.csproj"] },
  { name: "crash-2", page: "payments", held: SERVICE, steps: [`${NAME}|PaymentService`, ".thing-row|PaymentService.csproj"] },
  { name: "names", page: "payments", held: SERVICE, steps: [`${NAME}|Contracts`, `${NAME}|estate`, `${NAME}|expected`] },
  { name: "parts", page: "payments", held: SERVICE, steps: [".symbol-label|PaymentService", ".thing-opens|"] },
  { name: "phone", page: "payments", held: SERVICE, size: [400, 860], steps: [`${NAME}|PaymentService`] }
];
const starts: Array<Pick<Walk, "page" | "held">> = [{ page: "payments", held: SERVICE }, { page: "repo", held: PATHFIND }, { page: "bugnet", held: BUG }, { page: "payments", held: ["Contracts/IPaymentService.cs", ...SERVICE] }, { page: "repo", held: ["packages/explorer/src/shared/types.ts"] }, { page: "repo", held: ["scripts/slopcop/symbolReferences.ts"] }];
const random: Walk[] = Array.from({ length: Number(seeds) }, (_, index) => index + Number(process.env.FROM ?? 0)).map(seed => ({ name: `random-${seed}`, ...starts[seed % starts.length], steps: Array.from({ length: Number(presses) }, (_, n) => `?${seed * 97 + n * 31 + 7}`) }) satisfies Walk);
const jobs = process.env.FROM ? random : [...given, ...random];

/** What is wrong with the picture as it stands, in words; nothing where all is well. */
const faults = (page: Page) => page.evaluate(() => {
  const wrong: string[] = [], root = document.querySelector<HTMLElement>("#map-container .things");
  if (/Explorer stopped/u.test(document.body.innerText)) return ["the Explorer stopped"];
  if (!root) return ["no held picture"];
  if (root.dataset.moving) wrong.push("still moving");
  const boxOf = (e: Element) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
  const cards = [...root.querySelectorAll<HTMLElement>(":scope > .thing")].filter(e => !e.dataset.leaving).map(e => { const card = e.firstElementChild as HTMLElement; return { id: card.dataset.id ?? card.dataset.sheet ?? card.dataset.directory ?? "?", folder: card.dataset.id !== undefined ? card.dataset.id.split("/").slice(0, -1).join("/") : card.dataset.sheet !== undefined ? null : card.dataset.directory!, ...boxOf(e) }; });
  for (const [i, a] of cards.entries()) for (const b of cards.slice(i + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) wrong.push(`${a.id} lies over ${b.id}`);
  const long = new Set([...root.querySelectorAll<HTMLElement>("[data-wide]")].map(e => e.dataset.directory ?? e.dataset.id)), widths = new Set(cards.filter(c => !long.has(c.id)).map(c => Math.round(c.right - c.left))); if (widths.size > 1) wrong.push(`widths ${[...widths].join(" ")}`);
  const outlines = [...root.querySelectorAll<HTMLElement>(":scope > .thing-outline")].filter(e => !e.dataset.leaving);
  for (const outline of outlines) {
    const shape = outline.querySelector<SVGPathElement>(".local-membrane-shape")!, m = shape.getScreenCTM()!.inverse(), folder = outline.dataset.directory!;
    const inside = (x: number, y: number) => shape.isPointInFill(new DOMPoint(x, y).matrixTransform(m));
    for (const c of cards) if (c.folder !== null) {
      const mine = folder === "" || c.folder === folder || c.folder.startsWith(`${folder}/`), corners = [[c.left + 2, c.top + 2], [c.right - 2, c.top + 2], [c.left + 2, c.bottom - 2], [c.right - 2, c.bottom - 2]].map(([x, y]) => inside(x, y));
      if (mine && corners.includes(false)) wrong.push(`${c.id} sticks out of ${folder || "the scan"}`);
      if (!mine && corners.includes(true)) wrong.push(`${c.id} lies in ${folder}, which does not hold it`);
    }
  }
  const lists = [...root.querySelectorAll<HTMLElement>(".thing-folder")]; for (const list of lists) if (!list.querySelector(".thing-row")) wrong.push(`${list.dataset.directory} is an empty list`);
  return wrong;
});
const picture = (page: Page) => page.evaluate(() => JSON.stringify([[...document.querySelectorAll<HTMLElement>("#map-container .thing, #map-container .thing-outline")].filter(e => !e.dataset.leaving).map(e => { const r = e.getBoundingClientRect(); return [(e.dataset.directory ?? (e.firstElementChild as HTMLElement).dataset.id ?? (e.firstElementChild as HTMLElement).dataset.sheet ?? (e.firstElementChild as HTMLElement).dataset.directory), Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(" "); }).sort()]));
const under = (page: Page, x: number, y: number) => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y)?.closest(".local-directory-handle, .thing-row, .symbol-row, .local-file-name, .thing-name, button"); return (e?.textContent ?? "").trim().slice(0, 30); }, [x, y]);
/** Until the picture has stood still for a fifth of a second: a folder comes out a moment after its press. */
const rest = async (page: Page): Promise<void> => { let last = "", same = 0; for (let n = 0; n < 60 && same < 3; n++) { await page.waitForTimeout(70); const now = await picture(page); same = now === last && !await page.evaluate(() => !!document.querySelector("#map-container .things[data-moving]")) ? same + 1 : 0; last = now; } };
const browser = await chromium.launch(browserLaunchOptions());
let next = 0, bad = 0, total = 0;
await Promise.all([1, 2, 3, 4, 5].map(async () => {
  for (let job = jobs[next++]; job; job = jobs[next++]) {
    const [width, height] = job.size ?? [1440, 900], context = await browser.newContext({ viewport: { width, height } });
    await context.addInitScript("globalThis.__name = f => f");
    const page = await context.newPage(), log: string[] = [];
    if (process.env.TIME) page.on("console", message => { if (message.text().startsWith("LOOK")) log.push(message.text()); });
    page.on("pageerror", error => log.push(`page error: ${error.message.slice(0, 160)} ${(error.stack ?? "").split("\n")[1]?.trim().slice(0, 80) ?? ""}`));
    try {
      await page.goto(`file://${dir}/${job.page}.html#s=${linkCode({ start: "cards", held: job.held })}`);
      await page.locator("#map-container .thing-card").first().waitFor({ timeout: 15000 });
      await page.waitForTimeout(500);
      log.push(...(await faults(page)).map(each => `at first: ${each}`));
      for (const [index, step] of job.steps.entries()) {
        let at: [number, number], what: string;
        if (step.startsWith("?")) {
          const spots = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#map-container .things :is(.thing-outline button.local-directory-handle, .thing-folder button.thing-row, .symbol-label, .thing-more)")].flatMap(e => { const r = e.getBoundingClientRect(), x = Math.round(r.left + Math.min(r.width / 2, 30)), y = Math.round(r.top + r.height / 2); const hit = document.elementFromPoint(x, y); return r.width && x > 20 && y > 70 && x < innerWidth - 20 && y < innerHeight - 90 && hit && (e.contains(hit) || hit.contains(e)) ? [{ x, y, text: `${e.className.split(" ")[0]}|${(e.textContent ?? "").trim().slice(0, 40)}` }] : []; }));
          if (!spots.length) { log.push(`${index + 1}: nothing to press`); break; }
          const spot = spots[Number(step.slice(1)) * 7919 % spots.length]; at = [spot.x, spot.y]; what = spot.text;
        } else {
          const [selector, text] = step.split("|"), found = text ? page.locator(selector, { hasText: new RegExp(`^\\s*${text.replace(/[.*+?^${}()[\]\\]/gu, "\\$&")}\\s*$`, "u") }) : page.locator(selector);
          if (!text) await page.locator(".symbol-row:has(.thing-opens)").first().hover({ timeout: 3000 });
          const box = await found.filter({ visible: true }).first().boundingBox({ timeout: 3000 });
          at = [Math.round(box!.x + Math.min(box!.width / 2, 30)), Math.round(box!.y + box!.height / 2)]; what = step;
        }
        const before = await picture(page), said = await under(page, ...at);
        await page.mouse.move(...at); await page.waitForTimeout(60); const began = Date.now(); await page.mouse.click(...at); await rest(page);
        total++;
        if (process.env.TIME) log.push(`${index + 1} ${what}: ${Date.now() - began} ms`);
        const wrong = await faults(page), now = await under(page, ...at), changed = await picture(page);
        if (changed !== before && said && now.replace(/\u2026.*/u, "") !== said.slice(0, now.replace(/\u2026.*/u, "").length || 99) && !/^[+\u2212]/u.test(said) && !wrong.length) wrong.push(`under the pointer was "${said}", now "${now}"`);
        if (index % 3 === 1 && changed !== before && !/^[+\u2212]/u.test(said) && !wrong.some(each => each.includes("stopped"))) {
          await page.mouse.click(...at); await rest(page);
          const back = await picture(page); if (back !== before) { const [was, is] = [before, back].map(each => (JSON.parse(each) as string[][])[0]); wrong.push(`the same press again does not put it back: ${was.filter(each => !is.includes(each)).slice(0, 2).join("; ")} is now ${is.filter(each => !was.includes(each)).slice(0, 2).join("; ")}`); }
          else { await page.mouse.click(...at); await rest(page); }
        }
        if (wrong.length) { bad++; log.push(...[...new Set(wrong)].slice(0, 4).map(each => `${index + 1} ${what}: ${each}`)); await page.screenshot({ path: `${out}/${job.name}-${index + 1}.png` }); }
        if (wrong.some(each => each.includes("stopped"))) break;
      }
      await page.screenshot({ path: `${out}/${job.name}-end.png` });
    } catch (error) { bad++; log.push(`FAILED ${String(error).slice(0, 200)}`); await page.screenshot({ path: `${out}/${job.name}-failed.png` }).catch(() => undefined); }
    console.log(`${job.name} ${job.page} ${log.length ? `\n  ${log.join("\n  ")}` : "clean"}`);
    await context.close();
  }
}));
console.log(`${total} presses, ${bad} with a fault`);
await browser.close();
