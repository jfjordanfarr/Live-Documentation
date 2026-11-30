import { expect, test, type Browser, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION, type PersistedUi } from "../../packages/explorer/src/client/persistence/local-storage";
import { panIntoView } from "./still-picture";

/**
 * What a link brings is shown and never saved (the owner, 2026-11-16: "So: by default, no. Opening a sent link
 * shouldn't cause your local settings to change."). A link, or any address Back or Forward returns to, may carry layout
 * settings and Display switches; the page shows them. Only the reader's own act on a control is saved, and only for
 * what that act changes. Until 2026-11-29 the reader's first touch of any control after opening a link saved everything
 * on screen, the link's settings among them, and lost the reader's own values the link had overridden (the design
 * system's fork 12 of 2026-11-18, and the reversibility survey's finding on Back).
 *
 * Each case starts from a reader whose own saved settings differ from the defaults and from the link's, seeded once in
 * the context's storage, so that what the page saves later is read back as it wrote it.
 */
test.use({ viewport: { width: 1440, height: 900 } });

const FILE = "packages/generator/src/generator.ts";
const PLAIN = `/?view=local&node=${encodeURIComponent(FILE)}`;

/** The reader's own settings: Related Docs shown, wider columns, longer wire stubs; the suite's search off. */
const OWN: PersistedUi = {
  version: PERSISTED_UI_VERSION,
  filters: { showRelatedDocs: true },
  tuning: { localMap: { searchStarts: 0, columnGap: 140 }, bezier: { stubMin: 20 } }
};

/** The link's: tests hidden, Citing Docs shown, Related Docs hidden; narrow columns and wide bands. */
const LINK_FILTERS = { showTests: false, showAssets: false, showRelatedDocs: false, showCitingDocs: true };
const LINK_LAYOUT = { localMap: { columnGap: 60, bandGap: 40 } };

const linkTo = (snapshot: Partial<UrlStateSnapshot> = {}): string => `/?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: FILE, filters: LINK_FILTERS, layout: LINK_LAYOUT, ...snapshot
})}`;

/** A fresh context whose browser holds the reader's own settings, and its page. */
async function reader(browser: Browser, baseURL: string | undefined): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: new URL(baseURL!).origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify(OWN) }] }] } });
  return { page: await context.newPage(), close: () => context.close() };
}

async function opened(page: Page, address: string): Promise<void> {
  await page.goto(address);
  await page.locator(".local-placed").first().waitFor({ timeout: 20_000 });
}

/** What the browser keeps of the reader's settings. */
const saved = (page: Page): Promise<unknown> => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "null") as unknown, PERSISTED_UI_KEY);

/** The Display switches as the page shows them. */
const display = (page: Page) => page.evaluate(() => {
  const checked = (id: string): boolean => document.querySelector<HTMLInputElement>(`#${id}`)!.checked;
  return { showTests: checked("filter-toggle-tests"), showAssets: checked("filter-toggle-assets"), showRelatedDocs: checked("filter-toggle-related-docs"), showCitingDocs: checked("filter-toggle-citing-docs") };
});

const tuningHeading = (page: Page) => page.locator(".sidebar-details > summary");
const lever = (page: Page, name: string) => page.locator(`#tuning-${name}`);

/** The reader's own settings with `change` made: what is to be saved after one act of theirs. */
const ownWith = (change: { filters?: object; localMap?: object }): PersistedUi => ({
  ...OWN,
  filters: { ...OWN.filters, ...change.filters },
  tuning: { ...OWN.tuning, localMap: { ...OWN.tuning!.localMap, ...change.localMap } }
});

test("a link's settings are shown and, when the reader moves one Tuning lever, only that lever is saved as theirs", async ({ browser, baseURL }) => {
  const { page, close } = await reader(browser, baseURL);
  try {
    await opened(page, linkTo());
    expect(await display(page), "the link's Display switches are shown").toEqual(LINK_FILTERS);
    await tuningHeading(page).click();
    await expect(lever(page, "column-gap"), "the link's column gap is shown").toHaveValue("60");
    await expect(lever(page, "band-gap")).toHaveValue("40");

    await lever(page, "item-gap").fill("40");
    await expect.poll(() => saved(page), "the reader's own settings with Card Gap changed, and nothing of the link's").toEqual(ownWith({ localMap: { itemGap: 40 } }));
    await expect(lever(page, "column-gap"), "the link's picture stays on screen").toHaveValue("60");
    expect(await display(page)).toEqual(LINK_FILTERS);

    await opened(page, PLAIN);
    await tuningHeading(page).click();
    await expect(lever(page, "column-gap"), "the reader's own column gap").toHaveValue("140");
    await expect(lever(page, "band-gap"), "the default band gap, not the link's").toHaveValue("28");
    await expect(lever(page, "item-gap"), "the lever the reader moved").toHaveValue("40");
    expect(await display(page), "the reader's own Display switches").toEqual({ showTests: true, showAssets: false, showRelatedDocs: true, showCitingDocs: false });
  } finally {
    await close();
  }
});

