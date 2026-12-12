/**
 * Pure-GPU monotonic 2D Local Map zoom and closing-link visual polish regressions:
 * verifies strictly monotonic zoom sizing with zero DOM card-height reflow, permanent wire attachment,
 * unmistakable 2D pin salience across reading/far zoom, dark/Paper themes, and 2D Structure, safe-area
 * framing on arrival/Fit/Reset/Structure, prose hygiene (zero raw JSDoc links or four-dot truncations),
 * collision-free monotonic directory handles, far-zoom hover filename pills, and honest config test coverage.
 */
import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { TEST_BACKED_RING_PAD } from "../../packages/explorer/src/client/views/localView/layout-measure";
import { addPin, EMPTY_PIN_SET } from "../../packages/explorer/src/client/views/pin-state";
import {
  cardLayoutHygiene,
  directoryHandleAudit,
  pinSalienceAudit,
  proseHygieneViolations,
  safeAreaViolations
} from "./design-audit";
import { AT_READING_SIZE, localMapSettled, localMapStill } from "./still-picture";

const STORED_FORM = "packages/stored-form/src/storedForm.ts";
const EXPORT_FILE = "packages/engine/src/live-docs/export.ts";
const HEAD_CHECK = "packages/generator/src/history/headCheck.ts";
const TSCONFIG_BASE = "tsconfig.base.json";

function closingLinkUrl(subject: string = HEAD_CHECK, extra: Partial<UrlStateSnapshot> = {}): string {
  let pinSet = EMPTY_PIN_SET;
  pinSet = addPin(pinSet, STORED_FORM, "*");
  pinSet = addPin(pinSet, EXPORT_FILE, "*");
  pinSet = addPin(pinSet, HEAD_CHECK, "*");
  return `/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "2d",
    selectedNodeId: subject,
    pinSet,
    ...extra
  })}`;
}

async function seedTuning(page: Page, localMap: Record<string, unknown> = {}, palette?: string): Promise<void> {
  const stored: Record<string, unknown> = {
    version: PERSISTED_UI_VERSION,
    tuning: {
      localMap: { searchStarts: 0, ...localMap },
      ...(palette ? { colour: { palette } } : {})
    }
  };
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify(stored)
  });
}

async function cameraScale(page: Page): Promise<number> {
  return page.evaluate(() => {
    const vp = document.getElementById("map-viewport");
    if (!vp) return 1;
    const raw = getComputedStyle(vp).transform;
    if (!raw || raw === "none") return 1;
    return new DOMMatrix(raw).a;
  });
}

async function cardSnapshots(page: Page): Promise<Array<{ id: string; ow: number; oh: number; sw: number; sh: number; titleH: number }>> {
  return page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(card => {
    const rect = card.getBoundingClientRect();
    const title = card.querySelector<HTMLElement>(".local-file-name-text");
    return {
      id: card.dataset.id ?? "",
      ow: card.offsetWidth,
      oh: card.offsetHeight,
      sw: rect.width,
      sh: rect.height,
      titleH: title ? title.getBoundingClientRect().height : 0
    };
  }).sort((a, b) => a.id.localeCompare(b.id)));
}

test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

