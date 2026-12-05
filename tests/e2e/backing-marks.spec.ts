import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { BackingMarks } from "../../packages/explorer/src/client/types";
import { backdrop, contrastRatio, parseColour } from "./contrast";
import { AT_READING_SIZE, localMapSettled } from "./still-picture";

/**
 * How a 2D card marks its backing (2026-11-27, Tuning → 2D Layout → Backing Marks; the owner chose the root's form C and
 * asked to see B beside it). Read from the page as the browser computed it, on this repository's own folder grid of
 * `packages/explorer/src/client`, which holds cards of all four kinds. Under "Edge and ring", the default, each fact has
 * one mark of its own kind: the ring outside the card is the tests', the card's own edge is the documentation's, and a
 * card with both wears both. Under "Rings", the trial, each kind of backing has a ring; a card with both wears two,
 * the tests' inside the documentation's. Under either, the subject keeps the selection's edge beside the documentation's
 * mark, a card a hover fades sheds its marks by their opacity, and no card's box changes for a mark or for the choice.
 */

test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

const CLIENT = "packages/explorer/src/client";
const SUBJECT = `${CLIENT}/palette.ts`;

/** The folder grid of the client directory, at reading size, with the choice the viewer's saved tuning holds. */
async function openGrid(page: Page, choice: BackingMarks): Promise<void> {
  await seed(page, choice);
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", openDirectories: new Set([CLIENT]) })}`);
  await page.locator(`#map-container .node-card[data-id="${SUBJECT}"]`).waitFor({ timeout: 60_000 });
  await localMapSettled(page);
  await page.mouse.move(5, 795);
}

async function seed(page: Page, choice: BackingMarks): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0, moveMs: 0, backingMarks: choice } } })
  });
}

type Kind = "neither" | "tests" | "docs" | "both";

interface Marks {
  id: string;
  kind: Kind;
  subject: boolean;
  border: string;
  borderWidth: string;
  background: string;
  layers: string[];
  scale: number;
  box: { left: number; top: number; right: number; bottom: number };
  ring: { drawn: boolean; top: string; width: string; colour: string; background: string; opacity: string };
  doc: { drawn: boolean; top: string; width: string; colour: string; background: string; shadow: string; opacity: string; zIndex: string };
}

/** Every card's marks as computed, and the palette's colours as the page holds them. */
async function readMarks(page: Page): Promise<{ cards: Marks[]; colours: Record<string, string> }> {
  return page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const token = (name: string): string => root.getPropertyValue(name).trim();
    // A colour written as the page writes it, so that it compares with a computed one.
    const probe = document.createElement("span");
    document.body.append(probe);
    const computed = (colour: string): string => { probe.style.color = colour; return getComputedStyle(probe).color; };
    const colours = {
      docsMark: computed(`rgb(${token("--has-docs-mark-rgb")})`),
      docsBorder: computed(token("--has-docs-border")),
      testsBorder: computed(token("--has-tests-border")),
      testsLine: computed(token("--has-tests-line")),
      line: computed(token("--line-interactive")),
      selected: computed(token("--state-selected")),
      transparent: computed("transparent")
    };
    probe.remove();
    const cards = [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(card => {
      const own = getComputedStyle(card), before = getComputedStyle(card, "::before"), after = getComputedStyle(card, "::after");
      const tests = card.classList.contains("test-backed"), docs = card.classList.contains("doc-backed");
      // The grounds the card stands on, outermost first, for a mark's contrast against what is behind it.
      const layers: string[] = [];
      for (let layer = card.parentElement; layer; layer = layer.parentElement) layers.unshift(getComputedStyle(layer).backgroundColor);
      const box = card.getBoundingClientRect();
      return {
        id: card.dataset.id ?? "",
        kind: (tests && docs ? "both" : tests ? "tests" : docs ? "docs" : "neither") as "neither" | "tests" | "docs" | "both",
        subject: card.classList.contains("local-focus"),
        border: own.borderTopColor,
        borderWidth: own.borderTopWidth,
        background: own.backgroundColor,
        layers,
        scale: box.width / card.offsetWidth,
        box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
        ring: { drawn: before.content !== "none", top: before.top, width: before.borderTopWidth, colour: before.borderTopColor, background: before.backgroundColor, opacity: before.opacity },
        doc: { drawn: after.content !== "none", top: after.top, width: after.borderTopWidth, colour: after.borderTopColor, background: after.backgroundColor, shadow: after.boxShadow, opacity: after.opacity, zIndex: after.zIndex }
      };
    });
    return { cards, colours };
  });
}

