import { expect, test, type Locator, type Page } from "@playwright/test";
import type { InstancedMesh, Vector3, Scene, Camera, PerspectiveCamera, WebGLRenderer } from "three";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { clearStroke, engineActivity, observeGraph, referenceWire, renderedLinks, renderedNodes } from "./force-graph-observation";
import { pathAddress } from "./search-bar";
import { AT_READING_SIZE } from "./still-picture";

type WireIsolation = { wire: InstancedMesh; setEnds(start: Vector3, end: Vector3): void; restore(): void };

/** Bare spheres and wires exercise sizing endpoints explicitly; skins would contaminate isolated pixel reads. */
async function seedSizing(page: Page): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: {
      localMap: { ...AT_READING_SIZE, searchStarts: 0 }, forceGraph: { groupWrappers: "off", nodeZoomResistance: 0, wireZoomResistance: 1, linkWidth: 1 }
    } })
  });
}

async function setSlider(slider: Locator, value: number): Promise<void> {
  const range = await slider.evaluate(element => ({ min: Number((element as HTMLInputElement).min), step: Number((element as HTMLInputElement).step) }));
  await slider.press("Home");
  for (let i = 0; i < Math.round((value - range.min) / range.step); i++) await slider.press("ArrowRight");
  await expect(slider).toHaveValue(String(value));
}

async function cameraPose(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const camera = (window as unknown as { renderedGraph: { camera: Camera } }).renderedGraph.camera;
    return [...camera.matrixWorld.elements, ...camera.projectionMatrix.elements];
  });
}

test("orbit preserves uploaded body sizes and wire surface endpoints at the default zoom resistance", async ({ page }) => {
  test.setTimeout(60_000);
  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&layout=flow&dir=");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  await page.mouse.move(5, 5);
  const bodies = await renderedNodes(page), wires = await renderedLinks(page), camera = await cameraPose(page);
  const frame = (await page.locator("#graph-svg canvas").boundingBox())!;
  await page.mouse.move(frame.x + frame.width * .85, frame.y + frame.height * .82);
  await page.mouse.down();
  await page.mouse.move(frame.x + frame.width * .95, frame.y + frame.height * .9, { steps: 24 });
  await page.mouse.up();
  await expect.poll(() => cameraPose(page)).not.toEqual(camera);
  const before = new Map(bodies.map(node => [node.id, node]));
  for (const node of await renderedNodes(page)) {
    expect(node.world).toEqual(before.get(node.id)!.world);
    expect(node.radius).toBeCloseTo(before.get(node.id)!.radius, 5);
  }
  expect((await renderedLinks(page)).map(link => [link.source, link.target, link.start, link.end]))
    .toEqual(wires.map(link => [link.source, link.target, link.start, link.end]));
});

