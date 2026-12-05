import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { VEILED_BAG_DEPTH, VEILED_MAX_BAGS } from "../../packages/explorer/src/client/views/forceGraphShells";
import { observeGraph } from "./force-graph-observation";

/**
 * 3D nested directory cell bags inside veiled shells (2026-12-05): when a directory shell exceeds the picture's
 * `DRAWN_FILES` budget, the skin renders bounded nested directory cell bags down to the visible-size floor rather than
 * one featureless blank sphere, drawing zero file dots inside it while keeping every bag strictly within the outer skin.
 */
test.use({ viewport: { width: 1280, height: 800 } });

async function readSceneBodies(page: Page): Promise<{
  skins: Array<{ seed: string; x: number; y: number; z: number; radius: number }>;
  balloons: Array<{ seed: string; id: string; x: number; y: number; z: number; radius: number; depth?: number; parent?: string; veiled: boolean }>;
  files: Array<{ seed: string; id: string }>;
}> {
  return page.evaluate(() => {
    const out = {
      skins: [] as Array<{ seed: string; x: number; y: number; z: number; radius: number }>,
      balloons: [] as Array<{ seed: string; id: string; x: number; y: number; z: number; radius: number; depth?: number; parent?: string; veiled: boolean }>,
      files: [] as Array<{ seed: string; id: string }>
    };
    const observed = (window as unknown as { renderedGraph?: { scene: { traverse(visit: (o: { name: string; visible: boolean; userData: Record<string, unknown> }) => void): void } } }).renderedGraph;
    observed?.scene.traverse(object => {
      if (object.name === "Spatial wrappers" && object.visible) {
        out.skins = (object.userData.spatialWrappers as { ranges: typeof out.skins }).ranges;
      }
      if (object.name === "Spatial shell balloons" && object.visible) {
        out.balloons = object.userData.spatialUnits as typeof out.balloons;
      }
      if (object.name === "Spatial shell files" && object.visible) {
        out.files = object.userData.spatialUnits as typeof out.files;
      }
    });
    return out;
  });
}

test("a veiled directory shell renders bounded nested directory cell bags inside its skin with zero file dots", async ({ page }) => {
  test.setTimeout(180_000);
  await observeGraph(page);
  await page.addInitScript(([key, version]) => {
    localStorage.setItem(key, JSON.stringify({
      version,
      tuning: { localMap: { searchStarts: 0, arrival: "reading" }, forceGraph: { groupWrappers: "skin", hops: 1 } }
    }));
  }, [PERSISTED_UI_KEY, PERSISTED_UI_VERSION] as const);

  const data = await (await page.request.get("/samples/history-veil/explorer-data.json")).json() as { history: { file: string } };
  const sequence = await (await page.request.get(`/samples/history-veil/${data.history.file}`)).json() as { base: { commit: { id: string } } };
  const initial = sequence.base.commit.id;
  const url = `/samples/history-veil/?s=${compressSnapshot({
    ...DEFAULT_SNAPSHOT,
    perspective: "3d",
    spatialLayout: "structure",
    commit: initial,
    layout: { forceGraph: { updateEnergy: 0 } }
  } as Parameters<typeof compressSnapshot>[0])}`;

  await page.goto(url);
  await expect.poll(async () => {
    if (await page.locator("#graph-svg").getAttribute("aria-busy") !== "false") return false;
    const scene = await readSceneBodies(page);
    return scene.skins.some(skin => skin.seed === "directory:big")
      && scene.balloons.some(balloon => balloon.seed === "directory:big");
  }, { timeout: 120_000, intervals: [500] }).toBe(true);

  const scene = await readSceneBodies(page);
  const bigSkin = scene.skins.find(skin => skin.seed === "directory:big")!;
  const bigBalloons = scene.balloons.filter(balloon => balloon.seed === "directory:big");
  const bigFiles = scene.files.filter(file => file.seed === "directory:big");
  const wideFiles = scene.files.filter(file => file.seed === "directory:wide");

  // Budget preserved: zero file dots drawn inside veiled `big`, while small `wide` keeps all 10 files.
  expect(bigFiles).toEqual([]);
  expect(wideFiles).toHaveLength(10);

  // Nested cell bags: bounded count & depth, no single depth -1 blank ball, every bag inside the outer skin.
  expect(bigBalloons.length).toBeGreaterThan(1);
  expect(bigBalloons.length).toBeLessThanOrEqual(VEILED_MAX_BAGS);
  expect(bigBalloons.every(bag => (bag.depth ?? -1) >= 0 && (bag.depth ?? 0) < VEILED_BAG_DEPTH)).toBe(true);
  for (const bag of bigBalloons) {
    const hasChild = bigBalloons.some(other => other.parent === bag.id);
    expect(bag.veiled, `${bag.id} veiled matches leaf status`).toBe(!hasChild);
    const dist = Math.hypot(bag.x - bigSkin.x, bag.y - bigSkin.y, bag.z - bigSkin.z);
    expect(dist + bag.radius, `${bag.id} sits inside directory:big skin`).toBeLessThanOrEqual(bigSkin.radius + 1e-2);
  }
});