/** One card of each kind that is not the subject. */
function oneOfEach(cards: readonly Marks[]): Record<Kind, Marks> {
  const pick = (kind: Kind): Marks => {
    const card = cards.find(candidate => candidate.kind === kind && !candidate.subject);
    if (!card) throw new Error(`no card that is ${kind}`);
    return card;
  };
  return { neither: pick("neither"), tests: pick("tests"), docs: pick("docs"), both: pick("both") };
}

test("under Edge and Ring each fact has one mark: the ring outside the card is the tests', the card's own edge the documentation's", async ({ page }) => {
  test.setTimeout(90_000);
  await openGrid(page, "edge");
  await expect(page.locator("html")).toHaveAttribute("data-backing-marks", "edge");
  const { cards, colours } = await readMarks(page);
  const card = oneOfEach(cards);
  // Neither: no ring and no edge of its own, the card's border as any card's.
  expect.soft(card.neither.ring.drawn, "a card with neither wears no ring").toBe(false);
  expect.soft(card.neither.doc.drawn, "a card with neither wears no documented edge").toBe(false);
  // Test-backed: the ring 7 px out, its line 2 px as the edge is (the root's review, 2026-11-27), and only that; the
  // card's own edge stays a card's.
  for (const which of ["tests", "both"] as const) {
    expect.soft(card[which].ring, `${which}: the tests' ring`).toMatchObject({ drawn: true, top: "-8px", width: "2px", colour: colours.testsLine });
    expect.soft(card[which].border, `${which}: the card's own border is not the tests'`).toBe(colours.line);
  }
  expect.soft(card.docs.ring.drawn, "a documented card wears no ring").toBe(false);
  // Documented: the card's own edge in the documentation's colour, 2 px over the border, no halo, wash or glow.
  for (const which of ["docs", "both"] as const) {
    expect.soft(card[which].doc, `${which}: the documentation's edge`).toMatchObject({
      drawn: true, top: "-1px", width: "2px", colour: colours.docsMark, background: colours.transparent, shadow: "none"
    });
    expect.soft(card[which].border, `${which}: the card's border beneath the edge is a card's`).toBe(colours.line);
  }
  expect.soft(card.tests.doc.drawn, "a test-backed card wears no documented edge").toBe(false);
  // Every card's border is one width, marked or not: no mark moves or resizes a card.
  expect.soft([...new Set(cards.filter(one => !one.subject).map(one => one.borderWidth))]).toEqual(["1px"]);
});

