/** Check that controls stay reachable as the 2D map pulls back from reading size. */
import { expect, test, type Locator, type Page } from "@playwright/test";

import { linkCode } from "./link-state";
import { localMapStill } from "./still-picture";

const file = "PaymentService/PaymentService.cs";
const service = `.node-card[data-id="${file}"]`;
const query = service + ' [aria-label="Inspect PaymentQuery"]';

test.use({ viewport: { width: 1366, height: 720 } });

async function openDuringPullback(page: Page, arrivalWaits?: "never" | "pointed") {
  // Stop between real animation frames. Waiting for a "stable" button before moving to it would skip the bug.
  await page.clock.install({ time: new Date("2026-12-13T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-13T12:01:00Z"));
  const address = arrivalWaits
    ? "s=" + linkCode({ subject: file, settings: { localMap: { arrivalWaits } } })
    : "view=local&node=" + file;
  await page.goto("/samples/estate/?" + address);
  await page.locator(query).waitFor();
  await expect.poll(async () => {
    await page.clock.runFor(32);
    return page.locator("#map-container").getAttribute("data-arrival");
  }, { intervals: [0] }).toBe("easing");
}

async function pointAt(target: Locator) {
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await target.page().mouse.move(x, y);
  const hit = () => target.evaluate((element, [x, y]) => element.contains(document.elementFromPoint(x, y)), [x, y]);
  expect(await hit(), "the control was under the pointer on approach").toBe(true);
  return hit;
}

test("a press on the query badge still inspects PaymentQuery after the pullback has started", async ({ page }) => {
  await openDuringPullback(page);
  await page.clock.runFor(64);
  await pointAt(page.locator(query));
  await page.clock.runFor(176);
  // No locator click. Keep the pointer exactly where the person put it.
  await page.mouse.down();
  await page.mouse.up();
  await page.clock.runFor(800);
  await expect(page.locator("#detail-title")).toHaveText("PaymentQuery.cs");
});

test("a visible neighbour’s name stays reachable, then leaving resumes the remaining journey", async ({ page }) => {
  await openDuringPullback(page);
  await page.clock.runFor(400);
  const name = page.locator('.node-card[data-id="PaymentService/App.config"] .local-file-name');
  const hit = await pointAt(name);
  await page.clock.runFor(960);
  expect(await hit()).toBe(true);
  // Reach the margin of the same card. Its blank surface should let the camera finish the remaining 300 ms.
  const card = page.locator('.node-card[data-id="PaymentService/App.config"]');
  const box = (await card.boundingBox())!;
  await page.mouse.move(box.x + box.width - 4, box.y + box.height / 2);
  expect(await card.evaluate(c => c.matches(":hover") && !c.querySelector("button:hover"))).toBe(true);
  await page.clock.runFor(96);
  expect(await page.locator("#map-container").getAttribute("data-arrival")).toBe("easing");
  await page.clock.runFor(256);
  expect(await page.locator("#map-container").getAttribute("data-arrival")).toBeNull();
  expect(await hit()).toBe(false);
});

test("tabbing to Get’s return badge during pullback keeps the focused control in place", async ({ page }) => {
  await openDuringPullback(page);
  await page.clock.runFor(128);
  await page.locator(service + ' [data-symbol="Get"] [aria-label="Inspect PaymentQuery"]').focus();
  await page.keyboard.press("Tab");
  const button = page.locator(service + ' [data-symbol="Get"] [aria-label="Inspect PaymentResult"]');
  await expect(button).toBeFocused();
  const at = await button.boundingBox();
  await page.clock.runFor(900);
  await expect(button).toBeFocused();
  expect(await button.boundingBox()).toEqual(at);
  await page.locator("#view-map").focus();
  await page.clock.runFor(640);
  expect(await page.locator("#map-container").getAttribute("data-arrival")).toBeNull();
});

test("leaving a neighbour revealed by Shift+Tab pulls back from the position just shown", async ({ page }) => {
  await openDuringPullback(page);
  await page.clock.runFor(128);
  await page.locator(service + " .local-file-name").focus();
  const button = page.locator('.node-card[data-id="PaymentService/Data/PaymentsContext.cs"]').getByRole("button", { name: "+1 connection outside this view" });
  await expect(button).not.toBeInViewport();
  await page.keyboard.press("Shift+Tab");
  await expect(button).toBeFocused();
  await expect(button).toBeInViewport();
  const at = (await button.boundingBox())!;
  await page.clock.runFor(900);
  expect(await button.boundingBox()).toEqual(at);
  await page.locator("#view-map").focus();
  await page.clock.runFor(16);
  // A stale starting position moved this button nearly 700 px in one frame.
  const next = (await button.boundingBox())!;
  expect(Math.abs(next.x - at.x)).toBeLessThan(at.width);
  await page.clock.runFor(800);
  expect(await page.locator("#map-container").getAttribute("data-arrival")).toBeNull();
});

test("a card passing under a still pointer does not stop the camera", async ({ page, browser, baseURL }) => {
  type Box = { x: number; y: number; width: number; height: number };
  const card = '.node-card[data-id="Contracts/IPaymentService.cs"]';
  // Where the card comes to rest, read from the same arrival left to finish in a page of its own, of the same
  // size and storage. The point for the pointer is then found from the two ends of the card's journey, whatever the
  // frame's width (a fixed point stopped being passed when the frame took the sidebar's room, 2026-12-16).
  const scouting = await browser.newContext({ baseURL, viewport: page.viewportSize()!, storageState: await page.context().storageState() });
  let rest: Box;
  try {
    const scout = await scouting.newPage();
    await scout.addInitScript(() => {
      (window as unknown as { pulledBack: Promise<void> }).pulledBack = new Promise(resolve => {
        let eased = false;
        const look = (): void => {
          const arrival = document.getElementById("map-container")?.dataset.arrival;
          if (arrival === "easing") eased = true;
          if (eased && arrival === undefined) resolve(); else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      });
    });
    await scout.goto("/samples/estate/?view=local&node=" + file);
    await scout.evaluate(() => (window as unknown as { pulledBack: Promise<void> }).pulledBack);
    await localMapStill(scout);
    rest = (await scout.locator(card).boundingBox())!;
  } finally {
    await scouting.close();
  }

  await openDuringPullback(page);
  const start: Box = (await page.locator(card).boundingBox())!;
  // Points on the line the card's middle travels that the card covers neither as the pull-back begins nor at rest,
  // with eight pixels to spare: it passes over them between. Of those, one that stands on no card or control now.
  const middle = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  const covers = (box: Box, point: { x: number; y: number }): boolean =>
    point.x >= box.x - 8 && point.x <= box.x + box.width + 8 && point.y >= box.y - 8 && point.y <= box.y + box.height + 8;
  const from = middle(start), to = middle(rest);
  const between = Array.from({ length: 99 }, (_, index) => (index + 1) / 100)
    .map(part => ({ x: Math.round(from.x + (to.x - from.x) * part), y: Math.round(from.y + (to.y - from.y) * part) }))
    .filter(point => !covers(start, point) && !covers(rest, point));
  const empty = await page.evaluate(points => points.map(({ x, y }) => {
    const there = document.elementFromPoint(x, y);
    return !!there?.closest("#view-map") && !there.closest(".node-card, .local-directory, button, a");
  }), between);
  const candidates = between.filter((_, index) => empty[index]);
  expect(candidates.length, `the card travels farther than its own size, over empty map (from ${JSON.stringify(start)} to ${JSON.stringify(rest)})`).toBeGreaterThan(0);
  const point = candidates[Math.floor(candidates.length / 2)];
  await page.mouse.move(point.x, point.y);
  const under = () => page.locator(card).evaluate((element, [x, y]) => element.contains(document.elementFromPoint(x, y)), [point.x, point.y]);
  expect(await under(), "the card is not under the pointer as the pull-back begins").toBe(false);
  // The card comes under the still pointer, and goes on from under it.
  let passing = false;
  for (let frame = 0; frame < 60 && !passing; frame += 1) {
    await page.clock.runFor(32);
    passing = await under();
  }
  expect(passing, "the card comes under the still pointer").toBe(true);
  for (let frame = 0; frame < 60 && await under(); frame += 1) await page.clock.runFor(32);
  expect(await under(), "the card goes on from under the pointer").toBe(false);
  await page.clock.runFor(960);
  expect(await page.locator("#map-container").getAttribute("data-arrival")).toBeNull();
});

test("activating a focused badge with a gamepad keeps it beside the reader when focus moves there", async ({ page }) => {
  await openDuringPullback(page);
  await page.clock.runFor(128);
  const badge = page.locator(query);
  await badge.focus();
  await page.clock.runFor(96);
  // Standard button zero (A) activates a focused control without a pointerdown or keydown.
  await page.evaluate(() => {
    const pad = { index: 0, connected: true, axes: [], buttons: [{ pressed: true }] };
    Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });
    window.dispatchEvent(new Event("gamepadconnected"));
  });
  await page.clock.runFor(800);
  await expect(page.locator("#detail-title")).toHaveText("PaymentQuery.cs");
  await expect(badge).toBeInViewport();
  const at = await badge.boundingBox();
  await page.locator("#detail-close").focus();
  await page.clock.runFor(800);
  expect(await badge.boundingBox()).toEqual(at);
  expect(await badge.evaluate(button => {
    const box = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  }), "the reader does not cover the activated badge").toBe(true);
});

for (const mode of ["never", "pointed"] as const) {
  test(`with Arrival Waits set to "${mode}", the pullback finishes even when focus reveals a card beyond the final frame`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDuringPullback(page, mode);
    await expect(page.locator("#tuning-arrival-waits")).toHaveValue(mode);
    await page.clock.runFor(128);
    const button = page.locator('.node-card[data-id="Contracts/PaymentQuery.cs"] .local-file-name');
    await expect(button).not.toBeInViewport();
    await button.focus();
    await expect(button).toBeInViewport();
    await page.clock.runFor(800);
    await expect(button).toBeFocused();
    await expect(button).toBeInViewport();
    expect(await page.locator("#map-container").getAttribute("data-arrival")).toBeNull();
  });
}
