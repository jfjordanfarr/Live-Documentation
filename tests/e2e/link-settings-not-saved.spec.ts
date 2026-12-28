import { expect, test, type Browser, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION, type PersistedUi } from "../../packages/explorer/src/client/persistence/local-storage";
import { codeIn, folderAddress, type LinkAsk, linkCode, linkOf, readLink } from "./link-state";
import { goToWorldMap, openTuning, setDisplay } from "./shell-nav";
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

/** The reader's own settings: Docs hidden, wider columns, longer wire stubs; the suite's search off. */
const OWN: PersistedUi = {
  version: PERSISTED_UI_VERSION,
  filters: { showDocs: false },
  tuning: { localMap: { searchStarts: 0, columnGap: 140 }, bezier: { stubMin: 20 } }
};

/** The link's: tests hidden, assets hidden, Docs shown; narrow columns and wide bands. */
const LINK_FILTERS = { showTests: false, showAssets: false, showDocs: true };
const LINK_LAYOUT = { localMap: { columnGap: 60, bandGap: 40 } };

const linkTo = (snapshot: LinkAsk = {}): string => `/?s=${linkCode({
  start: "cards",
  subject: FILE,
  display: { tests: LINK_FILTERS.showTests, assets: LINK_FILTERS.showAssets, docs: LINK_FILTERS.showDocs },
  settings: LINK_LAYOUT,
  ...snapshot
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
  return { showTests: checked("filter-toggle-tests"), showAssets: checked("filter-toggle-assets"), showDocs: checked("filter-toggle-docs") };
});

const lever = (page: Page, name: string) => page.locator(`#tuning-${name}`);

const share = (page: Page) => page.getByRole("button", { name: "Share view", exact: true });
const restore = (page: Page) => page.getByRole("button", { name: "Use my settings" });

test("Use my settings keeps the question and edits, and Back restores the shared display", async ({ browser, baseURL }) => {
  const { page, close } = await reader(browser, baseURL);
  try {
    const folder = folderAddress("packages/generator/src");
    await opened(page, linkTo({ held: [folder, FILE], descriptions: false, connections: true }));
    const original = linkOf(page);
    await expect(share(page)).toHaveAccessibleDescription(/file filters.*layout settings.*descriptions.*connections/);
    await setDisplay(page, "unsupported", false);
    const edited = ownWith({ filters: { showUnsupported: false } });
    await expect.poll(() => saved(page)).toEqual(edited);
    await share(page).click();
    await restore(page).press("Enter");
    await expect(share(page)).toBeFocused();
    await expect(share(page)).toHaveAccessibleDescription("Share view");
    await expect(share(page)).not.toHaveAttribute("aria-describedby");
    await expect(lever(page, "column-gap")).toHaveValue("140");
    expect(await display(page)).toEqual({ showTests: true, showAssets: true, showDocs: false });
    expect(linkOf(page)).toMatchObject({ held: original.held, subject: FILE, connections: false, display: { unsupported: false } });
    await expect(page.getByRole("button", { name: "Descriptions", exact: true })).toHaveAttribute("aria-pressed", "true");

    await page.goBack();
    await expect(lever(page, "column-gap")).toHaveValue("60");
    await expect(share(page)).toHaveAccessibleDescription(/file filters.*connections/);
    expect(await display(page)).toEqual(LINK_FILTERS);
    expect(linkOf(page)).toMatchObject({ held: original.held, descriptions: false, connections: true, display: { unsupported: false } });
    await page.goForward();
    await expect(lever(page, "column-gap")).toHaveValue("140");
    await page.reload();
    await expect(share(page)).toHaveAttribute("title", "Share view");
    expect(await saved(page)).toEqual(edited);
  } finally {
    await close();
  }
});

test("a matching link stays quiet and the cue clears on the last manual change", async ({ page }) => {
  await opened(page, linkTo({ display: {}, settings: undefined, connections: false }));
  await expect(share(page)).toHaveAttribute("title", "Share view");
  await share(page).click();
  await expect(restore(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await opened(page, linkTo({ display: {}, settings: undefined, connections: true }));
  await expect(share(page)).toHaveAccessibleDescription(/Using shared connections/);
  await page.locator('.perspective-controls [aria-label="Show connections"]').click();
  await expect(share(page)).toHaveAttribute("title", "Share view");
});

for (const blocked of [false, true]) {
  test(`a pinned board restores the viewer's own connections with storage ${blocked ? "blocked" : "available"}`, async ({ page }) => {
    if (blocked) await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Blocked", "SecurityError"); } });
    });
    await page.goto("/samples/estate/");
    const connections = page.locator('#world-root button[data-act="connections"]');
    await page.locator('#world-root .w-piece[data-piece="gateway"]').click();
    await share(page).click();
    const code = await page.getByLabel("View code", { exact: true }).inputValue();
    const sent = readLink(code);
    expect(sent.board).toEqual({ pinned: "system:gateway", connections: false, light: "light" });
    await page.keyboard.press("Escape");
    await connections.click();
    await expect(connections).toHaveAttribute("aria-pressed", "true");
    await expect(share(page)).toHaveAttribute("title", "Share view");
    await share(page).click();
    await page.getByLabel("Open shared view").fill(code);
    await page.locator('.share-popover-section--open button[type="submit"]').click();
    await expect(connections).toHaveAttribute("aria-pressed", "false");
    if (!blocked) {
      await page.reload();
      await expect(connections).toHaveAttribute("aria-pressed", "false");
    }
    await expect(share(page)).toHaveAccessibleDescription(/connections/);
    const panel = page.locator("#view-world .world-evidence.pinned");
    await expect(panel).toContainText("gateway");
    await share(page).click();
    await restore(page).click();
    await expect(panel).toContainText("gateway");
    await expect(connections).toHaveAttribute("aria-pressed", "true");
    await expect(share(page)).toHaveAttribute("title", "Share view");
    await page.goBack();
    await expect(connections).toHaveAttribute("aria-pressed", "false");
    await expect(share(page)).toHaveAccessibleDescription(/connections/);
    await page.goForward();
    await expect(connections).toHaveAttribute("aria-pressed", "true");
    await expect(panel).toContainText("gateway");
  });
}

