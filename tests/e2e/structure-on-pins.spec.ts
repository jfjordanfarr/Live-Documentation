/** Real Structure pins, one-hop previews and their return to the sender’s map. */
import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { codeIn, linkCode, pathLink, readLink } from "./link-state";
import { AT_READING_SIZE, EVERY_CARD, localMapSettled, localMapStill } from "./still-picture";

test.use({ viewport: { width: 1280, height: 800 } });

async function seed2D(page: Page, overrides: Record<string, unknown> = {}): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({
      version: PERSISTED_UI_VERSION,
      tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0, moveMs: 0, ...overrides } }
    })
  });
}

async function settled2D(page: Page): Promise<void> {
  await page.waitForSelector("#map-container .branch-mode", { timeout: 25_000 });
  await localMapSettled(page);
  await page.waitForTimeout(200);
}

const cardIds = (page: Page): Promise<string[]> =>
  page.locator("#map-container .node-card").evaluateAll(cards =>
    cards.map(card => (card as HTMLElement).dataset.id ?? "").filter(Boolean).sort()
  );

const pairs = (page: Page): Promise<string[][]> =>
  page.locator("#map-connections .connection-path").evaluateAll(paths =>
    paths.map(path => [path.getAttribute("data-source-id")!, path.getAttribute("data-target-id")!]).sort()
  );

async function directPins(page: Page, ...pinned: string[]): Promise<string[][]> {
  const shown = await pairs(page);
  expect(shown.length).toBeGreaterThan(0);
  expect(shown.filter(pair => !pair.some(id => pinned.includes(id)))).toEqual([]);
  for (const id of pinned) expect(shown.some(pair => pair.includes(id))).toBe(true);
  await expect(page.locator(".structure-resting-wire")).toHaveCount(shown.length);
  await expect(page.locator(".wire-flow-pulse")).toHaveCount(0);
  await expect(page.locator("#map-connections")).toHaveAttribute("data-active", "true");
  return shown;
}

test("Structure and Flow toolbar icons use the 2x2 rounded grid and open-ring S-curve wire identically in 2D and 3D", async ({ page }) => {
  await seed2D(page);
  await page.goto("/?view=local&node=scripts/live-documentation/cli.ts");
  await settled2D(page);

  const iconShapes = await page.locator(".perspective-controls button").evaluateAll(buttons =>
    buttons
      .filter(button => ["Structure", "Flow"].includes(button.getAttribute("aria-label") ?? ""))
      .map(button => {
        const svg = button.querySelector("svg")!;
        return {
          label: button.getAttribute("aria-label")!,
          rects: svg.querySelectorAll("rect").length,
          circles: svg.querySelectorAll("circle").length,
          paths: [...svg.querySelectorAll("path")].map(p => p.getAttribute("d") ?? ""),
          markup: svg.innerHTML
        };
      })
  );

  const structureIcons = iconShapes.filter(icon => icon.label === "Structure");
  const flowIcons = iconShapes.filter(icon => icon.label === "Flow");
  expect(structureIcons).toHaveLength(2);
  expect(flowIcons).toHaveLength(2);
  expect(structureIcons[0].markup).toBe(structureIcons[1].markup);
  expect(flowIcons[0].markup).toBe(flowIcons[1].markup);

  expect(structureIcons[0].rects).toBe(4);
  expect(structureIcons[0].circles).toBe(0);
  expect(structureIcons[0].paths).toHaveLength(0);

  expect(flowIcons[0].rects).toBe(0);
  expect(flowIcons[0].circles).toBe(2);
  expect(flowIcons[0].paths).toHaveLength(1);
  expect(flowIcons[0].paths[0]).toContain("c");
});