test("under Rings each kind of backing has a ring, and a card with both wears two, the tests' inside the documentation's", async ({ page }) => {
  test.setTimeout(90_000);
  await openGrid(page, "rings");
  await expect(page.locator("html")).toHaveAttribute("data-backing-marks", "rings");
  const { cards, colours } = await readMarks(page);
  const card = oneOfEach(cards);
  expect.soft(card.neither.ring.drawn || card.neither.doc.drawn, "a card with neither wears nothing").toBe(false);
  // One kind: its own ring 7 px out, held as the tests' ring is under Edge and Ring, and the card's border in its
  // colour, as both were bordered until 2026-11-27.
  expect.soft(card.tests.ring).toMatchObject({ drawn: true, top: "-8px", width: "2px", colour: colours.testsLine });
  expect.soft(card.tests.border).toBe(colours.testsBorder);
  expect.soft(card.tests.doc.drawn).toBe(false);
  expect.soft(card.docs.doc).toMatchObject({ drawn: true, top: "-8px", width: "2px", colour: colours.docsMark, zIndex: "-1" });
  expect.soft(card.docs.doc.shadow, "a lone documented ring glows").not.toBe("none");
  expect.soft(card.docs.border).toBe(colours.docsBorder);
  expect.soft(card.docs.ring.drawn).toBe(false);
  // Both: two rings of equal weight, the tests' inside, one glow round the whole.
  expect.soft(card.both.ring).toMatchObject({ drawn: true, top: "-5px", width: "2px", colour: colours.testsLine });
  expect.soft(card.both.doc).toMatchObject({ drawn: true, top: "-9px", width: "2px", colour: colours.docsMark, background: colours.transparent, zIndex: "-1" });
  expect.soft(card.both.doc.shadow, "the pair's one glow").not.toBe("none");
  expect.soft(card.both.border, "the card's own edge is a card's").toBe(colours.line);
  expect.soft([...new Set(cards.filter(one => !one.subject).map(one => one.borderWidth))]).toEqual(["1px"]);
});

test("under Rings two cards with both, stacked in the folder grid, keep room between their outer rings", async ({ page }) => {
  test.setTimeout(90_000);
  await openGrid(page, "rings");
  // The grid's own gaps are not changed for the frame: the frame is made to fit them (2026-11-27). Measured in the map's
  // own units, which are a screen's pixels at reading size, whatever the camera's scale.
  const rooms = await page.evaluate(() => {
    const cards = [...document.querySelectorAll<HTMLElement>("#map-container .node-card.test-backed.doc-backed")].map(card => {
      const box = card.getBoundingClientRect(), scale = box.width / card.offsetWidth;
      // A ring's box is placed from the card's padding edge, one border inside the card's own edge.
      return { id: card.dataset.id ?? "", box, scale, reach: -parseFloat(getComputedStyle(card, "::after").top) - parseFloat(getComputedStyle(card).borderTopWidth) };
    });
    const found: Array<{ pair: string; room: number }> = [];
    for (const above of cards) for (const below of cards) {
      const overlap = Math.min(above.box.right, below.box.right) - Math.max(above.box.left, below.box.left);
      const gap = (below.box.top - above.box.bottom) / above.scale;
      if (above !== below && overlap > 0 && gap >= 0 && gap < 60) found.push({ pair: `${above.id} / ${below.id}`, room: gap - above.reach - below.reach });
    }
    return found;
  });
  expect(rooms.length, "the grid stacks two cards with both, as it did on 2026-11-27").toBeGreaterThan(0);
  for (const { pair, room } of rooms) expect(room, `${pair}: map between their outer rings`).toBeGreaterThanOrEqual(4);
});

