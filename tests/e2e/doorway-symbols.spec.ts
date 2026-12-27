import { expect, type Locator, type Page, test } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { WORLD_THEME_STORAGE_KEY } from "../../packages/explorer/src/client/views/worldMap/controller";
import { type LinkAsk, linkCode } from "./link-state";
import { choosePalette, goToWorldMap } from "./shell-nav";
import { localMapSettled, panIntoView } from "./still-picture";

/**
 * External doorway symbol rows on the 2D local map (2026-12-06):
 * - Verifies symbols carrying external openings (HTTP routes, hosted SOAP contracts, SQL procedures)
 *   wear the light and their route beside their name, on the class that holds them and on its opened sheet, while
 *   shared-library contracts without openings (`Contracts/IPaymentHub.cs`) and ordinary helper methods stay unlit.
 * - Verifies sunlight (`data-world-sky="light"`) vs. moonlight (`data-world-sky="dark"`) follows the
 *   World Map's light/dark theme (`live-docs.world.theme`) across BOTH dark palettes (Graphite Vivid)
 *   and light palettes (Paper).
 */
test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

const ESTATE = "/samples/estate/";

const url = (state: LinkAsk): string =>
  `${ESTATE}?s=${linkCode({ start: "cards", ...state })}`;

const selectPalette = (page: Page, palette: string): Promise<void> => choosePalette(page, palette);

async function openAtReading(page: Page, state: LinkAsk, options: { palette?: string; worldTheme?: "light" | "dark" } = {}): Promise<void> {
  await page.addInitScript(({ key, value, worldKey, worldTheme }) => {
    localStorage.setItem(key, value);
    if (worldTheme) localStorage.setItem(worldKey, worldTheme);
    else localStorage.removeItem(worldKey);
  }, {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({
      version: PERSISTED_UI_VERSION,
      tuning: { localMap: { searchStarts: 0 } }
    }),
    worldKey: WORLD_THEME_STORAGE_KEY,
    worldTheme: options.worldTheme ?? null
  });
  await page.goto(url(state));
  await page.locator("#map-container .node-card").first().waitFor();
  await localMapSettled(page);
  if (options.palette) await selectPalette(page, options.palette);
}

/** What a badge says: all of it, also where its card has room for the two ends of it alone. */
const says = (row: Locator) => expect.poll(() => row.locator(".symbol-doorway-badge__label").evaluate(label => (label as HTMLElement).dataset.whole ?? label.textContent));

