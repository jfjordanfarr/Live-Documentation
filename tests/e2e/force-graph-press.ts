/**
 * Where a press on the 3D map takes hold of one file's sphere, and how to come to such a point when nearer spheres cover
 * it. The maps of this repository change with every file it gains, so a case that presses where a sphere stands may press
 * another one that has come to stand before it.
 */
import { expect, type Page } from "@playwright/test";

import { renderedNodes } from "./force-graph-observation";

/**
 * What a press at each point would take hold of, asked of the page's own picker, which a press uses (`nodeAt` in
 * forceGraphRenderer.ts, offered to whoever observes the scene as `spatialPick`): the file or directory of the nearest
 * sphere the ray meets, or the seed of a wrapper's skin met before any sphere, a directory shell's included, or null,
 * the background. Each point is also checked to have the canvas itself under it, no name or control, since only a press
 * on the canvas reaches the picture. Until 2026-11-20 the case met the drawn spheres and skins with rays of its own,
 * written to agree with the picker (AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/landing-reds/README.md).
 */
async function pressedAt(page: Page, points: Array<{ x: number; y: number }>): Promise<Array<{ id: string | null; canvas: boolean }>> {
  return page.evaluate(points => {
    const { scene } = (window as unknown as { renderedGraph: { scene: { userData: { spatialPick(x: number, y: number): string | null } } } }).renderedGraph;
    const canvas = document.querySelector("#graph-svg canvas");
    return points.map(({ x, y }) => ({ id: scene.userData.spatialPick(x, y), canvas: document.elementFromPoint(x, y) === canvas }));
  }, points);
}

/**
 * A point on a file's rendered sphere where a press takes hold of that file ({@link pressedAt}): its centre when nothing
 * stands in front of it there, else a point part way out on its disc; null when nearer spheres or skins cover the whole
 * of it. Pathfind.ts came to cover graph.ts at the camera's centre once the graph gained its files (2026-10-15); the
 * translucent `packages/explorer` shell came to stand in front of it once the repository grew (2026-11-19), and a press
 * there takes that shell rather than graph.ts.
 */
async function hittablePoint(page: Page, id: string): Promise<{ x: number; y: number } | null> {
  const target = (await renderedNodes(page)).find(node => node.id === id)!;
  const directions = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)])];
  const candidates = [0, 0.5, 0.75].flatMap(scale => directions.map(([dx, dy]) =>
    ({ x: target.x + dx * target.screenRadius * scale, y: target.y + dy * target.screenRadius * scale })));
  const pressed = await pressedAt(page, candidates);
  const index = pressed.findIndex(each => each.canvas && each.id === id);
  return index < 0 ? null : candidates[index];
}

/** How far a turn's drag goes, in pixels across and down. */
const TURN = { x: 90, y: 30 };

/** How far around each end of a turn's drag a press must still take hold of nothing, in pixels: a margin for a picture still moving. */
const BACKGROUND_MARGIN = 8;

/**
 * A point of the picture's background where a turn's drag may begin and end: at either end, and at every point 8 px
 * around it, a press takes hold of nothing ({@link pressedAt}), with the canvas itself under it. Once the map has built,
 * a press on a sphere or a skin grabs it and the drag carries it while the camera stays (`force-graph-building.spec.ts`).
 * Until 2026-11-19 the case pressed at a fixed point, the frame's centre and 200 px down and right, which the repository's
 * grown picture put inside the `packages/engine` shell; then until 2026-11-20 it asked only that no sphere's disc lie
 * within 8 px, and a directory shell is drawn as its skin alone, so the press could still land on a skin, grab its
 * shell, and leave the camera where it stood (`AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/landing-reds/README.md`).
 * The old fixed point is still tried first; the rest of the frame is searched in steps of a tenth. When no point of the
 * frame takes a press as a turn, the case says so rather than turn from a wrong one.
 */
async function backgroundPoint(page: Page): Promise<{ x: number; y: number }> {
  const box = (await page.locator("#graph-svg canvas").boundingBox())!;
  const candidates = [{ x: box.x + box.width / 2 + 200, y: box.y + box.height / 2 + 200 }];
  for (let row = 1; row < 10; row++) for (let column = 1; column < 10; column++) {
    candidates.push({ x: box.x + box.width * column / 10, y: box.y + box.height * row / 10 });
  }
  const around = ({ x, y }: { x: number; y: number }) => [{ x, y }, ...Array.from({ length: 8 }, (_, i) =>
    ({ x: x + BACKGROUND_MARGIN * Math.cos(i * Math.PI / 4), y: y + BACKGROUND_MARGIN * Math.sin(i * Math.PI / 4) }))];
  const probes = candidates.map(start => [...around(start), ...around({ x: start.x + TURN.x, y: start.y + TURN.y })]);
  const pressed = await pressedAt(page, probes.flat());
  const index = candidates.findIndex((_, i) => pressed.slice(i * 18, (i + 1) * 18).every(each => each.canvas && each.id === null));
  if (index < 0) throw new Error("no point of the frame takes a press as a turn of the camera: every candidate lies on a sphere, a skin or a control");
  return candidates[index];
}

/** The camera's line of sight, the third column of its world matrix. */
const bearing = (page: Page): Promise<number[]> => page.evaluate(() => {
  const elements = (window as unknown as { renderedGraph: { camera: { matrixWorld: { elements: number[] } } } }).renderedGraph.camera.matrixWorld.elements;
  return [elements[8], elements[9], elements[10]];
});

/**
 * Orbit the camera a little, as a person would, until the file's sphere shows past the nearer spheres that stand in front
 * of it. Since 2026-11-23 a skin no longer covers a sphere seen through it (`pickedAt`), so only a nearer sphere can.
 */
export async function uncover(page: Page, id: string): Promise<{ x: number; y: number }> {
  // A sphere is pressed or hovered once the map has built: while it builds, a press is dropped and nothing hovers (2026-11-15).
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-building", /.*/, { timeout: 30_000 });
  for (let turn = 0; turn < 8; turn++) {
    const point = await hittablePoint(page, id);
    if (point) return point;
    const { x, y } = await backgroundPoint(page);
    const before = await bearing(page);
    await page.mouse.move(x, y);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(x + TURN.x, y + TURN.y, { steps: 12 });
    await page.mouse.up({ button: "right" });
    await page.waitForTimeout(600);
    const after = await bearing(page);
    const turned = Math.acos(Math.min(1, before[0] * after[0] + before[1] * after[1] + before[2] * after[2])) * 180 / Math.PI;
    expect(turned, `turn ${turn + 1} turned the camera rather than carrying a sphere`).toBeGreaterThan(5);
  }
  throw new Error(`${id} stayed covered by nearer spheres after eight turns of the camera`);
}
