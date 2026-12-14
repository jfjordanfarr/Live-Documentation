import { expect, test, type Browser, type Page } from "@playwright/test";
import type { InstancedMesh, MeshLambertMaterial, Scene } from "three";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import type { SpatialDrawEntry } from "../../packages/explorer/src/client/views/forceGraphBatches";
import { DRAWN_FILES } from "../../packages/explorer/src/client/views/forceGraphShells";
import { veilShape } from "../integration/live-docs/scripted-repository";
import { observeGraph, renderedNodes } from "./force-graph-observation";
import { commitsOf } from "./history-fixture";

/**
 * While a moment of the history is shown, the files the step changed stand out in the 3D picture (the owner's ask of
 * 2026-10-31): glowing, their colour lifted toward white, or the rest dimmed, by Tuning's Changed Files; and the play's
 * speed is chosen beside play, the same setting as Tuning's Play Rate. Over the scripted history sample, at its step
 * "Retire the legacy helper", which removed main.ts's wire to the legacy file and unlinked its document: main.ts changed,
 * util.ts did not.
 */
test.use({ viewport: { width: 1400, height: 900 } });

/** The commit of the step with this subject, or of the step `after` steps on from it, read from the bundle's history pack. */
async function commitWith(page: Page, subject: string, sample = "history", after = 0): Promise<string> {
  const commits = await commitsOf(page, `/samples/${sample}/`);
  const at = commits.findIndex((entry, idx) => idx > 0 && entry.subject === subject);
  expect(at, `the sample has a step "${subject}"`).toBeGreaterThan(0);
  expect(commits[at + after], `the sample has a step ${after} on from "${subject}"`).toBeDefined();
  return commits[at + after].id;
}

/** The commit of the sample's last step. */
async function lastCommit(page: Page): Promise<string> {
  const commits = await commitsOf(page, "/samples/history/");
  return commits[commits.length - 1].id;
}

/** The sample in 3D at a step, or today with no commit. */
const entry = (commit: string | null): string => `/samples/history/?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "flow", filters: { showCode: true, showTests: true, showAssets: false, showDocs: false, showUnsupported: true },
  openDirectories: new Set([""]), commit, layout: { forceGraph: { updateEnergy: 0 } }
})}`;

async function settled(page: Page): Promise<void> {
  // Zero-energy placement can be idle before the paced reveal has submitted every sphere. Read actual instances.
  await expect.poll(async () => {
    if (await page.locator("#graph-svg").getAttribute("aria-busy") !== "false") return false;
    const ids = new Set((await renderedNodes(page)).map(node => node.id));
    return ["src/app/main.ts", "src/engine/util.ts", "src/engine/model.ts"].every(id => ids.has(id));
  }, { timeout: 60_000, message: "the settled sample's measured spheres have actually been drawn" }).toBe(true);
}

type Colour = [number, number, number];

/**
 * The colour a sphere is drawn in, read from the instance buffer, whether a marble is drawn on it (`spatialMarbleVeins.w`),
 * and whether it wears the history change rim (`spatialChanged`).
 */
async function drawnSphere(page: Page, id: string): Promise<{ colour: Colour; marble: boolean; changed: boolean }> {
  return page.evaluate(id => {
    const { scene } = (window as unknown as { renderedGraph: { scene: Scene } }).renderedGraph;
    let found: { colour: [number, number, number]; marble: boolean; changed: boolean } = { colour: [NaN, NaN, NaN], marble: false, changed: false };
    scene.traverse(object => {
      const mesh = object as InstancedMesh;
      const batch = mesh.userData.spatialBatch as { kind: string; entries: SpatialDrawEntry<{ id: string }>[] } | undefined;
      if (batch?.kind !== "nodes") return;
      const entry = batch.entries.find(item => item.data.id === id);
      if (!entry) return;
      const colour = (mesh.material as MeshLambertMaterial).color.clone(); mesh.getColorAt(entry.slot, colour);
      const veins = mesh.geometry.getAttribute("spatialMarbleVeins");
      const changed = mesh.geometry.getAttribute("spatialChanged");
      found = { colour: [colour.r, colour.g, colour.b], marble: veins ? veins.getW(entry.slot) === 1 : false, changed: changed ? changed.getX(entry.slot) === 1 : false };
    });
    return found;
  }, id);
}

/** The colour the sphere is drawn in. */
const drawnColour = async (page: Page, id: string): Promise<Colour> => (await drawnSphere(page, id)).colour;

/**
 * Worker-scoped cache of read-only base colours at Changed Files = None (`emphasis("none")`).
 * Each bundle address is immutable, so reading its base colours once per worker and batching
 * uncached addresses onto a single `emphasis("none")` browser context avoids 16+ duplicate cold
 * WebGL context loads while reading the exact same rendered instance buffers.
 */
const plainColoursCache = new Map<string, unknown>();

/**
 * Reads one or more read-only base-colour entries at Changed Files = None, serving cache hits
 * immediately and batching any misses through a single fresh `emphasis("none")` browser context.
 */
async function ownColoursBatch<T>(
  browser: Browser,
  queries: ReadonlyArray<{ key: string; address: string; ready: (page: Page) => Promise<void>; read: (page: Page) => Promise<T> }>
): Promise<T[]> {
  const misses = queries.filter(query => !plainColoursCache.has(query.key));
  if (misses.length > 0) {
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    try {
      await emphasis("none")({ context });
      const page = await context.newPage();
      await observeGraph(page);
      for (const query of misses) {
        if (plainColoursCache.has(query.key)) continue;
        await page.goto(query.address);
        await query.ready(page);
        plainColoursCache.set(query.key, await query.read(page));
      }
    } finally {
      await context.close();
    }
  }
  return queries.map(query => plainColoursCache.get(query.key) as T);
}

