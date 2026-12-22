/**
 * Pure-GPU monotonic 2D Local Map zoom and closing-link visual polish regressions:
 * verifies strictly monotonic zoom sizing with zero DOM card-height reflow, permanent wire attachment,
 * unmistakable 2D pin salience across reading/far zoom, dark/Paper themes, and 2D Structure, safe-area
 * framing on arrival/Fit/Reset/Structure, prose hygiene (zero raw JSDoc links or four-dot truncations),
 * collision-free monotonic directory handles, far-zoom hover filename pills, and honest config test coverage.
 */
import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { TEST_BACKED_RING_PAD } from "../../packages/explorer/src/client/views/localView/layout-measure";
import {
  cardLayoutHygiene,
  directoryHandleAudit,
  pinSalienceAudit,
  proseHygieneViolations,
  safeAreaViolations
} from "./design-audit";
import { type LinkAsk, linkCode } from "./link-state";
import { AT_READING_SIZE, localMapSettled, localMapStill, panIntoView } from "./still-picture";

const STORED_FORM = "packages/stored-form/src/storedForm.ts";
const EXPORT_FILE = "packages/engine/src/live-docs/export.ts";
const HEAD_CHECK = "packages/generator/src/history/headCheck.ts";
const TSCONFIG_BASE = "tsconfig.base.json";

