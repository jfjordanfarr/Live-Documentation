import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { type PricedPicture, PICTURES, searched, zoomOutSteps } from "./pricing-pictures";

/**
 * The continuing search's adoptions priced from the page's kept answers (2026-11-30): the oracle under that change of
 * cost.
 *
 * After a picture is drawn the continuing search tries other starts of the order step (seeds) and joins of the
 * picture's boundary runs, each priced from the page's answers kept once and every pin worked out from each card's rows
 * as measured once. Until this day a trial the price said to adopt was laid out once more on the page, every card
 * measured again, and every card's rows read again after it was drawn: a task of 0.6 to 1.6 s, eleven or twelve times
 * after a landing on this repository's map. A seed or a join changes the order of the files and of their rows and where
 * the runs join, and no card's size, so the picture the search priced is the picture the page would measure. Here, on
 * real pictures with the search on, every adoption of a seed or a join is laid out both ways (the renderer's
 * `adoptionOracle`, switched on by `window.__localMapAdoptionOracle`): the scene and its price measured on the page
 * against the scene the search priced, and every endpoint's pin from the cards' rows read again against the kept rows.
 * Each case reads the record the page adds up over its adoptions and asks that adoptions, cards, wires and pins were
 * compared and that no difference was found, at the arrival and three presses farther out.
 *
 * The search ships with eight starts before the picture and a least gain of 0.1 per cent (2026-11-30). A picture that
 * settles within them adopts nothing, and an oracle with no adoption compares nothing, so the cases ask for the search
 * as it was until that day, two starts and no least gain, which adopts the same seeds and joins by the same code.
 */
const EAGER = { orderStarts: 2, searchLeastGain: 0 };

interface OracleRecord { adoptions: number; cards: number; wires: number; pins: number; differences: string[] }

const recordOf = (page: Page): Promise<OracleRecord | null> => page.evaluate(() => {
  const value = document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.adoptionOracle;
  return value ? JSON.parse(value) as OracleRecord : null;
});

for (const picture of [PICTURES.folder, PICTURES.estate, PICTURES.shelf, PICTURES.tidepool] as PricedPicture[]) {
  test(`an adoption priced from the page's kept answers is the picture the page measures: ${picture.name}`, async ({ page }) => {
    // With the search on, each picture of this repository's map searches for twenty to thirty seconds, each adoption
    // measured twice with the oracle on; a case draws eight to ten pictures.
    test.setTimeout(picture.repository ? 480_000 : 120_000);
    await page.setViewportSize({ width: 1800, height: 1100 });
    await page.addInitScript(({ key, value }) => {
      localStorage.setItem(key, value);
      (window as Window & { __localMapAdoptionOracle?: boolean }).__localMapAdoptionOracle = true;
    }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: EAGER } }) });
    await page.goto(picture.address);
    await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
    await searched(page);
    await picture.presses(page);
    // A third press would step back from a picture shown whole (passage.spec.ts).
    await zoomOutSteps(page, 2);
    await picture.presses(page);
    const record = await recordOf(page);
    expect(record, "the search adopted a picture with the oracle on").not.toBeNull();
    test.info().annotations.push({ type: "compared", description: JSON.stringify({ ...record, differences: record!.differences.length }) });
    expect(record!.adoptions, "the search adopted pictures after several renders").toBeGreaterThanOrEqual(2);
    expect(record!.cards).toBeGreaterThan(0);
    expect(record!.wires, "wires, and so the pins at their ends, were compared").toBeGreaterThan(0);
    expect(record!.pins, "every card's endpoints were read again and compared").toBeGreaterThan(0);
    expect(record!.differences, "the two pricings of an adoption are one picture").toEqual([]);
  });
}
