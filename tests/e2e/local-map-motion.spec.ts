import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { linkCode } from "./link-state";
import { AT_READING_SIZE, localMapSettled } from "./still-picture";

/**
 * The animated re-layout: a change of what is held moves the picture from one arrangement to the next instead of
 * redrawing it. Every card and line keeps its element, each card slides from where it stood to where it now belongs, the
 * card the person pressed is held still on screen by the camera, and the picture comes to rest with nothing of the move
 * left on it. With the move length at zero, or motion reduced, the picture jumps (the owner's plan and answers,
 * 2026-10-07, Turns 15 and 16). Read on the estate sample, a fixed program: a contract's file is held, and a file that
 * uses it is pinned beside it.
 */
const HELD = "Contracts/PaymentRequest.cs";
const PINNED = "Gateway/Wcf/HubProxy.cs";

test.use({ viewport: { width: 1600, height: 1000 } });

interface Seen { id: string; stamp: string; left: number; top: number }

/** Every thing on the map: which file or folder it is, the stamp it was given, and where it stands on screen. */
const cards = (page: Page): Promise<Seen[]> => page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#map-container .things > .thing")].map(el => {
  const r = el.getBoundingClientRect(), inner = el.firstElementChild as HTMLElement;
  return { id: inner.dataset.id ?? inner.dataset.directory ?? "", stamp: el.dataset.stamp ?? "", left: r.left, top: r.top };
}));

/** Marks every thing and line, so that a later reading tells whether it is the same element. */
const stamp = (page: Page): Promise<void> => page.evaluate(() => document.querySelectorAll<HTMLElement | SVGElement>("#map-container .things > .thing, #map-connections .thing-line").forEach((el, i) => { el.dataset.stamp = `s${i}`; }));

const lines = (page: Page): Promise<Record<string, string>> => page.evaluate(() => Object.fromEntries([...document.querySelectorAll<SVGPathElement>("#map-connections .thing-line")].map(path => [`${path.dataset.targetId} to ${path.dataset.sourceId}`, path.dataset.stamp ?? ""])));

async function openPicture(page: Page, moveMs?: number): Promise<void> {
  if (moveMs !== undefined) await page.addInitScript(({ key, value }) => { window.localStorage.setItem(key, value); }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, moveMs, searchStarts: 0 } } }) });
  await page.goto(`/samples/estate/?s=${linkCode({ start: "cards", held: [HELD] })}`);
  await page.locator(`#map-container .thing .node-card[data-id="${HELD}"]`).waitFor();
  await localMapSettled(page);
  // The first picture's camera settles over a third of a second.
  await page.waitForTimeout(700);
}

/** The pin button of the card to be pinned, which stands beside the held one from the start. */
const pinOf = (page: Page) => page.locator(`#map-container .node-card[data-id="${PINNED}"] .local-file-pin`);

async function pressPin(page: Page): Promise<void> {
  await page.locator(`#map-container .node-card[data-id="${PINNED}"] .node-title`).hover();
  await pinOf(page).click();
}

interface Frame { t: number; moving: boolean; cards: Array<[string, number, number]>; pressed: [number, number]; loose: string[] }

