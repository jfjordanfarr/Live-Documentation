import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { AT_READING_SIZE, localMapSettled, localMapStill, localRetainUrl, panIntoView } from "./still-picture";

/**
 * The animated re-layout: a change of pins moves the branch picture from one
 * arrangement to the next instead of redrawing it. Every card keeps its
 * element, each slides from where it stood to where it now belongs, the
 * symbol row the person last acted on is held still on screen by the camera, and the
 * picture comes to rest with nothing of the move left on it. With the move
 * length at zero, or motion reduced, the picture jumps as before (the
 * owner's plan and answers, 2026-10-07, Turns 15 and 16).
 *
 * The picture is the rosetta sample program's helpers file with its users, so
 * that it fits the frame and keeps a card whose dependencies are not yet drawn,
 * whatever this repository's own code grows into; the engine's live-docs folder
 * served until 2026-10-09, when it grew too dense for a pin to move anything.
 */

const ROOT = "tests/integration/programs/typescript/rosetta/src/";
const FILES = [`${ROOT}helpers.ts`];

interface WireFrame { moving: boolean; attached: boolean; error: number; layerOpacity: number; entering: number[] }

test.use({ viewport: { width: 1600, height: 1000 } });

interface Seen { id: string; stamp: string; left: number; top: number }

/** Every card's wrapper: its file, the stamp it was given, and where it stands on screen. */
async function cards(page: Page): Promise<Seen[]> {
  return page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#map-container .local-placed .local-column")].map(el => {
    const r = el.getBoundingClientRect();
    return { id: el.querySelector<HTMLElement>(".node-card")!.dataset.id!, stamp: el.dataset.stamp ?? "", left: r.left, top: r.top };
  }));
}

/** Marks every wrapper so that a later reading tells whether it is the same element. */
async function stamp(page: Page): Promise<void> {
  await page.evaluate(() => document.querySelectorAll<HTMLElement>("#map-container .local-placed .local-column").forEach((el, i) => { el.dataset.stamp = `s${i}`; }));
}

const moving = (page: Page): Promise<boolean> => page.evaluate(() => document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.moving === "true");

/** The move's length for the first test: long enough that the samples below fall inside it whatever the machine's frame rate. */
const LONG_MOVE_MS = 1500;

