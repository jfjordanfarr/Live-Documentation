import { expect, test, type Page } from "@playwright/test";

import { folderAddress, type LinkAsk, linkCode, linkOf } from "./link-state";
import { dragBy, LOCAL_MAP, localMapSettled, localMapStill, panIntoView } from "./still-picture";

/**
 * Journeys on the 2D map that have to leave a person where they were: a strip of the page that grows, a file followed and
 * left again, a menu opened by touch, a drag on a phone. Each asks that what was acted on stays in sight and that nothing
 * is pinned that nobody pinned.
 */
const payment = "tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs";
const pathfind = "packages/engine/src/live-docs/pathfind.ts";
const url = (ask: LinkAsk, base = "/"): string => `${base}?s=${linkCode({ start: "cards", ...ask })}`;
const entry = url({ subject: payment });

/** Layout completion alone does not mean the camera's following arrival has finished. */
async function stableSubject(page: Page): Promise<{ x: number; y: number; width: number; height: number; scale: number }> {
  return page.evaluate(async () => {
    let previous = "", since = performance.now();
    const deadline = since + 8000;
    while (performance.now() < deadline) {
      await new Promise(requestAnimationFrame);
      const title = document.querySelector(".node-card.local-focus .node-title");
      const camera = document.querySelector("#map-viewport");
      if (!title || !camera) continue;
      const box = title.getBoundingClientRect(), transform = getComputedStyle(camera).transform;
      const value = JSON.stringify([box.x, box.y, box.width, box.height, transform]);
      const moving = document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.moving === "true";
      if (value !== previous || moving) { previous = value; since = performance.now(); }
      if (performance.now() - since > 180) {
        const frame = document.querySelector("#view-map")!.getBoundingClientRect();
        if (box.left < frame.left || box.right > frame.right || box.top < frame.top || box.bottom > frame.bottom) {
          throw new Error(`Stable subject lies outside frame: ${JSON.stringify({ title: box.toJSON(), frame: frame.toJSON(), transform })}`);
        }
        return { x: box.x, y: box.y, width: box.width, height: box.height, scale: new DOMMatrix(transform).a };
      }
    }
    throw new Error("The native subject and camera did not settle together");
  });
}

test("header growth does not pull a deliberately offscreen title back into view", async ({ page }) => {
  await page.goto(entry);
  const title = page.locator(`.node-card[data-id="${payment}"] .node-title`);
  await title.waitFor();
  await localMapSettled(page);
  const frame = (await page.locator("#view-map").boundingBox())!;
  const start = (await title.boundingBox())!;
  await dragBy(page, LOCAL_MAP, 0, frame.y - start.y - 12);
  const before = (await title.boundingBox())!;
  expect(before.y).toBeLessThan(frame.y);
  // Resize the actual header without a navigation action that would choose another held identity (since 2026-12-18
  // `#frame-header` holds the fixed 48 px desktop height, so padding `.search-bar` no longer grows it).
  await page.locator("#frame-header").evaluate(element => { (element as HTMLElement).style.height = "96px"; });
  await expect.poll(async () => (await page.locator("#view-map").boundingBox())!.y).toBeGreaterThan(frame.y);
  await expect.poll(async () => Math.abs((await title.boundingBox())!.y - before.y)).toBeLessThan(1);
});

test("a growing pin header keeps a previously visible acted-on title below its new edge", async ({ page }) => {
  // With navigation open the destination wraps at 800px. At 900px both fields fit on one row.
  await page.setViewportSize({ width: 800, height: 700 });
  await page.goto(entry);
  const subject = page.locator(`.node-card[data-id="${payment}"]`);
  await subject.waitFor();
  await localMapSettled(page);
  await stableSubject(page);
  const before = (await subject.locator(".node-title").boundingBox())!;
  const oldFrame = (await page.locator("#view-map").boundingBox())!;
  expect(before.y).toBeGreaterThanOrEqual(oldFrame.y);
  await subject.getByRole("button", { name: "Pin PaymentService.cs", exact: true }).click();
  await expect.poll(async () => (await page.locator("#view-map").boundingBox())!.y, { message: "the path's own field takes a second row above the map" }).toBeGreaterThan(oldFrame.y);
  await localMapStill(page);
  await expect.poll(async () => (await subject.locator(".node-title").boundingBox())!.y).toBeGreaterThanOrEqual((await page.locator("#view-map").boundingBox())!.y);
  const after = (await subject.locator(".node-title").boundingBox())!;
  expect(after.x).toBeCloseTo(before.x, 0);
  expect(linkOf(page).pins).toEqual([payment]);
});