/** Isolate a real graph wire and measure its GPU pixels through the production scene hooks and shader. */
async function resistancePixels(page: Page) {
  return page.evaluate(() => {
    const { scene, camera, renderer } = (window as unknown as {
      renderedGraph: { scene: Scene; camera: PerspectiveCamera; renderer: WebGLRenderer }
    }).renderedGraph;
    const isolated = (window as unknown as { isolateGraphWire: () => WireIsolation }).isolateGraphWire();
    const saved = { near: camera.near, far: camera.far };
    const canvas = document.createElement("canvas");
    canvas.width = renderer.domElement.width; canvas.height = renderer.domElement.height;
    const context = canvas.getContext("2d")!;
    const cssScale = canvas.height / renderer.domElement.getBoundingClientRect().height;
    const pixelScale = Math.abs(camera.projectionMatrix.elements[5]) * canvas.height / (2 * cssScale);
    const point = (x: number, depth: number) => camera.position.clone().set(x * depth / camera.projectionMatrix.elements[0], 0, -depth);
    const draw = (from: ReturnType<typeof point>, to: ReturnType<typeof point>): Uint8ClampedArray => {
      const start = from.clone().applyMatrix4(camera.matrixWorld), end = to.clone().applyMatrix4(camera.matrixWorld);
      isolated.setEnds(start, end);
      scene.updateMatrixWorld(true); renderer.render(scene, camera);
      context.drawImage(renderer.domElement, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    };
    const signal = (pixels: Uint8ClampedArray, x: number, y: number): number => {
      const i = (y * canvas.width + x) * 4, background = x * 4;
      return Math.max(...[0, 1, 2].map(channel => Math.abs(pixels[i + channel] - pixels[background + channel])));
    };
    let solidInk = 0;
    const widths = (pixels: Uint8ClampedArray): number[] => {
      const profiles = [.35, .5, .65].map(fraction => {
        const x = Math.round(canvas.width * fraction), profile: number[] = [];
        for (let y = Math.floor(canvas.height / 2 - 30 * cssScale); y <= canvas.height / 2 + 30 * cssScale; y++) profile.push(signal(pixels, x, y));
        return profile;
      });
      // The first, thick stroke supplies full coverage. Normalizing a thin stroke to its own antialiased peak
      // incorrectly makes one pixel split across two rows measure two pixels wide.
      solidInk = Math.max(solidInk, ...profiles.flat());
      return profiles.map(profile => solidInk ? profile.reduce((sum, value) => sum + value / solidInk, 0) / cssScale : 0);
    };
    const cap = (pixels: Uint8ClampedArray): number[] => {
      const result: number[] = [];
      for (let y = Math.floor(canvas.height / 2 - 8 * cssScale); y < canvas.height / 2 + 8 * cssScale; y++) {
        for (let x = Math.floor(canvas.width / 2 - 8 * cssScale); x < canvas.width / 2 + 8 * cssScale; x++) result.push(signal(pixels, x, y));
      }
      return result;
    };
    try {
      camera.near = pixelScale / 8; camera.far = pixelScale * 100; camera.updateProjectionMatrix();
      const depthWidths = [pixelScale / 2, pixelScale * 2].map(depth => widths(draw(point(-.55, depth), point(.55, depth)))[1]);
      const near = point(-.55, camera.near), far = point(.55, pixelScale * 4);
      const between = near.clone().lerp(far, camera.near * .9 / (far.z - near.z));
      const behind = near.clone().lerp(far, camera.near * 2 / (far.z - near.z));
      const clipped = widths(draw(near, far));
      const betweenCameraAndNear = widths(draw(between, far));
      const crossingCamera = widths(draw(behind, far));
      const nearCap = point(0, pixelScale / 2), farCap = point(0, pixelScale * 2);
      const expectedCap = cap(draw(nearCap, nearCap));
      const capInk = expectedCap.reduce((sum, value) => sum + value, 0);
      const capDifference = (actual: number[]): number => actual.reduce((sum, value, i) => sum + Math.abs(value - expectedCap[i]), 0) / capInk;
      const forwardCapDifference = capDifference(cap(draw(nearCap, farCap)));
      const reversedCapDifference = capDifference(cap(draw(farCap, nearCap)));
      const widthScale = (isolated.wire.material as unknown as { uniforms: { spatialWidthScale: { value: number } } }).uniforms.spatialWidthScale.value;
      return { depthWidths, clipped, betweenCameraAndNear, crossingCamera, capInk, forwardCapDifference, reversedCapDifference, widthScale };
    } finally {
      camera.near = saved.near; camera.far = saved.far; camera.updateProjectionMatrix();
      isolated.restore();
      scene.updateMatrixWorld(true); renderer.render(scene, camera);
    }
  });
}

for (const [base, subject] of [["/", "packages/generator/src/generator.ts"], ["/samples/estate/", "Portal/Services/GatewayClient.cs"]]) {
  test(`wire thickness reflects coupling and adjusts without disturbing the scene: ${base}`, async ({ page }) => {
    // This is a functional sizing journey, not a frame-rate benchmark. Completed GPU measurements on this
    // software renderer took 37s even with the original renderer; retain room for setup and the control journey.
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await observeGraph(page);
    await seedSizing(page);
    await page.goto(`${base}?view=local&mode=3d&node=${subject}`);
    await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
    await page.mouse.move(5, 5);
    const isDocCitation = (link: { kind: string }): boolean => link.kind === "related-doc" || link.kind === "cited-by";
    const links = await renderedLinks(page);
    const codeLinks = links.filter(link => !isDocCitation(link));
    const docLinks = links.filter(isDocCitation);
    if (base === "/") expect(docLinks.length, "default Show Docs draws document citation links on /").toBeGreaterThan(0);
    const byCount = new Map<number, number>();
    for (const link of codeLinks) {
      expect(link.width).toBeGreaterThanOrEqual(0.99);
      expect(link.width).toBeLessThanOrEqual(3.01);
      if (byCount.has(link.count)) expect(link.width).toBeCloseTo(byCount.get(link.count)!, 5);
      else byCount.set(link.count, link.width);
    }
    for (const link of docLinks) {
      expect(link.width, `doc citation ${link.source} -> ${link.target} (${link.kind}) starts at 0.5`).toBeCloseTo(0.5, 5);
    }
    const counts = [...byCount.keys()].sort((a, b) => a - b);
    expect(counts.length).toBeGreaterThan(2);
    expect(byCount.get(1)).toBeCloseTo(1, 5);
    for (let i = 1; i < counts.length; i++) expect(byCount.get(counts[i])!).toBeGreaterThanOrEqual(byCount.get(counts[i - 1])! - 0.00001);
    expect(byCount.get(counts[counts.length - 1])!).toBeGreaterThan(1.2 * byCount.get(1)!);

    await page.getByText("Tuning", { exact: true }).click();
    const slider = page.getByRole("slider", { name: /Wire Thickness/ });
    await expect(slider).toHaveValue("1");
    const before = await renderedNodes(page);
    const activity = await engineActivity(page);
    await slider.focus();
    for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
    await expect(slider).toHaveValue("2");
    await expect(page.locator("#tuning-force-link-width-value")).toHaveText("2");
    await expect.poll(async () => Math.min(...(await renderedLinks(page)).filter(link => !isDocCitation(link)).map(link => link.width))).toBeGreaterThan(1.99);
    const widths = new Map(links.map(link => [JSON.stringify([link.source, link.target, link.kind]), link.width]));
    for (const link of await renderedLinks(page)) {
      if (isDocCitation(link)) {
        expect(link.width, `doc citation ${link.source} -> ${link.target} (${link.kind}) doubles to 1.0`).toBeCloseTo(1, 5);
      } else {
        // The native width accessor rounds to tenths before supplying the screen-space batch.
        expect(Math.abs(link.width - 2 * widths.get(JSON.stringify([link.source, link.target, link.kind]))!)).toBeLessThan(0.101);
      }
    }
    const after = await renderedNodes(page);
    expect(after.map(node => ({ id: node.id, world: node.world, x: node.x, y: node.y })))
      .toEqual(before.map(node => ({ id: node.id, world: node.world, x: node.x, y: node.y })));
    expect((await engineActivity(page)).changes).toEqual(activity.changes);
    await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false");

    // Exercise ordinary zoom: weights and actual endpoints survive camera motion without waking the layout.
    await page.mouse.move(900, 450);
    await page.mouse.wheel(0, -400);
    await expect.poll(async () => (await renderedNodes(page)).find(node => node.id === subject)!.screenRadius)
      .toBeGreaterThan(before.find(node => node.id === subject)!.screenRadius * 1.4);
    for (const link of await renderedLinks(page)) {
      expect(Math.abs(link.width - 2 * widths.get(JSON.stringify([link.source, link.target, link.kind]))!)).toBeLessThan(0.101);
    }
    expect((await engineActivity(page)).changes).toEqual(activity.changes);
  });
}

test("node and wire resistance controls are independent, preserve placement, and persist", async ({ page, context }) => {
  test.setTimeout(60_000);
  await observeGraph(page); await seedSizing(page);
  await page.goto("/samples/estate/?view=local&mode=3d&node=Portal/Services/GatewayClient.cs");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 20_000 });
  await page.getByText("Tuning", { exact: true }).click();
  await page.mouse.move(5, 5);
  const nodeSlider = page.getByRole("slider", { name: /Node Zoom Resistance/ });
  const wireSlider = page.getByRole("slider", { name: /Wire Zoom Resistance/ });
  const baseline = await renderedNodes(page), camera = await cameraPose(page), activity = await engineActivity(page);
  const positions = (nodes: Awaited<ReturnType<typeof renderedNodes>>) => nodes.map(node => ({ id: node.id, world: node.world, x: node.x, y: node.y }));
  const reference = baseline.filter(node => node.depth >= -1 && node.depth <= 1 && node.screenRadius > .1);
  expect(reference.length).toBeGreaterThan(3);
  const radii = new Map<number, Map<string, number>>([[0, new Map(baseline.map(node => [node.id, node.screenRadius]))]]);
  for (const resistance of [.5, 1]) {
    await setSlider(nodeSlider, resistance);
    await expect.poll(async () => (await renderedNodes(page)).find(node => node.id === reference[0].id)!.screenRadius)
      .not.toBe(radii.get(resistance === 1 ? .5 : 0)!.get(reference[0].id));
    const nodes = await renderedNodes(page);
    radii.set(resistance, new Map(nodes.map(node => [node.id, node.screenRadius])));
    expect(positions(nodes)).toEqual(positions(baseline));
    expect(await cameraPose(page)).toEqual(camera);
    await expect(wireSlider).toHaveValue("1");
  }
  for (const node of reference) {
    // These are the radii of the actual instanced spheres, not values read back from the controls.
    const first = reference[0].id;
    expect(radii.get(1)!.get(node.id)! / radii.get(0)!.get(node.id)!)
      .toBeCloseTo(radii.get(1)!.get(first)! / radii.get(0)!.get(first)!, 5);
    expect(radii.get(.5)!.get(node.id)! ** 2).toBeCloseTo(radii.get(0)!.get(node.id)! * radii.get(1)!.get(node.id)!, 3);
  }
  const fixedNodes = await renderedNodes(page);
  for (const resistance of [0, .5, 1]) {
    await setSlider(wireSlider, resistance);
    await expect.poll(async () => (JSON.parse((await page.locator("#graph-svg").getAttribute("data-layout-settings"))!) as { wireZoomResistance: number }).wireZoomResistance).toBe(resistance);
    expect(await renderedNodes(page)).toEqual(fixedNodes);
    expect(await cameraPose(page)).toEqual(camera);
    await expect(nodeSlider).toHaveValue("1");
  }
  expect((await engineActivity(page)).changes).toEqual(activity.changes);
  await setSlider(nodeSlider, .5); await setSlider(wireSlider, .5);
  await expect.poll(async () => page.evaluate(key => {
    const stored = JSON.parse(localStorage.getItem(key)!) as { tuning?: { forceGraph?: { nodeZoomResistance?: number; wireZoomResistance?: number } } };
    return [stored.tuning?.forceGraph?.nodeZoomResistance, stored.tuning?.forceGraph?.wireZoomResistance];
  }, PERSISTED_UI_KEY)).toEqual([.5, .5]);
  // A new page in the same browser reads the persisted choices without this page's seeding script or shared URL.
  await page.close();
  const fresh = await context.newPage();
  try {
    await fresh.goto("/samples/estate/");
    await expect(fresh.locator("#tuning-force-node-zoom-resistance")).toHaveValue("0.5");
    await expect(fresh.locator("#tuning-force-wire-zoom-resistance")).toHaveValue("0.5");
  } finally { await fresh.close(); }
});