test("wires keep their elements and follow pins through interrupted, zoomed pin transitions", async ({ page }) => {
  // The stepped ladder, which at the wheel's zoom below still draws a row's Pin to press and to press again by the
  // keyboard: the three looks, the default since 2026-11-13, draw only a row's More there.
  await page.addInitScript(({ key, value }) => { window.localStorage.setItem(key, value); },
    { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, moveMs: 1200, searchStarts: 0, zoomLooks: "stepped" } } }) });
  await page.goto(`/?view=local&node=${ROOT}main.ts`);
  await localMapSettled(page);
  await page.waitForTimeout(700);
  await page.mouse.move(1050, 500);
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(500);
  await page.evaluate(root => {
    const stored = window as unknown as { wireFrames: WireFrame[]; wireFramesDone: boolean };
    stored.wireFrames = []; stored.wireFramesDone = false;
    const selector = `.connection-path[data-source-id="${root}main.ts"][data-target-id="${root}models.ts"][data-target-symbol="Report"]`;
    const original = document.querySelector<SVGPathElement>(selector)!;
    const start = performance.now();
    const sample = (): void => {
      const wire = document.querySelector<SVGPathElement>(selector)!;
      const scale = new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")!).transform).a;
      const source = document.querySelector<HTMLElement>(`.node-card[data-id="${root}models.ts"] .symbol-row[data-symbol="Report"] .symbol-anchor.outbound`)!.getBoundingClientRect();
      const target = document.querySelector<HTMLElement>(`.node-card[data-id="${root}main.ts"] .internals-anchor.inbound`)!.getBoundingClientRect();
      const matrix = wire.getScreenCTM()!;
      const a = wire.getPointAtLength(0), b = wire.getPointAtLength(wire.getTotalLength());
      const from = new DOMPoint(a.x, a.y).matrixTransform(matrix), to = new DOMPoint(b.x, b.y).matrixTransform(matrix);
      const entering = [...document.querySelectorAll<SVGPathElement>(`.connection-path[data-target-id="${root}helpers.ts"]`)]
        .map(path => Number(path.style.strokeOpacity));
      stored.wireFrames.push({ moving: !!document.querySelector(".local-placed[data-moving]"), attached: wire === original,
        error: Math.max(Math.hypot(from.x - source.left - source.width / 2 - 6 * scale, from.y - source.top - source.height / 2),
          Math.hypot(to.x - target.left - target.width / 2 + 6 * scale, to.y - target.top - target.height / 2)),
        layerOpacity: Number(getComputedStyle(document.querySelector("#map-connections")!).opacity), entering });
      if (performance.now() - start < 3500) requestAnimationFrame(sample);
      else stored.wireFramesDone = true;
    };
    requestAnimationFrame(sample);
  }, ROOT);
  const pin = page.locator(`.node-card[data-id="${ROOT}processor.ts"] .symbol-row[data-symbol="run"] .local-symbol-pin`);
  await pin.click();
  await page.waitForTimeout(200);
  // Keyboard activation is possible while the row is moving; a second
  // gesture must start from the live picture, not only work after it settles.
  await pin.press("Enter");
  await page.mouse.move(30, 50);
  await page.waitForFunction(() => (window as unknown as { wireFramesDone: boolean }).wireFramesDone);
  const frames = await page.evaluate(() => (window as unknown as { wireFrames: WireFrame[] }).wireFrames);
  expect(frames.filter(frame => frame.moving).length).toBeGreaterThan(5);
  expect(frames.every(frame => frame.attached), "a retained reference keeps the same path element").toBe(true);
  for (const frame of frames) {
    expect(frame.error, "each drawn endpoint follows its actual pin").toBeLessThan(1);
    expect(frame.layerOpacity, "redrawing a frame does not restart the layer fade").toBeGreaterThan(.98);
  }
  expect(frames.some(frame => frame.entering.some(opacity => opacity > 0 && opacity < 1)), "new wires fade in with their entering cards").toBe(true);
  await expect(page.locator("#map-container")).not.toHaveClass(/symbol-hover-active/);
  await expect(page.locator("#map-connections")).not.toHaveClass(/symbol-hover-active/);
});

async function openPicture(page: Page, moveMs?: number): Promise<void> {
  if (moveMs !== undefined) await page.addInitScript(({ key, value }) => { window.localStorage.setItem(key, value); }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, moveMs, searchStarts: 0 } } }) });
  await page.goto(localRetainUrl("/", FILES));
  await page.waitForSelector("#map-container .branch-mode", { timeout: 20_000 });
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached", timeout: 15_000 });
  // The first picture's camera settles over a third of a second.
  await page.waitForTimeout(700);
}

interface IndexFile { symbols: Array<{ name: string; slug?: string }>; edges: Array<{ to?: string; toSymbol?: string }>; outbound: string[] }

/**
 * A row to pin on a card that is not the subject, reached by panning because the reading frame may clip neighbors,
 * chosen so that pinning it rearranges the picture: first the internals row of a
 * card with a dependency not yet drawn, since what it brings in lands in a column already drawn and moves its
 * neighbours, then a symbol row whose symbol a file not yet drawn uses. The choice is made from the bundle's own data,
 * so it holds whatever this repository's graph becomes.
 */
