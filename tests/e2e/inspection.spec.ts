import { test, expect, type Page } from "@playwright/test";
import type { Camera } from "three";

import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { observeGraph, renderedNodes } from "./force-graph-observation";
import { arriveAtReadingSize, localMapSettled, panIntoView } from "./still-picture";

const A = "Portal/Services/GatewayClient.cs";
const B = "Portal/Models/PaymentResultModel.cs";
const snapshot = (page: Page) => decompressSnapshot(new URL(page.url()).searchParams.get("s")!);
const card = (page: Page, id: string) => page.locator(`.node-card[data-id="${id}"]`);

/** Wait for entry framing too: the layout's settled flag does not describe the camera's initial approach. */
async function ready(page: Page): Promise<void> {
  await expect(card(page, A)).toBeVisible();
  await localMapSettled(page);
  await page.evaluate(async () => {
    let previous = "", since = performance.now();
    const deadline = since + 5000;
    while (performance.now() < deadline) {
      await new Promise(requestAnimationFrame);
      const rect = document.querySelector(".node-card.local-focus")!.getBoundingClientRect();
      const value = [rect.x, rect.y, rect.width, rect.height].join(",");
      if (value !== previous) { previous = value; since = performance.now(); }
      if (performance.now() - since > 200) return;
    }
    throw new Error("The entry camera did not settle");
  });
}

