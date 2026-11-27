import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { cameToRest, observeGraph, renderedNodes } from "./force-graph-observation";
import { currentSnapshot } from "./search-bar";

/**
 * A second press on a sphere takes back exactly what the first did (2026-11-27). The owner, on a link that selected
 * `palette.ts` without pinning it: "Clicking to pin makes no visible change, and clicking again to unpin makes it all
 * disappear." The second press released the pin and dropped the subject with it, and the picture became the Connections
 * start. Now a press on a pinned file takes back that pin alone, as the 2D card's Pin pressed again does, so from the
 * subject not pinned, press and press return to the subject not pinned; from nothing asked about, press and press return
 * to the start; from the subject pinned, press and press return to it pinned; and a press on a file discovered through
 * Inspect, not pinned, lets the discovery go and keeps the subject. Each state is read from the address and from what
 * the page drew.
 */
test.use({ viewport: { width: 1440, height: 900 } });

const PALETTE = "packages/explorer/src/client/palette.ts";

async function settled(page: Page, label: string): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", /true|false/, { timeout: 60_000 });
  await cameToRest(page, { label, substeps: 6000, seconds: 60 });
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-building", /./, { timeout: 30_000 });
}

/** What a press can change: the subject, the pins, the discovery and the reader, as the address carries them. */
const asked = (page: Page) => {
  const { selectedNodeId, pinSet, discovery, inspection } = currentSnapshot(page);
  return { selectedNodeId, pins: pinSet.entries.map(pin => pin.nodeId), discovery: discovery ?? null, inspection: inspection ?? null };
};
const drawn = async (page: Page): Promise<string[]> => (await renderedNodes(page)).map(node => node.id).sort();

/** Press a sphere where it is drawn, as a person does: at its centre, once the map's one picker says the sphere is there. */
async function press(page: Page, id: string, label: string): Promise<void> {
  const sphere = (await renderedNodes(page)).find(node => node.id === id);
  expect(sphere, `${id} is drawn, to be pressed`).toBeDefined();
  const picked = await page.evaluate(({ x, y }) => (window as unknown as { renderedGraph?: { scene: { userData: { spatialPick?(x: number, y: number): string | null } } } })
    .renderedGraph?.scene.userData.spatialPick?.(x, y) ?? null, { x: sphere!.x, y: sphere!.y });
  expect(picked, `a press at ${id}'s centre takes ${id}`).toBe(id);
  await page.mouse.move(sphere!.x, sphere!.y);
  await page.mouse.click(sphere!.x, sphere!.y);
  await settled(page, label);
  await page.mouse.move(5, 5);
}