test("estate doorway symbols wear their light on the card and on the opened sheet, and follow World Map sky across palettes", async ({ page }) => {
  const gateway = "Gateway/Controllers/PaymentsController.cs";
  const hub = "Hub/PaymentHub.cs";
  const contract = "Contracts/IPaymentHub.cs";
  const service = "PaymentService/PaymentService.cs";
  const proc = "Database/SqlServer/dbo.usp_PostPayment.sql";

  // Pin gateway + hub + service + contract + proc so all five render together, starting with default World Map daytime ("light") sky.
  await openAtReading(page, {
    subject: gateway,
    held: [gateway, hub, service, contract, proc]
  }, { palette: "graphiteVivid", worldTheme: "light" });

  await expect(page.locator("html")).toHaveAttribute("data-ground", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-world-sky", "light");

  // PaymentsController.cs: Post & Get each wear the light of the route they serve, and the class that holds them does not.
  const member = (name: string) => page.locator(`.node-card[data-id="${gateway}"] .symbol-row[data-symbol="${name}"]`);
  const postRow = member("Post"), getRow = member("Get");
  await expect(member("PaymentsController")).not.toHaveClass(/\bsymbol-doorway\b/u);
  await expect(postRow).toHaveClass(/\bsymbol-doorway\b/u);
  await expect(getRow).toHaveClass(/\bsymbol-doorway\b/u);
  await says(postRow).toBe("POST api/payments");
  // Longer than the card has room for: it keeps its two ends, and says all of itself to the pointer.
  await expect(getRow.locator(".symbol-doorway-badge__label")).toHaveText(/^GET .+\u2026.*Id\}$/u);
  await expect(getRow.locator(".symbol-doorway-badge")).toHaveAttribute("title", /GET api\/payments\/\{paymentId\}/u);

  // PaymentHub.cs: hosted SOAP service class is a doorway; its non-opening methods are not.
  const hubRow = page.locator(`.node-card[data-id="${hub}"] .symbol-row[data-symbol="PaymentHub"]`);
  await expect(hubRow).toHaveClass(/\bsymbol-doorway\b/u);
  await says(hubRow).toBe("IPaymentHub");

  // PaymentService.cs & SQL procedure are doorways; shared-library interface WITHOUT openings MUST NOT glow!
  const serviceRow = page.locator(`.node-card[data-id="${service}"] .symbol-row[data-symbol="PaymentService"]`);
  await expect(serviceRow).toHaveClass(/\bsymbol-doorway\b/u);
  await says(serviceRow).toBe("IPaymentService");
  const procRow = page.locator(`.node-card[data-id="${proc}"] .symbol-row[data-symbol="dbo.usp_PostPayment"]`);
  await expect(procRow).toHaveClass(/\bsymbol-doorway\b/u);
  await says(procRow).toBe("procedure");
  const contractRow = page.locator(`.node-card[data-id="${contract}"] .symbol-row[data-symbol="IPaymentHub"]`);
  await expect(contractRow).toBeVisible();
  await expect(contractRow).not.toHaveClass(/\bsymbol-doorway\b/u);
  await expect(contractRow.locator(".symbol-doorway-badge")).toHaveCount(0);

  // A route's badge opens it on the World Map; Back returns cleanly.
  // Below its own size the first press brings the badge near, where it is large enough to be meant.
  await panIntoView(page, postRow.locator(".symbol-doorway-badge"));
  await postRow.locator(".symbol-doorway-badge").click();
  await localMapSettled(page);
  if (!(await page.locator("#view-world.active").count())) await postRow.locator(".symbol-doorway-badge").click();
  await expect(page.locator("#view-world.active")).toBeVisible();
  await expect(page.locator("#view-world .world-evidence")).toContainText("POST api/payments");
  await page.locator("#history-back").click();
  await localMapSettled(page);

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
  await goToWorldMap(page);
  await page.locator("#view-world .world-tools").getByRole("button", { name: "Appearance", exact: true }).click();
  await page.getByRole("switch", { name: "Dark board", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveAttribute("data-world-sky", "dark");
  await page.locator("#history-back").click();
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

test("2D runtime entry doorways match 3D: CLI commands and program entries glow while build-time module exports stay unlit", async ({ page }) => {
  const cliFile = "scripts/live-documentation/generate.ts";
  const programFile = "scripts/oracle/PlSqlEmitter.java";
  const moduleLib = "tests/integration/fixtures/entry-points/workspace/src/lib.ts";
  const moduleStored = "packages/stored-form/src/storedForm.ts";

  await page.addInitScript(({ key, value, worldKey }) => {
    localStorage.setItem(key, value);
    localStorage.setItem(worldKey, "light");
  }, {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({
      version: PERSISTED_UI_VERSION,
      tuning: { localMap: { searchStarts: 0 } }
    }),
    worldKey: WORLD_THEME_STORAGE_KEY
  });

  const repoUrl = `/?s=${linkCode({
    start: "cards",
    subject: cliFile,
    held: [cliFile, programFile, moduleLib, moduleStored]
  })}`;

  await page.goto(repoUrl);
  await page.locator("#map-container .node-card").first().waitFor();
  await localMapSettled(page);

  // 1. CLI command entry (file-level): card wears .card-doorway top beam + compact .card-doorway-badge.
  const cliCard = page.locator(`.node-card[data-id="${cliFile}"]`);
  await expect(cliCard).toHaveClass(/\bcard-doorway\b/u);
  await expect(cliCard).toHaveAttribute("data-doorway", "true");
  await expect(cliCard).toHaveAttribute("data-doorway-kind", "command");
  const cliBadge = cliCard.locator(".card-doorway-badge");
  await expect(cliBadge).toBeVisible();
  await expect(cliBadge.locator(".card-doorway-badge__label")).toHaveText("CLI · live-documentation:generate");
  const cliBox = await cliCard.boundingBox();
  const badgeBox = await cliBadge.boundingBox();
  expect(badgeBox!.width, "card doorway badge stays strictly inside the card without inflating width").toBeLessThanOrEqual(cliBox!.width);

  // 2. Symbol-matched program entry (`PlSqlEmitter.java` -> `main`): lights the `main` line itself, NOT a duplicate card badge.
  const progCard = page.locator(`.node-card[data-id="${programFile}"]`);
  await expect(progCard).not.toHaveClass(/\bcard-doorway\b/u);
  const mainRow = progCard.locator(`.symbol-row[data-symbol="main"]`);
  await expect(mainRow).toHaveClass(/\bsymbol-doorway\b/u);
  await says(mainRow).toBe("program");

  // 3. Build-time module exports (`lib.ts` and `storedForm.ts`): NEVER wear runtime doorway styling in 2D!
  for (const modId of [moduleLib, moduleStored]) {
    const modCard = page.locator(`.node-card[data-id="${modId}"]`);
    await expect(modCard, modId).toBeVisible();
    await expect(modCard, `${modId} must not wear .card-doorway`).not.toHaveClass(/\bcard-doorway\b/u);
    await expect(modCard.locator(".card-doorway-badge"), `${modId} card badge`).toHaveCount(0);
    await expect(modCard.locator(".symbol-doorway"), `${modId} symbol doorways`).toHaveCount(0);
  }
});

test("a doorway's route stays visible, beside its name and inside its card, as the card zooms out", async ({ page }) => {
  const gateway = "Gateway/Controllers/PaymentsController.cs";
  await openAtReading(page, {
    subject: gateway,
    held: [gateway]
  }, { palette: "graphiteVivid", worldTheme: "light" });

  const card = page.locator(`.node-card[data-id="${gateway}"]`);
  const measure = () => card.evaluate(el => {
    const row = el.querySelector<HTMLElement>('.symbol-row[data-symbol="Post"]')!, badge = row.querySelector<HTMLElement>(".symbol-doorway-badge")!;
    const name = row.querySelector(".symbol-label-text")!.getBoundingClientRect(), at = badge.getBoundingClientRect(), on = el.getBoundingClientRect(), style = getComputedStyle(badge);
    return {
      height: (el as HTMLElement).offsetHeight, screenHeight: on.height, text: badge.querySelector(".symbol-doorway-badge__label")?.textContent ?? "",
      visible: style.visibility === "visible" && Number(style.opacity) > 0.9,
      reached: badge.contains(document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2)),
      beside: at.left - name.right, inside: on.right - at.right, level: Math.abs((at.top + at.bottom) / 2 - (name.top + name.bottom) / 2)
    };
  });
  const reading = await measure();
  let current = reading;
  // A third press begins to step back from the picture (passage.spec.ts).
  for (let step = 0; step <= 2; step += 1) {
    if (step > 0) {
      await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
      await localMapSettled(page);
      const previousHeight = current.screenHeight;
      current = await measure();
      expect(current.screenHeight, "each press zooms out").toBeLessThan(previousHeight);
    }
    expect(current.height, "zoom preserves card box height").toBe(reading.height);
    expect(current.text).toBe("POST api/payments");
    expect(current.visible, `the route stays visible at step ${step}`).toBe(true);
    expect(current.reached, `and reachable at step ${step}`).toBe(true);
    expect(current.beside, "beside its name").toBeGreaterThan(0);
    expect(current.inside, "inside its card").toBeGreaterThan(0);
    expect(current.level, "on its name's line").toBeLessThan(3);
  }
});
