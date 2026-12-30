/** A colleague can check the same reference on either map, share it, and carry on exploring. */
import { expect, test, type Page } from "@playwright/test";

import { observeGraph, renderedLinks, renderedNodes } from "./force-graph-observation";
import { commitsOf } from "./history-fixture";
import { linkCode, linkOf, pathLink, rowAddress } from "./link-state";
import { roomReady } from "./plan-zoom";
import { goToWorldMap } from "./shell-nav";
import { localMapStill } from "./still-picture";

const estate = "/samples/estate/";
const gateway = "Gateway/Web.config";
const hub = "Hub/App.config";
const address = "net.tcp://hub.onprem.example:8731/PaymentHub";
const crossing = `gateway>hub:${address}:configuration`;
const controller = "Gateway/Controllers/PaymentsController.cs";
const request = "Contracts/PaymentRequest.cs";
const contracts = "gateway>contracts::source";
const wires = (page: Page) => page.locator("#map-connections .connection-path");
const panel = (page: Page) => page.locator("#view-world .world-evidence");

async function follow(page: Page, wire: string, reference: RegExp): Promise<void> {
  await page.goto(estate);
  await page.waitForFunction(() => window.__worldMap?.ready);
  await page.evaluate(id => window.__worldMap!.pin("road", id), wire);
  await panel(page).getByRole("button", { name: reference }).click();
  await expect(page.locator("#view-map.active.has-path")).toBeVisible();
  await localMapStill(page);
}

async function checkWire(page: Page, from: string, to: string): Promise<void> {
  await expect(wires(page)).toHaveCount(1);
  await expect(wires(page)).toHaveAttribute("data-source-symbol", from);
  await expect(wires(page)).toHaveAttribute("data-target-symbol", to);
}

test("a configuration reference opens just its two files, can expand beyond them and survives Back", async ({ page }) => {
  await follow(page, crossing, /Show Web\.config .*App\.config/u);
  await expect(page.locator("#pathfind-status")).toHaveText("From configuration");
  await checkWire(page, "PaymentHub", address);
  const cards = page.locator("#map-container .node-card");
  await expect(cards).toHaveCount(2);
  const snapshot = linkOf(page);
  expect(snapshot.to).toEqual(rowAddress(hub, address));
  expect(snapshot.via).toBeTruthy();
  await cards.locator("[data-outside]").first().click();
  await expect(page.locator("#view-map")).not.toHaveClass(/has-path/u);
  await expect.poll(() => cards.count()).toBeGreaterThan(2);
  expect(linkOf(page).via).toBeUndefined();
  await page.goBack();
  await expect(page.locator("#view-map")).toHaveClass(/has-path/u);
  await checkWire(page, "PaymentHub", address);
  await page.goBack();
  await expect(panel(page)).toHaveAttribute("data-pin", "road:" + crossing);
  await expect(panel(page)).toBeVisible();
});

test("the payment listener is named by Production alone, including after sharing and on return to the board", async ({ page, browser }) => {
  const payment = "PaymentService/App.config";
  const service = "net.tcp://payments.onprem.example:8732/PaymentService";
  const production = "PaymentService.Consumer.Production";
  const staging = "PaymentService.Consumer.Staging";
  const wire = `hub>payments:${service}:configuration`;
  await follow(page, wire, /Show App\.config .*PaymentService\.Consumer\.Production .*App\.config/u);
  await checkWire(page, production, service);
  expect(linkOf(page).pins).toEqual([rowAddress(hub, production)]);
  const colleague = await browser.newPage();
  try {
    await colleague.goto(page.url());
    await checkWire(colleague, production, service);
    await goToWorldMap(colleague);
    await expect(panel(colleague)).toHaveAttribute("data-pin", "road:" + wire);
    await expect(panel(colleague)).toContainText(production);
    await expect(panel(colleague).locator('[data-open-reference][aria-current="true"]'))
      .toHaveAccessibleName(`Show App.config · ${production} → App.config · ${service} in Local Map`);
  } finally {
    await colleague.close();
  }
  await page.goto(pathLink(estate, hub, rowAddress(payment, service), { held: [rowAddress(hub, staging)] }));
  await expect(page.locator("#pathfind-status")).toHaveText("File path only · Start row unconfirmed");
  await expect(page.locator("#pathfind-path")).not.toContainText(staging);
  await checkWire(page, production, service);
});

