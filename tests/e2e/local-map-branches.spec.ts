import { expect, test, type Page } from "@playwright/test";

import { channels, DEFAULT_PALETTE, PALETTES } from "../../packages/explorer/src/client/palette";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { framePadding } from "../../packages/explorer/src/client/views/localView/layout-measure";
import { linkAt } from "./link-state";
import { currentCrumb, expectSubject, rootNameOf, setDisplay, tuningControl } from "./shell-nav";
import { displayNames, gesture, loadGraph, LOCAL_MAP, localMapSettled, panIntoView, readPicture, scoreFlow, scoreForeign, scoreOcclusion } from "./still-picture";

/** Merging preserves tuning choices written before a reload, such as symbolOrder. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ key, version }) => {
    let saved: { version?: number; tuning?: { localMap?: Record<string, unknown> } } = { version };
    try { saved = JSON.parse(localStorage.getItem(key) ?? "") ?? saved; } catch { /* nothing saved yet */ }
    saved.version = version;
    saved.tuning = { ...saved.tuning, localMap: { searchStarts: 0, ...saved.tuning?.localMap } };
    localStorage.setItem(key, JSON.stringify(saved));
  }, { key: PERSISTED_UI_KEY, version: PERSISTED_UI_VERSION });
});

const ROOT = "tests/integration/programs/typescript/rosetta/src/";
const card = (page: Page, file: string) => page.locator(`#map-container .node-card[data-id="${ROOT}${file}"]`);
const row = (page: Page, file: string, symbol: string) => card(page, file).locator(`.symbol-row[data-symbol="${symbol}"]`);
const pin = (page: Page, file: string, symbol: string) => row(page, file, symbol).locator(".local-symbol-pin");
/** A name's buttons come with the pointer. */
const pressPin = async (page: Page, file: string, symbol: string): Promise<void> => {
  await row(page, file, symbol).locator(".symbol-label").hover();
  await pin(page, file, symbol).click();
};

async function start(page: Page): Promise<void> {
  await page.goto(`/?view=local&node=${ROOT}helpers.ts`);
  await expect(card(page, "helpers.ts")).toBeVisible();
  await page.waitForTimeout(500);
}

async function branches(page: Page): Promise<void> {
  await panIntoView(page, pin(page, "helpers.ts", "format"));
  await pressPin(page, "helpers.ts", "format");
  // What uses it there belongs to none of the file's public names: they are counted, and the count brings them.
  await localMapSettled(page);
  await panIntoView(page, card(page, "processor.ts").locator(".thing-more"));
  await card(page, "processor.ts").locator(".thing-more").click();
  await localMapSettled(page);
  await panIntoView(page, pin(page, "processor.ts", "run"));
  await pressPin(page, "processor.ts", "run");
  // Each pin moves the picture to its next arrangement; the measurements below are of the picture at rest.
  await localMapSettled(page);
}