test("a link's Display switches are shown and, when the reader turns one, only that switch is saved as theirs", async ({ browser, baseURL }) => {
  const { page, close } = await reader(browser, baseURL);
  try {
    await opened(page, linkTo());
    await page.locator("#filter-toggle-assets").check();
    await expect.poll(() => saved(page), "the reader's own settings with Show Assets on, and nothing of the link's").toEqual(ownWith({ filters: { showAssets: true } }));
    expect(await display(page), "the link's switches stay on screen, with the one turned").toEqual({ ...LINK_FILTERS, showAssets: true });

    await opened(page, PLAIN);
    expect(await display(page), "the reader's own switches with Show Assets on").toEqual({ showTests: true, showAssets: true, showRelatedDocs: true, showCitingDocs: false });
    await tuningHeading(page).click();
    await expect(lever(page, "column-gap")).toHaveValue("140");
    await expect(lever(page, "band-gap")).toHaveValue("28");
  } finally {
    await close();
  }
});

test("Reset to defaults on a link's view is the reader's act on every Tuning setting, and leaves their Display switches as they had them", async ({ browser, baseURL }) => {
  const { page, close } = await reader(browser, baseURL);
  try {
    await opened(page, linkTo());
    await tuningHeading(page).click();
    await page.getByRole("button", { name: "Reset to defaults", exact: true }).click();
    await expect.poll(() => saved(page), "the defaults for Tuning; the reader's own switches, not the link's").toEqual({ version: PERSISTED_UI_VERSION, filters: OWN.filters });

    await opened(page, PLAIN);
    await tuningHeading(page).click();
    await expect(lever(page, "column-gap")).toHaveValue("100");
    await expect(lever(page, "stub-min")).toHaveValue("8");
    expect(await display(page)).toEqual({ showTests: true, showAssets: false, showRelatedDocs: true, showCitingDocs: false });
  } finally {
    await close();
  }
});

test("a reset on a link's view taken back gives the reader their own Tuning again, not the link's", async ({ browser, baseURL }) => {
  const { page, close } = await reader(browser, baseURL);
  try {
    await opened(page, linkTo());
    await tuningHeading(page).click();
    const reset = page.getByRole("button", { name: "Reset to defaults", exact: true });
    await reset.click();
    await expect(reset).toHaveAttribute("aria-pressed", "true");
    await reset.click();
    await expect(lever(page, "column-gap"), "the link's picture is back on screen").toHaveValue("60");
    await expect.poll(() => saved(page), "the reader's own settings as they were").toEqual(OWN);
  } finally {
    await close();
  }
});

test("Back to an entry whose address carries other settings shows them, and the next act saves only what it changes", async ({ browser, baseURL }) => {
  const { page, close } = await reader(browser, baseURL);
  const directory = "packages/engine/src", folder = `${directory}/config`, file = `${folder}/liveDocumentationConfig.ts`;
  try {
    await opened(page, linkTo({ selectedNodeId: file, openDirectories: new Set([directory]) }));
    // Opening a folder is a step Back returns from; the new entry carries the settings shown, the link's.
    const open = page.getByRole("button", { name: `Open ${folder}`, exact: true });
    await panIntoView(page, open);
    await open.click();
    await expect(page.getByRole("button", { name: `Close ${folder}`, exact: true })).toBeVisible();
    await tuningHeading(page).click();
    await lever(page, "column-gap").fill("120");
    await expect.poll(() => saved(page), "the column gap the reader chose").toEqual(ownWith({ localMap: { columnGap: 120 } }));

    // Back to the link's entry: its narrow columns are shown again, and are not the reader's.
    await page.goBack();
    await expect(page.getByRole("button", { name: `Open ${folder}`, exact: true })).toBeVisible();
    await expect(lever(page, "column-gap"), "the entry's column gap is shown").toHaveValue("60");
    await lever(page, "item-gap").fill("40");
    await expect.poll(() => saved(page), "the reader's column gap and Card Gap, and nothing of the entry's").toEqual(ownWith({ localMap: { columnGap: 120, itemGap: 40 } }));

    await opened(page, PLAIN);
    await tuningHeading(page).click();
    await expect(lever(page, "column-gap")).toHaveValue("120");
    await expect(lever(page, "item-gap")).toHaveValue("40");
    await expect(lever(page, "band-gap")).toHaveValue("28");
    expect(await display(page)).toEqual({ showTests: true, showAssets: false, showRelatedDocs: true, showCitingDocs: false });
  } finally {
    await close();
  }
});
