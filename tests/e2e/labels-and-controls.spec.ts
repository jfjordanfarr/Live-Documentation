import { expect, test, type Page } from "@playwright/test";

import { channels, DEFAULT_PALETTE, PALETTES } from "../../packages/explorer/src/client/palette";
import { AA_SMALL_TEXT, backdrop, contrastRatio, parseColour } from "./contrast";
import { clearStroke, observeGraph, referenceWire, renderedLinks, renderedNodes } from "./force-graph-observation";
import { linkAt } from "./link-state";
import { frameCrumbs, knowledgeCenterButton } from "./shell-nav";
import { localMapStill } from "./still-picture";

/**
 * Labels and controls (the October 23 review's findings 8, 11, 14 and 16; built 2026-10-30): a count stays with its unit and agrees with it, the toolbar's buttons stand in groups parted by
 * rules with one choice on in each, the navigation's three views each carry an icon and the application's name is
 * whole, the 3D canvas carries no hint, and the wire tooltip stands clear of every name.
 */
test.use({ viewport: { width: 1280, height: 800 } });

const generator = "packages/generator/src/generator.ts";
test("a count stays with its unit and agrees with it", async ({ page }) => {
  await page.goto(linkAt("/", { held: ["packages/engine/src/live-docs/"], connections: true }));
  await page.locator(".local-placed").waitFor();
  // A count and its unit are one word, the unit agreeing with the count, "+1 connection" for one.
  // Every count the cards and the directory labels say, read as written: a number joined to its unit by a no-break
  // space, the unit agreeing with the number; the tests row's bare "+10" names no unit and is not one.
  const items = await page.locator(".local-disclosure, .local-directory-more, .local-directory-closed__count").evaluateAll(elements => elements.map(element => ({
    text: element.textContent ?? ""
  })));
  const counts = items.filter(item => /\d/u.test(item.text) && /[a-z]/u.test(item.text));
  expect(counts.length, `count phrases among ${JSON.stringify(items.map(item => item.text))}`).toBeGreaterThan(0);
  for (const { text: phrase } of counts) {
    for (const part of phrase.replace(/^\+/u, "").split(", ")) {
      const match = /^(\d+)\u00a0([a-z]+)/u.exec(part);
      expect(match, `${phrase}: a number joined to its unit`).not.toBeNull();
      const [, count, unit] = match!;
      expect(unit, phrase).toMatch(/^(symbols?|files?|director(y|ies)|references?|connections?)$/u);
      expect(unit.endsWith("s"), `${phrase}: a count of ${count} takes the plural`).toBe(Number(count) !== 1);
    }
  }
});

