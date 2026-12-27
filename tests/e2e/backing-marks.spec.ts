import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { backdrop, contrastRatio, parseColour } from "./contrast";
import { folderAddress, linkCode } from "./link-state";
import { parkPointer } from "./shell-nav";
import { localMapSettled } from "./still-picture";

/**
 * How a 2D card marks its backing (settled on Edge and ring, 2026-12-06). Read from the page as the browser computed it,
 * on this repository's own folder grid of `packages/explorer/src/client`, which holds cards of all four kinds. Each fact
 * has one mark of its own kind: the ring outside the card is the tests', the card's own edge is the documentation's, and
 * a card with both wears both. The marks rest quietly and come forward on the card a person looks at, a card a hover
 * fades sheds them, and no card's box changes for a mark.
 */

test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

const CLIENT = "packages/explorer/src/client";
const SUBJECT = `${CLIENT}/palette.ts`;

/** The folder grid of the client directory, at reading size. */
async function openGrid(page: Page): Promise<void> {
  await seed(page);
  await page.goto(`/?s=${linkCode({ start: "cards", held: [folderAddress(CLIENT)] })}`);
  await page.locator(`#map-container .node-card[data-id="${SUBJECT}"]`).waitFor({ timeout: 60_000 });
  await localMapSettled(page);
  await parkPointer(page);
}

async function seed(page: Page): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { searchStarts: 0, moveMs: 0 } } })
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
      for (let layer = card.parentElement; layer; layer = layer.parentElement) {
        const outline = layer.querySelector(":scope > .local-membrane > .local-membrane-shape");
        layers.unshift(getComputedStyle(layer).backgroundColor, ...(outline ? [getComputedStyle(outline).fill] : []));
      }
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