/**
 * Each file's own colour at a moment, read by a second visitor at the same address with Changed Files at None, where
 * nothing stands out. A file's own colour is its own: a marble's is its kind's glass tinted by its own veins at that
 * moment (these cases draw marbles, see {@link emphasis}), so another file of its kind cannot stand for it.
 */
async function ownColours<T>(browser: Browser, address: string, ready: (page: Page) => Promise<void>, read: (page: Page) => Promise<T>, cacheKey?: string): Promise<T> {
  if (cacheKey !== undefined) {
    const [value] = await ownColoursBatch(browser, [{ key: cacheKey, address, ready, read }]);
    return value;
  }
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  try {
    await emphasis("none")({ context });
    const page = await context.newPage();
    await observeGraph(page);
    await page.goto(address);
    await ready(page);
    return await read(page);
  } finally { await context.close(); }
}

/** Each named sphere's own colour at a moment of the plain sample. */
const ownSpheres = (browser: Browser, address: string, ids: readonly string[]): Promise<Record<string, Colour>> =>
  ownColours(
    browser,
    address,
    settled,
    async page => Object.fromEntries(await Promise.all(ids.map(async id => [id, await drawnColour(page, id)] as const))),
    `spheres:${address}:${ids.join(",")}`
  );

/**
 * A visitor with the given Changed Files choice, the files drawn as marbles: these cases are the history's emphasis among
 * marbles (2026-11-18, when marbles were the default; off is again since 2026-11-19, so they turn the marbles on). Each
 * case reads a file's base colour as that file's own at the moment shown ({@link ownColours}), since a marble's colour
 * is its own and an unchanged file of the same kind cannot stand for it.
 */
const emphasis = (mode: string) => async ({ context }: { context: import("@playwright/test").BrowserContext }): Promise<void> => {
  await context.addInitScript(value => {
    window.localStorage.setItem("live-docs-explorer:ui:v2", JSON.stringify({ version: 2, tuning: { localMap: { searchStarts: 0 }, history: { changeEmphasis: value }, appearance: { marbles: "on" } } }));
  }, mode);
};

test("a commit's changed file wears the history rim immediately while keeping its own colour and marble", async ({ page, context, browser }) => {
  await emphasis("glow")({ context });
  await observeGraph(page);
  const address = entry(await commitWith(page, "Retire the legacy helper"));
  const own = await ownSpheres(browser, address, ["src/app/main.ts", "src/engine/util.ts"]);
  await page.goto(address);
  await settled(page);
  const changed = await drawnSphere(page, "src/app/main.ts"), unchanged = await drawnSphere(page, "src/engine/util.ts");
  expect(unchanged.colour.every(Number.isFinite) && changed.colour.every(Number.isFinite)).toBe(true);
  expect(changed.colour, "the changed file keeps its own kind colour").toEqual(own["src/app/main.ts"]);
  expect(unchanged.colour, "the unchanged file keeps its own colour").toEqual(own["src/engine/util.ts"]);
  expect(changed.changed, "the glowing file wears the history rim").toBe(true);
  expect(unchanged.changed, "the unchanged file wears no rim").toBe(false);
  // The rim draws over the glass and veins: both changed and unchanged files keep their marbles.
  expect(changed.marble, "the glowing file keeps its marble").toBe(true);
  expect(unchanged.marble, "the unchanged file is a marble").toBe(true);
  const nodes = await renderedNodes(page);
  expect(nodes.find(node => node.id === "src/engine/util.ts")!.opacity, "under glow the rest are not dimmed").toBeCloseTo(0.94, 2);
  await expect(page.locator("#tuning-history-change-emphasis")).toHaveValue("glow");
});

