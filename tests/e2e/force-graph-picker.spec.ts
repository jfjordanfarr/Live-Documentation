/**
 * The 3D map's two regressions from 2026-12-16.
 * 1. A press where two translucent directory shells stand one behind the other asks which was meant: a picker that
 *    offers the uniquely emphasized enclosed shell (`history`) first though it stands behind, covers neither shell's
 *    name, previews the choice in focus, and pops the shell chosen, and no other, by Enter or by a tap.
 * 2. A switch between Structure and Flow clears the previous layout's membranes at once instead of showing them
 *    while the nodes move.
 */
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import type { PerspectiveCamera, Scene } from "three";

import { observeGraph, rayAt, renderedNodes, type RayReading } from "./force-graph-observation";
import { folderAddress, linkOf } from "./link-state";

test.use({ viewport: { width: 1280, height: 800 } });

const REAR_DIR = "packages/engine/src/live-docs/history";
const FRONT_DIR = "packages/explorer/src";
const REAR_SEED = `shell:${REAR_DIR}`;
const FRONT_SEED = `shell:${FRONT_DIR}`;

interface MembraneStateSnapshot {
  visible: boolean;
  mode: "structure" | "flow";
  groupCount: number;
  vertexCount: number;
  triangleCount: number;
  buildMs: number;
  drawCalls: number;
}

interface WrapperRange {
  seed: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

type ObservedSceneWindow = Window & {
  renderedGraph?: {
    scene: Scene & {
      userData: {
        spatialMembranes?: { getState: () => MembraneStateSnapshot };
      };
    };
    camera: PerspectiveCamera;
  };
};

async function waitSpatialSettled(page: Page): Promise<void> {
  await page.waitForFunction(() => Boolean((window as unknown as ObservedSceneWindow).renderedGraph), undefined, { timeout: 45_000 });
  await expect.poll(async () => page.evaluate(() => {
    const map = document.getElementById("graph-svg");
    return map?.getAttribute("aria-busy") === "false" && !map.dataset.building;
  }), { timeout: 60_000, intervals: [150] }).toBe(true);
  await page.waitForTimeout(350);
}

async function maybeCapture(page: Page, filename: string): Promise<void> {
  const dir = process.env.CAPTURE_DIR;
  if (!dir) return;
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, filename) });
}

/**
 * Opens the room on `history`, turns the camera to look through `explorer/src` at it, and finds a point of the canvas
 * where a ray meets `explorer/src`'s skin strictly before `history`'s with no sphere on it: the press the picker is
 * for. The order is read from the uploaded picture (`rayAt`), not from the picker, so that the picker's own order,
 * `history` first though it stands behind, is held against an independent reading.
 */