const lookup = { file: "Portal/Controllers/PaymentsController.cs", row: "Get" };
const enabled = { file: "Portal/App_Code/Globals.cs", row: "PaymentsEnabled" };
for (const [start, end, unproved] of [[lookup, enabled, "Start"], [enabled, lookup, "End"]] as const) {
  test(`a shared question from ${start.row} to ${end.row} keeps Get in sight beside the wire from Post`, async ({ page }) => {
    await page.goto(pathLink(estate, start.file, rowAddress(end.file, end.row), { held: [rowAddress(start.file, start.row)] }));
    await expect(page.locator("#pathfind-status")).toHaveText(`File path only · ${unproved} row unconfirmed`);
    await expect(page.locator("#pathfind-path")).not.toContainText("Get");
    await checkWire(page, "Post", "PaymentsEnabled");
    await localMapStill(page);
    const cards = page.locator("#map-container .node-card");
    for (const symbol of ["Get", "Post", "PaymentsEnabled"]) {
      await expect(cards.locator(`.symbol-row[data-symbol="${symbol}"] .symbol-label-text`)).toBeInViewport({ ratio: 1 });
    }
    // Beside them stands only the third name of a file that has three. The other file counts the four it does not say.
    expect((await cards.locator(".symbol-row:visible").evaluateAll(rows => rows.map(row => (row as HTMLElement).dataset.symbol))).sort())
      .toEqual(["Get", "PaymentsController", "PaymentsEnabled", "Post"]);
    await expect(cards.locator(".thing-more")).toHaveText(["+4 symbols"]);
    expect(linkOf(page).pins).toEqual([rowAddress(start.file, start.row)]);
  });
}

test("two unconfirmed rows remain visible without creating or suppressing a reference", async ({ page }) => {
  await page.goto(pathLink(estate, lookup.file, rowAddress(enabled.file, "PaymentsEnabledKey"), { held: [rowAddress(lookup.file, lookup.row)] }));
  await expect(page.locator("#pathfind-status")).toHaveText("File path only · The scan can’t confirm this pair of rows");
  await expect(page.locator("#pathfind-path")).not.toContainText(/Get|PaymentsEnabledKey/u);
  await localMapStill(page);
  const pairs = await wires(page).evaluateAll(lines => lines.map(line =>
    [line.getAttribute("data-source-symbol"), line.getAttribute("data-target-symbol")]));
  expect(pairs.sort()).toEqual([["", "Globals"], ["Post", "PaymentsEnabled"]]);
  for (const name of ["Get", "PaymentsEnabledKey"]) {
    await expect(page.locator(`#map-container .symbol-row[data-symbol="${name}"] .symbol-label-text`)).toBeInViewport({ ratio: 1 });
  }
});

test("a reader can compare both client addresses and follow only the one this scan serves", async ({ page }) => {
  const live = "net.tcp://payments.onprem.example:8732/PaymentService";
  const other = "net.tcp://payments-staging.onprem.example:8732/PaymentService";
  const staging = "PaymentService.Consumer.Staging";
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(pathLink(estate, hub, "PaymentService/App.config", { read: rowAddress(hub, staging) }));
  const panel = page.locator("#detail-panel.visible");
  const selected = panel.locator(`[data-reader-symbol="${staging}"].is-inspected`);
  const production = panel.locator('[data-reader-symbol="PaymentService.Consumer.Production"] .reader-symbol-body a');
  await expect(selected.locator(".reader-symbol-body code")).toHaveText(other);
  await expect(selected).toContainText("No match in this scan");
  await expect(selected.locator(".reader-symbol-body a")).toHaveCount(0);
  await expect(production).toHaveText(live);
  for (const item of [production, selected.locator(".reader-symbol-body")]) {
    await expect(item).toBeInViewport({ ratio: 1 });
  }
  await production.click();
  await expect(panel.locator(".is-inspected")).toContainText(live);
  expect(linkOf(page).readTarget).toBe(rowAddress("PaymentService/App.config", live));
  await page.goBack();
  await expect(selected).toContainText(other);
});

