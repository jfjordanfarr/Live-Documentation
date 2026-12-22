import { expect, test, type Browser, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { ArrivalFraming, CameraFraming, StepFraming } from "../../packages/explorer/src/client/types";
import { ARRIVAL_FLOOR_RATIO, ARRIVAL_REST_S } from "../../packages/explorer/src/client/views/localView/camera-intent";
import { framePadding } from "../../packages/explorer/src/client/views/localView/layout-measure";
import { linkCode, rowAddress } from "./link-state";
import { choose } from "./search-bar";
import { parkPointer } from "./shell-nav";
import { askEveryCard, AT_READING_SIZE, EVERY_CARD, EVERY_CONNECTION, loadGraph, localMapSettled, panIntoView, showEveryConnection } from "./still-picture";

/**
 * The 2D camera follows the intent a gesture declares (2026-11-19). A step from inside the map keeps the camera's scale
 * and brings what it brought into view: the owner, on the cells, "I might wish the camera followed the newly-opened one
 * though, as I quickly lose it." A fresh subject is framed by Tuning's Arrival: at reading size and then eased back to
 * the neighbours, for a reader who must first see that the deepest level of detail exists, its look changed at rest
 * after the ease, the default since 2026-11-22 (the owner, of the three forms: "Reading, Then Neighbours, Look After");
 * the same with the look changed where the zoom crosses its edge, or before the ease; at reading size, the default until
 * then; or on the neighbours at once. The pull-back waits on the person (Arrival Waits and Arrival Rest; the owner the
 * same day: "ensure a minimum of N seconds of reading view size time, then permit immediate zoom-out when pointer exits
 * node"). Read on this repository's `pathfind.ts`, the owner's picture, and the estate's `PaymentsContext.cs`, whose
 * neighbours all fit. A case whose subject is a step, the following camera or the cut counted, and not the arrival,
 * arrives at reading size and says so (`AT_READING_SIZE`, still-picture.ts).
 *
 * Every case asks for every connected file a card (`EVERY_CARD`): the owner's picture of `pathfind.ts` is nineteen
 * connected files, which Pin That Many Use folds since its N became sixteen (2026-12-04), its history folder then closed
 * and counted rather than drawn with its cells; the cases are about how the camera frames that picture.
 */
test.beforeEach(async ({ page }) => { await askEveryCard(page); });

const SUBJECT = "packages/engine/src/live-docs/pathfind.ts";
const HISTORY = "packages/engine/src/live-docs/history";
const ESTATE = "/samples/estate/";
const PAYMENTS = "PaymentService/Data/PaymentsContext.cs";

interface Box { left: number; top: number; right: number; bottom: number }

/** A fresh visitor at an address, with Tuning's Arrival chosen or left to its default, and the continuing search off. */
async function visit(browser: Browser, address: string, arrival?: ArrivalFraming, reducedMotion: "reduce" | "no-preference" = "no-preference") {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...EVERY_CARD, searchStarts: 0, ...(arrival ? { arrival } : {}) } } })
  });
  const page = await context.newPage();
  await page.goto(address);
  await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
  return { context, page };
}

/** Waits for the map's rest: the camera's own moves, an arrival's hold and ease among them, and the picture's. */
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

/** The camera's scale and whether it is currently moving. */
const cameraOf = (page: Page) => page.evaluate(() => ({
  k: new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")!).transform).a,
  moving: document.querySelector<HTMLElement>("#map-container")!.dataset.camera === "moving"
}));

/** The arrival phase reported on `#map-container`, or `null` once the arrival ends. */
const arrivalOf = (page: Page): Promise<string | null> => page.evaluate(
  () => document.querySelector<HTMLElement>("#map-container")?.dataset.arrival ?? null
);

/** The first logged frame after `after` whose camera scale drops below `k`. */
async function firstBelow(page: Page, k: number, after: number): Promise<number | null> {
  const log = await frameLog(page);
  return log.find(frame => frame.t >= after && frame.k < k - 1e-6)?.t ?? null;
}

const card = (id: string): string => `#map-container .node-card[data-id="${id}"]`;

/** Open history's bundled hidden-file cluster picker and return its file rows. */
async function openHistoryFiles(page: Page) {
  const trigger = page.locator(`.local-directory-label[data-directory="${HISTORY}"] .local-directory-field .local-directory-cells-trigger:not([hidden])`).first();
  await expect(trigger).toBeVisible();
  const following = (await follow(page).count()) > 0 && await follow(page).getAttribute("aria-pressed") === "true";
  if (following) {
    // Keyboard activation keeps Follow pins active even when the repository's growth shifts history's handle above the frame.
    await trigger.focus();
    await page.keyboard.press("Enter");
  } else {
    await panIntoView(page, trigger);
    await trigger.click();
  }
  const picker = page.locator(`.local-cells-picker[data-directory="${HISTORY}"]`);
  await expect(picker).toBeVisible();
  return picker.locator(".local-cells-picker__item--file");
}

test("a cell's press brings its new card wholly into view at the same scale under Least Pan, or its top where it is taller than the view, and marks it", async ({ browser }) => {
  test.setTimeout(120_000);
  // The owner's case: the reading look at pathfind.ts, a file under live-docs/history picked from its bundled cell cluster.
  // Its first file's card was placed past the view's right edge; its sixteenth file's card is taller than the view at this scale.
  for (const index of [0, 15]) {
    // Least Pan is the subject here, taken from reading size as the owner took it: the arrival is held there.
    const { context, page } = await visitStep(browser, "least");
    const item = (await openHistoryFiles(page)).nth(index);
    const path = (await item.getAttribute("data-path"))!;
    const before = await cameraOf(page);
    await item.click();
    // The newcomer's outline is drawn emphasised for about a second once the picture has settled.
    await expect(page.locator(`${card(path)}.local-step-mark`)).toHaveCount(1, { timeout: 10_000 });
    await still(page);
    await expect(page.locator(`${card(path)}.local-step-mark`)).toHaveCount(0);
    const after = await cameraOf(page);
    expect(after.k, "a step keeps the camera's scale").toBeCloseTo(before.k, 6);
    const frame = await frameOf(page), drawn = (await boxOf(page, card(path)))!, title = (await boxOf(page, `${card(path)} .node-title`))!;
    if (drawn.bottom - drawn.top <= frame.bottom - frame.top) {
      expect(inside(drawn, frame), `${path}'s card ${JSON.stringify(drawn)} wholly inside ${JSON.stringify(frame)}`).toBe(true);
    } else {
      expect(inside(title, frame), `${path}'s name row ${JSON.stringify(title)} inside ${JSON.stringify(frame)}`).toBe(true);
      expect(drawn.top, `${path}'s card entered at its top`).toBeGreaterThanOrEqual(frame.top - 1);
      expect(drawn.top, `${path}'s card entered at its top`).toBeLessThan(frame.top + 80);
    }
    await context.close();
  }
});

