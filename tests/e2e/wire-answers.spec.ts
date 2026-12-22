import { expect, test, type Browser, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { DirectionMarks, MapReads } from "../../packages/explorer/src/client/types";
import { REST_DWELL } from "../../packages/explorer/src/client/views/pointerRest";
import { describeFaults, overlapsAmong, textBoxes, truncations } from "./design-audit";
import { linkCode, linkOf } from "./link-state";
import { choose } from "./search-bar";
import { parkPointer } from "./shell-nav";
import { AT_READING_SIZE, EVERY_CARD, EVERY_CONNECTION, LOCAL_MAP, localMapSettled, localMapStill, panIntoView, SHELF, SHELF_HUB } from "./still-picture";

/**
 * The two wire trials of 2026-11-21, on strangers' top-ranked stumble, which way a line runs (the probe
 * `2026-11-21/Probes/line-direction`). Wire Answers: a 2D wire answers a rested pointer, a press and the keyboard's
 * focus. The answer shows the two rows in their order on screen or a summary of several references.
 * A pointer that only passes over draws nothing, a press pins the words until Escape or a press
 * elsewhere, and a drag begun on a wire still pans the map. Direction Marks: chevrons on each wire, along it from what is
 * offered to what uses it, or against it. Read on the estate's `PaymentService` with `Data` opened, the picture a blind
 * playtester stopped at.
 */

const ESTATE = "/samples/estate/";
const directoryBand = (directory: string): string => `.local-directory-band:has(> .local-directory-label[data-directory="${directory}"])`;

async function visit(browser: Browser, { reads, ...localMap }: { directionMarks?: DirectionMarks; reads?: MapReads }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  // The way the picture reads is a choice of Appearance since the mirror's button (2026-11-22): it is stored there,
  // not among the Local Map's levers, where this visit first wrote it and the product no longer looks.
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0, ...localMap }, ...(reads ? { appearance: { reads } } : {}) }, ...EVERY_CONNECTION })
  });
  const page = await context.newPage();
  await page.goto(ESTATE);
  await page.waitForSelector("#view-world.active", { timeout: 20_000 });
  await choose(page, "subject", "PaymentService", { directory: "PaymentService" });
  await expect(page.locator(directoryBand("PaymentService"))).toHaveCount(1, { timeout: 15_000 });
  await still(page);
  await page.getByRole("button", { name: "Open PaymentService/Data", exact: true }).click();
  await expect(page.locator(directoryBand("PaymentService/Data"))).toHaveCount(1, { timeout: 15_000 });
  await still(page);
  return { context, page };
}

async function still(page: Page): Promise<void> {
  await localMapSettled(page);
  await page.waitForTimeout(300);
  await localMapSettled(page);
}

interface BandPoint { x: number; y: number; key: string; name: string; sourceId: string; targetId: string }

/**
 * A point on a band's wire as a reader would point at it, and what the band says; null when none is. The point is in
 * the view, on the map's ground (nothing of a card, no control and no other line stands there) and in no other wire's
 * reach. A band takes no pointer since 2026-11-22, so the page's own word for what stands at a point is never the band:
 * the wire under the pointer is found by its route (wire-reach.ts), and a case points at a wire by a point on it.
 * `offscreen` asks for a wire of the subject's whose other card stands wholly out of view, whichever file that is.
 */
const bandPoint = (page: Page, offscreen = false): Promise<BandPoint | null> => page.evaluate(offscreen => {
  const view = document.querySelector("#view-map")!.getBoundingClientRect();
  const subject = document.querySelector<HTMLElement>(".node-card.local-focus")?.dataset.id;
  const bands = [...document.querySelectorAll<SVGPathElement>(".wire-band")];
  for (const band of document.querySelectorAll<SVGPathElement>(".wire-band:not(.run-band)")) {
    if (offscreen) {
      const ends = [band.dataset.sourceId, band.dataset.targetId], far = ends.find(id => id !== subject) ?? "";
      const other = document.querySelector(`#map-container .node-card[data-id="${CSS.escape(far)}"]`)?.getBoundingClientRect();
      if (!subject || !ends.includes(subject) || !other || (other.right > view.left && other.left < view.right && other.bottom > view.top && other.top < view.bottom)) continue;
    }
    // A long wire can leave less than its last tenth in view. Walk it from the middle towards both ends
    // in steps of at most half the 12 px reach, still requiring a clear point away from every other wire.
    const length = band.getTotalLength(), half = Math.ceil(length / 12), matrix = band.getScreenCTM()!;
    for (let i = 0; i < 2 * half - 1; i++) {
      const offset = (i % 2 ? -1 : 1) * Math.ceil(i / 2);
      const local = band.getPointAtLength(length * (half + offset) / (2 * half)), point = local.matrixTransform(matrix);
      const hit = document.elementFromPoint(point.x, point.y);
      const ground = !!hit && (hit.id === "view-map" || !!hit.closest("#map-viewport")) && !hit.closest(".node-card, .local-directory-closed, button, a, input, select, .connection-path");
      if (point.x > view.left + 40 && point.x < view.right - 340 && point.y > view.top + 60 && point.y < view.bottom - 160
        && ground && !bands.some(other => other !== band && other.isPointInStroke(local))) {
        return { x: point.x, y: point.y, key: band.dataset.connectionKey!, name: band.getAttribute("aria-label") ?? "", sourceId: band.dataset.sourceId ?? "", targetId: band.dataset.targetId ?? "" };
      }
    }
  }
  return null;
}, offscreen);

/** The words standing beside a wire, and whether a press pinned them; null when none stand. */
const answer = (page: Page): Promise<{ text: string; pinned: boolean } | null> => page.evaluate(() => {
  const panel = document.querySelector<HTMLElement>(".wire-answer");
  return panel && !panel.hidden ? { text: panel.textContent ?? "", pinned: panel.classList.contains("pinned") } : null;
});

/** How many wires stand faded: those a highlight did not keep, while one is on. */
const faded = (page: Page): Promise<number> => page.evaluate(() =>
  document.querySelector("#map-container")!.classList.contains("symbol-hover-active")
    ? document.querySelectorAll("#map-connections .connection-path:not(.connection-highlighted):not(.back-route)").length : 0);

const transformOf = (page: Page): Promise<string> => page.evaluate(() => document.querySelector<HTMLElement>("#map-viewport")!.style.transform);

