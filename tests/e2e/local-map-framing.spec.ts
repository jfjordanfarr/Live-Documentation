import { expect, test, type Page } from "@playwright/test";

import { framePadding } from "../../packages/explorer/src/client/views/localView/layout-measure";
import { dragBy, LOCAL_MAP, localMapSettled } from "./still-picture";

/**
 * How the 2D Local Map frames itself on arrival (the October 23 review's findings 2, 9 and 13; the owner's choices of
 * 2026-10-30). The picture is drawn at reading size and framed whole when there is no subject: centred when it fits,
 * and when it does not, started at its top or left like a page, with a shadow at each edge it continues past. With a
 * subject, the camera centres on its card and keeps the picture visible. The frame is the map layer under the
 * toolbar, less what the open reader covers. Measured on the estate sample and this repository's own bundle.
 */

interface Box { left: number; top: number; right: number; bottom: number; width: number; height: number }

async function boxOf(page: Page, selector: string): Promise<Box> {
  return page.locator(selector).first().evaluate(element => {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
  });
}

/** The frame the fit is computed for: the edge signs' element stands exactly over it. */
const frameOf = (page: Page): Promise<Box> => boxOf(page, "#view-map .map-edges");
/** The picture: the branch root is sized to it. */
const pictureOf = (page: Page): Promise<Box> => boxOf(page, "#map-container .local-layout");
/** Which edges the signs say the picture continues past. */
const signsOf = (page: Page): Promise<Record<string, string | undefined>> => page.locator("#view-map .map-edges").evaluate(element => ({ ...(element as HTMLElement).dataset }));

async function settled(page: Page): Promise<void> {
  await page.waitForSelector("#map-container .local-placed", { timeout: 20_000 });
  await localMapSettled(page);
  await page.waitForTimeout(600);
}

/**
 * The rule for a picture framed whole, on one axis: centred when it overflows the frame by less than two paddings
 * (equal gaps, or equal nicks), else its near edge at the padding.
 */
function expectFramedWhole(near: number, far: number, frameNear: number, frameFar: number, padding: number): void {
  const overflow = (far - near) - (frameFar - frameNear);
  if (overflow <= 2 * padding) expect(Math.abs((near - frameNear) - (frameFar - far))).toBeLessThan(2);
  else expect(Math.abs(near - (frameNear + padding))).toBeLessThan(1.5);
}

test("a directory opened with no subject is framed whole: centred, nothing cut, no sign of more", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/samples/estate/?view=local&dir=Portal");
  await settled(page);
  await expect(page.getByRole("button", { name: "Close Portal", exact: true })).toBeVisible();
  const frame = await frameOf(page), picture = await pictureOf(page);
  expect(picture.width).toBeLessThan(frame.width);
  expect(picture.height).toBeLessThan(frame.height);
  expect(picture.left).toBeGreaterThanOrEqual(frame.left);
  expect(picture.right).toBeLessThanOrEqual(frame.right);
  expect(picture.top).toBeGreaterThanOrEqual(frame.top);
  expect(picture.bottom).toBeLessThanOrEqual(frame.bottom);
  // Centred both ways: the membrane and its label stand in the picture's measure, so neither is cut (finding 2).
  expect(Math.abs((picture.left - frame.left) - (frame.right - picture.right))).toBeLessThan(2);
  expect(Math.abs((picture.top - frame.top) - (frame.bottom - picture.bottom))).toBeLessThan(2);
  expect(await signsOf(page)).toEqual({ above: "false", below: "false", left: "false", right: "false" });
});

test("opening a directory from the root recovers its contents after preserving the unfolding anchor", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/samples/estate/?view=local&mode=2d");
  await settled(page);
  // A direct directory URL never exercised the old label-hold transaction that cancelled the useful fit.
  await page.getByRole("button", { name: "Open Portal", exact: true }).click();
  await settled(page);
  const frame = await frameOf(page), picture = await pictureOf(page);
  expect(picture.width).toBeLessThan(frame.width);
  expect(picture.height).toBeLessThan(frame.height);
  expect(picture.left).toBeGreaterThanOrEqual(frame.left);
  expect(picture.right).toBeLessThanOrEqual(frame.right);
  expect(picture.top).toBeGreaterThanOrEqual(frame.top);
  expect(picture.bottom).toBeLessThanOrEqual(frame.bottom);
  await expect(page.getByRole("button", { name: "Open Portal/Services", exact: true })).toBeInViewport();
  const controls = await boxOf(page, ".perspective-controls");
  expect(picture.bottom, "the lower cards stand above the floating map controls").toBeLessThanOrEqual(controls.top);
  expect(await signsOf(page)).toEqual({ above: "false", below: "false", left: "false", right: "false" });
});

