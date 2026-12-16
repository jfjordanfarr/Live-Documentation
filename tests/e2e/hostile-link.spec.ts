/**
 * Browser security proofs for hostile and malformed shared links:
 * bounded arrival-bar DOM rendering, inert `<bdi>` text without XSS or outbound requests,
 * zero absent-name leakage into saved copies, print sheets, or `localStorage`, and
 * isolation of link settings (including retired settings) from the viewer's stored preferences.
 */
import { expect, test, type Page } from "@playwright/test";
import { compressToEncodedURIComponent } from "lz-string";
import fs from "node:fs";
import path from "node:path";

import { MAX_ARRIVAL_DISPLAY_ITEMS } from "../../packages/explorer/src/client/panels/arrival-bar";
import { MAX_LINK_NAMES, packLink } from "../../packages/explorer/src/client/persistence/link-format";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { SCANNER_HTML } from "./scanner-drop";
import { setDisplay } from "./shell-nav";
import { localMapStill } from "./still-picture";

test.use({
  viewport: { width: 1280, height: 800 },
  contextOptions: { reducedMotion: "reduce", serviceWorkers: "block" }
});

const VALID_ESTATE_SUBJECT = "Portal/Services/GatewayClient.cs";
const SCANNER_URL = "https://example.invalid/scan.html?host=keep";

interface ScannerWindow {
  __liveDocsScanner?: {
    state: string;
    serializeFilledHtml(): string;
    serializeReadOnlyShareHtml(): string | null;
  };
  __xss?: unknown;
}

function packJson(value: unknown): string {
  return compressToEncodedURIComponent(JSON.stringify(value));
}

async function readAllStorage(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const entries: Record<string, string> = {};
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key !== null) entries[key] = window.localStorage.getItem(key) ?? "";
    }
    return entries;
  });
}

async function interceptScanner(page: Page): Promise<void> {
  const body = fs.readFileSync(SCANNER_HTML);
  await page.route("**/*", async route => {
    if (!route.request().isNavigationRequest()) return route.abort();
    await route.fulfill({ contentType: "text/html", body });
  });
  await page.goto(SCANNER_URL);
}

async function scanSmallFolder(page: Page, folder: string): Promise<void> {
  fs.mkdirSync(path.join(folder, "src"), { recursive: true });
  fs.writeFileSync(path.join(folder, "src/Relay47.ts"), "/** Relay helper. */\nexport class Relay47 {}\n");
  fs.writeFileSync(path.join(folder, "Other52.ts"), 'import { Relay47 } from "./src/Relay47"; export class Other52 extends Relay47 {}\n');
  await page.setInputFiles("#scanner-folder-input", folder);
  await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended");
  await page.click("#scanner-start-scan");
  await page.waitForFunction(() => (window as unknown as ScannerWindow).__liveDocsScanner?.state === "explorer");
}

test("caps rendered arrival-bar DOM items at MAX_ARRIVAL_DISPLAY_ITEMS on large valid links and reports the exact remainder", async ({ page }) => {
  const absentNames = Array.from({ length: MAX_LINK_NAMES }, (_, index) => `missing/f${index}.ts`);
  const packed = packLink({
    ask: { held: absentNames },
    start: { picture: "cards", arranged: "flow" }
  });

  await page.goto(`/samples/estate/#s=${packed}`);
  const bar = page.locator("#arrival-bar");
  await expect(bar).toBeVisible();
  await expect(bar).toContainText("2,000 not in this scan");

  await page.click("#arrival-bar-details-btn");
  const popover = page.locator("#arrival-bar-popover");
  await expect(popover).toBeVisible();

  const items = popover.locator('[data-arrival-section="not-found"] .arrival-bar-item');
  await expect(items).toHaveCount(MAX_ARRIVAL_DISPLAY_ITEMS);
  await expect(popover.locator('[data-arrival-more="not-found"]')).toHaveText(
    `and ${(MAX_LINK_NAMES - MAX_ARRIVAL_DISPLAY_ITEMS).toLocaleString("en-US")} more`
  );
});

test("refuses a link carrying 10,000 absent names (above MAX_LINK_NAMES) with one refusal line and zero list items", async ({ page }) => {
  const tenThousand = Array.from({ length: 10_000 }, (_, index) => `missing/overflow_${index}.ts`);
  const packed = packJson({
    v: 4,
    ask: { held: tenThousand },
    start: { picture: "cards" }
  });

  await page.goto(`/samples/estate/#s=${packed}`);
  const bar = page.locator("#arrival-bar");
  await expect(bar).toBeVisible();
  await expect(bar.locator(".arrival-bar-refusal")).toBeVisible();
  await expect(bar).not.toContainText("overflow_0");
  await expect(page.locator("#arrival-bar-details-btn")).toHaveCount(0);
  await expect(page.locator("#arrival-bar-popover .arrival-bar-item")).toHaveCount(0);
});

