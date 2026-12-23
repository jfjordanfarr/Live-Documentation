/** Which connections the 3D map draws and which it says it hides, in Structure and in Flow. */
import { expect, test, type Page } from "@playwright/test";

import { observeGraph, referenceWire, renderedLinks, renderedNodes } from "./force-graph-observation";
import { linkCode } from "./link-state";
import { loadGraph } from "./still-picture";

test.use({ viewport: { width: 1280, height: 800 } });

async function settled3D(page: Page): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 40_000 });
  await page.waitForTimeout(250);
}

async function renderedFrames(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

test("3D Structure bug fixes: hub hover submits zero ghost reference wires and legend omits References at rest", async ({ page }) => {
  test.setTimeout(90_000);
  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&dir=&layout=structure");
  await settled3D(page);
  await page.mouse.move(5, 5);

  const restLinks = await renderedLinks(page);
  const restRefs = restLinks.filter(referenceWire);
  expect(restRefs.length).toBeGreaterThan(30);
  expect(restRefs.filter(link => link.visible)).toHaveLength(0);
  await expect(page.locator("#spatial-legend")).not.toContainText("References");

  const showConnsBtn = page.getByRole("button", { name: "Show connections", exact: true });
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);
  await expect(showConnsBtn).toHaveAttribute("title", `${restRefs.length} connections hidden among shown files. Show connections to draw them.`);
  await expect(page.getByRole("button", { name: "Flow", exact: true })).not.toHaveClass(/has-unshown-connections/);

  // Hover directory hub `directory:Database` and wait past pointer rest (350 ms).
  const nodes = await renderedNodes(page);
  const hub = nodes.find(node => node.directory === "Database");
  expect(hub, "Database hub visible in Estate Whole").toBeDefined();
  await page.mouse.move(hub!.x, hub!.y);
  await expect(page.locator(".force-graph-actions")).toBeVisible({ timeout: 5_000 });
  await expect(page.locator(".force-graph-actions")).toHaveAttribute("data-node-id", hub!.id);
  await renderedFrames(page);

  const hoverLinks = (await renderedLinks(page)).filter(referenceWire);
  expect(hoverLinks.filter(link => link.visible), "Case 2 hub hover submits zero GPU reference wires").toHaveLength(0);
  await expect(page.locator("#spatial-legend")).not.toContainText("References");
});

