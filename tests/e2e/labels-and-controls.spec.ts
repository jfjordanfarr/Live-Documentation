import { expect, test, type Page } from "@playwright/test";

import { channels, DEFAULT_PALETTE, PALETTES } from "../../packages/explorer/src/client/palette";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { seamBefore } from "../../packages/explorer/src/client/views/localView/word-seams";
import { AA_SMALL_TEXT, backdrop, contrastRatio, parseColour } from "./contrast";
import { clearStroke, observeGraph, referenceWire, renderedLinks, renderedNodes } from "./force-graph-observation";
import { frameCrumbs, knowledgeCenterButton } from "./shell-nav";
import { AT_READING_SIZE } from "./still-picture";

/**
 * Labels and controls (the October 23 review's findings 8, 11, 14 and 16; built 2026-10-30): a name wraps only at a
 * seam of its own, a count stays with its unit and agrees with it, the toolbar's buttons stand in groups parted by
 * rules with one choice on in each, the navigation's three views each carry an icon and the application's name is
 * whole, the 3D canvas carries no hint, and the wire tooltip stands clear of every name.
 */
test.use({ viewport: { width: 1280, height: 800 } });

const generator = "packages/generator/src/generator.ts";
const NAMES = ".node-title, .node-path, .symbol-label, .local-directory-leaf, .local-directory-closed__name";

/** Cap the cards at 150 px so that long names must wrap, and the picture shows where they do. */
async function narrowCards(page: Page): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, cardMaxWidth: 150 } } })
  });
}

interface DrawnName {
  text: string;
  /** The index of every line's first character after the first line, read from the characters' own boxes. */
  starts: number[];
  /** Each segment between soft breaks, and whether it is wider than the box that holds it, where a break inside it is the last resort. */
  segments: Array<{ start: number; end: number; over: boolean }>;
}

/** Each drawn name's lines and segments. */
async function drawnNames(page: Page, selector: string): Promise<DrawnName[]> {
  return page.evaluate(selector => {
    const scale = new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")!).transform).a || 1;
    const result: DrawnName[] = [];
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
      const text = element.textContent ?? "";
      if (!text.trim() || !element.getClientRects().length) continue;
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      const starts: number[] = [], segments: DrawnName["segments"] = [];
      let index = 0, lastTop: number | null = null;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const data = node.textContent ?? "", parent = node.parentElement!, style = getComputedStyle(parent);
        const limit = parent.getBoundingClientRect().width / scale - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
          - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
        range.selectNodeContents(node);
        const width = [...range.getClientRects()].reduce((sum, box) => sum + box.width / scale, 0);
        segments.push({ start: index, end: index + data.length, over: width > limit + 1 / 64 });
        for (let i = 0; i < data.length; i++) {
          range.setStart(node, i); range.setEnd(node, i + 1);
          const box = range.getBoundingClientRect();
          if (box.width || box.height) {
            if (lastTop !== null && box.top > lastTop + box.height / 2) starts.push(index);
            lastTop = box.top;
          }
          index++;
        }
      }
      result.push({ text, starts, segments });
    }
    return result;
  }, selector);
}