for (const choice of ["edge", "rings"] as const) {
  test(`under ${choice === "edge" ? "Edge and Ring" : "Rings"} the documented subject shows the selection's edge and the documentation's mark, each its own`, async ({ page }) => {
    test.setTimeout(90_000);
    await seed(page, choice);
    await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: SUBJECT })}`);
    const subject = page.locator(`#map-container .node-card.local-focus[data-id="${SUBJECT}"]`);
    await subject.waitFor({ timeout: 60_000 });
    await localMapSettled(page);
    const { cards, colours } = await readMarks(page);
    const read = cards.find(card => card.subject)!;
    expect(read.kind, "palette.ts is test-backed and documented").toBe("both");
    // The selection: the card's own border, 2 px, in the selection's colour, under either choice.
    expect.soft(read.borderWidth).toBe("2px");
    expect.soft(read.border, "the selection's edge is the subject's own").toBe(colours.selected);
    if (choice === "edge") {
      // The documentation's edge stands just inside the selection's: it starts where the border ends.
      expect.soft(read.doc).toMatchObject({ drawn: true, top: "0px", width: "2px", colour: colours.docsMark });
    } else {
      expect.soft(read.doc).toMatchObject({ drawn: true, top: "-9px", colour: colours.docsMark });
    }
    expect.soft(read.ring.drawn, "and the tests' ring").toBe(true);
  });

  test(`under ${choice === "edge" ? "Edge and Ring" : "Rings"} a card a hover fades sheds its marks by their opacity`, async ({ page }) => {
    test.setTimeout(90_000);
    await openGrid(page, choice);
    // A card's hover in the folder grid keeps the cards joined to it and fades every other (local.css).
    // Hover a card whose title sits inside the visible viewport at reading size so growing directories cannot push the hover target off-screen.
    const hoverTargetId = await page.evaluate(() => {
      const view = document.getElementById("map-container")!.getBoundingClientRect();
      for (const card of document.querySelectorAll<HTMLElement>("#map-container .node-card[data-id]")) {
        const title = card.querySelector<HTMLElement>(".node-title");
        if (!title) continue;
        const box = title.getBoundingClientRect();
        if (box.width > 0 && box.height > 0 && box.left >= view.left + 8 && box.right <= view.right - 8 && box.top >= view.top + 8 && box.bottom <= view.bottom - 8) {
          return card.dataset.id ?? null;
        }
      }
      return null;
    });
    expect(hoverTargetId, "at least one card title sits inside the viewport at reading size").not.toBeNull();
    await page.locator(`#map-container .node-card[data-id="${hoverTargetId}"] .node-title`).hover();
    await expect(page.locator("#map-container")).toHaveClass(/flow-hover/);
    await page.waitForTimeout(300);
    const { cards, colours } = await readMarks(page);
    const faded = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#map-container .node-card:not(.flow-lit)")].map(card => card.dataset.id ?? ""));
    const dimmed = cards.filter(card => faded.includes(card.id));
    expect(dimmed.some(card => card.kind === "tests" || card.kind === "both"), "a faded card is test-backed").toBe(true);
    expect(dimmed.some(card => card.kind === "docs" || card.kind === "both"), "a faded card is documented").toBe(true);
    for (const card of dimmed) {
      if (card.ring.drawn) expect.soft(card.ring.opacity, `${card.id}: its ring`).toBe("0");
      if (card.doc.drawn) expect.soft(card.doc.opacity, `${card.id}: its documentation's mark`).toBe("0");
      expect.soft(card.border, `${card.id}: its border is a card's`).toBe(colours.line);
    }
    await page.mouse.move(5, 795);
    await expect(page.locator("#map-container")).not.toHaveClass(/flow-hover/);
  });
}

test("no card's box changes between the two choices, and the Tuning choice is taken at once", async ({ page }) => {
  test.setTimeout(90_000);
  await openGrid(page, "edge");
  const boxes = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(card => {
    const box = card.getBoundingClientRect();
    return [card.dataset.id ?? "", [box.x, box.y, box.width, box.height].map(value => Math.round(value * 100) / 100)];
  })));
  const before = await boxes();
  // The lever as a viewer uses it: Tuning → 2D Layout → Backing Marks.
  await page.locator("#tuning-backing-marks").evaluate((select: HTMLSelectElement) => {
    select.value = "rings";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(page.locator("html")).toHaveAttribute("data-backing-marks", "rings");
  await page.waitForTimeout(300);
  expect(await boxes(), "every card where it stood, at its size").toEqual(before);
  const both = await page.locator(`#map-container .node-card[data-id="${SUBJECT}"]`).evaluate(card => getComputedStyle(card, "::after").top);
  expect(both, "the picture took the trial").toBe("-9px");
  // Saved as the other trials are, so that the next page opens in it.
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "{}").tuning?.localMap?.backingMarks, PERSISTED_UI_KEY)).toBe("rings");
});

