/**
 * The page's one frame (2026-12-16): no sidebar. The places are a breadcrumb in the top bar beside Back and Forward;
 * the Knowledge Center opens over the map from a button that carries the scan's counts; the palette, the kinds of
 * file shown and the legend are one key; Tuning is a sheet; and the scan's own actions stand at the top right.
 * Asserted by state and order (what is shown, what is named, where focus stands), and on a narrow window by where
 * things lie.
 */
import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

import { PERSISTED_UI_KEY } from "../../packages/explorer/src/client/persistence/local-storage";
import { crumbNames, currentCrumb, displaySwitch, expectPlace, expectSubject, frameCrumbs, goToWorldMap, keyPanel, knowledgeCenter, knowledgeCenterButton, openKey, openKnowledgeCenter, rootNameOf, scanActions, statsLine, tuningSheet } from "./shell-nav";

const CLIENT = "packages/explorer/src/client";
const FILE = `${CLIENT}/errors.ts`;
const local = (node: string): string => `/?view=local&node=${node}`;
/** This checkout's own folder, whose name the built site must show for the folder it scanned. */
const CHECKOUT = path.basename(path.resolve(__dirname, "..", ".."));

test.use({ viewport: { width: 1440, height: 900 } });

async function started(page: Page): Promise<void> {
  await page.goto(local(FILE));
  await expect(statsLine(page)).not.toHaveText(/^Loading/u);
  await expectSubject(page, FILE);
}

test("the frame is one top bar, and nothing of the sidebar is left in the page", async ({ page }) => {
  await started(page);
  for (const retired of ["#sidebar", "#sidebar-toggle", ".nav-item", "#frame-views", "#tuning-frame", "#context-bar", "#context-name"]) {
    await expect(page.locator(retired), `${retired} is retired`).toHaveCount(0);
  }
  const header = page.locator("#frame-header");
  await expect(header).toBeVisible();
  const headerBox = (await header.boundingBox())!;
  expect(headerBox.height, "single-row 48 px desktop header").toBe(48);
  const places = page.getByRole("navigation", { name: "Places", exact: true });
  await expect(places).toBeVisible();
  // Back and Forward stand first, then the crumbs inside Places.
  const order = await places.evaluate(bar => [...bar.querySelectorAll("#history-back, #history-forward, #frame-crumb-list")].map(part => part.id));
  expect(order).toEqual(["history-back", "history-forward", "frame-crumb-list"]);
  // Three zones on one row: Places (left), Search (centre), Actions (right).
  const actions = page.locator("#frame-actions");
  await expect(actions.locator("#knowledge-center-btn")).toBeVisible();
  await expect(actions.locator(scanActions(page))).toHaveCount(1);
  // The keyboard's first stop goes past the bar to the map.
  await expect(page.locator("a.skip-link")).toHaveAttribute("href", "#views");
});

test("the crumbs run from the World Map through the scanned folder and each folder down to the file, and a crumb goes out to its place", async ({ page }) => {
  await started(page);
  const rootName = await rootNameOf(page);
  // The scanned folder is named as the folder is, never by a word of ours.
  expect(rootName, "the scanned folder's crumb is the checkout's own name").toBe(CHECKOUT);
  expect(await crumbNames(page)).toEqual(["World Map", rootName, "packages", "explorer", "src", "client", "errors.ts"]);
  await expect(frameCrumbs(page).last()).toHaveAttribute("aria-current", "location");
  await expect(currentCrumb(page)).toHaveCount(1);

  await frameCrumbs(page).filter({ hasText: /^client$/u }).click();
  await expectSubject(page, CLIENT);
  expect((await crumbNames(page)).at(-1)).toBe("client");
  await expect(currentCrumb(page)).toHaveText("client");

  // The scanned folder's crumb goes out to the whole scan, whose path is the empty one.
  await frameCrumbs(page).nth(1).click();
  await expectSubject(page, "");
  await expect(currentCrumb(page)).toHaveAccessibleName(rootName);
  expect(await crumbNames(page)).toEqual(["World Map", rootName]);

  // And the outermost goes out to the board, where it is the only crumb.
  await goToWorldMap(page);
  expect(await crumbNames(page)).toEqual(["World Map"]);
  await expect(currentCrumb(page)).toHaveAccessibleName("World Map");
});