for (const mode of ["glow", "dim"] as const) for (const rate of [1, 0.5]) {
  test(`${mode} holds colours, rim and alpha through a commit at ${rate} step/s and changes them only at the next event`, async ({ page, context, browser }) => {
    test.setTimeout(90_000);
    await emphasis(mode)({ context });
    await observeGraph(page);
    const main = "src/app/main.ts", util = "src/engine/util.ts", model = "src/engine/model.ts";
    // Each file's own colour at the step shown, at the next, at the last and today: the colours to return to.
    const [at, next, last] = await Promise.all([commitWith(page, "Retire the legacy helper"), commitWith(page, "Retire the legacy helper", "history", 1), lastCommit(page)]);
    const readSpheres = (ids: readonly string[]) => async (plain: Page): Promise<Record<string, Colour>> =>
      Object.fromEntries(await Promise.all(ids.map(async id => [id, await drawnColour(plain, id)] as const)));
    const [ownAt, ownNext, ownLast, ownToday] = await ownColoursBatch(browser, [
      { key: `spheres:${entry(at)}:${main},${util}`, address: entry(at), ready: settled, read: readSpheres([main, util]) },
      { key: `spheres:${entry(next)}:${main},${util}`, address: entry(next), ready: settled, read: readSpheres([main, util]) },
      { key: `spheres:${entry(last)}:${model}`, address: entry(last), ready: settled, read: readSpheres([model]) },
      { key: `spheres:${entry(null)}:${model}`, address: entry(null), ready: settled, read: readSpheres([model]) }
    ]);
    const own = { at: ownAt, next: ownNext, last: ownLast, today: ownToday };
    await page.goto(entry(at));
    await settled(page);
    const backgroundAlpha = mode === "glow" ? 0.94 : 0.2 * 0.94;
    const appearance = async () => {
      const [mainSphere, utilSphere, nodes] = await Promise.all([drawnSphere(page, main), drawnSphere(page, util), renderedNodes(page)]);
      return { mainColour: mainSphere.colour, mainMarble: mainSphere.marble, mainChanged: mainSphere.changed,
        utilColour: utilSphere.colour, utilMarble: utilSphere.marble, utilChanged: utilSphere.changed,
        mainAlpha: nodes.find(node => node.id === main)!.opacity, utilAlpha: nodes.find(node => node.id === util)!.opacity };
    };
    const first = await appearance();
    expect(first.utilColour.every(Number.isFinite)).toBe(true);
    expect(first.mainColour, "the changed file keeps its own colour").toEqual(own.at[main]);
    expect(first.utilColour, "the unchanged file keeps its own colour").toEqual(own.at[util]);
    expect([first.mainChanged, first.utilChanged]).toEqual([mode === "glow", false]);
    expect([first.mainMarble, first.utilMarble]).toEqual([true, true]);
    expect(first.mainAlpha).toBeCloseTo(0.94, 5);
    expect(first.utilAlpha).toBeCloseTo(backgroundAlpha, 5);
    await page.getByLabel("Playback speed").selectOption(String(rate));
    await page.getByRole("button", { name: "Play", exact: true }).click();
    const began = Date.now(), interval = 1000 / rate;
    for (const fraction of [0.1, 0.5, 0.85]) {
      await page.waitForTimeout(Math.max(0, interval * fraction - (Date.now() - began)));
      await expect(page.locator(".history-track")).toHaveAttribute("aria-valuenow", "4");
      await expect(page.locator(".history-play")).toHaveAttribute("aria-label", "Pause");
      expect(await appearance(), `no brightness ramp at ${fraction * 100}% of the interval`).toEqual(first);
    }
    await expect(page.locator(".history-track")).toHaveAttribute("aria-valuenow", "5");
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    if (mode === "glow") {
      await expect.poll(async () => (await drawnSphere(page, main)).changed).toBe(false);
      await expect.poll(async () => (await drawnSphere(page, util)).changed).toBe(true);
    } else {
      await expect.poll(async () => (await renderedNodes(page)).find(node => node.id === main)!.opacity).toBeCloseTo(backgroundAlpha, 5);
      await expect.poll(async () => (await renderedNodes(page)).find(node => node.id === util)!.opacity).toBeCloseTo(0.94, 5);
    }
    const stepped = await appearance();
    expect(stepped.mainColour).toEqual(own.next[main]);
    expect(stepped.utilColour).toEqual(own.next[util]);
    expect([stepped.mainChanged, stepped.utilChanged]).toEqual([false, mode === "glow"]);
    expect([stepped.mainMarble, stepped.utilMarble]).toEqual([true, true]);
    expect(stepped.mainAlpha).toBeCloseTo(backgroundAlpha, 5);
    expect(stepped.utilAlpha).toBeCloseTo(0.94, 5);
    // The final commit still has an event, although it uses today's graph. Closing history ends the emphasis.
    await page.locator(".history-track").press("End");
    await expect.poll(async () => (await drawnSphere(page, model)).changed).toBe(mode === "glow");
    await expect.poll(() => drawnColour(page, model)).toEqual(own.last[model]);
    await expect.poll(async () => (await renderedNodes(page)).find(node => node.id === model)!.opacity).toBeCloseTo(0.94, 5);
    await page.getByRole("button", { name: "History", exact: true }).click();
    await expect.poll(async () => (await drawnSphere(page, model)).changed).toBe(false);
    await expect.poll(() => drawnColour(page, model)).toEqual(own.today[model]);
    expect((await drawnSphere(page, model)).marble, "today the file is a marble").toBe(true);
    await expect.poll(async () => (await renderedNodes(page)).find(node => node.id === util)!.opacity).toBeCloseTo(0.94, 5);
  });
}

test("with the rest dimmed, the changed file keeps its alpha; closing history restores normal appearance", async ({ page, context, browser }) => {
  await emphasis("dim")({ context });
  await observeGraph(page);
  const address = entry(await commitWith(page, "Retire the legacy helper"));
  const own = await ownSpheres(browser, address, ["src/app/main.ts", "src/engine/util.ts"]);
  await page.goto(address);
  await settled(page);
  const nodes = await renderedNodes(page);
  const alpha = (id: string): number => nodes.find(node => node.id === id)!.opacity;
  expect(alpha("src/app/main.ts")).toBeCloseTo(0.94, 2);
  expect(alpha("src/engine/util.ts")).toBeCloseTo(0.2 * 0.94, 2);
  const changed = await drawnSphere(page, "src/app/main.ts"), unchanged = await drawnSphere(page, "src/engine/util.ts");
  expect(changed.colour, "under dim the changed file keeps its own colour").toEqual(own["src/app/main.ts"]);
  expect(unchanged.colour, "and the dimmed file its own").toEqual(own["src/engine/util.ts"]);
  expect([changed.changed, unchanged.changed], "under dim nothing wears the rim").toEqual([false, false]);
  expect([changed.marble, unchanged.marble], "under dim both keep their marbles").toEqual([true, true]);
  // Today, with the history closed, nothing is a step's change.
  await page.getByRole("button", { name: "History" }).click();
  await settled(page);
  expect((await renderedNodes(page)).every(node => Math.abs(node.opacity - 0.94) < 0.01 || Math.abs(node.opacity - 0.4 * 0.94) < 0.01), "today's picture has no emphasis").toBe(true);
});