test.describe("Wire Answers", () => {
  test("every wire has a band by default and the retired Wire Answers lever is absent", async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page } = await visit(browser, {});
    await expect(page.locator("#tuning-wire-answers")).toHaveCount(0);
    expect(await page.locator("#map-connections .wire-band").count()).toBeGreaterThan(0);
    await expect(page.locator(".wire-answer")).toBeHidden();
    await context.close();
  });

  /** The panel's box on the screen. */
  const panelBox = (page: Page) => page.evaluate(() => {
    const rect = document.querySelector(".wire-answer")!.getBoundingClientRect();
    return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
  });

  /** A pointer brought to rest on a wire in view, its words showing; the default lever. */
  async function rested(browser: Browser) {
    const { context, page } = await visit(browser, {});
    const wire = await bandPoint(page);
    expect(wire, "a wire in view").not.toBeNull();
    await page.mouse.move(wire!.x - 30, wire!.y - 30);
    await page.mouse.move(wire!.x, wire!.y, { steps: 3 });
    await page.waitForTimeout(REST_DWELL + 150);
    const words = await answer(page);
    expect(words?.pinned, "a rested pointer's words, not pinned").toBe(false);
    return { context, page, wire: wire!, words: words! };
  }

  // WCAG 2.1, 1.4.13 Content on Hover or Focus, its three words, and the owner's wish of 2026-11-22: "the ability to
  // mouse into those popovers so I can copy some text out".
  test("hoverable: the pointer goes from the wire onto its words without their going, their text is selected and copied, and nothing pans or pins", async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page, wire, words } = await rested(browser);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const panel = await panelBox(page);
    // Nothing covers what is pointed at: the panel stands beside the point, not on it.
    expect(wire.x > panel.left && wire.x < panel.right && wire.y > panel.top && wire.y < panel.bottom, "the panel is off the point asked at").toBe(false);
    // The way there, a few pixels at a time, to the panel's middle: the same words stand at every step.
    const to = { x: (panel.left + panel.right) / 2, y: (panel.top + panel.bottom) / 2 };
    const steps = Math.ceil(Math.hypot(to.x - wire.x, to.y - wire.y) / 4);
    for (let step = 1; step <= steps; step += 1) {
      await page.mouse.move(wire.x + (to.x - wire.x) * step / steps, wire.y + (to.y - wire.y) * step / steps);
      expect(await answer(page), `the words at step ${step} of ${steps}`).toEqual(words);
    }
    // At rest inside the panel, the words stay and their wire is still the one that stands out.
    await page.waitForTimeout(REST_DWELL + 400);
    expect(await answer(page)).toEqual(words);
    expect(await faded(page), "the others still faded").toBeGreaterThan(0);
    // Drag across a real row name and copy it without panning the map or pinning the answer.
    const row = page.locator(".wire-answer .reference-pair-end:first-child .reference-pair-row");
    await expect(row).toHaveText("PaymentsDb");
    const head = (await row.boundingBox())!;
    const before = await transformOf(page);
    await page.mouse.move(head.x + 1, head.y + head.height / 2);
    await page.mouse.down();
    await page.mouse.move(head.x + head.width - 1, head.y + head.height / 2, { steps: 8 });
    await page.mouse.up();
    const selected = await page.evaluate(() => getSelection()?.toString() ?? "");
    expect(selected, "the offering row selected").toBe("PaymentsDb");
    await page.keyboard.press("ControlOrMeta+c");
    expect(await page.evaluate(() => navigator.clipboard.readText()), "and copied").toBe(selected);
    expect(await transformOf(page), "the map did not pan").toBe(before);
    expect(await answer(page), "the words stand, not pinned").toEqual(words);
    // Off the panel and its wire, for the top bar: the words go.
    await parkPointer(page, 4);
    await expect.poll(() => answer(page)).toBeNull();
    expect(await faded(page)).toBe(0);
    await context.close();
  });

  test("dismissible: Escape takes a rested pointer's words away where the pointer stands, and they stay away until it has been elsewhere", async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page, wire, words } = await rested(browser);
    await page.keyboard.press("Escape");
    expect(await answer(page), "gone, the pointer not moved").toBeNull();
    expect(await faded(page), "and the fading with them").toBe(0);
    // Still on that wire, a pixel's drift and a rest: they do not come back.
    await page.mouse.move(wire.x + 1, wire.y);
    await page.waitForTimeout(REST_DWELL + 250);
    expect(await answer(page), "dismissed words stay away while the pointer stays on their wire").toBeNull();
    // Elsewhere, then back to rest on it: asked again, they are shown again.
    await parkPointer(page, 4);
    await page.mouse.move(wire.x, wire.y, { steps: 3 });
    await page.waitForTimeout(REST_DWELL + 150);
    expect(await answer(page)).toEqual(words);
    await context.close();
  });

  test("persistent: no clock takes the words away, on the wire or inside the panel", async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page, wire, words } = await rested(browser);
    await page.waitForTimeout(4000);
    expect(await answer(page), "after four seconds at rest on the wire").toEqual(words);
    const panel = await panelBox(page);
    await page.mouse.move((panel.left + panel.right) / 2, (panel.top + panel.bottom) / 2, { steps: Math.ceil(Math.hypot(panel.left - wire.x, panel.top - wire.y) / 4) + 8 });
    await page.waitForTimeout(4000);
    expect(await answer(page), "after four seconds at rest inside the panel").toEqual(words);
    await context.close();
  });

  test("a pointer passing over a wire draws nothing; one resting on it fades the others and says who uses what; leaving takes the words away", async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page } = await visit(browser, {});
    const wire = await bandPoint(page);
    expect(wire, "a wire in view").not.toBeNull();
    // The user is the subject of its sentence, and the sentence is its spoken name.
    const names = await page.evaluate(({ sourceId, targetId }) => {
      const name = (id: string) => document.querySelector(`#map-container .node-card[data-id="${CSS.escape(id)}"] .local-file-name`)?.textContent?.trim() ?? "";
      return { user: name(sourceId), provider: name(targetId) };
    }, wire!);
    expect(wire!.name.startsWith(`${names.user} uses ${names.provider}`), wire!.name).toBe(true);
    expect(wire!.name).toMatch(/\d+ references?$/);

    await page.mouse.move(wire!.x - 80, wire!.y - 80);
    await page.mouse.move(wire!.x + 80, wire!.y + 80, { steps: 8 });
    await page.waitForTimeout(REST_DWELL + 150);
    expect(await answer(page), "passing over draws nothing").toBeNull();
    expect(await faded(page), "and fades nothing").toBe(0);

    await page.mouse.move(wire!.x, wire!.y, { steps: 3 });
    expect(await answer(page), "nothing before the dwell").toBeNull();
    await page.waitForTimeout(REST_DWELL + 150);
    const words = await answer(page);
    expect(words?.pinned).toBe(false);
    const pair = page.locator(".wire-answer .reference-pair-main");
    await expect(pair.locator(".reference-pair-end > span")).toHaveText([names.provider, names.user]);
    await expect(pair.locator(".reference-pair-join")).toHaveText("is used by");
    await expect(pair.locator(".reference-pair-row")).toHaveText(["PaymentsDb", "Internals"]);
    expect(await faded(page), "the others faded").toBeGreaterThan(0);
    expect(await page.evaluate(key => document.querySelector(`#map-connections [data-connection-key="${CSS.escape(JSON.parse(key)[0])}"]`)?.classList.contains("connection-highlighted"), wire!.key)).toBe(true);
    // Its two cards are kept, unfaded.
    for (const id of [wire!.sourceId, wire!.targetId]) {
      await expect(page.locator(`#map-container .node-card[data-id="${id}"]`)).toHaveClass(/card-highlighted/);
    }

    await parkPointer(page, 4);
    await expect.poll(() => answer(page)).toBeNull();
    expect(await faded(page)).toBe(0);
    await context.close();
  });

  test("a press pins the words until Escape, and a press elsewhere lets go of them", async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page } = await visit(browser, {});
    const wire = await bandPoint(page);
    expect(wire).not.toBeNull();
    const before = await transformOf(page);
    await page.mouse.move(wire!.x, wire!.y);
    await page.mouse.down();
    await page.mouse.up();
    expect((await answer(page))?.pinned, "pinned at once, without a rest").toBe(true);
    expect(await transformOf(page), "a press does not pan").toBe(before);
    await parkPointer(page, 4);
    await page.waitForTimeout(REST_DWELL + 150);
    expect((await answer(page))?.pinned, "the pointer's leaving keeps a pin").toBe(true);
    await expect(page.locator(".wire-answer .close")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect.poll(() => answer(page)).toBeNull();
    expect(await faded(page)).toBe(0);

    await page.mouse.move(wire!.x, wire!.y);
    await page.mouse.down();
    await page.mouse.up();
    expect((await answer(page))?.pinned).toBe(true);
    // A press elsewhere: on a card's path line, which is no control and no wire.
    const elsewhere = await page.evaluate(() => {
      const view = document.querySelector("#view-map")!.getBoundingClientRect();
      for (const line of document.querySelectorAll("#map-container .node-card .node-path")) {
        const box = line.getBoundingClientRect(), x = box.left + 4, y = box.top + box.height / 2;
        if (box.width > 8 && x > view.left && x < view.right && y > view.top + 60 && y < view.bottom - 80 && line.contains(document.elementFromPoint(x, y))) return { x, y };
      }
      return null;
    });
    expect(elsewhere, "a card's path line in view").not.toBeNull();
    await page.mouse.move(elsewhere!.x, elsewhere!.y);
    await page.mouse.down();
    await page.mouse.up();
    await expect.poll(() => answer(page)).toBeNull();
    await context.close();
  });

  // The rule for a reader (2026-11-22): everything of a card takes the pointer before a wire's reach does; a wire's
  // words never cost a reader a control. The wires stand above the cards and a wire's reach is twelve of the screen's
  // pixels at any zoom, 36 of the map's units where the arrival that ships leaves the picture: the gate of that day
  // found the More of this repository's `still-picture.ts` under the band of a wire between two other files, and a
  // press on it pinned that wire's words. A band takes no pointer now; the wire under the pointer is found by its route.
  test("everything of a card takes the pointer before a wire's reach does, the hand is over a wire on the map's ground, and of two wires whose reaches hold the pointer the nearer answers", async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
    await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...EVERY_CARD, searchStarts: 0 } } })
    });
    const page = await context.newPage();
    // Every connected file a card (EVERY_CARD): the dense picture this case reads, which Pin That Many Use folds by
    // default since 2026-12-04. On the shelf sample's registry since that day, thirty-two cards wired to one, which does
    // not grow: on this repository's `still-picture.ts` the case's points moved whenever the repository did.
    await page.goto(`${SHELF}?view=local&node=${encodeURIComponent(SHELF_HUB)}`);
    await page.locator(".local-placed").waitFor();
    await still(page);
    // Something of a card that stands in a wire's reach, sought from the wires: points along each route and 5 px to
    // each side of them, inside the reach's 6, where, the bands apart, a card stands; a control of the card for choice.
    // The browser's own geometry of the band's stroke confirms the point is in that reach.
    const find = () => page.evaluate(() => {
      const view = document.querySelector("#view-map")!.getBoundingClientRect();
      const bands = [...document.querySelectorAll<SVGPathElement>(".wire-band")];
      type Found = { x: number; y: number; what: string; wire: string; control: boolean; element: Element };
      let any: Found | null = null;
      search: for (const band of bands) {
        const matrix = band.getScreenCTM(), length = band.getTotalLength();
        if (!matrix || !(length > 0)) continue;
        for (const at of [0.015, 0.985, 0.04, 0.96, 0.1, 0.9, 0.25, 0.75, 0.5]) {
          const on = band.getPointAtLength(length * at).matrixTransform(matrix);
          for (const [dx, dy] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) {
            const x = on.x + dx, y = on.y + dy;
            if (x < view.left + 20 || x > view.right - 20 || y < view.top + 70 || y > view.bottom - 90) continue;
            if (!band.isPointInStroke(new DOMPoint(x, y).matrixTransform(matrix.inverse()))) continue;
            const top = document.elementsFromPoint(x, y).find(element => !element.classList.contains("wire-band") && !element.classList.contains("wire-hand"));
            const card = top?.closest<HTMLElement>(".node-card");
            if (!top || !card) continue;
            const control = top.closest<HTMLElement>("button");
            const found = { x, y, what: control ? `${control.getAttribute("aria-label") ?? control.className} of ${card.dataset.id}` : `the card ${card.dataset.id}`, wire: band.getAttribute("aria-label") ?? "", control: !!control, element: control ?? card };
            if (control) { any = found; break search; }
            any ??= found;
          }
        }
      }
      if (!any) return null;
      // The press is heard on the card's own element, before anything it does: a press a band took never reached it.
      any.element.addEventListener("click", () => { (window as unknown as { pressedUnderAWire?: boolean }).pressedUnderAWire = true; }, { once: true, capture: true });
      return { x: any.x, y: any.y, control: any.what, wire: any.wire, isControl: any.control };
    });
    // As the arrival leaves the picture, or a press or two farther out, where a reach is wider still in the map's units.
    let under = await find();
    for (let press = 0; !under && press < 2; press += 1) {
      await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
      await still(page);
      under = await find();
    }
    expect(under, "in this picture something of a card stands under some wire's reach").not.toBeNull();
    test.info().annotations.push({ type: "under a wire's reach", description: `${under!.control}, under "${under!.wire.slice(0, 80)}"` });
    await page.mouse.move(under!.x - 40, under!.y + 30);
    await page.mouse.move(under!.x, under!.y, { steps: 4 });
    await page.waitForTimeout(REST_DWELL + 150);
    expect(await answer(page), `no wire's words while the pointer rests on "${under!.control}", under the reach of "${under!.wire.slice(0, 60)}"`).toBeNull();
    await page.mouse.click(under!.x, under!.y);
    expect(await page.evaluate(() => (window as unknown as { pressedUnderAWire?: boolean }).pressedUnderAWire === true), `the press on "${under!.control}" is the control's own`).toBe(true);
    expect((await answer(page))?.pinned ?? false, "and pins no wire's words").toBe(false);
    await page.keyboard.press("Escape");
    await page.mouse.move(under!.x - 60, under!.y + 60);

    // The hand: over a wire's reach on the map's ground, and not on ground no wire reaches.
    const cursorAt = (x: number, y: number) => page.evaluate(({ x, y }) => getComputedStyle(document.elementFromPoint(x, y)!).cursor, { x, y });
    // A point on some wire's route, on the map's ground; other wires' reaches may hold it too in a picture this dense.
    const wire = await page.evaluate(() => {
      const view = document.querySelector("#view-map")!.getBoundingClientRect();
      for (const band of document.querySelectorAll<SVGPathElement>(".wire-band")) for (const at of [0.5, 0.35, 0.65, 0.2, 0.8]) {
        const point = band.getPointAtLength(band.getTotalLength() * at).matrixTransform(band.getScreenCTM()!);
        const hit = document.elementsFromPoint(point.x, point.y).find(element => !element.classList.contains("wire-hand"));
        const ground = !!hit && (hit.id === "view-map" || !!hit.closest("#map-viewport")) && !hit.closest(".node-card, .local-directory-closed, button, a, input, select, .connection-path");
        if (ground && point.x > view.left + 40 && point.x < view.right - 40 && point.y > view.top + 70 && point.y < view.bottom - 100) return { x: point.x, y: point.y };
      }
      return null;
    });
    expect(wire, "a wire in view on the map's ground").not.toBeNull();
    await page.mouse.move(wire!.x - 30, wire!.y - 30);
    await page.mouse.move(wire!.x, wire!.y, { steps: 3 });
    expect(await cursorAt(wire!.x, wire!.y), "the hand over a wire's reach").toBe("pointer");
    const bare = await page.evaluate(() => {
      const view = document.querySelector("#view-map")!.getBoundingClientRect();
      const bands = [...document.querySelectorAll<SVGPathElement>(".wire-band")], inverse = bands[0].getScreenCTM()!.inverse();
      for (let y = view.top + 80; y < view.bottom - 100; y += 24) for (let x = view.left + 30; x < view.right - 30; x += 24) {
        const hit = document.elementFromPoint(x, y), local = new DOMPoint(x, y).matrixTransform(inverse);
        const ground = !!hit && (hit.id === "view-map" || !!hit.closest("#map-viewport")) && !hit.closest(".node-card, .local-directory-closed, button, a, input, select, .connection-path");
        // Clear of every wire by more than twice its reach, so that a move to it leaves every reach behind.
        if (ground && !bands.some(band => band.isPointInStroke(local))
          && [[-14, 0], [14, 0], [0, -14], [0, 14]].every(([dx, dy]) => !bands.some(band => band.isPointInStroke(new DOMPoint(x + dx, y + dy).matrixTransform(inverse))))) return { x, y };
      }
      return null;
    });
    expect(bare, "ground that no wire reaches").not.toBeNull();
    await page.mouse.move(bare!.x, bare!.y, { steps: 3 });
    expect(await cursorAt(bare!.x, bare!.y), "no hand where no wire reaches").not.toBe("pointer");

    // Two wires whose reaches both hold a point that lies on the earlier of them in the document: the nearer answers.
    // Until 2026-11-22 the browser gave the point to the later band, however near the earlier wire ran. Each wire's whole
    // route is walked, a point every two of the screen's pixels (2026-11-29): five fixed fractions of each route found
    // such a point until this repository's picture of still-picture.ts gained a card on 2026-11-29, its wires moved, and
    // none of those 2,230 points held one, while 44 of its 446 wires hold 243 at points the fractions passed over. The
    // conditions are the ones the fractions met, asked cheapest first; a band whose box, grown by twice its stroke, misses
    // the point is not asked, since its stroke cannot hold it. A narrower stroke is asked of a copy of the band's route
    // made once beside it: a band's own width changed and put back at every point made the browser restyle the picture
    // at each. The first such point is found in about a second; a walk that finds none takes about seventy.
    const both = await page.evaluate(() => {
      const view = document.querySelector("#view-map")!.getBoundingClientRect();
      const bands = [...document.querySelectorAll<SVGPathElement>(".wire-band:not(.run-band)")];
      const boxes = new Map(bands.map(band => {
        const box = band.getBBox(), grow = 2 * (parseFloat(getComputedStyle(band).strokeWidth) || 0);
        return [band, { left: box.x - grow, right: box.x + box.width + grow, top: box.y - grow, bottom: box.y + box.height + grow }] as const;
      }));
      const mayHold = (band: SVGPathElement, local: DOMPoint): boolean => { const box = boxes.get(band)!; return local.x >= box.left && local.x <= box.right && local.y >= box.top && local.y <= box.bottom; };
      const copies = new Map<string, SVGPathElement>();
      const within = (band: SVGPathElement, width: string, local: DOMPoint): boolean => {
        const name = `${bands.indexOf(band)} ${width}`;
        let copy = copies.get(name);
        if (!copy) {
          copy = document.createElementNS("http://www.w3.org/2000/svg", "path");
          copy.setAttribute("d", band.getAttribute("d") ?? "");
          if (band.hasAttribute("transform")) copy.setAttribute("transform", band.getAttribute("transform")!);
          Object.assign(copy.style, { fill: "none", stroke: "transparent", strokeWidth: width, strokeLinecap: getComputedStyle(band).strokeLinecap, strokeLinejoin: getComputedStyle(band).strokeLinejoin, pointerEvents: "none" });
          band.after(copy);
          copies.set(name, copy);
        }
        return copy.isPointInStroke(local);
      };
      try {
        for (const [index, band] of bands.entries()) {
          const ctm = band.getScreenCTM();
          if (!ctm) continue;
          const inverse = ctm.inverse();
          const k = Math.hypot(ctm.a, ctm.b) || 1;
          // Scale-aware clearance: at least 2 screen px clear of any other wire so integer mouse pixel rounding
          // cannot turn a near-tie into the other wire being closer, while still inside its 12 screen px reach.
          const nearWidth = `${Math.max(3, 4 / k)}px`;
          const ownWidth = `${Math.max(2, 2 / k)}px`;
          const length = band.getTotalLength();
          for (let along = 0; along <= length; along += 2 / k) {
            const point = band.getPointAtLength(along).matrixTransform(ctm);
            const sx = Math.round(point.x), sy = Math.round(point.y);
            if (sx < view.left + 40 || sx > view.right - 340 || sy < view.top + 60 || sy > view.bottom - 160) continue;
            const local = new DOMPoint(sx, sy).matrixTransform(inverse);
            if (!within(band, ownWidth, local)) continue;
            const holders = bands.filter(other => other !== band && mayHold(other, local) && other.isPointInStroke(local));
            // A later band's reach holds the integer mouse pixel too, while its wire runs strictly farther from it.
            const later = holders.filter(other => bands.indexOf(other) > index);
            if (!later.length || holders.some(other => within(other, nearWidth, local))) continue;
            const hit = document.elementFromPoint(sx, sy);
            const ground = !!hit && (hit.id === "view-map" || !!hit.closest("#map-viewport")) && !hit.closest(".node-card, .local-directory-closed, button, a, input, select, .connection-path");
            if (ground) return { x: sx, y: sy, key: band.dataset.connectionKey!, later: later.length };
          }
        }
        return null;
      } finally {
        for (const copy of copies.values()) copy.remove();
      }
    });
    expect(both, "a point on one wire inside a later wire's reach").not.toBeNull();
    await page.mouse.move(both!.x - 30, both!.y - 30);
    await page.mouse.move(both!.x, both!.y, { steps: 3 });
    await page.waitForTimeout(REST_DWELL + 150);
    expect(await page.evaluate(() => document.querySelector<SVGElement>(".wire-band.wire-shown")?.dataset.connectionKey ?? null), "the wire the pointer is on answers, not the later one whose reach also holds it").toBe(both!.key);
    await context.close();
  });

  // The same rule for the folded picture a person meets first (Pin That Many Use, the default since 2026-12-04): a press
  // meant for a folder's count that a wire took would open no connected files and pin a wire's words instead, the fold's
  // worst possible fault. As drawn on the shelf sample no count stands in a wire's reach: what joins the pin to a closed
  // folder is a conduit (directory-conduits.ts), which takes no pointer, and the few wires between cards keep to the pin's
  // folder; with three more of its files pinned and `tests`' count pressed, the More of `tests/commands` did stand in one
  // (measured 2026-12-04). So the case lays a wire's route over the count itself, the band's route the reach is found by
  // (wire-reach.ts), as a picture denser than this one would: through the count and on to the map's ground beside it,
  // where the wire then answers, so that the reach is shown to hold the count. First a closed box's count, Open
  // Connected; then the count its press left on the folder's line, the press that folds it back.
  test("on the folded picture, a folder's count under a wire's reach takes the pointer before the wire does, opening and folding back", async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0 } } })
    });
    const page = await context.newPage();
    await page.goto(`${SHELF}?view=local&node=${encodeURIComponent(SHELF_HUB)}`);
    await page.locator(".local-placed").waitFor();
    await still(page);
    // The folded shelf arrival auto-fits to k ≈ 0.528, inside the schematic overview that hides closed-folder Show pills;
    // zoom in two steps (k ≈ 0.76, above the 0.67 exit scale) while keeping the folded picture framed in view.
    for (let press = 0; press < 2; press += 1) {
      await page.getByRole("button", { name: "Zoom In", exact: true }).click();
      await still(page);
    }
    await expect(page.locator("#tuning-hub-pins"), "the product's default picture, folded").toHaveValue("folders");
    /**
     * A wire's route laid through the first count of the given selector in view and on across the map's ground beside
     * it, on one line; the count's middle, a point of the ground on the route, and the route as laid. The press on the
     * count is heard on its own element before anything it does.
     */
    const laid = (count: string) => page.evaluate(count => {
      const view = document.querySelector("#view-map")!.getBoundingClientRect();
      const button = [...document.querySelectorAll<HTMLElement>(count)].find(each => {
        const box = each.getBoundingClientRect();
        return box.width > 4 && each.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && box.left > view.left + 20 && box.right < view.right - 20 && box.top > view.top + 16 && box.bottom < view.bottom - 16;
      });
      const band = document.querySelector<SVGPathElement>(".wire-band:not(.run-band)");
      if (!button || !band) return null;
      const box = button.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
      const approachY = y - 40 > view.top + 8 ? y - 40 : y + 40;
      const ground = (at: number): boolean => {
        const hit = document.elementsFromPoint(at, y).find(element => !element.classList.contains("wire-band") && !element.classList.contains("wire-hand"));
        return !!hit && (hit.id === "view-map" || !!hit.closest("#map-viewport")) && !hit.closest(".node-card, .local-directory-closed, .local-directory-label, button, a, input, select, .connection-path");
      };
      // Ground on the count's line, at least 40 px clear of it, to either side.
      let free: number | null = null;
      for (let step = 40; free === null && step < 600; step += 4) for (const at of [x - step, x + step]) if (free === null && at > view.left + 20 && at < view.right - 20 && ground(at)) free = at;
      if (free === null) return null;
      // In the picture's own units, as the page reads a route (wire-answers.ts's bandUnder): its drawing's, not the band's.
      const inverse = band.ownerSVGElement!.getScreenCTM()!.inverse(), from = new DOMPoint(free, y).matrixTransform(inverse), to = new DOMPoint(x + Math.sign(x - free) * 20, y).matrixTransform(inverse);
      band.setAttribute("d", `M ${from.x} ${from.y} L ${to.x} ${to.y}`);
      button.addEventListener("click", () => { (window as unknown as { pressedUnderAWire?: boolean }).pressedUnderAWire = true; }, { once: true, capture: true });
      return { x, y, approachY, ground: free, route: band.getAttribute("d")!, key: band.dataset.connectionKey!, what: button.getAttribute("aria-label") ?? "" };
    }, count);
    const route = (key: string) => page.evaluate(key => document.querySelector<SVGElement>(`.wire-band[data-connection-key="${CSS.escape(key)}"]`)?.getAttribute("d") ?? null, key);
    // `src/cli`'s: its two files drawn, its line has room for its name and the count that folds them back.
    for (const [count, what] of [['.local-directory-closed[data-directory="src/cli"] .local-directory-joined button', "a closed box's count"], ['.local-directory-label[data-directory="src/cli"] .local-directory-joined button[aria-pressed="true"]', "the count its press left on the folder's line"]] as const) {
      await panIntoView(page, page.locator(count).first());
      await parkPointer(page);
      await still(page);
      const under = await laid(count);
      expect(under, `${what} in view, with ground beside it for a wire's route`).not.toBeNull();
      // On the ground, the laid wire answers: the reach is its route's.
      await page.mouse.move(under!.ground, under!.approachY);
      await page.mouse.move(under!.ground, under!.y, { steps: 3 });
      await page.waitForTimeout(REST_DWELL + 150);
      expect(await answer(page), `the laid wire answers on the ground beside ${what}`).not.toBeNull();
      expect(await page.evaluate(() => document.querySelector<SVGElement>(".wire-band.wire-shown")?.dataset.connectionKey ?? null), "and the wire answering is the laid one").toBe(under!.key);
      // On the count, under the same reach: no wire's words, and the press its own.
      await page.mouse.move(under!.x, under!.y, { steps: 6 });
      await page.waitForTimeout(REST_DWELL + 150);
      expect(await route(under!.key), "the route still as laid").toBe(under!.route);
      expect(await answer(page), `no wire's words while the pointer rests on ${what}, "${under!.what}"`).toBeNull();
      await page.evaluate(() => { (window as unknown as { pressedUnderAWire?: boolean }).pressedUnderAWire = false; });
      await page.mouse.down();
      expect(await route(under!.key), "the route still as laid at the press").toBe(under!.route);
      await page.mouse.up();
      expect(await page.evaluate(() => (window as unknown as { pressedUnderAWire?: boolean }).pressedUnderAWire === true), `the press on ${what} is its own`).toBe(true);
      expect((await answer(page))?.pinned ?? false, "and pins no wire's words").toBe(false);
      await still(page);
    }
    // Opened, then folded back: no count stands pressed.
    await expect(page.locator(".local-directory-joined button[aria-pressed='true']")).toHaveCount(0);
    await context.close();
  });

  // The hand over a wire's reach is a spot that stands under the pointer (wire-answers.ts, `.wire-hand`). The one way it
  // could cost a reader a control: the pointer rests in a wire's reach on the ground, the picture moves under it without
  // the pointer moving, a card's control comes to stand under the pointer, and the reader presses without moving. The
  // spot is taken away whenever the picture moves or is drawn again, and this case does exactly that.
  test("the hand's spot is gone when the picture moves under a resting pointer: a control brought under the pointer by a zoom takes the press", async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
    await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...EVERY_CARD, searchStarts: 0 } } })
    });
    const page = await context.newPage();
    // Every connected file a card (EVERY_CARD): the dense picture this case reads, which Pin That Many Use folds by default since 2026-12-04.
    await page.goto(`/?view=local&node=${encodeURIComponent("tests/e2e/still-picture.ts")}`);
    await page.locator(".local-placed").waitFor();
    await still(page);
    const camera = () => page.evaluate(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")!).transform); return { k: m.a, x: m.e, y: m.f }; });
    // The keyboard's press of a zoom button, which moves no pointer.
    const zoom = async (name: "Zoom In" | "Zoom Out") => {
      await page.getByRole("button", { name, exact: true }).focus();
      await page.keyboard.press("Enter");
      await still(page);
    };
    // At overview the entire card takes a press. Get both zoom destinations into the range with individual buttons.
    const viewport = page.locator("#map-viewport");
    for (let i = 0; i < 12 && await viewport.getAttribute("data-card-lod") === "schematic"; i++) await zoom("Zoom In");
    await expect(viewport).not.toHaveAttribute("data-card-lod", "schematic");
    await zoom("Zoom In");
    // One press in and back, to learn where a press in puts each point of the screen; also try Zoom Out if no button
    // center sweeps onto a wire's reach on Zoom In alone as this repository's own graph grows.
    const before = await camera();
    await zoom("Zoom In");
    const closer = await camera();
    await zoom("Zoom Out");
    const back = await camera();
    expect([Math.abs(back.k - before.k) < 1e-6, Math.abs(back.x - before.x) < 0.5, Math.abs(back.y - before.y) < 0.5], "a press in and a press out return the camera").toEqual([true, true, true]);
    const findSweptControl = (target: { k: number; x: number; y: number }) => page.evaluate(({ before, target }) => {
      const view = document.querySelector("#view-map")!.getBoundingClientRect(), layer = document.querySelector<HTMLElement>("#map-viewport")!;
      // A screen point belongs to a point of the map; the camera's two transforms say where that point goes.
      const origin = { x: layer.getBoundingClientRect().left - before.x, y: layer.getBoundingClientRect().top - before.y };
      const bands = [...document.querySelectorAll<SVGPathElement>(".wire-band")], inverse = bands[0]?.getScreenCTM()?.inverse();
      if (!inverse) return null;
      for (const control of document.querySelectorAll<HTMLElement>("#map-container .node-card button")) {
        const box = control.getBoundingClientRect();
        if (box.width < 8 || box.height < 6 || getComputedStyle(control).visibility !== "visible") continue;
        for (const frac of [0.5, 0.2, 0.8]) {
          const now = { x: box.left + box.width * frac, y: box.top + box.height / 2 };
          const then = { x: origin.x + target.x + (now.x - origin.x - before.x) * target.k / before.k, y: origin.y + target.y + (now.y - origin.y - before.y) * target.k / before.k };
          if (then.x < view.left + 30 || then.x > view.right - 30 || then.y < view.top + 80 || then.y > view.bottom - 100) continue;
          const hit = document.elementFromPoint(then.x, then.y);
          const ground = !!hit && (hit.id === "view-map" || !!hit.closest("#map-viewport")) && !hit.closest(".node-card, .local-directory-closed, button, a, input, select, .connection-path");
          if (!ground || !bands.some(band => band.isPointInStroke(new DOMPoint(then.x, then.y).matrixTransform(inverse)))) continue;
          control.dataset.broughtUnder = "true";
          control.addEventListener("click", () => { (window as unknown as { pressedAfterTheMove?: boolean }).pressedAfterTheMove = true; }, { once: true, capture: true });
          return { x: then.x, y: then.y, control: control.getAttribute("aria-label") ?? control.className };
        }
      }
      return null;
    }, { before, target });
    let moveZoom: "Zoom In" | "Zoom Out" = "Zoom In";
    let chosen = await findSweptControl(closer);
    if (!chosen) {
      await zoom("Zoom Out");
      const farther = await camera();
      await zoom("Zoom In");
      moveZoom = "Zoom Out";
      chosen = await findSweptControl(farther);
    }
    expect(chosen, "a control that a zoom press will bring under a point now in a wire's reach on the ground").not.toBeNull();
    await page.mouse.move(chosen!.x - 30, chosen!.y - 30);
    await page.mouse.move(chosen!.x, chosen!.y, { steps: 3 });
    await expect(page.locator(".wire-hand"), "the hand's spot stands under the pointer in the wire's reach").toBeVisible();
    await zoom(moveZoom);
    // The control stands at the pointer's point now, and nothing of a wire stands over it.
    const under = await page.evaluate(({ x, y }) => { const hit = document.elementFromPoint(x, y); return { control: !!hit?.closest("[data-brought-under]"), what: hit ? `${hit.tagName.toLowerCase()}.${[...hit.classList].join(".")}` : "" }; }, chosen!);
    expect(under, `"${chosen!.control}" stands at the pointer after the picture moved`).toEqual({ control: true, what: under.what });
    // The press, with no move before it.
    await page.mouse.down();
    await page.mouse.up();
    expect(await page.evaluate(() => (window as unknown as { pressedAfterTheMove?: boolean }).pressedAfterTheMove === true), `the press is "${chosen!.control}"'s own`).toBe(true);
    expect((await answer(page))?.pinned ?? false, "and pins no wire's words").toBe(false);
    await context.close();
  });

  test("a drag begun on a wire pans the map and pins nothing", async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page } = await visit(browser, {});
    const wire = await bandPoint(page);
    expect(wire).not.toBeNull();
    const before = await transformOf(page);
    await page.mouse.move(wire!.x, wire!.y);
    await page.mouse.down();
    await page.mouse.move(wire!.x - 60, wire!.y - 30, { steps: 10 });
    expect(await answer(page), "a drag shows no words").toBeNull();
    await page.mouse.up();
    await still(page);
    const after = await transformOf(page);
    expect(after, "the map panned").not.toBe(before);
    const shift = (transform: string) => transform.match(/translate3d?\(([-\d.]+)px, ([-\d.]+)px/)!.slice(1).map(Number);
    const [x0, y0] = shift(before), [x1, y1] = shift(after);
    expect(x1 - x0).toBeLessThan(-40);
    expect(y1 - y0).toBeLessThan(-15);
    expect(await answer(page), "nor pinned").toBeNull();
    await context.close();
  });

  test("the keyboard walks from a card to its wires, whose words show at once, and back by Escape", async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page } = await visit(browser, {});
    const card = "PaymentService/Data/PaymentsContext.cs";
    await page.locator(`#map-container .node-card[data-id="${card}"]`).focus();
    await page.keyboard.press("ArrowRight");
    const focused = await page.evaluate(() => { const element = document.activeElement as HTMLElement | null; return element?.classList.contains("wire-band") ? { target: element.dataset.targetId, name: element.getAttribute("aria-label") } : null; });
    expect(focused?.target, "a wire leaving the card on the right, which it offers").toBe(card);
    const words = await answer(page);
    expect(words?.pinned).toBe(false);
    expect(focused?.name).toContain("uses PaymentsContext.cs");
    await expect(page.locator(".wire-answer .reference-pair-end:first-child > span")).toHaveText("PaymentsContext.cs");
    await expect(page.locator(".wire-answer .reference-pair-join")).toHaveText("is used by");
    await page.keyboard.press("Enter");
    expect((await answer(page))?.pinned).toBe(true);
    await page.keyboard.press("Escape");
    expect((await answer(page))?.pinned, "the first Escape lets go of the pin; the focus stays").toBe(false);
    await page.keyboard.press("Escape");
    await expect.poll(() => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.id)).toBe(card);
    await expect.poll(() => answer(page)).toBeNull();
    await context.close();
  });

  test("walking the wires of a fitted card keeps the map still until the canvas takes the arrows", async ({ page }) => {
    const card = "Gateway/Controllers/PaymentsController.cs";
    await page.goto(`${ESTATE}?view=local&node=${encodeURIComponent(card)}`);
    const start = page.locator(`.node-card[data-id="${card}"]`);
    await start.waitFor();
    await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
    await still(page);
    await start.focus();
    const fitted = await transformOf(page);
    const wire = () => page.locator(".wire-band:focus").getAttribute("data-connection-key");
    await page.keyboard.press("ArrowLeft");
    const first = await wire();
    expect(first).toBeTruthy();
    await page.keyboard.press("ArrowDown");
    expect(await wire()).not.toBe(first);
    expect(await transformOf(page)).toBe(fitted);
    await page.keyboard.press("ArrowUp");
    expect(await wire()).toBe(first);
    await page.keyboard.press("Escape");
    await expect(start).toBeFocused();
    expect(await transformOf(page)).toBe(fitted);
    await page.locator("#view-map").focus();
    await page.keyboard.press("ArrowDown");
    expect(await transformOf(page)).not.toBe(fitted);
  });

  async function fittedFile(page: Page, nodeId: string, site = "/", connections = false): Promise<void> {
    const state = linkCode({ subject: nodeId, held: [nodeId], connections });
    await page.goto(`${site}?s=${state}`);
    await page.locator(`.node-card[data-id="${nodeId}"]`).waitFor();
    await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
    await page.mouse.move(1, 1);
    await localMapStill(page);
  }

  test("one diagram for a return type and two parameters, one choice per reference and Back to the original pin", async ({ page }) => {
    // dependencies.ts declares mergeDependencyEntries(base: DependencyEntry[], extras: DependencyEntry[]): DependencyEntry[].
    const file = "packages/engine/src/live-docs/dependencies.ts";
    await fittedFile(page, file);
    const band = page.locator('.wire-band:not(.run-band)[aria-label*="mergeDependencyEntries uses coreTypes.ts: DependencyEntry"]');
    await band.focus();
    await expect(page.locator(".wire-answer")).toContainText("3 references");
    await page.keyboard.press("Enter");
    const pair = page.locator(".wire-answer .reference-pair");
    await expect(pair).toHaveCount(1);
    await expect(pair.locator(".reference-pair-row")).toHaveText(["DependencyEntry", "mergeDependencyEntries"]);
    const follow = pair.getByRole("button");
    await expect(follow).toHaveCount(3);
    for (const label of ["Returns", "Parameter · base", "Parameter · extras"]) {
      await page.keyboard.press("Tab");
      await expect(pair.getByRole("button", { name: new RegExp(label) })).toBeFocused();
    }
    await page.keyboard.press("Enter");
    await expect(page.locator("#pathfind-status")).toHaveText("Parameter · extras");
    await localMapStill(page);
    await expect(page.locator(".node-card")).toHaveCount(2);
    expect(linkOf(page).via).toBeTruthy();
    await band.focus();
    await page.keyboard.press("Enter");
    await expect(pair.locator(".reference-pair-label")).toHaveText("Parameter · extras");
    await expect(follow).toHaveCount(0);
    await page.goBack();
    await expect(page.locator("#path-report")).toBeHidden();
    await expect(page.locator(".wire-answer")).toBeHidden();
    await expect(band).toHaveAccessibleName(/3 references$/u);
    expect(linkOf(page).pins).toEqual([file]);
  });

  test("the default path import reaches the offering file and a documentation citation offers no Follow", async ({ page }) => {
    // generatorCore.ts imports path as the default from enginePath. There is no named offering row.
    await fittedFile(page, "packages/generator/src/generatorCore.ts");
    const wire = page.locator('.wire-band:not(.run-band)[aria-label^="generatorCore.ts uses enginePath.ts"]');
    await expect(wire).toHaveAccessibleName("generatorCore.ts uses enginePath.ts, 1 reference");
    await wire.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".wire-answer .reference-pair-end:first-child")).toHaveText("enginePath.ts");
    await expect(page.locator(".wire-answer .follow")).toHaveAccessibleName(/→ enginePath\.ts \(Import/u);
    await fittedFile(page, "packages/explorer/src/client/pathfind.ts", "/", true);
    // The same document cites both files named pathfind.ts, the pinned one and one it brought in. The two controls must sound different.
    const citations = page.locator('.wire-band:not(.run-band)[aria-label*="architectural-decisions.md cites "]');
    await expect(citations.and(page.locator('[aria-label*="live-docs/pathfind.ts"]'))).toHaveCount(1);
    const citation = citations.and(page.locator('[aria-label*="client/pathfind.ts"]'));
    await citation.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".wire-answer .follow")).toHaveCount(0);
    await page.keyboard.press("Tab");
    await expect(page.locator(".wire-answer .close")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(citation).toBeFocused();
    expect((await answer(page))?.pinned).toBe(false);
  });

  test("the narrowest phone keeps the complete configuration address and Follow above its toolbar", async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 320, height: 844 }, hasTouch: true });
    await fittedFile(page, "Gateway/Web.config", ESTATE);
    const band = page.locator('.wire-band:not(.run-band)[aria-label*="Web.config · PaymentHub uses App.config"]');
    const point = await band.evaluate((line: SVGPathElement) => {
      const middle = line.getPointAtLength(line.getTotalLength() / 2).matrixTransform(line.getScreenCTM()!);
      return { x: middle.x, y: middle.y };
    });
    await page.touchscreen.tap(point.x, point.y);
    const panel = page.locator(".wire-answer");
    await expect(panel.locator(".reference-pair-row")).toHaveText(["net.tcp://hub.onprem.example:8731/PaymentHub", "PaymentHub"]);
    await expect(panel.locator(".reference-pair-end > span")).toHaveText(["App.config", "Web.config"]);
    const box = (await panel.boundingBox())!;
    expect(box.y + box.height).toBeLessThan((await page.locator(".perspective-controls:visible").boundingBox())!.y);
    await panel.locator(".follow").tap();
    await expect(page.locator("#pathfind-status")).toHaveText("From configuration");
    await page.close();
  });

  test("the arrow keys go the way they point on the page, in a picture as laid out and in one mirrored", async ({ browser }) => {
    test.setTimeout(120_000);
    // Judged by where things stand on the screen, not by which end of a wire is which: Right from a card takes a wire
    // that reaches beyond the card's right edge, and Right again a card standing to the right; Left likewise. Mirrored
    // (the map's mirror button, 2026-11-22), what uses stands at the left, and the keys still mean the page's sides.
    for (const reads of ["offersFirst", "usesFirst"] as const) {
      const { context, page } = await visit(browser, { reads });
      const card = "PaymentService/Data/PaymentsContext.cs";
      if (reads === "usesFirst") await expect(page.locator("#map-viewport")).toHaveAttribute("data-reads", "usesFirst");
      const focused = () => page.evaluate(() => {
        const element = document.activeElement as HTMLElement, box = element.getBoundingClientRect();
        return { x: box.left + box.width / 2, left: box.left, right: box.right, band: element.classList.contains("wire-band"), id: element.dataset.id ?? null };
      });
      for (const [key, sign] of [["ArrowRight", 1], ["ArrowLeft", -1]] as const) {
        await page.locator(`#map-container .node-card[data-id="${card}"]`).focus();
        const from = await focused();
        await page.keyboard.press(key);
        const wire = await focused();
        expect(wire.band, `${reads}, ${key}: a wire takes the focus`).toBe(true);
        if (sign > 0) expect(wire.right, `${reads}, ${key}: the wire reaches beyond the card's right edge`).toBeGreaterThan(from.right + 4);
        else expect(wire.left, `${reads}, ${key}: the wire reaches beyond the card's left edge`).toBeLessThan(from.left - 4);
        await page.keyboard.press(key);
        const to = await focused();
        expect(to.band, `${reads}, ${key} again: on to a card`).toBe(false);
        expect(to.id, `${reads}, ${key} again: another card`).not.toBe(card);
        expect(sign * (to.x - from.x), `${reads}, ${key} again: the card at that end stands on that side`).toBeGreaterThan(0);
      }
      await context.close();
    }
  });

  test("a gathered wire's band speaks the user-as-subject sentence in place of the wire's own name", async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page } = await visit(browser, {});
    const gathered = await page.evaluate(() => [...document.querySelectorAll<SVGPathElement>("#map-connections .wire-band")]
      .filter(band => JSON.parse(JSON.parse(band.dataset.connectionKey!)[0])[1] === "gathered")
      .map(band => ({ name: band.getAttribute("aria-label"), wire: document.querySelector(`#map-connections [data-connection-key="${CSS.escape(JSON.parse(band.dataset.connectionKey!)[0])}"]`)?.getAttribute("aria-label") ?? null })));
    expect(gathered.length, "the opened directory's pair lines").toBeGreaterThan(0);
    for (const line of gathered) {
      expect(line.name).toMatch(/^\S+ uses \S+.*, \d+ references?$/);
      expect(line.name).not.toContain("offers");
      expect(line.wire, "the wire itself is not named twice").toBeNull();
    }
    await context.close();
  });
});