async function contestedPoint(page: Page): Promise<{ x: number; y: number }> {
  await observeGraph(page);
  await page.goto(`/?view=local&mode=3d&layout=flow&dir=${encodeURIComponent(REAR_DIR)}`);
  await waitSpatialSettled(page);

  // Align the camera along the line from REAR_SEED through FRONT_SEED so both translucent skins
  // stack along the sightline, matching the occluded history · 32 geometry.
  const rearAt = await page.evaluate(({ rearSeed, frontSeed }) => {
    const observed = (window as unknown as ObservedSceneWindow).renderedGraph!;
    const wrappers = observed.scene.getObjectByName("Spatial wrappers") as { userData: { spatialWrappers?: { ranges: WrapperRange[] } } } | undefined;
    const ranges = wrappers?.userData.spatialWrappers?.ranges ?? [];
    const rear = ranges.find(r => r.seed === rearSeed);
    const front = ranges.find(r => r.seed === frontSeed);
    if (!rear || !front) return null;
    const dx = front.x - rear.x, dy = front.y - rear.y, dz = front.z - rear.z;
    const apart = Math.hypot(dx, dy, dz);
    if (apart < 1e-3) return null;
    const dist = Math.max(apart + front.radius * 2.35, rear.radius * 11);
    const cam = observed.camera;
    cam.position.set(rear.x + (dx / apart) * dist, rear.y + (dy / apart) * dist, rear.z + (dz / apart) * dist);
    cam.lookAt(rear.x, rear.y, rear.z);
    cam.updateMatrixWorld(true);
    return { x: rear.x, y: rear.y, z: rear.z };
  }, { rearSeed: REAR_SEED, frontSeed: FRONT_SEED });

  expect(rearAt, `both ${REAR_SEED} and ${FRONT_SEED} shells are present`).not.toBeNull();
  // Wait for camera & labels to settle on the aligned sightline. The map keeps the camera where it was put and turns it
  // toward its own middle, so where the rear shell stands on the canvas is asked only once that is done.
  await page.waitForTimeout(450);
  const aligned = await page.evaluate(at => {
    const cam = (window as unknown as ObservedSceneWindow).renderedGraph!.camera, rect = document.querySelector("#graph-svg canvas")!.getBoundingClientRect();
    const projected = cam.position.clone().set(at.x, at.y, at.z).project(cam);
    return { x: rect.left + (projected.x + 1) * rect.width / 2, y: rect.top + (1 - projected.y) * rect.height / 2 };
  }, rearAt!);

  // A small grid around the aligned rear centre. The front shell's skin must be met first and the rear's after it:
  // a point where the two are met in the other order, or where either is missed, is not the contested press.
  const probes: Array<{ x: number; y: number }> = [];
  for (let dy = -36; dy <= 36; dy += 6) {
    for (let dx = -36; dx <= 36; dx += 6) {
      probes.push({ x: aligned.x + dx, y: aligned.y + dy });
    }
  }
  const enters = (reading: RayReading, seed: string): number | undefined => reading.skins.find(skin => skin.seed === seed)?.enter;
  const readings = await rayAt(page, probes);
  const hitIndex = readings.findIndex(reading => {
    const front = enters(reading, FRONT_SEED), rear = enters(reading, REAR_SEED);
    return reading.canvas && reading.spheres.length === 0 && front !== undefined && rear !== undefined && front < rear;
  });
  expect(hitIndex, "a canvas point where the ray meets explorer/src's skin before history's, with no sphere on it").toBeGreaterThanOrEqual(0);
  return probes[hitIndex];
}

interface Box { left: number; top: number; right: number; bottom: number }

/**
 * The picker's rectangle and, for each of the two shells, the name the map draws for it (its pill, or the focus chip
 * when the shell is what the map is about): the name's rectangle when it is drawn with a size, and whether it is the
 * one the picker previews.
 */
async function pickerAndNames(page: Page): Promise<{ picker: Box | null; names: Array<{ id: string; box: Box | null; previewed: boolean }> }> {
  return page.evaluate(ids => {
    const boxOf = (element: Element): Box | null => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom } : null;
    };
    const picker = document.querySelector('.force-graph-picker[role="menu"]');
    const drawn = [...document.querySelectorAll<HTMLElement>(".force-graph-label, .force-graph-focus")]
      .filter(name => name.checkVisibility({ visibilityProperty: true }));
    return {
      picker: picker ? boxOf(picker) : null,
      names: ids.map(id => {
        const name = drawn.find(one => one.dataset.nodeId === id);
        return { id, box: name ? boxOf(name) : null, previewed: name?.dataset.hovered === "true" };
      })
    };
  }, [REAR_SEED, FRONT_SEED]);
}

/**
 * Holds, in one focus state of the picker, that the shell in focus is the one previewed and the other is not, that
 * both shells' names are drawn, and that the picker covers neither. The names are read once they have come to rest:
 * a preview may move them, and the picker stays where it opened.
 */
