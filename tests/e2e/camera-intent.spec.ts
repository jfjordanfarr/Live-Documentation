import { expect, test, type Browser, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { StepFraming } from "../../packages/explorer/src/client/types";
import { STEP_FLOOR_RATIO } from "../../packages/explorer/src/client/views/localView/camera-intent";
import { linkCode } from "./link-state";
import { choose } from "./search-bar";
import { EVERY_CONNECTION, localMapSettled, panIntoView } from "./still-picture";

/**
 * The camera follows a folder that a person opens (2026-11-19): the scale stays, and what was opened is brought into
 * view; the owner, "I might wish the camera followed the newly-opened one though, as I quickly lose it." Read with
 * nothing pinned, on this repository's `live-docs/history`, which no frame holds whole, and on the estate's
 * `PaymentService/Data`, which fits. What the camera does when a file is held is in `held-picture.spec.ts`.
 */
const LIVE_DOCS = "packages/engine/src/live-docs", HISTORY = `${LIVE_DOCS}/history`;
const ESTATE = "/samples/estate/";

interface Box { left: number; top: number; right: number; bottom: number }

/** Waits for the map's rest: the camera's own moves and the picture's. */
async function still(page: Page): Promise<void> {
  await localMapSettled(page);
  await page.waitForTimeout(300);
  await localMapSettled(page);
}

/** The camera's frame on screen: the map layer's box under the toolbar, above the controls that float over its foot. */
const frameOf = (page: Page): Promise<Box> => page.evaluate(() => {
  const view = document.querySelector("#view-map")!.getBoundingClientRect(), layer = document.querySelector<HTMLElement>("#map-viewport")!;
  const left = view.left + layer.offsetLeft, top = view.top + layer.offsetTop, right = left + layer.offsetWidth;
  const controls = [...document.querySelectorAll<HTMLElement>(".perspective-controls:not([hidden]), #controls")].map(element => element.getBoundingClientRect())
    .filter(rect => rect.width && rect.height && rect.right > left && rect.left < right && rect.top >= top);
  return { left, top, right, bottom: Math.min(top + layer.offsetHeight, ...controls.map(rect => rect.top)) };
});

const boxOf = (page: Page, selector: string): Promise<Box | null> => page.evaluate(selector => {
  const rect = document.querySelector(selector)?.getBoundingClientRect();
  return rect ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom } : null;
}, selector);

const inside = (box: Box | null, frame: Box): boolean => !!box &&
  box.left >= frame.left - 1 && box.right <= frame.right + 1 && box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1;

const scaleOf = (page: Page): Promise<number> => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")!).transform).a);

/**
 * What a step frames (Tuning → 2D Layout → Step; a trial of 2026-11-21, the root's brief after blind testers answered
 * from a cut-off view). Opening `live-docs/history` in its folder with nothing pinned, a directory too large to stand
 * whole at that scale.
 */
async function visitStep(browser: Browser, step: StepFraming, connections = false) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0, step } }, ...(connections ? EVERY_CONNECTION : {}) })
  });
  const page = await context.newPage();
  await page.goto(`/?view=local&dir=${encodeURIComponent(LIVE_DOCS)}`);
  await page.waitForSelector(band(LIVE_DOCS), { timeout: 20_000 });
  await still(page);
  return { context, page };
}

const band = (directory: string): string => `.local-directory-band:has(> .local-directory-label[data-directory="${directory}"])`;

/**
 * The words of an opened directory's label and the first row it holds in its leading segment under them, on screen. The
 * label's own box is the strip across the whole membrane, which a folder beside a pin's answer stands wider than any frame.
 */