/**
 * What was asked about is never dimmed by a step (2026-11-19, the owner: "temporal scrubbing wouldn't highlight the pinned
 * note (or wouldn't un-dim it)"). With util.ts pinned at "Retire the legacy helper", which changed main.ts and not util.ts,
 * the pinned file keeps its ordinary look under Dim and Both while the rest the step left dims; at the next step, which
 * changed util.ts, it is emphasised as any changed file is.
 */
for (const mode of ["dim", "both"] as const) {
  test(`under ${mode} a pinned file the step did not change keeps its ordinary look, and is emphasised when the step changes it`, async ({ page, context, browser }) => {
    test.setTimeout(60_000);
    await emphasis(mode)({ context });
    await observeGraph(page);
    const main = "src/app/main.ts", util = "src/engine/util.ts";
    // Open the scan root alongside the util.ts pin so every file in the sample stands as its own sphere: pinned util.ts,
    // changed main.ts, and the unchanged siblings the step left to dim.
    const pinned = (commit: string): string => `/samples/history/?s=${compressSnapshot({
      ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "flow", filters: { showCode: true, showTests: true, showAssets: false, showDocs: false, showUnsupported: true },
      openDirectories: new Set([""]), pinSet: { entries: [{ nodeId: util, symbol: "*" }] }, commit, layout: { forceGraph: { updateEnergy: 0 } }
    })}`;
    const drawn = async (target: Page): Promise<void> => {
      await expect.poll(async () => {
        if (await target.locator("#graph-svg").getAttribute("aria-busy") !== "false") return false;
        const ids = new Set((await renderedNodes(target)).map(node => node.id));
        return ids.has(main) && ids.has(util);
      }, { timeout: 60_000, message: "the pinned file and the changed file are drawn" }).toBe(true);
    };
    const [at, next] = await Promise.all([commitWith(page, "Retire the legacy helper"), commitWith(page, "Retire the legacy helper", "history", 1)]);
    const [ownAt, ownNext] = await ownColoursBatch(browser, [
      { key: `pinned:${pinned(at)}:${util}`, address: pinned(at), ready: drawn, read: async plain => drawnColour(plain, util) },
      { key: `pinned:${pinned(next)}:${util}`, address: pinned(next), ready: drawn, read: async plain => drawnColour(plain, util) }
    ]);
    const own = { at: ownAt, next: ownNext };
    await page.goto(pinned(at));
    await drawn(page);
    const nodes = await renderedNodes(page);
    const opacity = (id: string): number => nodes.find(node => node.id === id)!.opacity;
    expect(opacity(util), "the pinned file is not dimmed").toBeCloseTo(0.94, 5);
    expect(await drawnColour(page, util), "and keeps its own colour").toEqual(own.at);
    expect((await drawnSphere(page, util)).marble, "and its marble").toBe(true);
    expect((await drawnSphere(page, util)).changed, "and wears no rim before it changes").toBe(false);
    const changedAlpha = opacity(main);
    expect(nodes.filter(node => node.id !== util && node.id !== main).some(node => node.opacity < 0.2), "the rest the step left is dimmed").toBe(true);
    // The next step changed util.ts and not main.ts: util.ts, under Both, wears the rim while keeping its colour and marble; main.ts dims to a fifth.
    await page.locator(".history-track").press("ArrowRight");
    if (mode === "both") {
      await expect.poll(async () => (await drawnSphere(page, util)).changed).toBe(true);
      expect(await drawnColour(page, util), "util.ts keeps its own colour under the rim").toEqual(own.next);
      expect((await drawnSphere(page, util)).marble, "and keeps its marble").toBe(true);
    }
    // main.ts stands a hop from the pin, at the frontier, whose own alpha the step then takes to a fifth.
    await expect.poll(async () => (await renderedNodes(page)).find(node => node.id === main)?.opacity, "main.ts, unchanged now, dims").toBeLessThan(0.2);
    expect(changedAlpha, "and was brighter while the step had changed it").toBeGreaterThan(0.2);
    expect((await renderedNodes(page)).find(node => node.id === util)!.opacity).toBeCloseTo(0.94, 5);
  });
}

/**
 * Inside the wrappers (2026-11-11, the owner's "I don't see any of the nodes deep inside the bubbles lighting up when they
 * were affected by a commit"): a change is shown at the innermost thing the picture draws for it. Over the scripted
 * history sample in the Structure layout with nothing pinned, `src` is a bubble whose balloons `src/app` and `src/engine`
 * each hold two dots: at "Retire the legacy helper" main.ts changed and util.ts did not. `lib` is a bubble of its own two
 * files until that step: at "Rewrite the big helper as a huge one" lib/big.ts was deleted, its rewrite lib/huge.ts born,
 * and the deleted file, which has no dot, lights the innermost thing drawn for its directory, `lib`'s own skin. In the
 * Connections layout the sample is one island wrapped about its seed, main.ts. Read from the uploaded unit and skin buffers.
 */
const wrapped = (commit: string | null, spatialLayout: "structure" | "flow" = "structure"): string => `/samples/history/?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout, filters: { showCode: true, showTests: true, showAssets: false, showDocs: false, showUnsupported: true },
  commit, layout: { forceGraph: { updateEnergy: 0 } }
} as Parameters<typeof compressSnapshot>[0])}`;

