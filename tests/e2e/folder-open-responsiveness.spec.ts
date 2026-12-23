import { expect, test, type Page } from "@playwright/test";

import { folderAddress, linkCode } from "./link-state";
import { localMapSettled, localMapStill } from "./still-picture";

/**
 * Folder-open responsiveness, compact DOM, card DOM reuse, the one-pass folder grid,
 * and refinement of a folder drawn with every connection in an inline Blob Worker (2026-12-11).
 */

test.use({ viewport: { width: 1600, height: 1000 } });

const openedUrl = (directory: string, connections = false): string => `/?s=${linkCode({ held: [folderAddress(directory)], connections })}`;

const box = (page: Page, directory: string) =>
  page.locator(`#map-container .local-directory-closed[data-directory="${directory}"]`);

const label = (page: Page, directory: string) =>
  page.locator(`#map-container .local-directory-label[data-directory="${directory}"]`);

test("a folder opened with nothing pinned settles in one deterministic pass, keeps no row it does not show, and has every name on its card in view or a press away", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(openedUrl("packages/explorer/src/client/views"));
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
  expect(metrics.hiddenRows, "a card mounts no hidden row").toBe(0);
  expect(metrics.totalDom, "DOM stays compact without hidden symbol row explosion").toBeLessThan(12_000);
  expect(metrics.wires, "nothing pinned, no wire at rest").toBe(0);
  expect(metrics.orderStarts, "the grid runs one deterministic pass").toBe(1);
  expect(metrics.searchStatus).not.toBe("running");
  expect(metrics.settled).toBe("true");

  // Each public name is on its file's card once: said, or counted among those a press brings out.
  const lost = await page.evaluate(async () => {
    const { graph } = await (await fetch("/explorer-data.json")).json() as { graph: { files: Record<string, { symbols: Array<{ name: string }> }> } };
    return [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].flatMap(card => {
      const keys = [...card.querySelectorAll<HTMLElement>("[data-key]")].map(element => element.dataset.key);
      const twice = keys.filter((key, at) => keys.indexOf(key) !== at);
      const known = new Set((graph.files[card.dataset.id!]?.symbols ?? []).map(symbol => symbol.name));
      const said = keys.filter(key => known.has(key!)).length, counted = parseInt(card.querySelector(".thing-more")?.textContent ?? "0", 10);
      return said + counted !== known.size ? [`${card.dataset.id} says ${said} and counts ${counted} of its ${known.size} names`] : twice.map(key => `${card.dataset.id} says ${key} twice`);
    });
  });
  expect(lost).toEqual([]);
});

test("toggling a sibling folder reuses unchanged mounted .node-card DOM nodes in place", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(openedUrl("packages/explorer/src/client/views"));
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

test("a folder opened while every connection is shown paints promptly, refines off-thread via inline Blob Worker, and Show connections turned off stops it", { tag: "@alone" }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(openedUrl("packages/engine/src/live-docs", true));
  await localMapStill(page);

  // Open a heavy flat directory with everything shown: first paint should arrive quickly without a multi-second main-thread lock.
  const openStart = await page.evaluate(() => performance.now());
  await box(page, "packages/engine/src/live-docs/adapters").locator(".local-directory-open").evaluate(button => (button as HTMLElement).click());
  await expect(label(page, "packages/engine/src/live-docs/adapters")).toBeVisible({ timeout: 5_000 });
  const firstPaintMs = await page.evaluate(t0 => performance.now() - t0, openStart);

  expect(firstPaintMs, "the first paint arrives quickly before off-thread refinement finishes").toBeLessThan(2_500);

  // Wait for off-thread inline Blob Worker refinement to settle cleanly with flowShape populated and compact DOM.
  await localMapSettled(page, 60_000);
  await localMapStill(page);

  const settled = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>("#map-container .local-placed");
    const connectionsBtn = document.querySelector<HTMLButtonElement>('.perspective-controls button[aria-label="Show connections"]');
    return {
      settled: root?.dataset.layoutSettled,
      searchStatus: root?.dataset.searchStatus,
      flowShape: root?.dataset.flowShape ?? null,
      refining: connectionsBtn?.dataset.refining ?? null,
      wires: document.querySelectorAll("#map-connections .connection-path:not(.bundle-run)").length,
      domElements: document.querySelectorAll("#map-container *").length
    };
  });

  expect(settled.settled).toBe("true");
  expect(settled.searchStatus).not.toBe("running");
  expect(settled.flowShape).not.toBeNull();
  expect(settled.refining).toBeNull();
  expect(settled.wires).toBeGreaterThan(5);
  expect(settled.domElements, "the DOM stays compact").toBeLessThan(12_000);

  // Turning Show connections off while a large folder is still being refined goes back to the folder's grid at once.
  await page.goto(openedUrl("packages/explorer/src/client/views", true));
  await localMapStill(page);

  await box(page, "packages/explorer/src/client/views/localView").locator(".local-directory-open").evaluate(button => (button as HTMLElement).click());
  await expect(label(page, "packages/explorer/src/client/views/localView")).toBeVisible({ timeout: 5_000 });

  const connectionsBtn = page.getByRole("button", { name: "Show connections", exact: true });
  const sawRefining = await page.evaluate(async () => {
    const btn = document.querySelector<HTMLButtonElement>('.perspective-controls button[aria-label="Show connections"]');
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
    await connectionsBtn.click();
    await expect(connectionsBtn).not.toHaveAttribute("data-refining", "true");
    const afterStop = await page.evaluate(() => {
      const root = document.querySelector<HTMLElement>("#map-container .local-placed");
      return { status: root?.dataset.searchStatus, settled: root?.dataset.layoutSettled };
    });
    expect(afterStop.status).not.toBe("running");
    expect(afterStop.settled).toBe("true");
  } else {
    // Fast machine finished before we polled; verify it settled cleanly.
    await localMapStill(page);
    await expect(connectionsBtn).not.toHaveAttribute("data-refining", "true");
  }
});