async function expectNamesClear(page: Page, where: string, previewed: string): Promise<void> {
  await expect.poll(async () => (await pickerAndNames(page)).names.filter(name => name.previewed).map(name => name.id),
    { message: `${where}: the one shell previewed` }).toEqual([previewed]);
  let last = "";
  await expect.poll(async () => {
    const now = JSON.stringify(await pickerAndNames(page)), still = now === last;
    last = now;
    return still;
  }, { message: `${where}: the names come to rest`, intervals: [150] }).toBe(true);
  const { picker, names } = await pickerAndNames(page);
  expect(picker, `${where}: the picker is drawn`).not.toBeNull();
  for (const name of names) {
    expect(name.box, `${where}: ${name.id}'s name is drawn, with a size`).not.toBeNull();
    const apart = name.box!.left >= picker!.right || name.box!.right <= picker!.left || name.box!.top >= picker!.bottom || name.box!.bottom <= picker!.top;
    expect(apart, `${where}: the picker stands clear of ${name.id}'s name (${JSON.stringify({ picker, name: name.box })})`).toBe(true);
  }
}

/**
 * What the picture holds now, read from its uploaded instances: the shells standing wrapped, and the files that are
 * spheres of their own. A file inside a wrapped shell has no instance until the shell is popped.
 */
async function drawnNow(page: Page): Promise<{ shells: string[]; files: string[] }> {
  const drawn = (await renderedNodes(page)).map(node => node.id);
  return { shells: drawn.filter(id => id.startsWith("shell:")), files: drawn.filter(id => !/^[a-z]+:/u.test(id)) };
}

/** Of these ids, the ones that stand in this directory: its own files, and the shells of the directories inside it. */
const inside = (ids: readonly string[], directory: string): string[] =>
  ids.filter(id => id.startsWith(`${directory}/`) || id.startsWith(`shell:${directory}/`));

/** The shells the link says stand popped, in a steady order. */
const poppedIn = (page: Page): string[] => [...(linkOf(page).popped ?? [])].sort();