async function rowToPin(page: Page) {
  const data = await (await page.request.get("/explorer-data.json")).json() as { graph: { files: Record<string, IndexFile> } };
  const seen = await page.evaluate(() => {
    const drawn = [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(card => card.dataset.id!);
    const rows: Array<{ id: string; symbol: string; distance: number }> = [];
    const frame = document.querySelector("#view-map")!.getBoundingClientRect();
    for (const card of document.querySelectorAll<HTMLElement>("#map-container .node-card:not(.local-focus)")) {
      for (const row of card.querySelectorAll<HTMLElement>(".symbol-row:not(.branch-symbol-hidden)")) {
        const r = row.querySelector(".symbol-label-wrapper")!.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        rows.push({ id: card.dataset.id!, symbol: row.dataset.symbol!, distance: Math.hypot(
          Math.max(0, frame.left - r.left, r.right - frame.right), Math.max(0, frame.top - r.top, r.bottom - frame.bottom)) });
      }
    }
    return { drawn, rows: rows.sort((a, b) => a.distance - b.distance) };
  });
  const shown = new Set(seen.drawn);
  const internals = seen.rows.find(({ id, symbol }) => symbol === "__internals__" && (data.graph.files[id]?.outbound ?? []).some(other => !shown.has(other)));
  const offered = seen.rows.find(({ id, symbol }) => {
    if (symbol === "__internals__") return false;
    const slug = data.graph.files[id]?.symbols.find(s => s.name === symbol || s.name.replace(/ \([^()]*\)$/u, "") === symbol || s.slug === symbol)?.slug;
    return slug !== undefined && Object.entries(data.graph.files).some(([other, file]) => !shown.has(other) && file.edges.some(edge => edge.to === id && edge.toSymbol === slug));
  });
  const found = internals ?? offered;
  expect(found, "a row whose pin brings a file not yet drawn").toBeDefined();
  const row = page.locator(`#map-container .node-card[data-id="${found!.id}"] .symbol-row[data-symbol="${found!.symbol}"] .symbol-label-wrapper`);
  await panIntoView(page, row);
  await expect(row.locator(".local-symbol-pin")).toBeInViewport();
  return row;
}

interface Frame { t: number; moving: boolean; cards: Array<[string, number, number]>; held: [number, number] | null }

/** Records every wrapper and the acted-on row on each frame, with whether the picture is moving. */
async function recordFrames(page: Page, heldSelector: string): Promise<void> {
  await page.evaluate(selector => {
    const frames: Frame[] = [];
    (window as unknown as { __frames: Frame[] }).__frames = frames;
    const t0 = performance.now();
    const tick = (): void => {
      const root = document.querySelector<HTMLElement>("#map-container .local-placed");
      const cards = [...document.querySelectorAll<HTMLElement>("#map-container .local-placed .local-column")].map(el => {
        const r = el.getBoundingClientRect();
        return [el.querySelector<HTMLElement>(".node-card")!.dataset.id!, r.left, r.top] as [string, number, number];
      });
      const held = document.querySelector(selector)?.getBoundingClientRect();
      frames.push({ t: performance.now() - t0, moving: root?.dataset.moving === "true", cards, held: held ? [held.left, held.top] : null });
      if (performance.now() - t0 < 4000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, heldSelector);
}

test("a pin moves the picture: cards keep their elements, the acted-on row holds still, and the rest slide to their new places", async ({ page }) => {
  await openPicture(page, LONG_MOVE_MS);
  const row = await rowToPin(page);
  await stamp(page);
  const before = await cards(page);
  expect(before.length).toBeGreaterThan(2);
  const clicked = await row.evaluate(el => ({
    id: el.closest<HTMLElement>(".node-card")!.dataset.id!,
    symbol: el.closest<HTMLElement>(".symbol-row")!.dataset.symbol!
  }));
  const heldSelector = `#map-container .node-card[data-id="${clicked.id}"] .symbol-row[data-symbol="${clicked.symbol}"] .symbol-label-wrapper`;
  const start = (await row.boundingBox())!;
  // The page itself records each frame, since the test runner's own clock says nothing about when the page drew.
  await recordFrames(page, heldSelector);
  await row.locator(".local-symbol-pin").click();
  await localMapSettled(page);
  await page.waitForTimeout(100);
  const after = await cards(page);
  const frames = (await page.evaluate(() => (window as unknown as { __frames: Frame[] }).__frames)).filter(frame => frame.moving);
  expect(frames.length, "the picture was drawn several times while moving").toBeGreaterThanOrEqual(3);
  const was = new Map(before.map(card => [card.id, card]));
  const at = (frame: Frame, id: string): [number, number] | null => { const found = frame.cards.find(card => card[0] === id); return found ? [found[1], found[2]] : null; };
  // Every card the two pictures share is the same element.
  const shared = after.filter(card => was.has(card.id));
  expect(shared.length).toBeGreaterThan(1);
  for (const card of shared) expect(card.stamp, `${card.id} keeps its element`).toBe(was.get(card.id)!.stamp);
  // The direct Pin acts on a symbol. Its label, including its movement inside the card, stays under the eye.
  for (const frame of frames) {
    expect(frame.held, "the acted-on row remains drawn during the move").not.toBeNull();
    expect(Math.abs(frame.held![0] - start.x), `${clicked.symbol} holds its place at ${Math.round(frame.t)} ms`).toBeLessThanOrEqual(1.5);
    expect(Math.abs(frame.held![1] - start.y), `${clicked.symbol} holds its place at ${Math.round(frame.t)} ms`).toBeLessThanOrEqual(1.5);
  }
  const rest = (await row.boundingBox())!;
  expect(Math.hypot(rest.x - start.x, rest.y - start.y), `${clicked.symbol} is where it was at rest`).toBeLessThanOrEqual(1.5);
  // The picture changed, and every card that moved far went monotonically from its old place to its new, part way at the middle frame.
  const movers = shared.filter(card => Math.hypot(card.left - was.get(card.id)!.left, card.top - was.get(card.id)!.top) > 20);
  expect(movers.length, "some card moved with the change of pins").toBeGreaterThan(0);
  const middle = frames[Math.floor(frames.length / 2)];
  for (const card of movers) {
    const from = was.get(card.id)!;
    for (const axis of [0, 1] as const) {
      const a = axis === 0 ? from.left : from.top, b = axis === 0 ? card.left : card.top;
      if (Math.abs(a - b) <= 20) continue;
      const path = frames.map(frame => at(frame, card.id)![axis]);
      const sign = Math.sign(b - a);
      for (let i = 1; i < path.length; i++) expect(sign * (path[i] - path[i - 1]), `${card.id} moves one way on axis ${axis}`).toBeGreaterThanOrEqual(-1);
      const mid = at(middle, card.id)![axis];
      expect(Math.abs(mid - a), `${card.id} has left its old place by the middle frame`).toBeGreaterThan(1);
      expect(Math.abs(mid - b), `${card.id} has not yet arrived at the middle frame`).toBeGreaterThan(1);
    }
  }
  // At rest nothing of the move remains: no element mid-fade, no row displaced.
  const remnants = await page.evaluate(() => ({
    faded: document.querySelectorAll('#map-container .local-placed [style*="opacity"]').length,
    displaced: document.querySelectorAll('#map-container .local-placed [style*="translateY"]').length
  }));
  expect(remnants).toEqual({ faded: 0, displaced: 0 });
});

for (const way of ["the move length at zero", "motion reduced"] as const) {
  test(`with ${way} the picture jumps to its new arrangement, as it did before`, async ({ page }) => {
    if (way === "motion reduced") await page.emulateMedia({ reducedMotion: "reduce" });
    await openPicture(page, way === "motion reduced" ? undefined : 0);
    const row = await rowToPin(page);
    await stamp(page);
    const before = await cards(page);
    await row.locator(".local-symbol-pin").click();
    expect(await moving(page), "no move runs").toBe(false);
    const after = await cards(page);
    await page.waitForTimeout(300);
    expect(await cards(page), "the picture is at rest from the first frame").toEqual(after);
    // The elements are kept all the same.
    const was = new Map(before.map(card => [card.id, card.stamp]));
    for (const card of after) if (was.has(card.id)) expect(card.stamp).toBe(was.get(card.id));
  });
}

/**
 * Move Clock (a trial of 2026-11-30, for the owner's eye): where the machine cannot draw every frame, a move either keeps
 * its time and is drawn in fewer pictures (on time, the default and the move as it was), or is drawn in every frame and
 * takes longer (every frame: each frame moves it on by the time since the one before, at most a third of its length).
 * The page is made slow here by a frame loop of the case's own that spends 200 ms in every frame while the move runs.
 */
for (const clock of ["default", "every-frame"] as const) {
  test(`Move Clock ${clock}: a 450 ms move on frames of 200 ms ${clock === "default" ? "keeps its time" : "is drawn in at least three steps after its start"}`, async ({ page }) => {
    await page.addInitScript(({ key, value }) => { window.localStorage.setItem(key, value); }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION,
      tuning: { localMap: { ...AT_READING_SIZE, moveMs: 450, searchStarts: 0, ...(clock === "every-frame" ? { moveClock: "every-frame" } : null) } } }) });
    await openPicture(page);
    await expect(page.locator("#tuning-move-clock")).toHaveValue(clock === "default" ? "on-time" : "every-frame");
    const row = await rowToPin(page);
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
    await row.locator(".local-symbol-pin").click();
    await localMapSettled(page);
    const seen = await page.evaluate(() => (window as unknown as { __slow: Array<{ t: number; moving: boolean }> }).__slow);
    const moving = seen.filter(frame => frame.moving);
    expect(moving.length, "the move was drawn").toBeGreaterThan(0);
    const ran = moving.at(-1)!.t - moving[0].t;
    if (clock === "default") {
      // On time: the move ends within its length and a slow frame or two.
      expect(ran, JSON.stringify(seen)).toBeLessThanOrEqual(450 + 2 * 220);
      expect(moving.length, "fewer pictures than every frame would give").toBeLessThan(5);
    } else {
      // Every frame: the start, then steps of at most 150 ms each, however long the frames.
      expect(moving.length, JSON.stringify(seen)).toBeGreaterThanOrEqual(3);
      expect(ran, "the move takes the frames' time").toBeGreaterThanOrEqual(2 * 200);
    }
  });
}

/**
 * A change of look on slow frames leaves nothing standing (2026-12-01): the fade's clock moves a third of its 200 ms a
 * frame, so on frames of 200 ms it held the transitions it drives at 133 ms and stopped, and the reading look's
 * descriptions, whose visibility goes after 160 ms, stayed drawn in the connections look for good, paused
 * (`card-slots.spec.ts` red at two workers; the day's `Probes/standing-fade/`). The picture is card-slots's, slot cards
 * with their descriptions; the frames are made slow by a loop of the case's own while the look changes.
 */
test("a change of look on frames of 200 ms ends with nothing paused and no description drawn in the connections look", async ({ page }) => {
  const payment = "tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs";
  await page.addInitScript(({ key, value }) => { window.localStorage.setItem(key, value); }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION,
    tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0, cardText: "slot" } } }) });
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: payment })}`);
  await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
  await localMapStill(page);
  const purposes = page.locator("#map-container .local-reading-purpose");
  expect(await purposes.filter({ visible: true }).count(), "the descriptions are drawn at reading size").toBeGreaterThan(0);
  // Three presses of Zoom Out in one task, as a person's quick presses reach a busy page, and from then on frames of 200 ms
  // (a frame loop that busy-waits; with it running first, the presses waited for its end).
  await page.getByRole("button", { name: "Zoom Out", exact: true }).evaluate((out: HTMLElement) => {
    for (let press = 0; press < 3; press += 1) out.click();
    const until = performance.now() + 4000;
    const tick = (): void => {
      const from = performance.now();
      while (performance.now() - from < 200) { /* a slow frame */ }
      if (performance.now() < until) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await expect(page.locator("#map-container")).toHaveAttribute("data-look", "connections");
  // Past the slow frames and any fade.
  await page.waitForTimeout(5000);
  await expect(page.locator("#map-container")).not.toHaveClass(/local-look-fading/u);
  const paused = await page.evaluate(() => document.getAnimations().filter(animation => animation.playState === "paused").length);
  expect(paused, "no animation of the change is left paused").toBe(0);
  await expect(purposes.filter({ visible: true })).toHaveCount(0);
});
