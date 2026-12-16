import { expect, test } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { type LinkAsk, linkCode, rowAddress } from "./link-state";
import { AT_READING_SIZE, localMapStill, panIntoView } from "./still-picture";

/**
 * Full Public Symbols documentation inside the Reader and truncation controls on fixed-slot 2D cards
 * (2026-12-10 owner feedback on `view-code.ts`):
 * - Opening any file in the Reader shows every public symbol's full documentation (kind, L<line>, openings/contracts,
 *   linked signature types, and Markdown prose) in one continuous scroll, without separate pill clicks.
 * - Large symbol files stay scannable via a collapsed-by-default `Jump to symbol` index (>= 8 detailed symbols) and
 *   folded bare-symbol tails (> 32 bare symbols) that auto-open when directly inspected.
 * - On 2D Local Map cards, fixed slots never resize; truncated slots carry a quiet borderless 24x24 open-in-Reader
 *   affordance and open the Reader on a clean single click while keeping drag-to-select native.
 */

const VIEW_CODE = "packages/explorer/src/client/persistence/view-code.ts";
const TEMPLATE_HTML = "packages/explorer/src/shared/template.html";
const TOOLS_PSD1 = "tests/integration/fixtures/powershell-wires/Tools/Tools.psd1";
const PAYMENTS_CONTROLLER = "Gateway/Controllers/PaymentsController.cs";

const url = (state: LinkAsk, base = "/"): string =>
  `${base}?s=${linkCode({ start: "cards", ...state })}`;

test.use({ viewport: { width: 1440, height: 960 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } })
  });
});

test("Reader shows every public symbol's full documentation in one scroll, with a collapsed Jump index and non-circular L<line>", async ({ page }) => {
  await page.goto(url({
    subject: VIEW_CODE,
    read: VIEW_CODE
  }));

  const panel = page.locator("#detail-panel.visible");
  const body = page.locator("#detail-body");
  await expect(panel).toBeVisible();

  // Check names independently of the scan. A duplicate must not stand in for a missing symbol.
  // (`MAX_VIEW_STATE_CHARACTERS` and `unpacksWithin` are re-exported from `./lz-bound` and render as bare rows.)
  const names = [
    "SNAPSHOT_VERSION", "VIEW_CODE_PREFIX", "EXPLORER_QUERY_KEYS",
    "LocationQueryLike",
    "WebSurfaceLocationLike", "WebSurfaceOptions", "encodeViewCode", "readCompressedPayload",
    "isValidCompressedSnapshot", "parseHashParams", "hasExplorerParams", "readLocationParam",
    "extractCompressedFromInput", "mergeExplorerSearchParams", "isShareableWebSurface"
  ];
  const bareReExports = ["MAX_VIEW_STATE_CHARACTERS", "unpacksWithin"];
  const entries = body.locator(".reader-symbol-entry[data-reader-symbol]");
  await expect(entries).toHaveCount(names.length);
  expect(await entries.evaluateAll(rows => rows.map(row => row.getAttribute("data-reader-symbol")).sort())).toEqual(names.sort());
  const bareRows = body.locator(".reader-symbol-row[data-reader-symbol]");
  await expect(bareRows).toHaveCount(bareReExports.length);
  expect(await bareRows.evaluateAll(rows => rows.map(row => row.getAttribute("data-reader-symbol")).sort())).toEqual(bareReExports.sort());
  await expect(body.locator('[data-reader-symbol="encodeViewCode"]')).toContainText("Wrap a packed link string");
  await expect(body.locator('[data-reader-symbol="isShareableWebSurface"]')).toContainText("origin");
  await expect(body.locator('[data-reader-symbol="encodeViewCode"] .reader-symbol-line')).toHaveText(/^L\d+$/u);
  await expect(body.locator('[data-reader-symbol="encodeViewCode"]')).not.toContainText("Source: source");
  await expect(body.locator('[data-reader-symbol="encodeViewCode"]')).not.toContainText("— Summary");

  // Jump-to-symbol index starts collapsed so Symbol #1 starts cleanly without a wall of pills above it.
  const index = body.locator("details.reader-symbol-index");
  await expect(index).toBeVisible();
  expect(await index.evaluate(el => (el as HTMLDetailsElement).open)).toBe(false);
  await expect(index.locator(".reader-symbol-index__count")).toHaveText(String(names.length + bareReExports.length));

  // Opening Jump to symbol and picking a lower symbol highlights it in place without a duplicate top Inspected block.
  await index.locator("summary").click();
  await index.locator('a.symbol-badge[data-symbol="isShareableWebSurface"]').click();
  await expect(body).not.toContainText("Inspected symbol");
  const target = body.locator('[data-reader-symbol="isShareableWebSurface"]');
  await expect(target).toHaveClass(/\bis-inspected\b/u);
  await expect(target).toHaveAttribute("aria-current", "true");
  await expect(target.locator("h4.reader-symbol-title")).toBeInViewport({ ratio: 1 });

  // Scrolling back to top and re-picking the already-inspected symbol from Jump to symbol scrolls straight back to it.
  await body.evaluate(el => { el.scrollTop = 0; });
  await body.locator("details.reader-symbol-index summary").click();
  await body.locator('details.reader-symbol-index a.symbol-badge[data-symbol="isShareableWebSurface"]').click();
  await expect(target.locator("h4.reader-symbol-title")).toBeInViewport({ ratio: 1 });
});

