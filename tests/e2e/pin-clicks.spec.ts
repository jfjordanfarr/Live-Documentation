import { expect, test, type Page } from "@playwright/test";

import { codeIn, linkOf, readLink } from "./link-state";
import { expectSubject, openKnowledgeCenter, subjectPath } from "./shell-nav";
import { localMapSettled, panIntoView } from "./still-picture";

/**
 * Direct Pin controls retain what they name while a name's click reads its description (2026-11-05; from 2026-10-19 to
 * then a name inspected, the owner's accepted grammar of Turn 24 that day). A neighbour's symbol remains one pin with the subject drawn whole; whole-file and symbol pins
 * retain the narrow/add/release/fallback rule of 2026-10-15. Centre changes the subject without pinning; inspection
 * and double-clicks leave the working set alone; the Knowledge Sources journey still reaches a far symbol in five
 * explicit actions; and a finger drags the 2D map. The earlier click-only journey is in the probe record
 * `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/Probes/pin-clicks/`.
 */
const ROSETTA = "tests/integration/programs/typescript/rosetta/src";
const MAIN = `${ROSETTA}/main.ts`;
const MODELS = `${ROSETTA}/models.ts`;
const BRANCHES = "packages/explorer/src/client/views/localView/branches.ts";
const GATEWAY_CLIENT = "Portal/Services/GatewayClient.cs";
const PAYMENT_RESULT = "Portal/Models/PaymentResultModel.cs";

test.use({ viewport: { width: 1600, height: 1000 } });

/** These journeys press direct symbol Pin and Centre controls at reading size rather than testing pull-back arrival. */

/** The pins the address carries: a whole file by its path, one row as file#Row. */
const pins = (page: Page): string[] => {
  const code = codeIn(page.url());
  return code ? readLink(code).pins : [];
};
const subject = (page: Page): Promise<string | null> => subjectPath(page);
const card = (page: Page, id: string) => page.locator(`#map-container .node-card[data-id="${id}"]`);
/** A symbol's row, which carries its fold and mute; it lays out its parts in the card's grid and has no box of its own. */
const symbolRow = (page: Page, id: string, symbol: string) => card(page, id).locator(`.symbol-row[data-symbol="${symbol}"]`);
const row = (page: Page, id: string, symbol: string) => symbolRow(page, id, symbol).locator(".symbol-label-wrapper");
const symbolPin = (page: Page, id: string, symbol: string) => row(page, id, symbol).locator(".local-symbol-pin");
/** A name's buttons come with the pointer. */
const pressPin = async (page: Page, id: string, symbol: string): Promise<void> => {
  await row(page, id, symbol).locator(".symbol-label").hover();
  await symbolPin(page, id, symbol).click();
};

test("a neighbour's direct symbol Pin retains only that symbol; the subject stays, drawn whole", async ({ page }) => {
  await page.goto(`/?view=local&node=${MAIN}`);
  await localMapSettled(page);
  expect(pins(page)).toEqual([]);
  await panIntoView(page, card(page, MODELS));
  await pressPin(page, MODELS, "Report");
  await localMapSettled(page);
  expect(pins(page)).toEqual([`${MODELS}#Report`]);
  expect(await subject(page)).toBe(MAIN);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");
  await expect(symbolPin(page, MODELS, "Report")).toHaveAttribute("aria-pressed", "true");
  await expect(card(page, MAIN).locator(".symbol-row"), "the subject stays drawn with every name").not.toHaveCount(0);
  expect(await page.locator(`#map-connections .connection-path[data-source-id="${MAIN}"]`).count(), "and its wires drawn").toBeGreaterThan(0);
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/);
});

test("a file's direct Pin retains it whole; symbol pins narrow, add, release, and the last one released leaves it whole", async ({ page }) => {
  await page.goto(`/?view=local&node=${MAIN}`);
  await localMapSettled(page);
  await panIntoView(page, card(page, MODELS));
  await card(page, MODELS).locator(".local-file-pin").click();
  await localMapSettled(page);
  expect(pins(page)).toEqual([MODELS]);
  await panIntoView(page, symbolPin(page, MODELS, "Report"));
  await pressPin(page, MODELS, "Report");
  await localMapSettled(page);
  expect(pins(page), "narrowed to the symbol pressed").toEqual([`${MODELS}#Report`]);
  await expect(symbolPin(page, MODELS, "Report")).toHaveAttribute("aria-pressed", "true");
  await expect(symbolPin(page, MODELS, "Record")).toHaveAttribute("aria-pressed", "false");
  await panIntoView(page, symbolPin(page, MODELS, "Record"));
  await pressPin(page, MODELS, "Record");
  await localMapSettled(page);
  expect(pins(page), "the next symbol added").toEqual([`${MODELS}#Report`, `${MODELS}#Record`]);
  await panIntoView(page, symbolPin(page, MODELS, "Report"));
  await pressPin(page, MODELS, "Report");
  await localMapSettled(page);
  expect(pins(page), "a pressed symbol released").toEqual([`${MODELS}#Record`]);
  await panIntoView(page, symbolPin(page, MODELS, "Record"));
  await pressPin(page, MODELS, "Record");
  await localMapSettled(page);
  expect(pins(page), "the last symbol released leaves the file pinned whole").toEqual([MODELS]);
  expect(await subject(page), "no pin moved the subject").toBe(MAIN);
  await expect(card(page, MODELS).locator(".local-file-close")).toHaveCount(1);
});

