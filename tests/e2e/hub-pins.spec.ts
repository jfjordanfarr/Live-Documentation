import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { HUB_LIMIT } from "../../packages/explorer/src/client/views/localView/branches";
import { seamsOf } from "../../packages/explorer/src/client/views/localView/word-seams";
import { addPin, EMPTY_PIN_SET } from "../../packages/explorer/src/client/views/pin-state";
import { localMapSettled } from "./still-picture";

/**
 * A pin on a file that many use, under Tuning's Pin That Many Use (a trial of 2026-12-03, the default since 2026-12-04): the picture past N connected files
 * is the pin's own path in the tree with every folder beside it that holds connected files closed and counted, the
 * owner's "0 hops was indeed MASSIVELY helpful in 3D" brought to 2D. The neighbourhood is made, not taken: a TypeScript
 * program of 300 files that use one hub, 120 of them in the hub's own folder, 100 in ten folders under `src/app`, and
 * 80 in `tools`, and four files the hub uses in `src/lib`, built into an Explorer as the samples are
 * (`scripts/live-docs/visualize-sample.ts`) and served by the case itself.
 *
 * What it holds: the cards drawn are at most N and the pin; every connected file is counted, the counts on the folders
 * summing to the 300 users and the four used; a count's press, Open Connected, draws its folder's part (`src/app`'s ten
 * folders, closed and counted); nothing connected is said to be hidden by a filter; and the pin's longest task stays
 * under a bound.
 */
test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

/**
 * The pin's longest task's bound, by the repository's rule, at least twice the most measured, idle and beside load.
 * Provisional until the quiet machine's measurement of 2026-12-03 sets it: twice the 472 ms the trial's 223-card
 * dbatools pin took beside load, rounded up.
 */
const LONGEST_TASK_MS = 1_000;

const USERS = { own: 120, app: 100, tools: 80 };
const USED = 4;
/**
 * `src/app`'s ten folders, named as DNN Platform's are, short, so that closed and counted side by side their boxes are
 * no wider than a box's least width, narrow for a name and its count held from afar (2026-12-04).
 */
const APP_FOLDERS = ["Entities", "Services", "Utilities", "Security", "Framework", "Providers", "Modules", "Lists", "Data", "Common"];

let site = "", server: http.Server | null = null, base = "";

/** The made program: the hub, its users and the files it uses. */
function makeProgram(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hub-pins-"));
  const write = (relative: string, text: string): void => {
    fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
    fs.writeFileSync(path.join(root, relative), text);
  };
  write("tsconfig.json", JSON.stringify({ compilerOptions: { target: "es2022", module: "esnext", moduleResolution: "bundler", strict: true } }));
  const lib = Array.from({ length: USED }, (_, at) => `part${at}`);
  for (const part of lib) write(`src/lib/${part}.ts`, `export function ${part}(): number { return ${part.length}; }\n`);
  write("src/core/hub.ts", `${lib.map(part => `import { ${part} } from "../lib/${part}";`).join("\n")}\n\nexport function hub(): number {\n  return ${lib.map(part => `${part}()`).join(" + ")};\n}\n`);
  const user = (relative: string, toHub: string, name: string): void => write(relative, `import { hub } from "${toHub}";\n\nexport function ${name}(): number {\n  return hub();\n}\n`);
  for (let at = 0; at < USERS.own; at += 1) user(`src/core/near${at}.ts`, "./hub", `near${at}`);
  for (let at = 0; at < USERS.app; at += 1) user(`src/app/${APP_FOLDERS[at % 10]}/use${at}.ts`, "../../core/hub", `use${at}`);
  for (let at = 0; at < USERS.tools; at += 1) user(`tools/tool${at}.ts`, "../src/core/hub", `tool${at}`);
  return root;
}

