import { expect, test } from "@playwright/test";

import { linkCode, linkOf } from "./link-state";
import { localMapStill } from "./still-picture";

test("Tab brings each command of the map into the clear part of the frame, and changes neither the scale nor what is held", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 960 });
  const file = "packages/engine/src/live-docs/pathfind.ts";
  await page.goto(`/?s=${linkCode({ start: "cards", held: [file] })}`);
  await page.locator(`.node-card[data-id="${file}"]`).waitFor();
  await localMapStill(page);
  // Closer than the arrival, so that most of the picture's commands begin outside the frame.
  for (let press = 0; press < 5; press += 1) await page.getByRole("button", { name: "Zoom In", exact: true }).click();
  await localMapStill(page);
  await page.mouse.move(280, 55);
  const scale = () => page.locator("#map-viewport").evaluate(element => new DOMMatrix(getComputedStyle(element).transform).a);
  const initialScale = await scale(), before = linkOf(page);
  const outside = await page.evaluate(() => {
    const main = document.querySelector("#main")!.getBoundingClientRect();
    return [...document.querySelectorAll("#map-container .thing button")].filter(button => {
      const box = button.getBoundingClientRect();
      return box.right > main.right || box.left < main.left || box.bottom > main.bottom || box.top < main.top;
    }).length;
  });
  expect(outside, "commands that Tab has to bring into the frame").toBeGreaterThan(20);
  // Start near the foot of the held card, and go on with the browser's own Tab through its last names and the cards beside it.
  await page.locator(`.node-card[data-id="${file}"] .symbol-label`).nth(-12).focus();
  let commands = 0, cards = 0, last = "";
  for (let index = 0; index < 90; index++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(180);
    const focused = await page.evaluate(() => {
      const element = document.activeElement, thing = element?.closest<HTMLElement>(".thing");
      if (!(element instanceof HTMLElement) || !thing) return null;
      const rect = element.getBoundingClientRect();
      const main = document.querySelector("#main")!.getBoundingClientRect();
      const controls = document.querySelector(".perspective-controls")!.getBoundingClientRect();
      return { thing: thing.innerText.split("\n")[0], name: element.getAttribute("aria-label") ?? element.textContent, left: rect.left, right: rect.right,
        top: rect.top, bottom: rect.bottom, frame: { left: main.left, right: main.right, top: main.top, bottom: controls.top } };
    });
    if (!focused) continue;
    commands++;
    if (focused.thing !== last) { cards++; last = focused.thing; }
    expect(focused.left, focused.name ?? "command").toBeGreaterThanOrEqual(focused.frame.left);
    expect(focused.right, focused.name ?? "command").toBeLessThanOrEqual(focused.frame.right);
    expect(focused.top, focused.name ?? "command").toBeGreaterThanOrEqual(focused.frame.top);
    expect(focused.bottom, focused.name ?? "command").toBeLessThanOrEqual(focused.frame.bottom);
  }
  expect(commands).toBeGreaterThan(60);
  expect(cards, "Tab goes on from the held card to the ones beside it").toBeGreaterThan(1);
  expect(linkOf(page).subject).toEqual(before.subject);
  expect(linkOf(page).pins).toEqual(before.pins);
  expect(await scale()).toBeCloseTo(initialScale, 5);
});