test("large bare-symbol files fold cleanly past 32 chips, auto-open folded inspected targets, and show Openings and Re-Exports", async ({ page }) => {
  // 1. template.html has 187 bare element symbols: omit redundant Jump index, fold tail past 32.
  await page.goto(url({
    subject: TEMPLATE_HTML,
    read: TEMPLATE_HTML
  }));
  const body = page.locator("#detail-body");
  await expect(page.locator("#detail-panel.visible")).toBeVisible();
  await expect(body.locator("details.reader-symbol-index")).toHaveCount(0);
  const fold = body.locator("details.reader-symbol-more-bare");
  await expect(fold).toBeVisible();
  expect(await fold.evaluate(el => (el as HTMLDetailsElement).open)).toBe(false);
  const foldedSymbol = await fold.locator("[data-reader-symbol]").nth(5).getAttribute("data-reader-symbol");
  expect(foldedSymbol).toBeTruthy();

  // Direct inspection of a symbol inside the folded tail auto-opens the disclosure and highlights it.
  await page.goto(url({
    subject: TEMPLATE_HTML,
    read: rowAddress(TEMPLATE_HTML, foldedSymbol!)
  }));
  await expect(page.locator("#detail-panel.visible")).toBeVisible();
  expect(await body.locator("details.reader-symbol-more-bare").evaluate(el => (el as HTMLDetailsElement).open)).toBe(true);
  const chip = body.locator(`[data-reader-symbol="${foldedSymbol!}"]`);
  await expect(chip).toHaveClass(/\bis-inspected\b/u);
  await expect(chip).toBeInViewport({ ratio: 1 });

  // 2. Estate PaymentsController.cs displays Openings + signature references on Post/Get directly in Public Symbols.
  await page.goto(url({
    subject: PAYMENTS_CONTROLLER,
    read: PAYMENTS_CONTROLLER
  }, "/samples/estate/"));
  await expect(page.locator("#detail-panel.visible")).toBeVisible();
  await expect(body.locator('[data-reader-symbol="Post"]')).toContainText("POST api/payments");
  await expect(body.locator('[data-reader-symbol="Get"]')).toContainText("GET api/payments/{paymentId}");
  await expect(body.locator('[data-reader-symbol="PaymentsController"]')).toContainText("ApiController");

  // 3. PowerShell manifest Tools.psd1 renders navigable Re-Exports.
  await page.goto(url({
    subject: TOOLS_PSD1,
    read: TOOLS_PSD1
  }));
  await expect(page.locator("#detail-panel.visible")).toBeVisible();
  const reExports = body.locator('[data-reader-section="re-exports"]');
  await expect(reExports).toBeVisible();
  await expect(reExports).toContainText("Get-Tool");
  await expect(reExports).toContainText("Set-Tool");
  await reExports.locator("a.node-link").first().click();
  await expect(page.locator("#detail-title")).toContainText("Get-Tool.ps1");
});