async function arrive(page: Page, state: Partial<UrlStateSnapshot>, label: string): Promise<void> {
  await observeGraph(page);
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "connections", ...state })}`);
  await settled(page, label);
  await page.mouse.move(5, 5);
}

test("from the subject not pinned, a press pins it and a second press returns to the subject not pinned, the picture as it was", async ({ page }) => {
  test.setTimeout(120_000);
  await arrive(page, { selectedNodeId: PALETTE }, "palette.ts selected, not pinned");
  const before = { asked: asked(page), drawn: await drawn(page) };
  expect(before.asked).toMatchObject({ selectedNodeId: PALETTE, pins: [] });
  await press(page, PALETTE, "after one press");
  expect(asked(page), "one press pins the subject and keeps it the subject").toMatchObject({ selectedNodeId: PALETTE, pins: [PALETTE] });
  await press(page, PALETTE, "after a second press");
  expect(asked(page), "a second press takes back the pin and nothing else").toEqual(before.asked);
  expect(await drawn(page), "the picture is the one the link drew").toEqual(before.drawn);
});

test("from nothing asked about, a press on a seed pins it and a second press returns to the start", async ({ page }) => {
  test.setTimeout(150_000);
  await arrive(page, {}, "the Connections start");
  const before = { asked: asked(page), drawn: await drawn(page) };
  expect(before.asked).toMatchObject({ selectedNodeId: null, pins: [] });
  // The nearest seed a press at its centre takes, whichever the camera shows nearest.
  const seeds = (await renderedNodes(page)).filter(node => !node.id.includes(":") && node.depth > -1 && node.depth < 1).sort((a, b) => a.distance - b.distance);
  let seed: string | undefined;
  for (const node of seeds) {
    const picked = await page.evaluate(({ x, y }) => (window as unknown as { renderedGraph?: { scene: { userData: { spatialPick?(x: number, y: number): string | null } } } })
      .renderedGraph?.scene.userData.spatialPick?.(x, y) ?? null, { x: node.x, y: node.y });
    if (picked === node.id) { seed = node.id; break; }
  }
  expect(seed, "a seed of the start can be pressed at its centre").toBeDefined();
  await press(page, seed!, "a seed pressed");
  expect(asked(page)).toMatchObject({ selectedNodeId: null, pins: [seed] });
  await press(page, seed!, "the seed pressed again");
  expect(asked(page)).toEqual(before.asked);
  expect(await drawn(page), "the start again").toEqual(before.drawn);
});

test("from the subject pinned, a press takes back the pin and keeps the subject, and a second press pins it again", async ({ page }) => {
  test.setTimeout(120_000);
  await arrive(page, { selectedNodeId: PALETTE, pinSet: { entries: [{ nodeId: PALETTE, symbol: "*" }] } }, "palette.ts selected and pinned");
  const before = { asked: asked(page), drawn: await drawn(page) };
  await press(page, PALETTE, "after one press");
  expect(asked(page)).toMatchObject({ selectedNodeId: PALETTE, pins: [] });
  expect(await drawn(page), "still the subject: the picture stands").toEqual(before.drawn);
  await press(page, PALETTE, "after a second press");
  expect(asked(page)).toEqual(before.asked);
});

/** A sphere's name as drawn: shown or not, whether it carries the pin's glyph, and whether the glyph is drawn in the pressed colour. */
const nameOf = (page: Page, id: string) => page.evaluate(id => {
  const label = [...document.querySelectorAll<HTMLElement>("#graph-svg .force-graph-label, #graph-svg .force-graph-focus")]
    .find(each => each.dataset.nodeId === id && !each.hidden);
  if (!label) return null;
  const glyph = label.querySelector<HTMLElement>(".force-graph-pin");
  const box = glyph?.getBoundingClientRect();
  return { text: label.textContent, subject: label.classList.contains("force-graph-focus"), pressed: label.getAttribute("aria-pressed"),
    glyph: !!glyph && !!box && box.width >= 10 && box.height >= 10, after: !!glyph && label.lastElementChild === glyph,
    colour: glyph ? getComputedStyle(glyph).color : null, selected: getComputedStyle(document.documentElement).getPropertyValue("--state-selected").trim() };
}, id);

test("a pinned sphere's name carries the pin's glyph after its words, the subject's only while it is pinned, and a second press takes it away", async ({ page }) => {
  test.setTimeout(120_000);
  const TYPES = "packages/explorer/src/client/types.ts";
  // palette.ts the subject and not pinned; types.ts pinned beside it: the subject's name and a pin's name side by side.
  await arrive(page, { selectedNodeId: PALETTE, pinSet: { entries: [{ nodeId: TYPES, symbol: "*" }] } }, "palette.ts selected, types.ts pinned");
  const subject = await nameOf(page, PALETTE), pin = await nameOf(page, TYPES);
  expect(subject, "the subject is named at rest").toMatchObject({ text: "palette.ts", subject: true, glyph: false, pressed: "false" });
  expect(pin, "a pinned file is named at rest, with the pin's glyph after its words").toMatchObject({ text: "types.ts", subject: false, glyph: true, after: true, pressed: "true" });
  // The glyph wears the colour a pressed Pin wears, the selection's, and no colour of its own.
  const probe = await page.evaluate(colour => { const swatch = document.createElement("span"); swatch.style.color = colour; document.body.append(swatch); const drawn = getComputedStyle(swatch).color; swatch.remove(); return drawn; }, pin!.selected);
  expect(pin!.colour).toBe(probe);
  await press(page, PALETTE, "the subject pressed");
  expect(await nameOf(page, PALETTE), "pinned, the subject's name carries the glyph too").toMatchObject({ text: "palette.ts", subject: true, glyph: true, after: true, pressed: "true" });
  await press(page, PALETTE, "the subject pressed again");
  expect(await nameOf(page, PALETTE), "a second press takes the glyph away with the pin").toMatchObject({ text: "palette.ts", subject: true, glyph: false, pressed: "false" });
  expect(await nameOf(page, TYPES), "and leaves the other pin's").toMatchObject({ glyph: true });
});

test("a press on a file discovered through Inspect, not pinned, lets the discovery go and keeps the subject and the pins", async ({ page }) => {
  test.setTimeout(120_000);
  // types.ts selected and pinned; palette.ts discovered, as More's Inspect leaves it once the reader is closed.
  const TYPES = "packages/explorer/src/client/types.ts";
  await arrive(page, { selectedNodeId: TYPES, pinSet: { entries: [{ nodeId: TYPES, symbol: "*" }] }, discovery: { kind: "file", nodeId: PALETTE } }, "palette.ts discovered");
  expect(asked(page)).toMatchObject({ selectedNodeId: TYPES, pins: [TYPES], discovery: { kind: "file", nodeId: PALETTE } });
  await press(page, PALETTE, "palette.ts pressed");
  expect(asked(page)).toMatchObject({ selectedNodeId: TYPES, pins: [TYPES], discovery: null });
});
