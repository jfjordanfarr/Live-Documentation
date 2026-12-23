/**
 * Counts, on a built Explorer, whether what a person presses on the 2D map stays under the pointer, whether the same press
 * in the same spot takes it back, and whether what it brought is in view. Files are taken by a fixed shuffle, so two
 * builds of the same scan are asked the same questions. Written because two presses by hand had said "always".
 *
 *   node scripts/browser-lane.mjs --label press-twice --max-seconds 280 -- npx tsx --tsconfig tsconfig.base.json \
 *     AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-23/Research/one-press/press-twice.mts <built folder> <base> <kind> <count> [how many held]
 *
 * The built folder is one like `dist/explorer`, the base `/` or `/samples/estate/`, the kind one of WHAT below. `W` and
 * `H` set the window, and `MIRROR=1` mirrors the map. Several pages work at once; nothing is written to disk.
 */
import { chromium, type Page } from "@playwright/test";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { linkCode } from "../../../../../../../tests/e2e/link-state";
import { localMapStill } from "../../../../../../../tests/e2e/still-picture";

const WHAT: Record<string, string> = { line: ".thing-folder .thing-row", name: ".node-card .symbol-row .symbol-label", pin: ".node-card .local-file-pin", above: ".node-card .thing-above", folder: ".thing-folder .thing-name" };
const [root, base = "/", kind = "line", count = "40", holding = "1"] = process.argv.slice(2);
if (!root || !WHAT[kind]) throw new Error(`press-twice.mts <built folder> <base> <${Object.keys(WHAT).join("|")}> <count> [how many held]`);
const W = Number(process.env.W ?? 1440), H = Number(process.env.H ?? 900), BAR = 47, DOCK = 69;

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".wasm": "application/wasm" };
const server = http.createServer((request, response) => {
  let file = path.join(root, decodeURIComponent(new URL(request.url!, "http://x").pathname));
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) { response.writeHead(404).end(); return; }
  response.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(response);
});
await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
const url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
const files = Object.keys(JSON.parse(fs.readFileSync(path.join(root, base, "explorer-data.json"), "utf8")).graph.files as object).filter(file => !file.endsWith(".md")).sort();

interface Card { key: string; x: number; y: number; w: number; h: number }
interface Control { key: string; x: number; y: number; reach: boolean; held: boolean }
/** The cards on the map, and each control of one kind at the point a hand would press. */
const read = (page: Page, selector: string, held: readonly string[]): Promise<{ cards: Card[]; controls: Control[] }> => page.evaluate(({ selector, held }) => {
  const cardKey = (card?: HTMLElement | null) => card?.dataset.id ?? card?.dataset.directory ?? card?.dataset.sheet ?? "";
  return {
    cards: [...document.querySelectorAll<HTMLElement>("#map-container :is(.node-card, .thing-card)")].map(card => ({ card, box: card.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0).map(({ card, box }) => ({ key: cardKey(card), x: box.x, y: box.y, w: box.width, h: box.height })),
    controls: [...document.querySelectorAll<HTMLElement>(`#map-container ${selector}`)].map(control => {
      const box = control.getBoundingClientRect(), x = box.x + Math.min(box.width / 2, 30), y = box.y + box.height / 2, top = document.elementFromPoint(x, y);
      const card = cardKey(control.closest<HTMLElement>(".node-card, .thing-card"));
      return { key: `${card}|${control.closest<HTMLElement>("[data-symbol]")?.dataset.symbol ?? control.closest<HTMLElement>("[data-key]")?.dataset.key ?? ""}`, x, y, reach: !!top && control.contains(top), held: held.includes(card) };
    })
  };
}, { selector, held });

interface Press { stayed: boolean; undone: boolean; came: number; seen: number }
const presses: Press[] = [];
let next = 0;
async function work(page: Page): Promise<void> {
  await page.addInitScript("globalThis.__name = f => f");
  page.setDefaultTimeout(8000);
  const still = () => localMapStill(page).catch(() => page.waitForTimeout(1200));
  const press = async () => { await page.mouse.down(); await page.waitForTimeout(40); await page.mouse.up(); await page.waitForTimeout(120); await still(); };
  const rest = () => page.mouse.move(W / 2, H - 20, { steps: 4 });
  for (let index = next++; index < Number(count); index = next++) {
    let seed = (index + 1) * 7919;
    const random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    random(); random();
    const held = [files[Math.floor(random() * files.length)]];
    /** One control of a kind that a hand could reach now. A pin shows once the pointer is on its card. */
    const pick = async (of: string): Promise<Control | undefined> => {
      const can = (await read(page, WHAT[of], held)).controls.filter(({ x, y, reach, held }) => x > 0 && x < W && y > BAR + 1 && y < H - DOCK - 1 && (of === "pin" || reach) && !(held && (of === "pin" || of === "name")));
      return can[Math.floor(random() * can.length)];
    };
    try {
      await rest();
      await page.goto(`${url}${base}?s=${linkCode({ start: "cards", held })}`);
      await page.locator("#map-container .node-card").first().waitFor();
      await still();
      const mirror = page.getByRole("button", { name: /^Mirror/u });
      if (process.env.MIRROR && await mirror.getAttribute("aria-pressed") !== "true") { await mirror.click(); await rest(); await still(); }
      while (held.length < Number(holding)) {
        const line = await pick("line");
        if (!line) break;
        await page.mouse.move(line.x, line.y, { steps: 6 }); await page.waitForTimeout(250); await press();
        held.push(line.key.split("|")[1]);
        await rest(); await still();
      }
      const it = await pick(kind);
      if (!it) continue;
      const before = await read(page, WHAT[kind], held), was = new Set(before.cards.map(({ key }) => key));
      await page.mouse.move(it.x, it.y, { steps: 6 }); await page.waitForTimeout(250); await press();
      const after = await read(page, WHAT[kind], held), came = after.cards.filter(({ key }) => !was.has(key));
      const under = await page.evaluate(({ x, y, selector }) => [...document.querySelectorAll(`#map-container ${selector}`)].indexOf(document.elementFromPoint(x, y)?.closest(selector) as Element), { x: it.x, y: it.y, selector: WHAT[kind] });
      await press();
      const back = await read(page, WHAT[kind], held), names = (cards: readonly Card[]) => cards.map(({ key }) => key).sort().join("\n");
      presses.push({ stayed: after.controls[under]?.key === it.key, undone: names(back.cards) === names(before.cards), came: came.length,
        seen: came.filter(({ x, y, w, h }) => x >= -1 && x + w <= W + 1 && y >= BAR && y + h <= H - DOCK).length });
    } catch (error) { console.log(`left out ${held.join(", ")}: ${String(error).slice(0, 120)}`); }
  }
}

const chrome = await chromium.launch(browserLaunchOptions());
try {
  const context = await chrome.newContext({ viewport: { width: W, height: H } });
  await Promise.all([1, 2, 3, 4].map(async () => work(await context.newPage())));
} finally { await chrome.close(); server.close(); }
const sum = (of: (press: Press) => number | boolean): number => presses.reduce((total, press) => total + Number(of(press)), 0);
console.log(`${kind}, ${holding} held, ${W} by ${H}${process.env.MIRROR ? ", mirrored" : ""}: ${presses.length} presses; ${sum(press => press.stayed)} stayed under the hand; the same press took back ${sum(press => press.undone)}; ${sum(press => press.seen)} of ${sum(press => press.came)} cards that came are whole in view`);
