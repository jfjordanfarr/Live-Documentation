import { test, expect } from "@playwright/test";

import { linkOf } from "./link-state";
import { enterBuilding, expectPlace, goToLocalMap, openKnowledgeCenter } from "./shell-nav";
import { localMapSettled, panIntoView } from "./still-picture";

const FIXTURE_DIR = "packages/engine/src";
const FIXTURE_SUBDIR = `${FIXTURE_DIR}/config`;
const FIXTURE_FILE = `${FIXTURE_SUBDIR}/liveDocumentationConfig.ts`;
/** Another file of the folder, which the first one's answer holds too. */
const OTHER_FILE = `${FIXTURE_SUBDIR}/readConfiguration.ts`;

/**
 * Back and Forward between places. A move to another view, another file or another folder is an entry in the
 * browser's history; a pin, an expanded card, a pan or a zoom rewrites the entry of the place it is made in, so Back
 * never walks through pins. The page's own buttons and the browser's go the same way.
 */

/** The building of this repository's own board that has a way in. */
const BUILDING = "live-documentation";

test.describe("Back and Forward", () => {
  test("walk back and forward through the views visited, by the page's buttons and the browser's", async ({ page }) => {
    await page.goto("/");
    await expectPlace(page, "world");
    await expect(page.locator("#history-back")).toBeDisabled();
    await expect(page.locator("#history-forward")).toBeDisabled();

    await goToLocalMap(page, BUILDING);
    await openKnowledgeCenter(page);
    await expect(page.locator("#history-back")).toBeEnabled();

    await page.locator("#history-back").click();
    await expectPlace(page, "map");
    await expect(page.locator("#history-forward")).toBeEnabled();

    await page.goBack();
    await expectPlace(page, "world");
    await expect(page.locator("#history-back")).toBeDisabled();

    await page.locator("#history-forward").click();
    await expectPlace(page, "map");
    await page.goForward();
    await expectPlace(page, "sources");
    await expect(page.locator("#history-forward")).toBeDisabled();
  });

  test("an opened folder is a step back, and pins made in it are not", async ({ page }) => {
    await page.goto(`/?view=local&node=${FIXTURE_FILE}&dir=${FIXTURE_DIR}`);
    const open = page.getByRole("button", { name: `Open ${FIXTURE_SUBDIR}`, exact: true });
    await panIntoView(page, open);
    await open.click();
    await localMapSettled(page);
    // Opening the full subdir auto-fits to k ≈ 0.44, inside the 0.62 schematic LOD that hides inline card More buttons;
    // zoom back to reading size (replaceState, no new history entry) to open the card's menu.
    await page.getByRole("button", { name: "Return to reading size", exact: true }).click();
    await localMapSettled(page);
    const folderUrl = page.url();

    // The file arrived at was pinned by the opening, so that the folder stands beside its answer: one pin and two folders.
    await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");
    const card = page.locator(`.node-card[data-id="${OTHER_FILE}"]`);
    const more = card.getByRole("button", { name: "More actions for readConfiguration.ts", exact: true });
    await panIntoView(page, more);
    await more.click();
    await page.getByRole("menuitem", { name: "Pin file", exact: true }).click();
    await expect(page.locator(".pin-tray-toggle")).toHaveText("2 pins");
    expect(linkOf(page).read, "an explicit pin does not create an evidence-history step").toBeNull();
    await page.getByRole("button", { name: "Show pins", exact: true }).click();
    await expect(page.getByRole("button", { name: `Release ${OTHER_FILE}`, exact: true })).toBeVisible();
    expect(page.url(), "a pin changes the address of the place").not.toBe(folderUrl);

    await openKnowledgeCenter(page);
    await page.goBack();
    await expectPlace(page, "map");
    await expect(page.getByRole("button", { name: `Release ${OTHER_FILE}`, exact: true }), "the place comes back with its file pin").toBeVisible();

    await page.goBack();
    await expectPlace(page, "map");
    await expect(page.getByRole("button", { name: `Release ${OTHER_FILE}`, exact: true }), "Back left the folder, not the pins").toHaveCount(0);
    await expect(page.locator(".pin-tray-toggle")).toHaveText("1 folder");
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
    expect(linkOf(page).documentRead).toBe("board.md");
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
    await enterBuilding(page, BUILDING);
    const readme = page.locator('#view-map .node-card[data-id="README.md"]');
    await expect(readme).toBeVisible();
    expect(linkOf(page).openFolders.length).toBe(0);

    await page.goBack();
    await expectPlace(page, "world");

    await page.goForward();
    await expect(page.locator("#view-map.active")).toHaveCount(1);
    await expect(readme).toBeVisible();
    expect(linkOf(page).openFolders.length).toBe(0);
  });
});