test("a geometrically backward ordinary wire cues 3D and clearing the fault removes the cue", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(linkAt("/", { held: ["scripts/slopcop/"], connections: true }));
  await localMapSettled(page);
  const button = page.getByRole("button", { name: "3D", exact: true });
  await expect(button).not.toHaveClass(/has-backward-wires/);
  const wires = page.locator("#map-connections path.connection-path[data-source-id]:not(.back-route)");
  const consumer = await wires.first().getAttribute("data-source-id");
  expect(consumer).toBeTruthy();
  // Controlled rendering fault: the owner's rare natural case has not been captured yet. Move an actual consumer
  // behind its providers, then use the public packing action to redraw its real anchors and routes.
  const displacement = await page.addStyleTag({ content: `.node-card[data-id="${consumer}"] { transform: translateX(-3000px) !important; }` });
  const repack = async (itemGap: number): Promise<void> => page.evaluate(value => {
    const input = document.querySelector<HTMLInputElement>("#tuning-item-gap")!;
    input.value = String(value); input.dispatchEvent(new Event("input", { bubbles: true }));
  }, itemGap);
  await repack(16);
  await localMapSettled(page);
  expect(await wires.evaluateAll(elements => elements.some(element => {
    const path = element as SVGPathElement;
    return path.getPointAtLength(path.getTotalLength()).x < path.getPointAtLength(0).x;
  }))).toBe(true);
  await expect(button).toHaveClass(/has-backward-wires/);
  await expect(button).toHaveAttribute("title", /backward in 2D/);
  // What the cue counts is drawn in the cue's colour (2026-11-19): the doubling wires, and they only.
  const strokes = () => wires.evaluateAll(elements => elements.map(element => {
    const path = element as SVGPathElement;
    return { doubles: path.getPointAtLength(path.getTotalLength()).x < path.getPointAtLength(0).x, stroke: getComputedStyle(path).stroke };
  }));
  const cue = `rgb(${channels(PALETTES[DEFAULT_PALETTE].signal.cue).join(", ")})`;
  const displaced = await strokes();
  const doubling = displaced.filter(wire => wire.doubles);
  expect(doubling.length).toBeGreaterThan(0);
  expect(doubling.map(wire => wire.stroke), "a wire that ends left of its start wears the cue's colour").toEqual(doubling.map(() => cue));
  await displacement.evaluate(element => element.parentNode?.removeChild(element));
  await repack(24);
  await localMapSettled(page);
  await expect(button).not.toHaveClass(/has-backward-wires/);
  expect((await strokes()).filter(wire => wire.stroke === cue), "no wire keeps the cue's colour once none doubles back").toEqual([]);
});

/** Every lane's height and the slot lines it publishes, as the router reads them. */
async function readLanes(page: Page): Promise<Array<{ height: number; slots: number[] }>> {
  return page.locator("#map-container .local-pass-through[data-lane]").evaluateAll(elements => elements.map(element => ({
    height: (element as HTMLElement).offsetHeight,
    slots: ((element as HTMLElement).dataset.slots ?? "").split(",").map(Number)
  })));
}

/**
 * A lane is a box around its slots: its first wire 9 px below its top (the padding and the slot's middle pixel), each next
 * wire at least the 7 px pitch further, its bottom edge 10 px below the last.
 */
function expectLaneBoxes(lanes: ReadonlyArray<{ height: number; slots: number[] }>): void {
  for (const lane of lanes) {
    expect(lane.slots[0]).toBe(9);
    for (let i = 1; i < lane.slots.length; i++) expect(lane.slots[i] - lane.slots[i - 1]).toBeGreaterThanOrEqual(7);
    expect(lane.height).toBe(lane.slots[lane.slots.length - 1] + 10);
  }
}

test("independent symbol branches draw their own connections, survive reload, and releasing a file's only symbol leaves it whole until the tray releases it", async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 1100 });
  await start(page);
  await branches(page);
  await expect(pin(page, "helpers.ts", "format")).toHaveAttribute("aria-pressed", "true");
  await expect(pin(page, "processor.ts", "run")).toHaveAttribute("aria-pressed", "true");
  // Neither pin asked for this relationship, though both its files are shown: Show connections draws it, and only it.
  const between = page.locator(`#map-connections .connection-path[data-source-id="${ROOT}models.ts"][data-target-id="${ROOT}types.ts"]`);
  await expect(between).toHaveCount(0);
  const everything = page.getByRole("button", { name: "Show connections", exact: true });
  await everything.click();
  await localMapSettled(page);
  await expect(between.first()).toBeAttached();
  await everything.click();
  await localMapSettled(page);
  await expect(between).toHaveCount(0);
  // Packing may place another retained card beyond the current frame. Reach
  // its pin with the same pan gesture a person uses, preserving the held card.
  await gesture(page, LOCAL_MAP, `#map-container .node-card[data-id="${ROOT}types.ts"] .symbol-row[data-symbol="ProcessorConfig"] .local-symbol-pin`);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("3 pins");
  await page.reload();
  await expect(pin(page, "helpers.ts", "format")).toHaveAttribute("aria-pressed", "true");
  await expect(pin(page, "processor.ts", "run")).toHaveAttribute("aria-pressed", "true");
  await expect(pin(page, "types.ts", "ProcessorConfig")).toHaveAttribute("aria-pressed", "true");
  await localMapSettled(page);
  // Releasing the only pinned symbol of processor.ts leaves the file pinned whole (the owner's rule of 2026-10-15)
  await gesture(page, LOCAL_MAP, `#map-container .node-card[data-id="${ROOT}processor.ts"] .symbol-row[data-symbol="run"] .local-symbol-pin`);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("3 pins");
  await expect(card(page, "processor.ts").locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, "processor.ts", "run")).toHaveClass(/symbol-pinned/);
  await expect(row(page, "processor.ts", "summarize")).toHaveClass(/symbol-pinned/);
  await expect(pin(page, "processor.ts", "run")).toHaveAttribute("aria-pressed", "false");
  await expect(pin(page, "helpers.ts", "format")).toHaveAttribute("aria-pressed", "true");
  await expect(pin(page, "types.ts", "ProcessorConfig")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Show pins", exact: true }).click();
  await page.getByRole("button", { name: `Release ${ROOT}processor.ts`, exact: true }).click();
  await expect(page.locator(".pin-tray-toggle")).toHaveText("2 pins");
  await expect(pin(page, "helpers.ts", "format")).toHaveAttribute("aria-pressed", "true");
  await expect(pin(page, "types.ts", "ProcessorConfig")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Clear all pins" }).click();
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
  await expect(page.locator("#map-container .local-symbol-pin[aria-pressed='true'], #map-container .local-file-pin[aria-pressed='true']")).toHaveCount(0);
  await expect(page.locator("#map-container .local-placed")).toBeVisible();
  expect(await page.locator("#map-container .local-directory-closed").count()).toBeGreaterThan(0);
  // Nothing is held, so nothing is drawn between what stands there.
  await expect(page.locator("#map-connections .connection-path")).toHaveCount(0);
});