test("the parameter and the import share a 3D line and remain distinct on a colleague's 2D map", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await follow(page, contracts, /PaymentsController\.cs .*parameter request .*PaymentRequest\.cs/u);
  await checkWire(page, "Post", "PaymentRequest");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator("#view-graph.active")).toBeVisible();
  await page.locator("#share-view-btn").click();
  const link = await page.locator('.share-popover [data-section="share-link"] input').inputValue();
  const colleague = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await observeGraph(colleague);
    await colleague.goto(link);
    await expect(colleague.locator("#view-graph.active canvas").first()).toBeVisible();
    await expect(colleague.locator("#pathfind-status")).toHaveText("Parameter · request");
    const ends = [controller, request];
    await expect.poll(async () => (await renderedLinks(colleague))
      .filter(l => ends.includes(l.source) && ends.includes(l.target) && l.visible)
      .map(l => l.count)).toEqual([2]);
    const rect = (await colleague.locator("#graph-svg").boundingBox())!;
    await expect.poll(async () => (await renderedNodes(colleague)).filter(n => ends.includes(n.id)
      && n.x > rect.x && n.x < rect.x + rect.width && n.y > rect.y && n.y < rect.y + rect.height).length).toBe(2);
    await colleague.getByRole("button", { name: "2D", exact: true }).click();
    await checkWire(colleague, "Post", "PaymentRequest");
    await goToWorldMap(colleague);
    await expect(panel(colleague)).toHaveAttribute("data-pin", "road:" + contracts);
    const marked = panel(colleague).locator('[data-open-reference][aria-current="true"]');
    await expect(marked).toHaveAccessibleName(/parameter request/u);
    await expect(marked).toBeInViewport({ ratio: 1 });
    await panel(colleague).getByRole("button", { name: /PaymentsController\.cs .*import .*PaymentRequest\.cs/u }).click();
    await expect(colleague.locator("#pathfind-status")).toContainText("Import");
    await checkWire(colleague, "", "PaymentRequest");
    await colleague.locator("#search-destination-clear").click();
    await expect(colleague.locator("#view-map")).not.toHaveClass(/has-path/u);
    await expect.poll(() => wires(colleague).count()).toBeGreaterThan(1);
  } finally {
    await colleague.close();
  }
});

test("the return control clears the address and follows the step on a narrow shared view", async ({ page, browser }) => {
  await follow(page, crossing, /Show Web\.config .*App\.config/u);
  await page.locator("#share-view-btn").click();
  test.setTimeout(90_000);
  const code = await page.locator('.share-popover [data-section="view-code"] input').inputValue();
  const colleague = await browser.newPage({ viewport: { width: 320, height: 800 }, hasTouch: true });
  try {
    await colleague.goto(estate);
    await colleague.locator("#share-view-btn").click();
    await colleague.locator('.share-popover [data-section="open-shared"] input').fill(code);
    await colleague.locator(".share-popover .share-popover-section--open button[type='submit']").click();
    await checkWire(colleague, "PaymentHub", address);
    await localMapStill(colleague);
    const control = (partner: string) => colleague.locator(`.map-exit-portal[data-partner-id="${partner}"]`);
    await control(hub).tap();
    await expect(colleague.locator(".pathfind-step-counter")).toHaveText("2 / 2");
    await localMapStill(colleague);
    const label = colleague.locator(".symbol-doorway .symbol-label-text").filter({ hasText: address });
    await expect(label).toBeInViewport({ ratio: 1 });
    const box = (await label.boundingBox())!;
    const back = (await control(gateway).boundingBox())!;
    expect(back.y + back.height <= box.y || back.y >= box.y + box.height).toBe(true);
    // A different browser gets the selected step in the camera and the strip, without a new pin.
    await page.setViewportSize({ width: 320, height: 800 });
    await observeGraph(page);
    await page.goto(colleague.url());
    await localMapStill(page);
    const strip = page.locator(".pathfind-path-hop.is-active-hop");
    await expect(strip).toContainText(address);
    await expect(strip).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".symbol-doorway .symbol-label-text").filter({ hasText: address })).toBeInViewport({ ratio: 1 });
    expect(linkOf(page).pins).toEqual([rowAddress(gateway, "PaymentHub")]);
    // The arriving camera centres App.config. The other file is still in frame, near the left edge. Whoever has read for
    // a moment finds the room made ready behind the map, and its files stand a little otherwise than after a quick press:
    // there the start of the path had no name, because the folder round it had taken the one place beside it.
    await roomReady(page);
    await page.getByRole("button", { name: "3D", exact: true }).click();
    const frame = page.locator("#graph-svg");
    await expect(frame).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
    const area = (await frame.boundingBox())!;
    await expect.poll(async () => {
      const dot = (await renderedNodes(page)).find(node => node.id === hub);
      return dot ? Math.abs(dot.x - area.x - area.width / 2) : Infinity;
    }).toBeLessThan(2);
    for (const file of [gateway, hub]) {
      const name = frame.locator(`button[data-node-id="${file}"]:visible`);
      // Whole in view, to a thousandth of its area: a name stands at a fraction of a pixel, and the browser's ratio
      // for one in the middle of the frame came to 0.9999988 (the gate of 2026-12-16), a rounding and not an edge.
      await expect(name).toBeInViewport({ ratio: 0.999 });
      await expect(name).toContainText(file.split("/")[1]);
    }
    await page.getByRole("button", { name: "2D", exact: true }).click();
    await localMapStill(page);
    await expect(page.locator(".symbol-doorway .symbol-label-text").filter({ hasText: address })).toBeInViewport({ ratio: 1 });
    await control(gateway).tap();
    await expect(colleague.locator(".pathfind-step-counter")).toHaveText("1 / 2");
    await expect(control(hub)).toBeVisible();
  } finally {
    await colleague.close();
  }
});