test("the toolbar's groups stand parted by rules, each choice group with one choice on, and the 3D canvas carries no hint", async ({ page }) => {
  await page.goto("/samples/estate/?view=local&mode=3d&node=Portal/Services/GatewayClient.cs");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25000 });
  const groups = page.locator(".perspective-controls .perspective-group:visible");
  await expect(groups).toHaveCount(5); // The estate carries no history; Show connections stands in its own orthogonal group.
  const facts = await groups.evaluateAll(elements => elements.map(element => ({
    buttons: [...element.querySelectorAll("button:not([hidden])")].map(button => button.getAttribute("aria-label") ?? button.textContent?.trim()),
    pressed: element.querySelectorAll('button[aria-pressed="true"]').length,
    rule: getComputedStyle(element).borderLeftWidth
  })));
  // This file opens in its 3D Flow neighbourhood, with neither Connected group nor Whole selected, and Show connections Off (`C` default).
  expect(facts.map(group => group.buttons)).toEqual([["Fit current scope"], ["Connected group", "Whole", "Key", "Layout tuning"], ["2D", "3D"], ["Structure", "Flow"], ["Show connections"]]);
  expect(facts.map(group => group.pressed)).toEqual([0, 0, 1, 1, 0]);
  expect(facts.map(group => group.rule)).toEqual(["0px", "1px", "1px", "1px", "1px"]);
  await expect(page.locator(".scene-nav-info")).toHaveCount(0);
  // The 2D cards arrange themselves by what is pinned, so Structure and Flow are 3D's alone (2026-12-22); Show connections
  // stands in both maps, off until asked for, and Mirror beside Fit in 2D alone.
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.locator(".local-placed")).toBeVisible();
  await expect(groups).toHaveCount(4);
  expect(await groups.evaluateAll(elements => elements.map(element => getComputedStyle(element).borderLeftWidth))).toEqual(["0px", "1px", "1px", "1px"]);
  expect(await groups.first().locator("button:visible").evaluateAll(buttons => buttons.map(button => button.getAttribute("aria-label")))).toEqual(["Fit current scope", "Mirror the map", "Descriptions"]);
  expect(await groups.last().locator("button:visible").evaluateAll(buttons => buttons.map(button => button.getAttribute("aria-label")))).toEqual(["Show connections"]);
  await expect(page.getByRole("button", { name: "Show connections", exact: true })).toHaveAttribute("aria-pressed", "false");
  for (const name of ["Structure", "Flow"]) await expect(page.getByRole("button", { name, exact: true }), `${name} is not offered over the cards`).toHaveCount(0);
  const drawings = await page.locator(".perspective-controls button").evaluateAll(buttons => buttons
    .filter(button => ["Structure", "Flow", "Show connections", "Connected group"].includes(button.getAttribute("aria-label") ?? ""))
    .map(button => [button.getAttribute("aria-label"), button.querySelector("svg")!.innerHTML] as const));
  for (const name of ["Structure", "Flow"]) expect(drawings.filter(([label]) => label === name), `${name}: one button`).toHaveLength(1);
  const structureSvg = drawings.find(([label]) => label === "Structure")![1];
  const flowSvg = drawings.find(([label]) => label === "Flow")![1];
  const connectionsSvg = drawings.find(([label]) => label === "Show connections")![1];
  const connectedGroupSvg = drawings.find(([label]) => label === "Connected group")![1];
  expect(structureSvg, "Structure and Flow drawn apart").not.toBe(flowSvg);
  expect(connectionsSvg, "Show connections icon distinct from Flow").not.toBe(flowSvg);
  expect(connectionsSvg, "Show connections icon distinct from Connected group").not.toBe(connectedGroupSvg);
});

/** A length on the layout's grid of 1/64 px: a transformed page's boxes carry single-precision noise below it. */
const onLayoutGrid = (value: number): number => Math.round(value * 64) / 64;

/**
 * Every card's control for its connections outside the view, as drawn, and holds each to the look below: the first-visit
 * review of 2026-11-12 found the line that pins a file to reveal its connections read as faint static text, "21
 * connections outside this view" at 11 px and 3.3 to 1, and a newcomer concluded that the map draws no connections. It is
 * drawn as the card's other text control, the directory's Open, is: framed, the Pin glyph beside "+21 connections", the
 * card's idiom for what is not drawn here, its name beginning with those words and carrying the rest (the root's choice
 * of the same day over an underlined link).
 */
async function expectConnectionsControls(page: Page, least: number): Promise<void> {
  const reveals = page.getByRole("button", { name: /connections? outside this view$/u });
  expect(await reveals.count(), "cards with connections outside the view").toBeGreaterThan(least);
  const facts = await reveals.evaluateAll(buttons => buttons.map(button => {
    const layers: string[] = [];
    for (let layer: Element | null = button; layer; layer = layer.parentElement) layers.unshift(getComputedStyle(layer).backgroundColor);
    const card = button.closest(".node-card")!;
    const style = getComputedStyle(button), frame = getComputedStyle(button, "::before");
    const faint = card.appendChild(document.createElement("i"));
    faint.style.color = "var(--text-muted)";
    const muted = getComputedStyle(faint).color;
    faint.remove();
    const heading = card.querySelector<HTMLElement>(".local-file-name-text")!;
    const above = card.querySelector<HTMLElement>(":scope > .local-disclosure:not(.local-reveal-connections)");
    return {
      drawn: (button as HTMLElement).innerText, name: button.getAttribute("aria-label") ?? "", title: (button as HTMLElement).title,
      glyph: !!button.querySelector("svg path"), colour: style.color, layers, muted,
      frame: [frame.position, frame.borderTopStyle, frame.borderTopWidth],
      left: button.getBoundingClientRect().left, column: heading.getBoundingClientRect().left,
      box: [style.marginTop, style.paddingTop, style.paddingBottom, style.borderTopWidth],
      height: button.getBoundingClientRect().height, above: above?.getBoundingClientRect().height ?? null
    };
  }));
  for (const fact of facts) {
    expect(fact.drawn, "the card's idiom for what is not drawn here").toMatch(/^\+\d+\sconnections?$/u);
    expect(fact.name.replace(/\s+/gu, " "), "the name begins with the words drawn").toBe(`${fact.drawn.replace(/\s+/gu, " ")} outside this view`);
    expect(fact.title).toBe("Pin this file to reveal its connections; display filters still apply");
    expect(fact.glyph, "the Pin glyph, the action's own icon").toBe(true);
    expect(fact.frame, "framed as the directory's Open is, the frame taking no room").toEqual(["absolute", "solid", "1px"]);
    expect(Math.abs(fact.left - fact.column), "the frame's edge on the text column, as Open's").toBeLessThan(0.5);
    expect(contrastRatio(parseColour(fact.colour), backdrop(fact.layers)), "legible small text").toBeGreaterThanOrEqual(AA_SMALL_TEXT);
    expect(fact.colour, "not the faint grey of the facts beside it").not.toBe(fact.muted);
    // The line's own box as it was: its margin, no padding or border down the page, and one line as tall as the line above.
    expect(fact.box).toEqual(["8px", "0px", "0px", "0px"]);
    if (fact.above !== null) expect(onLayoutGrid(fact.height), "one line, as tall as the line above it").toBe(onLayoutGrid(fact.above));
  }
}