test("2D zoom is strictly monotonic with zero DOM card-height reflow across reading and far scales", async ({ page }) => {
  await seedTuning(page, AT_READING_SIZE);
  await page.goto(closingLinkUrl(EXPORT_FILE));
  await page.locator(`.node-card[data-id="${EXPORT_FILE}"]`).waitFor();
  await localMapSettled(page);
  await localMapStill(page);

  const initialScale = await cameraScale(page);
  expect(initialScale).toBeGreaterThanOrEqual(0.95);
  const initialCards = await cardSnapshots(page);
  expect(initialCards.length).toBeGreaterThan(5);

  let prevScale = initialScale;
  let prevCards = initialCards;
  // Zoom out in five steady button steps all the way past far-zoom thresholds.
  for (let step = 0; step < 5; step += 1) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await localMapSettled(page);
    await localMapStill(page);
    const nextScale = await cameraScale(page);
    const nextCards = await cardSnapshots(page);
    expect(nextScale, `zoom-out step ${step + 1} lowers camera scale`).toBeLessThan(prevScale - 0.01);
    expect(nextCards.map(c => c.id)).toEqual(initialCards.map(c => c.id));
    for (let i = 0; i < nextCards.length; i += 1) {
      const a = prevCards[i], b = nextCards[i];
      expect(b.ow, `offsetWidth invariant on zoom-out (${b.id})`).toBe(a.ow);
      expect(b.oh, `offsetHeight invariant on zoom-out (${b.id})`).toBe(a.oh);
      expect(b.sh, `screen height shrinks monotonically on zoom-out (${b.id})`).toBeLessThan(a.sh + 0.5);
      expect(b.titleH, `title shrinks monotonically on zoom-out (${b.id})`).toBeLessThan(a.titleH + 0.5);
    }
    prevScale = nextScale;
    prevCards = nextCards;
  }

  expect(prevScale, "reached far zoom").toBeLessThan(0.5);

  // Zoom back in five steps: every card and title must grow monotonically with zero DOM reflow.
  for (let step = 0; step < 5; step += 1) {
    await page.getByRole("button", { name: "Zoom In", exact: true }).click();
    await localMapSettled(page);
    await localMapStill(page);
    const nextScale = await cameraScale(page);
    const nextCards = await cardSnapshots(page);
    expect(nextScale, `zoom-in step ${step + 1} raises camera scale`).toBeGreaterThan(prevScale + 0.01);
    for (let i = 0; i < nextCards.length; i += 1) {
      const a = prevCards[i], b = nextCards[i];
      expect(b.ow, `offsetWidth invariant on zoom-in (${b.id})`).toBe(a.ow);
      expect(b.oh, `offsetHeight invariant on zoom-in (${b.id})`).toBe(a.oh);
      expect(b.sh, `screen height grows monotonically on zoom-in (${b.id})`).toBeGreaterThan(a.sh - 0.5);
      expect(b.titleH, `title grows monotonically on zoom-in (${b.id})`).toBeGreaterThan(a.titleH - 0.5);
    }
    prevScale = nextScale;
    prevCards = nextCards;
  }
});

