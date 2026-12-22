import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { FIVE_ESTATE } from "./scopes";
import { AT_READING_SIZE, EVERY_CARD, localMapSettled, localMapStill, localMapUrl, localRetainUrl, SHELF, SHELF_HUB } from "./still-picture";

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
 * compared and that no difference was found. Pictures: this repository's map (two retained files, with a directory
 * opened, a file pinned and the directory closed; one file landed on), the estate sample, and the shelf sample's folded
 * picture (2026-12-04) with a closed folder's count pressed and folded back, at the reading look and at the connections
 * look; the search does not run at the overview with files only.
 *
 * Since the owner's decision of 2026-11-30 the search's defaults are eight starts before the picture and a least gain of
 * 0.1 per cent, and on this repository's two pictures the search then adopts nothing at all, at either look or after any
 * press: the large rearrangements are found before the picture and every join gains less than the least. The oracle
 * needs adoptions to compare, so the repository's cases ask for the search as it was until then, two starts and no least
 * gain, which adopts the same seeds and joins by the same code; the estate's case keeps the defaults, under which it
 * still adopts.
 */

const LIVE_DOCS = "packages/engine/src/live-docs";
const GRAPH = `${LIVE_DOCS}/graph.ts`;

interface OracleRecord { adoptions: number; cards: number; wires: number; pins: number; differences: string[] }

const recordOf = (page: Page): Promise<OracleRecord | null> => page.evaluate(() => {
  const value = document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.adoptionOracle;
  return value ? JSON.parse(value) as OracleRecord : null;
});

/** Waits for the search to end and the picture to be still: the search runs for half a minute on this repository's map. */
async function searched(page: Page): Promise<void> {
  await localMapSettled(page, 120_000);
  await localMapStill(page);
}

/** Presses a control inside the page, as a person's press reaches it, whether or not the look draws it, and waits for the search to end. */
async function press(page: Page, selector: string): Promise<void> {
  const found = await page.evaluate(selector => {
    const control = document.querySelector<HTMLElement>(selector);
    control?.click();
    return !!control;
  }, selector);
  expect(found, `the picture has ${selector}`).toBe(true);
  await searched(page);
}

/** Zooms out `steps` presses under pure-GPU monotonic zoom, waiting for search settlement, and confirms scale decreases. */
async function zoomOutSteps(page: Page, steps: number): Promise<void> {
  const scaleOf = (): Promise<number> => page.evaluate(() => {
    const vp = document.getElementById("map-viewport");
    return vp ? new DOMMatrix(getComputedStyle(vp).transform).a : 1;
  });
  const before = await scaleOf();
  for (let i = 0; i < steps; i++) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await searched(page);
  }
  expect(await scaleOf(), `Zoom Out (${steps} presses) reduced camera scale`).toBeLessThan(before);
}

type Presses = (page: Page) => Promise<void>;

const pinTwice: Presses = async page => {
  const card = await page.evaluate(() => document.querySelector<HTMLElement>("#map-container .node-card:not(.local-focus) .local-file-pin")?.closest<HTMLElement>(".node-card")?.dataset.id ?? null);
  expect(card, "the picture has a card besides its subject").not.toBeNull();
  const pin = `#map-container .node-card[data-id="${card}"] .local-file-pin`;
  await press(page, pin);
  await press(page, pin);
};

const openPinClose: Presses = async page => {
  const label = `#map-container .local-directory-label[data-directory="${LIVE_DOCS}"]`;
  await press(page, `${label} .local-directory-open`);
  // A pin steps the opened folder back, and its release brings the folder back to be closed.
  const pin = `#map-container .node-card[data-id="${LIVE_DOCS}/document.ts"] .local-file-pin`;
  await press(page, pin);
  await press(page, pin);
  await press(page, `${label} .local-directory-close`);
};

/** The search as it was until 2026-11-30, which still adopts on this repository's pictures. */
const SEARCH_UNTIL_2026_11_30 = { orderStarts: 2, searchLeastGain: 0 };

/**
 * On the folded picture (Pin That Many Use, the default since 2026-12-04): a closed folder's count pressed, Open
 * Connected, and the count its press left on the folder's line pressed to fold it back.
 */
const openConnectedTwice: Presses = async page => {
  await press(page, '#map-container .local-directory-closed[data-directory="src/cli"] .local-directory-joined button');
  await press(page, '#map-container .local-directory-label[data-directory="src/cli"] .local-directory-joined button[aria-pressed="true"]');
};

const PICTURES: Array<{ name: string; address: string; presses: Presses; repository: boolean; search: Record<string, number>; folded?: boolean }> = [
  // The folded picture as it ships, on a sample that does not grow: cards, closed boxes and their counts.
  { name: "the shelf sample, folded", address: localMapUrl(SHELF, SHELF_HUB), presses: openConnectedTwice, repository: false, search: SEARCH_UNTIL_2026_11_30, folded: true },
  // Opening packages/engine/src/live-docs from two retained files stays in Flow (2026-12-05), where the shipped
  // folded picture and shipped search defaults adopt plentifully across opened-directory and pinned-file wires.
  { name: "this repository's map, two retained files", address: localRetainUrl("/", [GRAPH, "packages/explorer/src/shared/staticBuilder.ts"]), presses: openPinClose, repository: true, search: {}, folded: true },
  { name: "this repository's map, one file landed on", address: localMapUrl("/", GRAPH), presses: pinTwice, repository: true, search: SEARCH_UNTIL_2026_11_30 },
  // With descriptions shown by default (2026-12-10), the estate sample also settles within 0.1% on 8 starts; run the
  // pre-2026-11-30 search cadence so the adoption oracle exercises real adoptions on estate too.
  { name: "the estate sample", address: localRetainUrl("/samples/estate/", FIVE_ESTATE), presses: pinTwice, repository: false, search: SEARCH_UNTIL_2026_11_30 }
];

for (const picture of PICTURES) {
  test(`an adoption priced from the page's kept answers is the picture the page measures: ${picture.name}`, async ({ page }) => {
    // With the search on, each picture of this repository's map searches for twenty to thirty seconds, each adoption
    // measured twice with the oracle on; a case draws eight to ten pictures.
    test.setTimeout(picture.repository ? 480_000 : 120_000);
    await page.setViewportSize({ width: 1800, height: 1100 });
    // Every connected file a card (EVERY_CARD): the pictures whose adoptions are priced; folded by Pin That Many Use, the
    // default since 2026-12-04, graph.ts's landing draws a few cards whose search adopts nothing.
    await page.addInitScript(({ key, value }) => {
      localStorage.setItem(key, value);
      (window as Window & { __localMapAdoptionOracle?: boolean }).__localMapAdoptionOracle = true;
    }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...(picture.folded ? {} : EVERY_CARD), ...picture.search } } }) });
    await page.goto(picture.address);
    await page.locator("#view-map.active .local-placed").waitFor({ state: "visible", timeout: 60_000 });
    await searched(page);
    await picture.presses(page);
    await zoomOutSteps(page, 3);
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