test("both perspective changes keep the subject at its screen anchor during motion and preserve branch history", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await start(page);
  await branches(page);
  // The subject is still helpers.ts: a pin never moves it (2026-10-15)
  const title = card(page, "helpers.ts").locator(".local-file-name");
  await panIntoView(page, title);
  const before = (await title.boundingBox())!;
  const anchor = { x: before.x + before.width / 2, y: before.y + before.height / 2 };
  const recording = page.evaluate(async () => {
    const samples: Array<{ x: number; y: number }> = [];
    const start = performance.now();
    let firstFrame: number | null = null;
    await new Promise<void>(resolve => {
      const sample = (): void => {
        const container = document.querySelector<HTMLElement>("#view-graph.active #graph-svg");
        const label = container?.querySelector<HTMLElement>(".force-graph-focus:not([hidden])");
        if (container && label) {
          firstFrame ??= performance.now();
          const rect = container.getBoundingClientRect();
          samples.push({ x: rect.left + parseFloat(label.style.left), y: rect.top + parseFloat(label.style.top) });
        }
        // While the renderer copies the cards it holds the source still, before the animation layer exists.
        const finished = firstFrame !== null && performance.now() - firstFrame > 500 && !document.querySelector(".perspective-held, .perspective-transition");
        if (!finished && performance.now() - start < 10000) requestAnimationFrame(sample); else resolve();
      };
      requestAnimationFrame(sample);
    });
    return samples;
  });
  await page.getByRole("button", { name: "3D", exact: true }).click();
  const samples = await recording;
  expect(samples.length).toBeGreaterThan(4);
  expect(Math.max(...samples.map(p => Math.hypot(p.x - anchor.x, p.y - anchor.y)))).toBeLessThan(3);
  await expect(page.locator(".force-graph-focus")).toHaveAttribute("data-node-id", `${ROOT}helpers.ts`);
  // The camera can still be settling while Playwright is reaching the button. Read the sphere at the click,
  // before the handler switches views, and compare the returned title throughout the hold and the animation.
  const toMap = page.getByRole("button", { name: "2D", exact: true });
  const returning = await toMap.evaluateHandle((button, id) => {
    const record = { frames: 0, maxDrift: 0 };
    button.addEventListener("click", () => {
      const container = document.querySelector<HTMLElement>("#view-graph.active #graph-svg")!;
      const label = container.querySelector<HTMLElement>(".force-graph-focus:not([hidden])")!;
      const rect = container.getBoundingClientRect();
      const x = rect.left + parseFloat(label.style.left), y = rect.top + parseFloat(label.style.top);
      const sample = (): void => {
        const layer = document.querySelector(".perspective-transition");
        if (!layer && !document.querySelector(".perspective-held")) return;
        const title = document.querySelector(`#map-container .node-card[data-id="${id}"] .local-file-name`)?.getBoundingClientRect();
        const drift = title ? Math.hypot(title.x + title.width / 2 - x, title.y + title.height / 2 - y) : Infinity;
        record.maxDrift = Math.max(record.maxDrift, drift);
        if (layer) record.frames++;
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    }, { capture: true, once: true });
    return record;
  }, `${ROOT}helpers.ts`);
  await toMap.click();
  await expect(page.locator(".perspective-held, .perspective-transition")).toHaveCount(0, { timeout: 10_000 });
  const { frames, maxDrift } = await returning.jsonValue();
  expect(frames).toBeGreaterThan(0);
  expect(maxDrift).toBeLessThan(3);
  // Once the motion ends, the picture slides the least that brings it into the frame: inside the padding where
  // it fits, the frame full where it does not (the owner's choice, 2026-10-30; before, the hold alone could leave a
  // card cut at the edge with the rest of the frame empty).
  await page.waitForTimeout(700);
  const frame = (await page.locator("#view-map .map-edges").boundingBox())!;
  const picture = (await page.locator("#map-container .local-layout").boundingBox())!;
  const { horizontal, vertical } = framePadding(frame);
  const settledAlong = (near: number, size: number, frameNear: number, frameSize: number, padding: number): void => {
    if (size <= frameSize - 2 * padding) {
      expect(near).toBeGreaterThanOrEqual(frameNear + padding - 1);
      expect(near + size).toBeLessThanOrEqual(frameNear + frameSize - padding + 1);
    } else {
      expect(near).toBeLessThanOrEqual(frameNear + padding + 1);
      expect(near + size).toBeGreaterThanOrEqual(frameNear + frameSize - padding - 1);
    }
  };
  settledAlong(picture.x, picture.width, frame.x, frame.width, horizontal);
  settledAlong(picture.y, picture.height, frame.y, frame.height, vertical);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("2 pins");
  await page.goBack();
  await expect(page.locator("#view-graph")).toHaveClass(/active/);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("2 pins");
  await page.goForward();
  await expect(pin(page, "helpers.ts", "format")).toHaveAttribute("aria-pressed", "true");
});