test("renders HTML-like and bidi-escaped absent names strictly as inert single-line <bdi> text with zero XSS or outbound requests", async ({ page }) => {
  const unexpectedRequests: string[] = [];
  let pageOrigin = "";
  page.on("request", request => {
    const url = request.url();
    if (!pageOrigin) {
      try {
        pageOrigin = new URL(url).origin;
      } catch {
        // Non-URL schemes handled below.
      }
    }
    if (url.startsWith("http://") || url.startsWith("https://")) {
      const parsed = new URL(url);
      if ((pageOrigin && parsed.origin !== pageOrigin) || parsed.pathname.endsWith("/x")) {
        unexpectedRequests.push(url);
      }
    }
  });

  const xssName = "missing/<img src=x onerror=window.__xss=1>";
  const bidiEscapedName = "missing/bidi-%E2%80%AE-spoof.ts";
  const packed = packLink({
    ask: {
      subject: VALID_ESTATE_SUBJECT,
      held: [VALID_ESTATE_SUBJECT, xssName, bidiEscapedName]
    },
    start: { picture: "cards", arranged: "flow" }
  });

  await page.goto(`/samples/estate/?s=${packed}`);
  await localMapStill(page);
  await expect(page.locator("#arrival-bar")).toBeVisible();

  await page.click("#arrival-bar-details-btn");
  const popover = page.locator("#arrival-bar-popover");
  await expect(popover).toBeVisible();
  await expect(popover.locator("img")).toHaveCount(0);

  const rendered = await popover.locator('[data-arrival-section="not-found"] .arrival-bar-name').evaluateAll(elements =>
    elements.map(el => {
      const rect = el.getBoundingClientRect();
      const lineHeight = Number.parseFloat(getComputedStyle(el).lineHeight) || 18;
      return {
        tag: el.tagName,
        text: el.textContent ?? "",
        childElements: el.querySelectorAll("*").length,
        height: rect.height,
        lineHeight
      };
    })
  );

  expect(rendered).toHaveLength(2);
  expect(rendered.map(item => item.tag)).toEqual(["BDI", "BDI"]);
  expect(rendered.map(item => item.text)).toEqual([xssName, bidiEscapedName]);
  for (const item of rendered) {
    expect(item.childElements, item.text).toBe(0);
    expect(item.text, item.text).not.toMatch(/[\r\n]/u);
    expect(item.height, `${item.text} fits on one line`).toBeLessThanOrEqual(item.lineHeight * 1.6);
  }

  expect(await page.evaluate(() => (window as unknown as ScannerWindow).__xss)).toBeUndefined();
  expect(unexpectedRequests).toEqual([]);

  // Raw U+202E in a link is refused whole without echoing untrusted text or creating elements.
  const rawHostilePacked = packJson({
    v: 4,
    ask: { held: ["missing/RAW_SENTINEL_\u202e_<img src=x onerror=window.__xss=1>"] },
    start: { picture: "cards" }
  });
  await page.goto(`/samples/estate/?s=${rawHostilePacked}`);
  await expect(page.locator("#arrival-bar .arrival-bar-refusal")).toBeVisible();
  await expect(page.locator("#arrival-bar")).not.toContainText("RAW_SENTINEL_");
  await expect(page.locator("#arrival-bar img")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as ScannerWindow).__xss)).toBeUndefined();
  expect(unexpectedRequests).toEqual([]);
});

test("keeps absent names out of print sheets and localStorage on a hosted map", async ({ page }) => {
  const sentinel = "ABSENT_LEAK_GUARD_7391";
  const packed = packLink({
    ask: {
      subject: VALID_ESTATE_SUBJECT,
      held: [VALID_ESTATE_SUBJECT, `missing/${sentinel}.ts`]
    },
    start: { picture: "cards", arranged: "flow" }
  });

  await page.goto(`/samples/estate/?s=${packed}`);
  await localMapStill(page);
  await expect(page.locator("#arrival-bar")).toBeVisible();
  await expect(page.locator("#arrival-bar")).toContainText("1 not in this scan");

  const printDump = await page.evaluate(() => {
    window.dispatchEvent(new Event("beforeprint"));
    const root = document.getElementById("map-print");
    const svgCount = root?.querySelectorAll("svg").length ?? 0;
    const html = root?.innerHTML ?? "";
    const text = root?.textContent ?? "";
    window.dispatchEvent(new Event("afterprint"));
    return { svgCount, html, text };
  });

  expect(printDump.svgCount).toBeGreaterThan(0);
  expect(printDump.html).not.toContain(sentinel);
  expect(printDump.text).not.toContain(sentinel);

  const storage = await readAllStorage(page);
  expect(JSON.stringify(storage)).not.toContain(sentinel);
});