interface DrawnUnit { seed: string; id: string; color: [number, number, number]; alpha: number; lit: number; veiled: boolean; marble: boolean }
interface DrawnSkin { seed: string; lit: number; alpha: number }

/** What the skins show within them and the skins themselves, as uploaded: each unit's colour, opacity and light, each skin's light and opacity. */
async function drawnBubbles(page: Page): Promise<{ files: DrawnUnit[]; balloons: DrawnUnit[]; skins: DrawnSkin[] }> {
  return page.evaluate(() => {
    const { scene } = (window as unknown as { renderedGraph: { scene: Scene } }).renderedGraph;
    const readFiles = (): DrawnUnit[] => {
      const mesh = scene.getObjectByName("Spatial shell files") as InstancedMesh | undefined;
      if (!mesh?.visible) return [];
      const records = mesh.userData.spatialUnits as Array<{ seed: string; id: string; veiled: boolean }>;
      const opacity = mesh.geometry.getAttribute("spatialOpacity"), lit = mesh.geometry.getAttribute("spatialLit") ?? mesh.geometry.getAttribute("spatialChanged");
      const veins = mesh.geometry.getAttribute("spatialMarbleVeins");
      return Array.from({ length: mesh.count }, (_, slot) => ({ seed: records[slot].seed, id: records[slot].id, veiled: records[slot].veiled,
        color: [mesh.instanceColor!.getX(slot), mesh.instanceColor!.getY(slot), mesh.instanceColor!.getZ(slot)] as [number, number, number],
        alpha: opacity.getX(slot), lit: lit ? lit.getX(slot) : NaN, marble: veins ? veins.getW(slot) === 1 : false }));
    };
    const readBalloons = (): DrawnUnit[] => {
      const mesh = scene.getObjectByName("Spatial shell balloons") as import("three").Mesh | undefined;
      if (!mesh?.visible) return [];
      const records = mesh.userData.spatialUnits as Array<{ seed: string; id: string; veiled: boolean; slot: number }>;
      const img = (mesh.material as unknown as { uniforms: { uBalloonData: { value: { image: { data: Float32Array; width: number } } } } }).uniforms.uBalloonData.value.image;
      const row1 = img.width * 4;
      return records.map(rec => {
        const at = row1 + rec.slot * 4;
        return { seed: rec.seed, id: rec.id, veiled: rec.veiled, color: [1, 1, 1] as [number, number, number], alpha: img.data[at], lit: img.data[at + 1], marble: false };
      });
    };
    const wrappers = scene.getObjectByName("Spatial wrappers") as import("three").Mesh;
    const ranges = (wrappers.userData.spatialWrappers as { ranges: Array<{ seed: string; group: number }> }).ranges;
    const wImg = (wrappers.material as unknown as { uniforms: { uWrapperData: { value: { image: { data: Float32Array; width: number } } } } }).uniforms.uWrapperData.value.image;
    const wRow1 = wImg.width * 4;
    const skins = wrappers.visible ? ranges.map(range => {
      const at = wRow1 + range.group * 4;
      return { seed: range.seed, lit: wImg.data[at + 1], alpha: wImg.data[at] };
    }) : [];
    return { files: readFiles(), balloons: readBalloons(), skins };
  });
}

const unit = (units: DrawnUnit[], id: string): DrawnUnit => {
  const found = units.find(item => item.id === id);
  expect(found, `${id} is drawn within a skin`).toBeDefined();
  return found!;
};
const skin = (skins: DrawnSkin[], seed: string): DrawnSkin => {
  const found = skins.find(item => item.seed === seed);
  expect(found, `${seed}'s skin is drawn`).toBeDefined();
  return found!;
};

/** The settled picture with these dots drawn within skins and these skins built. */
async function bubblesDrawn(page: Page, files: readonly string[], skins: readonly string[]): Promise<void> {
  await expect.poll(async () => {
    if (await page.locator("#graph-svg").getAttribute("aria-busy") !== "false") return false;
    const drawn = await drawnBubbles(page);
    return files.every(id => drawn.files.some(file => file.id === id)) && skins.every(seed => drawn.skins.some(item => item.seed === seed));
  }, { timeout: 60_000, message: "the sample's skins and the dots within them have been drawn" }).toBe(true);
}

