import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { WORLD_THEME_STORAGE_KEY } from "../../packages/explorer/src/client/views/worldMap/controller";
import { AT_READING_SIZE, EVERY_CARD, localMapSettled } from "./still-picture";

/**
 * External doorway symbol rows on the 2D local map (2026-12-06):
 * - Verifies symbols carrying external openings (HTTP routes, hosted SOAP contracts, SQL procedures)
 *   shine cleanly inside column 2 (never colliding with left `Uses` / right `Offers` port dots and never
 *   showing clipped inner `.symbol-label-wrapper::before` borders when pinned), while shared-library
 *   contracts without openings (`Contracts/IPaymentHub.cs`) and ordinary helper methods stay unlit.
 * - Verifies sunlight (`data-world-sky="light"`) vs. moonlight (`data-world-sky="dark"`) follows the
 *   World Map's light/dark theme (`live-docs.world.theme`) across BOTH dark palettes (Graphite Vivid)
 *   and light palettes (Paper).
 */
test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

const ESTATE = "/samples/estate/";

const url = (state: Partial<UrlStateSnapshot>): string =>
  `${ESTATE}?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", ...state })}`;

async function selectPalette(page: Page, palette: string): Promise<void> {
  await page.evaluate(() => {
    for (let each = document.getElementById("tuning-palette")?.closest("details"); each; each = each.parentElement?.closest("details")) each.open = true;
  });
  await page.locator("#tuning-palette").selectOption(palette);
}

async function openAtReading(page: Page, state: Partial<UrlStateSnapshot>, options: { palette?: string; worldTheme?: "light" | "dark" } = {}): Promise<void> {
  await page.addInitScript(({ key, value, worldKey, worldTheme }) => {
    localStorage.setItem(key, value);
    if (worldTheme) localStorage.setItem(worldKey, worldTheme);
    else localStorage.removeItem(worldKey);
  }, {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({
      version: PERSISTED_UI_VERSION,
      tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, searchStarts: 0 } }
    }),
    worldKey: WORLD_THEME_STORAGE_KEY,
    worldTheme: options.worldTheme ?? null
  });
  await page.goto(url(state));
  await page.locator("#map-container .node-card").first().waitFor();
  await localMapSettled(page);
  if (options.palette) await selectPalette(page, options.palette);
}

