import { test, expect, type Page } from "@playwright/test";

import { currentSnapshot } from "./search-bar";
import { localMapSettled, panIntoView } from "./still-picture";

const FIXTURE_DIR = "packages/engine/src";
const FIXTURE_SUBDIR = `${FIXTURE_DIR}/config`;
const FIXTURE_FILE = `${FIXTURE_SUBDIR}/liveDocumentationConfig.ts`;

/**
 * Back and Forward between places. A move to another view, another file or another folder is an entry in the
 * browser's history; a pin, an expanded card, a pan or a zoom rewrites the entry of the place it is made in, so Back
 * never walks through pins. The page's own buttons and the browser's go the same way.
 */

const activeView = (page: Page): Promise<string | null> => page.locator(".nav-item.active").getAttribute("data-view");

const openView = async (page: Page, view: string): Promise<void> => {
  await page.locator(`.nav-item[data-view="${view}"]`).click();
  await expect.poll(() => activeView(page)).toBe(view);
};

test.describe("Back and Forward", () => {
  test("walk back and forward through the views visited, by the page's buttons and the browser's", async ({ page }) => {
    await page.goto("/");
    await expect.poll(() => activeView(page)).toBe("world");
    await expect(page.locator("#history-back")).toBeDisabled();
    await expect(page.locator("#history-forward")).toBeDisabled();

    await openView(page, "map");
    await openView(page, "sources");
    await expect(page.locator("#history-back")).toBeEnabled();

    await page.locator("#history-back").click();
    await expect.poll(() => activeView(page)).toBe("map");
    await expect(page.locator("#history-forward")).toBeEnabled();

    await page.goBack();
    await expect.poll(() => activeView(page)).toBe("world");
    await expect(page.locator("#history-back")).toBeDisabled();

    await page.locator("#history-forward").click();
    await expect.poll(() => activeView(page)).toBe("map");
    await page.goForward();
    await expect.poll(() => activeView(page)).toBe("sources");
    await expect(page.locator("#history-forward")).toBeDisabled();
  });

  test("an opened folder is a step back, and pins made in it are not", async ({ page }) => {
    await page.goto(`/?view=local&node=${FIXTURE_FILE}&dir=${FIXTURE_DIR}`);
    const open = page.getByRole("button", { name: `Open ${FIXTURE_SUBDIR}`, exact: true });
    await panIntoView(page, open);
    await open.click();
    await localMapSettled(page);
    const folderUrl = page.url();

    const card = page.locator(`.node-card[data-id="${FIXTURE_FILE}"]`);
    const more = card.getByRole("button", { name: "More actions for liveDocumentationConfig.ts", exact: true });
    await panIntoView(page, more);
    await more.click();
    await page.getByRole("menuitem", { name: "Pin file", exact: true }).click();
    await expect(page.locator(".pin-tray-toggle")).toHaveText("3 pins");
    expect(currentSnapshot(page).inspection, "an explicit pin does not create an evidence-history step").toBeNull();
    await page.getByRole("button", { name: "Show pins", exact: true }).click();
    await expect(page.getByRole("button", { name: `Release ${FIXTURE_FILE}`, exact: true })).toBeVisible();
    expect(page.url(), "a pin changes the address of the place").not.toBe(folderUrl);

    await openView(page, "sources");
    await page.goBack();
    await expect.poll(() => activeView(page)).toBe("map");
    await expect(page.getByRole("button", { name: `Release ${FIXTURE_FILE}`, exact: true }), "the place comes back with its file pin").toBeVisible();

    await page.goBack();
    await expect.poll(() => activeView(page)).toBe("map");
    await expect(page.getByRole("button", { name: `Release ${FIXTURE_FILE}`, exact: true }), "Back left the folder, not the pins").toHaveCount(0);
    await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");
    await expect(page.getByRole("button", { name: `Open ${FIXTURE_SUBDIR}`, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: `Close ${FIXTURE_SUBDIR}`, exact: true })).toHaveCount(0);
  });

  test("the board's author can point to the files behind the drawing and the reader can come back", async ({ page }) => {
    await page.goto("/");
    const book = page.getByRole("button", { name: "Read Browser scanner" });
    await book.click();
    const reader = page.locator("#detail-panel");
    const source = reader.getByRole("link", { name: "scanner builder" });
    await expect(source).toBeVisible();
    expect(currentSnapshot(page).inspection).toMatchObject({ kind: "bundled-doc", path: "board.md" });
    await page.reload();
    await expect(source).toBeVisible();
    await source.click();
    await expect(reader).toContainText("scannerBuilder.ts");
    await page.goBack();
    await expect(source).toBeVisible();
    await page.goBack();
    await expect(reader).toBeHidden();
    await expect(book).toBeVisible();
  });

  test("a thing opened from the World Map is a step back to the board, and Forward opens it again", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => window.__worldMap?.ready === true);
    await page.evaluate(() => window.__worldMap!.pin("piece", "live-documentation"));
    await page.locator("#view-world .world-evidence a[data-open='live-documentation']").click();
    const readme = page.locator('#view-map .node-card[data-id="README.md"]');
    await expect(readme).toBeVisible();
    expect(currentSnapshot(page).openDirectories.size).toBe(0);

    await page.goBack();
    await expect(page.locator("#view-world.active")).toHaveCount(1);
    await expect.poll(() => activeView(page)).toBe("world");

    await page.goForward();
    await expect(page.locator("#view-map.active")).toHaveCount(1);
    await expect(readme).toBeVisible();
    expect(currentSnapshot(page).openDirectories.size).toBe(0);
  });
});