const labelAndFirstRow = (page: Page, directory: string): Promise<{ label: Box; row: Box[] }> => page.evaluate(directory => {
  const box = (rect: DOMRect) => ({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
  const label = document.querySelector(`.local-directory-label[data-directory="${directory}"] .local-directory-caption`)!;
  const band = label.closest<HTMLElement>(".local-directory-band")!, head = label.getBoundingClientRect();
  const direct = [...band.querySelectorAll<HTMLElement>(".node-card, .local-directory-closed, .local-directory-band")]
    .filter(element => element.parentElement?.closest(".local-directory-band") === band);
  const leftmost = band.dataset.segments?.split(";")[0]?.split(":")[0];
  const inLeading = leftmost
    ? direct.filter(element => (element.closest<HTMLElement>("[data-column]")?.dataset.column ?? element.dataset.segments?.split(";")[0]?.split(":")[0]) === leftmost)
    : direct;
  const leadingUnder = inLeading.map(element => element.getBoundingClientRect()).filter(rect => rect.top >= head.top);
  const held = leadingUnder.length ? leadingUnder : direct.map(element => element.getBoundingClientRect()).filter(rect => rect.top >= head.top);
  const top = Math.min(...held.map(rect => rect.top));
  return { label: box(head), row: held.filter(rect => rect.top <= top + 8).map(box) };
}, directory);

test("Least Pan: a directory opened by the handle on its drawn label is a step, its label and first row brought into view at the same scale", async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await visitStep(browser, "least");
  const before = await scaleOf(page);
  const openHistory = page.getByRole("button", { name: `Open ${HISTORY}`, exact: true });
  await panIntoView(page, openHistory);
  await openHistory.click();
  await expect(page.locator(`${band(HISTORY)}`)).toHaveCount(1, { timeout: 15_000 });
  await still(page);
  expect(await scaleOf(page), "a step keeps the scale").toBeCloseTo(before, 6);
  const frame = await frameOf(page), { label, row } = await labelAndFirstRow(page, HISTORY);
  expect(inside(label, frame), `the opened directory's label ${JSON.stringify(label)} inside ${JSON.stringify(frame)}`).toBe(true);
  expect(row.length, "a first row under the label").toBeGreaterThan(0);
  // The folder stands as a grid whose first row can be wider than the frame: the row begins in view.
  const first = row.reduce((left, box) => box.left < left.left ? box : left);
  expect(inside(first, frame), `its first row begins with ${JSON.stringify(first)} inside ${JSON.stringify(frame)}`).toBe(true);
  await context.close();
});

for (const step of ["whole", "lines"] as const) {
  test(`Step, ${step}: a directory no scale at or above the floor holds whole is not eased out; the step is Least Pan's`, async ({ browser }) => {
    test.setTimeout(120_000);
    // With every connection shown the folder stands in the order its files use each other, far taller than the frame.
    const { context, page } = await visitStep(browser, step, true);
    const before = await scaleOf(page);
    const openHistory = page.getByRole("button", { name: `Open ${HISTORY}`, exact: true });
    await panIntoView(page, openHistory);
    await openHistory.click();
    await expect(page.locator(`${band(HISTORY)}`)).toHaveCount(1, { timeout: 15_000 });
    await still(page);
    expect(await scaleOf(page), "the scale kept: an ease out that cannot deliver the whole is not taken").toBeCloseTo(before, 6);
    const frame = await frameOf(page), { label, row } = await labelAndFirstRow(page, HISTORY);
    expect(inside(label, frame), `the opened directory's label ${JSON.stringify(label)} inside ${JSON.stringify(frame)}`).toBe(true);
    for (const box of row) expect(inside(box, frame), `its first row ${JSON.stringify(box)} inside ${JSON.stringify(frame)}`).toBe(true);
    await context.close();
  });
}

test("Step, With Its Lines: Data opened inside the estate's PaymentService is framed whole with every card its lines reach", async ({ browser }) => {
  test.setTimeout(120_000);
  // 1020 px wide: the map's own width when this case was written, beside the sidebar in a 1280 px window. In the
  // whole window (2026-12-16) the opened folder and what its lines reach fit without easing out, and the case had
  // nothing to hold.
  const context = await browser.newContext({ viewport: { width: 1020, height: 800 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0, step: "lines" } }, ...EVERY_CONNECTION })
  });
  const page = await context.newPage();
  await page.goto(ESTATE);
  await page.waitForSelector("#view-world.active", { timeout: 20_000 });
  await choose(page, "subject", "PaymentService", { directory: "PaymentService" });
  await expect(page.locator(band("PaymentService"))).toHaveCount(1, { timeout: 15_000 });
  await still(page);
  const before = await scaleOf(page);
  await page.getByRole("button", { name: "Open PaymentService/Data", exact: true }).click();
  await expect(page.locator(band("PaymentService/Data"))).toHaveCount(1, { timeout: 15_000 });
  await still(page);
  const after = await scaleOf(page);
  expect(after, "eased out, never past the floor").toBeLessThan(before);
  expect(after).toBeGreaterThanOrEqual(before * STEP_FLOOR_RATIO * 0.999);
  const frame = await frameOf(page);
  for (const id of ["PaymentService/Data/PostPaymentRow.cs", "PaymentService/Data/Payment.cs", "PaymentService/Data/PaymentsContext.cs", "PaymentService/PaymentService.cs", "PaymentService/App.config"]) {
    expect(inside(await boxOf(page, `#map-container .node-card[data-id="${id}"]`), frame), `${id} whole in view`).toBe(true);
  }
  await context.close();
});