test("a press where two 3D shells stand one behind the other opens a picker clear of both names, which previews each choice and pops the one chosen", async ({ page }) => {
  test.setTimeout(120_000);
  const press = await contestedPoint(page);
  await maybeCapture(page, "01-aligned-before-press.png");
  const before = await drawnNow(page);
  expect(before.shells, "both shells stand wrapped before the press").toEqual(expect.arrayContaining([REAR_SEED, FRONT_SEED]));
  const poppedBefore = poppedIn(page);
  for (const directory of [REAR_DIR, FRONT_DIR]) expect(poppedBefore, `${directory} is not popped before a choice`).not.toContain(folderAddress(directory));

  // Short press opens the contested-press picker.
  await page.mouse.click(press.x, press.y);
  const picker = page.locator('.force-graph-picker[role="menu"]');
  await expect(picker).toBeVisible();
  await expect(picker).toHaveAttribute("aria-label", "Open folder");
  // Zero visible prose heading inside the picker (only menuitem buttons).
  await expect(picker.locator(".item-menu-heading")).toHaveCount(0);

  const items = picker.locator('[role="menuitem"]');
  expect(await items.count()).toBeGreaterThanOrEqual(2);
  // The uniquely emphasized enclosed shell (`history`) is offered and focused first, though the ray meets it second.
  await expect(items.nth(0)).toContainText("history");
  await expect(items.nth(1)).toContainText("explorer/src");
  await expect(items.nth(0)).toBeFocused();
  await expectNamesClear(page, "history in focus", REAR_SEED);
  await maybeCapture(page, "02-picker-initial-history-first.png");

  // ArrowDown moves focus to the enveloping outer shell (`explorer/src`), and the preview with it.
  await page.keyboard.press("ArrowDown");
  await expect(items.nth(1)).toBeFocused();
  await expectNamesClear(page, "explorer/src in focus", FRONT_SEED);
  await maybeCapture(page, "03-picker-down-explorer.png");

  // Escape closes the picker and returns focus to #graph-svg, and pops neither shell: in the link, and in the picture.
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(page.locator("#graph-svg")).toBeFocused();
  await waitSpatialSettled(page);
  expect(poppedIn(page), "Escape pops neither shell").toEqual(poppedBefore);
  expect((await drawnNow(page)).shells, "both shells stand wrapped after Escape").toEqual(expect.arrayContaining([REAR_SEED, FRONT_SEED]));

  // Reopen and press Enter directly: the prioritized enclosed shell (`history`) is popped, and it alone.
  await page.mouse.click(press.x, press.y);
  await expect(picker).toBeVisible();
  await expect(items.nth(0)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(picker).toBeHidden();
  await expect.poll(() => poppedIn(page), { message: "Enter pops history, and history alone" }).toEqual([...poppedBefore, folderAddress(REAR_DIR)].sort());
  await waitSpatialSettled(page);
  const after = await drawnNow(page);
  expect(after.shells, "history's shell is gone").not.toContain(REAR_SEED);
  expect(after.shells, "explorer/src stays wrapped").toContain(FRONT_SEED);
  const exposed = inside(after.files, REAR_DIR).filter(id => !before.files.includes(id));
  expect(exposed.length, "history's own files are drawn as spheres that were not drawn before").toBeGreaterThan(0);
  await maybeCapture(page, "04-after-enter-opened-history.png");
});

test.describe("by touch", () => {
  test.use({ hasTouch: true });

  test("a tap on the picker's other choice pops the outer shell and leaves the enclosed one wrapped", async ({ page }) => {
    test.setTimeout(120_000);
    const press = await contestedPoint(page);
    const before = await drawnNow(page);
    const poppedBefore = poppedIn(page);
    expect(poppedBefore, "explorer/src is not popped before the tap").not.toContain(folderAddress(FRONT_DIR));

    await page.touchscreen.tap(press.x, press.y);
    const picker = page.locator('.force-graph-picker[role="menu"]');
    await expect(picker).toBeVisible();
    const other = picker.locator('[role="menuitem"]').nth(1);
    await expect(other).toContainText("explorer/src");
    // A finger needs room: the choice is at least 44 px tall.
    expect((await other.boundingBox())!.height, "the choice is tall enough for a finger").toBeGreaterThanOrEqual(44);
    await other.tap();
    await expect(picker).toBeHidden();
    await expect.poll(() => poppedIn(page), { message: "the tap pops explorer/src, and it alone" }).toEqual([...poppedBefore, folderAddress(FRONT_DIR)].sort());
    await waitSpatialSettled(page);
    const after = await drawnNow(page);
    expect(after.shells, "explorer/src's shell is gone").not.toContain(FRONT_SEED);
    expect(after.shells, "history stays wrapped").toContain(REAR_SEED);
    const exposed = inside([...after.files, ...after.shells], FRONT_DIR).filter(id => !before.files.includes(id) && !before.shells.includes(id));
    expect(exposed.length, "what explorer/src held is drawn: its files, and the shells of its directories").toBeGreaterThan(0);
  });
});

test("switching 3D Structure and Flow clears stale translucent membranes immediately and rebuilds cleanly", async ({ page }) => {
  test.setTimeout(180_000);
  await observeGraph(page);
  // 1a. Scan root in 3D Structure omits the root hub-and-direct-files capsule membrane (chamber and spokes remain).
  await page.goto("/?view=local&mode=3d&layout=structure");
  await waitSpatialSettled(page);
  const repoRoot = await page.evaluate(() =>
    (window as unknown as ObservedSceneWindow).renderedGraph?.scene.userData.spatialMembranes?.getState()
  );
  expect(repoRoot?.visible).toBe(false);
  expect(repoRoot?.groupCount).toBe(0);
  expect(repoRoot?.drawCalls).toBe(0);

  // 1b. Non-root open directory (`scripts`, 15 direct files / 190 total files): Structure emits its direct-file
  //     membrane, Structure → Flow drops it immediately on switch/packing, and returning to Structure rebuilds it.
  await page.goto("/?view=local&mode=3d&layout=structure&dir=scripts");
  await waitSpatialSettled(page);

  const repoStructure = await page.evaluate(() =>
    (window as unknown as ObservedSceneWindow).renderedGraph?.scene.userData.spatialMembranes?.getState()
  );
  expect(repoStructure?.visible).toBe(true);
  expect(repoStructure?.mode).toBe("structure");
  expect(repoStructure?.groupCount ?? 0).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Flow", exact: true }).click();
  const repoDuringFlow = await page.evaluate(() =>
    (window as unknown as ObservedSceneWindow).renderedGraph?.scene.userData.spatialMembranes?.getState()
  );
  expect(repoDuringFlow?.visible).toBe(false);
  expect(repoDuringFlow?.groupCount).toBe(0);
  expect(repoDuringFlow?.drawCalls).toBe(0);

  await page.getByRole("button", { name: "Structure", exact: true }).click();
  await expect.poll(async () => page.evaluate(() => {
    const s = (window as unknown as ObservedSceneWindow).renderedGraph?.scene.userData.spatialMembranes?.getState();
    return s ? { visible: s.visible, mode: s.mode, positive: s.groupCount > 0 } : null;
  }), { timeout: 20_000, intervals: [150] }).toEqual({ visible: true, mode: "structure", positive: true });

  // 2. Estate Whole (both Structure and Flow build visible covalent membranes): round-trip Structure → Flow → Structure.
  await page.goto("/samples/estate/?view=local&mode=3d&layout=structure");
  await waitSpatialSettled(page);
  await page.getByRole("button", { name: "Whole", exact: true }).click();
  await waitSpatialSettled(page);
  await expect.poll(async () => page.evaluate(() => {
    const s = (window as unknown as ObservedSceneWindow).renderedGraph?.scene.userData.spatialMembranes?.getState();
    return s ? { visible: s.visible, mode: s.mode, positive: s.groupCount > 0 } : null;
  }), { timeout: 15_000, intervals: [150] }).toEqual({ visible: true, mode: "structure", positive: true });
  await maybeCapture(page, "05-estate-whole-structure-rest.png");

  await page.getByRole("button", { name: "Flow", exact: true }).click();
  const estateDuringFlow = await page.evaluate(() =>
    (window as unknown as ObservedSceneWindow).renderedGraph?.scene.userData.spatialMembranes?.getState()
  );
  // Below 120 nodes physics switches immediately rather than deferring; either hidden or already Flow, never stale Structure.
  expect(!estateDuringFlow?.visible || estateDuringFlow.mode === "flow").toBe(true);

  await expect.poll(async () => page.evaluate(() => {
    const s = (window as unknown as ObservedSceneWindow).renderedGraph?.scene.userData.spatialMembranes?.getState();
    return s ? { visible: s.visible, mode: s.mode, positive: s.groupCount > 0 } : null;
  }), { timeout: 15_000, intervals: [150] }).toEqual({ visible: true, mode: "flow", positive: true });
  await maybeCapture(page, "06-estate-whole-flow-rest.png");

  // Rapid reversal back to Structure never shows stale Flow membranes and rebuilds Structure cleanly.
  await page.getByRole("button", { name: "Structure", exact: true }).click();
  const estateDuringStructure = await page.evaluate(() =>
    (window as unknown as ObservedSceneWindow).renderedGraph?.scene.userData.spatialMembranes?.getState()
  );
  expect(!estateDuringStructure?.visible || estateDuringStructure.mode === "structure").toBe(true);

  await expect.poll(async () => page.evaluate(() => {
    const s = (window as unknown as ObservedSceneWindow).renderedGraph?.scene.userData.spatialMembranes?.getState();
    return s ? { visible: s.visible, mode: s.mode, positive: s.groupCount > 0 } : null;
  }), { timeout: 15_000, intervals: [150] }).toEqual({ visible: true, mode: "structure", positive: true });
});