test("Reading Size, the default until 2026-11-22, rests on the subject's card at reading size and stays there", async ({ browser }) => {
  const { context, page } = await visit(browser, `/?view=local&node=${encodeURIComponent(SUBJECT)}`, "reading");
  await still(page);
  const rest = await cameraOf(page);
  expect(rest.k, "arrived at reading scale").toBeGreaterThanOrEqual(0.95);
  await expect(page.locator("#tuning-arrival")).toHaveValue("reading");
  // Longer than any rest and ease: nothing eases back.
  await page.waitForTimeout(ARRIVAL_REST_S * 1000 + 1600);
  expect(await cameraOf(page)).toEqual(rest);
  await context.close();
});

test("Reading, Then Neighbours rests at reading size, then ends with every card one connection from PaymentsContext.cs in view", async ({ browser }) => {
  test.setTimeout(90_000);
  const reading = await visit(browser, `${ESTATE}?view=local&node=${encodeURIComponent(PAYMENTS)}`, "reading");
  await still(reading.page);
  const readingK = (await cameraOf(reading.page)).k;
  await reading.context.close();
  const { context, page } = await visit(browser, `${ESTATE}?view=local&node=${encodeURIComponent(PAYMENTS)}`, "then-neighbours");
  // It arrives as the default does, at reading size, and says that the camera is busy while it holds there.
  await expect.poll(async () => { const camera = await cameraOf(page); return camera.moving && Math.abs(camera.k - readingK) < 1e-3; },
    { timeout: 5_000, intervals: [20] }).toBe(true);
  await still(page);
  const end = await cameraOf(page);
  expect(end.k).toBeLessThan(readingK);
  expect(end.k).toBeGreaterThanOrEqual(readingK * ARRIVAL_FLOOR_RATIO - 1e-6);
  const graph = await loadGraph(page, ESTATE);
  const id = (end: string | { id: string }): string => typeof end === "string" ? end : end.id;
  const neighbours = new Set(graph.links.flatMap(link => id(link.source) === PAYMENTS ? [id(link.target)] : id(link.target) === PAYMENTS ? [id(link.source)] : [])
    .filter(neighbour => neighbour !== PAYMENTS));
  expect(neighbours.size, "PaymentsContext.cs's neighbours").toBeGreaterThan(3);
  const frame = await frameOf(page);
  for (const neighbour of [PAYMENTS, ...neighbours]) {
    const drawn = await boxOf(page, card(neighbour));
    expect(drawn, `${neighbour} drawn`).not.toBeNull();
    expect(inside(drawn!, frame), `${neighbour} ${JSON.stringify(drawn)} wholly inside ${JSON.stringify(frame)}`).toBe(true);
  }
  await context.close();
});

test("Reading, Then Neighbours on pathfind.ts stops where names still read and centres the subject, its far neighbours cut", async ({ browser }) => {
  test.setTimeout(90_000);
  const { context, page } = await visit(browser, `/?view=local&node=${encodeURIComponent(SUBJECT)}`, "then-neighbours");
  await expect.poll(async () => (await cameraOf(page)).k, { timeout: 5_000, intervals: [20] }).toBeGreaterThanOrEqual(0.95);
  const readingK = (await cameraOf(page)).k;
  await still(page);
  const end = await cameraOf(page);
  expect(end.k, "pulled back from reading scale to neighbours").toBeCloseTo(readingK * ARRIVAL_FLOOR_RATIO, 6);
  const frame = await frameOf(page), subject = (await boxOf(page, card(SUBJECT)))!;
  const padding = framePadding({ width: frame.right - frame.left, height: frame.bottom - frame.top });
  const contentBounds = await page.evaluate(() => {
    const rects = [...document.querySelectorAll<HTMLElement>("#map-container .node-card, #map-container .local-directory-closed, #map-container .local-directory-band")]
      .map(el => el.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
    return { left: Math.min(...rects.map(r => r.left)), right: Math.max(...rects.map(r => r.right)) };
  });
  // Across, the subject stays inside the frame; per-axis arrival framing (2026-11-24) centres the neighbourhood when it
  // fits across, and when it overflows across either centres the subject or clamps the overflowing neighbourhood to the
  // frame's padding so it never leaves dead void on one side while cutting neighbours on the other.
  expect(subject.left >= frame.left && subject.right <= frame.right, "the subject is horizontally inside the frame").toBe(true);
  const frameMidX = (frame.left + frame.right) / 2;
  const contentFitsAcross = contentBounds.right - contentBounds.left <= (frame.right - frame.left) - 2 * padding.horizontal + 2;
  if (contentFitsAcross) {
    expect((contentBounds.left + contentBounds.right) / 2, "fitting neighbourhood centred across").toBeCloseTo(frameMidX, 0);
  } else {
    const acrossOffset = Math.abs((subject.left + subject.right) / 2 - frameMidX);
    const clampedAcross = Math.abs(contentBounds.left - (frame.left + padding.horizontal)) <= 2
      || Math.abs(contentBounds.right - (frame.right - padding.horizontal)) <= 2;
    expect(acrossOffset <= 1 || clampedAcross, `across: offset ${acrossOffset.toFixed(1)} px, content [${contentBounds.left.toFixed(1)}, ${contentBounds.right.toFixed(1)}] vs padded frame [${(frame.left + padding.horizontal).toFixed(1)}, ${(frame.right - padding.horizontal).toFixed(1)}]`).toBe(true);
  }
  // Down, it is centred where its name then stands inside the frame's padding; where it
  // would not, the card as tall as the frame less its paddings or taller, the camera has moved by the least that brings
  // the name inside, its top on the padding's edge (2026-11-22: the frame an arrival ends on holds what was asked; until
  // then a tall subject was centred down too, and its name stood above the view). The case first asked only whether the
  // card fits the frame, which says nothing of the band between the frame and its padding: after that day's merge
  // pathfind.ts stood 6 px below the centre, shorter than the frame, and the case as first written failed on it.
  const name = (await boxOf(page, `${card(SUBJECT)} .node-title`))!;
  expect(inside(name, frame), "the subject's name is inside the frame").toBe(true);
  const below = (subject.top + subject.bottom) / 2 - (frame.top + frame.bottom) / 2;
  if (name.top - below >= frame.top + padding.vertical - 0.5) expect(below, "centred down").toBeCloseTo(0, 0);
  else expect(Math.abs(name.top - (frame.top + padding.vertical)), "its name's top on the padding's edge").toBeLessThanOrEqual(1);
  await context.close();
});

test("a symbol chosen in the search still pulls back, and the frame it ends on holds its row", async ({ browser }) => {
  test.setTimeout(120_000);
  // The search bar's case at 952 px found it (2026-11-22): `Neighbours` chosen in `pathfind.ts` beside the heaviest
  // neighbourhood, and after the pull-back the row stood outside the view. Where a row was asked for, the frame holds it.
  const context = await browser.newContext({ viewport: { width: 952, height: 800 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...EVERY_CARD, searchStarts: 0 } } })
  });
  const page = await context.newPage();
  await page.goto(`/?view=local&mode=2d&node=${encodeURIComponent("packages/engine/src/config/liveDocumentationConfig.ts")}`);
  await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
  await still(page);
  await choose(page, "subject", "Neighbours", { file: SUBJECT, symbol: "Neighbours" });
  // The pointer stands on the search's list, off the map: nothing holds the arrival, and it pulls back.
  await expect.poll(async () => (await cameraOf(page)).k, { timeout: 20_000, intervals: [50] }).toBeLessThan(0.9);
  await still(page);
  expect(await arrivalOf(page), "the arrival is over").toBeNull();
  const frame = await frameOf(page);
  const row = await boxOf(page, `${card(SUBJECT)} .symbol-row[data-symbol="Neighbours"] .symbol-label-wrapper`);
  expect(inside(row, frame), `the row asked for ${JSON.stringify(row)} inside the frame ${JSON.stringify(frame)}`).toBe(true);
  await context.close();
});