test.describe("a cycle", () => {
  // Every connection of the estate's PaymentService, where a service, its context and its settings use each other in turn.
  const service = "PaymentService/PaymentService.cs", config = "PaymentService/App.config";
  const cycle = "PaymentService.cs → PaymentsContext.cs → App.config → PaymentService.cs";
  const cue = (page: Page) => page.locator(`.node-card[data-id="${service}"] .local-back-references`);
  const menu = (page: Page) => page.getByRole("menu", { name: "Connections returning in a cycle", exact: true });
  test.beforeEach(async ({ page }) => {
    await page.goto(url({ held: ["PaymentService", "PaymentService/Data"].map(folderAddress), connections: true }, "/samples/estate/"));
    await cue(page).waitFor();
    await localMapStill(page);
  });

  test("a card's count of returning connections names the cycle and leads to the file it returns from, pinning nothing, and Back returns to the picture it opened as", async ({ page }) => {
    const picture = () => page.locator("#map-container .node-card").evaluateAll(cards => Object.fromEntries(cards.map(card => {
      const { x, y, width } = card.getBoundingClientRect();
      return [(card as HTMLElement).dataset.id!, { x, y, width }];
    })));
    const before = await picture();
    await panIntoView(page, cue(page));
    await cue(page).click();
    await expect(menu(page).getByRole("menuitem")).toHaveCount(1);
    await expect(menu(page)).toContainText(`File dependency cycle: ${cycle}`);
    await menu(page).getByRole("menuitem", { name: /^App\.config/u }).click();
    await expect(page.locator(".node-card.local-focus")).toHaveAttribute("data-id", config);
    await localMapStill(page);
    await expect(page.locator(`.node-card[data-id="${config}"] .local-file-name`)).toBeInViewport({ ratio: 1 });
    expect(linkOf(page).pins).toEqual([]);
    await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
    await page.goBack();
    await cue(page).waitFor();
    await localMapStill(page);
    const returned = await picture();
    expect(Object.keys(returned).sort()).toEqual(Object.keys(before).sort());
    // The way there and the way back measure the same picture a card's ring apart, which nobody sees.
    for (const [file, place] of Object.entries(before)) for (const side of ["x", "y", "width"] as const) {
      expect(Math.abs(returned[file][side] - place[side]), `${file}: ${side}`).toBeLessThanOrEqual(4);
    }
  });

  test("the same is said by keyboard, and Escape gives the focus back", async ({ page }) => {
    await page.keyboard.press("Tab");
    await cue(page).focus();
    await page.keyboard.press("Enter");
    await expect(menu(page).getByRole("menuitem")).toHaveCount(1);
    await expect(menu(page).getByRole("menuitem")).toContainText("App.config uses PaymentService");
    await expect(menu(page).getByRole("menuitem")).toContainText(cycle);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(cue(page)).toBeFocused();
  });
});

