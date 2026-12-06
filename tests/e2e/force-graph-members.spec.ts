import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { directoryNodeId } from "../../packages/explorer/src/client/views/forceGraphData";
import { observeGraph, renderedLinks, renderedNodes } from "./force-graph-observation";

/**
 * Structure Members (settled on Hand, 2026-12-06): an open hub's members stand in a hand in front of it, away from
 * its own parent, held there by the motion. Read from the page's own buffers, on the estate sample with its portal opened.
 */
test.use({ viewport: { width: 1280, height: 800 } });

const ESTATE = "/samples/estate/";
const PORTAL = directoryNodeId("Portal"), ROOT = directoryNodeId("");
const entry = (): string => `${ESTATE}?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "structure",
  filters: { showCode: true, showTests: true, showAssets: false, showDocs: false, showUnsupported: true }, openDirectories: new Set(["Portal"]) })}`;

/** The suite's still Local Map search and its arrival at reading size, and the wrappers' skin, as saved Tuning choices. */
async function choose(page: Page): Promise<void> {
  await page.addInitScript(([key, version]) => {
    localStorage.setItem(key, JSON.stringify({ version, tuning: { localMap: { searchStarts: 0, arrival: "reading" }, forceGraph: { groupWrappers: "skin" } } }));
  }, [PERSISTED_UI_KEY, PERSISTED_UI_VERSION] as const);
}

const settled = (page: Page): Promise<void> => expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });

/** How far in front of the portal's hub, along the line from the root through it, each of its members stands, at rest. */
async function inFront(page: Page): Promise<Array<{ id: string; along: number; radius: number }>> {
  const nodes = await renderedNodes(page), links = await renderedLinks(page);
  const at = new Map(nodes.map(node => [node.id, node.world])), hub = at.get(PORTAL)!, root = at.get(ROOT)!;
  const axis = { x: hub.x - root.x, y: hub.y - root.y, z: hub.z - root.z }, length = Math.hypot(axis.x, axis.y, axis.z);
  const members = links.filter(link => link.kind === "containment" && link.source === PORTAL).map(link => link.target);
  expect(members.length, "the portal stands open with members").toBeGreaterThan(2);
  return members.map(id => {
    const p = at.get(id)!, radius = nodes.find(node => node.id === id)!.radius;
    return { id, radius, along: ((p.x - hub.x) * axis.x + (p.y - hub.y) * axis.y + (p.z - hub.z) * axis.z) / length };
  });
}

test("an open hub's members always stand in a hand in front of it, away from the root, with the retired lever removed", async ({ page }) => {
  test.setTimeout(180_000);
  await observeGraph(page);
  await choose(page);
  await page.goto(entry());
  await settled(page);
  await expect(page.locator("#tuning-force-structure-members")).toHaveCount(0);
  const stand = await inFront(page);
  // Held by the motion within a share of the spacing of where the packing stood them: none behind the hub's plane.
  for (const member of stand) expect(member.along, `${member.id} stands in front of the portal in a hand`).toBeGreaterThan(-member.radius);
});