function closingLinkUrl(subject: string = HEAD_CHECK, extra: LinkAsk = {}): string {
  return `/?s=${linkCode({
    start: "cards",
    subject,
    held: [STORED_FORM, EXPORT_FILE, HEAD_CHECK],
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

test("Fit names the files at both ends of a hop and the closed folders, with one pointer target per schematic card", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  const client = "packages/explorer/src/client";
  await page.goto(`/?s=${linkCode({
    start: "cards", held: [`${client}/`],
    display: { code: true, tests: false, assets: true, docs: true, unsupported: true }
  })}`);
  const card = page.locator(`.node-card[data-id="${client}/palette.ts"]`);
  await card.waitFor();
  await localMapSettled(page);
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await localMapSettled(page);
  await localMapStill(page);
  await expect(page.locator("#map-viewport")).toHaveAttribute("data-card-lod", "schematic");
  const targets = await card.evaluate(element => [".local-reading-slot", ".local-file-name", ".local-disclosure"].map(selector => {
    const r = element.querySelector(selector)!.getBoundingClientRect();
    const x = r.left + r.width * 0.4, y = r.top + r.height / 2;
    return { x, y, hitsCard: document.elementFromPoint(x, y) === element };
  }));
  expect(targets.every(t => t.hitsCard), "no invisible Reader or disclosure control takes the press").toBe(true);
  const [body, header] = targets;
  const folders = page.locator(".local-directory-closed.flow-lit");
  const expectFoldedPartners = async () => {
    await expect(folders).toHaveCount(3);
    const reached = await folders.evaluateAll(tiles => tiles.map(el => el.getAttribute("data-directory")).sort());
    expect(reached).toEqual(["panels", "persistence", "views"].map(name => `${client}/${name}`));
    await expect(folders.first()).toHaveCSS("opacity", "1");
    await expect(page.locator(".directory-conduit.conduit-lit")).toHaveCount(3);
  };
  await page.mouse.move(body.x, body.y);
  await expect(page.locator(".local-hover-pill")).toBeHidden();
  await expectFoldedPartners();
  await page.mouse.click(body.x, body.y);
  await page.mouse.move(16, 80);
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(card).toHaveClass(/hop-focused/u);
  await expect(page.locator(".hover-wire").first()).toBeVisible();
  const surfaces = page.locator("#map-container :is(.node-card.flow-lit, .local-directory-closed)");
  const names = await surfaces.evaluateAll(elements => elements.map(el => {
    const caption = el.querySelector<HTMLElement>(".local-schematic-name")!;
    const rect = el.getBoundingClientRect(), r = caption.getBoundingClientRect();
    const ink = getComputedStyle(caption, "::before");
    return {
      name: ink.content.replace(/[\u200b"]/gu, ""),
      readable: caption.checkVisibility({ visibilityProperty: true }) && ink.color !== "rgba(0, 0, 0, 0)"
        && parseFloat(ink.fontSize) * r.width / caption.offsetWidth >= 10.8
        && r.left >= rect.left && r.top >= rect.top && r.right <= rect.right && r.bottom <= rect.bottom
    };
  }));
  expect(names.map(n => n.name)).toEqual(expect.arrayContaining(["palette.ts", "dom.ts", "index.ts", "types.ts", "views"]));
  expect(names.filter(n => !n.readable)).toEqual([]);
  await page.locator(`.node-card[data-id="${client}/index.ts"]`).hover();
  await expect(page.locator(`.local-directory-closed[data-directory="${client}/input"]`)).toHaveClass(/flow-lit/u);
  await page.mouse.move(16, 80);
  await expectFoldedPartners();
  await page.mouse.click(header.x, header.y);
  await page.mouse.move(16, 80);
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(card).not.toHaveClass(/hop-focused/u);
  await expect(page.locator(".hover-wire")).toHaveCount(0);
  await expect(page.locator(".directory-conduit")).toHaveCount(0);
  await expect(folders).toHaveCount(0);

  // With all connections visible, an illuminated line to a closed folder must reach a visible partner.
  const connections = page.getByRole("button", { name: "Show connections", exact: true });
  await connections.click();
  await localMapStill(page);
  const moved = await card.locator(".local-reading-slot").evaluate(slot => {
    const r = slot.getBoundingClientRect();
    return { x: r.left + r.width * 0.4, y: r.top + r.height / 2 };
  });
  await page.mouse.move(moved.x, moved.y);
  await expectFoldedPartners();
  await page.mouse.move(16, 80);
  await expect(folders).toHaveCount(0);
  await expect(page.locator(".directory-conduit.conduit-lit")).toHaveCount(0);
  await connections.click();

  // The same file's real name is still a Reader button at reading size.
  await page.getByRole("button", { name: "Return to reading size", exact: true }).click();
  await localMapSettled(page);
  await localMapStill(page);
  await card.locator(".local-file-name").click();
  await expect(page.getByRole("dialog")).toContainText("palette.ts");
});

test("keyboard travel at Fit keeps the filename, names each command and returns Centre to its own header", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  const client = "packages/explorer/src/client";
  await page.goto(`/?s=${linkCode({
    start: "cards", held: [`${client}/`],
    display: { code: true, tests: false, assets: true, docs: true, unsupported: true }
  })}`);
  const card = page.locator(`.node-card[data-id="${client}/download.ts"]`);
  await card.waitFor();
  await localMapStill(page);
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await localMapStill(page);
  const scale = await cameraScale(page);
  const folder = page.locator(`.local-directory-closed[data-directory="${client}/bootstrap"]`);
  await page.locator("#view-map").focus();
  for (let i = 0; i < 10 && !(await folder.locator(":focus").count()); i++) await page.keyboard.press("Tab");
  await expect(folder.locator(".local-directory-closed__name")).toBeFocused();
  const visibleName = async (selector: typeof folder) => {
    const caption = selector.locator(".local-schematic-name");
    await expect(caption).toBeVisible();
    await expect(caption).toHaveCSS("font-size", "11px");
  };
  await visibleName(folder);
  for (let i = 0; i < 10 && !(await card.locator(":focus").count()); i++) await page.keyboard.press("Tab");
  const name = card.locator(".local-file-name"), pin = card.locator(".local-file-pin");
  await expect(name).toBeFocused();
  await visibleName(card);
  const action = page.locator(".local-hover-pill");
  for (const expected of ["Pin download.ts", "More actions for download.ts", "Centre on download.ts", "Show Connected"]) {
    await page.keyboard.press("Tab");
    await expect(action).toBeVisible();
    await expect(action).toContainText(expected);
    await visibleName(card);
  }
  expect(await cameraScale(page)).toBeCloseTo(scale, 5);
  for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+Tab");
  await expect(pin).toBeFocused();
  await page.keyboard.press("Enter");
  await localMapStill(page);
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await expect(pin).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(card.locator(".local-file-recentre")).toBeFocused();
  await page.keyboard.press("Enter");
  await localMapStill(page);
  await expect(name).toBeFocused();
  // With every connection shown and the card read again at its own size, more of its partners stand off a narrow screen than have room.
  await page.getByRole("button", { name: "Show connections", exact: true }).click();
  await localMapStill(page);
  await page.getByRole("button", { name: "Return to reading size", exact: true }).click();
  await localMapStill(page);
  await name.focus();
  await page.setViewportSize({ width: 390, height: 844 });
  await localMapStill(page);
  await page.keyboard.press("Tab");
  await expect(pin).toBeFocused();
  // Compare all edges against the actual map. A transformed button's IntersectionObserver
  // ratio can round to 0.99999988 even in the middle of the viewport.
  expect(await pin.evaluate(el => {
    const r = el.getBoundingClientRect(), frame = document.querySelector("#view-map")!.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.left >= frame.left && r.top >= frame.top
      && r.right <= frame.right && r.bottom <= frame.bottom;
  })).toBe(true);
  // At this width, offscreen names on the left edge covered part of downloadFactsJson.
  const group = page.locator('.map-exit-portal[data-compact]:has(.map-exit-portal__more)').first();
  await expect(group).toBeVisible();
  const count = await group.locator(".map-exit-portal__more").innerText();
  expect(Number(count)).toBeGreaterThan(1);
  expect(count).toMatch(/^\d+$/);
  await expect(group).toHaveAccessibleName(new RegExp(`.+ \\+${Number(count) - 1} .*nearest of ${count} off-screen`));
  const first = (await group.boundingBox())!;
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await expect.poll(() => group.evaluate(el => el.matches(":hover"))).toBe(true);
  expect(await group.boundingBox()).toEqual(first);
  expect(await card.evaluate(el => {
    const rows = [...el.querySelectorAll(".symbol-label-text")].map(row => row.getBoundingClientRect());
    return rows.length > 0 && [...document.querySelectorAll(".map-exit-portal")].every(button => {
      const r = button.getBoundingClientRect();
      return rows.every(row => row.top >= r.bottom || row.bottom <= r.top || row.left >= r.right || row.right <= r.left);
    });
  })).toBe(true);
});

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

  // 4. Every connection shown: safe-area, pin salience, and directory handles remain clean.
  await page.getByRole("button", { name: "Show connections", exact: true }).click();
  await localMapSettled(page);
  await localMapStill(page);
  expect((await safeAreaViolations(page, "#map-container .node-card.file-pinned")).violations, "everything shown: safe-area").toEqual([]);
  expect((await pinSalienceAudit(page)).failures, "everything shown: pin salience").toEqual([]);
  const wholeHandles = await directoryHandleAudit(page, { minFontPx: 8 });
  expect([...wholeHandles.overlaps, ...wholeHandles.prefixGlitches, ...wholeHandles.microscopic], "everything shown: directory handles").toEqual([]);
});

test("a fitting sentence stays complete when the reader button takes space on a symbol row", async ({ page }) => {
  await seedTuning(page, AT_READING_SIZE);
  const subject = "PaymentService/PaymentService.cs";
  await page.goto("/samples/estate/?s=" + linkCode({
    start: "cards", subject, held: ["Contracts/IPaymentService.cs", subject, "Hub/PaymentHub.cs"]
  }));
  const slot = page.locator('.local-reading-slot[data-symbol="PaymentsContext (class)"]');
  await slot.waitFor();
  await panIntoView(page, slot);
  await localMapStill(page);
  await expect(slot.locator(".local-reading-prose")).toHaveText("Entity Framework context over the on-prem Payments database.");
  expect(await proseHygieneViolations(page)).toEqual([]);
  await slot.locator(".local-reading-more").click();
  await expect(page.getByRole("dialog")).toContainText("The connection string");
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
  await page.goto(`/?s=${linkCode({
    start: "cards",
    subject: TSCONFIG_BASE,
    held: [TSCONFIG_BASE]
  })}`);
  const tsconfigCard = page.locator(`.node-card[data-id="${TSCONFIG_BASE}"]`);
  await tsconfigCard.waitFor();
  await localMapSettled(page);
  await expect(tsconfigCard).not.toHaveClass(/test-backed/u);
});
