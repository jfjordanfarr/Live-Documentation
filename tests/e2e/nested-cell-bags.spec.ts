import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { DRAWN_FILES, FAIR_MAX_BODY_BALLOONS } from "../../packages/explorer/src/client/views/forceGraphShells";
import { observeGraph } from "./force-graph-observation";
import { commitsOf } from "./history-fixture";

/**
 * 3D outside-in fair budget & frosted-marble veiled chambers (2026-12-06): when a directory shell exceeds the picture's
 * `DRAWN_FILES` (4,096) budget alongside a sibling shell, outside-in fair allocation opens `wide` completely and gives
 * `big` the remaining dot budget while rendering `big`'s overflow chambers as bounded frosted-marble veiled bags inside
 * the outer skin — eliminating the old all-or-nothing cliff without exceeding `DRAWN_FILES` or `FAIR_MAX_BODY_BALLOONS`.
 */
test.use({ viewport: { width: 1280, height: 800 } });

async function readSceneBodies(page: Page): Promise<{
  skins: Array<{ seed: string; x: number; y: number; z: number; radius: number }>;
  balloons: Array<{ seed: string; id: string; x: number; y: number; z: number; radius: number; depth?: number; parent?: string; veiled: boolean }>;
  balloonStats: { count: number; veiledCount: number; vertices: number; triangles: number; hasKindWeights: boolean } | null;
  files: Array<{ seed: string; id: string }>;
}> {
  return page.evaluate(() => {
    const out = {
      skins: [] as Array<{ seed: string; x: number; y: number; z: number; radius: number }>,
      balloons: [] as Array<{ seed: string; id: string; x: number; y: number; z: number; radius: number; depth?: number; parent?: string; veiled: boolean }>,
      balloonStats: null as { count: number; veiledCount: number; vertices: number; triangles: number; hasKindWeights: boolean } | null,
      files: [] as Array<{ seed: string; id: string }>
    };
    const observed = (window as unknown as { renderedGraph?: { scene: { traverse(visit: (o: { name: string; visible: boolean; geometry?: { getAttribute: (n: string) => unknown }; userData: Record<string, unknown> }) => void): void } } }).renderedGraph;
    observed?.scene.traverse(object => {
      if (object.name === "Spatial wrappers" && object.visible) {
        out.skins = (object.userData.spatialWrappers as { ranges: typeof out.skins }).ranges;
      }
      if (object.name === "Spatial shell balloons" && object.visible) {
        out.balloons = object.userData.spatialUnits as typeof out.balloons;
        const stats = object.userData.spatialBalloons as { count: number; veiledCount: number; vertices: number; triangles: number } | undefined;
        if (stats) out.balloonStats = { ...stats, hasKindWeights: Boolean(object.geometry?.getAttribute("aKindWeights")) };
      }
      if (object.name === "Spatial shell files" && object.visible) {
        out.files = object.userData.spatialUnits as typeof out.files;
      }
    });
    return out;
  });
}

test("an over-budget directory shell allocates dots outside-in fairly and renders bounded veiled frosted-marble chambers inside its skin", async ({ page }) => {
  test.setTimeout(180_000);
  await observeGraph(page);
  await page.addInitScript(([key, version]) => {
    localStorage.setItem(key, JSON.stringify({
      version,
      tuning: { localMap: { searchStarts: 0, arrival: "reading" }, forceGraph: { groupWrappers: "skin", hops: 1 } }
    }));
  }, [PERSISTED_UI_KEY, PERSISTED_UI_VERSION] as const);

  const initial = (await commitsOf(page, "/samples/history-veil/"))[0].id;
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

  // Outside-in fair budget: small `wide` keeps all 10 files, `big` uses the remaining budget (eliminating the old
  // zero-dot cliff), and total drawn files strictly honor DRAWN_FILES (4,096).
  expect(wideFiles).toHaveLength(10);
  expect(bigFiles.length).toBeGreaterThan(0);
  expect(bigFiles.length + wideFiles.length).toBeLessThanOrEqual(DRAWN_FILES);

  // Bounded chambers: no single depth -1 blank ball, at least one veiled concave SDF overflow chamber with localized
  // 3D kind weights, every bag strictly inside the outer skin.
  expect(scene.balloonStats?.hasKindWeights, "merged inner chambers upload per-vertex aKindWeights").toBe(true);
  expect(scene.balloonStats?.veiledCount ?? 0).toBeGreaterThan(0);
  expect(scene.balloonStats?.triangles ?? 0).toBeGreaterThan(0);
  expect(bigBalloons.length).toBeGreaterThan(1);
  expect(bigBalloons.length).toBeLessThanOrEqual(FAIR_MAX_BODY_BALLOONS);
  expect(bigBalloons.some(bag => bag.veiled)).toBe(true);
  expect(bigBalloons.every(bag => (bag.depth ?? -1) >= 0)).toBe(true);
  for (const bag of bigBalloons) {
    const hasChild = bigBalloons.some(other => other.parent === bag.id);
    if (hasChild) expect(bag.veiled, `container ${bag.id} is translucent, not veiled`).toBe(false);
    const dist = Math.hypot(bag.x - bigSkin.x, bag.y - bigSkin.y, bag.z - bigSkin.z);
    expect(dist + bag.radius, `${bag.id} sits inside directory:big skin`).toBeLessThanOrEqual(bigSkin.radius + 1e-2);
  }
});
