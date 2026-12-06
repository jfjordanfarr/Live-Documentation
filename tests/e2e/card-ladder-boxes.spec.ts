import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { AT_READING_SIZE, localMapStill } from "./still-picture";

const stillPicture = "tests/e2e/still-picture.ts";
const url = (subject: string): string => `/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: subject })}`;

test.use({ viewport: { width: 1440, height: 960 } });

/**
 * Where the layout put every card, in the map's own units, which no transform enters: its place in the picture and its
 * size, its shown rows' places and heights, and the centre of every anchor the placement reads as a pin, in its card.
 */
const laidOut = (page: Page) => page.evaluate(() => {
  const root = document.querySelector("#map-container .local-placed")!;
  const offsetIn = (element: HTMLElement, stop: Element): { x: number; y: number } => {
    let x = 0, y = 0;
    for (let at: HTMLElement | null = element; at && at !== stop; at = at.offsetParent as HTMLElement | null) { x += at.offsetLeft; y += at.offsetTop; }
    return { x, y };
  };
  return Object.fromEntries([...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(card => {
    const at = offsetIn(card, root);
    const rows = [...card.querySelectorAll<HTMLElement>(".symbol-row")].filter(row => row.offsetParent).map(row => `${row.dataset.symbol} ${row.offsetTop} ${row.offsetHeight}`);
    const pins = [...card.querySelectorAll<HTMLElement>(".symbol-anchor")].filter(anchor => anchor.offsetParent)
      .map(anchor => `${anchor.classList.contains("inbound") ? "uses" : "offers"} ${anchor.dataset.symbol ?? "*"} ${offsetIn(anchor, card).y + anchor.offsetHeight / 2}`);
    return [card.dataset.id!, { box: `${at.x},${at.y} ${card.offsetWidth}x${card.offsetHeight}`, rows, pins }];
  }));
});

const firstRow = (page: Page) => page.locator(`.node-card[data-id="${stillPicture}"] .symbol-row:not(.internals-row)`).first();
const pinBy = {
  rowPin: async (page: Page) => firstRow(page).locator(".local-symbol-pin").click(),
  rowMore: async (page: Page) => {
    await firstRow(page).locator(".local-symbol-more").click();
    await page.getByRole("menu").getByRole("menuitem", { name: "Pin symbol", exact: true }).click();
  }
};

async function drawnAfter(page: Page, presses: number, pin: (page: Page) => Promise<unknown>) {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } })
  });
  await page.goto(url(stillPicture));
  await page.locator(`.node-card[data-id="${stillPicture}"]`).waitFor();
  await localMapStill(page);
  await expect(page.locator(`.node-card[data-id="${stillPicture}"] .symbol-row.symbol-pinned`)).toHaveCount(0);
  const zoomOut = page.getByRole("button", { name: "Zoom Out", exact: true });
  for (let press = 0; press < presses && await zoomOut.isEnabled(); press += 1) {
    await zoomOut.click();
    await localMapStill(page);
  }
  const state = await page.locator("#map-container").evaluate(map => `${(map as HTMLElement).dataset.lod} ${(map as HTMLElement).dataset.look}`);
  await pin(page);
  await localMapStill(page);
  return { state, layout: await laidOut(page) };
}

test("a picture drawn at reading or connections zoom lays out every card, row and pin as the picture drawn at reading scale", async ({ page }) => {
  test.setTimeout(360_000);
  // The three looks draw a symbol's name wrapped below its line and hold the counts at a card's foot: neither may reach
  // the layout. The connections look draws no row's Pin, so its pins are made from a row's More.
  const states = [
    { name: "the reading look's last press", presses: 2, pin: pinBy.rowPin, expect: "reading reading" },
    { name: "the connections look's first press", presses: 3, pin: pinBy.rowMore, expect: "far connections" },
    { name: "the connections look's last press", presses: 6, pin: pinBy.rowMore, expect: "far connections" }
  ];
  for (const state of states) {
    const reference = await drawnAfter(page, 0, state.pin);
    expect(reference.state).toBe("reading reading");
    const drawn = await drawnAfter(page, state.presses, state.pin);
    expect(drawn.state, state.name).toBe(state.expect);
    expect(Object.keys(drawn.layout).sort(), state.name).toEqual(Object.keys(reference.layout).sort());
    for (const [id, card] of Object.entries(reference.layout)) expect(drawn.layout[id], `${state.name}: ${id}`).toEqual(card);
  }
});