test("file retention, individual pruning and close work by keyboard with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page);
  // With tests hidden, the pinned file's connection to its test is one its card says is hidden by filters.
  await setDisplay(page, "tests", false);
  await localMapSettled(page);
  const file = card(page, "helpers.ts");
  await file.locator(".local-file-pin").focus();
  await page.keyboard.press("Enter");
  const symbol = pin(page, "helpers.ts", "format");
  const other = pin(page, "helpers.ts", "validate");
  await expect(file.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, "helpers.ts", "format")).toHaveClass(/symbol-pinned/);
  await expect(symbol).toHaveAttribute("aria-pressed", "false");
  await expect(file.getByText(/connections? hidden by filters/)).toBeVisible();
  // A held file says every name, also one that nothing uses.
  await expect(row(page, "helpers.ts", "validate")).toHaveClass(/symbol-pinned/);
  await expect(other).toHaveAttribute("aria-pressed", "false");
  // Space on a row of the whole file narrows the pin to it; Space again releases the last symbol, which leaves the file whole
  await symbol.focus();
  await page.keyboard.press("Space");
  await expect(symbol).toHaveAttribute("aria-pressed", "true");
  await expect(other).toHaveAttribute("aria-pressed", "false");
  await expect(symbol).toBeFocused();
  await page.keyboard.press("Space");
  await expect(file.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, "helpers.ts", "format")).toHaveClass(/symbol-pinned/);
  await expect(row(page, "helpers.ts", "validate")).toHaveClass(/symbol-pinned/);
  await expect(symbol).toHaveAttribute("aria-pressed", "false");
  await expect(other).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator(".force-graph-focus")).toHaveAttribute("data-node-id", `${ROOT}helpers.ts`);
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(file.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, "helpers.ts", "format")).toHaveClass(/symbol-pinned/);
  await file.getByRole("button", { name: "Close helpers.ts", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(card(page, "helpers.ts")).toHaveCount(0);
  expect(await page.locator("#map-container .local-directory-closed").count()).toBeGreaterThan(0);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
  await expectSubject(page, "");
  await expect(currentCrumb(page)).toHaveAccessibleName(await rootNameOf(page));
  await expect(page.locator("#map-container .local-file-name, #map-container .local-directory-closed__name").first()).toBeFocused();
});

