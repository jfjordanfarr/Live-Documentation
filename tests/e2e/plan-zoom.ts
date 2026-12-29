/** How far out a plan is read. One notch farther the plan turns into its room, or, in a browser without 3D, lies down on the board. */
import type { Page } from "@playwright/test";

import { localMapSettled } from "./still-picture";

/** Waits until the plan's room stands ready behind it. While it is made the page is busy for moments, once for a quarter of a second and longer beside other tests. */
export const roomReady = (page: Page): Promise<unknown> => page.waitForFunction(() => performance.getEntriesByName("live-docs:room-ahead").length > 0, null, { timeout: 20_000 });

/** Steps back from the plan until it would leave, and stands at the last picture before that. */
export async function farthestPlan(page: Page): Promise<void> {
  // A plan whose room is not ready yet only grows smaller, and is far past its turn once the room is.
  if (await page.getByRole("button", { name: "3D", exact: true }).isVisible()) await roomReady(page);
  const frame = (await page.locator("#view-map").boundingBox())!;
  await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
  const leaves = (): Promise<boolean> => page.locator("#view-map").evaluate(view => view.classList.contains("perspective-plan") || view.classList.contains("perspective-held") || view.hasAttribute("data-stepped-back"));
  const turn = async (pixels: number): Promise<void> => { await page.mouse.wheel(0, pixels); await page.waitForTimeout(220); };
  for (let i = 0; i < 60 && !await leaves(); i++) await turn(60);
  for (let i = 0; i < 30 && await leaves(); i++) await turn(-60);
  if (await leaves()) throw new Error("The plan did not come back.");
  await localMapSettled(page);
}