test("3D Show Connections unifies Structure (quiet rest, hover/pin reveal, On resting web, always-on paths) and retires Tuning Structure Lines", async ({ page }) => {
  test.setTimeout(120_000);
  await observeGraph(page);

  // 1. Open unpinned Estate Whole in 3D Structure: Tuning → Structure Lines is retired; Show connections starts Off with honest hidden count.
  await page.goto("/samples/estate/?view=local&mode=3d&dir=&layout=structure");
  await settled3D(page);
  await page.mouse.move(5, 5);

  const showConnsBtn = page.getByRole("button", { name: "Show connections", exact: true });
  await expect(page.locator("#tuning-force-structure-lines")).toHaveCount(0);
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");

  const restRefs = (await renderedLinks(page)).filter(referenceWire);
  expect(restRefs.length).toBeGreaterThan(30);
  expect(restRefs.filter(link => link.visible)).toHaveLength(0);
  await expect(page.locator("#spatial-legend")).not.toContainText("References");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);
  await expect(showConnsBtn).toHaveAttribute("title", `${restRefs.length} connections hidden among shown files. Show connections to draw them.`);

  // 2. Hovering a single file sphere with Show Connections Off draws its incident reference wires cleanly.
  const targetFile = "Contracts/IPaymentHub.cs";
  const sphere = (await renderedNodes(page)).find(node => node.id === targetFile)!;
  expect(sphere).toBeDefined();
  await page.mouse.move(sphere.x, sphere.y);
  await expect(page.locator(".force-graph-actions")).toBeVisible({ timeout: 5_000 });
  await expect(page.locator(".force-graph-actions")).toHaveAttribute("data-node-id", targetFile);
  await renderedFrames(page);
  expect((await renderedLinks(page)).filter(link => referenceWire(link) && link.visible).length).toBeGreaterThan(0);
  await expect(page.locator("#spatial-legend")).toContainText("References");

  // Moving off returns to quiet rest.
  await page.mouse.move(5, 5);
  await expect(page.locator(".force-graph-actions")).toBeHidden({ timeout: 5_000 });
  await renderedFrames(page);
  expect((await renderedLinks(page)).filter(link => referenceWire(link) && link.visible)).toHaveLength(0);

  // 3. Toggling Show Connections On reveals all resting reference wires immediately with zero hidden-count dot.
  await showConnsBtn.click();
  await renderedFrames(page);
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "true");
  await expect(showConnsBtn).not.toHaveClass(/has-unshown-connections/);
  expect((await renderedLinks(page)).filter(link => referenceWire(link) && link.visible).length).toBe(restRefs.length);
  await expect(page.locator("#spatial-legend")).toContainText("References");

  // Toggling back Off restores quiet rest immediately.
  await showConnsBtn.click();
  await renderedFrames(page);
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);
  expect((await renderedLinks(page)).filter(link => referenceWire(link) && link.visible)).toHaveLength(0);

  // 4. Explicit From → To path in 3D Structure ALWAYS draws sequential path chords even with Show Connections Off.
  await page.goto(`/samples/estate/?s=${linkCode({
    start: "room",
    room: "structure",
    subject: "Portal/Pages/Default.aspx",
    held: ["Portal/Pages/Default.aspx"],
    to: "Database/SqlServer/dbo.Payment.sql"
  })}`);
  await settled3D(page);
  await page.mouse.move(5, 5);
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  expect((await renderedLinks(page)).filter(link => referenceWire(link) && link.visible).length, "explicit path always draws sequential path edges even with Show Connections Off").toBeGreaterThan(5);
  await expect(page.locator("#spatial-legend")).toContainText("Path");
});

test("3D Flow reports the hidden wires in an opened folder and restores their count after showing them", async ({ page }) => {
  test.setTimeout(90_000);
  await observeGraph(page);

  const directory = "packages/engine/src/live-docs/history";
  await page.goto(`/?view=local&mode=3d&layout=flow&dir=${directory}`);
  await settled3D(page);

  // A translucent neighbour can stand between the eye and the centre of history.
  // Press its own name and check the files against the scan before counting wires.
  const members = (await loadGraph(page, "/")).nodes.map(node => node.id).filter(id => id.startsWith(`${directory}/`)).sort();
  expect(members.length).toBeGreaterThan(1);
  expect((await renderedNodes(page)).some(node => node.id === `shell:${directory}`)).toBe(true);
  await page.locator(`button[data-node-id="shell:${directory}"]`).click();
  await settled3D(page);
  expect((await renderedNodes(page)).map(node => node.id).filter(id => id.startsWith(`${directory}/`)).sort()).toEqual(members);
  await page.mouse.move(5, 5);
  await renderedFrames(page);

  const showConnsBtn = page.getByRole("button", { name: "Show connections", exact: true });
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/, { timeout: 10_000 });
  const offTitle = await showConnsBtn.getAttribute("title");
  expect(offTitle).toMatch(/^[1-9]\d* connections hidden among shown files\./);

  // Showing the resting wires clears the dot immediately.
  await showConnsBtn.click();
  await renderedFrames(page);
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "true");
  await expect(showConnsBtn).not.toHaveClass(/has-unshown-connections/);

  // Hiding them restores the exact count.
  await showConnsBtn.click();
  await renderedFrames(page);
  await expect(showConnsBtn).toHaveAttribute("aria-pressed", "false");
  await expect(showConnsBtn).toHaveClass(/has-unshown-connections/);
  await expect(showConnsBtn).toHaveAttribute("title", offTitle!);
});