test("a card's connections outside the view are a framed control with the Pin glyph, legible, focusable, and change no box", async ({ page }) => {
  // Folders open with every connection drawn: each card counts what else it connects to. A held file's neighbours say no
  // such count (2026-12-22): a press on their names brings the rest.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(linkAt("/samples/estate/", { held: ["Portal/", "Gateway/", "Hub/", "PaymentService/"], connections: true }));
  await localMapStill(page);
  await expectConnectionsControls(page, 2);
  // The keyboard's focus thickens the frame in the accent colour.
  const cardId = await page.getByRole("button", { name: /outside this view$/u }).first().evaluate(button => button.closest<HTMLElement>(".node-card")!.dataset.id!);
  const card = page.locator(`.node-card[data-id="${cardId}"]`), control = card.getByRole("button", { name: /outside this view$/u });
  await control.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(control).toBeFocused();
  const expectedSelected = `rgb(${channels(PALETTES[DEFAULT_PALETTE].state.selected).join(", ")})`;
  expect(await control.evaluate(button => { const frame = getComputedStyle(button, "::before"); return [frame.borderTopWidth, frame.borderTopColor]; })).toEqual(["2px", expectedSelected]);
  // A press pins the file, which reveals its connections.
  await page.keyboard.press("Enter");
  await expect(card.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(card.getByRole("button", { name: /outside this view$/u })).toHaveCount(0);
});

test("the top bar's two ways out each have an icon, and the page keeps the application's name", async ({ page }) => {
  await page.goto(`/?view=local&node=${generator}`);
  await page.locator(".local-placed").waitFor();
  await expect(knowledgeCenterButton(page).locator("svg")).toHaveCount(1);
  await expect(frameCrumbs(page).first(), "the outermost crumb is the board").toHaveAccessibleName("World Map");
  await expect(frameCrumbs(page).first().locator("svg")).toHaveCount(1);
  await expect(page).toHaveTitle("Live Documentation");
});

test("the wire tooltip stands clear of every name", async ({ page }) => {
  test.setTimeout(60_000);
  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&node=Portal/Services/GatewayClient.cs");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25000 });
  await page.mouse.move(5, 5);
  const nodes = await renderedNodes(page);
  const links = (await renderedLinks(page)).filter(link => link.visible && referenceWire(link));
  const stroke = await clearStroke(page, nodes, links);
  expect(stroke, "a stroke clear of the spheres and the labels").toBeDefined();
  await page.mouse.move(stroke!.x, stroke!.y);
  const tooltip = page.locator(".spatial-wire-tooltip");
  await expect(tooltip).toBeVisible({ timeout: 5_000 });
  await expect.poll(async () => {
    const box = (await tooltip.boundingBox())!;
    const labels = await page.locator(".force-graph-label, .force-graph-focus").evaluateAll(elements => elements.map(element => element.getBoundingClientRect().toJSON() as DOMRect));
    return labels.filter(label => label.width && label.height && label.left < box.x + box.width && label.right > box.x && label.top < box.y + box.height && label.bottom > box.y).length;
  }, { message: "names under the tooltip" }).toBe(0);
});