test("the frame the default arrival ends on holds what was asked: the subject's name, on files taller than the view", async ({ browser }) => {
  test.setTimeout(120_000);
  // The root's rule of 2026-11-22, after the sweep found `branches.ts` and `pathfind.ts` pulled back with their names
  // above the view: where the neighbourhood cannot be shown with what was asked still in the frame, what was asked wins.
  // Each at a window its card outgrows once pulled back: `branches.ts` at the suite's own 1,280 by 720, where the sweep's
  // case pressed it, `pathfind.ts` at 1,280 by 800.
  for (const [file, height] of [["packages/explorer/src/client/views/localView/branches.ts", 720], [SUBJECT, 800]] as const) {
    const context = await browser.newContext({ viewport: { width: 1280, height }, deviceScaleFactor: 1 });
    await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...EVERY_CARD, searchStarts: 0 } } })
    });
    const page = await context.newPage();
    await page.goto(`/?view=local&node=${encodeURIComponent(file)}`);
    await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
    await expect.poll(() => arrivalOf(page), { timeout: 10_000, intervals: [20] }).not.toBeNull();
    await still(page);
    expect(await arrivalOf(page), `${file}: the arrival is over`).toBeNull();
    expect((await cameraOf(page)).k, `${file}: pulled back to neighbours scale`).toBeLessThan(0.9);
    const frame = await frameOf(page);
    const name = await boxOf(page, `${card(file)} .node-title`);
    expect(inside(name, frame), `${file}: its name ${JSON.stringify(name)} inside the frame ${JSON.stringify(frame)}`).toBe(true);
    await context.close();
  }
});

/**
 * Every frame's scale and look from the page's start, read by the page itself (the pull-back's trials of 2026-11-21:
 * where in the motion the look changes is what they change).
 */
interface LoggedFrame { k: number; t: number; arrival: string | null }

async function frameLog(page: Page): Promise<LoggedFrame[]> {
  return page.evaluate(() => (window as unknown as { frameLog: LoggedFrame[] }).frameLog);
}