test("each fact has one mark: the ring outside the card is the tests', the card's own edge the documentation's", async ({ page }) => {
  test.setTimeout(90_000);
  await openGrid(page);
  await expect(page.locator("#tuning-backing-marks")).toHaveCount(0);
  const { cards, colours } = await readMarks(page);
  const card = oneOfEach(cards);
  // Neither: no ring and no edge of its own, the card's border as any card's.
  expect.soft(card.neither.ring.drawn, "a card with neither wears no ring").toBe(false);
  expect.soft(card.neither.doc.drawn, "a card with neither wears no documented edge").toBe(false);
  // Test-backed: the ring a little way out, its line 2 px as the edge is, and only that; the card's own edge stays a
  // card's.
  for (const which of ["tests", "both"] as const) {
    expect.soft(card[which].ring, `${which}: the tests' ring`).toMatchObject({ drawn: true, top: "-5px", width: "2px", colour: colours.testsLine });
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

test("a held card wears both marks as any card does, quiet until it is looked at", async ({ page }) => {
  test.setTimeout(90_000);
  await seed(page);
  await page.goto(`/?s=${linkCode({ start: "cards", subject: SUBJECT })}`);
  const subject = page.locator(`#map-container .node-card.local-focus[data-id="${SUBJECT}"]`);
  await subject.waitFor({ timeout: 60_000 });
  await localMapSettled(page);
  await parkPointer(page);
  const marks = async (): Promise<Marks> => (await readMarks(page)).cards.find(card => card.subject)!;
  const { colours } = await readMarks(page);
  await expect.poll(async () => Number((await marks()).ring.opacity)).toBeLessThan(0.5);
  const rest = await marks();
  expect(rest.kind, "palette.ts is test-backed and documented").toBe("both");
  expect.soft(rest.borderWidth, "no mark resizes the card").toBe("1px");
  expect.soft(rest.ring).toMatchObject({ drawn: true, width: "2px", colour: colours.testsLine });
  expect.soft(rest.doc).toMatchObject({ drawn: true, width: "2px", colour: colours.docsMark });
  expect.soft(rest.doc.opacity, "both rest alike").toBe(rest.ring.opacity);
  await subject.locator(".node-title").hover();
  await expect.poll(async () => { const now = await marks(); return [now.ring.opacity, now.doc.opacity]; }).toEqual(["1", "1"]);
});

test("a card a hover fades sheds its marks by their opacity", async ({ page }) => {
  test.setTimeout(90_000);
  await openGrid(page);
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
  await parkPointer(page);
  await expect(page.locator("#map-container")).not.toHaveClass(/flow-hover/);
});

/** As far out as the picture is still read: one press more steps back from it, out to the board (passage.spec.ts). */
async function zoomFarOut(page: Page): Promise<void> {
  const map = page.locator("#view-map"), press = (name: string) => page.getByRole("button", { name, exact: true }).click().then(() => page.waitForTimeout(150));
  for (let i = 0; i < 20 && !await map.evaluate(view => view.hasAttribute("data-stepped-back")); i++) await press("Zoom Out");
  await press("Zoom In");
  await expect(map).not.toHaveAttribute("data-stepped-back");
  await localMapSettled(page);
}

/** A mark's line on screen: its width at the camera's scale, and its colour's contrast against what it stands on. */
function lineOf(card: Marks, mark: "ring" | "doc"): { width: number; contrast: number } {
  const drawn = mark === "ring" ? card.ring : card.doc;
  // The tests' ring stands on its own wash over the map; the documentation's edge on the card.
  const behind = backdrop(mark === "ring" ? [...card.layers, drawn.background] : [...card.layers, card.background]);
  return { width: parseFloat(drawn.width) * card.scale, contrast: contrastRatio(parseColour(drawn.colour), behind) };
}

test("at far zoom, the tests' ring and documented edge keep equal card-space stroke and stay clear of neighbouring cards", async ({ page }) => {
  test.setTimeout(120_000);
  await openGrid(page);
  await zoomFarOut(page);
  const { cards } = await readMarks(page);
  const rings = cards.filter(card => card.ring.drawn).map(card => ({ id: card.id, ...lineOf(card, "ring") }));
  const edges = cards.filter(card => card.doc.drawn).map(card => ({ id: card.id, ...lineOf(card, "doc") }));
  expect(rings.length).toBeGreaterThan(0);
  expect(edges.length).toBeGreaterThan(0);
  // Both marks carry a constant 2 px card-space stroke scaling cleanly with the GPU camera transform.
  const edge = { width: Math.min(...edges.map(one => one.width)), contrast: Math.min(...edges.map(one => one.contrast)) };
  test.info().annotations.push({ type: "far lines", description: JSON.stringify({ ring: rings[0], edge: edges[0] }) });
  for (const one of rings) {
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

/**
 * A file's backing marks do not depend on which kinds are switched on (the owner, 2026-11-27: "those rings are exactly
 * what should make the user _want_ to enable 'Show Tests' or other checkboxes. Those should be visible."): with Show Tests
 * off a tested file's card wears its ring and names no test, and switching Show Tests on names its tests on the held card
 * and changes nothing of the ring.
 */
test("with Show Tests off a tested card wears its ring and no test chips; Show Tests on adds the chips and leaves the ring", async ({ page }) => {
  test.setTimeout(120_000);
  await seed(page);
  await page.goto(`/?s=${linkCode({ start: "cards", subject: SUBJECT, display: { tests: false, assets: false } })}`);
  const card = page.locator(`#map-container .node-card[data-id="${SUBJECT}"]`);
  await card.waitFor({ timeout: 60_000 });
  await localMapSettled(page);
  await parkPointer(page);
  await expect(page.locator("#filter-toggle-tests")).not.toBeChecked();
  // No test file's card stands beside it, and the tested card is ringed with nothing named inside it.
  expect(await page.locator("#map-container .node-card[data-id$='.test.ts']").count(), "Show Tests off hides the test files").toBe(0);
  const ring = (): Promise<{ classes: boolean; count: string | null; drawn: boolean; top: string; width: string; colour: string; chips: number }> => card.evaluate(element => {
    const before = getComputedStyle(element, "::before");
    return { classes: element.classList.contains("test-backed"), count: element.dataset.testCount ?? null, drawn: before.content !== "none",
      top: before.top, width: before.borderTopWidth, colour: before.borderTopColor, chips: element.querySelectorAll(".node-tests").length };
  });
  const off = await ring();
  expect(off, "the ring with Show Tests off").toMatchObject({ classes: true, drawn: true, chips: 0 });
  expect(Number(off.count), "the card counts the tests that use it").toBeGreaterThan(0);
  // Show Tests on, as a person presses it in the key.
  await page.locator("#filter-toggle-tests").evaluate((input: HTMLInputElement) => { input.checked = true; input.dispatchEvent(new Event("change", { bubbles: true })); });
  await expect.poll(async () => (await ring()).chips, { timeout: 30_000, message: "the row naming the tests" }).toBe(1);
  await localMapSettled(page);
  const on = await ring();
  expect({ ...on, chips: 0 }, "the ring is the same with Show Tests on").toEqual({ ...off, chips: 0 });
  // So does every other tested file of its folder, with Show Tests off.
  await page.goto(`/?s=${linkCode({ start: "cards", held: [`${CLIENT}/`], display: { tests: false, assets: false } })}`);
  await localMapSettled(page);
  const { cards } = await readMarks(page);
  expect(cards.filter(one => one.kind === "tests" || one.kind === "both").length, "other tested cards are ringed too").toBeGreaterThan(1);
});