test("the Knowledge Center opens over the map from the button that carries the counts, and Escape closes it back to the button", async ({ page }) => {
  await started(page);
  const button = knowledgeCenterButton(page);
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute("aria-controls", "view-sources");
  await expect(button).toHaveAttribute("aria-expanded", "false");
  // The counts are in sight without a press, and the button says all of them to a screen reader and in its tooltip.
  await expect(button.locator(statsLine(page))).toBeVisible();
  await expect(statsLine(page).locator(".stats-primary")).toHaveText(/^[\d,]+ files?$/u);
  const counts = (await statsLine(page).textContent())!;
  await expect(button).toHaveAccessibleName(`Knowledge Center: ${counts}`);
  await expect(button).toHaveAttribute("title", new RegExp(`^Knowledge Center\\b.*${counts.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}$`, "u"));
  await expect(knowledgeCenter(page)).toBeHidden();

  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  const center = page.getByRole("dialog", { name: "Knowledge Center", exact: true });
  await expect(center).toBeVisible();
  // On a wide window it stands over the map and puts nothing away: the map under it is still the place's map.
  await expect(center).toHaveAttribute("aria-modal", "false");
  await expect(page.locator("#view-map")).toHaveClass(/active/u);
  await expectSubject(page, FILE);

  await page.keyboard.press("Escape");
  await expect(center).toBeHidden();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(button).toBeFocused();
  // The button closes it as it opened it.
  await button.click();
  await expect(center).toBeVisible();
  await button.click();
  await expect(center).toBeHidden();
});

test("the key holds appearance, the kinds shown and the legend, each under its heading, and Escape closes it back to its button", async ({ page }) => {
  await started(page);
  const button = page.getByRole("button", { name: "Key", exact: true });
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(keyPanel(page)).toBeHidden();
  await button.click();
  const dialog = page.getByRole("dialog", { name: "Key", exact: true });
  await expect(dialog).toBeVisible();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  expect(await dialog.evaluate(panel => [...panel.children].filter(part => !(part as HTMLElement).hidden).map(part => part.id)), "the key's three parts, in order: how the one scene is drawn is asked only there").toEqual(["frame-key-appearance", "frame-key-display", "frame-key-legend"]);
  const headings = dialog.locator(".section-label").filter({ visible: true });
  await expect(headings).toHaveText(["Appearance", "Show", "Legend"]);
  for (const heading of await headings.all()) await expect(heading).toBeVisible();
  await expect(dialog.locator("#frame-key-appearance #tuning-palette")).toBeVisible();
  for (const kind of ["code", "tests", "assets", "docs", "unsupported"] as const) {
    await expect(dialog.locator("#frame-key-display").locator(displaySwitch(page, kind)), `the switch for ${kind}`).toBeVisible();
  }
  await expect(dialog.locator("#frame-key-legend #local-legend")).toBeVisible();

  // A switch in the key is the page's own: its state is the page's.
  const tests = displaySwitch(page, "tests");
  const before = await tests.isChecked();
  await tests.click();
  await expect(tests).toBeChecked({ checked: !before });
  await tests.focus();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(button).toBeFocused();
});