test("a link opens on the board by night, in the board and in a map, and the reader's own day stays saved", async ({ page, browser, baseURL }) => {
  const sky = (at: Page, light: "light" | "dark") => expect(at.locator("html")).toHaveAttribute("data-world-sky", light);
  const kept = (at: Page): Promise<string | null> => at.evaluate(() => localStorage.getItem("live-docs.world.theme"));
  await page.goto("/samples/estate/");
  await page.locator('#world-root .w-piece[data-piece="gateway"]').waitFor();
  await page.locator("#world-root .world").focus();
  await page.keyboard.press("d");
  await sky(page, "dark");
  await expect(share(page), "their own choice is no shared setting").toHaveAttribute("title", "Share view");
  expect(readLink(codeIn(page.url()) ?? "").board?.light, "the page's own address does not repeat it").toBeUndefined();
  await share(page).click();
  const code = await page.getByLabel("View code", { exact: true }).inputValue();
  expect(readLink(code).board?.light).toBe("dark");
  await page.getByLabel("Include how I arranged it").uncheck();
  expect(readLink(await page.getByLabel("View code", { exact: true }).inputValue()).board?.light).toBeUndefined();

  const other = await browser.newContext({ baseURL });
  try {
    const guest = await other.newPage();
    await guest.goto(`/samples/estate/?s=${code.replace(/^ld:/u, "")}`);
    await guest.locator('#world-root .w-piece[data-piece="gateway"]').waitFor();
    await sky(guest, "dark");
    await expect(guest.locator("#world-root .world"), "the board itself is dark").toHaveAttribute("data-theme", "dark");
    expect(await kept(guest)).toBeNull();
    await expect(share(guest)).toHaveAccessibleDescription(/dark board/);
    await share(guest).click();
    await restore(guest).click();
    await sky(guest, "light");
    await expect(share(guest)).toHaveAttribute("title", "Share view");
    await guest.goBack();
    await sky(guest, "dark");

    // A map of one system, by moonlight; the reader's own hand on the board's light is what is saved, and Back keeps it.
    await guest.goto(`/samples/estate/?s=${linkCode({ start: "cards", held: ["Contracts/PaymentRequest.cs"], board: { light: "dark" } })}`);
    await guest.locator('#map-container .node-card[data-id="Contracts/PaymentRequest.cs"]').waitFor();
    await sky(guest, "dark");
    await guest.reload();
    await guest.locator('#map-container .node-card[data-id="Contracts/PaymentRequest.cs"]').waitFor();
    await sky(guest, "dark");
    expect(await kept(guest)).toBeNull();
    await goToWorldMap(guest);
    await sky(guest, "dark");
    await guest.locator("#world-root .world").focus();
    await guest.keyboard.press("d");
    await sky(guest, "light");
    expect(await kept(guest)).toBe("light");
    await expect(share(guest)).toHaveAttribute("title", "Share view");
  } finally {
    await other.close();
  }
});