for (const dpr of [1, 2]) {
  test(`wire pixels retain perspective depth with shared zoom compensation at DPR ${dpr}`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, viewport: { width: 1280, height: 800 }, deviceScaleFactor: dpr });
    try {
      await observeGraph(page);
      await seedSizing(page);
      await page.goto("/samples/estate/?view=local&mode=3d&node=Portal/Services/GatewayClient.cs");
      await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 20_000 });
      await page.getByText("Tuning", { exact: true }).click();
      const slider = page.getByRole("slider", { name: /Wire Thickness/ });
      await slider.focus();
      for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
      await expect.poll(async () => Math.min(...(await renderedLinks(page)).filter(link => link.count === 1).map(link => link.width))).toBe(2);
      const widths = await page.evaluate(() => {
        const observed = (window as unknown as { renderedGraph: { scene: Scene; camera: Camera; renderer: WebGLRenderer } }).renderedGraph;
        const { scene, camera, renderer } = observed;
        const isolated = (window as unknown as { isolateGraphWire: () => WireIsolation }).isolateGraphWire();
        const { wire } = isolated;
        const canvas = document.createElement("canvas");
        canvas.width = renderer.domElement.width; canvas.height = renderer.domElement.height;
        const context = canvas.getContext("2d")!;
        const cssScale = canvas.height / renderer.domElement.getBoundingClientRect().height;
        const profiles: number[][] = [];
        try {
          // Isolate a real graph wire and draw it at controlled camera-relative depths, through the real scene hooks
          // and GPU shader. Choose depths around the uploaded world-width reference, then measure compositor pixels.
          const worldScale = (wire.material as unknown as { uniforms: { spatialWidthScale: { value: number } } }).uniforms.spatialWidthScale.value;
          const referenceDepth = Math.abs(camera.projectionMatrix.elements[5]) * canvas.height / (2 * cssScale) * worldScale;
          for (const distance of [referenceDepth / 2, referenceDepth, referenceDepth * 2]) {
            const start = wire.position.clone().set(-distance * .4, 0, -distance).applyMatrix4(camera.matrixWorld);
            const end = wire.position.clone().set(distance * .4, 0, -distance).applyMatrix4(camera.matrixWorld);
            isolated.setEnds(start, end);
            scene.updateMatrixWorld(true); renderer.render(scene, camera);
            context.drawImage(renderer.domElement, 0, 0);
            const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
            for (const fraction of [.4, .5, .6]) {
              const x = Math.round(canvas.width * fraction);
              const background = pixels[x * 4];
              const profile: number[] = [];
              for (let y = Math.floor(canvas.height / 2) - 15 * cssScale; y <= canvas.height / 2 + 15 * cssScale; y++) {
                profile.push(Math.max(0, pixels[(y * canvas.width + x) * 4] - background));
              }
              profiles.push(profile);
            }
          }
        } finally {
          isolated.restore();
          scene.updateMatrixWorld(true); renderer.render(scene, camera);
        }
        const solidInk = Math.max(...profiles.flat());
        return profiles.map(profile => solidInk ? profile.reduce((sum, value) => sum + value / solidInk, 0) / cssScale : 0);
      });
      expect(widths).toHaveLength(9);
      widths.forEach((width, i) => expect(Math.abs(width - [4, 2, 1][Math.floor(i / 3)])).toBeLessThan(.55));
    } finally { await page.close(); }
  });

  test(`partial wire resistance, clipped tapers, and end-on caps render correctly at DPR ${dpr}`, async ({ browser, baseURL }) => {
    test.setTimeout(60_000);
    const page = await browser.newPage({ baseURL, viewport: { width: 1280, height: 800 }, deviceScaleFactor: dpr });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    try {
      await observeGraph(page); await seedSizing(page);
      await page.goto("/samples/estate/?view=local&mode=3d&node=Portal/Services/GatewayClient.cs");
      await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 20_000 });
      await page.getByText("Tuning", { exact: true }).click();
      await setSlider(page.getByRole("slider", { name: /Wire Thickness/ }), 4);
      await expect.poll(async () => Math.min(...(await renderedLinks(page)).filter(link => link.count === 1).map(link => link.width))).toBe(4);
      const pictures = new Map<number, Awaited<ReturnType<typeof resistancePixels>>>();
      for (const resistance of [0, .5, 1]) {
        await setSlider(page.getByRole("slider", { name: /Wire Zoom Resistance/ }), resistance);
        const picture = await resistancePixels(page); pictures.set(resistance, picture);
        for (let i = 0; i < picture.clipped.length; i++) {
          expect(picture.clipped[i]).toBeGreaterThan(1);
          expect(Math.abs(picture.betweenCameraAndNear[i] - picture.clipped[i])).toBeLessThan(.55);
          expect(Math.abs(picture.crossingCamera[i] - picture.clipped[i])).toBeLessThan(.55);
        }
        expect(picture.capInk).toBeGreaterThan(0);
        expect(picture.forwardCapDifference).toBeLessThan(.1);
        expect(picture.reversedCapDifference).toBeLessThan(.1);
      }
      const perspective = pictures.get(0)!.depthWidths, partial = pictures.get(.5)!.depthWidths, compensated = pictures.get(1)!.depthWidths;
      for (let i = 0; i < 2; i++) {
        expect(Math.abs(perspective[i] - [8, 2][i])).toBeLessThan(.65);
        expect(Math.abs(compensated[i] - [8, 2][i] * pictures.get(1)!.widthScale)).toBeLessThan(.65);
        // The partial response is measured between the two rasterized endpoints, not read from shader uniforms.
        expect(Math.abs(partial[i] - Math.sqrt(perspective[i] * compensated[i]))).toBeLessThan(.65);
      }
      expect(compensated[0]).toBeGreaterThan(compensated[1] * 2);
      expect(partial[0]).toBeGreaterThan(partial[1] * 2);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });
}