test("off the Local Map the key holds appearance alone: upward from the World dock, downward from the header in Knowledge Center", async ({ page }) => {
  await started(page);
  // On the Local Map the strip's Key button is the way in, and the top bar offers no second one.
  const fromBar = page.locator("#frame-appearance-btn");
  await expect(fromBar).toBeHidden();
  await goToWorldMap(page);
  // On a boarded World Map, Appearance lives in the bottom-centre dock, not duplicated in the header.
  await expect(fromBar).toBeHidden();
  const fromWorldDock = page.locator('#view-world .world-tools button[data-act="appearance"]');
  await expect(fromWorldDock).toBeVisible();
  await expect(fromWorldDock).toHaveAccessibleName("Appearance");
  await expect(fromWorldDock).toHaveAttribute("aria-controls", "frame-key");
  await expect(page.getByRole("button", { name: "Key", exact: true })).toBeHidden();

  await fromWorldDock.click();
  await expect(fromWorldDock).toHaveAttribute("aria-expanded", "true");
  await expect(keyPanel(page)).toBeVisible();
  const keyBox = (await keyPanel(page).boundingBox())!;
  const dockBox = (await page.locator("#view-world .world-tools").boundingBox())!;
  expect(keyBox.y + keyBox.height, "Appearance opens upward above the World dock").toBeLessThanOrEqual(dockBox.y);
  await expect(keyPanel(page).locator("#frame-key-appearance")).toBeVisible();
  await expect(keyPanel(page).locator("#frame-key-display")).toBeHidden();
  await expect(keyPanel(page).locator("#frame-key-legend")).toBeHidden();
  // The palette is the one control every place offers, and here it can be chosen.
  const palette = keyPanel(page).locator("#tuning-palette");
  await palette.selectOption("paper");
  await expect(palette).toHaveValue("paper");

  await page.keyboard.press("Escape");
  await expect(keyPanel(page)).toBeHidden();
  await expect(fromWorldDock).toHaveAttribute("aria-expanded", "false");
  await expect(fromWorldDock).toBeFocused();

  // Back on the Local Map the same key, opened from the strip, has all three parts again, with the palette as chosen.
  await page.locator("#history-back").click();
  await expectPlace(page, "map");
  await expect(fromBar).toBeHidden();
  const key = await openKey(page);
  await expect(key.locator("#frame-key-display")).toBeVisible();
  await expect(key.locator("#frame-key-legend")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(keyPanel(page)).toBeHidden();

  // In Knowledge Center (off-map), the header Appearance button opens the same Appearance-only popover downward.
  await openKnowledgeCenter(page);
  await expect(fromBar).toBeVisible();
  await fromBar.click();
  await expect(keyPanel(page)).toBeVisible();
  const headerBox = (await page.locator("#frame-header").boundingBox())!;
  const kcKeyBox = (await keyPanel(page).boundingBox())!;
  expect(kcKeyBox.y, "Appearance opens downward below the header in Knowledge Center").toBeGreaterThanOrEqual(headerBox.y + headerBox.height);
  await expect(keyPanel(page).locator("#frame-key-display")).toBeHidden();
  await expect(keyPanel(page).locator("#frame-key-legend")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(keyPanel(page)).toBeHidden();
});

test("Tuning is a sheet from the strip with its count before Reset, and it and the key take each other's place", async ({ page }) => {
  // Playwright config seeds `searchStarts: 0` in localStorage; clear it here so Tuning starts on true defaults.
  await page.addInitScript(key => localStorage.removeItem(key), PERSISTED_UI_KEY);
  await started(page);
  const button = page.getByRole("button", { name: "Layout tuning", exact: true });
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await button.click();
  const sheet = page.getByRole("dialog", { name: "Tuning", exact: true });
  await expect(sheet).toBeVisible();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  // The count of settings changed stands before Reset at the sheet's head, and counts nothing until a lever moves.
  await expect(sheet.locator(".tuning-head > #tuning-changed + #tuning-reset")).toHaveCount(1);
  await expect(sheet.locator("#tuning-changed")).toBeHidden();
  await sheet.locator("#tuning-symbol-order").selectOption("alphabetical");
  await expect(sheet.locator("#tuning-changed")).toBeVisible();
  await expect(sheet.locator("#tuning-reset")).toBeEnabled();
  await expect(sheet.locator("#export-layout-settings")).toHaveCount(1);
  // The palette is the key's, and the marbles stand with the 3D layout's appearance.
  await expect(sheet.locator("#tuning-palette")).toHaveCount(0);
  await expect(sheet.locator("details[data-tuning-perspective='3d'] #tuning-marbles")).toHaveCount(1);

  // One at a time: the key takes the sheet's place, and the sheet the key's.
  await page.getByRole("button", { name: "Key", exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(keyPanel(page)).toBeVisible();
  await button.click();
  await expect(keyPanel(page)).toBeHidden();
  await expect(sheet).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(tuningSheet(page)).toBeHidden();
  await expect(button).toBeFocused();
});

test.describe("on a narrow window", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("only the innermost crumb shows, with a way out one scale", async ({ page }) => {
    await started(page);
    const shown = await frameCrumbs(page).evaluateAll(buttons => buttons.filter(button => button.checkVisibility()).map(button => button.textContent));
    expect(shown).toEqual(["errors.ts"]);
    const out = page.getByRole("button", { name: "Out to client", exact: true });
    await expect(out).toBeVisible();
    await out.click();
    await expectSubject(page, CLIENT);
    await expect(currentCrumb(page)).toHaveText("client");
    await expect(page.getByRole("button", { name: "Out to src", exact: true })).toBeVisible();
  });

  test("the counts keep their first figure whole, and nothing of the top bar is off the screen or too small for a finger", async ({ page }) => {
    await started(page);
    // The number of files stays; the rest of the line gives way and is still said by the button.
    const first = statsLine(page).locator(".stats-primary");
    await expect(first).toBeVisible();
    await expect(first).toHaveText(/^[\d,]+ files?$/u);
    await expect(statsLine(page).locator(".stats-detail")).toBeHidden();
    await expect(knowledgeCenterButton(page)).toHaveAccessibleName(`Knowledge Center: ${(await statsLine(page).textContent())!}`);
    expect(await statsLine(page).evaluate(line => line.scrollWidth <= line.clientWidth), "the figure shown is not cut").toBe(true);

    const bar = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const nameOf = (control: HTMLElement): string => control.id || control.getAttribute("aria-label") || (control.textContent ?? "").trim();
      const drawn = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)].filter(control => control.checkVisibility({ visibilityProperty: true }));
      return {
        sideways: document.documentElement.scrollWidth - width,
        outside: drawn("#frame-header button, #frame-header a[href], #frame-header input").filter(control => {
          const box = control.getBoundingClientRect();
          return box.left < -0.5 || box.right > width + 0.5;
        }).map(nameOf),
        small: drawn("#frame-crumbs button, #frame-actions > button, #frame-actions-utils > button, #frame-actions-utils a[href]").filter(control => {
          const box = control.getBoundingClientRect();
          return box.width < 44 || box.height < 44;
        }).map(nameOf)
      };
    });
    expect(bar.sideways, "the page does not scroll sideways").toBeLessThanOrEqual(0);
    expect(bar.outside, "every control of the top bar lies inside the window").toEqual([]);
    expect(bar.small, "every control of the places' bar is a finger's size").toEqual([]);
  });

  test("the Knowledge Center takes the screen, and the key opens inside it", async ({ page }) => {
    await started(page);
    await openKnowledgeCenter(page);
    const center = knowledgeCenter(page);
    await expect(center).toBeVisible();
    // Too narrow to stand beside the map, it is the one thing on the screen until it is closed.
    await expect(center).toHaveAttribute("aria-modal", "true");
    const inWindow = (box: { x: number; y: number; width: number; height: number } | null): boolean =>
      box !== null && box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844;
    expect(inWindow(await center.boundingBox()), "the Knowledge Center lies inside the window").toBe(true);
    await page.keyboard.press("Escape");
    await expect(center).toBeHidden();
    await expect(knowledgeCenterButton(page)).toBeFocused();

    const key = await openKey(page);
    expect(inWindow(await key.boundingBox()), "the key lies inside the window").toBe(true);
    await expect(key.locator("#frame-key-legend #local-legend")).toBeVisible();
  });
});
