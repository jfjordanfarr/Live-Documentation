/** The current map reaches the browser's printer without moving the picture underneath it. */
import { expect, test, type Page } from "@playwright/test";

import { linkCode } from "./link-state";
import { goToWorldMap } from "./shell-nav";
import { localMapStill } from "./still-picture";

const client = "Portal/Services/GatewayClient.cs";
const printer = (page: Page) => page.getByRole("button", { name: "Export to PDF" });

async function openMap(page: Page, selectedNodeId = client, pinned = false): Promise<void> {
  const snapshot = linkCode({
    subject: selectedNodeId,
    descriptions: selectedNodeId !== client,
    held: [...(pinned ? [selectedNodeId] : [])]
  });
  await page.goto("/samples/estate/?s=" + snapshot);
  await expect(printer(page)).toBeVisible();
  await fit(page);
}

async function fit(page: Page): Promise<void> {
  await localMapStill(page);
  await page.getByRole("button", { name: "Fit current scope" }).click();
  await localMapStill(page);
}

const place = (page: Page) => page.evaluate(() => ({
  url: location.href, entries: history.length, focus: document.activeElement?.id,
  palette: document.documentElement.dataset.ground,
  cards: [...document.querySelectorAll("#map-container .node-card")].map(card => card.getBoundingClientRect().toJSON())
}));

// Read the output the print menu receives before the browser lays out the physical page.
const sheets = (page: Page) => page.evaluate(() => {
  window.dispatchEvent(new Event("beforeprint"));
  const result = Array.from(document.querySelectorAll("#map-print > div > svg"), svg => ({
    labels: Array.from(svg.querySelectorAll("text"), text => text.textContent),
    paths: Array.from(svg.querySelectorAll("path"), path => path.getAttribute("d"))
  }));
  window.dispatchEvent(new Event("afterprint"));
  return result;
});

test("the print menu keeps the two controllers, real routes, Mirror and hidden connections distinct", async ({ page }) => {
  await openMap(page);
  const original = await sheets(page);
  expect(original).toHaveLength(1);
  const { labels, paths } = original[0];
  expect(labels.filter(label => label === "PaymentsController.cs")).toHaveLength(2);
  expect(labels).toEqual(expect.arrayContaining(["GatewayClient.cs", "POST api/payments", "GET api/payments/{paymentId}", "NOTES"]));
  expect(labels.indexOf("Offers")).toBeLessThan(labels.indexOf("Uses"));
  // A bundle adds one stroke underneath several files' wires. It has no endpoints of its own.
  const routes = await page.locator("#map-connections .connection-path:not(.bundle-run)")
    .evaluateAll(wires => wires.map(w => w.getAttribute("d")));
  expect(routes).toHaveLength(10);
  expect(paths).toEqual(expect.arrayContaining(routes));

  await page.getByRole("button", { name: "Mirror the map", exact: true }).click();
  await fit(page);
  const [mirror] = await sheets(page);
  expect(mirror.labels.indexOf("Uses")).toBeLessThan(mirror.labels.indexOf("Offers"));
  await page.getByRole("button", { name: "Show connections", exact: true }).click();
  await fit(page);
  const [quiet] = await sheets(page);
  expect(quiet.labels).toContain("Connections hidden");
  expect(quiet.labels).toContainEqual(expect.stringContaining("10 hidden connections"));
  expect(quiet.paths).toHaveLength(5); // Four leaf folders and the Portal outline.
  await expect(page.locator("#map-print")).toHaveCount(0);
});

test("the button opens Print and the search shortcut remains available after closing it", async ({ page }) => {
  await openMap(page);
  // The headless browser has no desktop dialog. Stand in for the print request only.
  await page.evaluate(() => {
    window.print = () => {
      window.dispatchEvent(new Event("beforeprint"));
      const title = document.querySelector("#map-print text:nth-of-type(2)")?.textContent;
      document.body.dataset.printed = title ?? "";
      window.dispatchEvent(new Event("afterprint"));
    };
  });
  await printer(page).focus();
  const before = await place(page);
  await printer(page).press("Enter");
  const notice = page.locator("#print-map-notice");
  await expect(notice).toBeVisible();
  await expect(notice.getByLabel("Size")).toBeVisible();
  await expect(notice.getByLabel("Color")).toBeVisible();
  await expect(notice.locator("button.primary")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("body")).toHaveAttribute("data-printed", "GatewayClient.cs");
  await expect(page.locator("#map-print")).toHaveCount(0);
  expect(await place(page)).toEqual(before);
  for (const shortcut of ["Control+k", "Meta+k", "/"]) {
    await printer(page).focus();
    await page.keyboard.press(shortcut);
    await expect(page.locator("#search-subject")).toBeFocused();
  }
  // Ctrl+P stays free for native browser Print rather than jumping into search.
  await printer(page).focus();
  await page.evaluate(() => {
    window.addEventListener("keydown", event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "p") event.preventDefault();
    }, { once: true });
  });
  await page.keyboard.press("Control+p");
  await expect(page.locator("#search-subject")).not.toBeFocused();
  await goToWorldMap(page);
  await expect(printer(page)).toBeVisible();
  const worldSheets = await sheets(page);
  expect(worldSheets.length).toBe(1);
});