test("a name wraps only at its seams, and a count stays with its unit and agrees with it", async ({ page }) => {
  await narrowCards(page);
  await page.goto(`/?view=local&node=${generator}`);
  await page.locator(".local-placed").waitFor();
  const names = await drawnNames(page, NAMES);
  const wrapped = names.filter(name => name.starts.length);
  expect(wrapped.length, "names that wrap in 150 px cards").toBeGreaterThanOrEqual(3);
  let atSeams = 0;
  for (const { text, starts, segments } of wrapped) {
    for (const start of starts) {
      // A segment wider than its box breaks where it must, the stylesheet's last resort; every other break is at a seam.
      const inside = segments.find(segment => segment.start < start && start < segment.end);
      if (inside?.over) continue;
      expect(seamBefore(text, start), `${JSON.stringify(text)} breaks before index ${start}: ${JSON.stringify(text.slice(start))}`).toBe(true);
      atSeams++;
    }
  }
  expect(atSeams, "breaks at seams").toBeGreaterThanOrEqual(3);
  // A count and its unit are one word, the unit agreeing with the count, the reveal "+1 symbol" for one.
  // Every count the cards and the directory labels say, read as written: a number joined to its unit by a no-break
  // space, the unit agreeing with the number; the tests row's bare "+10" names no unit and is not one.
  const items = await page.locator(".local-disclosure, .local-directory-more, .local-directory-closed__count").evaluateAll(elements => elements.map(element => ({
    text: element.textContent ?? "",
    isJoinedPill: element.classList.contains("local-directory-joined__toggle"),
    whiteSpace: getComputedStyle(element).whiteSpace
  })));
  const counts = items.filter(item => /\d/u.test(item.text) && /[a-z]/u.test(item.text));
  expect(counts.length, `count phrases among ${JSON.stringify(items.map(item => item.text))}`).toBeGreaterThan(0);
  expect(counts.some(item => /^(?:\+\d+\u00a0(?:connected|unconnected)|(?:Connected|All)\u00a0\+\d+)$/u.test(item.text)), "a symbol reveal").toBe(true);
  for (const { text: phrase, isJoinedPill, whiteSpace } of counts) {
    if (isJoinedPill) {
      expect(phrase, "Show/Fold folder pill separates verb, count(s), and unit cleanly").toMatch(/^(?:Show|Fold) \d[\d,]*(?: \d[\d,]*)?(?: more)? connected$/u);
      expect(whiteSpace, `${phrase}: pill never wraps between count and unit`).toBe("nowrap");
      continue;
    }
    if (/^(?:Connected|All)\u00a0\+\d+$/u.test(phrase)) continue;
    for (const part of phrase.replace(/^\+/u, "").split(", ")) {
      const match = /^(\d+)\u00a0([a-z]+)/u.exec(part);
      expect(match, `${phrase}: a number joined to its unit`).not.toBeNull();
      const [, count, unit] = match!;
      expect(unit, phrase).toMatch(/^(symbols?|connected|unconnected|all|files?|director(y|ies)|references?|connections?)$/u);
      if (!/^(?:connected|unconnected|all)$/u.test(unit)) {
        expect(unit.endsWith("s"), `${phrase}: a count of ${count} takes the plural`).toBe(Number(count) !== 1);
      }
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
  // One pair of names and icons in both maps (2026-12-04), each map's pair its own (2026-11-25): 2D shows Structure / Flow
  // alongside the shared Show connections toggle (On by default in 2D Flow Isolate), while 3D keeps its own pair and Mirror stands beside Fit in 2D alone.
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.locator(".local-placed")).toBeVisible();
  await expect(groups).toHaveCount(5);
  expect(await groups.evaluateAll(elements => elements.map(element => getComputedStyle(element).borderLeftWidth))).toEqual(["0px", "1px", "1px", "1px", "1px"]);
  expect(await groups.first().locator("button:visible").evaluateAll(buttons => buttons.map(button => button.getAttribute("aria-label")))).toEqual(["Fit current scope", "Mirror the map", "Descriptions"]);
  expect(await groups.nth(3).locator("button:visible").evaluateAll(buttons => buttons.map(button => button.getAttribute("aria-label")))).toEqual(["Structure", "Flow"]);
  expect(await groups.last().locator("button:visible").evaluateAll(buttons => buttons.map(button => button.getAttribute("aria-label")))).toEqual(["Show connections"]);
  await expect(page.getByRole("button", { name: "Show connections", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Structure", exact: true })).not.toHaveAttribute("aria-disabled", "true");
  const drawings = await page.locator(".perspective-controls button").evaluateAll(buttons => buttons
    .filter(button => ["Structure", "Flow", "Show connections", "Connected group"].includes(button.getAttribute("aria-label") ?? ""))
    .map(button => [button.getAttribute("aria-label"), button.querySelector("svg")!.innerHTML] as const));
  for (const name of ["Structure", "Flow"]) {
    const each = drawings.filter(([label]) => label === name).map(([, drawing]) => drawing);
    expect(each, `${name}: one button in each map`).toHaveLength(2);
    expect(each[0], `${name}: the same icon in both maps`).toBe(each[1]);
  }
  const structureSvg = drawings.find(([label]) => label === "Structure")![1];
  const flowSvg = drawings.find(([label]) => label === "Flow")![1];
  const connectionsSvg = drawings.find(([label]) => label === "Show connections")![1];
  const connectedGroupSvg = drawings.find(([label]) => label === "Connected group")![1];
  expect(structureSvg, "Structure and Flow drawn apart").not.toBe(flowSvg);
  expect(connectionsSvg, "Show connections icon distinct from Flow").not.toBe(flowSvg);
  expect(connectionsSvg, "Show connections icon distinct from Connected group").not.toBe(connectedGroupSvg);
});

/** Chooses how an opened directory stands for every page this test opens, beside the suite's own saved tuning. */
async function chooseLayout(page: Page, layout: "flow" | "structure"): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0, directoryLayout: layout } } })
  });
}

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
    const directory = card.querySelector<HTMLElement>(".node-directory")!;
    const pathEl = card.querySelector<HTMLElement>(".node-path")!;
    const above = card.querySelector<HTMLElement>(":scope > .local-disclosure:not(.local-reveal-connections), :scope > .local-symbol-disclosures > .local-disclosure");
    return {
      drawn: (button as HTMLElement).innerText, name: button.getAttribute("aria-label") ?? "", title: (button as HTMLElement).title,
      glyph: !!button.querySelector("svg path"), colour: style.color, layers, fact: getComputedStyle(directory).color,
      frame: [frame.position, frame.borderTopStyle, frame.borderTopWidth],
      left: button.getBoundingClientRect().left, column: pathEl.getBoundingClientRect().left,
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
    expect(fact.colour, "not the faint grey of the facts beside it").not.toBe(fact.fact);
    // The line's own box as it was: its margin, no padding or border down the page, and one line as tall as the line above.
    expect(fact.box).toEqual(["8px", "0px", "0px", "0px"]);
    if (fact.above !== null) expect(onLayoutGrid(fact.height), "one line, as tall as the line above it").toBe(onLayoutGrid(fact.above));
  }
}

