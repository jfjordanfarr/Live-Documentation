import { expect, test, type Page } from "@playwright/test";

import { cameToRest, observeGraph, rayAt, renderedNodes } from "./force-graph-observation";
import { filesHeld, type LinkAsk, linkCode, linkOf } from "./link-state";

/**
 * Pressing an unpinned 3D sphere pins it; pressing the already-active pinned sphere again keeps its pin intact (including
 * any symbol-level pin) and opens the Evidence Reader instead of silently unpinning (2026-12-17, superseding the
 * 2026-11-27 toggle-off rule so users cannot accidentally downgrade or drop pins). Explicit `Unpin file` in the reader
 * (or the Pin Tray / action menu) takes back that pin alone, preserving the subject. A press on a file discovered through
 * Inspect, not pinned, still lets the discovery go and keeps the subject and pins. Each state is read from the address
 * and from what the page drew.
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
  const link = linkOf(page);
  return { subject: link.subject, pins: filesHeld(link), found: link.found ?? null, read: link.read };
};
const drawn = async (page: Page): Promise<string[]> => (await renderedNodes(page)).map(node => node.id).sort();

/** A press must reach the canvas and pick this file, including after the first press changes the view. */
async function press(page: Page, id: string, label: string): Promise<void> {
  const sphere = (await renderedNodes(page)).find(node => node.id === id);
  expect(sphere, `${id} is drawn, to be pressed`).toBeDefined();
  const [hit] = await rayAt(page, [sphere!]);
  expect(hit.pick, `the 3D picker takes ${id} at its centre`).toBe(id);
  expect(hit.canvas, `no label or control covers ${id}'s centre`).toBe(true);
  await page.mouse.move(sphere!.x, sphere!.y);
  await page.mouse.click(sphere!.x, sphere!.y);
  await settled(page, label);
  await page.mouse.move(5, 5);
}

async function arrive(page: Page, state: LinkAsk, label: string): Promise<void> {
  await observeGraph(page);
  await page.goto(`/?s=${linkCode({ start: "room", room: "flow", ...state })}`);
  await settled(page, label);
  await page.mouse.move(5, 5);
}

async function unpinViaReader(page: Page, label: string): Promise<void> {
  const reader = page.locator("#detail-panel");
  await expect(reader).toHaveClass(/\bvisible\b/, { timeout: 10_000 });
  await reader.getByRole("button", { name: "Unpin file", exact: true }).click();
  await reader.getByRole("button", { name: "Close details", exact: true }).click();
  await expect(reader).not.toHaveClass(/\bvisible\b/, { timeout: 10_000 });
  await settled(page, label);
  await page.mouse.move(5, 5);
}

test("from the subject not pinned, a press pins it, a second press inspects without dropping the pin, and Unpin returns to the start", async ({ page }) => {
  test.setTimeout(120_000);
  await arrive(page, { subject: PALETTE }, "palette.ts selected, not pinned");
  const before = { asked: asked(page), drawn: await drawn(page) };
  expect(before.asked).toMatchObject({ subject: PALETTE, pins: [] });
  await press(page, PALETTE, "after one press");
  expect(asked(page), "one press pins the subject and keeps it the subject").toMatchObject({ subject: PALETTE, pins: [PALETTE] });
  await press(page, PALETTE, "after a second press");
  expect(asked(page), "a second press keeps the pin intact and opens the reader").toMatchObject({ subject: PALETTE, pins: [PALETTE] });
  await expect(page.locator("#detail-panel")).toHaveClass(/\bvisible\b/);
  await unpinViaReader(page, "after explicit Unpin");
  expect(asked(page), "explicit Unpin takes back the pin and nothing else").toEqual(before.asked);
  expect(await drawn(page), "the picture is the one the link drew").toEqual(before.drawn);
});