test.describe("inside the wrappers", () => {
  test("a changed file's dot wears the rim while keeping its own colour and marble, and the next step moves the light", async ({ page, context, browser }) => {
    test.setTimeout(90_000);
    await emphasis("glow")({ context });
    await observeGraph(page);
    const dots = ["src/app/main.ts", "src/engine/util.ts"];
    const [at, next] = await Promise.all([commitWith(page, "Retire the legacy helper"), commitWith(page, "Retire the legacy helper", "history", 1)]);
    // Each dot's own colour at the step, at the next and today, read where nothing stands out.
    const dotQuery = (address: string) => ({
      key: `dots:${address}:${dots.join(",")}`,
      address,
      ready: (plain: Page) => bubblesDrawn(plain, dots, ["directory:src"]),
      read: async (plain: Page) => { const drawn = await drawnBubbles(plain); return Object.fromEntries(dots.map(id => [id, unit(drawn.files, id).color])); }
    });
    const [ownAt, ownNext, ownToday] = await ownColoursBatch(browser, [dotQuery(wrapped(at)), dotQuery(wrapped(next)), dotQuery(wrapped(null))]);
    const own = { at: ownAt, next: ownNext, today: ownToday };
    await page.goto(wrapped(at));
    await bubblesDrawn(page, dots, ["directory:src"]);
    const first = await drawnBubbles(page);
    const main = unit(first.files, "src/app/main.ts"), util = unit(first.files, "src/engine/util.ts");
    expect(main.color, "the changed dot keeps its own colour").toEqual(own.at["src/app/main.ts"]);
    expect(util.color.every(Number.isFinite)).toBe(true);
    expect(util.color, "the unchanged dot keeps its own colour").toEqual(own.at["src/engine/util.ts"]);
    expect([main.lit, util.lit], "only the changed dot wears the rim").toEqual([1, 0]);
    // Both changed and unchanged dots keep their marbles; the rim sits over the glass and veins.
    expect([main.marble, util.marble]).toEqual([true, true]);
    // At the interior cells' base alpha (0.82); under glow the rest are not dimmed.
    expect(main.alpha).toBeCloseTo(0.82, 5);
    expect(util.alpha).toBeCloseTo(0.82, 5);
    // The open balloon holding the lit dot is not lit itself, nor the skin around it: the dot says where.
    expect(unit(first.balloons, "src/app").lit).toBe(0);
    expect(unit(first.balloons, "src/engine").lit).toBe(0);
    expect(skin(first.skins, "directory:src")).toEqual({ seed: "directory:src", lit: 0, alpha: 1 });
    // Stepping on: util.ts changed and main.ts did not; the rim moves to util.ts and both keep their colours and marbles.
    await page.locator(".history-track").press("ArrowRight");
    await expect.poll(async () => unit((await drawnBubbles(page)).files, "src/engine/util.ts").lit).toBe(1);
    const stepped = await drawnBubbles(page);
    expect(unit(stepped.files, "src/app/main.ts").lit).toBe(0);
    expect(unit(stepped.files, "src/app/main.ts").color).toEqual(own.next["src/app/main.ts"]);
    expect(unit(stepped.files, "src/engine/util.ts").color).toEqual(own.next["src/engine/util.ts"]);
    expect([unit(stepped.files, "src/app/main.ts").marble, unit(stepped.files, "src/engine/util.ts").marble]).toEqual([true, true]);
    // Leaving the history restores every unit unrimmed.
    await page.getByRole("button", { name: "History", exact: true }).click();
    await expect.poll(async () => unit((await drawnBubbles(page)).files, "src/engine/util.ts").lit).toBe(0);
    const today = await drawnBubbles(page);
    expect(unit(today.files, "src/app/main.ts").color).toEqual(own.today["src/app/main.ts"]);
    expect(unit(today.files, "src/engine/util.ts").color).toEqual(own.today["src/engine/util.ts"]);
    expect(today.files.every(file => file.lit === 0)).toBe(true);
    expect(today.files.every(file => file.marble), "today every dot is a marble").toBe(true);
    expect([...today.balloons, ...today.skins].every(item => item.lit === 0)).toBe(true);
  });

  test("a deleted file, which has no dot, lights the innermost thing drawn for its directory", async ({ page, context }) => {
    await emphasis("glow")({ context });
    await observeGraph(page);
    await page.goto(wrapped(await commitWith(page, "Rewrite the big helper as a huge one")));
    await bubblesDrawn(page, ["lib/huge.ts", "lib/legacy.ts"], ["directory:lib", "directory:src"]);
    const drawn = await drawnBubbles(page);
    // lib/big.ts is gone; lib holds no bubble of its own directory, so its skin is the innermost thing drawn for it.
    expect(drawn.files.some(file => file.id === "lib/big.ts")).toBe(false);
    expect(skin(drawn.skins, "directory:lib").lit).toBe(1);
    expect(unit(drawn.files, "lib/huge.ts").lit, "the rewrite born in its place is a rimmed dot").toBe(1);
    expect(unit(drawn.files, "lib/legacy.ts").lit).toBe(0);
    expect(skin(drawn.skins, "directory:src").lit).toBe(0);
    // The step before deleted nothing in lib: its skin is not lit.
    await page.locator(".history-track").press("ArrowLeft");
    await expect.poll(async () => skin((await drawnBubbles(page)).skins, "directory:lib").lit).toBe(0);
  });

  test("with the rest dimmed, an unchanged dot and a bubble holding nothing lose alpha, while the change and what holds it keep theirs", async ({ page, context, browser }) => {
    await emphasis("dim")({ context });
    await observeGraph(page);
    const dots = ["src/app/main.ts", "src/engine/util.ts"], address = wrapped(await commitWith(page, "Retire the legacy helper"));
    const own = await ownColours(browser, address, plain => bubblesDrawn(plain, dots, ["directory:src"]),
      async plain => { const shown = await drawnBubbles(plain); return Object.fromEntries(dots.map(id => [id, unit(shown.files, id).color])); },
      `dots:${address}:${dots.join(",")}`);
    await page.goto(address);
    await bubblesDrawn(page, dots, ["directory:src"]);
    const drawn = await drawnBubbles(page);
    const main = unit(drawn.files, "src/app/main.ts"), util = unit(drawn.files, "src/engine/util.ts");
    expect(main.alpha).toBeCloseTo(0.82, 5);
    expect(util.alpha).toBeCloseTo(0.2 * 0.82, 5);
    expect(main.color, "under dim the changed file keeps its own colour").toEqual(own["src/app/main.ts"]);
    expect(util.color, "and the dimmed file its own").toEqual(own["src/engine/util.ts"]);
    expect([main.lit, util.lit], "under dim nothing wears the rim").toEqual([0, 0]);
    expect([main.marble, util.marble], "under dim every dot keeps its marble").toEqual([true, true]);
    expect(unit(drawn.balloons, "src/app").alpha).toBeCloseTo(1, 5);
    expect(unit(drawn.balloons, "src/engine").alpha).toBeCloseTo(0.2, 5);
    expect(skin(drawn.skins, "directory:src").alpha).toBeCloseTo(1, 5);
    expect([...drawn.balloons, ...drawn.skins].every(item => item.lit === 0), "dim lights nothing").toBe(true);
    await page.locator(".history-track").press("ArrowRight");
    await expect.poll(async () => unit((await drawnBubbles(page)).files, "src/app/main.ts").alpha).toBeCloseTo(0.2 * 0.82, 5);
    const next = await drawnBubbles(page);
    expect(unit(next.files, "src/engine/util.ts").alpha).toBeCloseTo(0.82, 5);
    expect(unit(next.balloons, "src/app").alpha).toBeCloseTo(0.2, 5);
    expect(unit(next.balloons, "src/engine").alpha).toBeCloseTo(1, 5);
    // A skin holding no change of the step dims with the unchanged: lib at "Call the view a screen", which renamed a file in src.
    await page.goto(wrapped(await commitWith(page, "Call the view a screen")));
    await bubblesDrawn(page, ["lib/big.ts", "lib/legacy.ts"], ["directory:lib", "directory:src"]);
    const renamed = await drawnBubbles(page);
    expect(skin(renamed.skins, "directory:lib").alpha).toBeCloseTo(0.2, 5);
    expect(unit(renamed.files, "lib/big.ts").alpha).toBeCloseTo(0.2 * 0.82, 5);
    expect(skin(renamed.skins, "directory:src").alpha).toBeCloseTo(1, 5);
  });

  test("with Changed Files at None, nothing within the skins is lit or dimmed", async ({ page, context }) => {
    await emphasis("none")({ context });
    await observeGraph(page);
    await page.goto(wrapped(await commitWith(page, "Rewrite the big helper as a huge one")));
    await bubblesDrawn(page, ["lib/huge.ts", "src/app/main.ts"], ["directory:lib", "directory:src"]);
    const drawn = await drawnBubbles(page);
    expect(drawn.files.length).toBe(6);
    expect(drawn.files.every(file => file.lit === 0)).toBe(true);
    expect(drawn.files.every(file => Math.abs(file.alpha - 0.82) < 1e-6)).toBe(true);
    expect(drawn.balloons.every(balloon => balloon.lit === 0 && Math.abs(balloon.alpha - 1) < 1e-6)).toBe(true);
    expect(drawn.skins.every(item => item.lit === 0 && Math.abs(item.alpha - 1) < 1e-6)).toBe(true);
  });

  test("in the Flow layout a changed file's dot inside an island's skin is rimmed; the island's seed glows as a sphere", async ({ page, context }) => {
    await emphasis("glow")({ context });
    await observeGraph(page);
    await page.goto(wrapped(await commitWith(page, "Teach the engine to smooth"), "flow"));
    await bubblesDrawn(page, ["src/engine/util.ts", "src/engine/model.ts"], ["src/app/main.ts"]);
    const drawn = await drawnBubbles(page);
    expect(unit(drawn.files, "src/engine/util.ts").lit).toBe(1);
    expect(unit(drawn.files, "src/engine/model.ts").lit).toBe(0);
    expect(skin(drawn.skins, "src/app/main.ts").lit).toBe(0);
    // At the step that changed the seed alone among the island's files that stand, the seed's sphere wears the rim and no dot does.
    await page.locator(".history-track").press("ArrowLeft");
    await expect.poll(async () => (await drawnSphere(page, "src/app/main.ts")).changed).toBe(true);
    const before = await drawnBubbles(page);
    expect(before.files.some(file => file.id === "src/app/main.ts"), "the seed is a sphere, never a dot").toBe(false);
    expect(unit(before.files, "src/engine/util.ts").lit).toBe(0);
  });
});