/**
 * The cut said at the edges (Tuning → 2D Layout → Cut Counted, a trial of 2026-11-21): after a step, at each edge past
 * which what it opened goes on, an arrow and the count of its cards there, a control that pans to them. Read on
 * live-docs/history opened by its handle, which no frame holds whole at reading scale; off, nothing is said.
 */
test("Cut Counted: the edges past which an opened directory goes on each say how many of its cards lie there, and a press pans to them", async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await visitStep(browser, "least");
  await expect(page.locator("#tuning-cut-counted")).toHaveCount(0);
  const openHistory = page.getByRole("button", { name: `Open ${HISTORY}`, exact: true });
  await panIntoView(page, openHistory);
  await openHistory.click();
  await expect(page.locator(`${band(HISTORY)}`)).toHaveCount(1, { timeout: 15_000 });
  await still(page);
  // What the page says is what the page shows: each sign's count is the number of the directory's cards past its edge.
    const read = () => page.evaluate(directory => {
      const label = document.querySelector(`.local-directory-label[data-directory="${directory}"]`)!;
      const band = label.closest(".local-directory-band")!;
      const frame = document.querySelector(".map-cut-signs")!.getBoundingClientRect();
      const cards = [...band.querySelectorAll<HTMLElement>(".node-card[data-id], .local-directory-closed[data-directory]")].map(card => card.getBoundingClientRect());
      // Each card not wholly in view counted once, at the edge it reaches farthest past, a tie to the left or right.
      const past: Record<string, number> = { left: 0, right: 0, top: 0, bottom: 0 };
      let cut = 0;
      for (const rect of cards) {
        const beyond: Array<[string, number]> = [["left", frame.left - rect.left], ["right", rect.right - frame.right], ["top", frame.top - rect.top], ["bottom", rect.bottom - frame.bottom]];
        const farthest = beyond.filter(([, by]) => by > 0.5).sort((a, b) => b[1] - a[1])[0];
        if (farthest) { past[farthest[0]]++; cut++; }
      }
      const said = Object.fromEntries([...document.querySelectorAll<HTMLElement>(".map-cut-sign:not([hidden])")].map(sign => [sign.dataset.edge, Number(sign.textContent)]));
      return { past: Object.fromEntries(Object.entries(past).filter(([, count]) => count > 0)), said, cut };
    }, HISTORY);
    const first = await read();
    expect(Object.keys(first.said).length, "the opened directory goes on past at least one edge, and that is said").toBeGreaterThan(0);
    expect(first.said).toEqual(first.past);
    expect(Object.values(first.said as Record<string, number>).reduce((sum, count) => sum + count, 0), "the counts sum to the cards not wholly in view").toBe(first.cut);
    const edge = Object.keys(first.said)[0];
    const sign = page.locator(`.map-cut-sign[data-edge="${edge}"]`);
    await expect(sign).toHaveAccessibleName(new RegExp(`^${first.said[edge]} cards? of what you opened`));
    await expect(sign).toHaveAttribute("title", new RegExp(`^${first.said[edge]} cards? of what you opened`));
    const before = await scaleOf(page);
    await sign.focus();
    await page.keyboard.press("Enter");
    await still(page);
    expect(await scaleOf(page), "a sign pans; it does not zoom").toBeCloseTo(before, 6);
    const second = await read();
    expect(second.said).toEqual(second.past);
    expect(second.said[edge] ?? 0, `fewer of its cards past the ${edge} edge after its sign was pressed`).toBeLessThan(first.said[edge]);
    await context.close();
});