/** A fresh visitor whose page logs every frame: its scale, its look, its time and what the map says of its arrival. */
async function visitLogged(browser: Browser, address: string, localMap: Record<string, string | number>, reducedMotion: "reduce" | "no-preference" = "no-preference") {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...EVERY_CARD, searchStarts: 0, ...localMap } } })
  });
  await context.addInitScript(() => {
    const log: Array<{ k: number; t: number; arrival: string | null }> = (window as unknown as { frameLog: typeof log }).frameLog = [];
    // The frame, by its own clock, in which the map first said each word of its arrival: the page's frames are stamped
    // with the clock the arrival itself counts by, and a word is read in the frame it is written, by an observer, not a
    // frame later by the log (a late frame once made a rest of 1,500 ms read as 1,439).
    const said: Record<string, number> = (window as unknown as { arrivalSaid: typeof said }).arrivalSaid = {};
    let frame = 0, watched: Element | null = null;
    const watcher = new MutationObserver(() => { const word = (watched as HTMLElement | null)?.dataset.arrival; if (word) said[word] ??= frame; });
    const tick = (now: number): void => {
      frame = now;
      const viewport = document.querySelector<HTMLElement>("#map-viewport"), map = document.querySelector<HTMLElement>("#map-container");
      if (map && map !== watched) { watched = map; watcher.observe(map, { attributes: true, attributeFilter: ["data-arrival"] }); }
      const k = Number((viewport?.style.transform.match(/scale\(([\d.e-]+)\)/) ?? [])[1]);
      if (map && Number.isFinite(k)) log.push({ k, t: performance.now(), arrival: map.dataset.arrival ?? null });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const page = await context.newPage();
  await page.goto(address);
  await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
  return { context, page };
}

test("the default arrival rests at reading size for the rest, then eases smoothly back to neighbours", async ({ browser }) => {
  test.setTimeout(120_000);
  // Nothing chosen: the product's own defaults, with only the continuing search off.
  const { context, page } = await visitLogged(browser, `/?view=local&node=${encodeURIComponent(SUBJECT)}`, {});
  await expect(page.locator("#tuning-arrival")).toHaveValue("then-neighbours");
  await expect(page.locator("#tuning-arrival-waits")).toHaveValue("attended");
  await expect(page.locator("#tuning-arrival-rest")).toHaveValue(String(ARRIVAL_REST_S));
  await expect.poll(() => arrivalOf(page), { timeout: 5_000, intervals: [20] }).not.toBeNull();
  await still(page);
  expect(await arrivalOf(page), "the arrival is over").toBeNull();
  const log = await frameLog(page), start = log[0].k, end = log.at(-1)!;
  expect(end.k).toBeCloseTo(start * ARRIVAL_FLOOR_RATIO, 6);
  // At reading size for at least the rest: from the frame in which the map said it rested, the picture settled, to the
  // frame in which it said it eased, each by the frames' own clock, the one the arrival counts by. No allowance.
  const said = await page.evaluate(() => (window as unknown as { arrivalSaid: Record<string, number> }).arrivalSaid);
  expect(said.resting, "the map said it rested at reading size").toBeDefined();
  expect(said.easing, "and then that it eased").toBeDefined();
  expect(said.easing - said.resting, "the rest at reading size").toBeGreaterThanOrEqual(ARRIVAL_REST_S * 1000);
  // Nobody pointed at the card or focused it: it never waited on anyone, and went when the rest had passed.
  expect(log.some(frame => frame.arrival === "waiting"), "it waited on nobody").toBe(false);
  const moving = log.filter(frame => frame.k < start - 1e-6 && frame.k > end.k + 1e-6);
  expect(moving.length, "the ease draws frames").toBeGreaterThan(2);
  const subject = (await boxOf(page, card(SUBJECT)))!, frame = await frameOf(page);
  const padding = framePadding({ width: frame.right - frame.left, height: frame.bottom - frame.top });
  const contentBounds = await page.evaluate(() => {
    const rects = [...document.querySelectorAll<HTMLElement>("#map-container .node-card, #map-container .local-directory-closed, #map-container .local-directory-band")]
      .map(el => el.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
    return { left: Math.min(...rects.map(r => r.left)), right: Math.max(...rects.map(r => r.right)) };
  });
  expect(subject.left >= frame.left && subject.right <= frame.right, "the subject is horizontally inside the frame").toBe(true);
  const frameMidX = (frame.left + frame.right) / 2;
  const contentFitsAcross = contentBounds.right - contentBounds.left <= (frame.right - frame.left) - 2 * padding.horizontal + 2;
  if (contentFitsAcross) {
    expect((contentBounds.left + contentBounds.right) / 2, "fitting neighbourhood centred across").toBeCloseTo(frameMidX, 0);
  } else {
    const acrossOffset = Math.abs((subject.left + subject.right) / 2 - frameMidX);
    const clampedAcross = Math.abs(contentBounds.left - (frame.left + padding.horizontal)) <= 2
      || Math.abs(contentBounds.right - (frame.right - padding.horizontal)) <= 2;
    expect(acrossOffset <= 1 || clampedAcross, `across: offset ${acrossOffset.toFixed(1)} px, content [${contentBounds.left.toFixed(1)}, ${contentBounds.right.toFixed(1)}] vs padded frame [${(frame.left + padding.horizontal).toFixed(1)}, ${(frame.right - padding.horizontal).toFixed(1)}]`).toBe(true);
  }
  await context.close();
});

test("the default arrival waits on the subject and a neighbour’s pin at reading size, then eases back as soon as the pointer leaves", async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await visitLogged(browser, `${ESTATE}?view=local&node=${encodeURIComponent(PAYMENTS)}`, {});
  await expect.poll(() => arrivalOf(page), { timeout: 5_000, intervals: [20] }).toBe("resting");
  const name = (await page.locator(`${card(PAYMENTS)} .local-file-name`).boundingBox())!;
  await page.mouse.move(name.x + name.width / 2, name.y + name.height / 2, { steps: 4 });
  // Past its rest it waits on the reader, and says so: the camera does not move, and whoever waits for rest has it.
  await expect.poll(() => arrivalOf(page), { timeout: 10_000, intervals: [50] }).toBe("waiting");
  expect((await cameraOf(page)).moving, "waiting on the reader, the camera is at rest").toBe(false);
  // Reading size, read once the camera's own move to it has ended.
  const readingK = (await cameraOf(page)).k;
  // Twice the rest more, the pointer still on the card: nothing has moved.
  await page.waitForTimeout(ARRIVAL_REST_S * 2000);
  expect(await arrivalOf(page)).toBe("waiting");
  expect((await cameraOf(page)).k, "still at reading size").toBeCloseTo(readingK, 6);
  // Even before pullback, a neighbour's pin in view is a target the reader can aim for.
  const neighbour = page.getByRole("button", { name: "Pin Payment.cs", exact: true });
  const at = (await neighbour.boundingBox())!;
  expect(await neighbour.evaluate(pin => {
    const box = pin.getBoundingClientRect();
    return pin.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  }), "the pin is visible before aiming").toBe(true);
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.waitForTimeout(300);
  expect(await neighbour.evaluate(name => name.matches(":hover"))).toBe(true);
  expect(await neighbour.boundingBox()).toEqual(at);
  // The pointer leaves the map for the top bar. The ease begins at once, with no second rest.
  const left = await page.evaluate(() => performance.now());
  await parkPointer(page, 4);
  await expect.poll(() => firstBelow(page, readingK, left), { timeout: 5_000, intervals: [20] }).not.toBeNull();
  const began = (await firstBelow(page, readingK, left))!;
  expect(began - left, "the pull-back begins as soon as the pointer is off the card").toBeLessThan(500);
  await still(page);
  expect((await cameraOf(page)).k).toBeLessThan(readingK);
  expect(await arrivalOf(page)).toBeNull();
  await context.close();
});

test("the default arrival waits through Tab on the subject and its neighbour, then eases back when focus leaves the cards", async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await visitLogged(browser, `${ESTATE}?view=local&node=${encodeURIComponent(PAYMENTS)}`, {});
  await expect.poll(() => arrivalOf(page), { timeout: 5_000, intervals: [20] }).toBe("resting");
  // The focus comes to the card's name as a keyboard brings it: no pointer has been used on this page.
  await page.locator(`${card(PAYMENTS)} .local-file-name`).focus();
  const inCard = () => page.evaluate(id => !!document.activeElement?.closest(`.node-card[data-id="${CSS.escape(id)}"]`), PAYMENTS);
  expect(await page.evaluate(() => document.activeElement?.matches(":focus-visible")), "the focus is a keyboard's").toBe(true);
  await expect.poll(() => arrivalOf(page), { timeout: 10_000, intervals: [50] }).toBe("waiting");
  // Reading size, read once the camera's own move to it has ended.
  const readingK = (await cameraOf(page)).k;
  await page.waitForTimeout(ARRIVAL_REST_S * 1000);
  expect((await cameraOf(page)).k, "still at reading size").toBeCloseTo(readingK, 6);
  // A key that only moves the focus is no act on the picture: on to the card's next control, the arrival still waits.
  await page.keyboard.press("Tab");
  expect(await inCard(), "the next stop is in the same card").toBe(true);
  await page.waitForTimeout(300);
  expect(await arrivalOf(page), "a Tab inside the card neither ends the arrival nor lets it go").toBe("waiting");
  // Back out of the subject. Shift+Tab lands on the neighbouring Payment.cs card's connections button.
  for (let presses = 0; presses < 6 && await inCard(); presses += 1) await page.keyboard.press("Shift+Tab");
  expect(await inCard(), "the focus left the card").toBe(false);
  const neighbour = page.locator(card("PaymentService/Data/Payment.cs")).getByRole("button", { name: "+1 connection outside this view" });
  await expect(neighbour).toBeFocused();
  const at = await neighbour.boundingBox();
  await page.waitForTimeout(300);
  await expect(neighbour).toBeFocused();
  expect(await neighbour.boundingBox()).toEqual(at);
  expect(await arrivalOf(page)).toBe("waiting");
  const left = await page.evaluate(() => performance.now());
  await page.locator("#view-map").focus();
  await expect.poll(() => firstBelow(page, readingK, left), { timeout: 5_000, intervals: [20] }).not.toBeNull();
  expect((await firstBelow(page, readingK, left))! - left).toBeLessThan(500);
  await still(page);
  expect((await cameraOf(page)).k).toBeLessThan(readingK);
  await context.close();
});

test("a person who moves the camera while the default arrival waits has taken it: no pull-back follows when the pointer leaves the card", async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await visitLogged(browser, `${ESTATE}?view=local&node=${encodeURIComponent(PAYMENTS)}`, {});
  await expect.poll(() => arrivalOf(page), { timeout: 5_000, intervals: [20] }).toBe("resting");
  const name = (await page.locator(`${card(PAYMENTS)} .local-file-name`).boundingBox())!;
  await page.mouse.move(name.x + name.width / 2, name.y + name.height / 2, { steps: 4 });
  await expect.poll(() => arrivalOf(page), { timeout: 10_000, intervals: [50] }).toBe("waiting");
  // Their own camera move, a turn of the wheel on the card.
  await page.mouse.wheel(0, 120);
  await still(page);
  expect(await arrivalOf(page), "the arrival ended where it stood").toBeNull();
  const taken = await cameraOf(page);
  await parkPointer(page, 4);
  // Longer than any rest and ease: the picture is theirs and stays where they put it.
  await page.waitForTimeout(ARRIVAL_REST_S * 1000 + 1600);
  expect(await cameraOf(page)).toEqual(taken);
  await context.close();
});