test.beforeAll(() => {
  test.setTimeout(300_000);
  const program = makeProgram();
  site = fs.mkdtempSync(path.join(os.tmpdir(), "hub-pins-site-"));
  execFileSync(process.execPath, [path.join("node_modules", "tsx", "dist", "cli.mjs"), "--tsconfig", "./tsconfig.base.json", "scripts/live-docs/visualize-sample.ts", "--program", program, "--output", site],
    { cwd: path.resolve(__dirname, "../.."), stdio: "ignore", timeout: 240_000 });
  fs.rmSync(program, { recursive: true, force: true });
  const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
  server = http.createServer((request, response) => {
    const at = new URL(request.url!, "http://127.0.0.1");
    const local = path.join(site, decodeURIComponent(at.pathname === "/" ? "/index.html" : at.pathname));
    if (!local.startsWith(site) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) { response.writeHead(404); response.end(); return; }
    response.writeHead(200, { "content-type": types[path.extname(local)] ?? "application/octet-stream" });
    fs.createReadStream(local).pipe(response);
  });
  return new Promise<void>(resolve => server!.listen(0, "127.0.0.1", () => { base = `http://127.0.0.1:${(server!.address() as { port: number }).port}`; resolve(); }));
});

test.afterAll(() => {
  server?.close();
  if (site) fs.rmSync(site, { recursive: true, force: true });
});

/** The counts on the picture's folders, by side, summed. */
// A folder opened by its count shows "Fold …" (`aria-pressed="true"`), the press that folds it back: that is
// no place a file stands, and is not summed.
const counted = (page: Page) => page.evaluate(() => {
  const sum = (selector: string): number => [...document.querySelectorAll(`#map-container .local-directory-joined__toggle:not([aria-pressed="true"]) ${selector}`)].reduce((total, item) => total + Number((item.textContent ?? "").replace(/[^\d]/gu, "")), 0);
  return { users: sum(".local-directory-joined__users"), used: sum(".local-directory-joined__used") };
});