/**
 * Inside veils (2026-11-11; nested cell bags, 2026-12-05), over the veiling sample (`veilScript`), whose `big` tree
 * passes the files a picture draws within skins, `DRAWN_FILES`: while its small `wide` tree stands, `big` is veiled by
 * the picture's budget and renders its subdirectories as nested cell bags (`big/d00..`) with zero file dots drawn; once
 * `wide` is gone, `big` is open and the last three innermost directories of its last directory are veiled bubbles
 * within it. A change the picture does not draw as a dot lights the innermost bubble drawn that holds it, read from
 * the balloons' uploaded `spatialLit`.
 *
 * The sample is sized from the product's own budget, here and where it is built (2026-11-22). It was written as 1,050
 * files against a budget of 1,024; when the budget became 2,048 it veiled nothing, and both cases failed in the gate on
 * a premise that no longer held, the product lighting nothing wrongly. `VEILS` names what the sample veils today.
 */
const VEILS = veilShape(DRAWN_FILES);
const veiling = (commit: string): string => `/samples/history-veil/?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "structure", commit, layout: { forceGraph: { updateEnergy: 0 } }
} as Parameters<typeof compressSnapshot>[0])}`;

/** The bundle served holds the sample as today's budget shapes it: a bundle built for another budget is said at once. */
async function sampleFitsBudget(page: Page): Promise<void> {
  const data = await (await page.request.get("/samples/history-veil/explorer-data.json")).json() as { graph: { files: Record<string, unknown> } };
  const paths = new Set(Object.keys(data.graph.files));
  expect(paths.has(`${VEILS.corner[2]}/f09.ts`), `the veiling sample was built for a budget of ${DRAWN_FILES} files: its last veiled directory is ${VEILS.corner[2]}`).toBe(true);
  expect([...paths].filter(path => path.startsWith("big/")).length, "the big tree alone passes the budget").toBeGreaterThan(DRAWN_FILES);
}

