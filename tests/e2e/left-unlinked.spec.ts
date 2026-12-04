import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";

/**
 * What a doc says its file's reader left unlinked, and why (2026-12-04): each reason in the run's own words with the
 * names it holds, written in the doc's `Left Unlinked` section, which the bundle carries on the file. The reader folds
 * each reason beneath the file's true lines, with how many names it holds, and opens it to the names; Knowledge Sources
 * counts the names by reason across the scan and opens each reason to its files and each file to its names. Every
 * expectation is computed again from `explorer-data.json`, so that a panel that showed other reasons or other counts
 * would fail. None of it is a line, so the map draws nothing for it.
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
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", selectedNodeId: path, inspection: { kind: "file", nodeId: path } })}`);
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

test("Knowledge Sources counts the names left unlinked by reason, and opens a reason to its files and a file to its names", async ({ page }) => {
  const files = await filesOf(page);
  const byReason = new Map<string, Array<[string, string[]]>>();
  for (const [path, groups] of files) for (const group of groups) byReason.set(group.reason, [...(byReason.get(group.reason) ?? []), [path, group.names]]);
  const count = (reason: string): number => byReason.get(reason)!.reduce((sum, [, names]) => sum + names.length, 0);
  const reasons = [...byReason.keys()].sort((left, right) => count(right) - count(left) || (left < right ? -1 : left > right ? 1 : 0));
  await page.goto("/?view=sources");
  await page.waitForSelector("#sources-container h1", { timeout: 15_000 });
  // A section of its own, after the walk's: the choice of where to walk from does not change it.
  const heading = page.locator("[data-section='left-unlinked'] h2");
  await expect(heading.locator(".sources-title")).toHaveText("Left unlinked");
  await expect(heading.locator(".sources-count")).toHaveText(reasons.reduce((sum, reason) => sum + count(reason), 0).toLocaleString());
  const groups = page.locator("[data-list='left-unlinked'] > details");
  await expect(groups.locator("> summary .sources-group-name")).toHaveText(reasons);
  const first = groups.first();
  const holders = byReason.get(reasons[0])!.sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  await expect(first.locator("> summary .sources-count")).toHaveText(`${count(reasons[0]).toLocaleString()} name${count(reasons[0]) === 1 ? "" : "s"} in ${holders.length.toLocaleString()} file${holders.length === 1 ? "" : "s"}`);
  await first.locator("> summary").click();
  const listed = await first.locator("> details .sources-file").evaluateAll(buttons => buttons.map(button => (button as HTMLElement).dataset.nodeId));
  expect(listed).toEqual(holders.map(([path]) => path));
  await first.locator("> details > summary .sources-count").first().click();
  await expect(first.locator("> details").first().locator("code")).toHaveText(holders[0][1]);
});