test.describe("the design audit with both levers on", () => {
  /**
   * The map's words with every wire banded and marked: none collide or are cut. Then a wire's words pinned: none of the
   * panel's own words are cut, and the panel covers neither of the names it speaks of. The panel floats over the map, as
   * the World Map's does, so what it covers elsewhere is not a collision.
   */
  async function audit(page: Page, offscreen = false): Promise<void> {
    const boxes = await textBoxes(page, LOCAL_MAP.text);
    expect(boxes.length).toBeGreaterThan(4);
    const overlaps = overlapsAmong(boxes);
    const cut = await truncations(page, LOCAL_MAP.text);
    expect(overlaps.length + cut.length, describeFaults(overlaps, cut)).toBe(0);
    const wire = await bandPoint(page, offscreen);
    expect(wire).not.toBeNull();
    await page.mouse.move(wire!.x, wire!.y);
    await page.mouse.down();
    await page.mouse.up();
    expect((await answer(page))?.pinned).toBe(true);
    const labels = [".wire-answer .h", ".wire-answer .via", ".wire-answer .reference-pair-row",
      ".wire-answer .reference-pair-end > span", ".wire-answer .reference-pair-label", ".wire-answer .follow"];
    expect((await textBoxes(page, labels)).length).toBeGreaterThan(0);
    const panelCut = await truncations(page, labels);
    expect(panelCut.length, describeFaults([], panelCut)).toBe(0);
    const covered = await page.evaluate(({ sourceId, targetId }) => {
      const panel = document.querySelector(".wire-answer")!.getBoundingClientRect();
      return [sourceId, targetId].filter(id => {
        const name = document.querySelector(`#map-container .node-card[data-id="${CSS.escape(id)}"] .local-file-name`)?.getBoundingClientRect();
        return name && name.width > 0 && name.right > panel.left && name.left < panel.right && name.bottom > panel.top && name.top < panel.bottom;
      });
    }, wire!);
    expect(covered, "the end cards' names stay in sight").toEqual([]);
    if (offscreen) {
      const partner = await page.evaluate(ends => ends.find(id => id !== document.querySelector<HTMLElement>(".node-card.local-focus")?.dataset.id), [wire!.sourceId, wire!.targetId]);
      const portal = page.locator(`.map-exit-portal[data-partner-id="${partner}"]`);
      await expect(portal).toBeVisible();
      const button = (await portal.boundingBox())!;
      const answer = (await page.locator(".wire-answer").boundingBox())!;
      expect(button.x + button.width <= answer.x || button.x >= answer.x + answer.width
        || button.y + button.height <= answer.y || button.y >= answer.y + answer.height,
      "the edge control for the other file stays clear of the answer").toBe(true);
      await portal.click();
      await localMapSettled(page);
      await expect(page.locator(`.node-card[data-id="${partner}"] .local-file-name`)).toBeInViewport({ ratio: 1 });
    }
  }

  test("on the estate's PaymentService with Data opened", async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page } = await visit(browser, { directionMarks: "along" });
    await audit(page);
    await context.close();
  });

  // The wide window reads every connection, the narrow one the file's own, where a wire to a card out of view runs clear.
  for (const width of [1280, 1080]) test(`on this repository's pathfind.ts at reading size (${width})`, async ({ browser }) => {
    test.setTimeout(90_000);
    const context = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1 });
    await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0, directionMarks: "against" } }, ...(width === 1080 ? {} : EVERY_CONNECTION) })
    });
    const page = await context.newPage();
    await page.goto(`/?view=local&node=${encodeURIComponent("packages/engine/src/live-docs/pathfind.ts")}`);
    await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
    await still(page);
    await audit(page, width === 1080);
    await context.close();
  });
});