test("where the person prefers reduced motion, the default arrival is on the neighbours at once, with no rest and no ease", async ({ browser }) => {
  test.setTimeout(90_000);
  const reduced = await visitLogged(browser, `${ESTATE}?view=local&node=${encodeURIComponent(PAYMENTS)}`, {}, "reduce");
  await still(reduced.page);
  const log = await frameLog(reduced.page), first = await cameraOf(reduced.page);
  await reduced.context.close();
  const neighbours = await visit(browser, `${ESTATE}?view=local&node=${encodeURIComponent(PAYMENTS)}`, "neighbours");
  await still(neighbours.page);
  const end = await cameraOf(neighbours.page);
  await neighbours.context.close();
  expect(first.k, "the neighbours' frame").toBeCloseTo(end.k, 6);
  expect(log.some(frame => frame.arrival !== null), "no arrival rested, waited or eased").toBe(false);
});

test("Arrival Waits, Never and the trial of 2026-11-21: never, the pull-back goes while the pointer rests on the card; in the trial, a pointer brought to the card holds the rest until it leaves", async ({ browser }) => {
  test.setTimeout(120_000);
  for (const arrivalWaits of ["never", "pointed"] as const) {
    const { context, page } = await visitLogged(browser, `/?view=local&node=${encodeURIComponent(SUBJECT)}`, { arrival: "then-neighbours", arrivalWaits });
    await expect.poll(async () => { const camera = await cameraOf(page); return camera.moving && camera.k >= 0.95; }, { timeout: 5_000, intervals: [20] }).toBe(true);
    const readingK = (await cameraOf(page)).k;
    const name = (await page.locator(`${card(SUBJECT)} .local-file-name`).boundingBox())!;
    await page.mouse.move(name.x + name.width / 2, name.y + name.height / 2, { steps: 4 });
    // The trial holds only a pointer that reaches the card before the rest is over: this case races the rest, and on a
    // loaded machine it has lost (2026-11-22, at a rest of 0.75 s and a load near 30, the picture pulled back; on a
    // calmer lane the pointer reached the card 70 to 180 ms after the picture settled, and it held). So the case says
    // which it was: the pointer is on the card while the map still says it settles or rests.
    if (arrivalWaits === "pointed") expect(["settling", "resting"], "the pointer reached the card before the rest was over").toContain(await arrivalOf(page));
    // Three seconds when the rest was 0.9 s, fixed, as this case was written; longer by what the rest is longer since.
    await page.waitForTimeout(3000 + ARRIVAL_REST_S * 1000 - 900);
    const held = (await cameraOf(page)).k;
    if (arrivalWaits === "never") expect(held, "never: pulled back while the pointer rests on the card").toBeLessThan(readingK * 0.9);
    else {
      expect(held, "while pointed at: still at reading size").toBeCloseTo(readingK, 6);
      await parkPointer(page, 4);
      await expect.poll(async () => (await cameraOf(page)).k, { timeout: 10_000 }).toBeLessThan(readingK * 0.9);
    }
    await context.close();
  }
});

test("the person's input during the rest ends the arrival where it stands, under the default and under Reading, Then Neighbours", async ({ browser }) => {
  test.setTimeout(90_000);
  for (const arrival of [undefined, "then-neighbours"] as const) {
    const { context, page } = await visit(browser, `/?view=local&node=${encodeURIComponent(SUBJECT)}`, arrival);
    await expect.poll(async () => { const camera = await cameraOf(page); return camera.moving && camera.k >= 0.95; }, { timeout: 5_000, intervals: [20] }).toBe(true);
    const frame = await frameOf(page);
    await page.mouse.move((frame.left + frame.right) / 2, (frame.top + frame.bottom) / 2);
    await page.mouse.wheel(0, 1);
    await still(page);
    // The arrival is over, not held: the pointer stands on the card here, and under the default a held arrival would
    // keep the camera as still as an ended one does (seen 2026-11-22: without this line the case passed on a build
    // whose inputs ended nothing).
    expect(await arrivalOf(page), "the arrival ended where it stood").toBeNull();
    const at = await cameraOf(page);
    // Longer than any rest and ease.
    await page.waitForTimeout(ARRIVAL_REST_S * 1000 + 1600);
    const later = await cameraOf(page);
    expect(later, arrival ?? "the default").toEqual(at);
    expect(later.k, "the camera never eased back to the neighbours").toBeGreaterThanOrEqual(0.9);
    await context.close();
  }
});