test("Next changes the shared step without adding a Back press even when the reader follows", async ({ page }) => {
  await follow(page, crossing, /Show Web\.config .*App\.config/u);
  const trail = () => page.evaluate(() => history.length);
  const next = page.getByRole("button", { name: "Next hop in path" });
  const before = await trail();
  await next.click();
  await expect(page.locator(".pathfind-step-counter")).toHaveText("2 / 2");
  expect(await trail()).toBe(before);
  const end = linkOf(page);
  expect(end.at).toEqual({ step: 1, address: rowAddress(hub, address) });
  await page.locator(".pathfind-path-hop").first().click();
  await expect(page.locator("#detail-panel.visible")).toContainText(gateway);
  expect(await trail()).toBe(before + 1);
  await next.click();
  await expect(page.locator("#detail-panel.visible")).toContainText(hub);
  expect(await trail()).toBe(before + 1);
  await page.goBack();
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
  await expect(page.locator(".pathfind-step-counter")).toHaveText("2 / 2");
  await page.goBack();
  await expect(panel(page)).toHaveAttribute("data-pin", "road:" + crossing);
  // A valid index with a different file or row after a rescan is no longer the step the sender chose.
  await page.goto(estate + "?s=" + linkCode({ ...end, at: { step: 1, address: rowAddress(hub, "gone") } }));
  await expect(page.locator(".pathfind-step-counter")).toHaveText("1 / 2");
  await checkWire(page, "PaymentHub", address);
});

test("a missing selection cannot turn into a different reference or a label supplied by the URL", async ({ page }) => {
  await follow(page, contracts, /PaymentsController\.cs .*parameter request .*PaymentRequest\.cs/u);
  const snapshot = linkOf(page);
  const reference = `${snapshot.via!} -> parameter removedParameter`;
  expect(reference).not.toEqual(snapshot.via);
  await page.goto(`${estate}?s=${linkCode({ ...snapshot, via: reference })}`);
  await expect(page.locator("#pathfind-status")).toHaveText("This reference is missing from this scan");
  await expect(page.locator(".pathfind-path-hop")).toHaveCount(0);
  await expect(page.locator("#views")).not.toContainText("removedParameter");
  await expect(page.locator("#path-report")).not.toContainText("removedParameter");
  await expect(page.locator("#search-bar")).not.toContainText("removedParameter");
  await expect(page.locator(".pin-tray")).not.toContainText("removedParameter");
  await expect(page.locator("#detail-panel")).not.toContainText("removedParameter");
  await expect(page.locator("#arrival-bar-popover")).toBeHidden();
});

test("the address is evidence for neither staging nor the gateway environment", async ({ page }) => {
  const staging = "PaymentService.Consumer.Staging";
  await page.goto(pathLink(estate, gateway, rowAddress(hub, staging)));
  await expect(page.locator("#pathfind-status")).toHaveText("File path only · End row unconfirmed");
  await expect(page.locator("#search-destination")).toHaveValue(staging);
  await expect(page.locator("#pathfind-path")).not.toContainText(staging);
  await checkWire(page, "PaymentHub", address);
  await page.goto(pathLink(estate, gateway, rowAddress(hub, address), { held: [rowAddress(gateway, "Gateway.Environment")] }));
  await expect(page.locator("#pathfind-status")).toHaveText("File path only · Start row unconfirmed");
  await expect(page.locator("#pathfind-path")).not.toContainText("Gateway.Environment");
  await checkWire(page, "PaymentHub", address);
});

test("a path at a commit uses that commit's files, including through a rename, and claims no reference rows", async ({ page }) => {
  const base = "/samples/history/";
  const commits = await commitsOf(page, base);
  await page.goto(pathLink(base, "src/app/main.ts", "src/engine/model.ts#makeModel", { when: commits[0].id }));
  await expect(page.locator("#pathfind-status")).toContainText("File path only");
  await expect(page.locator("#pathfind-status")).toContainText(commits[0].id.slice(0, 8));
  await expect(page.locator("#pathfind-path")).not.toContainText("makeModel");
  await localMapStill(page);
  const cards = page.locator("#map-container .node-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.and(page.locator('[data-id="src/core/model.ts"]'))).toBeVisible();
  await expect(wires(page)).toHaveCount(1);
});