/** The distance between two points in the picture's units. */
const apart = (p: { x: number; y: number; z: number }, q: { x: number; y: number; z: number }): number => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);

test("reference wires count each direction, are one colour, end at the spheres' drawn surfaces, and the key says what is drawn", async ({ page }) => {
  // Direction in 3D (the October 23 review's findings 5 to 7): each pair's references are counted direction by
  // direction and the hover says which file uses which (2026-10-30). The colour that ran along a wire from the file
  // that uses to the file that offers was withdrawn on 2026-10-31 at the owner's eye, so every reference wire is
  // drawn in one colour, white, and the key has no direction row; the wire runs between the drawn surfaces.
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await observeGraph(page); await seedSizing(page);
  await page.goto("/samples/estate/?view=local&mode=3d&node=Portal/Services/GatewayClient.cs");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await page.mouse.move(5, 5);
  const nodes = new Map((await renderedNodes(page)).map(node => [node.id, node]));
  const links = (await renderedLinks(page)).filter(link => link.visible);
  const references = links.filter(referenceWire);
  expect(references.length).toBeGreaterThan(3);
  for (const link of references) {
    const a = nodes.get(link.source)!, b = nodes.get(link.target)!;
    expect(link.forward + link.backward).toBe(link.count);
    expect(link.count).toBeGreaterThan(0);
    expect(link.color).toEqual([1, 1, 1]);
    // At node resistance 0 the drawn radius is the physical one; the wire's ends stand on the two surfaces.
    expect(apart(link.start, a.world)).toBeCloseTo(a.radius, 1);
    expect(apart(link.end, b.world)).toBeCloseTo(b.radius, 1);
    expect(link.length + a.radius + b.radius).toBeCloseTo(apart(a.world, b.world), 1);
  }
  // The counts say which way a one-way pair runs, where the colour no longer does.
  expect(references.some(link => (link.forward > 0) !== (link.backward > 0))).toBe(true);
  const legend = page.locator("#spatial-legend");
  await expect(legend).toContainText("References");
  // No row says a wire's direction. Offers and Uses stand in the key only as the marbles' veins, which are not drawn by
  // default (again since 2026-11-19).
  await expect(legend).not.toContainText("Offers");
  await expect(legend).not.toContainText("Path");
  // Hovering a wire names which file uses which; the stroke hovered is one a hover reaches and nothing else.
  const hovered = await clearStroke(page, [...nodes.values()], links);
  expect(hovered, "a stroke clear of the spheres and the labels").toBeDefined();
  await page.mouse.move(hovered!.x, hovered!.y);
  const tooltip = page.locator(".spatial-wire-tooltip");
  await expect(tooltip).toBeVisible({ timeout: 5_000 });
  await expect(tooltip).toHaveText(/ uses .*: \d+ references?/);
});

