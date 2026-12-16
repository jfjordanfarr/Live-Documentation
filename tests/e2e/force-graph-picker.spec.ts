/**
 * Production 3D regressions for Astra's Wave 2A visual fixes (2026-12-16):
 * 1. Contested-press picker for overlapping translucent directory shells — prioritizes a uniquely
 *    emphasized enclosed target (`history`), clears both shell labels, previews on focus/hover,
 *    supports Arrow/Escape/Enter keyboard flow, and uses zero visible prose heading.
 * 2. Structure ↔ Flow layout switch clears stale translucent membranes immediately on deferral
 *    instead of flashing the previous mode's hulls while nodes move.
 */
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import type { PerspectiveCamera, Scene } from "three";

import { observeGraph, rayAt } from "./force-graph-observation";
import { linkOf } from "./link-state";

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

test("contested press on aligned overlapping 3D shells opens a label-clear picker prioritizing the emphasized enclosed cluster", async ({ page }) => {
  await observeGraph(page);
  await page.goto(`/?view=local&mode=3d&layout=flow&dir=${encodeURIComponent(REAR_DIR)}`);
  await waitSpatialSettled(page);

  // Align the camera along the line from REAR_SEED through FRONT_SEED so both translucent skins
  // stack along the sightline, matching the occluded history · 32 geometry.
  const aligned = await page.evaluate(({ rearSeed, frontSeed }) => {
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
    const rect = document.querySelector("#graph-svg canvas")!.getBoundingClientRect();
    const projected = cam.position.clone().set(rear.x, rear.y, rear.z).project(cam);
    return {
      x: rect.left + (projected.x + 1) * rect.width / 2,
      y: rect.top + (1 - projected.y) * rect.height / 2,
      rearRadius: rear.radius,
      frontRadius: front.radius
    };
  }, { rearSeed: REAR_SEED, frontSeed: FRONT_SEED });

  expect(aligned, `both ${REAR_SEED} and ${FRONT_SEED} shells are present`).not.toBeNull();
  // Wait for camera & labels to settle on the aligned sightline.
  await page.waitForTimeout(450);

  // Search a small grid around the aligned rear centre for a canvas point where the ray hits both
  // shells (FRONT_SEED before REAR_SEED) with zero free file sphere intercepting it.
  const probes: Array<{ x: number; y: number }> = [];
  for (let dy = -36; dy <= 36; dy += 6) {
    for (let dx = -36; dx <= 36; dx += 6) {
      probes.push({ x: aligned!.x + dx, y: aligned!.y + dy });
    }
  }
  const readings = await rayAt(page, probes);
  const hitIndex = readings.findIndex(r =>
    r.canvas
    && r.spheres.length === 0
    && r.skins.length >= 2
    && r.skins.some(s => s.seed === FRONT_SEED)
    && r.skins.some(s => s.seed === REAR_SEED)
  );
  expect(hitIndex, "found a canvas point where both translucent shells stack without a sphere on the ray").toBeGreaterThanOrEqual(0);
  const press = probes[hitIndex];
  await maybeCapture(page, "01-aligned-before-press.png");

  // Short press opens the contested-press picker.
  await page.mouse.click(press.x, press.y);
  const picker = page.locator('.force-graph-picker[role="menu"]');
  await expect(picker).toBeVisible();
  await expect(picker).toHaveAttribute("aria-label", "Open folder");
  // Zero visible prose heading inside the picker (only menuitem buttons).
  await expect(picker.locator(".item-menu-heading")).toHaveCount(0);

  const items = picker.locator('[role="menuitem"]');
  expect(await items.count()).toBeGreaterThanOrEqual(2);
  // Blind-probe refinement: the uniquely emphasized enclosed cluster (`history`) is focused first.
  await expect(items.nth(0)).toContainText("history");
  await expect(items.nth(0)).toBeFocused();
  await maybeCapture(page, "02-picker-initial-history-first.png");

  // Verify zero rectangle overlap between the picker and both candidate shell labels.
  const overlap = await page.evaluate(({ rearId, frontId }) => {
    const pickerRect = document.querySelector('.force-graph-picker[role="menu"]')?.getBoundingClientRect();
    if (!pickerRect) return { ok: false, reason: "missing picker" };
    const intersects = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const labels = [...document.querySelectorAll("#graph-svg .force-graph-label")] as HTMLElement[];
    const conflicts: string[] = [];
    for (const label of labels) {
      const id = label.dataset.nodeId ?? "";
      if (id !== rearId && id !== frontId) continue;
      const box = label.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) continue;
      if (intersects(pickerRect, box)) conflicts.push(id);
    }
    return { ok: conflicts.length === 0, conflicts };
  }, { rearId: REAR_SEED, frontId: FRONT_SEED });
  expect(overlap.ok, `picker must not cover candidate shell labels (${JSON.stringify(overlap)})`).toBe(true);

  // ArrowDown moves focus to the enveloping outer shell (`explorer/src`).
  await page.keyboard.press("ArrowDown");
  await expect(items.nth(1)).toBeFocused();
  await expect(items.nth(1)).toContainText("explorer/src");
  await maybeCapture(page, "03-picker-down-explorer.png");

  // Escape closes the picker and returns focus to #graph-svg without opening either folder.
  const before = linkOf(page);
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(page.locator("#graph-svg")).toBeFocused();
  expect(linkOf(page).openFolders).toEqual(before.openFolders);

  // Reopen and press Enter directly to open the prioritized enclosed folder (`history`).
  await page.mouse.click(press.x, press.y);
  await expect(picker).toBeVisible();
  await expect(items.nth(0)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(picker).toBeHidden();
  await expect.poll(() => linkOf(page).openFolders).toContain(`${REAR_DIR}/`);
  await waitSpatialSettled(page);
  await maybeCapture(page, "04-after-enter-opened-history.png");
});

test("switching 3D Structure and Flow clears stale translucent membranes immediately and rebuilds cleanly", async ({ page }) => {
  await observeGraph(page);
  // 1. Large repository (>120 nodes): Structure → Flow immediately drops stale Structure membranes during deferral,
  //    and switching back to Structure restores them cleanly.
  await page.goto("/?view=local&mode=3d&layout=structure");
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