test("a larger Structure map reports the sheet count and prints without folding navigation", async ({ page }) => {
  // Open multiple Estate folders with descriptions so the Structure map genuinely spans more than one tiled sheet.
  await page.goto("/samples/estate/?s=" + linkCode({
    start: "cards",
    descriptions: true,
    cards: "structure",
    held: ["Gateway/", "Gateway/Controllers/", "Gateway/Wcf/", "PaymentService/", "PaymentService/Data/", "Hub/", "Contracts/"]
  }));
  await expect(printer(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "Structure", exact: true })).toHaveAttribute("aria-pressed", "true");
  await fit(page);
  const printed = await sheets(page);
  expect(printed.length).toBeGreaterThan(1);
  // Multi-sheet confirmation uses an inline non-blocking popover instead of window.confirm.
  let sawNativeDialog = false;
  page.on("dialog", dialog => {
    sawNativeDialog = true;
    void dialog.dismiss();
  });
  await printer(page).click();
  const notice = page.locator("#print-map-notice");
  await expect(notice).toBeVisible();
  await expect(notice).toHaveAttribute("role", "dialog");
  await expect(notice).toContainText(`${printed.length} sheets`);
  await expect(notice.getByRole("button", { name: `Export ${printed.length} sheets`, exact: true })).toBeVisible();
  await notice.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(notice).toHaveCount(0);
  expect(sawNativeDialog).toBe(false);
  const before = await place(page);
  // Exercise Chromium's real change of media and page size. A second, blank page after each sheet
  // or an accidentally portrait page would escape the SVG checks above.
  const pdf = await page.pdf({ format: "Letter", preferCSSPageSize: true });
  expect(pdf.toString("latin1").match(/\/MediaBox\s*\[0 0 792 612\]/gu)).toHaveLength(printed.length);
  await localMapStill(page);
  expect(await place(page)).toEqual(before);
  await expect(page.locator("#map-print")).toHaveCount(0);
});

test("Share and Print stay beside the destination on a narrow pinned map", async ({ page }) => {
  await openMap(page, client, true);
  for (const width of [1080, 900, 800, 512, 390, 320]) {
    await page.setViewportSize({ width, height: 780 });
    const box = (selector: string) => page.locator(selector).boundingBox();
    const destination = (await box("#search-destination"))!;
    const subject = (await box("#search-subject"))!;
    if (width >= 820) expect(destination.y).toBeCloseTo(subject.y, 0);
    else expect(destination.y).toBeGreaterThanOrEqual(subject.y + subject.height);
    const share = (await box("#share-view-btn"))!;
    const print = (await printer(page).boundingBox())!;
    expect(Math.abs(print.y - destination.y)).toBeLessThan(6);
    expect(share.x).toBeGreaterThanOrEqual(destination.x + destination.width);
    expect(print.x).toBeGreaterThanOrEqual(share.x + share.width);
    expect(print.x + print.width).toBeLessThan(width);
  }
});

test("closed folders keep their dashed connections across sheets", async ({ page }) => {
  const snapshot = linkCode({
    start: "cards",
    held: ["."],
    cards: "flow"
  });
  await page.goto("/samples/estate/?s=" + snapshot);
  await expect(page.locator(".local-directory-closed").first()).toBeVisible();
  await fit(page);
  const conduits = await page.locator("#map-connections .directory-conduit").evaluateAll(paths =>
    paths.map(path => path.getAttribute("d")));
  expect(conduits.length).toBeGreaterThan(0);
  const printed = await sheets(page);
  const labels = printed.flatMap(s => s.labels);
  expect(labels).toEqual(expect.arrayContaining(["Gateway", "Portal", "Database"]));
  expect(labels.some(label => label?.includes("6 closed folders"))).toBe(true);
  expect(printed.flatMap(s => s.paths)).toEqual(expect.arrayContaining(conduits));
});
