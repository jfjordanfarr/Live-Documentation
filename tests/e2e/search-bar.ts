/** Helpers for driving the search bar in browser specs: choosing a row by what it is. */
import { expect, type Page } from "@playwright/test";

import { rootNameOf } from "./shell-nav";

export type SearchFieldName = "subject" | "destination";

/** The row wanted: a file by its path, a directory by its path, or a symbol of a file. */
export type WantedRow = { file: string } | { directory: string } | { file: string; symbol: string };

/**
 * Click a field of the bar, type, and choose the row wanted among the results. The destination field keeps the files
 * no path connects under a fold; when the row wanted is not offered and the fold stands, the fold is opened first.
 */
export async function choose(page: Page, field: SearchFieldName, typed: string, wanted: WantedRow): Promise<void> {
  await page.click(`#search-${field}`);
  await page.keyboard.type(typed);
  await page.waitForSelector(`#search-${field}-results .search-row`);
  let index = await rowIndex(page, field, wanted);
  if (index < 0 && await page.locator(`#search-${field}-results .search-row--apart`).count() > 0) {
    await page.click(`#search-${field}-results .search-row--apart`);
    index = await rowIndex(page, field, wanted);
  }
  expect(index, `${JSON.stringify(wanted)} among the rows for "${typed}"`).toBeGreaterThanOrEqual(0);
  await page.click(`#search-${field}-results .search-row[data-index="${index}"]`);
}

/** The index of the row wanted among a field's results, or -1. The scanned folder itself is listed by its own name. */
async function rowIndex(page: Page, field: SearchFieldName, wanted: WantedRow): Promise<number> {
  const rootName = "directory" in wanted && wanted.directory === "" ? await rootNameOf(page) : "";
  return page.evaluate(({ field, wanted, rootName }) => {
    const rows = [...document.querySelectorAll<HTMLElement>(`#search-${field}-results .search-row`)];
    const text = (row: Element, cls: string): string | undefined => row.querySelector(`.${cls}`)?.textContent?.trim();
    if ("symbol" in wanted) {
      let inFile = false;
      for (const [i, row] of rows.entries()) {
        if (row.classList.contains("search-row--file")) inFile = text(row, "search-row-context") === wanted.file;
        else if (inFile && row.classList.contains("search-row--symbol") && text(row, "search-row-name") === wanted.symbol) return i;
      }
      return -1;
    }
    if ("directory" in wanted) {
      return rows.findIndex(row => row.classList.contains("search-row--directory") && text(row, "search-row-name") === (wanted.directory || rootName));
    }
    return rows.findIndex(row => row.classList.contains("search-row--file") && text(row, "search-row-context") === wanted.file);
  }, { field, wanted, rootName });
}
