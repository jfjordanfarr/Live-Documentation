import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { AT_READING_SIZE, EVERY_CARD, localMapSettled } from "./still-picture";

/**
 * Sunlit (light palettes) / Moonlit (dark palettes) doorway symbol rows on the 2D local map (2026-12-06):
 * verifies that symbols carrying external openings (HTTP routes, hosted SOAP service contracts, SQL procedures)
 * shine unmistakably on `estate` cards in both dark mode (Graphite Vivid moonlight) and light mode (Paper sunlight),
 * while shared-library contracts without openings (`Contracts/IPaymentHub.cs`) and ordinary helper methods stay unlit.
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

async function openAtReading(page: Page, state: Partial<UrlStateSnapshot>, palette?: string): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({
      version: PERSISTED_UI_VERSION,
      tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, searchStarts: 0 } }
    })
  });
  await page.goto(url(state));
  await page.locator("#map-container .node-card").first().waitFor();
  await localMapSettled(page);
  if (palette) await selectPalette(page, palette);
}

test("estate doorway symbols shine with route/opening badges while shared contracts without openings stay unlit", async ({ page }) => {
  const gateway = "Gateway/Controllers/PaymentsController.cs";
  const hub = "Hub/PaymentHub.cs";
  const contract = "Contracts/IPaymentHub.cs";
  const service = "PaymentService/PaymentService.cs";
  const proc = "Database/SqlServer/dbo.usp_PostPayment.sql";

  // Pin gateway + hub + service so all five files render directly on the 2D map together.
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
  }, "graphiteVivid");

  // 1. Dark mode (Graphite Vivid): ground is dark and doorway tokens apply moonlight.
  await expect(page.locator("html")).toHaveAttribute("data-ground", "dark");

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

  // PaymentService.cs: hosted service class is a doorway.
  const serviceRow = page.locator(`.node-card[data-id="${service}"] .symbol-row[data-symbol="PaymentService"]`);
  await expect(serviceRow).toHaveClass(/\bsymbol-doorway\b/u);
  await expect(serviceRow.locator(".symbol-doorway-badge__label")).toHaveText("IPaymentService");

  // Database stored procedure: OPENING_KINDS ("procedure") shines as a doorway.
  const procRow = page.locator(`.node-card[data-id="${proc}"] .symbol-row[data-symbol="dbo.usp_PostPayment"]`);
  await expect(procRow).toHaveClass(/\bsymbol-doorway\b/u);
  await expect(procRow.locator(".symbol-doorway-badge__label")).toHaveText("procedure");

  // Contracts/IPaymentHub.cs: shared-library [ServiceContract] interface WITHOUT openings MUST NOT glow!
  const contractRow = page.locator(`.node-card[data-id="${contract}"] .symbol-row[data-symbol="IPaymentHub"]`);
  await expect(contractRow).toBeVisible();
  await expect(contractRow).not.toHaveClass(/\bsymbol-doorway\b/u);
  await expect(contractRow.locator(".symbol-doorway-badge")).toHaveCount(0);

  // Inspecting Post opens the detail reader with its Opening line; inspecting IPaymentHub shows Contract (no Opening).
  await postRow.locator(".symbol-doorway-badge").click();
  await expect(page.locator("#detail-panel")).toHaveClass(/\bvisible\b/u);
  await expect(page.locator("#detail-panel")).toContainText("Opening:");
  await expect(page.locator("#detail-panel")).toContainText("POST api/payments");
  await page.keyboard.press("Escape");
  await expect(page.locator("#detail-panel")).not.toHaveClass(/\bvisible\b/u);

  // Fit scope brings Contracts/IPaymentHub.cs into view (at reading zoom the 5-card chain spans wider than 1280 px).
  await contractRow.locator(".symbol-label").dispatchEvent("click");
  await expect(page.locator("#detail-panel")).toHaveClass(/\bvisible\b/u);
  await expect(page.locator("#detail-panel")).toContainText("Contract:");
  await expect(page.locator("#detail-panel")).not.toContainText("Opening:");
  await page.keyboard.press("Escape");

  // Measure dark-mode moonlight styling on Post row.
  const darkLook = await postRow.evaluate(el => ({
    bg: getComputedStyle(el).backgroundImage,
    shadow: getComputedStyle(el).boxShadow,
    beam: getComputedStyle(document.documentElement).getPropertyValue("--doorway-beam").trim()
  }));
  expect(darkLook.bg).toContain("linear-gradient");
  expect(darkLook.shadow).not.toBe("none");

  // 2. Live-switch to Paper (light mode): warm golden sunlight replaces moonlight without reload.
  await selectPalette(page, "paper");
  await expect(page.locator("html")).toHaveAttribute("data-ground", "light");

  const lightLook = await postRow.evaluate(el => ({
    bg: getComputedStyle(el).backgroundImage,
    shadow: getComputedStyle(el).boxShadow,
    beam: getComputedStyle(document.documentElement).getPropertyValue("--doorway-beam").trim()
  }));
  expect(lightLook.bg).toContain("linear-gradient");
  expect(lightLook.shadow).not.toBe("none");
  expect(lightLook.beam, "sunlit Paper beam differs from moonlit Graphite Vivid beam").not.toBe(darkLook.beam);
});