const geometry = (page: Page) => page.locator("#map-container .node-card").evaluateAll(cards => cards.map(element => {
  const rect = element.getBoundingClientRect();
  return { id: (element as HTMLElement).dataset.id, x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}));

test.use({ viewport: { width: 1600, height: 1000 } });

/** These journeys inspect cards and symbol controls at reading size rather than testing pull-back arrival. */
test.beforeEach(async ({ page }) => { await arriveAtReadingSize(page); });

test("inspection and Back preserve the map; direct pins and shared evidence remain independent", async ({ page, browser }) => {
  await page.goto(`/samples/estate/?view=local&node=${encodeURIComponent(A)}`);
  await ready(page);
  const row = card(page, A).locator('.symbol-row[data-symbol="GetPaymentAsync"]');
  await panIntoView(page, row.locator(".symbol-label-wrapper"));
  const originalMap = await page.locator(".local-placed").elementHandle();
  const before = await geometry(page);

  await row.locator(".local-symbol-more").click();
  await page.getByRole("menuitem", { name: "Inspect GetPaymentAsync", exact: true }).click();
  await expect(page.locator("#detail-panel.visible")).toContainText("GetPaymentAsync");
  await page.locator(`#detail-panel .node-link[data-node-id="${B}"]`).first().click();
  await expect(page.locator("#detail-panel.visible")).toContainText(B);
  expect(snapshot(page)).toMatchObject({
    selectedNodeId: A, pinSet: { entries: [] },
    inspection: { kind: "file", nodeId: B }
  });
  expect(await geometry(page)).toEqual(before);
  expect(await originalMap!.evaluate(element => element === document.querySelector(".local-placed"))).toBe(true);

  await page.goBack();
  await page.goBack();
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
  expect(snapshot(page).inspection).toBeNull();
  expect(await geometry(page)).toEqual(before);
  expect(await originalMap!.evaluate(element => element === document.querySelector(".local-placed"))).toBe(true);

  await row.locator(".local-symbol-pin").click();
  await localMapSettled(page);
  const pinSet = { entries: [{ nodeId: A, symbol: "GetPaymentAsync" }] };
  expect(snapshot(page)).toMatchObject({ selectedNodeId: A, pinSet, inspection: null });
  await card(page, A).locator(".local-file-more").click();
  await page.getByRole("menuitem", { name: "Inspect GatewayClient.cs", exact: true }).click();
  await page.locator(`#detail-panel .node-link[data-node-id="${B}"]`).first().click();
  const inspection = snapshot(page).inspection;
  expect(inspection).toEqual({ kind: "file", nodeId: B, symbol: "PaymentResultModel" });
  const shared = page.url();
  await page.reload();
  await ready(page);
  await expect(page.locator("#detail-panel.visible")).toContainText(B);
  expect(snapshot(page)).toMatchObject({ selectedNodeId: A, pinSet, inspection });

  const recipient = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  try {
    const other = await recipient.newPage();
    await other.goto(shared);
    await expect(other.locator("#detail-panel.visible")).toContainText(B);
    expect(snapshot(other)).toMatchObject({ selectedNodeId: A, pinSet, inspection });
  } finally { await recipient.close(); }

  await page.getByRole("button", { name: "Close details", exact: true }).click();
  expect(snapshot(page).inspection).toBeNull();
  await page.goBack();
  await expect(page.locator("#detail-panel.visible")).toContainText(B);
  expect(snapshot(page)).toMatchObject({ selectedNodeId: A, pinSet, inspection });
  await page.locator("#detail-panel").getByRole("button", { name: "Centre on PaymentResultModel.cs", exact: true }).click();
  await expect(page.locator("#context-name")).toHaveText(B);
  expect(snapshot(page)).toMatchObject({ selectedNodeId: B, pinSet, inspection: null });
});

test("Internals inspection pins its own endpoint; centring an already open directory clears the subject", async ({ page }) => {
  await page.goto(`/samples/estate/?view=local&node=${encodeURIComponent(A)}&dir=Portal%2FServices`);
  await ready(page);
  const internals = card(page, A).locator('.symbol-row[data-symbol="__internals__"]');
  await panIntoView(page, internals.locator(".symbol-label-wrapper"));
  await internals.locator(".symbol-label").click();
  await expect(page.locator("#detail-panel.visible")).toContainText("Internal implementation");
  expect(snapshot(page).inspection).toEqual({ kind: "file", nodeId: A, symbol: "__internals__" });
  await page.getByRole("button", { name: "Pin Internals", exact: true }).click();
  expect(snapshot(page).pinSet.entries).toEqual([{ nodeId: A, symbol: "__internals__" }]);
  await page.reload();
  await expect(page.getByRole("button", { name: "Unpin Internals", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close details", exact: true }).click();
  await localMapSettled(page);
  const directory = page.locator('.local-directory-label[data-directory="Portal/Services"]');
  await panIntoView(page, directory);
  // A directory's evidence is behind its More, as a file's is: its label is the handle that opens and closes it (2026-11-15).
  await directory.getByRole("button", { name: "More actions for Portal/Services", exact: true }).click();
  await page.getByRole("menuitem", { name: "Inspect directory", exact: true }).click();
  expect(snapshot(page)).toMatchObject({ selectedNodeId: A, inspection: { kind: "directory", directory: "Portal/Services" } });
  await page.locator("#detail-panel").getByRole("button", { name: "Centre on directory", exact: true }).click();
  await localMapSettled(page);
  expect(snapshot(page)).toMatchObject({ selectedNodeId: null, inspection: null });
  expect(snapshot(page).pinSet.entries).toEqual([{ nodeId: A, symbol: "__internals__" }]);
  await expect(page.locator(".node-card.selected")).toHaveCount(0);
  await expect(page.locator("#context-name")).toHaveText("Portal/Services");
});

test("keyboard reading keeps focus through links and an Inspect–Back–Forward–Close journey", async ({ page }) => {
  await page.goto(`/samples/estate/?view=local&node=${encodeURIComponent(A)}`);
  await ready(page);
  // A name reads its card since 2026-11-05; the evidence reader opens from More, which then owns the focus return.
  const opener = card(page, A).locator(".local-file-more");
  await opener.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Inspect GatewayClient.cs", exact: true }).press("Enter");
  const link = page.locator(`#detail-panel .node-link[data-node-id="${B}"]`).first();
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#detail-panel.visible")).toContainText(B);
  expect(await page.locator("#detail-panel").evaluate(panel => panel.contains(document.activeElement))).toBe(true);
  await page.goBack();
  await page.goBack();
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
  await expect(opener).toBeFocused();
  await page.goForward();
  await expect(page.locator("#detail-panel.visible")).toContainText(A);
  await page.getByRole("button", { name: "Close details", exact: true }).click();
  await expect(opener).toBeFocused();
});

test("at a wide window the reading dialog carries a Back and a Forward a person can press after following a link in it", async ({ page }) => {
  // The first-visit review of 2026-11-12, finding 10: at 1440 by 900 a newcomer followed a dependency inside the reader
  // and could not return, the app's Back standing under the dialog's backdrop. The dialog is modal at every size, so it
  // carries its own Back and Forward, as the full reader of a narrow screen does (2026-10-20).
  await page.setViewportSize({ width: 1440, height: 900 });
  const from = "packages/explorer/src/client/detailPanel.ts", to = "packages/explorer/src/client/dom.ts";
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", selectedNodeId: from, inspection: { kind: "file", nodeId: from, presentation: "reading" } })}`);
  const reader = page.locator("#detail-panel.reading-dialog.visible");
  await expect(reader.locator("#detail-title")).toHaveText("detailPanel.ts");
  await reader.locator(`.node-link[data-node-id="${to}"]`).first().click();
  await expect(reader.locator("#detail-title")).toHaveText("dom.ts");
  // A control the pointer can reach: shown, enabled, outside anything inert, and the topmost element at its middle.
  const pressable = (name: string) => page.evaluate(name => {
    for (const button of document.querySelectorAll<HTMLButtonElement>("button")) {
      if (button.getAttribute("aria-label") !== name || button.disabled || button.closest("[inert]") || !button.getClientRects().length) continue;
      const box = button.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
      const hit = document.elementFromPoint(x, y);
      if (hit && button.contains(hit)) return { x, y };
    }
    return null;
  }, name);
  const back = await pressable("Back");
  expect(back, "a Back the pointer can press").not.toBeNull();
  await page.mouse.click(back!.x, back!.y);
  await expect(reader.locator("#detail-title")).toHaveText("detailPanel.ts");
  const forward = await pressable("Forward");
  expect(forward, "a Forward the pointer can press").not.toBeNull();
  await page.mouse.click(forward!.x, forward!.y);
  await expect(reader.locator("#detail-title")).toHaveText("dom.ts");
  // Both stay inside the dialog's own focus loop, where the keyboard reaches them.
  await expect(reader.getByRole("button", { name: "Back", exact: true })).toBeEnabled();
});

test("the reader lists each dependency once, although a symbol's signature names it again", async ({ page }) => {
  // dom.ts imports two types from types.ts, which its doc's Dependencies lists once each, and setActiveView's parameters
  // name both again under the symbol: the reader drew each twice, identically (the first-visit review, 2026-11-12).
  const source = "packages/explorer/src/client/dom.ts";
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", selectedNodeId: source, inspection: { kind: "file", nodeId: source } })}`);
  const rows = page.locator('#detail-body [data-reader-section="dependencies"] .dep-item');
  await expect(rows.first()).toBeVisible();
  const texts = (await rows.allInnerTexts()).map(text => text.replace(/\s+/gu, " ").trim());
  expect(texts.length, JSON.stringify(texts)).toBe(new Set(texts).size);
  expect(texts.filter(text => text === "packages/explorer/src/client/types.ts ViewName")).toHaveLength(1);
  expect(texts.filter(text => text === "packages/explorer/src/client/types.ts LocalMapPerspective")).toHaveLength(1);
});

test("a real bundled section link uses its canonical punctuation-bearing anchor through reload and Back", async ({ page }) => {
  const source = ".mdmd/layer-3/membrane-map.mdmd.md";
  const targetDoc = ".mdmd/layer-3/architectural-decisions.mdmd.md";
  const symbol = "The Local Map's Many-File Layout: Ordered, Threaded, Honest About Cycles (Recorded 2026-10-05) (heading)";
  const fragment = "the-local-maps-many-file-layout-ordered-threaded-honest-about-cycles-recorded-2026-10-05";
  await page.goto(`/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT, view: "map", selectedNodeId: source,
    inspection: { kind: "file", nodeId: source }
  })}`);
  await page.locator(`#detail-body a.node-link[data-node-id="${targetDoc}"][data-symbol="${symbol}"]`).first().click();
  const target = { kind: "file", nodeId: targetDoc, symbol };
  expect(snapshot(page)).toMatchObject({ selectedNodeId: source, inspection: target, pinSet: { entries: [] } });
  const heading = page.locator(`#detail-body #${fragment}`);
  await expect(heading).toContainText("The Local Map's Many-File Layout");
  const atSection = async () => Math.abs((await heading.boundingBox())!.y - (await page.locator("#detail-body").boundingBox())!.y);
  await expect.poll(atSection).toBeLessThan(2);
  await expect(heading).toBeInViewport({ ratio: 1 });
  await page.reload();
  await expect(heading).toBeVisible();
  await expect.poll(atSection).toBeLessThan(2);
  await expect(heading).toBeInViewport({ ratio: 1 });
  expect(snapshot(page).inspection).toEqual(target);
  await page.goBack();
  await expect(page.locator("#detail-panel.visible")).toContainText(source);
  expect(snapshot(page).selectedNodeId).toBe(source);
});

test("a file's evidence reads Description, then its facts, and a jump list at its top reaches each section", async ({ page }) => {
  const source = "packages/generator/src/generator.ts";
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", selectedNodeId: source, inspection: { kind: "file", nodeId: source } })}`);
  const body = page.locator("#detail-body");
  const description = body.locator("h3#description");
  const symbols = body.locator('[data-reader-section="symbols"]');
  const dependencies = body.locator('[data-reader-section="dependencies"]');
  const dependents = body.locator('[data-reader-section="dependents"]');
  const citedBy = body.locator('[data-reader-section="cited-by"]');
  await expect(description).toBeVisible();
  await expect(dependents).toBeAttached();
  const top = async (locator: typeof description) => (await locator.boundingBox())!.y;
  expect(await top(description), "Description stands above Public Symbols").toBeLessThan(await top(symbols));
  expect(await top(symbols), "Public Symbols stands above Dependencies").toBeLessThan(await top(dependencies));
  expect(await top(dependencies), "Dependencies stands above Dependents").toBeLessThan(await top(dependents));
  if (await citedBy.count()) expect(await top(dependents), "Dependents stands above Cited By").toBeLessThan(await top(citedBy));

  // The jump list names the sections shown, in the order shown, by their own names
  const jumps = body.locator(".reader-jumps .reader-jump");
  const named = await body.locator("[data-reader-section]").evaluateAll(sections => sections.map(section =>
    section.querySelector(":scope > :is(h1, h2, h3, h4, h5, h6, .detail-label)")?.textContent?.trim()));
  await expect(jumps).toHaveText(named as string[]);
  expect(named[0]).toBe("Description");
  expect(named).toContain("Public Symbols");
  expect(named).toContain("Dependencies");
  expect(named).toContain("Dependents");
  expect(named.at(-1)).toBe("Cited By");
  expect(await top(body.locator(".reader-jumps")), "the jump list stands at the top").toBeLessThan(await top(body.locator(".archetype-row")));

  // The Dependents jump link scrolls the reader, and only the reader, to the Dependents section and focuses its label
  const dependentsLabel = dependents.locator(":scope > .detail-label");
  const pageScroll = await page.evaluate(() => [window.scrollX, window.scrollY, document.documentElement.scrollTop]);
  expect(await dependentsLabel.evaluate(label => { const box = label.getBoundingClientRect(), panel = document.querySelector("#detail-body")!.getBoundingClientRect(); return box.top >= panel.top && box.bottom <= panel.bottom; }),
    "Dependents starts out of the panel's view").toBe(false);
  await jumps.filter({ hasText: /^Dependents$/u }).click();
  const atDependents = async () => Math.abs(await top(dependents) - (await body.boundingBox())!.y);
  await expect.poll(atDependents).toBeLessThan(2);
  await expect(dependentsLabel).toBeInViewport({ ratio: 1 });
  await expect(dependentsLabel).toBeFocused();
  expect(await page.evaluate(() => [window.scrollX, window.scrollY, document.documentElement.scrollTop])).toEqual(pageScroll);
  await jumps.filter({ hasText: /^Public Symbols$/u }).click();
  await expect.poll(async () => Math.abs(await top(symbols) - (await body.boundingBox())!.y)).toBeLessThan(2);
  await expect(symbols.locator(":scope > .detail-label")).toBeInViewport({ ratio: 1 });
});

test("a bundled document reads like a file's description prose: their text size and colour, and no link in the browser's own colour", async ({ page }) => {
  const source = "packages/explorer/src/client/palette.ts";
  const visualFoundations = ".mdmd/layer-2/design-system/visual-foundations.mdmd.md";
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "sources", inspection: { kind: "file", nodeId: source } })}`);
  const prose = (selector: string) => page.locator(selector).first().evaluate(element => {
    const style = getComputedStyle(element);
    return { fontSize: style.fontSize, color: style.color, lineHeight: style.lineHeight };
  });
  const authored = await prose("#detail-body .doc-authored p");
  await page.locator(`#detail-body a.node-link[data-node-id="${visualFoundations}"]`).first().click();
  await expect(page.locator("#detail-title")).toHaveText("visual-foundations.mdmd.md");
  expect(await prose("#detail-body .doc-authored p"), "a scanned document's paragraphs match description prose").toEqual(authored);
  // Before 2026-10-21 a bundled document matched no rule: 16 px text and links in the browser's rgb(0, 0, 238) on the dark panel.
  // The decisions log carries links of every kind the reader draws.
  const decisions = ".mdmd/layer-3/architectural-decisions.mdmd.md";
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "sources", inspection: { kind: "bundled-doc", path: decisions } })}`);
  await expect(page.locator("#detail-title")).toHaveText("architectural-decisions.mdmd.md");
  expect(await prose("#detail-body p"), "a bundled document's paragraphs match description prose").toEqual(authored);
  const links = await page.locator("#detail-body a").evaluateAll(anchors => {
    const bare = document.createElement("a");
    bare.href = "#";
    document.body.append(bare);
    const browserColour = getComputedStyle(bare).color;
    bare.remove();
    return { browserColour, colours: anchors.map(anchor => getComputedStyle(anchor).color) };
  });
  expect(links.colours.length).toBeGreaterThan(10);
  expect(links.colours.filter(colour => colour === links.browserColour)).toEqual([]);
});

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`full reader at ${viewport.width}×${viewport.height} keeps keyboard focus and its own history controls`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(`/samples/estate/?s=${compressSnapshot({
      ...DEFAULT_SNAPSHOT, view: "map", selectedNodeId: A,
      inspection: { kind: "file", nodeId: A }
    })}`);
    const reader = page.locator("#detail-panel");
    await expect(reader).toHaveAttribute("aria-modal", "true");
    await expect.poll(() => reader.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
    await expect(page.locator("#view-map")).toHaveAttribute("inert", "");
    await expect(page.getByRole("button", { name: "Close details", exact: true })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    expect(await reader.evaluate(element => element.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Tab");
    expect(await reader.evaluate(element => element.contains(document.activeElement))).toBe(true);
    await reader.locator(`.node-link[data-node-id="${B}"]`).first().click();
    await expect(reader).toContainText(B);
    await reader.locator("#reader-back").click();
    await expect(reader).toContainText(A);
    await expect(reader.locator("#reader-forward")).toBeEnabled();
    await page.keyboard.press("Escape");
    await expect(reader).not.toHaveClass(/visible/u);
    expect(snapshot(page).inspection).toBeNull();
    await expect(page.locator("#view-map")).not.toHaveAttribute("inert", "");
    await expect(page.locator("#view-graph")).toHaveAttribute("inert", "");
    expect(await page.evaluate(() => !!document.activeElement?.getClientRects().length)).toBe(true);
    expect(await page.evaluate(() => document.activeElement?.matches("input, textarea")),
      "with no opener, focus returns to the map, not a field that raises a phone's keyboard").toBe(false);
  });
}

test("a Pin pressed twice leaves the map as it was, and closing the reader finds its rebuilt opener", async ({ page }) => {
  await page.goto(`/samples/estate/?view=local&node=${encodeURIComponent(A)}`);
  await ready(page);
  const pin = () => card(page, A).locator(".local-file-pin");
  await pin().click();
  await localMapSettled(page);
  expect(snapshot(page)).toMatchObject({ selectedNodeId: A, pinSet: { entries: [{ nodeId: A, symbol: "*" }] } });
  await expect(pin()).toHaveAttribute("aria-pressed", "true");
  await pin().click();
  await localMapSettled(page);
  expect(snapshot(page), "Unpin undoes the Pin; it is not the card's close").toMatchObject({ selectedNodeId: A, pinSet: { entries: [] } });
  await expect(card(page, A)).toBeVisible();
  await expect(pin()).toHaveAttribute("aria-pressed", "false");

  // The reader's own Pin and Unpin re-render every card, the opener among them.
  const opener = card(page, A).locator(".local-file-more");
  await opener.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Inspect GatewayClient.cs", exact: true }).press("Enter");
  await page.locator("#detail-panel").getByRole("button", { name: "Pin file", exact: true }).click();
  await page.locator("#detail-panel").getByRole("button", { name: "Unpin file", exact: true }).click();
  expect(snapshot(page)).toMatchObject({ selectedNodeId: A, pinSet: { entries: [] } });
  await page.getByRole("button", { name: "Close details", exact: true }).click();
  await expect(card(page, A).locator(".local-file-more")).toBeFocused();
});

test("one Escape closes only the topmost surface: the search field, then the reader, then the World Map's help", async ({ page }) => {
  await page.goto(`/samples/estate/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "world", inspection: { kind: "file", nodeId: A } })}`);
  await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
  const reader = page.locator("#detail-panel");
  await expect(reader).toHaveClass(/visible/u);
  const search = page.locator("#search-subject");
  await search.focus();
  await page.keyboard.press("Escape");
  await expect(search).not.toBeFocused();
  await expect(reader, "the search field's Escape is the field's alone").toHaveClass(/visible/u);
  const help = page.locator("#view-world .world-help");
  // The map's letters are the board's alone (2026-11-18): the board takes the keyboard before its "?".
  await page.locator("#view-world .world").focus();
  await page.keyboard.press("?");
  await expect(help).toHaveClass(/\bon\b/u);
  await page.keyboard.press("Escape");
  await expect(reader).not.toHaveClass(/visible/u);
  await expect(help, "the reader's Escape is not also the map's").toHaveClass(/\bon\b/u);
  await page.keyboard.press("Escape");
  await expect(help).not.toHaveClass(/\bon\b/u);
});

test("keys typed in the full-screen reader do not reach the World Map behind it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/samples/estate/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "world", inspection: { kind: "file", nodeId: A } })}`);
  await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
  await expect(page.locator("#detail-panel")).toHaveAttribute("aria-modal", "true");
  const world = page.locator("#view-world .world");
  const theme = await world.getAttribute("data-theme");
  await page.keyboard.press("d");
  await page.keyboard.press("?");
  expect(await world.getAttribute("data-theme")).toBe(theme);
  await expect(page.locator("#view-world .world-help")).not.toHaveClass(/\bon\b/u);
});