test("keeps absent names out of saved HTML copies and localStorage on the standalone scanning page", async ({ page }, info) => {
  const sentinel = "ABSENT_COPY_GUARD_9182";
  await interceptScanner(page);
  await scanSmallFolder(page, info.outputPath("HostileCopyCheck"));

  const viewCode = `ld:${packLink({
    ask: {
      subject: "src/Relay47.ts",
      held: ["src/Relay47.ts", `missing/${sentinel}.ts`]
    },
    start: { picture: "cards", arranged: "flow" }
  })}`;

  await page.click("#share-view-btn");
  const openInput = page.getByLabel("Open shared view");
  await openInput.fill(viewCode);
  await openInput.press("Enter");

  await expect(page.locator("#arrival-bar")).toBeVisible();
  await expect(page.locator("#arrival-bar")).toContainText("1 not in this scan");

  const copies = await page.evaluate(() => {
    const handle = (window as unknown as ScannerWindow).__liveDocsScanner!;
    return {
      filled: handle.serializeFilledHtml(),
      share: handle.serializeReadOnlyShareHtml()
    };
  });

  expect(copies.filled).toContain("<!DOCTYPE html>");
  expect(copies.filled).not.toContain(sentinel);
  expect(copies.share).not.toBeNull();
  expect(copies.share!).not.toContain(sentinel);

  const storage = await readAllStorage(page);
  expect(JSON.stringify(storage)).not.toContain(sentinel);
});

test("never writes link settings or retired settings into localStorage when the viewer touches one unrelated control", async ({ page }) => {
  const packed = packJson({
    v: 4,
    ask: {
      subject: VALID_ESTATE_SUBJECT,
      hidden: ["docs"]
    },
    start: { picture: "cards", arranged: "flow" },
    look: {
      settings: {
        localMap: {
          columnGap: 140,
          bandGap: 92,
          retired_ghost_lever: 99
        }
      }
    }
  });

  await page.goto(`/samples/estate/?s=${packed}`);
  await page.locator(".local-placed").waitFor();

  const bar = page.locator("#arrival-bar");
  await expect(bar).toBeVisible();
  await expect(bar).toContainText("1 setting skipped");

  const beforeRaw = await page.evaluate(key => window.localStorage.getItem(key), PERSISTED_UI_KEY);
  const before = beforeRaw ? JSON.parse(beforeRaw) as Record<string, unknown> : null;
  expect(JSON.stringify(before)).not.toContain("columnGap");
  expect(JSON.stringify(before)).not.toContain("bandGap");
  expect(JSON.stringify(before)).not.toContain("retired_ghost_lever");
  expect(JSON.stringify(before)).not.toContain("showDocs");

  // Touch one unrelated control (Assets display switch); wait for debounced persistence to land.
  await setDisplay(page, "assets", false);
  await expect.poll(async () => {
    const raw = await page.evaluate(key => window.localStorage.getItem(key), PERSISTED_UI_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { filters?: { showAssets?: boolean } };
    return parsed.filters?.showAssets ?? null;
  }).toBe(false);

  const afterRaw = await page.evaluate(key => window.localStorage.getItem(key), PERSISTED_UI_KEY);
  expect(afterRaw).not.toBeNull();
  const after = JSON.parse(afterRaw!) as {
    version: number;
    filters?: Record<string, unknown>;
    tuning?: { localMap?: Record<string, unknown> };
  };

  expect(after).toEqual({
    ...(before ?? { version: PERSISTED_UI_VERSION }),
    filters: { showAssets: false }
  });
  expect(after.filters).toEqual({ showAssets: false });
  expect(after.tuning?.localMap?.columnGap).toBeUndefined();
  expect(after.tuning?.localMap?.bandGap).toBeUndefined();
  expect(afterRaw!).not.toContain("retired_ghost_lever");
});