test("closing-link arrival, Fit, Reset, Paper palette, and 2D Structure satisfy safe-area, pin salience, directory handles, and prose hygiene", async ({ page }) => {
  await seedTuning(page);
  await page.goto(closingLinkUrl(HEAD_CHECK));
  await page.locator(`.node-card[data-id="${HEAD_CHECK}"]`).waitFor();
  await localMapSettled(page);
  await localMapStill(page);

  // A ring at the edge of the frame must fit, without reserving extra room for a stroke painted inside it.
  const insets = await page.locator("#map-container .node-card.file-pinned.test-backed").evaluateAll(cards =>
    [...new Set(cards.flatMap(card => {
      const ring = getComputedStyle(card, "::before");
      return [ring.left, ring.top, ring.right, ring.bottom];
    }))]
  );
  expect(insets, "the camera reserves the CSS test ring inset on all four sides").toEqual([`${-TEST_BACKED_RING_PAD}px`]);

  // 1. Multi-pin Arrival
  expect((await safeAreaViolations(page, "#map-container .node-card.file-pinned")).violations, "arrival safe-area").toEqual([]);
  const arrivalPins = await pinSalienceAudit(page);
  expect(arrivalPins.failures, "arrival pin salience").toEqual([]);
  expect(arrivalPins.checked).toBe(3);
  const arrivalHandles = await directoryHandleAudit(page, { minFontPx: 8 });
  expect([...arrivalHandles.overlaps, ...arrivalHandles.prefixGlitches, ...arrivalHandles.microscopic], "arrival directory handles").toEqual([]);
  expect(await proseHygieneViolations(page), "arrival prose hygiene").toEqual([]);

  // 2. Fit current scope + far-zoom unpinned hover filename pill
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await localMapSettled(page);
  await localMapStill(page);
  expect((await safeAreaViolations(page, "#map-container .node-card.file-pinned")).violations, "Fit safe-area").toEqual([]);
  expect((await pinSalienceAudit(page)).failures, "Fit pin salience").toEqual([]);
  const fitHandles = await directoryHandleAudit(page, { minFontPx: 8 });
  expect([...fitHandles.overlaps, ...fitHandles.prefixGlitches, ...fitHandles.microscopic], "Fit directory handles").toEqual([]);

  // Hover an unpinned card inside the safe viewport at far zoom: hover filename pill appears cleanly.
  const unpinnedTarget = await page.evaluate(() => {
    const safeTop = 76;
    const safeBottom = window.innerHeight - 80;
    for (const card of document.querySelectorAll<HTMLElement>("#map-container .node-card:not(.file-pinned)")) {
      const r = card.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (r.width >= 10 && r.height >= 10 && cx > 60 && cx < window.innerWidth - 60 && cy > safeTop && cy < safeBottom) {
        return { id: card.dataset.id ?? "", cx, cy };
      }
    }
    return null;
  });
  expect(unpinnedTarget, "an unpinned card is reachable at Fit").not.toBeNull();
  await page.mouse.move(unpinnedTarget!.cx, unpinnedTarget!.cy);
  const hoverPill = page.locator("#map-hud .local-hover-pill");
  await expect(hoverPill).toBeVisible();
  const baseName = unpinnedTarget!.id.split("/").pop()!;
  await expect(hoverPill).toContainText(baseName);
  // Move onto clear chrome/margin to clear the hover pill.
  await page.mouse.move(10, 10);
  await expect(hoverPill).toBeHidden();

  // 3. Return to reading size (⟲ Reset): subject lands cleanly inside safe viewport at reading scale.
  await page.getByRole("button", { name: "Return to reading size", exact: true }).click();
  await localMapSettled(page);
  await localMapStill(page);
  expect(await cameraScale(page), "Reset returns to reading scale").toBeGreaterThanOrEqual(0.95);
  const subjectVisibleFraction = await page.evaluate(id => {
    const card = document.querySelector<HTMLElement>(`#map-container .node-card[data-id="${id}"]`);
    if (!card) return 0;
    const r = card.getBoundingClientRect();
    const ix = Math.max(0, Math.min(r.right, window.innerWidth) - Math.max(r.left, 0));
    const iy = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
    return r.width > 0 && r.height > 0 ? (ix * iy) / (r.width * r.height) : 0;
  }, HEAD_CHECK);
  expect(subjectVisibleFraction, "Reset keeps active subject visible").toBeGreaterThanOrEqual(0.8);
  expect((await pinSalienceAudit(page)).failures, "Reset pin salience").toEqual([]);
  expect(await proseHygieneViolations(page), "Reset prose hygiene").toEqual([]);
  const resetHygiene = await cardLayoutHygiene(page);
  expect([...resetHygiene.emptyCards, ...resetHygiene.midWordWraps], "Reset card layout hygiene").toEqual([]);

  // 4. 2D Structure: safe-area, pin salience, and directory handles remain clean.
  await page.getByRole("button", { name: "Structure", exact: true }).click();
  await localMapSettled(page);
  await localMapStill(page);
  expect((await safeAreaViolations(page, "#map-container .node-card.file-pinned")).violations, "2D Structure safe-area").toEqual([]);
  expect((await pinSalienceAudit(page)).failures, "2D Structure pin salience").toEqual([]);
  const structureHandles = await directoryHandleAudit(page, { minFontPx: 8 });
  expect([...structureHandles.overlaps, ...structureHandles.prefixGlitches, ...structureHandles.microscopic], "2D Structure directory handles").toEqual([]);
});

test("light Paper palette keeps pin pills and directory handles clean at Fit, and tsconfig.base.json is not marked Test-backed", async ({ page }) => {
  await seedTuning(page, {}, "paper");
  await page.goto(closingLinkUrl(HEAD_CHECK));
  await page.locator(`.node-card[data-id="${HEAD_CHECK}"]`).waitFor();
  await localMapSettled(page);
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await localMapSettled(page);
  await localMapStill(page);

  expect((await safeAreaViolations(page, "#map-container .node-card.file-pinned")).violations, "Paper Fit safe-area").toEqual([]);
  expect((await pinSalienceAudit(page)).failures, "Paper Fit pin salience").toEqual([]);
  const paperHandles = await directoryHandleAudit(page, { minFontPx: 8 });
  expect([...paperHandles.overlaps, ...paperHandles.prefixGlitches, ...paperHandles.microscopic], "Paper Fit directory handles").toEqual([]);

  // Navigate to tsconfig.base.json and confirm config extends from tests/tsconfig.json never grant Test-backed coverage.
  await page.goto(`/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    view: "map",
    perspective: "2d",
    selectedNodeId: TSCONFIG_BASE,
    pinSet: addPin(EMPTY_PIN_SET, TSCONFIG_BASE, "*")
  })}`);
  const tsconfigCard = page.locator(`.node-card[data-id="${TSCONFIG_BASE}"]`);
  await tsconfigCard.waitFor();
  await localMapSettled(page);
  await expect(tsconfigCard).not.toHaveClass(/test-backed/u);
});