test("a root overview taller than a short frame starts at the top like a page and says there is more below", async ({ page }) => {
  // Unconnected columns now align, so the old 900px viewport no longer requires vertical overflow.
  await page.setViewportSize({ width: 1440, height: 400 });
  await page.goto("/?view=local");
  await settled(page);
  const frame = await frameOf(page), picture = await pictureOf(page);
  expect(picture.height).toBeGreaterThan(frame.height);
  const { horizontal, vertical } = framePadding(frame);
  expectFramedWhole(picture.top, picture.bottom, frame.top, frame.bottom, vertical);
  expect(Math.abs(picture.top - (frame.top + vertical))).toBeLessThan(1.5);
  expectFramedWhole(picture.left, picture.right, frame.left, frame.right, horizontal);
  expect(await signsOf(page)).toMatchObject({ above: "false", below: "true" });
  // Panned down, the sign moves to where the hidden content now is.
  await dragBy(page, LOCAL_MAP, 0, -300);
  expect((await signsOf(page)).above).toBe("true");
});

test("independent root columns align and their directory names read as available choices", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/samples/estate/?view=local&mode=2d");
  await settled(page);
  const tops = await page.locator(".local-directory-root > .local-column").evaluateAll(items => {
    // Each card has its own local-column element; compare the first content in each actual x column, not every row.
    const columns = new Map<number, number>();
    for (const item of items) {
      const box = item.getBoundingClientRect();
      columns.set(box.left, Math.min(columns.get(box.left) ?? Infinity, box.top));
    }
    return [...columns.values()];
  });
  expect(tops.length).toBeGreaterThan(1);
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
  const frame = await frameOf(page), picture = await pictureOf(page);
  expect(picture.height).toBeLessThan(frame.height);
  expectFramedWhole(picture.top, picture.bottom, frame.top, frame.bottom, framePadding(frame).vertical);
  // A closed directory's name is its handle (2026-11-15): the button that opens it, in the primary text tone.
  const name = page.getByRole("button", { name: "Open Portal", exact: true });
  expect(await name.evaluate(element => getComputedStyle(element).color)).toBe("rgb(242, 242, 242)");
  await expect(page.getByRole("button", { name: "Open Portal", exact: true })).toBeEnabled();
});

test("a picture wider than the frame by more than two paddings starts at the left, with the sign of more at the right", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await page.goto("/?view=local");
  await settled(page);
  const frame = await frameOf(page), picture = await pictureOf(page);
  const { horizontal } = framePadding(frame);
  expect(picture.width).toBeGreaterThan(frame.width + 2 * horizontal);
  expect(Math.abs(picture.left - (frame.left + horizontal))).toBeLessThan(1.5);
  expect(await signsOf(page)).toMatchObject({ left: "false", right: "true" });
});

test("the open reader is kept out of the frame: a fit beside it never puts the subject under it", async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 1000 });
  const subject = "Portal/Services/GatewayClient.cs";
  await page.goto(`/samples/estate/?view=local&node=${encodeURIComponent(subject)}`);
  await settled(page);
  const before = await boxOf(page, "#map-container .node-card.local-focus");
  await page.locator(`#map-container .node-card[data-id="${subject}"] .local-file-more`).click();
  await page.getByRole("menuitem", { name: "Inspect GatewayClient.cs", exact: true }).click();
  const reader = page.locator("#detail-panel");
  await expect(reader).toHaveClass(/visible/);
  // The reader slides in over 300 ms; its box is read once it stands.
  await page.waitForTimeout(500);
  const readerBox = await boxOf(page, "#detail-panel");
  // Opening the reader moves nothing: the subject's card stands where it was, under the reader or not.
  expect(await boxOf(page, "#map-container .node-card.local-focus")).toEqual(before);
  // Framing again, by the Return to reading size control, fits the picture to the frame the reader leaves.
  await page.getByRole("button", { name: "Return to reading size", exact: true }).click();
  await page.waitForTimeout(700);
  await expect(reader).toHaveClass(/visible/);
  const frame = await frameOf(page);
  const focus = await boxOf(page, "#map-container .node-card.local-focus");
  expect(Math.abs(frame.right - readerBox.left)).toBeLessThan(2);
  expect(focus.left).toBeGreaterThanOrEqual(frame.left);
  expect(focus.right).toBeLessThanOrEqual(frame.right + 1);
  expect(focus.top).toBeGreaterThanOrEqual(frame.top);
  expect(focus.bottom).toBeLessThanOrEqual(frame.bottom + 1);
  // The subject's card is centred in that narrower frame when the picture around it does not fit, as here.
  const picture = await pictureOf(page);
  if (picture.width > frame.width) expect(Math.abs((focus.left + focus.right) / 2 - (frame.left + frame.right) / 2)).toBeLessThan(2);
});