test("Centre makes a neighbour the subject without a pin; double-clicking a file's name pins and reads nothing", async ({ page }) => {
  await page.goto(`/?view=local&node=${MAIN}`);
  await localMapSettled(page);
  await expect(card(page, MAIN).getByRole("button", { name: "Centre on main.ts", exact: true }), "the subject's card has no recentre control").toHaveCount(0);
  await panIntoView(page, card(page, MODELS));
  await card(page, MODELS).getByRole("button", { name: "Centre on models.ts", exact: true }).click();
  await localMapSettled(page);
  expect(await subject(page)).toBe(MODELS);
  expect(pins(page)).toEqual([]);
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/);
  await expect(card(page, MODELS).getByRole("button", { name: "Centre on models.ts", exact: true })).toHaveCount(0);
  await panIntoView(page, card(page, MODELS));
  await card(page, MODELS).locator(".node-title .local-file-name").dblclick();
  await localMapSettled(page);
  expect(pins(page), "reading never adds a pin").toEqual([]);
  expect(await subject(page), "and nothing recentres").toBe(MODELS);
  await expect(page.locator("#detail-panel"), "double-clicking a card title does not open the evidence reader").not.toHaveClass(/visible/);
});

for (const gesture of [
  { name: "symbol label", inspectsType: false },
  { name: "recorded return type", inspectsType: true }
] as const) {
  test(`double-clicking an estate ${gesture.name} keeps the source as subject and adds no pin`, async ({ page }) => {
    await page.goto(`/samples/estate/?view=local&node=${encodeURIComponent(GATEWAY_CLIENT)}`);
    await localMapSettled(page);
    await expect(page.locator("#map-container .node-card.local-focus")).toHaveAttribute("data-id", GATEWAY_CLIENT);

    const labelWrapper = row(page, GATEWAY_CLIENT, "GatewayClient (class)");
    await panIntoView(page, labelWrapper);
    if (gesture.inspectsType) {
      // On fixed-slot cards, recorded return types live inside the symbol inspector rather than inline on the card.
      await labelWrapper.locator(".symbol-label").hover();
      await labelWrapper.locator(".local-symbol-more").click();
      await page.getByRole("menuitem", { name: "Inspect GatewayClient (class)", exact: true }).click();
      const target = page.locator(`#detail-panel .node-link[data-node-id="${PAYMENT_RESULT}"]`).first();
      await expect(target).toBeVisible();
      await target.dblclick();
    } else {
      const target = labelWrapper.locator(".symbol-label");
      await panIntoView(page, target);
      await target.dblclick();
    }
    await localMapSettled(page);

    await expect(page.locator("#map-container .node-card.local-focus"), "a pin, reading or inspection must not move the subject").toHaveAttribute("data-id", GATEWAY_CLIENT);
    expect(pins(page), "neither click pins its source or target").toEqual([]);
    await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
    await expectSubject(page, GATEWAY_CLIENT, "the top bar continues to name the map subject");
    if (gesture.inspectsType) {
      await expect(page.locator("#detail-panel")).toHaveClass(/visible/u);
      await expect(page.locator("#detail-title")).toHaveText("PaymentResultModel.cs");
    } else {
      // The first press pins the name and the second lets it go: two presses leave the map as it was.
      await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
      await expect(page.locator("#map-container .thing-sheet")).toHaveCount(0);
      expect(linkOf(page).open ?? []).toEqual([]);
    }
  });
}

test("from Knowledge Center, one symbol of a far file is one pin in five clicks", async ({ page }) => {
  await page.goto("/");
  await openKnowledgeCenter(page);
  const listed = page.locator("#view-sources").getByText("branches.ts", { exact: true }).first();
  // The panel folds its groups; each closed one above the file is clicked open
  await listed.evaluate(element => {
    for (let group = element.closest("details"); group; group = group.parentElement?.closest("details") ?? null) {
      if (!group.open) group.querySelector("summary")?.click();
    }
  });
  await listed.scrollIntoViewIfNeeded();
  await listed.click();
  await page.getByRole("button", { name: "Centre on branches.ts", exact: true }).click();
  await localMapSettled(page);
  expect(await subject(page)).toBe(BRANCHES);
  expect(pins(page)).toEqual([]);
  const first = card(page, BRANCHES).locator(".symbol-row:not(.internals-row)").first();
  const symbol = await first.getAttribute("data-symbol");
  await first.locator(".symbol-label").hover();
  await first.locator(".local-symbol-pin").click();
  await localMapSettled(page);
  expect(pins(page)).toEqual([`${BRANCHES}#${symbol}`]);
});

test("a finger drags the 2D map", async ({ page }) => {
  await page.goto(`/?view=local&node=${MAIN}`);
  await localMapSettled(page);
  const viewport = page.locator("#map-viewport");
  const transform = () => page.locator("#map-container").evaluate(element => (element.parentElement as HTMLElement).style.transform);
  const before = await transform();
  const touch = (type: string, x: number, y: number) => viewport.dispatchEvent(type, { pointerId: 7, pointerType: "touch", isPrimary: true, button: 0, buttons: 1, clientX: x, clientY: y, bubbles: true });
  await touch("pointerdown", 900, 700);
  await touch("pointermove", 960, 740);
  await touch("pointermove", 1020, 780);
  await touch("pointerup", 1020, 780);
  await page.waitForTimeout(300);
  const after = await transform();
  expect(after).not.toBe(before);
  const shift = (value: string): number[] => (value.match(/translate(?:3d)?\(([-\d.]+)px,\s*([-\d.]+)px/u) ?? []).slice(1, 3).map(Number);
  const [dx, dy] = [shift(after)[0] - shift(before)[0], shift(after)[1] - shift(before)[1]];
  expect(dx, "the map followed the finger right").toBeGreaterThan(100);
  expect(dy, "and down").toBeGreaterThan(60);
  expect(pins(page)).toEqual([]);
});
