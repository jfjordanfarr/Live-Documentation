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

  // Inspecting Post opens the detail reader focused on Post with its Opening fact; inspecting IPaymentHub shows Contract (no Opening).
  await postRow.locator(".symbol-doorway-badge").click();
  await expect(page.locator("#detail-panel")).toHaveClass(/\bvisible\b/u);
  const postEntry = page.locator('#detail-panel [data-reader-symbol="Post"].is-inspected');
  await expect(postEntry.locator(".reader-symbol-facts dt")).toContainText(["Opening"]);
  await expect(postEntry).toContainText("POST api/payments");
  await page.keyboard.press("Escape");
  await expect(page.locator("#detail-panel")).not.toHaveClass(/\bvisible\b/u);

  await contractRow.locator(".symbol-label").dispatchEvent("click");
  await expect(page.locator("#detail-panel")).toHaveClass(/\bvisible\b/u);
  const hubEntry = page.locator('#detail-panel [data-reader-symbol="IPaymentHub"].is-inspected');
  await expect(hubEntry.locator(".reader-symbol-facts dt")).toContainText(["Contract"]);
  await expect(hubEntry.locator(".reader-symbol-facts dt")).not.toContainText(["Opening"]);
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
      tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, searchStarts: 0 } }
    }),
    worldKey: WORLD_THEME_STORAGE_KEY
  });

  const repoUrl = `/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "2d",
    selectedNodeId: cliFile,
    pinSet: {
      entries: [
        { nodeId: cliFile, symbol: "*" },
        { nodeId: programFile, symbol: "*" },
        { nodeId: moduleLib, symbol: "*" },
        { nodeId: moduleStored, symbol: "*" }
      ]
    }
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

  // 2. Symbol-matched program entry (`PlSqlEmitter.java` -> `main`): lights the `main` symbol row directly, NOT a duplicate card badge.
  const progCard = page.locator(`.node-card[data-id="${programFile}"]`);
  await expect(progCard).not.toHaveClass(/\bcard-doorway\b/u);
  const mainRow = progCard.locator(`.symbol-row[data-symbol="main"]`);
  await expect(mainRow).toHaveClass(/\bsymbol-doorway\b/u);
  await expect(mainRow.locator(".symbol-doorway-badge__label")).toHaveText("program");

  // 3. Build-time module exports (`lib.ts` and `storedForm.ts`): NEVER wear runtime doorway styling in 2D!
  for (const modId of [moduleLib, moduleStored]) {
    const modCard = page.locator(`.node-card[data-id="${modId}"]`);
    await expect(modCard, modId).toBeVisible();
    await expect(modCard, `${modId} must not wear .card-doorway`).not.toHaveClass(/\bcard-doorway\b/u);
    await expect(modCard.locator(".card-doorway-badge"), `${modId} card badge`).toHaveCount(0);
    await expect(modCard.locator(".symbol-doorway"), `${modId} symbol doorways`).toHaveCount(0);
  }
});

test("doorway route badges stay visible, ordered and collision-free as the card zooms out", async ({ page }) => {
  const gateway = "Gateway/Controllers/PaymentsController.cs";
  await openAtReading(page, {
    selectedNodeId: gateway,
    pinSet: { entries: [{ nodeId: gateway, symbol: "*" }] }
  }, { palette: "graphiteVivid", worldTheme: "light" });

  const card = page.locator(`.node-card[data-id="${gateway}"]`);
  const measure = () => card.evaluate(el => {
    const cardEl = el as HTMLElement;
    const rows = ["Post", "Get"].map(sym => {
      const row = cardEl.querySelector<HTMLElement>(`.symbol-row[data-symbol="${sym}"]`)!;
      const label = row.querySelector<HTMLElement>(".symbol-label-text")!.getBoundingClientRect();
      const more = row.querySelector<HTMLElement>(".local-symbol-more")!.getBoundingClientRect();
      const badgeEl = row.querySelector<HTMLElement>(".symbol-doorway-badge")!;
      const badgeStyle = getComputedStyle(badgeEl);
      const badge = badgeEl.getBoundingClientRect();
      const inDot = row.querySelector<HTMLElement>(".symbol-anchor.dot.inbound")!.getBoundingClientRect();
      const outDot = row.querySelector<HTMLElement>(".symbol-anchor.dot.outbound")!.getBoundingClientRect();
      return {
        sym,
        text: badgeEl.querySelector(".symbol-doorway-badge__label")?.textContent ?? "",
        visible: badgeStyle.visibility === "visible" && Number(badgeStyle.opacity) > 0.9,
        inView: badge.top >= 0 && badge.bottom <= innerHeight && badge.left >= 0 && badge.right <= innerWidth
          && badgeEl.contains(document.elementFromPoint(badge.left + badge.width / 2, badge.top + badge.height / 2)),
        badgeTop: badge.top,
        badgeBottom: badge.bottom,
        badgeLeft: badge.left,
        badgeRight: badge.right,
        labelRight: label.right,
        labelBottom: label.bottom,
        moreLeft: more.left,
        moreBottom: more.bottom,
        inDotRight: inDot.right,
        outDotLeft: outDot.left
      };
    });
    rows.sort((a, b) => a.badgeTop - b.badgeTop);
    return { height: cardEl.offsetHeight, screenHeight: cardEl.getBoundingClientRect().height, rows };
  });

  // Layout may put either route first to reduce wire crossings. Zoom changes only the scale.
  const zoomOut = page.getByRole("button", { name: "Zoom Out", exact: true });
  const reading = await measure();
  let current = reading;
  for (let step = 0; step <= 3; step += 1) {
    if (step > 0) {
      await zoomOut.click();
      await localMapSettled(page);
      const previousHeight = current.screenHeight;
      current = await measure();
      expect(current.screenHeight, "each press zooms out").toBeLessThan(previousHeight);
    }
    expect(current.height, "zoom preserves card box height").toBe(reading.height);
    for (const row of current.rows) {
      expect(row.text).toBe(row.sym === "Post" ? "POST api/payments" : "GET api/payments/{paymentId}");
      expect(row.visible, `${row.sym} doorway badge stays visible`).toBe(true);
      expect(row.inView, `${row.sym} badge stays in the window and reachable at step ${step}`).toBe(true);
      const stackedClear = row.badgeTop >= row.labelBottom - 1 && row.badgeTop >= row.moreBottom - 1;
      const inlineClear = row.badgeLeft >= row.labelRight - 1 && row.badgeRight <= row.moreLeft + 1;
      expect(stackedClear || inlineClear, `${row.sym} badge clears both held symbol label and More button`).toBe(true);
      expect(row.badgeLeft, `${row.sym} badge clears inbound port dot`).toBeGreaterThan(row.inDotRight);
      expect(row.outDotLeft, `${row.sym} badge clears outbound port dot`).toBeGreaterThan(row.badgeRight);
    }
    const [upper, lower] = current.rows;
    expect(upper.sym, "route order stays fixed").toBe(reading.rows[0].sym);
    expect(lower.badgeTop, "a clear gap between the two routes").toBeGreaterThan(upper.badgeBottom + 4);
  }
});
