import { expect, test, type Page } from "@playwright/test";

import { classifyReaderReason } from "../../packages/engine/src/live-docs/stops";
import { linkCode } from "./link-state";

/**
 * What a doc says its file's reader left unlinked, and why (2026-12-04): each reason in the run's own words with the
 * names it holds, written in the doc's `Left Unlinked` section, which the bundle carries on the file. The reader folds
 * each reason beneath the file's true lines, with how many names it holds, and opens it to the names; the Knowledge
 * Center counts the names among its reading stops (2026-12-16: eight closed stops, each reason folded into one by the
 * engine's table) and opens a stop to its files and their names. Every count is computed again from
 * `explorer-data.json`, so that a panel that showed other counts or other names would fail. None of it is a line, so
 * the map draws nothing for it.
 */

interface Group { reason: string; names: string[] }
interface Bundle { graph: { files: Record<string, { leftUnlinked?: Group[] }> } }

test.use({ viewport: { width: 1400, height: 900 } });

const filesOf = async (page: Page): Promise<Array<[string, Group[]]>> => {
  const bundle = await (await page.request.get("/explorer-data.json")).json() as Bundle;
  return Object.entries(bundle.graph.files).flatMap(([path, file]) => (file.leftUnlinked?.length ? [[path, file.leftUnlinked] as [string, Group[]]] : []));
};

test("the reader folds each reason its doc gives beneath the file's lines, with its count, and opens it to the names", async ({ page }) => {
  const files = await filesOf(page);
  expect(files.length, "this repository holds a file that left a name unlinked").toBeGreaterThan(0);
  const [path, groups] = files.find(([, groups]) => groups.length > 1) ?? files[0];
  await page.goto(`/?s=${linkCode({ subject: path, read: path })}`);
  const rows = page.locator("#detail-panel [data-reader-section='dependencies'] details.dep-unlinked");
  await expect(rows).toHaveCount(groups.length);
  await expect(rows.locator(".dep-unlinked-reason")).toHaveText(groups.map(group => group.reason));
  await expect(rows.locator("summary .dep-count")).toHaveText(groups.map(group => String(group.names.length)));
  // Folded at rest; opened, the names as the code wrote them, and nothing else.
  await expect(rows.first().locator(".dep-unlinked-names")).toBeHidden();
  await rows.first().locator("summary").click();
  await expect(rows.first().locator(".dep-unlinked-names code")).toHaveText(groups[0].names);
  // Never a link: a name left unlinked goes nowhere.
  await expect(rows.locator("a")).toHaveCount(0);
});

/**
 * The stops that only a reader's reason feeds: a count there is exactly the names left unlinked for it. Unanswered also
 * counts the references nothing answers, and what a leave-out list hid is counted and never named.
 */
const NAMES_ONLY = ["ambiguous", "runtime-value", "unresolved"] as const;
/** The rows a stop shows before More is pressed. */
const FIRST_PAGE = 40;

test("the Knowledge Center counts the names left unlinked among its reading stops, and opens a stop to its files and their names", async ({ page }) => {
  const files = await filesOf(page);
  // Each reason in the run's own words folds into one of the eight stops; one the table does not know is Unresolved.
  const byStop = new Map<string, Array<{ file: string; name: string }>>();
  for (const [path, groups] of files) for (const group of groups) {
    const stop = classifyReaderReason(group.reason) ?? "unresolved";
    if (stop === "left-out") continue;
    byStop.set(stop, [...(byStop.get(stop) ?? []), ...group.names.map(name => ({ file: path, name }))]);
  }
  expect(byStop.size, "this repository's readers left a name unlinked").toBeGreaterThan(0);
  await page.goto("/?view=sources");
  await page.waitForSelector("#sources-container h1", { timeout: 15_000 });
  const stops = page.locator("[data-section='stops']");
  await expect(stops.locator("h2 .sources-title")).toHaveText("Reading stops");
  const chip = (stop: string) => stops.locator(`.sources-stop-chip[data-stop-reason="${stop}"]`);
  const counted = async (stop: string): Promise<number> => Number((await chip(stop).locator(".sources-stop-count").innerText()).replace(/\D/gu, ""));
  for (const [stop, names] of byStop) {
    if ((NAMES_ONLY as readonly string[]).includes(stop)) expect(await counted(stop), `${stop}: the names left unlinked for it`).toBe(names.length);
    else expect(await counted(stop), `${stop}: at least the names left unlinked for it`).toBeGreaterThanOrEqual(names.length);
  }

  // Folded at rest. A stop of names alone opens to each file and the name it left there, and to nothing else.
  const stop = NAMES_ONLY.find(each => byStop.has(each));
  expect(stop, "this repository has a stop that holds only names left unlinked").toBeDefined();
  const expected = byStop.get(stop!)!;
  await expect(stops.locator(".sources-stops-detail")).toHaveCount(0);
  await chip(stop!).click();
  await expect(chip(stop!)).toHaveAttribute("aria-pressed", "true");
  const rows = stops.locator(`.sources-stops-detail[data-active-stop="${stop}"] .sources-stop-row`);
  await expect(rows).toHaveCount(Math.min(expected.length, FIRST_PAGE));
  const key = (row: { file: string; name: string }): string => JSON.stringify([row.file, row.name]);
  const listed = (await rows.evaluateAll(items => items.map(item => ({
    file: item.querySelector<HTMLElement>(".sources-file")?.dataset.nodeId ?? "", name: item.querySelector(".sources-stop-target")?.textContent ?? ""
  })))).map(key);
  if (expected.length <= FIRST_PAGE) expect(listed.sort()).toEqual(expected.map(key).sort());
  else expect(listed.filter(row => !expected.map(key).includes(row)), "every row shown is a name the scan left unlinked for this stop").toEqual([]);
  // Never a link: a name left unlinked goes nowhere.
  await expect(rows.locator("a")).toHaveCount(0);
  // The same chip folds it again.
  await chip(stop!).click();
  await expect(stops.locator(".sources-stops-detail")).toHaveCount(0);
});