test("closing a held file leaves it beside what uses it, saying only the names that matter there, and nothing of its own", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  const PAGE = "Portal/Pages/Default.aspx", SCRIPT = "Portal/Scripts/portal.js";
  // The two use each other, so one of them stands twice; the whole card is meant here, and not its twin.
  const file = (id: string) => page.locator(`#map-container .node-card[data-id="${id}"]:not(.thing-twin)`);
  const said = (id: string) => file(id).locator(".symbol-row:not(.internals-row)").evaluateAll(rows => rows.map(row => (row as HTMLElement).dataset.symbol!));
  const graph = await loadGraph(page, "/samples/estate/"), end = (node: string | { id: string }): string => typeof node === "string" ? node : node.id;
  const joined = (id: string) => new Set(graph.links.flatMap(link => end(link.source) === id ? [end(link.target)] : end(link.target) === id ? [end(link.source)] : []));
  const used = new Set(graph.links.filter(link => end(link.source) === SCRIPT && end(link.target) === PAGE).map(link => link.targetSymbol));
  await page.goto(linkAt("/samples/estate/", { held: [PAGE, SCRIPT] }));
  await localMapSettled(page);
  const every = await said(PAGE), standing = await page.locator("#map-container .node-card").evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.id!));
  const own = standing.filter(id => joined(PAGE).has(id) && id !== SCRIPT && !joined(SCRIPT).has(id));
  expect(own.length, "files that only the page joins").toBeGreaterThan(0);
  const close = file(PAGE).getByRole("button", { name: "Close Default.aspx", exact: true });
  await panIntoView(page, close);
  await close.click();
  await localMapSettled(page);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");
  const left = await said(PAGE);
  expect(left.length).toBeGreaterThan(0);
  expect(left.length).toBeLessThan(every.length);
  expect(left.filter(name => !used.has(name)), "names of the closed file that the one still held does not use").toEqual([]);
  await expect(file(PAGE).locator(".thing-more"), "and the rest are counted").toHaveText(new RegExp(`^\\+${every.length - left.length}\\ssymbols?$`, "u"));
  for (const id of own) await expect(file(id), `${id}, which only the closed file joined, is gone`).toHaveCount(0);
  await expect(file(SCRIPT).locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await file(PAGE).locator(".local-file-pin").click();
  await expect(file(own[0])).toBeVisible();
  expect(await said(PAGE)).toEqual(every);
});