test("estate doorway symbols stay cleanly inside column 2 without double borders and follow World Map sky across palettes", async ({ page }) => {
  const gateway = "Gateway/Controllers/PaymentsController.cs";
  const hub = "Hub/PaymentHub.cs";
  const contract = "Contracts/IPaymentHub.cs";
  const service = "PaymentService/PaymentService.cs";
  const proc = "Database/SqlServer/dbo.usp_PostPayment.sql";

  // Pin gateway + hub + service + contract + proc so all five render together, starting with default World Map daytime ("light") sky.
  await openAtReading(page, {
    selectedNodeId: gateway,
    pinSet: {
      entries: [
        { nodeId: gateway, symbol: "*" },
        { nodeId: hub, symbol: "*" },
        { nodeId: service, symbol: "*" },
        { nodeId: contract, symbol: "*" },
        { nodeId: proc, symbol: "*" }
      ]
    }
  }, { palette: "graphiteVivid", worldTheme: "light" });

  await expect(page.locator("html")).toHaveAttribute("data-ground", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-world-sky", "light");

  // PaymentsController.cs: Post & Get are HTTP route doorways; non-route helpers stay unlit.
  const postRow = page.locator(`.node-card[data-id="${gateway}"] .symbol-row[data-symbol="Post"]`);
  const getRow = page.locator(`.node-card[data-id="${gateway}"] .symbol-row[data-symbol="Get"]`);
  await expect(postRow).toHaveClass(/\bsymbol-doorway\b/u);
  await expect(getRow).toHaveClass(/\bsymbol-doorway\b/u);
  await expect(postRow.locator(".symbol-doorway-badge__label")).toHaveText("POST api/payments");
  await expect(getRow.locator(".symbol-doorway-badge__label")).toHaveText("GET api/payments/{paymentId}");

  // PaymentHub.cs: hosted SOAP service class is a doorway; its non-opening methods are not.
  const hubRow = page.locator(`.node-card[data-id="${hub}"] .symbol-row[data-symbol="PaymentHub"]`);
  await expect(hubRow).toHaveClass(/\bsymbol-doorway\b/u);
  await expect(hubRow.locator(".symbol-doorway-badge__label")).toHaveText("IPaymentHub");
  await expect(page.locator(`.node-card[data-id="${hub}"] .symbol-row[data-symbol="PostPayment"]`)).not.toHaveClass(/\bsymbol-doorway\b/u);

  // PaymentService.cs & SQL procedure are doorways; shared-library interface WITHOUT openings MUST NOT glow!
  const serviceRow = page.locator(`.node-card[data-id="${service}"] .symbol-row[data-symbol="PaymentService"]`);
  await expect(serviceRow).toHaveClass(/\bsymbol-doorway\b/u);
  await expect(serviceRow.locator(".symbol-doorway-badge__label")).toHaveText("IPaymentService");
  const procRow = page.locator(`.node-card[data-id="${proc}"] .symbol-row[data-symbol="dbo.usp_PostPayment"]`);
  await expect(procRow).toHaveClass(/\bsymbol-doorway\b/u);
  await expect(procRow.locator(".symbol-doorway-badge__label")).toHaveText("procedure");
  const contractRow = page.locator(`.node-card[data-id="${contract}"] .symbol-row[data-symbol="IPaymentHub"]`);
  await expect(contractRow).toBeVisible();
  await expect(contractRow).not.toHaveClass(/\bsymbol-doorway\b/u);
  await expect(contractRow.locator(".symbol-doorway-badge")).toHaveCount(0);

  // Geometry guard: doorway wash renders strictly inside column 2 (`::after`), NEVER on `.symbol-row` behind port dots,
  // and pinned doorway rows suppress `.symbol-label-wrapper::before` so zero inner border clips across the doorway pill.
  const geom = await postRow.evaluate(row => {
    const rowStyle = getComputedStyle(row);
    const afterStyle = getComputedStyle(row, "::after");
    const wrapper = row.querySelector<HTMLElement>(".symbol-label-wrapper")!;
    const wrapperBefore = getComputedStyle(wrapper, "::before");
    const inDot = row.querySelector<HTMLElement>(".symbol-anchor.dot.inbound")!.getBoundingClientRect();
    const outDot = row.querySelector<HTMLElement>(".symbol-anchor.dot.outbound")!.getBoundingClientRect();
    const badge = row.querySelector<HTMLElement>(".symbol-doorway-badge")!.getBoundingClientRect();
    return {
      rowBg: rowStyle.backgroundImage,
      rowShadow: rowStyle.boxShadow,
      afterBg: afterStyle.backgroundImage,
      afterShadow: afterStyle.boxShadow,
      afterCol: afterStyle.gridColumnStart,
      wrapperBeforeDisplay: wrapperBefore.display,
      inDotRight: inDot.right,
      badgeLeft: badge.left,
      badgeRight: badge.right,
      outDotLeft: outDot.left
    };
  });
  expect(geom.rowBg, "doorway row itself paints no background behind port dots").toBe("none");
  expect(geom.rowShadow, "doorway row itself paints no shadow behind port dots").toBe("none");
  expect(geom.afterBg).toContain("linear-gradient");
  expect(geom.afterShadow).not.toBe("none");
  expect(geom.afterCol).toBe("2");
  expect(geom.wrapperBeforeDisplay, "no duplicate inner pinned border on doorway rows").toBe("none");
  expect(geom.badgeLeft, "badge stands cleanly right of the inbound port dot").toBeGreaterThan(geom.inDotRight + 2);
  expect(geom.outDotLeft, "outbound port dot stands cleanly right of the badge").toBeGreaterThan(geom.badgeRight + 2);

  // Inspecting Post opens the detail reader with its Opening line; inspecting IPaymentHub shows Contract (no Opening).
  await postRow.locator(".symbol-doorway-badge").click();
  await expect(page.locator("#detail-panel")).toHaveClass(/\bvisible\b/u);
  await expect(page.locator("#detail-panel")).toContainText("Opening:");
  await expect(page.locator("#detail-panel")).toContainText("POST api/payments");
  await page.keyboard.press("Escape");
  await expect(page.locator("#detail-panel")).not.toHaveClass(/\bvisible\b/u);

  await contractRow.locator(".symbol-label").dispatchEvent("click");
  await expect(page.locator("#detail-panel")).toHaveClass(/\bvisible\b/u);
  await expect(page.locator("#detail-panel")).toContainText("Contract:");
  await expect(page.locator("#detail-panel")).not.toContainText("Opening:");
  await page.keyboard.press("Escape");

  const readBeam = (): Promise<string> =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--doorway-beam").trim());

  // 1. Graphite Vivid + World Map Light (Sun)
  const graphiteSun = await readBeam();
  // 2. Paper + World Map Light (Sun)
  await selectPalette(page, "paper");
  await expect(page.locator("html")).toHaveAttribute("data-ground", "light");
  const paperSun = await readBeam();
  expect(paperSun).not.toBe(graphiteSun);

  // 3. Switch to World Map view, toggle World Map Dark board (`D` / theme toggle), and return to Local Map:
  //    html[data-world-sky] flips to "dark" and Paper doorways switch live to cool moonlight!
  await page.locator('[data-view="world"]').click();
  await page.getByRole("button", { name: "Dark board" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-world-sky", "dark");
  await page.locator('[data-view="map"]').click();
  await localMapSettled(page);

  const paperMoon = await readBeam();
  expect(paperMoon, "Paper + World Map Moon differs from Paper + World Map Sun").not.toBe(paperSun);

  // 4. Switch palette back to Graphite Vivid while World Map stays Dark: Graphite Vivid shows cool moonlight!
  await selectPalette(page, "graphiteVivid");
  await expect(page.locator("html")).toHaveAttribute("data-ground", "dark");
  const graphiteMoon = await readBeam();
  expect(graphiteMoon, "Graphite Vivid + World Map Moon differs from Graphite Vivid + World Map Sun").not.toBe(graphiteSun);
  expect(graphiteMoon, "Graphite Vivid Moon differs from Paper Moon").not.toBe(paperMoon);
});