test("Journey 1: a pinned-file link arrives in Flow with Structure clickable, regroups the same files with direct wires, and returns cleanly to Flow", async ({ page }) => {
  test.setTimeout(90_000);
  await seed2D(page);

  const cli = "scripts/live-documentation/cli.ts";
  const snapshot = linkCode({
    start: "cards",
    subject: cli,
    held: [cli],
    orderStated: true
  });
  await page.goto(`/?s=${snapshot}`);
  await settled2D(page);

  const structureBtn = page.getByRole("button", { name: "Structure", exact: true });
  const flowBtn = page.getByRole("button", { name: "Flow", exact: true });

  // Arrival on a pinned-file link opens in wired Flow with Structure enabled and clickable.
  await expect(flowBtn).toHaveAttribute("aria-pressed", "true");
  await expect(structureBtn).toHaveAttribute("aria-pressed", "false");
  await expect(structureBtn).not.toHaveAttribute("aria-disabled", "true");
  const flowWireCount = await page.locator("#map-connections .connection-path:not(.bundle-run):not(.self-loop)").count();
  expect(flowWireCount, "pinned-file link arrives with wired connections in Flow").toBeGreaterThan(0);
  const flowCards = await cardIds(page);

  // Repack the same files in folders. The dot counts pairs beyond the pin’s direct wires.
  await structureBtn.click();
  await settled2D(page);

  const showConnectionsBtn = page.getByRole("button", { name: "Show connections", exact: true });
  await expect(structureBtn).toHaveAttribute("aria-pressed", "true");
  await expect(flowBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnectionsBtn).toHaveAttribute("aria-pressed", "false");
  const resting = await directPins(page, cli);
  expect(await cardIds(page), "Structure regroups the shown dependency cards without adding unasked sibling files").toEqual(flowCards);

  const unshownCount = Number(await page.locator("#map-connections").getAttribute("data-unshown-connections"));
  expect(unshownCount, "hidden inter-file connections are counted honestly").toBeGreaterThan(0);
  await expect(showConnectionsBtn).toHaveClass(/has-unshown-connections/);
  await expect(showConnectionsBtn).toHaveAttribute("title", new RegExp(`^${unshownCount} connections? hidden among shown files\\. Show connections`, "u"));
  await expect(flowBtn).not.toHaveClass(/has-unshown-connections/);

  const cliCard = page.locator(`#map-container .node-card[data-id="${cli}"]`);
  await expect(cliCard).toHaveClass(/file-pinned/);
  await expect(cliCard.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  // Neighbour cards pulled in by cli.ts are visibly distinct (not pinned).
  const neighbourId = flowCards.find(id => id !== cli)!;
  const neighbourCard = page.locator(`#map-container .node-card[data-id="${neighbourId}"]`);
  await expect(neighbourCard).not.toHaveClass(/file-pinned/);
  await expect(neighbourCard.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "false");

  // Fit so cards are inside the viewport, then hover cli.ts: on-demand hover wires appear and fade unrelated cards.
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await settled2D(page);
  await cliCard.hover();
  await page.waitForTimeout(150);
  await expect(page.locator("#map-container")).toHaveClass(/flow-hover/);
  const cliHoverWires = await page.locator("#map-connections .connection-path.structure-hover-wire").count();
  expect(cliHoverWires, "hovering the pinned file illuminates its connections on demand").toBeGreaterThan(0);

  // Hovering a pulled-in neighbour connects straight back to cli.ts so the reader sees why it is on screen.
  // Pick a neighbour clear of the floating bottom perspective-controls bar so pointer hover lands directly on the card.
  const clearNeighbourId = await page.evaluate(cliId => {
    const bar = document.querySelector(".perspective-controls")?.getBoundingClientRect();
    const cards = [...document.querySelectorAll<HTMLElement>("#map-container .node-card[data-id]")];
    const hit = cards.find(card => {
      if (card.dataset.id === cliId) return false;
      const r = card.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top >= 8 && (!bar || r.bottom < bar.top - 4);
    });
    return hit?.dataset.id ?? "";
  }, cli);
  expect(clearNeighbourId, "at least one pulled-in neighbour stands clear of the bottom toolbar").not.toBe("");
  const clearNeighbourCard = page.locator(`#map-container .node-card[data-id="${clearNeighbourId}"]`);
  await clearNeighbourCard.hover();
  await page.waitForTimeout(150);
  const neighbourLinks = await page.locator("#map-connections .connection-path.structure-hover-wire").evaluateAll(paths =>
    paths.map(path => ({ source: (path as SVGElement).dataset.sourceId, target: (path as SVGElement).dataset.targetId }))
  );
  expect(neighbourLinks.length, "hovering a neighbour draws its on-demand wire").toBeGreaterThan(0);
  expect(neighbourLinks.some(link => link.source === cli || link.target === cli), "neighbour hover wire reaches the pinned file").toBe(true);

  // Leaving a preview restores only the original stationary pairs. Show all must add exactly the dot’s count.
  await page.mouse.move(10, 10);
  await page.waitForTimeout(150);
  await expect(page.locator("#map-container")).not.toHaveClass(/flow-hover/);
  expect(await directPins(page, cli)).toEqual(resting);
  await showConnectionsBtn.click();
  const all = await pairs(page);
  expect(all.length).toBe(resting.length + unshownCount);
  expect(all.filter(pair => pair.includes(cli))).toEqual(resting);
  await showConnectionsBtn.click();
  expect(await directPins(page, cli)).toEqual(resting);

  // Clicking Flow returns cleanly to the wired Flow view: at overview zoom after Fit, gathered pair wires carry every
  // wire Flow originally drew at reading scale.
  await flowBtn.click();
  await settled2D(page);
  await expect(flowBtn).toHaveAttribute("aria-pressed", "true");
  await expect(structureBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnectionsBtn).toHaveAttribute("aria-pressed", "true");
  await expect(showConnectionsBtn).not.toHaveClass(/has-unshown-connections/);
  const returned = await page.locator("#map-connections .connection-path:not(.bundle-run)").evaluateAll(paths => ({
    wires: paths.length,
    references: paths.reduce((sum, el) => sum + (Number((el as SVGElement).dataset.references) || 1), 0)
  }));
  expect(returned.wires, "returning to Flow draws gathered pair wires among the shown files").toBeGreaterThan(20);
  expect(returned.references, "returning to Flow accounts for every wire Flow originally drew").toBeGreaterThanOrEqual(flowWireCount);

  // Opt-in Quiet Isolate (2D Flow with Show Connections Off): suppresses resting wires with zero card movement, lights dot, and restores cleanly.
  const cardsBeforeQuiet = await cardIds(page);
  await showConnectionsBtn.click();
  await expect(showConnectionsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnectionsBtn).toHaveClass(/has-unshown-connections/);
  await expect(page.locator("#map-connections")).toHaveClass(/quiet-isolate/);
  expect(await cardIds(page)).toEqual(cardsBeforeQuiet);
  await showConnectionsBtn.click();
  await expect(showConnectionsBtn).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#map-connections")).not.toHaveClass(/quiet-isolate/);
});

test("Journey 2: in 2D Structure a folder alone is quiet and file pins keep their direct partners after preview", async ({ page }) => {
  test.setTimeout(90_000);
  await seed2D(page, { directoryLayout: "structure" });

  const clientDir = "packages/explorer/src/client";
  // types.ts has >100 connected files (above HUB_LIMIT = 48), so pinning it in Structure folds distant folders while
  // keeping sibling client cards on screen — exercising BOTH hover wires and folded conduits on demand.
  const hubFile = `${clientDir}/types.ts`;
  await page.goto(`/?view=local&dir=${clientDir}`);
  await settled2D(page);

  const structureBtn = page.getByRole("button", { name: "Structure", exact: true });
  const flowBtn = page.getByRole("button", { name: "Flow", exact: true });
  await expect(structureBtn).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#map-connections .connection-path")).toHaveCount(0);

  // Pin types.ts while in Structure.
  const hubCard = page.locator(`#map-container .node-card[data-id="${hubFile}"]`);
  await hubCard.locator(".local-file-pin").evaluate(button => (button as HTMLButtonElement).click());
  await settled2D(page);

  // A pin holds only its own stationary connections, including the partners represented by folders.
  const showConnectionsBtn = page.getByRole("button", { name: "Show connections", exact: true });
  await expect(structureBtn).toHaveAttribute("aria-pressed", "true");
  await expect(flowBtn).toHaveAttribute("aria-pressed", "false");
  const resting = await directPins(page, hubFile);
  await expect(page.locator(".local-directory-closed.flow-lit").first()).toBeVisible();
  await expect(hubCard).toHaveClass(/file-pinned/);
  await expect(hubCard.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(showConnectionsBtn).toHaveClass(/has-unshown-connections/);
  await expect(flowBtn).not.toHaveClass(/has-unshown-connections/);
  expect(Number(await page.locator("#map-connections").getAttribute("data-unshown-connections"))).toBeGreaterThan(0);

  // Fit and hover types.ts: draws clean on-demand hover wires and lights any closed-folder conduits touching it.
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await settled2D(page);
  await hubCard.hover();
  await page.waitForTimeout(150);

  await expect(page.locator("#map-container")).toHaveClass(/flow-hover/);
  expect(await page.locator("#map-connections .connection-path.structure-hover-wire").count()).toBeGreaterThan(0);
  expect(await page.locator("#map-connections .directory-conduit.conduit-lit").count()).toBeGreaterThan(0);

  // After leaving, only the original pin’s direct connections remain and nothing pulses.
  await page.mouse.move(10, 10);
  await page.waitForTimeout(150);
  expect(await directPins(page, hubFile)).toEqual(resting);
  await expect(page.locator("#map-connections .directory-conduit.conduit-lit")).toHaveCount(0);

  // Each file retains its own partners. A closed-folder preview must not turn off the file wires.
  const partner = `${clientDir}/palette.ts`;
  const pin = page.locator(`.node-card[data-id="${partner}"] .local-file-pin`);
  await pin.evaluate(button => (button as HTMLButtonElement).click());
  await settled2D(page);
  const combined = await directPins(page, hubFile, partner);
  expect(combined.some(pair => !pair.includes(hubFile))).toBe(true);
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await localMapStill(page);
  await page.locator(".local-directory-closed").first().hover();
  await page.mouse.move(10, 10);
  expect(await directPins(page, hubFile, partner)).toEqual(combined);
  await pin.evaluate(button => (button as HTMLButtonElement).click());
  await settled2D(page);
  expect(await directPins(page, hubFile)).toEqual(resting);
});

test("switching a cyclic pinned file into 2D Structure clears the amber 3D cue immediately, and Flow restores it", async ({ page }) => {
  test.setTimeout(90_000);
  await seed2D(page, { ...EVERY_CARD });

  const renderer = "packages/explorer/src/client/views/localView/branch-renderer.ts";
  await page.goto(`/?view=local&node=${renderer}`);
  await localMapStill(page);

  const threeD = page.getByRole("button", { name: "3D", exact: true });
  const structureBtn = page.getByRole("button", { name: "Structure", exact: true });
  const flowBtn = page.getByRole("button", { name: "Flow", exact: true });

  await expect(threeD).toHaveClass(/has-backward-wires/);
  await expect(structureBtn).not.toHaveAttribute("aria-disabled", "true");

  await structureBtn.click();
  await expect(structureBtn).toHaveAttribute("aria-pressed", "true");
  await expect(threeD).not.toHaveClass(/has-backward-wires/);
  await expect(threeD).toHaveAttribute("title", "Local Map in 3D");
  await expect(page.locator("#map-connections")).toHaveAttribute("data-backward-connections", "0");
  await expect(page.locator("#map-connections")).toHaveAttribute("data-folded-cycle-connections", "0");

  await flowBtn.click();
  await localMapStill(page);
  await expect(flowBtn).toHaveAttribute("aria-pressed", "true");
  await expect(threeD).toHaveClass(/has-backward-wires/);
});

test("2D Structure is disabled only while an explicit Path is shown, and re-enables when the path is cleared", async ({ page }) => {
  test.setTimeout(90_000);
  await seed2D(page);

  await page.goto(pathLink("/samples/estate/", "Portal/Services/GatewayClient.cs", "Contracts/IPaymentHub.cs"));
  await page.waitForSelector("#map-container .path-node", { timeout: 25_000 });
  await localMapSettled(page);

  const structureBtn = page.getByRole("button", { name: "Structure", exact: true });
  const flowBtn = page.getByRole("button", { name: "Flow", exact: true });

  await expect(flowBtn).toHaveAttribute("aria-pressed", "true");
  await expect(structureBtn).toHaveAttribute("aria-disabled", "true");
  await expect(structureBtn).toHaveAttribute("title", /path/iu);

  // Clicking the disabled Structure button keeps the Path in Flow.
  await structureBtn.click({ force: true });
  await expect(flowBtn).toHaveAttribute("aria-pressed", "true");
  await expect(structureBtn).toHaveAttribute("aria-disabled", "true");

  // Clearing the path re-enables Structure immediately.
  await page.click("#search-destination-clear");
  await settled2D(page);
  await expect(structureBtn).not.toHaveAttribute("aria-disabled", "true");
});

test("shared pinned-file links preserve the sharing user's Structure or Flow choice without mutating the recipient's saved preference (2026-12-06)", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const cli = "scripts/live-documentation/cli.ts";
  const origin = new URL(baseURL!).origin;

  // 1. Sharing user pins cli.ts, switches to Structure, and copies their URL.
  const sharerCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const sharer = await sharerCtx.newPage();
  await seed2D(sharer);
  await sharer.goto(`/?s=${linkCode({
    start: "cards",
    subject: cli,
    held: [cli],
    orderStated: true
  })}`);
  await settled2D(sharer);
  await sharer.getByRole("button", { name: "Structure", exact: true }).click();
  await settled2D(sharer);
  await expect.poll(() => {
    const code = codeIn(sharer.url());
    return code ? readLink(code).cards : undefined;
  }).toBe("structure");
  const sharedStructureUrl = sharer.url();

  // Switch back to Flow and copy that URL too.
  await sharer.getByRole("button", { name: "Flow", exact: true }).click();
  await settled2D(sharer);
  await expect.poll(() => {
    const code = codeIn(sharer.url());
    return code ? readLink(code).cards : undefined;
  }).toBe("flow");
  const sharedFlowUrl = sharer.url();
  await sharerCtx.close();

  // 2. Recipient whose own saved layout is Flow opens the shared Structure pinned-file link -> opens in Structure, storage untouched.
  const seededFlow = JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0, moveMs: 0, directoryLayout: "flow" } } });
  const recipientFlowCtx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: seededFlow }] }] }
  });
  const recipientFlow = await recipientFlowCtx.newPage();
  await recipientFlow.goto(sharedStructureUrl);
  await settled2D(recipientFlow);
  await expect(recipientFlow.getByRole("button", { name: "Structure", exact: true })).toHaveAttribute("aria-pressed", "true");
  await directPins(recipientFlow, cli);
  expect(await recipientFlow.evaluate(key => localStorage.getItem(key), PERSISTED_UI_KEY)).toBe(seededFlow);

  // 3. Same recipient opens a legacy pinned-file link with no z field -> falls back to their enabled Flow preference.
  const legacyPinnedUrl = `/?s=${linkCode({
    start: "cards",
    subject: cli,
    held: [cli],
    orderStated: true
  })}`;
  await recipientFlow.goto(legacyPinnedUrl);
  await settled2D(recipientFlow);
  await expect(recipientFlow.getByRole("button", { name: "Flow", exact: true })).toHaveAttribute("aria-pressed", "true");
  await recipientFlowCtx.close();

  // 4. Recipient whose default preference is Structure opens the shared Flow pinned-file link -> opens in Flow.
  const recipientStructCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const recipientStruct = await recipientStructCtx.newPage();
  await seed2D(recipientStruct);
  await recipientStruct.goto(sharedFlowUrl);
  await settled2D(recipientStruct);
  await expect(recipientStruct.getByRole("button", { name: "Flow", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(await recipientStruct.locator("#map-connections .connection-path:not(.bundle-run)").count()).toBeGreaterThan(0);
  await recipientStructCtx.close();
});

test("a Structure row pin retains only wires documented for that row, even when other clients are on screen", async ({ page }) => {
  await seed2D(page);
  const folder = "packages/explorer/src/client/";
  const palette = `${folder}palette.ts`;
  await page.goto(`/?s=${linkCode({
    start: "cards", cards: "structure", held: [folder, `${palette}#choosePalette`],
    display: { code: true, tests: false, assets: true, docs: true, unsupported: true }
  })}`);
  await settled2D(page);
  const card = page.locator(`.node-card[data-id="${palette}"]`);
  await expect(card.locator(".symbol-pinned-named")).toHaveAttribute("data-symbol", "choosePalette");
  // dom.ts calls choosePalette. index.ts references activePalette and mix, and the folders hold other clients.
  expect(await directPins(page, palette)).toEqual([[`${folder}dom.ts`, palette]]);
  await expect(page.locator(".directory-conduit")).toHaveCount(0);
  await expect(page.locator(`.node-card[data-id="${folder}index.ts"]`)).not.toHaveClass(/flow-lit/);
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await localMapStill(page);
  await card.hover();
  await expect(page.locator(".directory-conduit.conduit-lit").first()).toBeVisible();
  await page.mouse.move(10, 10);
  expect(await directPins(page, palette)).toEqual([[`${folder}dom.ts`, palette]]);
  await expect(page.locator(".directory-conduit")).toHaveCount(0);
});