/** Records, on each frame of four seconds, every thing's place, the middle of the pin pressed, and every line whose end is not at the edge of its own thing. */
const recordFrames = (page: Page): Promise<void> => page.evaluate(pinned => {
  const frames: Frame[] = [], t0 = performance.now();
  (window as unknown as { __frames: Frame[] }).__frames = frames;
  const tick = (): void => {
    const scale = new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")!).transform).a;
    const boxes = new Map([...document.querySelectorAll<HTMLElement>("#map-container .things > .thing")].map(el => [(el.firstElementChild as HTMLElement).dataset.id ?? (el.firstElementChild as HTMLElement).dataset.directory ?? "", el.getBoundingClientRect()]));
    const pin = document.querySelector(`#map-container .node-card[data-id="${pinned}"] .local-file-pin`)!.getBoundingClientRect();
    const loose: string[] = [];
    for (const path of document.querySelectorAll<SVGPathElement>("#map-connections .thing-line")) {
      const matrix = path.getScreenCTM()!;
      for (const [id, at] of [[path.dataset.targetId!, 0], [path.dataset.sourceId!, path.getTotalLength()]] as const) {
        const box = boxes.get(id), point = path.getPointAtLength(at), drawn = new DOMPoint(point.x, point.y).matrixTransform(matrix);
        if (!box) continue;
        // A line ends at a side, or, between two files of one column, at the top or the foot.
        const inside = Math.min(drawn.x - box.left, box.right - drawn.x, drawn.y - box.top, box.bottom - drawn.y);
        if (Math.abs(inside) > 14 * scale) loose.push(`${id}: ${Math.round(inside)}`);
      }
    }
    frames.push({ t: performance.now() - t0, moving: document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.moving === "true",
      cards: [...boxes].map(([id, box]) => [id, box.left, box.top]), pressed: [(pin.left + pin.right) / 2, (pin.top + pin.bottom) / 2], loose });
    if (performance.now() - t0 < 4000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, PINNED);

test("a pin moves the picture: cards and lines keep their elements, the pressed pin holds still, and the rest slide to their new places", async ({ page }) => {
  // Long enough that the samples below fall inside the move whatever the machine's frame rate.
  await openPicture(page, 1500);
  await stamp(page);
  const before = await cards(page), joined = await lines(page);
  expect(before.length).toBeGreaterThan(2);
  await page.locator(`#map-container .node-card[data-id="${PINNED}"] .node-title`).hover();
  // The page itself records each frame, since the test runner's own clock says nothing about when the page drew.
  const pressed = (await pinOf(page).boundingBox())!, start = [pressed.x + pressed.width / 2, pressed.y + pressed.height / 2];
  await recordFrames(page);
  await pinOf(page).click();
  await localMapSettled(page);
  await page.waitForTimeout(100);
  const after = await cards(page);
  const frames = (await page.evaluate(() => (window as unknown as { __frames: Frame[] }).__frames)).filter(frame => frame.moving);
  expect(frames.length, "the picture was drawn several times while moving").toBeGreaterThanOrEqual(3);
  const was = new Map(before.map(card => [card.id, card]));
  const at = (frame: Frame, id: string): [number, number] => { const found = frame.cards.find(card => card[0] === id)!; return [found[1], found[2]]; };
  const shared = after.filter(card => was.has(card.id));
  expect(shared.length).toBeGreaterThan(1);
  for (const card of shared) expect(card.stamp, `${card.id} keeps its element`).toBe(was.get(card.id)!.stamp);
  const kept = Object.entries(await lines(page)).filter(([pair]) => joined[pair]);
  expect(kept.length, "a line stays between the same two cards").toBeGreaterThan(0);
  for (const [pair, element] of kept) expect(element, `${pair} keeps its element`).toBe(joined[pair]);
  for (const frame of frames) {
    const [x, y] = frame.pressed;
    expect(Math.hypot(x - start[0], y - start[1]), `the pressed pin holds its place at ${Math.round(frame.t)} ms`).toBeLessThanOrEqual(2);
    expect(frame.loose, `every line ends at its cards at ${Math.round(frame.t)} ms`).toEqual([]);
  }
  const still = (await pinOf(page).boundingBox())!;
  expect(Math.hypot(still.x + still.width / 2 - start[0], still.y + still.height / 2 - start[1]), "the pin rests where it was pressed").toBeLessThanOrEqual(1);
  // Every card that moved far went one way from its old place to its new, and was part way at the middle frame.
  const movers = shared.filter(card => Math.hypot(card.left - was.get(card.id)!.left, card.top - was.get(card.id)!.top) > 20);
  expect(movers.length, "some card moved with the change of pins").toBeGreaterThan(0);
  const middle = frames[Math.floor(frames.length / 2)];
  for (const card of movers) {
    const from = was.get(card.id)!;
    for (const axis of [0, 1] as const) {
      const a = axis === 0 ? from.left : from.top, b = axis === 0 ? card.left : card.top;
      if (Math.abs(a - b) <= 20) continue;
      const path = frames.map(frame => at(frame, card.id)[axis]), sign = Math.sign(b - a);
      for (let i = 1; i < path.length; i++) expect(sign * (path[i] - path[i - 1]), `${card.id} moves one way on axis ${axis}`).toBeGreaterThanOrEqual(-1);
      const mid = at(middle, card.id)[axis];
      expect(Math.abs(mid - a), `${card.id} has left its old place by the middle frame`).toBeGreaterThan(1);
      expect(Math.abs(mid - b), `${card.id} has not yet arrived at the middle frame`).toBeGreaterThan(1);
    }
  }
  // At rest nothing of the move remains: no element mid-fade.
  expect(await page.locator('#map-container .local-placed [style*="opacity"]').count()).toBe(0);
});

for (const way of ["the move length at zero", "motion reduced"] as const) {
  test(`with ${way} the picture jumps to its new arrangement`, async ({ page }) => {
    if (way === "motion reduced") await page.emulateMedia({ reducedMotion: "reduce" });
    await openPicture(page, way === "motion reduced" ? undefined : 0);
    await stamp(page);
    const before = await cards(page);
    await pressPin(page);
    expect(await page.locator("#map-container .local-placed[data-moving=true]").count(), "no move runs").toBe(0);
    const after = await cards(page);
    await page.waitForTimeout(300);
    expect(await cards(page), "the picture is at rest from the first frame").toEqual(after);
    const was = new Map(before.map(card => [card.id, card.stamp]));
    for (const card of after) if (was.has(card.id)) expect(card.stamp, "the elements are kept all the same").toBe(was.get(card.id));
  });
}

/**
 * Where the machine cannot draw every frame, a move keeps its time and is drawn in fewer pictures. The page is made slow
 * here by a frame loop of the case's own that spends 200 ms in every frame while the move runs.
 */
test("a move keeps its time on slow 200 ms frames", async ({ page }) => {
  await openPicture(page, 450);
  await page.locator(`#map-container .node-card[data-id="${PINNED}"] .node-title`).hover();
  await page.evaluate(() => {
    const seen: Array<{ t: number; moving: boolean }> = [];
    (window as unknown as { __slow: typeof seen }).__slow = seen;
    const t0 = performance.now();
    const tick = (): void => {
      const moving = document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.moving === "true";
      seen.push({ t: performance.now() - t0, moving });
      const from = performance.now();
      while (performance.now() - from < 200) { /* a slow frame */ }
      if (performance.now() - t0 < 6000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await pinOf(page).click();
  await localMapSettled(page);
  const seen = await page.evaluate(() => (window as unknown as { __slow: Array<{ t: number; moving: boolean }> }).__slow);
  const moving = seen.filter(frame => frame.moving);
  expect(moving.length, "the move was drawn").toBeGreaterThan(0);
  // On time: the move ends within its length and a slow frame or two.
  expect(moving.at(-1)!.t - moving[0].t, JSON.stringify(seen)).toBeLessThanOrEqual(450 + 2 * 220);
  expect(moving.length, "fewer pictures than every frame would give").toBeLessThan(5);
});