test("3D Pin keeps the camera, inspection preserves its bearing and stays clear of the reader, and both keep the subject", async ({ page }) => {
  await observeGraph(page);
  // At 0-hop 3D Flow (the shipped behavior since eef8bb70e retired the Hops selector), Gateway/Controllers/PaymentsController.cs
  // stands as a loose neighbor sphere beside GatewayClient.cs while Portal/Models stands in a 2-file directory shell.
  const neighbor3D = "Gateway/Controllers/PaymentsController.cs";
  await page.goto(`/samples/estate/?view=local&mode=3d&node=${encodeURIComponent(A)}`);
  // The picture enters over the tuning's frames and then settles (discovery, 2026-10-31): longer than a default wait.
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  await page.waitForTimeout(900);
  const point = (await renderedNodes(page)).find(node => node.id === neighbor3D)!;
  const camera = () => page.evaluate(() => {
    const observed = (window as unknown as { renderedGraph: { camera: Camera } }).renderedGraph.camera;
    return { position: observed.position.toArray(), matrix: [...observed.matrixWorld.elements] };
  });
  const beforePin = await camera();
  await page.mouse.move(point.x, point.y);
  await page.getByRole("button", { name: "Pin PaymentsController.cs", exact: true }).click();
  expect(snapshot(page)).toMatchObject({
    selectedNodeId: A, pinSet: { entries: [{ nodeId: neighbor3D, symbol: "*" }] }, inspection: null
  });
  expect(await camera(), "Pin does not steer the camera").toEqual(beforePin);
  const before = await camera();
  await page.locator(".force-graph-actions").getByRole("button", { name: "More actions for PaymentsController.cs", exact: true }).click();
  await page.getByRole("menuitem", { name: "Inspect PaymentsController.cs", exact: true }).click();
  await expect(page.locator("#detail-panel.visible")).toContainText(neighbor3D);
  expect(snapshot(page).selectedNodeId).toBe(A);
  const canvas = (await page.locator("#graph-svg").boundingBox())!;
  const readerLeft = await page.locator("#detail-panel").evaluate(element => {
    const panel = element as HTMLElement;
    return (panel.offsetParent ?? document.body).getBoundingClientRect().left + panel.offsetLeft;
  });
  await expect.poll(async () => {
    const target = (await renderedNodes(page)).find(node => node.id === neighbor3D)!;
    return target.x - target.screenRadius >= canvas.x && target.x + target.screenRadius <= readerLeft;
  }, { message: "the inspected sphere remains in the space beside the reader" }).toBe(true);
  const after = await camera();
  for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) expect(after.matrix[i], "framing preserves the viewing direction").toBeCloseTo(before.matrix[i], 7);
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(card(page, A)).toBeVisible();
  await expect(page.locator("#detail-panel.visible")).toContainText(neighbor3D);
  expect(snapshot(page)).toMatchObject({
    selectedNodeId: A, perspective: "2d", inspection: { kind: "file", nodeId: neighbor3D },
    pinSet: { entries: [{ nodeId: neighbor3D, symbol: "*" }] }
  });
});