test("Fit, pressed, frames everything the 2D map shows inside its zoom limits; the arrival keeps reading size", async ({ page }) => {
  // The first-visit review of 2026-11-12, finding 5: a newcomer pressed what was named Reset Zoom to see the whole and was
  // taken to the newest pin. The 3D map's first control, Fit current scope, stands in 2D too, in the same place, and only a
  // press runs it: the arrival is framed at reading size and never scaled down (the owner, 2026-10-30).
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?view=local&mode=2d&dir=packages/explorer/src/client");
  await settled(page);
  const scale = (): Promise<number> => page.locator("#map-viewport").evaluate(layer => Number(/scale\(([-\d.]+)\)/u.exec((layer as HTMLElement).style.transform)![1]));
  const arrival = await scale();
  expect(Object.values(await signsOf(page)), "the arrival is at reading size, the picture continuing past the frame").toContain("true");
  const address = new URL(page.url()).searchParams.toString();

  const fit = page.locator(".perspective-controls button:visible").first();
  await expect(fit).toHaveAccessibleName("Fit current scope");
  await expect(fit).toHaveAttribute("title", "Fit everything the map shows");
  // The camera's eased move, not a jump. It is over in a moment, so the page keeps what was said meanwhile.
  await page.locator("#map-container").evaluate(map => {
    const said: string[] = (window as unknown as { cameraSaid: string[] }).cameraSaid = [];
    new MutationObserver(() => said.push(map.getAttribute("data-camera") ?? "")).observe(map, { attributes: true, attributeFilter: ["data-camera"] });
  });
  await fit.click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { cameraSaid: string[] }).cameraSaid)).toContain("moving");
  await settled(page);
  const frame = await frameOf(page), picture = await pictureOf(page);
  const { horizontal, vertical } = framePadding(frame);
  expect(picture.left).toBeGreaterThanOrEqual(frame.left + horizontal - 1);
  expect(picture.right).toBeLessThanOrEqual(frame.right - horizontal + 1);
  expect(picture.top).toBeGreaterThanOrEqual(frame.top + vertical - 1);
  expect(picture.bottom).toBeLessThanOrEqual(frame.bottom - vertical + 1);
  expect(Math.abs((picture.left - frame.left) - (frame.right - picture.right))).toBeLessThan(2);
  expect(Math.abs((picture.top - frame.top) - (frame.bottom - picture.bottom))).toBeLessThan(2);
  expect(await signsOf(page)).toEqual({ above: "false", below: "false", left: "false", right: "false" });
  const fitted = await scale();
  expect(fitted).toBeLessThan(arrival);
  // Inside the zoom-out limit: Zoom Out still has somewhere to go.
  await expect(page.getByRole("button", { name: "Zoom Out", exact: true })).toBeEnabled();
  // Neither the pins, the opened directories nor the question changed.
  expect(new URL(page.url()).searchParams.toString()).toBe(address);

  // The press is the person's camera: nothing frames the picture back on its own.
  await page.waitForTimeout(800);
  expect(await scale()).toBeCloseTo(fitted, 6);

  // Return to reading size says what it does and does it.
  const reading = page.getByRole("button", { name: "Return to reading size", exact: true });
  await expect(reading).toHaveAttribute("title", /reading size/u);
  await reading.click();
  await settled(page);
  expect(await scale()).toBeCloseTo(arrival, 3);
});