async function zoomOut(page: Page, presses: number): Promise<void> {
  for (let press = 0; press < presses; press++) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await page.waitForTimeout(150);
  }
  await localMapSettled(page);
}

/** A mark's line on screen: its width at the camera's scale, and its colour's contrast against what it stands on. */
function lineOf(card: Marks, mark: "ring" | "doc"): { width: number; contrast: number } {
  const drawn = mark === "ring" ? card.ring : card.doc;
  // The tests' ring stands on its own wash over the map; the documentation's edge on the card.
  const behind = backdrop(mark === "ring" ? [...card.layers, drawn.background] : [...card.layers, card.background]);
  return { width: parseFloat(drawn.width) * card.scale, contrast: contrastRatio(parseColour(drawn.colour), behind) };
}

test("under Edge and Ring, at the farthest look, the tests' ring is a line as strong as the documented edge", async ({ page }) => {
  test.setTimeout(120_000);
  await openGrid(page, "edge");
  await zoomOut(page, 10);
  await expect(page.locator("#map-container")).toHaveAttribute("data-look", "overview");
  const { cards } = await readMarks(page);
  const rings = cards.filter(card => card.ring.drawn).map(card => ({ id: card.id, ...lineOf(card, "ring") }));
  const edges = cards.filter(card => card.doc.drawn).map(card => ({ id: card.id, ...lineOf(card, "doc") }));
  expect(rings.length).toBeGreaterThan(0);
  expect(edges.length).toBeGreaterThan(0);
  // Both held as a card's dots are, at the look's control scale: never thinner than about a pixel on screen, and the
  // ring no weaker than the edge by more than a tenth, in width or in contrast (the root's review, 2026-11-27).
  const edge = { width: Math.min(...edges.map(one => one.width)), contrast: Math.min(...edges.map(one => one.contrast)) };
  test.info().annotations.push({ type: "far lines", description: JSON.stringify({ ring: rings[0], edge: edges[0] }) });
  for (const one of edges) expect.soft(one.width, `${one.id}: the edge's width on screen`).toBeGreaterThanOrEqual(1);
  for (const one of rings) {
    expect.soft(one.width, `${one.id}: the ring's width on screen`).toBeGreaterThanOrEqual(1);
    expect.soft(one.width, `${one.id}: the ring as wide as the edge`).toBeGreaterThanOrEqual(edge.width * 0.9);
    expect.soft(one.contrast, `${one.id}: the ring as strong as the edge`).toBeGreaterThanOrEqual(edge.contrast * 0.9);
  }
  // And still clear of the card above or below it: rings of two stacked test-backed cards do not meet.
  for (const above of cards) for (const below of cards) {
    if (!above.ring.drawn || !below.ring.drawn || above === below) continue;
    const overlap = Math.min(above.box.right, below.box.right) - Math.max(above.box.left, below.box.left);
    const gap = below.box.top - above.box.bottom;
    if (overlap <= 0 || gap < 0 || gap > 60 * above.scale) continue;
    const reach = (card: Marks): number => (-parseFloat(card.ring.top) - parseFloat(card.borderWidth)) * card.scale;
    expect.soft(gap - reach(above) - reach(below), `${above.id} / ${below.id}: room between their rings on screen`).toBeGreaterThan(0.5);
  }
});