test("2D reader drawer reveals a covered subject card without chrome collisions at 1280x800 and 900x700, and mobile keeps toolbar inside frame", async ({ page }) => {
  test.setTimeout(60_000);
  const service = "PaymentService/PaymentService.cs";
  // 1. At 1280x800, PaymentService.cs stands near the right edge of its 2D frame; opening the reader drawer pans it clear
  //    of the drawer and lifts #controls / .pin-tray cleanly above the bottom toolbar.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/samples/estate/?view=local&node=${encodeURIComponent(service)}`);
  await expect(card(page, service)).toBeVisible();
  await localMapSettled(page);
  await page.waitForTimeout(300);
  await card(page, service).locator(".local-file-more").click();
  await page.getByRole("menuitem", { name: "Inspect PaymentService.cs", exact: true }).click();
  await expect(page.locator("#detail-panel.visible")).toContainText(service);
  await page.waitForTimeout(550);

  const layout1280 = await page.evaluate(id => {
    const box = (sel: string) => {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    const panel = document.getElementById("detail-panel")!;
    const readerLeft = (panel.offsetParent ?? document.body).getBoundingClientRect().left + panel.offsetLeft;
    return {
      readerLeft,
      card: box(`.node-card[data-id="${id}"]`),
      controls: box("#controls"),
      toolbar: box(".perspective-controls"),
      pins: box(".pin-tray")
    };
  }, service);
  expect(layout1280.card!.right, "inspected card clears the open reader drawer").toBeLessThanOrEqual(layout1280.readerLeft + 1);
  expect(layout1280.controls!.bottom, "#controls sits clear above .perspective-controls").toBeLessThanOrEqual(layout1280.toolbar!.top);
  expect(layout1280.pins!.bottom, ".pin-tray sits clear above .perspective-controls").toBeLessThanOrEqual(layout1280.toolbar!.top);

  // 2. At 900x700 with drawer open, wrapped toolbar groups drop left divider pipes and clear #controls / .pin-tray.
  await page.setViewportSize({ width: 900, height: 700 });
  await page.waitForTimeout(200);
  const layout900 = await page.evaluate(() => {
    const controls = document.getElementById("controls")!.getBoundingClientRect();
    const toolbar = document.querySelector<HTMLElement>(".perspective-controls")!.getBoundingClientRect();
    const pins = document.querySelector<HTMLElement>(".pin-tray")!.getBoundingClientRect();
    const leftBorders = [...document.querySelectorAll<HTMLElement>(".perspective-controls .perspective-group")]
      .map(el => parseFloat(getComputedStyle(el).borderLeftWidth));
    return { controlsBottom: controls.bottom, pinsBottom: pins.bottom, toolbarTop: toolbar.top, leftBorders };
  });
  expect(layout900.controlsBottom, "#controls clears wrapped toolbar at 900x700").toBeLessThanOrEqual(layout900.toolbarTop);
  expect(layout900.pinsBottom, ".pin-tray clears wrapped toolbar at 900x700").toBeLessThanOrEqual(layout900.toolbarTop);
  expect(layout900.leftBorders.every(w => w === 0), "wrapped toolbar groups draw no orphaned divider pipes").toBe(true);

  // 3. At mobile 390x844, the bottom toolbar fits inside #main with zero horizontal clip and hides Ctrl+P.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/samples/estate/?view=local&node=${encodeURIComponent(service)}`);
  await expect(card(page, service)).toBeVisible();
  await localMapSettled(page);
  const mobile = await page.evaluate(() => {
    const main = document.getElementById("main")!.getBoundingClientRect();
    const toolbar = document.querySelector<HTMLElement>(".perspective-controls")!.getBoundingClientRect();
    const shortcut = document.querySelector<HTMLElement>(".search-shortcut");
    return {
      mainLeft: main.left,
      mainRight: main.right,
      toolbarLeft: toolbar.left,
      toolbarRight: toolbar.right,
      toolbarHeight: toolbar.height,
      shortcutDisplay: shortcut ? getComputedStyle(shortcut).display : "none"
    };
  });
  expect(mobile.toolbarLeft, "mobile toolbar left clears #main").toBeGreaterThanOrEqual(mobile.mainLeft);
  expect(mobile.toolbarRight, "mobile toolbar right clears #main").toBeLessThanOrEqual(mobile.mainRight + 0.5);
  expect(mobile.toolbarHeight, "mobile toolbar fits on one clean row without wrapping").toBeLessThanOrEqual(46);
  expect(mobile.shortcutDisplay, "Ctrl+P shortcut badge is hidden on mobile widths").toBe("none");
});