test("two open folders with every connection drawn thread skipped references through lanes: nothing over the top, nothing across a card, every wire forward", { tag: "@alone" }, async ({ page }) => {
  // Every wire and lane is read whole, sampled every few pixels, which is most of what the case costs. Ninety cards and
  // two hundred wires (2026-12-22).
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(linkAt("/", { held: ["packages/engine/src/live-docs/", "packages/explorer/src/shared/"], connections: true }));
  await page.waitForSelector("#map-container .branch-mode");
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
  await localMapSettled(page);
  await page.waitForTimeout(900);
  const graph = await loadGraph(page, "/");
  const picture = await readPicture(page, LOCAL_MAP, displayNames(graph, graph.nodes.map(node => node.id)));
  expect(picture.wires.length).toBeGreaterThan(100);
  expect(scoreOcclusion(picture).occludedWires, "no wire crosses a card it does not end at").toBe(0);
  const foreign = scoreForeign(picture);
  expect(foreign.laneSamples, "the lanes are where the wires run").toBeGreaterThan(0);
  expect(foreign.foreignLaneSamples, "no lane lies in a directory that holds neither end of its wires").toBe(0);
  const routesOnly = { ...picture, wires: picture.wires.filter(wire => !wire.stub) };
  expect(scoreFlow(routesOnly).backward, "no drawn route reads backward; a cycle's feedback is stubs").toBe(0);
  // This scope's references skip columns, so lanes exist, and every wire stays inside the picture's own extent: no headroom above it.
  const lanes = await readLanes(page);
  expect(Math.max(...lanes.map(lane => lane.slots.length)), "a lane that several wires share").toBeGreaterThan(3);
  expectLaneBoxes(lanes);
  const top = await page.evaluate(() => Math.min(...[...document.querySelectorAll<HTMLElement>("#map-container .node-card, #map-container .local-pass-through")].map(el => el.getBoundingClientRect().top)));
  // Folded, not spread: a retained picture's wires sample more points than one call's arguments may hold.
  const highest = picture.wires.reduce((least, wire) => wire.points.reduce((m, point, i) => i % 2 === 1 && point < m ? point : m, least), Infinity);
  expect(highest).toBeGreaterThanOrEqual(top - 1);
  // The old detour drew every skipped reference as an orthogonal route; a threaded wire is curves and lane runs only.
  const detours = await page.locator('#map-connections path.connection-path:not(.back-route)').evaluateAll(paths => paths.filter(path => /\sQ\s.*\sQ\s/u.test(path.getAttribute("d") ?? "")).length);
  expect(detours).toBe(0);
  // Dense scopes also leave the perspective choice to the person.
  await expect(page.locator(".perspective-strain")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "3D", exact: true })).toHaveAttribute("title", "Local Map in 3D");
});

test("a lane is a box round the wires that run through it, each at least the pitch from the next", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(linkAt("/", { held: ["packages/engine/src/live-docs/"], connections: true }));
  await page.waitForSelector("#map-container .branch-mode");
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
  await localMapSettled(page);
  const lanes = await readLanes(page);
  expect(Math.max(...lanes.map(lane => lane.slots.length)), "a lane that several wires share").toBeGreaterThan(3);
  expectLaneBoxes(lanes);
});

test("directories are membranes: one connected shape per directory, siblings never crossing, every card inside its own", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(linkAt("/", { held: ["packages/engine/src/live-docs/", "packages/explorer/src/shared/"], connections: true }));
  await page.waitForSelector("#map-container .branch-mode");
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
  // A refined layout publishes its target segments while cards are still moving into them.
  await localMapSettled(page);
  /** Each directory's segments as the renderer published them, in the picture's own pixels, with the cards it holds directly. */
  const bands = await page.evaluate(() => {
    const layout = document.querySelector<HTMLElement>("#map-container .local-placed")!;
    const origin = layout.getBoundingClientRect();
    const scale = origin.width / layout.offsetWidth || 1;
    const parse = (text: string) => text.split(";").filter(Boolean).map(part => {
      const [column, left, top, right, bottom] = part.split(":").map(Number);
      return { column, left, top, right, bottom };
    });
    return [...document.querySelectorAll<HTMLElement>("#map-container .local-directory-band[data-segments]")].map(band => ({
      directory: band.dataset.directory ?? "",
      parent: band.parentElement?.closest<HTMLElement>(".local-directory-band")?.dataset.directory ?? null,
      segments: parse(band.dataset.segments ?? ""),
      drawn: band.querySelector(":scope > .local-membrane > .local-membrane-shape[d]") !== null,
      cards: [...band.querySelectorAll<HTMLElement>(":scope > .local-column > .node-card")].map(card => {
        const r = card.getBoundingClientRect();
        return { id: card.dataset.id, left: (r.left - origin.left) / scale, top: (r.top - origin.top) / scale, right: (r.right - origin.left) / scale, bottom: (r.bottom - origin.top) / scale };
      })
    }));
  });
  expect(bands.length).toBeGreaterThan(2);
  for (const band of bands) {
    // Every directory but the root draws one outline; its segments run column by column, each overlapping the next by the neck.
    expect(band.drawn, band.directory).toBe(band.directory !== "");
    expect(band.segments.length).toBeGreaterThan(0);
    for (let i = 1; i < band.segments.length; i++) {
      const a = band.segments[i - 1], b = band.segments[i];
      expect(b.column).toBe(a.column + 1);
      expect(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top), `${band.directory} between columns ${a.column} and ${b.column}`).toBeGreaterThanOrEqual(60);
    }
    // Every card the directory holds directly lies inside its segment of that column, with the padding; the root pads nothing.
    const inset = band.directory === "" ? 0 : 12;
    for (const card of band.cards) {
      const segment = band.segments.find(s => card.left >= s.left - 1 && card.right <= s.right + 1);
      expect(segment, `${card.id} across a segment of ${band.directory || "the root"}`).toBeTruthy();
      expect(card.top, `${card.id} below the top of its segment`).toBeGreaterThanOrEqual(segment!.top + inset - 1);
      expect(card.bottom, `${card.id} above the bottom of its segment`).toBeLessThanOrEqual(segment!.bottom - inset + 1);
    }
  }
  // Siblings never cross: two directories in one parent keep apart in every column they share, one wholly above the other.
  for (const a of bands) for (const b of bands) {
    if (a.directory >= b.directory || a.parent !== b.parent) continue;
    for (const sa of a.segments) {
      const sb = b.segments.find(s => s.column === sa.column);
      if (!sb) continue;
      expect(sa.bottom + 28 <= sb.top || sb.bottom + 28 <= sa.top, `${a.directory} and ${b.directory} in column ${sa.column}`).toBe(true);
    }
  }
  // And the membranes extrude: on this scope some directory's segments stand at different heights in different columns.
  expect(bands.some(band => band.segments.some(s => s.top !== band.segments[0].top || s.bottom !== band.segments[0].bottom)), "a membrane follows its members from column to column").toBe(true);
});

