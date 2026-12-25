import { expect, test, type Page } from "@playwright/test";

import type { LiveDocGraph } from "../../packages/engine/src/live-docs/graph";
import type { StaticExplorerData } from "../../packages/explorer/src/shared/staticExplorerData";
import { AA_SMALL_TEXT, backdrop, contrastRatio, parseColour } from "./contrast";
import { describeFaults, overlapsAmong, textBoxes, truncations } from "./design-audit";
import { linkCode } from "./link-state";
import { LOCAL_MAP, localMapStill } from "./still-picture";

/**
 * The names of a held file that nothing in the scan touches. They stand in their place among the others, quieter and
 * still easy to read, so that a person sees at a glance what is used and what is not, and a file of many such names
 * (the owner's "holy moly" before a card of 138 rows, 2026-11-23) opens a level at a time without a word cut or covered.
 */
const FILE = "packages/engine/src/live-docs/pathfind.ts";
const OWNERS = "tests/integration/programs/powershell/rollout/expected/powershell-ast.json";

test.use({ viewport: { width: 1440, height: 900 } });

const card = (page: Page, file: string) => page.locator(`#map-container .node-card[data-id="${file}"]`);

async function open(page: Page, file: string): Promise<void> {
  await page.goto(`/?s=${linkCode({ start: "cards", held: [file] })}`);
  await card(page, file).waitFor();
  await localMapStill(page);
}

/**
 * The oracle: the file's symbols that no edge of the engine's graph touches, read from the bundle's graph itself rather
 * than the Explorer's projection of it. A symbol is touched when an edge of another file names it as its target, when
 * an edge of its own carries it to another file, or when a reference ties it to another symbol of its file, by a link to
 * the file itself or by a bare type name that is the name of one of its symbols.
 */
async function oracle(page: Page): Promise<{ connected: string[]; unconnected: string[] }> {
  const graph = ((await (await page.request.get("/explorer-data.json")).json()) as StaticExplorerData).graph as LiveDocGraph;
  const file = graph.files[FILE], symbols = file.symbols.map(symbol => ({ ...symbol, slug: symbol.slug ?? "" }));
  expect(symbols.every(symbol => symbol.slug), "every symbol of the file has a slug, which is how an edge names it").toBe(true);
  const touched = new Set<string>(), slugOf = new Map(symbols.map(symbol => [symbol.name, symbol.slug]));
  for (const other of Object.values(graph.files)) for (const edge of other.edges) {
    if (edge.to === FILE && edge.toSymbol) touched.add(edge.toSymbol);
  }
  for (const edge of file.edges) if (edge.from && edge.to) touched.add(edge.from);
  for (const symbol of symbols) for (const line of symbol.references) {
    for (const type of line.role === "Parameters" ? line.parameters.flatMap(parameter => parameter.types) : line.types) {
      if (type.to || !slugOf.has(type.name)) continue;
      touched.add(symbol.slug);
      touched.add(slugOf.get(type.name)!);
    }
  }
  const names = (wanted: boolean): string[] => symbols.filter(symbol => touched.has(symbol.slug) === wanted).map(symbol => symbol.name).sort();
  const answer = { connected: names(true), unconnected: names(false) };
  expect(answer.connected.length, "names that something touches").toBeGreaterThan(0);
  expect(answer.unconnected.length, "names that nothing touches").toBeGreaterThan(0);
  return answer;
}

test("the names nothing touches are quieter than the rest, readable, and exactly those the scan says", async ({ page }) => {
  await open(page, FILE);
  const { connected, unconnected } = await oracle(page);
  const rows = await card(page, FILE).evaluate(element => [...element.querySelectorAll<HTMLElement>(".symbol-row:not(.internals-row)")].map(row => {
    const label = row.querySelector<HTMLElement>(".symbol-label")!, layers: string[] = [];
    let opacity = 1;
    for (let layer: Element | null = label; layer; layer = layer.parentElement) {
      layers.unshift(getComputedStyle(layer).backgroundColor);
      opacity *= Number(getComputedStyle(layer).opacity);
    }
    return { symbol: row.dataset.symbol!, quiet: row.classList.contains("thing-alone"), colour: getComputedStyle(label).color, layers, opacity };
  }));
  expect(rows.map(row => row.symbol).sort(), "every name stands on the card").toEqual([...connected, ...unconnected].sort());
  expect(rows.filter(row => row.quiet).map(row => row.symbol).sort()).toEqual(unconnected);
  const contrast = (quiet: boolean): number[] => rows.filter(row => row.quiet === quiet).map(row => {
    expect(row.opacity, "a quiet name is a colour, never a fade").toBe(1);
    return contrastRatio(parseColour(row.colour), backdrop(row.layers));
  });
  expect(Math.max(...contrast(true)), "quieter than any name in use").toBeLessThan(Math.min(...contrast(false)));
  expect(Math.min(...contrast(true)), "and still meets WCAG AA").toBeGreaterThanOrEqual(AA_SMALL_TEXT);
});

test("the owner's file of 138 names that nothing uses counts them, and says them in columns when asked, with no text that collides or is cut", async ({ page }) => {
  await open(page, OWNERS);
  const audit = async (): Promise<string[]> => {
    const texts = await textBoxes(page, LOCAL_MAP.text), overlaps = overlapsAmong(texts), cut = await truncations(page, LOCAL_MAP.text);
    return overlaps.length + cut.length ? describeFaults(overlaps, cut).split("\n").sort() : [];
  };
  const names = card(page, OWNERS).locator(".symbol-row:not(.internals-row)"), count = card(page, OWNERS).locator(".thing-more");
  await expect(names).toHaveCount(0);
  await expect(count).toHaveText("+138 symbols");
  expect(await audit(), "as it opens").toEqual([]);
  // By the pointer alone: the count brings them, stays under the hand, and the same press puts them back.
  const at = (await count.boundingBox())!, press = async (): Promise<void> => { await page.mouse.click(at.x + 20, at.y + at.height / 2); await localMapStill(page); };
  await press();
  await expect(names).toHaveCount(138);
  await expect(count).toHaveText("\u2212138 symbols");
  await press();
  await expect(names, "the same press puts them back").toHaveCount(0);
  await press();
  await expect(names).toHaveCount(138);
  const box = (await card(page, OWNERS).boundingBox())!;
  expect(box.height / box.width, "a block, and never a pillar").toBeLessThan(3);
  expect(await audit(), "with its names out").toEqual([]);
  // What one of them is made of still comes out beside the card, a level at a time.
  const files = card(page, OWNERS).locator('.symbol-row[data-symbol="files"]'), sheet = page.locator("#map-container .thing-sheet");
  await files.hover();
  await files.locator(".thing-opens").click();
  await localMapStill(page);
  await expect(sheet).toHaveCount(1);
  await expect(sheet).toContainText("Rollout.Steps.psm1");
  // A name that is pointed at gives some of its room to its buttons.
  await page.mouse.move(720, 60);
  expect(await audit(), "with its files open").toEqual([]);
  await card(page, OWNERS).locator('.symbol-row[data-symbol="files"] .thing-opens').click();
  await localMapStill(page);
  await count.click();
  await localMapStill(page);
  await expect(names, "and the same press puts them back").toHaveCount(0);
});