test("where the person prefers reduced motion, Reading, Then Neighbours arrives on the neighbours at once, as Neighbours does", async ({ browser }) => {
  const reduced = await visit(browser, `${ESTATE}?view=local&node=${encodeURIComponent(PAYMENTS)}`, "then-neighbours", "reduce");
  await localMapSettled(reduced.page);
  const first = await cameraOf(reduced.page);
  await reduced.context.close();
  const neighbours = await visit(browser, `${ESTATE}?view=local&node=${encodeURIComponent(PAYMENTS)}`, "neighbours");
  await still(neighbours.page);
  const end = await cameraOf(neighbours.page);
  await neighbours.context.close();
  expect(first.k, "pulled back to neighbours scale").toBeLessThan(0.9);
  expect(first.k).toBeCloseTo(end.k, 6);
});

test("a link carries Arrival: a fresh browser opens the link's choice", async ({ browser }) => {
  const link = `${ESTATE}?s=${linkCode({ subject: PAYMENTS, held: [PAYMENTS], settings: { localMap: { arrival: "neighbours" } } })}`;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(link);
  await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
  await still(page);
  expect((await cameraOf(page)).k, "arrived on neighbours").toBeLessThan(0.9);
  await expect(page.locator("#tuning-arrival")).toHaveValue("neighbours");
  await context.close();
});

/**
 * The camera that follows the pins (Tuning → 2D Layout → Framing, Follows Pins; a trial of 2026-11-19 for the owner's
 * eye). The owner, Turn 37 of the November 18 record: "follow the sucker for a bit if the user hasn't provided input to
 * navigate", "try to frame every pinned thing as best you can with bias towards most recent items", and of two pinned
 * symbols, "having the camera really zoom in to care only about those two symbols". Each case reads the lever both ways:
 * By Hand is today's camera, and the case's promise fails there.
 */
const ROW = "PaymentService/Data/PostPaymentRow.cs";

/** A fresh visitor at an address with Tuning's Framing chosen, the continuing search off, once the map is still. */
async function visitFraming(browser: Browser, address: string, framing: CameraFraming) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...EVERY_CARD, ...AT_READING_SIZE, searchStarts: 0, step: "least", framing } } })
  });
  const page = await context.newPage();
  await page.goto(address);
  await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
  await still(page);
  return { context, page };
}

const link = (base: string, held: string[], selected: string) =>
  `${base}?s=${linkCode({ subject: selected, held })}`;

const scaleOf = (page: Page): Promise<number> => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")!).transform).a);

const row = (id: string, symbol: string): string => `${card(id)} .symbol-row[data-symbol="${symbol}"]`;
const follow = (page: Page) => page.locator(".perspective-controls button[aria-label='Follow pins']");

/**
 * The first of `history`'s hidden files whose card, once pinned, cannot be framed with the subject's name at the scale the
 * following camera may hold: found by measure on the picture as it is today, by hand, one fresh visit a file. The box
 * that holds the subject's name line and the new card, in the map's own units, against the whole frame at the floor
 * (the arrival's, a twentieth under it, so that no padding decides it). This repository's own map moves under these
 * cases: until 2026-11-22 the first cell was far enough, and that day `history` gained a file that sorts first and
 * lands near enough to be framed beside `pathfind.ts`, so the cases that pressed "the first cell" lost their premise.
 */
let farCell: Promise<number> | undefined;
const farCellIndex = (browser: Browser): Promise<number> => farCell ??= (async () => {
  const address = `/?view=local&node=${encodeURIComponent(SUBJECT)}`;
  const { context, page } = await visitFraming(browser, address, "hand");
  try {
    for (let index = 0; index < 8; index += 1) {
      if (index > 0) {
        await page.goto(address);
        await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
        await still(page);
      }
      const readingK = await scaleOf(page), target = (await openHistoryFiles(page)).nth(index);
      const path = (await target.getAttribute("data-path"))!;
      await target.click();
      await expect(page.locator(card(path))).toHaveCount(1);
      await still(page);
      const k = await scaleOf(page), frame = await frameOf(page);
      const name = (await boxOf(page, `${card(SUBJECT)} .node-title`))!, drawn = (await boxOf(page, card(path)))!;
      const across = (Math.max(name.right, drawn.right) - Math.min(name.left, drawn.left)) / k, down = (Math.max(name.bottom, drawn.bottom) - Math.min(name.top, drawn.top)) / k;
      if (Math.min((frame.right - frame.left) / across, (frame.bottom - frame.top) / down) < readingK * ARRIVAL_FLOOR_RATIO * 0.95) return index;
    }
    throw new Error("none of history's first eight files lands too far from pathfind.ts to be framed with it");
  } finally {
    await context.close();
  }
})();

test("following, the owner's two pinned symbols are framed with their cards' names; by hand they are not", async ({ browser }) => {
  test.setTimeout(90_000);
  const pins = [rowAddress(ROW, "PostPaymentRow"), rowAddress(PAYMENTS, "PostPayment")];
  const seen: Record<string, boolean> = {};
  for (const framing of ["hand", "follows"] as const) {
    const { context, page } = await visitFraming(browser, link(ESTATE, pins, PAYMENTS), framing);
    const frame = await frameOf(page);
    const parts = [row(ROW, "PostPaymentRow"), `${card(ROW)} .node-title`, row(PAYMENTS, "PostPayment"), `${card(PAYMENTS)} .node-title`];
    const boxes = await Promise.all(parts.map(part => boxOf(page, part)));
    seen[framing] = boxes.every(box => inside(box, frame));
    if (framing === "follows") expect(seen[framing], `${JSON.stringify(boxes)} inside ${JSON.stringify(frame)}`).toBe(true);
    await context.close();
  }
  expect(seen.hand, "by hand, the arrival frames the subject's card alone").toBe(false);
});

