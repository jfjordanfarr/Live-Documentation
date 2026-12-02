import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { StructureMembers } from "../../packages/explorer/src/client/types";
import { directoryNodeId } from "../../packages/explorer/src/client/views/forceGraphData";
import { observeGraph, renderedLinks, renderedNodes } from "./force-graph-observation";

/**
 * Structure Members (a trial of 2026-12-02; the owner: "in structural mode, we shouldn't try to radially spread the
 * members so much as spread them like hands, trying to use only like 180 degrees of the space and extruding items out
 * farther as needed to space things out maybe?", [Turn 5 of the December 2 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/2026-12-02.1.record.md#turn-5)):
 * an open hub's members stand all around it, as before, or in a hand or on a plate in front of it, away from its own
 * parent, held there by the motion; a plate's members are told by standing on it and wear their spokes only on hover.
 * Read from the page's own buffers, on the estate sample with its portal opened.
 */
test.use({ viewport: { width: 1280, height: 800 } });

const ESTATE = "/samples/estate/";
const PORTAL = directoryNodeId("Portal"), ROOT = directoryNodeId("");
const entry = (members: StructureMembers): string => `${ESTATE}?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "structure",
  filters: { showTests: true, showAssets: false }, openDirectories: new Set(["Portal"]), layout: { forceGraph: { structureMembers: members } } })}`;

/** The suite's still Local Map search and its arrival at reading size, the wrappers' skin and one hop, as saved Tuning choices. */
async function choose(page: Page): Promise<void> {
  await page.addInitScript(([key, version]) => {
    localStorage.setItem(key, JSON.stringify({ version, tuning: { localMap: { searchStarts: 0, arrival: "reading" }, forceGraph: { groupWrappers: "skin", hops: 1 } } }));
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

test("Around stands the portal's members all about its hub; a hand and a plate stand them in front of it, away from the root", async ({ page }) => {
  test.setTimeout(240_000);
  await observeGraph(page);
  await choose(page);
  for (const members of ["around", "hand", "plate"] as const) {
    await page.goto(entry(members));
    await settled(page);
    await expect(page.locator("#tuning-force-structure-members")).toHaveValue(members);
    const stand = await inFront(page);
    if (members === "around") {
      // The ball: some member stands behind the hub, on the root's side, where the hub's line to the root runs.
      expect(stand.some(member => member.along < 0), "a ball has members behind its hub").toBe(true);
      continue;
    }
    // Held by the motion within a share of the spacing of where the packing stood them: none behind the hub's plane.
    for (const member of stand) expect(member.along, `${member.id} stands in front of the portal, in a ${members}`).toBeGreaterThan(-member.radius);
  }
});

test("a plate's members wear their spokes only while they or their hub are hovered; its stem to the root stays drawn", async ({ page }) => {
  test.setTimeout(180_000);
  await observeGraph(page);
  await choose(page);
  await page.goto(entry("plate"));
  await settled(page);
  const spokes = (await renderedLinks(page)).filter(link => link.kind === "containment" && link.source === PORTAL);
  const nodes = await renderedNodes(page), files = new Set(nodes.filter(node => node.directory === undefined && !node.id.startsWith("shell:")).map(node => node.id));
  const fileSpokes = spokes.filter(link => files.has(link.target));
  expect(fileSpokes.length, "the portal has files on its plate").toBeGreaterThan(1);
  for (const link of fileSpokes) expect(link.visible, `${link.target}'s spoke is not drawn at rest`).toBe(false);
  const stem = (await renderedLinks(page)).find(link => link.kind === "containment" && link.target === PORTAL)!;
  expect(stem.visible, "the plate's stem to the root is drawn").toBe(true);
  // Rest the pointer on one member: its spoke is drawn, and no other member's.
  const member = nodes.find(node => node.id === fileSpokes[0].target)!;
  await page.mouse.move(member.x, member.y);
  await expect.poll(async () => (await renderedLinks(page)).find(link => link.kind === "containment" && link.target === member.id)?.visible, { timeout: 10_000 }).toBe(true);
  const lit = (await renderedLinks(page)).filter(link => link.kind === "containment" && link.source === PORTAL && files.has(link.target) && link.visible);
  expect(lit.map(link => link.target)).toEqual([member.id]);
});
