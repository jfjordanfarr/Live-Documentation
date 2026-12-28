import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { dropFolder, SCANNER_HTML } from "./scanner-drop";
import { openKnowledgeCenter } from "./shell-nav";
import { localMapStill } from "./still-picture";

/**
 * A file that others name and that is not there is an empty frame on the map, beside the file that names it, with a
 * broken line between them; and the Knowledge Center lists it with the way there. "Having the explorer visually flag
 * broken links/dependencies would be absolutely phenomenal" (the owner, December 9, 2025). The folder is made here and
 * scanned by the page itself.
 */
test.use({ viewport: { width: 1400, height: 820 } });

const FILES: Record<string, string> = {
  "site/index.html": '<link rel="stylesheet" href="css/gone.css"><img src="img/logo.png"><img src="img/banner.png"><a href="/contact">Contact</a><a href="help/">Help</a>',
  "site/print.css": '@import "css/gone.css"; body { background: url(img/logo.png); }',
  "site/img/logo.png": "x"
};
const GONE = "missing:site/css/gone.css", BANNER = "missing:site/img/banner.png";
const card = (page: Page, id: string) => page.locator(`#map-container .thing .node-card[data-id="${id}"]`);
const panel = (page: Page) => page.locator("#small-panel");

let folder = "";
test.beforeAll(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), "missing-files-"));
  for (const [name, text] of Object.entries(FILES)) {
    fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    fs.writeFileSync(path.join(folder, name), text, "utf8");
  }
});
test.afterAll(() => fs.rmSync(folder, { recursive: true, force: true }));

/** Scan the folder in the page, and go to the page file from the Knowledge Center's list of what is missing. */
async function scanned(page: Page): Promise<void> {
  await page.goto(pathToFileURL(SCANNER_HTML).href);
  await dropFolder(page, folder);
  await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 30_000 });
  await page.locator("#scanner-start-scan").click();
  await page.locator("#map-container .local-placed").waitFor({ timeout: 60_000 });
}

test("a file that is not there is an empty frame beside what names it, and one press says who does", async ({ page }) => {
  await scanned(page);
  await openKnowledgeCenter(page);
  const missing = page.locator('#view-sources [data-section="missing"]');
  await expect(missing.locator(".sources-count").first()).toHaveText("2");
  // The one that two files name comes first; a place that a server answers for is no missing file.
  await expect(missing.locator(".sources-missing")).toHaveText(["site/css/gone.css", "site/img/banner.png"]);
  await missing.getByRole("button", { name: "site/index.html" }).first().click();
  await card(page, "site/index.html").waitFor();
  await localMapStill(page);

  const gone = card(page, GONE), banner = card(page, BANNER);
  await expect(gone).toHaveText("css/gone.css");
  await expect(gone).toHaveCSS("border-top-style", "dashed");
  // The picture that is not there stands in the folder that is. The style sheet's folder is not there, and is not drawn.
  const within = async (inner: { x: number; y: number }, directory: string): Promise<boolean> => { const box = (await page.locator(`#map-container .thing-outline[data-directory="${directory}"]`).boundingBox())!; return inner.x > box.x && inner.x < box.x + box.width && inner.y > box.y && inner.y < box.y + box.height; };
  expect(await within((await banner.boundingBox())!, "site/img")).toBe(true);
  expect(await within((await gone.boundingBox())!, "site/img")).toBe(false);
  await expect(page.locator('#map-container .thing-outline[data-directory="site/css"]')).toHaveCount(0);
  const line = page.locator(`.connections-layer .thing-line--missing[data-target-id="${GONE}"]`);
  await expect(line).toHaveCount(1);
  expect(await line.evaluate(path => getComputedStyle(path).strokeDasharray)).not.toBe("none");
  await expect(page.locator('.connections-layer .thing-line[data-target-id="site/img/logo.png"]:not(.thing-line--missing)')).toHaveCount(1);

  await gone.getByRole("button").click();
  await expect(panel(page)).toContainText("No file here.");
  // It cannot be held or read, and it is said once who names it; the one that is not on the map yet as well.
  await expect(panel(page).getByRole("button", { name: /^(Pin|Read)$/u })).toHaveCount(0);
  await expect(panel(page).locator(".panel-end")).toHaveText(["index.html", "print.css"]);
  await panel(page).locator(".panel-end", { hasText: "print.css" }).click();
  await card(page, "site/print.css").waitFor();
  await localMapStill(page);
  // Both files are held now, and the frame they share stands once, with a line to each.
  await expect(gone).toHaveCount(1);
  await expect(line).toHaveCount(2);
});
