/** Check when the search for a better card order starts, replaces a picture and stops (2026-10-07, Turns 15–17). */
import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { FIVE_ESTATE } from "./scopes";
import { AT_READING_SIZE, localMapSettled, localRetainUrl, panIntoView } from "./still-picture";

test.use({ viewport: { width: 1600, height: 1000 } });

interface SearchReading { status: string; tried: number; next: number; adopted: number; shown: number; score: number; start: string; starts: number; priced: number | null }

async function open(page: Page, localMap: Record<string, number>, base = "/samples/estate/", files: readonly string[] = FIVE_ESTATE): Promise<void> {
  await page.addInitScript(({ key, value }) => { window.localStorage.setItem(key, value); }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...localMap } } }) });
  await page.goto(localRetainUrl(base, files));
  await page.waitForSelector("#map-container .branch-mode", { timeout: 20_000 });
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached", timeout: 15_000 });
}

const readSearch = (page: Page): Promise<SearchReading> => page.evaluate(() => {
  const root = document.querySelector<HTMLElement>("#map-container .local-placed")!;
  return {
    status: root.dataset.searchStatus ?? "", tried: Number(root.dataset.searchTried), next: Number(root.dataset.searchNext), adopted: Number(root.dataset.searchAdopted),
    shown: Number(root.dataset.searchShown), score: Number(root.dataset.orderScore), start: root.dataset.orderStart ?? "", starts: Number(root.dataset.orderStarts),
    priced: root.dataset.searchPriced === undefined ? null : Number(root.dataset.searchPriced)
  };
});

test("after the first picture the search tries further starts in idle time and moves to a better one when it clears the churn cost", async ({ page }) => {
  // The first paint tries only the ranking's order, so there is better to find. That a seeded start beats the ranking's
  // bare order is a fact of the scope's docs, so the claim is held on the estate sample, whose docs do not change with
  // this repository's code: on 2026-10-30 the lab priced seed 3 and seed 5 of its five files at 15,973 px against the
  // ranking's 17,968 with no pairs swapped (AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/Probes/layout-lab). This repository's five
  // files held the premise on the docs of October 6 and 8 (24% and 31%) and no longer did on October 30's, when the
  // ranking's order came within 1.2% of the shortest start and the search adopted only an alignment of it. The search
  // tries twelve seeds and jumps rather than moves, for speed.
  await open(page, { orderStarts: 0, searchStarts: 12, searchPatience: 12, moveMs: 0 }, "/samples/estate/", FIVE_ESTATE);
  expect((await readSearch(page)).starts, "the first paint tried only the ranking's order").toBe(1);
  await localMapSettled(page);
  const done = await readSearch(page);
  expect(done.status).toBe("capped");
  expect(done.tried).toBe(12);
  expect(done.next).toBe(13);
  expect(done.adopted, "a better picture was found among the twelve").toBeGreaterThanOrEqual(1);
  expect(done.start).toMatch(/^seed ([1-9]|1[0-2])$/u);
  // The price the search put on the adopted start from the page's answers is close to its price measured on the page.
  expect(done.priced).not.toBeNull();
  expect(Math.abs(done.priced! - done.score) / done.score, "the search's arithmetic price is near the page's measurement").toBeLessThan(0.02);
  // Without the search the page keeps the first paint, which the search's picture beats by its own price, churn aside.
  await open(page, { orderStarts: 0, searchStarts: 0 }, "/samples/estate/", FIVE_ESTATE);
  const first = await readSearch(page);
  expect(first.status).toBe("capped");
  expect(first.tried).toBe(0);
  expect(done.shown, "the shown picture's price fell").toBeLessThan(first.shown);
});

test("a change of pins starts the search afresh, from the seed after the first paint's last", async ({ page }) => {
  // Held on the estate sample like the other two cases: on this repository's five files, folding unconnected rows exposed
  // DEFAULT_LIVE_DOCUMENTATION_CONFIG as the first visible symbol row, whose fan-out pushed the second competition past 90 s (2026-11-24).
  test.setTimeout(60_000);
  await open(page, { orderStarts: 0, searchStarts: 4, searchPatience: 4, moveMs: 0 }, "/samples/estate/", FIVE_ESTATE);
  await localMapSettled(page, 45_000);
  const before = await readSearch(page);
  expect(["capped", "settled"]).toContain(before.status);
  expect(before.tried).toBe(4);
  // Reach an offered row by panning; centered reading does not promise that a neighboring card fits in the frame.
  const found = await page.evaluate(() => {
    for (const card of document.querySelectorAll<HTMLElement>("#map-container .node-card:not(.local-focus)")) {
      const row = card.querySelector<HTMLElement>(".symbol-row:not(.branch-symbol-hidden)");
      if (row) return { id: card.dataset.id!, symbol: row.dataset.symbol! };
    }
    return null;
  });
  expect(found).not.toBeNull();
  const pin = page.locator(`#map-container .node-card[data-id="${found!.id}"] .symbol-row[data-symbol="${found!.symbol}"] .local-symbol-pin`);
  await panIntoView(page, pin);
  // The worker can finish all four starts before Playwright gets control back from the click.
  const restart = await page.locator("#map-container").evaluateHandle(map => {
    let first: Pick<SearchReading, "status" | "tried" | "next"> | undefined;
    const observer = new MutationObserver(() => {
      const data = map.querySelector<HTMLElement>(".local-placed")?.dataset;
      if (data?.searchStatus !== "running") return;
      first = { status: data.searchStatus, tried: Number(data.searchTried), next: Number(data.searchNext) };
      observer.disconnect();
    });
    map.addEventListener("click", () => observer.observe(map, {
      subtree: true, attributeFilter: ["data-search-status", "data-search-tried"]
    }), { capture: true, once: true });
    return () => { observer.disconnect(); return first; };
  });
  await pin.click();
  await localMapSettled(page, 45_000);
  expect(await restart.evaluate(read => read())).toEqual({ status: "running", tried: 0, next: 1 });
  await restart.dispose();
  const again = await readSearch(page);
  // Four starts and a patience of four: the search ends capped, or settled when none of the four was adopted.
  expect(["capped", "settled"]).toContain(again.status);
  expect(again.tried).toBe(4);
  expect(again.next).toBe(5);
});

test("the search settles when a run of starts betters nothing, short of its cap", async ({ page }) => {
  // The stopping rule is the search's own, so it is held on the estate sample like the first case: on this repository's
  // five files the case took 29 s of its 30 s budget by 2026-11-05 and timed out once, the cards having grown.
  await open(page, { orderStarts: 4, searchStarts: 64, searchPatience: 3, moveMs: 0 }, "/samples/estate/", FIVE_ESTATE);
  await localMapSettled(page);
  const done = await readSearch(page);
  expect(done.status).toBe("settled");
  expect(done.tried).toBeGreaterThanOrEqual(3);
  expect(done.tried, "it stopped well short of the cap").toBeLessThan(64);
  expect(done.next).toBe(5 + done.tried);
});