test("2D fixed-slot cards mark truncated slots with a quiet 24x24 Reader door, open on clean prose click, and preserve drag-to-select", async ({ page }) => {
  await page.goto(url({
    subject: VIEW_CODE,
    held: [VIEW_CODE]
  }));
  const subject = page.locator(`.node-card[data-id="${VIEW_CODE}"]`);
  await subject.waitFor();
  await localMapStill(page);

  const encodeRow = subject.locator('.symbol-row[data-symbol="encodeViewCode"]');
  const slot = encodeRow.locator(".local-reading-slot");
  const moreBtn = slot.locator(".local-reading-more");
  const prose = slot.locator(".local-reading-prose");

  // Slot height stays fixed (34 px at default 2 lines), truncated slot exposes its 24x24 borderless open button.
  await expect(slot).toHaveClass(/\blocal-reading-truncated\b/u);
  await expect(moreBtn).toBeVisible();
  const metrics = await page.evaluate(sel => {
    const el = document.querySelector<HTMLElement>(sel)!;
    const btn = el.querySelector<HTMLElement>(".local-reading-more")!;
    const p = el.querySelector<HTMLElement>(".local-reading-prose")!;
    return {
      proseHeight: p.offsetHeight,
      btnWidth: btn.offsetWidth,
      btnHeight: btn.offsetHeight,
      borderWidth: parseFloat(getComputedStyle(btn).borderTopWidth)
    };
  }, `.node-card[data-id="${VIEW_CODE}"] .symbol-row[data-symbol="encodeViewCode"] .local-reading-slot`);
  expect(metrics.proseHeight).toBe(34);
  expect(metrics.btnWidth).toBeGreaterThanOrEqual(24);
  expect(metrics.btnHeight).toBeGreaterThanOrEqual(24);
  expect(metrics.borderWidth).toBe(0);

  // Dragging across truncated prose selects text cleanly without opening the Reader dialog.
  await panIntoView(page, prose);
  const firstWord = await prose.evaluate(element => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const node = walker.nextNode() as Text;
    const word = node.data.match(/^[A-Za-z0-9_]+/u)![0];
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, word.length);
    const rect = range.getBoundingClientRect();
    return { left: rect.left, right: rect.right, y: rect.top + rect.height / 2, word };
  });
  await page.mouse.move(firstWord.left + 1, firstWord.y);
  await page.mouse.down();
  await page.mouse.move(firstWord.right + 1, firstWord.y, { steps: 8 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()?.toString() ?? "")).toBe(firstWord.word);
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);

  // A clean single click on the truncated prose opens the Reading dialog straight to encodeViewCode.
  await page.evaluate(() => getSelection()?.removeAllRanges());
  const box = (await prose.boundingBox())!;
  await page.mouse.click(box.x + 12, box.y + 8);
  const dialog = page.locator("#detail-panel.reading-dialog.visible");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-reader-symbol="encodeViewCode"].is-inspected')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);

  // Clicking the corner .local-reading-more button opens the Reading dialog to the exact symbol too.
  await panIntoView(page, moreBtn);
  await moreBtn.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-reader-symbol="encodeViewCode"].is-inspected')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);

  // Zooming out leaves card layout boxes unchanged under Pure-GPU zoom.
  const layoutBefore = await subject.evaluate(el => ({ w: (el as HTMLElement).offsetWidth, h: (el as HTMLElement).offsetHeight }));
  for (let i = 0; i < 3; i += 1) await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
  await localMapStill(page);
  const layoutAfter = await subject.evaluate(el => ({ w: (el as HTMLElement).offsetWidth, h: (el as HTMLElement).offsetHeight }));
  expect(layoutAfter).toEqual(layoutBefore);
});