test("a link carries Step: a fresh browser opens the link's choice", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(`${ESTATE}?s=${linkCode({ subject: "PaymentService/Data/PaymentsContext.cs", settings: { localMap: { step: "least" } } })}`);
  await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
  await expect(page.locator("#tuning-step")).toHaveValue("least");
  await context.close();
});

test("a folder chosen in the search stands whole in the frame, not centred on its name with the window's upper half empty", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0 } } })
  });
  const page = await context.newPage();
  await page.goto(ESTATE);
  await page.waitForSelector("#view-world.active", { timeout: 20_000 });
  await choose(page, "subject", "PaymentService/Data", { directory: "PaymentService/Data" });
  await expect(page.locator(band("PaymentService/Data"))).toHaveCount(1, { timeout: 15_000 });
  await still(page);
  const frame = await frameOf(page), drawn = (await boxOf(page, band("PaymentService/Data")))!;
  expect(drawn.bottom - drawn.top, "the estate's PaymentService/Data fits the frame at its scale").toBeLessThan(frame.bottom - frame.top);
  expect(inside(drawn, frame), `the folder ${JSON.stringify(drawn)} whole inside ${JSON.stringify(frame)}`).toBe(true);
  const above = drawn.top - frame.top, below = frame.bottom - drawn.bottom;
  expect(Math.abs(above - below), `centred: ${above} px above it, ${below} px below`).toBeLessThan(24);
  await context.close();
});

test("a folder chosen in the search that no frame holds is entered at its label and its first row, at reading size", async ({ browser }) => {
  // The search's builder's picture of 2026-11-21: live-docs/history chosen in the search beside pathfind.ts opened and
  // left its label below the window, the camera entering the folder's box at its top-left, which in Flow stands some
  // 2,000 px above the label, beside the columns of the folder that holds it. A step's rule is the one that holds here.
  test.setTimeout(120_000);
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0 } } })
  });
  const page = await context.newPage();
  await page.goto(`/?view=local&dir=${encodeURIComponent(LIVE_DOCS)}`);
  await page.waitForSelector(band(LIVE_DOCS), { timeout: 20_000 });
  await still(page);
  await choose(page, "subject", "live-docs/history", { directory: HISTORY });
  await expect(page.locator(band(HISTORY))).toHaveCount(1, { timeout: 15_000 });
  await still(page);
  const frame = await frameOf(page), drawn = (await boxOf(page, band(HISTORY)))!;
  expect(drawn.bottom - drawn.top, "no frame at reading size holds the folder").toBeGreaterThan(frame.bottom - frame.top);
  expect(await scaleOf(page), "at reading size").toBeCloseTo(1, 3);
  // What the label draws: its own box is the strip across the whole folder, which no frame holds.
  const label = `.local-directory-label[data-directory="${HISTORY}"] .local-directory-caption`;
  expect(inside(await boxOf(page, label), frame), `the folder's label ${JSON.stringify(await boxOf(page, label))} inside ${JSON.stringify(frame)}`).toBe(true);
  // Its first row: the cards it holds directly that stand highest below its label.
  const firstRow = await page.evaluate(selector => {
    const head = document.querySelector(selector)!, folder = head.closest(".local-directory-band")!, top = head.getBoundingClientRect().top;
    const held = [...folder.querySelectorAll<HTMLElement>(".node-card, .local-directory-closed")]
      .filter(element => element.parentElement?.closest(".local-directory-band") === folder)
      .map(element => element.getBoundingClientRect()).filter(box => box.top >= top);
    const highest = Math.min(...held.map(box => box.top));
    return held.filter(box => box.top <= highest + 8).map(box => ({ left: box.left, top: box.top, right: box.right, bottom: box.bottom }));
  }, label);
  expect(firstRow.length, "the folder holds cards under its label").toBeGreaterThan(0);
  for (const box of firstRow) expect(box.top, "the first row's top in view").toBeLessThan(frame.bottom);
  expect(firstRow.some(box => inside(box, frame) || (box.left < frame.right && box.top >= frame.top && box.top < frame.bottom)), "a card of the first row in view").toBe(true);
  await context.close();
});
