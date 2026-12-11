import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { localMapSettled, localMapStill } from "./still-picture";

/**
 * Folder-open responsiveness, lazy compact DOM omission, card DOM reuse, zero-wire Structure fast path,
 * and unified inline Blob Worker Flow refinement with click-to-stop feedback (2026-12-11).
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const openedUrl = (directory: string, layout: "flow" | "structure"): string => `/?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT,
  view: "map",
  perspective: "2d",
  openDirectories: new Set([directory]),
  layout: { localMap: { directoryLayout: layout } }
})}`;

const box = (page: Page, directory: string) =>
  page.locator(`#map-container .local-directory-closed[data-directory="${directory}"]`);

const label = (page: Page, directory: string) =>
  page.locator(`#map-container .local-directory-label[data-directory="${directory}"]`);

test("0-wire Structure folder opens settle in one deterministic pass with lazy compact DOM and zero hidden symbol rows", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(openedUrl("packages/explorer/src/client/views", "structure"));
  await localMapStill(page);

  await box(page, "packages/explorer/src/client/views/localView").locator(".local-directory-open").evaluate(button => (button as HTMLElement).click());
  await localMapStill(page);

  const metrics = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>("#map-container .local-placed");
    const cards = [...document.querySelectorAll<HTMLElement>("#map-container .node-card")];
    const hiddenRows = document.querySelectorAll("#map-container .node-card .symbol-row.branch-symbol-hidden").length;
    const totalDom = document.querySelectorAll("#map-container *").length;
    const wires = document.querySelectorAll("#map-connections .connection-path:not(.bundle-run)").length;
    return {
      cardCount: cards.length,
      hiddenRows,
      totalDom,
      wires,
      orderStarts: Number(root?.dataset.orderStarts ?? "0"),
      searchStatus: root?.dataset.searchStatus ?? "",
      settled: root?.dataset.layoutSettled ?? ""
    };
  });

  expect(metrics.cardCount).toBeGreaterThan(35);
  expect(metrics.hiddenRows, "compact cards mount zero hidden .symbol-row DOM subtrees").toBe(0);
  expect(metrics.totalDom, "DOM stays compact without hidden symbol row explosion").toBeLessThan(12_000);
  expect(metrics.wires, "0-wire Structure draws zero permanent wires").toBe(0);
  expect(metrics.orderStarts, "0-wire Structure runs one deterministic pass").toBe(1);
  expect(metrics.searchStatus).not.toBe("running");
  expect(metrics.settled).toBe("true");

  // Lazy symbol expansion materializes rows on demand and refolds cleanly.
  const expandable = page.locator("#map-container .node-card:has([data-symbol-disclosure])").first();
  const cardId = await expandable.getAttribute("data-id");
  const expectedPublic = Number(await expandable.getAttribute("data-public-symbols"));
  expect(expectedPublic).toBeGreaterThan(0);
  await expect(expandable.locator(".symbol-row")).toHaveCount(0);

  await expandable.locator("[data-symbol-disclosure]").last().evaluate(button => (button as HTMLElement).click());
  await localMapStill(page);
  const expandedCard = page.locator(`#map-container .node-card[data-id="${cardId}"]`);
  expect(await expandedCard.locator(".symbol-row:not(.internals-row)").count()).toBe(expectedPublic);

  await expandedCard.locator("[data-symbol-disclosure]").last().evaluate(button => (button as HTMLElement).click());
  await localMapStill(page);
  await expect(expandedCard.locator(".symbol-row")).toHaveCount(0);
});

test("toggling a sibling folder reuses unchanged mounted .node-card DOM nodes in place", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(openedUrl("packages/explorer/src/client/views", "structure"));
  await localMapStill(page);

  await box(page, "packages/explorer/src/client/views/worldMap").locator(".local-directory-open").click();
  await localMapStill(page);

  const trackedIds = await page.evaluate(() => {
    const cards = [...document.querySelectorAll<HTMLElement>("#map-container .node-card")];
    const store = new Map<string, HTMLElement>();
    for (const card of cards) {
      if (card.dataset.id) store.set(card.dataset.id, card);
    }
    (window as Window & { __trackedCards?: Map<string, HTMLElement> }).__trackedCards = store;
    return [...store.keys()];
  });
  expect(trackedIds.length).toBeGreaterThan(3);

  // Open a sibling folder and verify previously mounted worldMap cards kept their exact DOM identity.
  await box(page, "packages/explorer/src/client/views/localView").locator(".local-directory-open").evaluate(button => (button as HTMLElement).click());
  await localMapStill(page);

  const preserved = await page.evaluate(() => {
    const store = (window as Window & { __trackedCards?: Map<string, HTMLElement> }).__trackedCards!;
    let same = 0;
    for (const [id, prev] of store) {
      const curr = document.querySelector<HTMLElement>(`#map-container .node-card[data-id="${CSS.escape(id)}"]`);
      if (curr && curr === prev) same += 1;
    }
    return { total: store.size, same };
  });
  expect(preserved.same, "unchanged sibling cards reuse their mounted HTMLElement in place").toBe(preserved.total);
});

test("Flow folder open paints promptly, refines off-thread via inline Blob Worker, and Flow dock click stops refinement", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(openedUrl("packages/engine/src/live-docs", "flow"));
  await localMapStill(page);

  // Open a heavy flat directory in Flow: first paint should arrive quickly without a multi-second main-thread lock.
  const openStart = await page.evaluate(() => performance.now());
  await box(page, "packages/engine/src/live-docs/adapters").locator(".local-directory-open").evaluate(button => (button as HTMLElement).click());
  await expect(label(page, "packages/engine/src/live-docs/adapters")).toBeVisible({ timeout: 5_000 });
  const firstPaintMs = await page.evaluate(t0 => performance.now() - t0, openStart);

  expect(firstPaintMs, "first Flow paint arrives quickly before off-thread refinement finishes").toBeLessThan(2_500);

  // Wait for off-thread inline Blob Worker refinement to settle cleanly with flowShape populated and compact DOM.
  await localMapSettled(page, 60_000);
  await localMapStill(page);

  const settled = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>("#map-container .local-placed");
    const flowBtn = document.querySelector<HTMLButtonElement>('.perspective-controls button[aria-label="Flow"]');
    return {
      settled: root?.dataset.layoutSettled,
      searchStatus: root?.dataset.searchStatus,
      flowShape: root?.dataset.flowShape ?? null,
      refining: flowBtn?.dataset.refining ?? null,
      wires: document.querySelectorAll("#map-connections .connection-path:not(.bundle-run)").length,
      domElements: document.querySelectorAll("#map-container *").length
    };
  });

  expect(settled.settled).toBe("true");
  expect(settled.searchStatus).not.toBe("running");
  expect(settled.flowShape).not.toBeNull();
  expect(settled.refining).toBeNull();
  expect(settled.wires).toBeGreaterThan(5);
  expect(settled.domElements, "Flow adapters DOM stays compact").toBeLessThan(12_000);

  // Opening localView in Flow triggers off-thread refinement; clicking Flow while refining stops it immediately.
  await page.goto(openedUrl("packages/explorer/src/client/views", "flow"));
  await localMapStill(page);

  await box(page, "packages/explorer/src/client/views/localView").locator(".local-directory-open").evaluate(button => (button as HTMLElement).click());
  await expect(label(page, "packages/explorer/src/client/views/localView")).toBeVisible({ timeout: 5_000 });

  const flowBtn = page.getByRole("button", { name: "Flow", exact: true });
  const sawRefining = await page.evaluate(async () => {
    const btn = document.querySelector<HTMLButtonElement>('.perspective-controls button[aria-label="Flow"]');
    if (!btn) return false;
    const deadline = performance.now() + 2_000;
    while (performance.now() < deadline) {
      if (btn.dataset.refining === "true") return true;
      const root = document.querySelector<HTMLElement>("#map-container .local-placed");
      if (root?.dataset.layoutSettled === "true") return false;
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    return btn.dataset.refining === "true";
  });

  if (sawRefining) {
    await flowBtn.click();
    await expect(flowBtn).not.toHaveAttribute("data-refining", "true");
    const afterStop = await page.evaluate(() => {
      const root = document.querySelector<HTMLElement>("#map-container .local-placed");
      return { status: root?.dataset.searchStatus, settled: root?.dataset.layoutSettled };
    });
    expect(afterStop.status).not.toBe("running");
    expect(afterStop.settled).toBe("true");
  } else {
    // Fast machine finished before we polled; verify it settled cleanly.
    await localMapStill(page);
    await expect(flowBtn).not.toHaveAttribute("data-refining", "true");
  }
});