test("a card's connections outside the view are a framed control with the Pin glyph, legible, focusable, and change no box (structure)", async ({ page }) => {
  // The grid, one choice away since 2026-11-13: every card counts all its connections, and detailPanel.ts stands in the frame.
  await chooseLayout(page, "structure");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?view=local&mode=2d&dir=packages/explorer/src/client");
  await page.locator(".local-placed").waitFor();
  await expectConnectionsControls(page, 5);
  // The keyboard's focus thickens the frame in the accent colour. Pick a card whose control stands clear of edge overlays.
  const cardId = "packages/explorer/src/client/reader-links.ts";
  const control = page.locator(`.node-card[data-id="${cardId}"]`).getByRole("button", { name: /outside this view$/u });
  await control.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(control).toBeFocused();
  const expectedSelected = `rgb(${channels(PALETTES[DEFAULT_PALETTE].state.selected).join(", ")})`;
  expect(await control.evaluate(button => { const frame = getComputedStyle(button, "::before"); return [frame.borderTopWidth, frame.borderTopColor]; })).toEqual(["2px", expectedSelected]);
  // A press pins the file, which reveals its connections.
  await control.click();
  const card = page.locator(`.node-card[data-id="${cardId}"]`);
  await expect(card.locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
  await expect(card.getByRole("button", { name: /outside this view$/u })).toHaveCount(0);
});

test("a card's connections outside the view are the same framed control in Flow, on the cards whose connections are not all drawn", async ({ page }) => {
  // Flow, one choice away from the default Grid since 2026-11-25: a card counts only what its lines do not draw, and one
  // whose connections are all drawn carries no control; the control the others carry is the grid's.
  await chooseLayout(page, "flow");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?view=local&mode=2d&dir=packages/explorer/src/client");
  await page.locator(".local-placed").waitFor();
  await expect(page.getByRole("button", { name: "Flow", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expectConnectionsControls(page, 2);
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
