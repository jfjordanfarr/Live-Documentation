/** Follow the Rosetta manifest out to every implementation, then back, with the same subject still in sight. */
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { observeGraph, renderedLinks, renderedNodes } from "./force-graph-observation";
import { currentSnapshot } from "./search-bar";

const folder = "tests/integration/programs";
const manifest = `${folder}/rosetta-manifest.json`;
const group = (page: Page) => page.getByRole("button", { name: "Connected group", exact: true });
const settled = (page: Page) => expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 35_000 });
const visible = async (page: Page) => (await renderedNodes(page)).filter(n => n.opacity > 0 && n.screenRadius > 0);

test.use({ viewport: { width: 1440, height: 900 } });

test("Connected group opens all and only the connected programs around the manifest and survives sharing and Back", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const { variants } = JSON.parse(readFileSync(manifest, "utf8")) as { variants: { entryPoint: string; compilerEdges?: string }[] };
  const direct = new Set(variants.flatMap(v => [v.entryPoint, v.compilerEdges].filter(Boolean).map(file => `${folder}/${file}`)));
  const { graph } = await (await page.request.get("/explorer-data.json")).json() as {
    graph: { files: Record<string, { outbound: string[]; inbound: string[] }> }
  };
  const connected = new Set([manifest]);
  for (const id of connected) {
    const file = graph.files[id];
    for (const next of [...file.inbound, ...file.outbound]) if (graph.files[next]) connected.add(next);
  }
  expect(connected.size).toBeGreaterThan(direct.size + 1);
  expect(connected.size).toBeLessThan(Object.keys(graph.files).length);
  const checkGroup = async (view: Page): Promise<void> => {
    await expect(group(view)).toHaveAttribute("aria-pressed", "true");
    await settled(view);
    await expect.poll(async () => new Set((await visible(view)).map(n => n.id))).toEqual(connected);
    const wires = (await renderedLinks(view)).filter(w => w.visible && w.opacity > 0 && (w.source === manifest || w.target === manifest));
    expect(new Set(wires.map(w => w.source === manifest ? w.target : w.source))).toEqual(direct);
    expect(currentSnapshot(view)).toMatchObject({ connectedGroup: true, selectedNodeId: manifest });
  };

  await observeGraph(page);
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "3d", spatialLayout: "flow", selectedNodeId: manifest })}`);
  await settled(page);
  const local = await visible(page);
  expect(local.map(n => n.id).sort()).toEqual([`shell:${folder}`, manifest]);
  const start = local.find(n => n.id === manifest)!;
  await group(page).click();
  await checkGroup(page);
  const shared = page.url();
  await expect.poll(async () => {
    const now = (await visible(page)).find(n => n.id === manifest)!;
    return Math.hypot(now.x - start.x, now.y - start.y);
  }).toBeLessThan(1);
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.locator("#view-map.active")).toBeVisible();
  await expect(group(page)).toBeHidden();
  await page.goBack();
  await checkGroup(page);
  await page.goForward();
  await expect(page.locator("#view-map.active")).toBeVisible();
  await page.goto("about:blank");

  const recipient = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await observeGraph(recipient);
    await recipient.goto(shared);
    await checkGroup(recipient);
    await group(recipient).click();
    await expect(group(recipient)).toHaveAttribute("aria-pressed", "false");
    await settled(recipient);
    await expect.poll(async () => (await visible(recipient)).map(n => n.id).sort()).toEqual(local.map(n => n.id).sort());
    await group(recipient).click();
    await checkGroup(recipient);
    await recipient.getByRole("button", { name: "Whole", exact: true }).click();
    await expect(group(recipient)).toBeDisabled();
    expect(currentSnapshot(recipient).connectedGroup).toBeFalsy();
  } finally {
    await recipient.close();
  }
});
