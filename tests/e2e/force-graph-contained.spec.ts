import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { browserLaunchOptions, RENDERER_VARIABLE } from "./browser-launch";
import { clippedContainedMark, compareContainedRendering } from "./contained-sphere-reference";
import { observeGraph } from "./force-graph-observation";
import { localMapSettled } from "./still-picture";

const entry = "/samples/estate/?view=local&mode=3d&dir=Portal&layout=structure";
test.use({ viewport: { width: 1280, height: 800 } });

async function arrive(page: Page, native: boolean) {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error)));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  // The independent reference draws a plain sphere of the kind's colour, so the files are drawn without marbles, the
  // default (again since 2026-11-19; marbles were on 2026-11-18 and 19); the marble's own shading has no independent
  // reference here.
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { appearance: { marbles: "off" } } })
  });
  if (native) await page.addInitScript(() => {
    const getExtension = WebGL2RenderingContext.prototype.getExtension;
    WebGL2RenderingContext.prototype.getExtension = function (name: string) {
      return name === "OES_sample_variables" ? null : Reflect.apply(getExtension, this, [name]);
    };
  });
  await observeGraph(page);
  await page.goto(entry);
  // SwiftShader advances physics substeps slowly under parallel WebGL workers (~5 substeps/s); allow headroom without relaxing any pixel oracle.
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: native ? 60_000 : 25_000 });
  const renderer = await page.locator("#graph-svg canvas").evaluate((canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext("webgl2")!, info = gl.getExtension("WEBGL_debug_renderer_info");
    return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  });
  test.info().annotations.push({ type: "WebGL", description: renderer });
  return { errors, renderer };
}