test("a code without layout settings uses the reader’s choices on arrival, paste and return", async ({ browser, baseURL }) => {
  const { page, close } = await reader(browser, baseURL);
  const subject = "packages/engine/src/live-docs/pathfind.ts";
  const plain = linkTo({ subject, settings: undefined });
  const paste = async (link: string) => {
    await page.locator("#share-view-btn").click();
    await page.locator('[data-section="open-shared"] input').fill(`ld:${link.slice("/?s=".length)}`);
    await page.locator('.share-popover-section--open button[type="submit"]').click();
  };
  const check = async (file: string, column: number, band: number) => {
    await expect(page.locator(".node-card.local-focus")).toHaveAttribute("data-id", file);
    await expect(lever(page, "column-gap")).toHaveValue(String(column));
    await expect(lever(page, "band-gap")).toHaveValue(String(band));
    expect(await saved(page)).toEqual(OWN);
  };
  try {
    await opened(page, plain);
    await check(subject, 140, 28);
    await opened(page, linkTo());
    await check(FILE, 60, 40);
    await paste(plain);
    await check(subject, 140, 28);
    await page.goBack();
    await check(FILE, 60, 40);
    await page.goForward();
    await check(subject, 140, 28);
    await page.goBack();
    await check(FILE, 60, 40);
    await paste(linkTo({ subject, settings: { localMap: { itemGap: 40 } } }));
    await check(subject, 140, 28);
    await expect(lever(page, "item-gap")).toHaveValue("40");
  } finally {
    await close();
  }
});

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
    await openTuning(page);
    await expect(lever(page, "column-gap"), "the link's column gap is shown").toHaveValue("60");
    await expect(lever(page, "band-gap")).toHaveValue("40");

    await lever(page, "item-gap").fill("40");
    await expect.poll(() => saved(page), "the reader's own settings with Card Gap changed, and nothing of the link's").toEqual(ownWith({ localMap: { itemGap: 40 } }));
    await expect(lever(page, "column-gap"), "the link's picture stays on screen").toHaveValue("60");
    expect(await display(page)).toEqual(LINK_FILTERS);

    await opened(page, PLAIN);
    await openTuning(page);
    await expect(lever(page, "column-gap"), "the reader's own column gap").toHaveValue("140");
    await expect(lever(page, "band-gap"), "the default band gap, not the link's").toHaveValue("28");
    await expect(lever(page, "item-gap"), "the lever the reader moved").toHaveValue("40");
    expect(await display(page), "the reader's own Display switches").toEqual({ showTests: true, showAssets: true, showDocs: false });
  } finally {
    await close();
  }
});

test("a link's Display switches are shown and, when the reader turns one, only that switch is saved as theirs", async ({ browser, baseURL }) => {
  const { page, close } = await reader(browser, baseURL);
  try {
    await opened(page, linkTo());
    await setDisplay(page, "unsupported", false);
    await expect.poll(() => saved(page), "the reader's own settings with Show Unsupported off, and nothing of the link's").toEqual(ownWith({ filters: { showUnsupported: false } }));
    expect(await display(page), "the link's switches stay on screen").toEqual(LINK_FILTERS);

    await opened(page, PLAIN);
    expect(await display(page), "the reader's own switches preserved").toEqual({ showTests: true, showAssets: true, showDocs: false });
    await expect(page.locator("#filter-toggle-unsupported")).not.toBeChecked();
    await openTuning(page);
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
    await openTuning(page);
    await page.getByRole("button", { name: "Reset to defaults", exact: true }).click();
    await expect.poll(() => saved(page), "the defaults for Tuning; the reader's own switches, not the link's").toEqual({ version: PERSISTED_UI_VERSION, filters: OWN.filters });

    await opened(page, PLAIN);
    await openTuning(page);
    await expect(lever(page, "column-gap")).toHaveValue("100");
    await expect(lever(page, "stub-min")).toHaveValue("8");
    expect(await display(page)).toEqual({ showTests: true, showAssets: true, showDocs: false });
  } finally {
    await close();
  }
});

test("a reset on a link's view taken back gives the reader their own Tuning again, not the link's", async ({ browser, baseURL }) => {
  const { page, close } = await reader(browser, baseURL);
  try {
    await opened(page, linkTo());
    await openTuning(page);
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
  const directory = "packages/engine/src", folder = `${directory}/config`;
  try {
    await opened(page, linkTo({ subject: undefined, held: [folderAddress(directory)] }));
    // Opening a folder is a step Back returns from; the new entry carries the settings shown, the link's.
    const open = page.getByRole("button", { name: `Open ${folder}`, exact: true });
    await panIntoView(page, open);
    await open.click();
    await expect(page.getByRole("button", { name: `Close ${folder}`, exact: true })).toBeVisible();
    await openTuning(page);
    await lever(page, "column-gap").fill("120");
    await expect.poll(() => saved(page), "the column gap the reader chose").toEqual(ownWith({ localMap: { columnGap: 120 } }));

    // Back to the link's entry: its narrow columns are shown again, and are not the reader's.
    await page.goBack();
    await expect(page.getByRole("button", { name: `Open ${folder}`, exact: true })).toBeVisible();
    await expect(lever(page, "column-gap"), "the entry's column gap is shown").toHaveValue("60");
    await openTuning(page);
    await lever(page, "item-gap").fill("40");
    await expect.poll(() => saved(page), "the reader's column gap and Card Gap, and nothing of the entry's").toEqual(ownWith({ localMap: { columnGap: 120, itemGap: 40 } }));

    await opened(page, PLAIN);
    await openTuning(page);
    await expect(lever(page, "column-gap")).toHaveValue("120");
    await expect(lever(page, "item-gap")).toHaveValue("40");
    await expect(lever(page, "band-gap")).toHaveValue("28");
    expect(await display(page)).toEqual({ showTests: true, showAssets: true, showDocs: false });
  } finally {
    await close();
  }
});