test.describe("Direction Marks", () => {
  /** For each wire with marks: whether every chevron points along the wire's way from its offering end, by its route. */
  const pointing = (page: Page): Promise<Array<{ marks: number; along: boolean[] }>> => page.evaluate(() => {
    return [...document.querySelectorAll<SVGPathElement>("#map-connections path.connection-path[d]:not(.back-route):not(.bundle-run)")].flatMap(path => {
      const parts = (path.getAttribute("d") ?? "").split("M").map(part => part.trim()).filter(Boolean);
      if (!parts.length) return [];
      const numbers = (text: string) => (text.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      const route = numbers(parts[0]);
      const from = { x: route[0], y: route[1] }, to = { x: route.at(-2)!, y: route.at(-1)! };
      const marks = parts.slice(1).map(numbers);
      if (!marks.length) return [{ marks: 0, along: [] }];
      // A chevron's point leads its arms; along the wire, it leads toward the far end of the stretch it stands on, read
      // by the route's general way from its offering end to its using end.
      const way = { x: to.x - from.x, y: to.y - from.y };
      return [{ marks: marks.length, along: marks.map(m => ((m[2] - (m[0] + m[4]) / 2) * way.x + (m[3] - (m[1] + m[5]) / 2) * way.y) > 0) }];
    });
  });

  for (const marks of ["none", "along", "against"] as const) {
    test(`${marks}: ${marks === "none" ? "no wire has a mark" : marks === "along" ? "every mark points from what is offered to what uses it" : "every mark points from the user to what it uses"}`, async ({ browser }) => {
      test.setTimeout(90_000);
      const { context, page } = await visit(browser, { directionMarks: marks });
      const wires = await pointing(page);
      expect(wires.length).toBeGreaterThan(0);
      if (marks === "none") {
        expect(wires.every(wire => wire.marks === 0)).toBe(true);
      } else {
        expect(wires.filter(wire => wire.marks > 0).length, "most wires hold a mark").toBeGreaterThan(wires.length / 2);
        // The general way of a route is a fair reading of a chevron's way on the wires across a gutter, which these are.
        const all = wires.flatMap(wire => wire.along);
        expect(all.filter(along => along === (marks === "along")).length / all.length).toBeGreaterThan(0.9);
      }
      await context.close();
    });
  }
});

test("Wire Answers stays silent during arrival camera easing and opens cleanly once resting on a still wire", async ({ browser }) => {
  test.setTimeout(90_000);
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0, arrivalRest: 0.4 } } })
  });
  const page = await context.newPage();
  await page.goto(`/?view=local&node=${encodeURIComponent("packages/explorer/src/client/pathfind.ts")}`);
  await page.waitForSelector("#map-container .node-card.local-focus", { timeout: 20_000 });
  // Wait until the initial settle finishes and arrival enters its reading rest before picking a wire on screen.
  await expect.poll(() => page.evaluate(() => document.querySelector<HTMLElement>("#map-container")?.dataset.arrival ?? null), { timeout: 10_000, intervals: [20] }).toBe("resting");
  // Hold the pointer over a wire as the arrival eases out from reading scale to connections look.
  const wireBefore = await bandPoint(page);
  expect(wireBefore, "a wire in view before arrival eases").not.toBeNull();
  await page.mouse.move(wireBefore!.x, wireBefore!.y);
  let sawEasing = false;
  let tooltipDuringMotion = false;
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const sample = await page.evaluate(() => {
      const map = document.querySelector<HTMLElement>("#map-container");
      const panel = document.querySelector<HTMLElement>(".wire-answer");
      return {
        arrival: map?.dataset.arrival ?? null,
        camera: map?.dataset.camera ?? null,
        shown: !!panel && !panel.hidden
      };
    });
    if (sample.arrival === "easing") sawEasing = true;
    if ((sample.camera === "moving" || sample.arrival === "easing") && sample.shown) tooltipDuringMotion = true;
    if (sawEasing && !sample.arrival && !sample.camera) break;
    await page.waitForTimeout(40);
  }
  expect(sawEasing, "observed arrival easing phase").toBe(true);
  expect(tooltipDuringMotion, "no Wire Answers tooltip spawns while the camera is easing").toBe(false);
  expect(await answer(page), "no stuck tooltip right as arrival finishes").toBeNull();
  // Once still, moving onto a wire and resting spawns Wire Answers normally.
  await still(page);
  const wireAfter = await bandPoint(page);
  expect(wireAfter, "a wire in view after arrival settles").not.toBeNull();
  await page.mouse.move(wireAfter!.x, wireAfter!.y, { steps: 3 });
  await page.waitForTimeout(REST_DWELL + 150);
  expect(await answer(page), "tooltip opens after resting on a still wire").not.toBeNull();
  await context.close();
});
