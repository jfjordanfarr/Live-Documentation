import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { FIVE_ESTATE } from "./scopes";
import { AT_READING_SIZE, localMapStill, localMapUrl, localRetainUrl, SHELF, SHELF_HUB } from "./still-picture";

/**
 * The first draw's starts priced from one measurement of the page (2026-11-30): the oracle under that change of cost.
 *
 * Every render of the 2D Local Map lays its picture out from several starts of the order step and draws the cheapest.
 * Each start used to be measured on the page, every card written and read again for each; the continuing search after
 * the picture already prices its trials from the page's answers kept once and every pin worked out from each card's rows
 * as measured once. The two ways of pricing a start must be one picture: here, on real pictures, the page lays every
 * candidate start of every render out both ways (the renderer's `startOracle`, switched on by
 * `window.__localMapStartOracle`) and says where the two part. Each case reads the record the page adds up over its
 * renders and asks that starts, cards and wires were compared and that no difference was found. Pictures: this
 * repository's map (two retained files with a directory opened, pinned and closed; one file landed on; a directory
 * opened in the folder grid and in Flow), the estate sample, two of the suite's other sample bundles, and the shelf
 * sample's folded picture (2026-12-04) with a closed folder's count pressed and folded back; at each of the three zoom
 * looks, the overview with files only as it ships.
 */

const LIVE_DOCS = "packages/engine/src/live-docs";
const GRAPH = `${LIVE_DOCS}/graph.ts`;
const opened = (directory: string, layout: "flow" | "structure"): string => `/?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", openDirectories: new Set([directory]), layout: { localMap: { directoryLayout: layout } }
})}`;

interface OracleRecord { renders: number; starts: number; cards: number; wires: number; differences: string[] }

const recordOf = (page: Page): Promise<OracleRecord | null> => page.evaluate(() => {
  const value = document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset.startOracle;
  return value ? JSON.parse(value) as OracleRecord : null;
});

/** Presses a control inside the page, as a person's press reaches it, whether or not the look draws it, and waits for the picture to be still. */
async function press(page: Page, selector: string): Promise<void> {
  const found = await page.evaluate(selector => {
    const control = document.querySelector<HTMLElement>(selector);
    control?.click();
    return !!control;
  }, selector);
  expect(found, `the picture has ${selector}`).toBe(true);
  await localMapStill(page);
}

/** Zooms out `steps` presses under pure-GPU monotonic zoom and confirms camera scale decreases. */
async function zoomOutSteps(page: Page, steps: number): Promise<void> {
  const scaleOf = (): Promise<number> => page.evaluate(() => {
    const vp = document.getElementById("map-viewport");
    return vp ? new DOMMatrix(getComputedStyle(vp).transform).a : 1;
  });
  const before = await scaleOf();
  for (let i = 0; i < steps; i++) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await localMapStill(page);
  }
  expect(await scaleOf(), `Zoom Out (${steps} presses) reduced camera scale`).toBeLessThan(before);
}

/** The presses that draw the picture anew at a look: a directory opened, a file pinned and the directory closed, or a card's pin pressed twice. */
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
  await press(page, `#map-container .node-card[data-id="${LIVE_DOCS}/document.ts"] .local-file-pin`);
  await press(page, `${label} .local-directory-close`);
};

/**
 * On the folded picture (Pin That Many Use, the default since 2026-12-04): a closed folder's count pressed, Open
 * Connected, and the count its press left on the folder's line pressed to fold it back.
 */
const openConnectedTwice: Presses = async page => {
  await press(page, '#map-container .local-directory-closed[data-directory="src/cli"] .local-directory-joined button');
  await press(page, '#map-container .local-directory-label[data-directory="src/cli"] .local-directory-joined button[aria-pressed="true"]');
};

const PICTURES: Array<{ name: string; address: string; presses: Presses; repository: boolean; wires?: boolean }> = [
  // The folded picture's every part on a sample that does not grow: cards, closed boxes and their counts, and a folder
  // drawn around the pin's folder alone for the count on its line.
  { name: "the shelf sample, folded", address: localMapUrl(SHELF, SHELF_HUB), presses: openConnectedTwice, repository: false },
  { name: "this repository's map, two retained files", address: localRetainUrl("/", [GRAPH, "packages/explorer/src/shared/staticBuilder.ts"]), presses: openPinClose, repository: true },
  { name: "this repository's map, one file landed on", address: localMapUrl("/", GRAPH), presses: pinTwice, repository: true },
  // 2D Structure stays calm with zero permanent wires even when a file inside the opened folder is pinned (2026-12-05).
  { name: "this repository's map, a directory opened in the folder grid", address: opened(LIVE_DOCS, "structure"), presses: pinTwice, repository: true, wires: false },
  { name: "this repository's map, a directory opened in Flow", address: opened(LIVE_DOCS, "flow"), presses: pinTwice, repository: true },
  { name: "the estate sample", address: localRetainUrl("/samples/estate/", FIVE_ESTATE), presses: pinTwice, repository: false },
  { name: "the tidepool sample", address: localMapUrl("/samples/tidepool/", "src/pool.ts"), presses: pinTwice, repository: false },
  { name: "Rosetta in TypeScript", address: localMapUrl("/samples/rosetta/typescript/", "src/processor.ts"), presses: pinTwice, repository: false }
];

for (const picture of PICTURES) {
  test(`a start priced from the page's kept answers is the start the page measures: ${picture.name}`, async ({ page }) => {
    // With the oracle on, every render lays each of its starts out twice, measured on the page and priced from the kept
    // answers; on this repository's map a render is then several seconds, and a case draws ten to twelve. A render has
    // nine or ten starts since eight before the picture became the default (2026-11-30; three or four until then); the
    // file passed that night in 7.0 minutes at two workers, every case within its time.
    test.setTimeout(picture.repository ? 240_000 : 90_000);
    await page.setViewportSize({ width: 1800, height: 1100 });
    await page.addInitScript(({ key, value }) => {
      localStorage.setItem(key, value);
      (window as Window & { __localMapStartOracle?: boolean }).__localMapStartOracle = true;
    }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0, ...AT_READING_SIZE } } }) });
    await page.goto(picture.address);
    await localMapStill(page);
    await picture.presses(page);
    for (const steps of [3, 3]) {
      await zoomOutSteps(page, steps);
      await picture.presses(page);
    }
    const record = await recordOf(page);
    expect(record, "the page laid its starts out both ways").not.toBeNull();
    test.info().annotations.push({ type: "compared", description: JSON.stringify({ ...record, differences: record!.differences.length }) });
    expect(record!.renders, "every press drew the picture anew").toBeGreaterThanOrEqual(4);
    expect(record!.cards).toBeGreaterThan(0);
    if (picture.wires === false) {
      expect(record!.starts, "zero-wire Structure runs one deterministic start per render").toBe(record!.renders);
      expect(record!.wires, "2D Structure draws zero permanent wires even when a file is pinned").toBe(0);
    } else {
      expect(record!.starts, "more starts than renders: the ranking's order and the seeds").toBeGreaterThan(record!.renders);
      expect(record!.wires, "wires, and so the pins at their ends, were compared").toBeGreaterThan(0);
    }
    expect(record!.differences, "the two pricings of a start are one picture").toEqual([]);
  });
}