// Both far-cell tests share the memoized `farCellIndex` lookup, so keep them together on one worker.
test.describe("far cell framing", () => {
  test.describe.configure({ mode: "default" });

  test("following, a cell's press far from the subject frames the new card and says the subject is left out; by hand it pans at its scale and says nothing", async ({ browser }) => {
    test.setTimeout(120_000);
    // The owner's case: a history file whose card lands farther from pathfind.ts's name than the floor can hold beside it
    // in a 900 px window (about 2,700 map px below it, when this was written, for the first file), so the newest is framed
    // alone and the subject said left out. Which file that is today is found by measure (farCellIndex). After the hold
    // of the pressed handle the rest of the move is under a frame's diagonal at this size, so it eases flat; at 390 px it
    // takes the smooth zoom's path (the evidence's README), which camera-intent.test.ts holds to its shape.
    const far = await farCellIndex(browser);
    for (const framing of ["hand", "follows"] as const) {
      const { context, page } = await visitFraming(browser, `/?view=local&node=${encodeURIComponent(SUBJECT)}`, framing);
      const before = await scaleOf(page);
      const target = (await openHistoryFiles(page)).nth(far);
      const path = (await target.getAttribute("data-path"))!;
      await target.click();
      await expect(page.locator(card(path))).toHaveCount(1);
      await still(page);
      const frame = await frameOf(page), map = page.locator("#map-container");
      expect(inside(await boxOf(page, `${card(path)} .node-title`), frame), "the new card's name in view").toBe(true);
      if (framing === "follows") {
        await expect(map).toHaveAttribute("data-framing-path", /^(smooth|flat)$/);
        expect((await map.getAttribute("data-framing-left-out"))?.split(" ")).toContain(SUBJECT);
      } else {
        expect(await scaleOf(page), "a step keeps the camera's scale").toBeCloseTo(before, 6);
        expect(await map.getAttribute("data-framing-path"), "by hand there is no following path").toBeNull();
      }
      await context.close();
    }
  });

  test("the person's wheel takes the camera: a new pin then only pans at the same scale, and Fit gives the following back", async ({ browser }) => {
    test.setTimeout(120_000);
    const far = await farCellIndex(browser);
    const { context, page } = await visitFraming(browser, `/?view=local&node=${encodeURIComponent(SUBJECT)}`, "follows");
    await expect(follow(page)).toHaveAttribute("aria-pressed", "true");
    const frame = await frameOf(page), map = page.locator("#map-container");
    await page.mouse.move((frame.left + frame.right) / 2, (frame.top + frame.bottom) / 2);
    await page.mouse.wheel(0, 200);
    await still(page);
    await expect(follow(page)).toHaveAttribute("aria-pressed", "false");
    const before = await scaleOf(page);
    // A file too far to be framed with the subject, found by measure: Fit then says the subject is left out.
    const target = (await openHistoryFiles(page)).nth(far);
    const path = (await target.getAttribute("data-path"))!;
    await target.click();
    await expect(page.locator(card(path))).toHaveCount(1);
    await still(page);
    expect(await scaleOf(page), "the person's frame keeps its scale").toBeCloseTo(before, 6);
    expect(await map.getAttribute("data-framing-left-out"), "nothing is said left out while the person holds the camera").toBeNull();
    await follow(page).click();
    await expect(follow(page)).toHaveAttribute("aria-pressed", "true");
    await still(page);
    expect(inside(await boxOf(page, `${card(path)} .node-title`), await frameOf(page)), "Fit frames the newest pin again").toBe(true);
    expect((await map.getAttribute("data-framing-left-out"))?.split(" ")).toContain(SUBJECT);
    await context.close();
  });
});

/**
 * Two pins that fit together, on the estate, a sample that does not grow (2026-11-29). Until then the case pinned this
 * repository's `graph.ts` and `pathfind.ts`, and the day the repository gained two files that use `graph.ts` the two no
 * longer fitted: the page left the oldest out of the frame, as the next case says it must, and this case's premise, not
 * the product, was broken (root's guard of 2026-11-23: a case that asserts an arrangement belongs on a sample that does
 * not grow). The estate's contract and the service that implements it are pinned whole: measured that day, they do not
 * fit together at reading size, so following frames them below it (about 0.76 against reading size's 1.45), and by hand
 * the arrival frames the subject alone. A pair that fits at reading size (`PostPaymentRow.cs` with `PaymentsContext.cs`)
 * would not do: following then zooms in to reading size during the arrival, which is no rearrangement of the search's.
 */
test("following, the continuing search's rearrangement never zooms in and keeps both pins' names in view; by hand it does not hold them", async ({ browser }) => {
  test.setTimeout(120_000);
  const subject = "PaymentService/PaymentService.cs";
  const pins = ["Contracts/IPaymentService.cs", subject];
  for (const framing of ["hand", "follows"] as const) {
    // 1180 px wide: the map's own width when this case was written, beside the sidebar in a 1440 px window. The map
    // now takes the whole window (2026-12-16), and at 1440 the two pins fit together at reading size, which the case
    // needs them not to.
    const context = await browser.newContext({ viewport: { width: 1180, height: 900 }, deviceScaleFactor: 1 });
    await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...EVERY_CARD, ...AT_READING_SIZE, searchStarts: 6, framing } } })
    });
    const page = await context.newPage();
    await page.goto(link(ESTATE, pins, subject));
    await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
    const first = await scaleOf(page);
    await still(page);
    const frame = await frameOf(page);
    const names = [inside(await boxOf(page, `${card(pins[0])} .node-title`), frame), inside(await boxOf(page, `${card(subject)} .node-title`), frame)];
    if (framing === "follows") {
      expect(await scaleOf(page), "the search's re-frame never zooms in").toBeLessThanOrEqual(first + 1e-6);
      expect(names, "both pins' names held").toEqual([true, true]);
    } else expect(names.every(Boolean), "by hand the arrival frames the subject alone").toBe(false);
    await context.close();
  }
});

// At six workers this five-pin layout exceeded the 30 s settling limit. Both framing modes finished in 33 s alone.
test("following, pins that cannot all be framed leave the oldest out, always frame the newest, and the tray says so", { tag: "@alone" }, async ({ browser }) => {
  test.setTimeout(90_000);
  const files = ["packages/engine/src/live-docs/graph.ts", "scripts/live-documentation/visualize-static.ts", "packages/explorer/src/client/index.ts",
    "packages/engine/src/live-docs/history/sequence.ts", SUBJECT];
  const pins = files;
  for (const framing of ["hand", "follows"] as const) {
    const { context, page } = await visitFraming(browser, link("/", pins, SUBJECT), framing);
    const leftOut = await page.locator("#map-container").getAttribute("data-framing-left-out");
    if (framing === "hand") expect(leftOut, "by hand nothing is framed for the pins").toBeNull();
    else {
      expect(leftOut?.split(" ")[0], "the oldest pin is the first left out").toBe(files[0]);
      expect(leftOut?.split(" "), "the newest is never left out").not.toContain(SUBJECT);
      const frame = await frameOf(page);
      expect(inside(await boxOf(page, `${card(SUBJECT)} .node-title`), frame)).toBe(true);
    }
    // The pin tray says which pins are outside the frame, in its quiet words and in the row's name.
    await page.locator(".pin-tray-toggle").click();
    const oldest = page.locator(`.pin-tray-row[data-held="${files[0]}"] .pin-tray-subject`);
    if (framing === "follows") await expect(oldest).toHaveAttribute("aria-label", /outside the frame$/);
    else await expect(oldest).not.toHaveAttribute("aria-label", /outside the frame/);
    await context.close();
  }
});