test.describe("phone reading", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("a held card's title and every one of its names stand inside the frame, however many there are", async ({ page }) => {
    await page.goto(url({ held: [pathfind] }));
    const card = page.locator(`.node-card[data-id="${pathfind}"]`);
    await card.waitFor();
    await localMapStill(page);
    const outside = await card.evaluate(element => [...element.querySelectorAll(".local-file-name, .symbol-label")]
      .filter(name => { const { left, right } = name.getBoundingClientRect(); return left < 0 || right > window.innerWidth; }).map(name => name.textContent));
    expect(outside).toEqual([]);
  });

  test("Back from a file beside it returns to it, with the file that was pressed still where the finger left it", async ({ page }) => {
    await page.goto(entry);
    const subject = page.locator(`.node-card[data-id="${payment}"]`), beside = page.locator("#map-container .thing--file:not(.thing--held) .node-card").first();
    await subject.waitFor();
    // Read it whole first, and close the reader: neither may move the picture.
    const arrival = await stableSubject(page);
    await subject.locator(".local-file-name").click();
    await page.locator("#small-panel").getByRole("button", { name: "Read", exact: true }).click();
    await expect(page.locator("#detail-panel.reading-dialog.visible")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
    await page.keyboard.press("Escape");
    await expect(page.locator("#small-panel")).toBeHidden();
    expect(await stableSubject(page)).toEqual(arrival);
    const other = (await beside.getAttribute("data-id"))!, pressed = page.locator(`.node-card[data-id="${other}"]`);
    const place = async () => ({ ...(await pressed.locator(".node-title").boundingBox())!, scale: await page.locator("#map-viewport").evaluate(map => new DOMMatrix(getComputedStyle(map).transform).a) });
    await panIntoView(page, pressed.locator(".local-file-more"));
    const left = await place();
    await pressed.locator(".local-file-more").click();
    await page.getByRole("menuitem", { name: /^Centre on /u }).click();
    await expect(page.locator(".node-card.local-focus")).toHaveAttribute("data-id", other);
    await stableSubject(page);
    await page.goBack();
    await expect(page.locator(".node-card.local-focus")).toHaveAttribute("data-id", payment);
    await localMapStill(page);
    const returned = await place();
    for (const side of ["x", "y"] as const) expect(Math.abs(returned[side] - left[side]), side).toBeLessThan(24);
    expect(returned.scale).toBeCloseTo(left.scale, 2);
    expect(linkOf(page).pins).toEqual([]);
  });

  test("a tap does what its control says, and a finger held on a name opens its actions and does nothing more when it lifts", async ({ page }) => {
    await page.goto(entry);
    const subject = page.locator(`.node-card[data-id="${payment}"]`);
    await subject.waitFor();
    await localMapSettled(page);
    const pin = subject.locator(".local-file-pin");
    await pin.tap();
    await expect(pin).toHaveAttribute("aria-pressed", "true");
    await pin.tap();
    await expect(pin).toHaveAttribute("aria-pressed", "false");
    await localMapSettled(page);
    // At the name's own first letter: the menu then opens with its first item nearest to the finger that is about to lift.
    const name = subject.locator(".local-file-name"), box = (await name.boundingBox())!, point = { x: box.x + 2, y: box.y + box.height / 2 };
    const touch = await page.context().newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await page.waitForTimeout(650);
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.getByRole("menu")).toBeVisible();
    await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
    expect(linkOf(page).pins).toEqual([]);
    // The browser sends its own mouse press for a touch to the point the finger lifted from, where the menu now stands. That
    // press neither chooses an item nor takes the menu's focus, without which Escape would not reach it (2026-11-22).
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest("[role='menu']")), { message: "the menu keeps the focus after the finger lifts" }).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toBeHidden();
    // Its folder's name brings out the rest of the folder, and opens nothing to read; the same press puts it back (2026-12-23).
    const above = page.locator(`#map-container .thing-outline[data-directory="${payment.split("/").slice(0, -1).join("/")}"] .local-directory-handle`);
    await panIntoView(page, above);
    for (const open of ["true", "false"]) {
      await above.click();
      await expect(above).toHaveAttribute("aria-expanded", open);
      await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
    }
    await name.tap();
    await expect(page.locator("#small-panel"), "a tap holds the light and raises the panel, whose book reads").toBeVisible();
    await page.locator("#small-panel").getByRole("button", { name: "Read", exact: true }).tap();
    await expect(page.locator("#detail-panel")).toHaveClass(/visible/u);
    await page.keyboard.press("Escape");
    await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
    await page.locator("#small-panel").getByRole("button", { name: "Close", exact: true }).tap();
    await expect(page.locator("#small-panel")).toBeHidden();
    // The menu's other presses are what they were: one outside it closes it, and one on an item acts.
    const more = subject.locator(".local-file-more");
    await localMapStill(page);
    await panIntoView(page, more);
    await more.tap();
    await expect(page.getByRole("menu")).toBeVisible();
    // Outside the menu and on the map's own ground: a tap on another card would be that card's.
    const ground = await page.evaluate(() => { for (let y = 200; y < 700; y += 20) for (const x of [6, 120, 240, 384]) { const hit = document.elementFromPoint(x, y); if (hit?.closest("#view-map") && !hit.closest(".item-menu, .thing-card, .node-card, .local-directory-row, .wire-band, .map-exit-portal, button")) return { x, y }; } return null; });
    await page.touchscreen.tap(ground!.x, ground!.y);
    await expect(page.getByRole("menu"), "a press outside the menu closes it").toBeHidden();
    await more.tap();
    await page.getByRole("menuitem", { name: /^Inspect /u }).tap();
    await expect(page.getByRole("menu")).toBeHidden();
    await expect(page.locator("#detail-panel"), "a press on an item acts").toHaveClass(/visible/u);
  });

  test("a tap on a line brings its words, a tap elsewhere lets go of them, and a tap on a card where a line ends is the card's own", async ({ page }) => {
    // A finger has no rest and no hover, so a tap is the press that pins a line's words (2026-11-22). The line is tapped
    // at least sixteen pixels clear of every card: a browser gives a touch beside something pressable to that thing.
    await page.goto(entry);
    await page.locator(`.node-card[data-id="${payment}"]`).waitFor();
    await localMapStill(page);
    const look = () => page.evaluate(() => {
      const view = document.querySelector("#view-map")!.getBoundingClientRect();
      const cardAt = (x: number, y: number): Element | null => document.elementsFromPoint(x, y).map(element => element.closest(".thing")).find(Boolean) ?? null;
      for (const band of document.querySelectorAll<SVGPathElement>(".wire-band")) {
        const matrix = band.getScreenCTM()!, length = band.getTotalLength(), at = (part: number) => band.getPointAtLength(length * part).matrixTransform(matrix);
        const middle = at(0.5), ends = [at(0), at(1)];
        if (middle.x < view.left + 20 || middle.x > view.right - 20 || middle.y < view.top + 20 || middle.y > view.bottom - 20) continue;
        if ([[0, 0], [-16, 0], [16, 0], [0, -16], [0, 16]].some(([dx, dy]) => cardAt(middle.x + dx, middle.y + dy))) continue;
        const end = ends.flatMap(({ x, y }) => [{ x: x + 3, y }, { x: x - 3, y }]).find(({ x, y }) => x > view.left && x < view.right && cardAt(x, y));
        if (end) return { line: { x: middle.x, y: middle.y }, end, name: band.getAttribute("aria-label") ?? "" };
      }
      return null;
    });
    // The lines leave the held card at its sides, and a phone shows the room between two cards once the map is moved to it.
    let found = await look();
    for (const across of [-200, 400]) {
      if (found) break;
      await dragBy(page, LOCAL_MAP, across, 0);
      await localMapSettled(page);
      found = await look();
    }
    expect(found, "a line in view, clear of every card, and one of its ends").not.toBeNull();
    const panel = page.locator(".wire-answer");
    await page.touchscreen.tap(found!.line.x, found!.line.y);
    await expect(panel).toBeVisible();
    await expect(panel).toHaveClass(/pinned/u);
    // The words are the line's own sentence: what is first named in it is named in them.
    expect(found!.name).toMatch(/\S/u);
    await expect(panel).toContainText(found!.name.split(" ")[0]);
    await page.touchscreen.tap(8, 400);
    await expect(panel, "a tap elsewhere lets go of them").toBeHidden();
    await page.touchscreen.tap(found!.end.x, found!.end.y);
    await page.waitForTimeout(300);
    await expect(panel, "a tap on the card brings no line's words").toBeHidden();
  });

  test("the map ends above its controls, and a finger brings a name from under them into clear space", async ({ page }) => {
    await page.goto(url({ held: [pathfind] }));
    const card = page.locator(`.node-card[data-id="${pathfind}"]`), last = card.locator(".symbol-label").last();
    await card.waitFor();
    await localMapStill(page);
    const frame = (await page.locator("#view-map").boundingBox())!, controls = (await page.locator(".perspective-controls").boundingBox())!;
    expect(frame.y + frame.height).toBeLessThanOrEqual(controls.y);
    const held = linkOf(page), touch = await page.context().newCDPSession(page);
    /** One finger down on the card's own ground, moved by a distance and lifted. */
    const swipe = async (distance: number): Promise<void> => {
      const point = await card.evaluate((element, area) => {
        for (let y = area.y + area.height - 20; y > area.y + 20; y -= 6) for (let x = area.x + 20; x < area.x + area.width - 20; x += 12) {
          const hit = document.elementFromPoint(x, y);
          if (hit && element.contains(hit) && !hit.closest("button, a, input, select, textarea")) return { x, y };
        }
        throw new Error("No card ground is available for a touch swipe");
      }, frame);
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
      for (let step = 1; step <= 10; step += 1) {
        await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: point.x, y: point.y + distance * step / 10 }] });
        await page.waitForTimeout(20);
      }
      await page.waitForTimeout(100);
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: point.x, y: point.y + distance }] });
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await localMapSettled(page);
    };
    const bottom = async (): Promise<number> => { const box = (await last.boundingBox())!; return box.y + box.height; };
    // As many swipes as a thumb needs: a long card's end lies further off than one finger travels.
    // The last of the way is left as it is, since a finger that moves by a few pixels is a tap.
    const under = async (): Promise<number> => frame.y + frame.height + 40 - await bottom();
    for (let left = await under(); Math.abs(left) > 30; left = await under()) await swipe(Math.max(-250, Math.min(250, left)));
    expect(await bottom(), "the last name is out of sight under the controls").toBeGreaterThan(frame.y + frame.height);
    for (let attempt = 0; attempt < 6 && await bottom() > frame.y + frame.height - 40; attempt += 1) await swipe(-180);
    expect(await bottom()).toBeLessThan(frame.y + frame.height);
    expect(await last.evaluate(element => {
      const box = element.getBoundingClientRect(), hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return hit !== null && element.contains(hit);
    }), "and can be pressed").toBe(true);
    expect(linkOf(page).pins, "a drag presses nothing").toEqual(held.pins);
    expect(linkOf(page).open ?? []).toEqual([]);
    await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
  });
});
