import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { BackingMarks } from "../../packages/explorer/src/client/types";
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
  ring: { drawn: boolean; top: string; width: string; colour: string; opacity: string };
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
      testsRing: computed(`rgba(${token("--has-tests-mark-rgb")}, 0.85)`),
      docsRing: computed(`rgba(${token("--has-docs-mark-rgb")}, 0.9)`),
      line: computed(token("--line-interactive")),
      selected: computed(token("--state-selected")),
      transparent: computed("transparent")
    };
    probe.remove();
    const cards = [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(card => {
      const own = getComputedStyle(card), before = getComputedStyle(card, "::before"), after = getComputedStyle(card, "::after");
      const tests = card.classList.contains("test-backed"), docs = card.classList.contains("doc-backed");
      return {
        id: card.dataset.id ?? "",
        kind: (tests && docs ? "both" : tests ? "tests" : docs ? "docs" : "neither") as "neither" | "tests" | "docs" | "both",
        subject: card.classList.contains("local-focus"),
        border: own.borderTopColor,
        borderWidth: own.borderTopWidth,
        ring: { drawn: before.content !== "none", top: before.top, width: before.borderTopWidth, colour: before.borderTopColor, opacity: before.opacity },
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
  // Test-backed: the ring 8 px out, and only that; the card's own edge stays a card's.
  for (const which of ["tests", "both"] as const) {
    expect.soft(card[which].ring, `${which}: the tests' ring`).toMatchObject({ drawn: true, top: "-8px", width: "1px", colour: colours.testsBorder });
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
  // One kind: its own ring 8 px out and the card's border in its colour, as both were drawn until 2026-11-27.
  expect.soft(card.tests.ring).toMatchObject({ drawn: true, top: "-8px", width: "1px", colour: colours.testsBorder });
  expect.soft(card.tests.border).toBe(colours.testsBorder);
  expect.soft(card.tests.doc.drawn).toBe(false);
  expect.soft(card.docs.doc).toMatchObject({ drawn: true, top: "-8px", width: "1px", colour: colours.docsBorder, zIndex: "-1" });
  expect.soft(card.docs.doc.shadow, "a lone documented ring glows").not.toBe("none");
  expect.soft(card.docs.border).toBe(colours.docsBorder);
  expect.soft(card.docs.ring.drawn).toBe(false);
  // Both: two rings of equal weight, heavier than a lone ring, the tests' inside, one glow round the whole.
  expect.soft(card.both.ring).toMatchObject({ drawn: true, top: "-5px", width: "2px", colour: colours.testsRing });
  expect.soft(card.both.doc).toMatchObject({ drawn: true, top: "-9px", width: "2px", colour: colours.docsRing, background: colours.transparent, zIndex: "-1" });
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
      return { id: card.dataset.id ?? "", box, scale, reach: -parseFloat(getComputedStyle(card, "::after").top) };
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
      expect.soft(read.doc).toMatchObject({ drawn: true, top: "-9px", colour: colours.docsRing });
    }
    expect.soft(read.ring.drawn, "and the tests' ring").toBe(true);
  });

  test(`under ${choice === "edge" ? "Edge and Ring" : "Rings"} a card a hover fades sheds its marks by their opacity`, async ({ page }) => {
    test.setTimeout(90_000);
    await openGrid(page, choice);
    // A card's hover in the folder grid keeps the cards joined to it and fades every other (local.css).
    await page.locator(`#map-container .node-card[data-id="${SUBJECT}"] .node-title`).hover();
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

test("under Edge and Ring the documented edge stays an edge in its colour at the farthest look", async ({ page }) => {
  test.setTimeout(120_000);
  await openGrid(page, "edge");
  for (let press = 0; press < 10; press++) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await page.waitForTimeout(150);
  }
  await localMapSettled(page);
  await expect(page.locator("#map-container")).toHaveAttribute("data-look", "overview");
  const edges = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#map-container .node-card.doc-backed")].map(card => {
    const scale = card.getBoundingClientRect().width / card.offsetWidth;
    return { id: card.dataset.id ?? "", onScreen: parseFloat(getComputedStyle(card, "::after").borderTopWidth) * scale };
  }));
  expect(edges.length).toBeGreaterThan(0);
  // Held as a card's dots are, at the look's control scale: never thinner than a pixel on screen.
  for (const edge of edges) expect.soft(edge.onScreen, `${edge.id}: the edge's width on screen`).toBeGreaterThanOrEqual(1);
});
