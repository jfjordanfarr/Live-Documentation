import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { type PricedPicture, PICTURES, searched, zoomOutSteps } from "./pricing-pictures";

/**
 * The first draw's starts priced from one measurement of the page (2026-11-30): the oracle under that change of cost.
 *
 * A path, and an opened folder with its connections shown, are laid out from several starts of the order step, and the
 * cheapest is drawn. Each start used to be measured on the page, every card written and read again for each; the
 * continuing search after the picture already prices its trials from the page's answers kept once and every pin worked out
 * from each card's rows as measured once. The two ways of pricing a start must be one picture: here, on real pictures, the
 * page lays every candidate start of every render out both ways (the renderer's `startOracle`, switched on by
 * `window.__localMapStartOracle`) and says where the two part. Each case reads the record the page adds up over its
 * renders and asks that starts, cards and wires were compared and that no difference was found, at the arrival and at two
 * sizes farther out.
 */
interface OracleRecord { renders: number; starts: number; cards: number; wires: number; differences: string[] }

const recordOf = (page: Page): Promise<OracleRecord | null> => page.evaluate(() => {
  const value = document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.startOracle;
  return value ? JSON.parse(value) as OracleRecord : null;
});

for (const picture of Object.values<PricedPicture>(PICTURES)) {
  test(`a start priced from the page's kept answers is the start the page measures: ${picture.name}`, async ({ page }) => {
    // With the oracle on, every render lays each of its starts out twice, measured on the page and priced from the kept
    // answers; on this repository's own folder a render is then several seconds, and a case draws six or more.
    test.setTimeout(picture.repository ? 240_000 : 90_000);
    await page.setViewportSize({ width: 1800, height: 1100 });
    await page.addInitScript(({ key, value }) => {
      localStorage.setItem(key, value);
      (window as Window & { __localMapStartOracle?: boolean }).__localMapStartOracle = true;
    }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0 } } }) });
    await page.goto(picture.address);
    await searched(page);
    await picture.presses(page);
    // Two presses in all: a third would step back from a picture that is shown whole (passage.spec.ts).
    for (const steps of [1, 1]) {
      await zoomOutSteps(page, steps);
      await picture.presses(page);
    }
    const record = await recordOf(page);
    expect(record, "the page laid its starts out both ways").not.toBeNull();
    test.info().annotations.push({ type: "compared", description: JSON.stringify({ ...record, differences: record!.differences.length }) });
    expect(record!.renders, "every press drew the picture anew").toBeGreaterThanOrEqual(4);
    expect(record!.cards).toBeGreaterThan(0);
    expect(record!.starts, "more starts than renders: the ranking's order and the seeds").toBeGreaterThan(record!.renders);
    expect(record!.wires, "wires, and so the pins at their ends, were compared").toBeGreaterThan(0);
    expect(record!.differences, "the two pricings of a start are one picture").toEqual([]);
  });
}