/** The settled picture with these balloons drawn and the big tree's skin built. */
async function balloonsDrawn(page: Page, ids: readonly string[]): Promise<void> {
  await expect.poll(async () => {
    if (await page.locator("#graph-svg").getAttribute("aria-busy") !== "false") return false;
    const drawn = await drawnBubbles(page);
    return ids.every(id => drawn.balloons.some(balloon => balloon.id === id)) && drawn.skins.some(item => item.seed === "directory:big");
  }, { timeout: 150_000, intervals: [1000], message: "the veiling sample's balloons have been drawn" }).toBe(true);
}

test.describe("inside veils", () => {
  test.setTimeout(240_000);

  test("a change inside a veiled bubble lights that bubble and none of its siblings", async ({ page, context }) => {
    await emphasis("glow")({ context });
    await observeGraph(page);
    await sampleFitsBudget(page);
    await page.goto(veiling(await commitWith(page, "Retire the small tree and touch a veiled corner", "history-veil")));
    const lastDir = VEILS.corner[1].slice(0, VEILS.corner[1].lastIndexOf("/"));
    await balloonsDrawn(page, [lastDir]);
    const drawn = await drawnBubbles(page);
    // Outside-in fair allocation (`allocatePictureUnits`, 2026-12-06) keeps the overflow directory `lastDir` veiled
    // as a frosted marble; touching `VEILS.touchedCorner` inside it lights `lastDir` alone, with no dots or siblings lit.
    const veiledCorner = unit(drawn.balloons, lastDir);
    expect(veiledCorner.veiled, `${lastDir} is veiled as an overflow frosted marble`).toBe(true);
    expect(drawn.files.some(file => file.id === VEILS.touchedCorner)).toBe(false);
    expect(veiledCorner.lit).toBe(1);
    expect(drawn.balloons.filter(balloon => balloon.lit === 1).map(balloon => balloon.id)).toEqual([lastDir]);
    expect(skin(drawn.skins, "directory:big").lit).toBe(0);
    expect(drawn.files.some(file => file.lit === 1)).toBe(false);
  });

  test("outside-in fair allocation keeps the touched file's dot lit inside big while honoring the budget and veiling overflow chambers", async ({ page, context }) => {
    await emphasis("glow")({ context });
    await observeGraph(page);
    await sampleFitsBudget(page);
    await page.goto(veiling(await commitWith(page, "Touch a corner of the big tree", "history-veil")));
    const lastDir = VEILS.corner[1].slice(0, VEILS.corner[1].lastIndexOf("/"));
    await balloonsDrawn(page, [lastDir]);
    const drawn = await drawnBubbles(page);
    // Under outside-in fair allocation there is no all-or-nothing cliff: `wide` keeps all 10 dots, `big` opens up to
    // `DRAWN_FILES - 10` dots (including `VEILS.touchedWhole`, whose dot lights up directly), and `lastDir` stays veiled.
    expect(drawn.files.filter(file => file.seed === "directory:wide").length).toBe(10);
    expect(drawn.files.length).toBeLessThanOrEqual(DRAWN_FILES);
    expect(unit(drawn.balloons, lastDir).veiled).toBe(true);
    expect(unit(drawn.balloons, lastDir).lit).toBe(0);
    expect(unit(drawn.files, VEILS.touchedWhole).lit).toBe(1);
    expect(drawn.files.filter(file => file.lit === 1).map(file => file.id)).toEqual([VEILS.touchedWhole]);
    expect(drawn.balloons.some(balloon => balloon.lit === 1)).toBe(false);
    expect(drawn.skins.every(item => item.lit === 0)).toBe(true);
  });
});

test("the speed beside play is Tuning's Play Rate: choosing one sets the other, and the chosen rate is remembered", async ({ page }) => {
  await observeGraph(page);
  await page.goto(entry(await commitWith(page, "Retire the legacy helper")));
  await settled(page);
  const speed = page.getByLabel("Playback speed");
  await expect(speed).toHaveValue("2");
  await expect(page.locator("#tuning-history-play-rate")).toHaveValue("2");
  await speed.selectOption("4");
  await expect(page.locator("#tuning-history-play-rate")).toHaveValue("4");
  await expect(page.locator("#tuning-history-play-rate-value")).toHaveText("4");
  // The settings are written a moment after a change; the reload waits for the write.
  await expect.poll(() => page.evaluate(() => (JSON.parse(window.localStorage.getItem("live-docs-explorer:ui:v2") ?? "{}") as { tuning?: { history?: { playRate?: number } } }).tuning?.history?.playRate)).toBe(4);
  await page.reload();
  await settled(page);
  await expect(page.getByLabel("Playback speed")).toHaveValue("4");
  // A rate set in Tuning that the control does not offer is shown as its own option, so the control never lies.
  await page.getByRole("button", { name: /^Layout tuning/ }).click();
  const slider = page.locator("#tuning-history-play-rate");
  await expect(slider).toBeVisible();
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("4.5");
  await expect(page.getByLabel("Playback speed")).toHaveValue("4.5");
  await expect(page.getByLabel("Playback speed").locator("option[data-foreign]")).toHaveText("4.5 steps/s");
});