test("a pin that 300 files use draws at most N cards and the pin, counts every connected file with working Show/Fold buttons, and unfolds nested, direct, and >96 folders cleanly", async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    const w = window as unknown as { __long: number[] };
    w.__long = [];
    new PerformanceObserver(list => { for (const entry of list.getEntries()) w.__long.push(entry.duration); }).observe({ type: "longtask", buffered: true });
  });
  // Pin That Many Use as it ships: folders, the default since 2026-12-04, with performance-backed HUB_LIMIT = 48.
  const snapshot = { ...DEFAULT_SNAPSHOT, view: "map" as const, perspective: "2d" as const, selectedNodeId: "src/core/hub.ts",
    pinSet: addPin(EMPTY_PIN_SET, "src/core/hub.ts", "*") };
  await page.goto(`${base}/?s=${compressSnapshot(snapshot)}`);
  await page.locator('#map-container .node-card[data-id="src/core/hub.ts"]').waitFor();
  await localMapSettled(page);

  const cards = await page.locator("#map-container .node-card[data-id]").count();
  expect(cards, "the cards: at most N and the pin").toBeLessThanOrEqual(HUB_LIMIT + 1);
  expect(await counted(page), "every connected file counted on its folder, by side").toEqual({ users: USERS.own + USERS.app + USERS.tools, used: USED });
  // Every visible count is a real clickable button — zero dead look-alike spans (`opensNothing` is gone).
  await expect(page.locator('#map-container .local-directory-joined span.local-disclosure')).toHaveCount(0);
  await expect(page.locator('#map-container .local-directory-closed[data-directory="src/app"] button.local-directory-joined__toggle')).toHaveCount(1);
  await expect(page.locator('#map-container .local-directory-closed[data-directory="tools"] button.local-directory-joined__toggle')).toHaveCount(1);
  await expect(page.locator('#map-container .local-directory-label[data-directory="src/core"] button.local-directory-joined__toggle')).toHaveCount(1);
  await expect(page.locator('#map-container .local-directory-closed[data-directory="src/app"] .local-directory-joined__users')).toHaveText(`${USERS.app}`);
  await expect(page.locator('#map-container .local-directory-closed[data-directory="tools"] .local-directory-joined__users')).toHaveText(`${USERS.tools}`);
  // Nothing folded by the hub budget is said to be hidden by a filter.
  await expect(page.locator('#map-container .node-card[data-id="src/core/hub.ts"]')).not.toContainText("hidden by filters");
  const longest = await page.evaluate(() => Math.max(0, ...(window as unknown as { __long: number[] }).__long));
  expect(longest, "the pin's longest task").toBeLessThan(LONGEST_TASK_MS);

  // 1. Nested folder (`src/app`, 100 users across 10 subfolders): Show opens its 10 subfolders, Fold collapses them back,
  //    and the folder's More (`⋯`) menu carries the explicit "Fold connected (100)" command.
  const press = page.locator('#map-container .local-directory-closed[data-directory="src/app"] button.local-directory-joined__toggle');
  await expect(press).toHaveAttribute("aria-label", `Show ${USERS.app} connected: ${USERS.app} files that use the pinned files in src/app`);
  await press.click();
  await localMapSettled(page);
  await expect(page.locator('#map-container .local-directory-closed[data-directory^="src/app/"]')).toHaveCount(10);
  expect(await counted(page)).toEqual({ users: USERS.own + USERS.app + USERS.tools, used: USED });
  expect(await page.locator("#map-container .node-card[data-id]").count()).toBeLessThanOrEqual(HUB_LIMIT + 1);

  const fold = page.locator('#map-container .local-directory-label[data-directory="src/app"] button.local-directory-joined__toggle');
  await expect(fold).toHaveAttribute("aria-pressed", "true");
  await expect(fold.locator(".local-directory-joined__verb")).toHaveText("Fold");
  await expect(fold.locator(".local-directory-joined__users")).toHaveText(`${USERS.app}`);
  await expect(fold).toHaveAttribute("aria-label", `Fold connected (${USERS.app}): collapse ${USERS.app} files that use the pinned files in src/app`);
  // Fit brings src/app's top handle above its 10 Flow-ranked subfolders into view; verify and invoke the explicit
  // `Fold connected (100)` backup inside `⋯` to collapse all 10 subfolders cleanly back into `src/app`.
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await localMapSettled(page);
  await page.locator('#map-container .local-directory-label[data-directory="src/app"] .local-directory-actions').click();
  const foldMenuItem = page.locator(".item-menu button", { hasText: `Fold connected (${USERS.app})` });
  await expect(foldMenuItem).toBeVisible();
  await foldMenuItem.click();
  await expect(page.locator('#map-container .local-directory-closed[data-directory^="src/app/"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await localMapSettled(page);
  await expect(press.locator(".local-directory-joined__verb")).toHaveText("Show");

  // 2. Direct-files folder past HUB_LIMIT but within the direct-unfold cap (`tools`, 80 direct users <= 96):
  //    one click unfolds all 80 tool cards directly onto the map, and clicking its handle (or Fold pill) collapses them back!
  const toolsShow = page.locator('#map-container .local-directory-closed[data-directory="tools"] button.local-directory-joined__toggle');
  await toolsShow.click();
  await localMapSettled(page);
  await expect(page.locator('#map-container .node-card[data-id^="tools/tool"]')).toHaveCount(USERS.tools);
  const toolsFold = page.locator('#map-container .local-directory-label[data-directory="tools"] button.local-directory-joined__toggle');
  await expect(toolsFold).toHaveAttribute("aria-pressed", "true");
  // Fit brings the 80-card folder's handle back into view; clicking the folder's handle folds its connected expansion back,
  // then fitting the folded scope brings the map back from overview so the continuing search finishes cleanly.
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await localMapSettled(page);
  await page.locator('#map-container .local-directory-label[data-directory="tools"] .local-directory-handle').click();
  await expect(page.locator('#map-container .node-card[data-id^="tools/tool"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await localMapSettled(page);

  // 3. Giant flat folder above the direct-unfold cap (`src/core`, 120 direct users > 96):
  //    clicking `src/core`'s Show button opens the spacious connected-files picker offering individual pins AND
  //    "Show all 120 connected cards".
  const map = page.locator("#map-container");
  for (let presses = 0; presses < 8 && await map.getAttribute("data-lod") === "overview"; presses += 1) {
    await page.getByRole("button", { name: "Zoom In", exact: true }).click();
    await localMapSettled(page);
  }
  const coreShow = page.locator('#map-container .local-directory-label[data-directory="src/core"] button.local-directory-joined__toggle');
  await expect(coreShow).toHaveAttribute("aria-haspopup", "dialog");
  await coreShow.click();
  const picker = page.locator('.local-connected-picker[data-directory="src/core"]');
  await expect(picker).toBeVisible();
  await expect(picker.locator(".local-connected-picker__show-all")).toContainText(`Show all ${USERS.own} connected cards`);
  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
});

test("a closed folder's count is held at its name's size from afar, and pressed over 24 px at the connections look", async ({ page }) => {
  const snapshot = { ...DEFAULT_SNAPSHOT, view: "map" as const, perspective: "2d" as const, selectedNodeId: "src/core/hub.ts",
    pinSet: addPin(EMPTY_PIN_SET, "src/core/hub.ts", "*") };
  await page.goto(`${base}/?s=${compressSnapshot(snapshot)}`);
  await page.locator('#map-container .node-card[data-id="src/core/hub.ts"]').waitFor();
  await localMapSettled(page);
  // Out to the connections look's last press, where the count had stood at a few px.
  const map = page.locator("#map-container");
  for (let presses = 0; presses < 8 && await map.getAttribute("data-look") !== "connections"; presses += 1) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await localMapSettled(page);
  }
  expect(await map.getAttribute("data-look")).toBe("connections");
  const read = await page.locator('#map-container .local-directory-closed[data-directory="src/app"]').evaluate(box => {
    const px = (element: HTMLElement): number => parseFloat(getComputedStyle(element).fontSize) * element.getBoundingClientRect().height / Math.max(1, element.offsetHeight);
    const name = box.querySelector<HTMLElement>(".local-directory-closed__held")!, button = box.querySelector<HTMLElement>(".local-directory-joined__toggle")!;
    const scale = button.getBoundingClientRect().height / Math.max(1, button.offsetHeight);
    const area = parseFloat(getComputedStyle(button, "::after").height) * scale;
    const r = button.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const onScreen = x > 0 && y > 0 && x < innerWidth && y < innerHeight, at = onScreen ? document.elementFromPoint(x, y) : null;
    return { name: px(name), count: px(button), area, reached: !onScreen || at === button || button.contains(at) };
  });
  expect(read.count, "the count is drawn at its folder's name's size").toBeCloseTo(read.name, 1);
  expect(read.area, "its press area").toBeGreaterThanOrEqual(24 - 0.5);
  expect(read.reached, "a press at its middle, where it is on screen, reaches it").toBe(true);
});

/**
 * Where every count stands, against what it must not lie over (2026-12-04): a closed box's counts inside their own box,
 * and no count over another box's name, a folder's handle or another count. On DNN Platform after Fit, narrow boxes'
 * counts had stood below their boxes, `Entities`' "+69 +15" over `Services`' name.
 */
const countFaults = (page: Page) => page.evaluate(() => {
  const faults: string[] = [];
  const shown = (element: Element): boolean => element instanceof HTMLElement && element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    && element.getBoundingClientRect().width > 0;
  const meets = (a: DOMRect, b: DOMRect): boolean => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const counts = [...document.querySelectorAll<HTMLElement>("#map-container .local-directory-joined .local-disclosure")].filter(shown);
  const names = [...document.querySelectorAll<HTMLElement>("#map-container .local-directory-closed__held, #map-container .local-directory-closed__text, #map-container .local-directory-leaf")].filter(shown);
  for (const count of counts) {
    const r = count.getBoundingClientRect(), box = count.closest<HTMLElement>(".local-directory-closed");
    const owner = count.closest<HTMLElement>("[data-directory]"), what = `${count.textContent} of ${owner?.dataset.directory}`;
    if (box) {
      const b = box.getBoundingClientRect();
      if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) faults.push(`${what} stands outside its box`);
    }
    for (const name of names) {
      if (name.closest("[data-directory]") === owner) continue;
      if (meets(r, name.getBoundingClientRect())) faults.push(`${what} lies over the name of ${name.closest<HTMLElement>("[data-directory]")?.dataset.directory}`);
    }
    for (const other of counts) if (other.parentElement !== count.parentElement && meets(r, other.getBoundingClientRect())) faults.push(`${what} lies over ${other.textContent}`);
  }
  return faults;
});