test("under Rings a card with both keeps two lines apart in the connections look, and wears the edge and the ring at the overview", async ({ page }) => {
  test.setTimeout(120_000);
  await openGrid(page, "rings");
  await zoomOut(page, 4);
  await expect(page.locator("#map-container")).toHaveAttribute("data-look", "connections");
  const connections = oneOfEach((await readMarks(page)).cards).both;
  const inner = lineOf(connections, "ring").width, outer = lineOf(connections, "doc").width;
  // The tests' ring ends where its box does; the documentation's ring begins its line's width inside its own box.
  const between = (-parseFloat(connections.doc.top) - parseFloat(connections.doc.width) - -parseFloat(connections.ring.top)) * connections.scale;
  test.info().annotations.push({ type: "connections", description: JSON.stringify({ inner, outer, between }) });
  expect.soft(inner, "the tests' ring, on screen").toBeGreaterThanOrEqual(1);
  expect.soft(outer, "the documentation's ring, on screen").toBeGreaterThanOrEqual(1);
  expect.soft(between, "the map between the two rings, on screen").toBeGreaterThanOrEqual(1);
  await zoomOut(page, 6);
  await expect(page.locator("#map-container")).toHaveAttribute("data-look", "overview");
  const { cards, colours } = await readMarks(page);
  const overview = oneOfEach(cards).both;
  // No room for two rings that stay apart: the documentation's mark is the card's own edge there, as under Edge and Ring.
  expect.soft(overview.doc).toMatchObject({ drawn: true, top: "-1px", colour: colours.docsMark });
  expect.soft(overview.ring).toMatchObject({ drawn: true, colour: colours.testsLine });
  expect.soft(lineOf(overview, "ring").width, "the tests' ring, on screen").toBeGreaterThanOrEqual(1);
  expect.soft(lineOf(overview, "doc").width, "the documentation's edge, on screen").toBeGreaterThanOrEqual(1);
});

/**
 * A file's backing marks do not depend on which kinds are switched on (the owner, 2026-11-27: "those rings are exactly
 * what should make the user _want_ to enable 'Show Tests' or other checkboxes. Those should be visible."): with Show Tests
 * off a tested file's card wears its ring and names no test, and switching Show Tests on adds the row naming its tests
 * and changes nothing of the ring.
 */
test("with Show Tests off a tested card wears its ring and no test chips; Show Tests on adds the chips and leaves the ring", async ({ page }) => {
  test.setTimeout(120_000);
  await seed(page, "edge");
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", openDirectories: new Set([CLIENT]), filters: { showTests: false, showAssets: false } })}`);
  const card = page.locator(`#map-container .node-card[data-id="${SUBJECT}"]`);
  await card.waitFor({ timeout: 60_000 });
  await localMapSettled(page);
  await page.mouse.move(5, 795);
  await expect(page.locator("#filter-toggle-tests")).not.toBeChecked();
  // No test file's card stands in the grid, and the tested card is ringed with nothing named inside it.
  expect(await page.locator("#map-container .node-card[data-id$='.test.ts']").count(), "Show Tests off hides the test files").toBe(0);
  const ring = (): Promise<{ classes: boolean; count: string | null; drawn: boolean; top: string; width: string; colour: string; chips: number }> => card.evaluate(element => {
    const before = getComputedStyle(element, "::before");
    return { classes: element.classList.contains("test-backed"), count: element.dataset.testCount ?? null, drawn: before.content !== "none",
      top: before.top, width: before.borderTopWidth, colour: before.borderTopColor, chips: element.querySelectorAll(".node-tests").length };
  });
  const off = await ring();
  expect(off, "the ring with Show Tests off").toMatchObject({ classes: true, drawn: true, chips: 0 });
  expect(Number(off.count), "the card counts the tests that use it").toBeGreaterThan(0);
  const { cards } = await readMarks(page);
  expect(cards.filter(one => one.kind === "tests" || one.kind === "both").length, "other tested cards are ringed too").toBeGreaterThan(1);
  // Show Tests on, as a person presses it in the sidebar.
  await page.locator("#filter-toggle-tests").evaluate((input: HTMLInputElement) => { input.checked = true; input.dispatchEvent(new Event("change", { bubbles: true })); });
  await expect.poll(async () => (await ring()).chips, { timeout: 30_000, message: "the row naming the tests" }).toBe(1);
  await localMapSettled(page);
  const on = await ring();
  expect({ ...on, chips: 0 }, "the ring is the same with Show Tests on").toEqual({ ...off, chips: 0 });
});