test("from nothing asked about, a press on a seed pins it, a second press opens the reader, and Unpin returns to the start", async ({ page }) => {
  test.setTimeout(150_000);
  await arrive(page, {}, "the Connections start");
  const before = { asked: asked(page), drawn: await drawn(page) };
  expect(before.asked).toMatchObject({ subject: null, pins: [] });
  // A cluster's label can lie over a seed, and only a press on the canvas reaches the 3D picker. A speck of the background
  // beside a group gives the pointer up to the group (`nodeAt`), so a seed to press is one whose own actions a rest on it offers.
  const seeds = (await renderedNodes(page)).filter(node => !node.id.includes(":") && node.depth > -1 && node.depth < 1).sort((a, b) => a.distance - b.distance);
  let seed: string | undefined;
  for (const node of seeds) {
    const [hit] = await rayAt(page, [node]);
    if (!hit.canvas || hit.pick !== node.id) continue;
    await page.mouse.move(node.x, node.y);
    await page.waitForTimeout(400);
    if (await page.locator(".force-graph-actions:not([hidden])").evaluateAll((strips, id) => strips.some(strip => (strip as HTMLElement).dataset.nodeId === id), node.id)) { seed = node.id; break; }
  }
  expect(seed, "a seed of the start can be pressed at its centre").toBeDefined();
  await page.mouse.move(5, 5);
  await press(page, seed!, "a seed pressed");
  expect(asked(page)).toMatchObject({ subject: null, pins: [seed] });
  await press(page, seed!, "the seed pressed again");
  expect(asked(page)).toMatchObject({ subject: null, pins: [seed] });
  await expect(page.locator("#detail-panel")).toHaveClass(/\bvisible\b/);
  await unpinViaReader(page, "the seed unpinned via reader");
  expect(asked(page)).toEqual(before.asked);
  expect(await drawn(page), "the start again").toEqual(before.drawn);
});

test("from the subject pinned, a press opens the reader while keeping the pin, explicit Unpin releases it, and a press pins it again", async ({ page }) => {
  test.setTimeout(120_000);
  await arrive(page, { subject: PALETTE, held: [PALETTE] }, "palette.ts selected and pinned");
  const before = { asked: asked(page), drawn: await drawn(page) };
  await press(page, PALETTE, "after one press");
  expect(asked(page)).toMatchObject({ subject: PALETTE, pins: [PALETTE] });
  await expect(page.locator("#detail-panel")).toHaveClass(/\bvisible\b/);
  await unpinViaReader(page, "after explicit Unpin");
  expect(asked(page)).toMatchObject({ subject: PALETTE, pins: [] });
  expect(await drawn(page), "still the subject: the picture stands").toEqual(before.drawn);
  await press(page, PALETTE, "after re-pin press");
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

test("a pinned sphere's name carries the pin's glyph after its words, a second press keeps it and opens the reader, and Unpin takes it away", async ({ page }) => {
  test.setTimeout(120_000);
  const TYPES = "packages/explorer/src/client/types.ts";
  // palette.ts the subject and not pinned; types.ts pinned beside it: the subject's name and a pin's name side by side.
  await arrive(page, { subject: PALETTE, held: [TYPES] }, "palette.ts selected, types.ts pinned");
  const subject = await nameOf(page, PALETTE), pin = await nameOf(page, TYPES);
  expect(subject, "the subject is named at rest").toMatchObject({ text: "client/palette.ts", subject: true, glyph: false, pressed: "false" });
  expect(pin, "a pinned file is named at rest, with the pin's glyph after its words").toMatchObject({ text: "client/types.ts", subject: false, glyph: true, after: true, pressed: "true" });
  // The glyph wears the colour a pressed Pin wears, the selection's, and no colour of its own.
  const probe = await page.evaluate(colour => { const swatch = document.createElement("span"); swatch.style.color = colour; document.body.append(swatch); const drawn = getComputedStyle(swatch).color; swatch.remove(); return drawn; }, pin!.selected);
  expect(pin!.colour).toBe(probe);
  await press(page, PALETTE, "the subject pressed");
  expect(await nameOf(page, PALETTE), "pinned, the subject's name carries the glyph too").toMatchObject({ text: "client/palette.ts", subject: true, glyph: true, after: true, pressed: "true" });
  await press(page, PALETTE, "the subject pressed again");
  expect(await nameOf(page, PALETTE), "a second press keeps the glyph and pin while opening the reader").toMatchObject({ text: "client/palette.ts", subject: true, glyph: true, pressed: "true" });
  await unpinViaReader(page, "the subject unpinned via reader");
  expect(await nameOf(page, PALETTE), "explicit Unpin takes the glyph away with the pin").toMatchObject({ text: "client/palette.ts", subject: true, glyph: false, pressed: "false" });
  expect(await nameOf(page, TYPES), "and leaves the other pin's").toMatchObject({ glyph: true });
});

test("a press on a file discovered through Inspect, not pinned, lets the discovery go and keeps the subject and the pins", async ({ page }) => {
  test.setTimeout(120_000);
  // types.ts selected and pinned; palette.ts discovered, as More's Inspect leaves it once the reader is closed.
  const TYPES = "packages/explorer/src/client/types.ts";
  await arrive(page, { subject: TYPES, held: [TYPES], found: PALETTE }, "palette.ts discovered");
  expect(asked(page)).toMatchObject({ subject: TYPES, pins: [TYPES], found: PALETTE });
  await press(page, PALETTE, "palette.ts pressed");
  expect(asked(page)).toMatchObject({ subject: TYPES, pins: [TYPES], found: null });
});