test("a path's wires are drawn at full strength and double width, and the key says Path", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await observeGraph(page); await seedSizing(page);
  // The estate's route from IPaymentHub.cs to GatewayClient.cs, as the 2D path spec walks it: four files, three hops.
  await page.goto(pathAddress("/samples/estate/", "Contracts/IPaymentHub.cs", { kind: "file", nodeId: "Portal/Services/GatewayClient.cs" }, "Contracts/IPaymentHub.cs", { perspective: "3d" }));
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await page.mouse.move(5, 5);
  const links = (await renderedLinks(page)).filter(link => link.visible && referenceWire(link));
  const base = (count: number): number => Math.min(3, 1 + 0.375 * Math.log2(Math.max(1, count)));
  const onPath = links.filter(link => link.opacity > 0.85), others = links.filter(link => link.opacity <= 0.85);
  expect(onPath).toHaveLength(3);
  expect(others.length).toBeGreaterThan(0);
  for (const link of onPath) expect(Math.abs(link.width - 2 * Math.ceil(base(link.count) * 10) / 10)).toBeLessThan(0.11);
  for (const link of others) expect(link.width).toBeLessThanOrEqual(Math.ceil(base(link.count) * 10) / 10 + 0.01);
  await expect(page.locator("#spatial-legend")).toContainText("Path");
});