/**
 * What a step frames (Tuning → 2D Layout → Step; a trial of 2026-11-21, the root's brief after blind testers answered
 * from a cut-off view). Opening `live-docs/history` from pathfind.ts at reading size, a directory too large to stand
 * whole at that scale. Least Pan, the default, is the case above; these are the trial's other camera values.
 */
async function visitStep(browser: Browser, step: StepFraming, connections = false) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...EVERY_CARD, ...AT_READING_SIZE, searchStarts: 0, step } }, ...(connections ? EVERY_CONNECTION : {}) })
  });
  const page = await context.newPage();
  await page.goto(`/?view=local&node=${encodeURIComponent(SUBJECT)}`);
  await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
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
  // Beside the pinned file's answer the folder stands as a grid, its first row wider than the frame: the row begins in view.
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
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...EVERY_CARD, ...AT_READING_SIZE, searchStarts: 0, step: "lines" } }, ...EVERY_CONNECTION })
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
  expect(after).toBeGreaterThanOrEqual(before * ARRIVAL_FLOOR_RATIO * 0.999);
  const frame = await frameOf(page);
  for (const id of ["PaymentService/Data/PostPaymentRow.cs", "PaymentService/Data/Payment.cs", "PaymentService/Data/PaymentsContext.cs", "PaymentService/PaymentService.cs", "PaymentService/App.config"]) {
    expect(inside(await boxOf(page, card(id)), frame), `${id} whole in view`).toBe(true);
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
  await page.goto(`${ESTATE}?s=${linkCode({ subject: PAYMENTS, settings: { localMap: { step: "least" } } })}`);
  await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
  await expect(page.locator("#tuning-step")).toHaveValue("least");
  await context.close();
});

test("a folder chosen in the search stands whole in the frame, not centred on its name with the window's upper half empty", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...EVERY_CARD, ...AT_READING_SIZE, searchStarts: 0 } } })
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
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...EVERY_CARD, ...AT_READING_SIZE, searchStarts: 0 } } })
  });
  const page = await context.newPage();
  await page.goto(`/?view=local&mode=2d&node=${encodeURIComponent(SUBJECT)}`);
  await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
  await still(page);
  await choose(page, "subject", "live-docs/history", { directory: HISTORY });
  await expect(page.locator(band(HISTORY))).toHaveCount(1, { timeout: 15_000 });
  await still(page);
  const frame = await frameOf(page), drawn = (await boxOf(page, band(HISTORY)))!;
  expect(drawn.bottom - drawn.top, "no frame at reading size holds the folder").toBeGreaterThan(frame.bottom - frame.top);
  expect((await cameraOf(page)).k, "at reading size").toBeCloseTo(1, 3);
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

test("default arrival on graph.ts holds the focused card inside the frame even while continuing search runs and clamps away dead left void", async ({ browser }) => {
  test.setTimeout(120_000);
  const graphFile = "packages/engine/src/live-docs/graph.ts";
  // Continuing search stays enabled (fresh visitor default) so any race between search moves and arrival easing shows up.
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  // Every connected file a card and every connection among them, the picture that overflows the frame on the right:
  // folded since 2026-12-04, and with its own connections alone since 2026-12-22, graph.ts's picture fits across and
  // stands centred, with no overflow for the clamp to answer.
  await askEveryCard(page);
  await showEveryConnection(page);
  await page.goto(`/?view=local&node=${encodeURIComponent(graphFile)}`);
  await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 25_000 });
  await expect.poll(() => arrivalOf(page), { timeout: 10_000, intervals: [20] }).not.toBeNull();
  await still(page);
  expect(await arrivalOf(page), "arrival completed").toBeNull();
  const frame = await frameOf(page);
  const subjectBox = (await boxOf(page, card(graphFile)))!;
  const titleBox = (await boxOf(page, `${card(graphFile)} .node-title`))!;
  expect(inside(titleBox, frame), `graph.ts title ${JSON.stringify(titleBox)} inside frame ${JSON.stringify(frame)}`).toBe(true);
  expect(subjectBox.top, "graph.ts card stays below the frame top").toBeGreaterThanOrEqual(frame.top - 1);
  expect(subjectBox.bottom, "graph.ts card fits inside the frame bottom").toBeLessThanOrEqual(frame.bottom + 1);
  // Content overflows horizontally; clamping removes dead left void past the leftmost card.
  const { leftmost, rightmost } = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(el => el.getBoundingClientRect());
    return { leftmost: Math.min(...boxes.map(box => box.left)), rightmost: Math.max(...boxes.map(box => box.right)) };
  });
  expect(rightmost, "cards overflow on the right").toBeGreaterThan(frame.right);
  expect(leftmost - frame.left, "no wide empty void left of the leftmost card while cards overflow on the right").toBeLessThan(90);
  // Handle cells switched from under-name to beside-name on arrival pull-back: the legend must keep their kinds.
  await expect(page.locator("#local-legend-kinds .legend-word")).toHaveText(["Implementation", "Test", "Asset", "Document"]);
  await context.close();
});

test("multi-pin link arrival frames every pinned card inside the viewport instead of zooming onto a single card", async ({ browser }) => {
  test.setTimeout(120_000);
  const pinnedFiles = [
    "Gateway/Controllers/PaymentsController.cs",
    "Hub/PaymentHub.cs",
    "Contracts/IPaymentHub.cs",
    "Contracts/IPaymentService.cs",
    "PaymentService/PaymentService.cs",
    "Database/SqlServer/dbo.usp_PostPayment.sql"
  ];
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0 } } })
  });
  const page = await context.newPage();
  // Simulate a `live-docs link --pin ...` URL with default arrival framing (no AT_READING_SIZE override) and no selectedNodeId.
  const url = `${ESTATE}?s=${linkCode({
    start: "cards",
    subject: null,
    held: [...pinnedFiles]
  })}`;
  await page.goto(url);
  await page.locator(`#map-container .node-card[data-id="${pinnedFiles[0]}"]`).waitFor({ timeout: 25_000 });
  await still(page);
  const frame = await frameOf(page);
  for (const id of pinnedFiles) {
    const box = await boxOf(page, card(id));
    expect(box, `${id} card rendered`).not.toBeNull();
    expect(inside(box, frame), `${id} card ${JSON.stringify(box)} stays inside frame ${JSON.stringify(frame)}`).toBe(true);
  }
  await context.close();
});