test("no count stands outside its folder's box or over a name, where folders of short names stand closed side by side in narrow boxes", async ({ page }) => {
  const snapshot = { ...DEFAULT_SNAPSHOT, view: "map" as const, perspective: "2d" as const, selectedNodeId: "src/core/hub.ts",
    pinSet: addPin(EMPTY_PIN_SET, "src/core/hub.ts", "*") };
  await page.goto(`${base}/?s=${compressSnapshot(snapshot)}`);
  await page.locator('#map-container .node-card[data-id="src/core/hub.ts"]').waitFor();
  await localMapSettled(page);
  // `src/app`'s part: its ten folders closed and counted, side by side.
  await page.locator('#map-container .local-directory-closed[data-directory="src/app"] button.local-directory-joined__toggle').click();
  await localMapSettled(page);
  await expect(page.locator('#map-container .local-directory-closed[data-directory^="src/app/"]')).toHaveCount(10);
  const map = page.locator("#map-container");
  for (const at of ["the arrival", "Fit", "one press out from Fit"]) {
    if (at === "Fit") await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
    if (at === "one press out from Fit") await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await localMapSettled(page);
    expect(await countFaults(page), `the counts at ${at} (${await map.getAttribute("data-look")})`).toEqual([]);
    // And none of the ten has had to let its count go: each name, broken onto two lines or not, keeps its count's line.
    expect(await page.locator('#map-container .local-directory-closed[data-directory^="src/app/"] .local-directory-joined .local-disclosure').evaluateAll(counts =>
      counts.filter(count => count instanceof HTMLElement && count.checkVisibility()).length), `the counts drawn at ${at}`).toBe(10);
    // And every closed folder's name breaks only between its pieces (word-seams.ts), never inside one: "Entitie / s" was
    // how the narrow boxes held these names from afar until 2026-12-04.
    const look = await map.getAttribute("data-look");
    if (look === "reading") continue;
    const held = await page.locator("#map-container .local-directory-closed__held").evaluateAll((elements, look) => elements.map(element => ({
      name: (element as HTMLElement).dataset.name ?? "", lines: (element.getAttribute(`data-lines-look-${look}`) ?? "").split("\n") })), look);
    expect(held.length, "closed folders read").toBeGreaterThan(9);
    for (const { name, lines } of held) {
      if (lines.at(-1)?.endsWith("…")) continue;
      const seams = new Set<number>(), cuts: number[] = [];
      let end = 0, at = 0;
      for (const piece of seamsOf(name)) seams.add(end += piece.length);
      for (const line of lines.slice(0, -1)) cuts.push(at += line.length);
      expect(cuts.filter(cut => !seams.has(cut)), `${name} at the ${look} look: broken only between its pieces, drawn ${JSON.stringify(lines)}`).toEqual([]);
    }
  }
});
