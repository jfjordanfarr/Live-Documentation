import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { DEFAULT_RETURN_COST } from "../../packages/explorer/src/client/views/localView/cycle-order";
import { linkCode } from "./link-state";
import { localMapSettled } from "./still-picture";

/**
 * A cycle's other orders as trials of the continuing search (2026-11-16). The first draw stands every cycle in the greedy
 * order; the search then tries each other order on the page's own measurements, priced with the wires' horizontal length
 * and Tuning's Return Cost for every returning reference, and moves to one only when it pays for its move. The 3D
 * button's count and the cards' feet follow the move. A held file's picture is not arranged by a search (2026-12-22), so
 * the cases open a folder with every connection drawn: the Rosetta C# program's `src/Models/`, whose `ModelFactory.cs` and
 * `Record.cs` use each other. The greedy order draws two returning references, and standing the pair the other way round
 * returns one at the cost of longer wires: the page priced that order 1,985 px cheaper at the default cost of 1,500 on
 * 2026-12-22. A fixed program, so this repository's growth does not move the line.
 */
const SITE = "/samples/rosetta/csharp/";

const link = (returnCost?: number): string => `${SITE}?s=${linkCode({
  start: "cards",
  held: ["src/Models/"],
  connections: true,
  ...(returnCost === undefined ? null : { settings: { localMap: { returnCost } } })
})}`;

/** Opens the address, the models' by default, with the search seeded as asked, and records every count of returning connections the overlay shows. */
async function open(page: Page, localMap: Record<string, number>, address = link()): Promise<void> {
  await page.addInitScript(({ key, value }) => { window.localStorage.setItem(key, value); }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...localMap } } }) });
  await page.addInitScript(() => {
    const counts: number[] = [];
    (window as unknown as { backwardCounts: number[] }).backwardCounts = counts;
    new MutationObserver(records => {
      for (const record of records) {
        const value = (record.target as HTMLElement).dataset.backwardConnections;
        if (value !== undefined && counts[counts.length - 1] !== Number(value)) counts.push(Number(value));
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-backward-connections"] });
  });
  await page.goto(address);
  await page.waitForSelector("#map-container .local-placed", { timeout: 30_000 });
  await localMapSettled(page, 60_000);
}

/** The counts the overlay showed, what the search did with the cycle, and the cards' feet as they stand. */
const read = (page: Page) => page.evaluate(() => {
  const root = document.querySelector<HTMLElement>("#map-container .local-placed")!;
  const feet = [...document.querySelectorAll<HTMLElement>("#map-container .node-card .local-back-references")]
    .reduce((sum, note) => sum + Number(/^\d+/u.exec(note.textContent ?? "")?.[0] ?? 0), 0);
  return {
    counts: (window as unknown as { backwardCounts: number[] }).backwardCounts,
    tried: Number(root.dataset.searchCycleTried ?? 0), adopted: Number(root.dataset.searchCycleAdopted ?? 0), feet, endpoints: root.dataset.searchEndpoints
  };
});

test("with the search on, a picture with a cycle arrives in the greedy order, moves once to the cheaper order, and the cue and the feet follow", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, { searchStarts: 4, searchPatience: 4, moveMs: 0 });
  const searched = await read(page);
  expect(searched.tried, "the cycle's other order was tried").toBeGreaterThanOrEqual(1);
  expect(searched.adopted, "and adopted once").toBe(1);
  expect(searched.endpoints, "the search measured the returning references' endpoints when it first needed them").toBe("every");
  expect(searched.counts, "the cue counted the greedy order's returns, then the one left").toEqual([2, 1]);
  expect(searched.feet, "the return left is told at both its cards").toBe(2);
});

test("with the search off, the picture stays as first drawn: the greedy order, its return counted and told at its cards", async ({ page }) => {
  await open(page, { searchStarts: 0 });
  const first = await read(page);
  expect(first.tried).toBe(0);
  expect(first.counts).toEqual([2]);
  expect(first.feet, "each return is told at both its cards").toBe(4);
  await expect(page.getByRole("button", { name: "3D", exact: true })).toHaveAttribute("data-backward", "some");
});

test("a link that names a Return Cost prices the picture at it, and Tuning shows the cost", async ({ page, context }) => {
  test.setTimeout(90_000);
  const searching = { searchStarts: 4, searchPatience: 4, moveMs: 0 };
  /** What the picture first drawn cost, by the search's own account when it tried the pair's other order. */
  const shown = (of: Page): Promise<number> => of.locator("#map-container .local-placed").evaluate(root => (JSON.parse((root as HTMLElement).dataset.searchCycleTrials!) as Array<{ shown: number }>)[0].shown);
  await open(page, searching, link(0));
  await expect(page.locator("#tuning-return-cost")).toHaveValue("0");
  // The same picture at a dearer return, in a page of its own: its two returning references are all that costs more.
  const dear = await context.newPage();
  await open(dear, searching, link(4000));
  await expect(dear.locator("#tuning-return-cost")).toHaveValue("4000");
  expect(await shown(dear) - await shown(page), "two returns at 4,000 px").toBe(2 * 4000);
  await dear.close();
  await page.goto(link());
  await page.waitForSelector("#map-container .local-placed", { timeout: 30_000 });
  await localMapSettled(page, 60_000);
  await expect(page.locator("#tuning-return-cost")).toHaveValue(String(DEFAULT_RETURN_COST));
});