for (const native of [false, true]) {
  const backend = native ? "native compatibility" : "per-sample";
  // On D3D12, even a fixed WebGL draw of four overlapping translucent spheres can vary by one colour step with MSAA.
  // Run only the exact native comparison in SwiftShader. Both independent draws keep multisampling and the same shaders.
  const compare = native ? test.extend({ launchOptions: browserLaunchOptions({ ...process.env, [RENDERER_VARIABLE]: "software" }) }) : test;
  compare(`${backend} contained files match independent native rendering through clipping, lens shifts and overlap${native ? " (software WebGL)" : ""}`, async ({ page }) => {
    if (native) test.setTimeout(120_000);
    const { errors, renderer } = await arrive(page, native);
    if (native) expect(renderer, "the exact native comparison uses software WebGL").toContain("SwiftShader");
    const report = await compareContainedRendering(page, native);
    await test.info().attach("native-rendering-comparison", { body: JSON.stringify(report), contentType: "application/json" });
    expect(report.material).toBe(native ? "MeshLambertMaterial" : "RawShaderMaterial");
    expect(report.vertices).toBe(native ? 169 : 4);
    expect(report.samples, "the coverage comparison exercises actual multisampling").toBeGreaterThan(1);
    for (const pose of report.results) {
      if (pose.visible) expect(pose.covered, `${pose.name}: the independent reference actually draws a surface`).toBeGreaterThan(20);
      else expect(pose.covered, `${pose.name}: the independent FrontSide reference draws nothing`).toBe(0);
      if (native || !pose.visible) expect(pose.all.max, `${pose.name}: native fallback or fully absent surface has identical pixels`).toBe(0);
      else {
        if (pose.name === "close" || pose.overlap) expect(pose.interior.pixels, "the interior comparison is nonempty").toBeGreaterThan(0);
        if (pose.overlap) expect(pose.overlapInterior, "multiple translucent instances cover a real interior region").toBeGreaterThan(0);
        expect(pose.edge.total / pose.edge.pixels, `${pose.name}: native MSAA edge coverage`).toBeLessThan(3);
        expect(pose.interior.total / Math.max(1, pose.interior.pixels), `${pose.name}: lighting and translucent opacity`).toBeLessThan(.25);
        expect(pose.interior.changed / Math.max(1, pose.interior.pixels), `${pose.name}: no opacity/depth error across the interior`).toBeLessThan(.0001);
        expect(pose.outside.max, `${pose.name}: nothing is painted beyond the reference edge band`).toBeLessThanOrEqual(3);
      }
    }
    expect(errors).toEqual([]);
  });

  test(`${backend} clipped contained marks keep their real hole and rim while travelling in both directions`, async ({ page }) => {
    await page.clock.install();
    const { errors } = await arrive(page, native);
    // Pause before the operation, then drive real RAF steps: pausing after a GPU read can race a past timestamp.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
    let probes = await clippedContainedMark(page);
    await test.info().attach("clipped-gpu-source", { body: JSON.stringify(probes), contentType: "application/json" });
    expect(probes.sidesInside, "the geometric skin anchor retains the full projected boundary").toBe(true);
    expect(probes.enclosed, "target-specific rim pixels surround the actual GPU hole").toBe(true);
    expect(probes.hole, "the actual GPU surface has a hollow center before capture").toEqual(Array(9).fill(0));
    // How far the carrier's anchor for the mark stands from the GPU picture's, measured as the travel to 2D begins, on the
    // 3D picture the travel back to 3D returns to (its probes are read again there).
    let anchorError = { x: 0, y: 0 };
    for (const toGraph of [false, true]) {
      await page.getByRole("button", { name: toGraph ? "3D" : "2D", exact: true }).click();
      const layer = page.locator(".perspective-transition[data-graph-files]");
      await expect.poll(async () => { await page.clock.runFor(16); return layer.isVisible(); }, { intervals: [0] }).toBe(true);
      if (!toGraph) {
        const sourceAnchor = await layer.locator(`.perspective-file-name[data-node-id="${probes.seed}"]`).evaluate(element => { const label = element as HTMLElement, frame = label.parentElement!.getBoundingClientRect(); return { x: frame.left + parseFloat(label.style.left), y: frame.top + parseFloat(label.style.top) }; });
        await test.info().attach("skin-anchor-difference", { body: JSON.stringify({ sourceAnchor, geometricRasterAnchor: probes.body, dx: sourceAnchor.x - probes.body.x, dy: sourceAnchor.y - probes.body.labelY }), contentType: "application/json" });
        expect(Math.abs(sourceAnchor.x - probes.body.x)).toBeLessThan(1);
        expect(Math.abs(sourceAnchor.y - probes.body.labelY)).toBeLessThan(1);
        anchorError = { x: sourceAnchor.x - probes.body.x, y: sourceAnchor.y - probes.body.labelY };
      }
      const target = toGraph ? .55 : .2, progress = Number(await layer.getAttribute("data-progress"));
      expect(progress).toBeLessThan(target);
      await page.clock.runFor(Math.ceil((target - progress) * 1400));
      if (toGraph) probes = await clippedContainedMark(page, false);
      expect(probes.sidesInside).toBe(true);
      expect(probes.enclosed).toBe(true);
      expect(probes.hole).toEqual(Array(9).fill(0));
      const label = layer.locator(`.perspective-file-name[data-node-id="${probes.seed}"]`);
      await expect(label).toHaveCount(1);
      const painted = await layer.locator(".perspective-files").evaluate((element, { probes, anchorError }) => {
        const canvas = element as HTMLCanvasElement, context = canvas.getContext("2d")!, frame = canvas.getBoundingClientRect();
        const label = document.querySelector<HTMLElement>(`.perspective-file-name[data-node-id="${probes.seed}"]`)!;
        const shift = { x: parseFloat(label.style.left) + frame.left - probes.body.x, y: parseFloat(label.style.top) + frame.top - probes.body.labelY };
        const srgb = (value: number) => Math.round(255 * (value <= .0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - .055));
        const expected = probes.color.map(srgb), ratio = canvas.width / frame.width;
        const isFile = (data: Uint8ClampedArray, at: number): boolean => data[at + 3] > 40 && expected.every((channel, index) => Math.abs(channel - data[at + index]) < 24);
        const containsFile = (point: { x: number; y: number }): boolean => {
          const x = Math.floor((point.x + shift.x - frame.left) * ratio), y = Math.floor((point.y + shift.y - frame.top) * ratio);
          const data = context.getImageData(x - 1, y - 1, 3, 3).data;
          for (let at = 0; at < data.length; at += 4) if (isFile(data, at)) return true;
          return false;
        };
        // The GPU picture shows clear the three by three of its pixels about the hole point. The carrier stands that square
        // `shift` away, rarely by a whole number of pixels, so a canvas pixel on the square's edge lies partly outside it,
        // where the hole's own edge is, and carries that edge's antialiased colour (2026-11-27: a third of native runs read
        // it as a filled hole, always in the pixel on the side the fraction pushed the window). The hole is the canvas
        // pixels wholly inside the square wherever it stands: placed by the GPU picture's anchor, as `shift` places it, or by
        // the carrier's own, which stood `anchorError` from it when the travel began and so would place it that much back.
        const half = 1.5 / devicePixelRatio;
        const whole = (centre: number, offset: number, origin: number, other: number): number[] => {
          const from = Math.ceil((centre - half + Math.max(0, other) + offset - origin) * ratio);
          const to = Math.floor((centre + half + Math.min(0, other) + offset - origin) * ratio);
          return Array.from({ length: Math.max(0, to - from) }, (_, index) => from + index);
        };
        const columns = whole(probes.holePoint.x, shift.x, frame.left, -anchorError.x), rows = whole(probes.holePoint.y, shift.y, frame.top, -anchorError.y);
        const inside = rows.flatMap(y => columns.map(x => {
          const data = context.getImageData(x, y, 1, 1).data;
          return { x, y, rgba: [...data], file: isFile(data, 0) };
        }));
        const mapped = { x: (probes.holePoint.x + shift.x - frame.left) * ratio, y: (probes.holePoint.y + shift.y - frame.top) * ratio };
        return { shift, mapped, inside, holeFilled: inside.some(pixel => pixel.file), rimDrawn: probes.rimPoints.map(containsFile), opacity: Number(label.style.opacity) };
      }, { probes, anchorError });
      await test.info().attach(`carried-mark-${toGraph ? "out" : "back"}`, { body: JSON.stringify({ probes, anchorError, painted }), contentType: "application/json" });
      expect(painted.opacity, "the container identity is visibly travelling").toBeGreaterThan(.1);
      expect(painted.inside.length, "canvas pixels lie wholly inside the GPU picture's hole to be read").toBeGreaterThan(0);
      expect(painted.holeFilled, "the carrier never fills the front surface clipped out of the actual GPU picture").toBe(false);
      expect(painted.rimDrawn, "three target-specific colored rim points still surround the travelling hole").toEqual([true, true, true]);
      await page.clock.runFor(1600); await page.clock.resume();
      await expect(layer).toHaveCount(0);
      if (toGraph) await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
      else { await localMapSettled(page); await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000); }
    }
    expect(errors).toEqual([]);
  });
}