test("a recorded type inspects the referenced file without pinning or changing the subject across perspectives", async ({ page }) => {
  const graph = "packages/engine/src/live-docs/graph.ts";
  await page.goto(`/?view=local&node=${graph}`);
  await localMapSettled(page);
  const graphFileRow = page.locator('.local-focus .symbol-row[data-symbol="GraphFile"]');
  await panIntoView(page, graphFileRow.locator(".symbol-label-wrapper"));
  await graphFileRow.locator(".symbol-label").hover();
  await graphFileRow.locator(".local-symbol-more").click();
  await page.getByRole("menuitem", { name: "Inspect GraphFile", exact: true }).click();
  const type = page.locator('#detail-panel a.node-link[data-node-id="packages/engine/src/live-docs/document.ts"]').first();
  await type.click();
  await expectSubject(page, graph);
  await expect(page.locator("#detail-panel")).toHaveClass(/visible/);
  await expect(page.locator("#detail-title")).toHaveText("document.ts");
  await expect(graphFileRow.locator(".local-symbol-pin")).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator(".force-graph-focus")).toHaveAttribute("data-node-id", graph);
  await expect(page.locator("#detail-title")).toHaveText("document.ts");
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
});

test("a held card says its names in the file's own order, or alphabetically where Tuning says so, also after a reload", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  const subject = "packages/engine/src/live-docs/document.ts";
  const rowsOf = async (): Promise<string[]> =>
    page.locator(`#map-container .node-card[data-id="${subject}"] .symbol-row`).evaluateAll(rows => rows.map(row => (row as HTMLElement).dataset.symbol!));
  await page.goto(linkAt("/", { held: [subject] }));
  await localMapSettled(page);
  const own = await rowsOf(), order = (await loadGraph(page, "/")).nodes.find(node => node.id === subject)!.publicSymbols;
  expect(own.length).toBeGreaterThan(10);
  expect(own, "the file's own order").toEqual(order.filter(name => own.includes(name)));
  await (await tuningControl(page, "#tuning-symbol-order")).selectOption("alphabetical");
  await localMapSettled(page);
  const alphabetical = [...own].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }) || a.localeCompare(b));
  expect(alphabetical).not.toEqual(own);
  expect(await rowsOf()).toEqual(alphabetical);
  await page.reload();
  await localMapSettled(page);
  expect(await rowsOf()).toEqual(alphabetical);
});
