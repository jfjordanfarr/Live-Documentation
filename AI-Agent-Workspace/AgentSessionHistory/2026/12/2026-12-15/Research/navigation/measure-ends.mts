/** Record actual paths and the space between the endpoint marks in the selected payment trip. */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Page } from "playwright";
const { renderedNodes } = await import(pathToFileURL(resolve("tests/e2e/force-graph-observation.ts")).href);
const offer = "Gateway/Controllers/PaymentsController.cs",
  use = "Portal/Services/GatewayClient.cs";
const round = (n: number) => Math.round(100 * n) / 100;

async function read(page: Page, method: string, view: string) {
  if (view === "room") {
    const nodes = await renderedNodes(page);
    const file = (id: string) => {
      const { x, y, screenRadius } = nodes.find((n) => n.id === id);
      return { x, y, r: screenRadius, id };
    };
    const a = file(use),
      b = file(offer);
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const at = (t: number) => [a.x + (t * (b.x - a.x)) / dist, a.y + (t * (b.y - a.y)) / dist];
    const aperture = await page.evaluate((id) => {
      const { camera, scene } = window.renderedGraph;
      const rect = document.querySelector("#graph-svg canvas")!.getBoundingClientRect();
      const w = scene.userData.spatialChamber.getApertures().find((w) => w.fileIds.includes(id));
      const p = camera.position.clone().set(...w.anchor),
        n = p.clone().set(...w.normal);
      const u = n.clone().set(n.z, 0, -n.x).normalize();
      const corner = (x: number, y: number) => {
        // The frame inside the quad is drawn by sdRoundedBox in forceGraphChamber.
        const q = p
          .clone()
          .addScaledVector(n, 0.35)
          .addScaledVector(u, 0.46 * w.width * x);
        q.y += 0.66 * y * w.height;
        q.project(camera);
        return [rect.left + (rect.width * (1 + q.x)) / 2, rect.top + (rect.height * (1 - q.y)) / 2];
      };
      return [corner(-0.5, 0.5), corner(0.5, 0.5), corner(0.5, -0.5), corner(-0.5, -0.5)];
    }, offer);
    const light = await page.evaluate((id) => {
      const { camera, scene } = window.renderedGraph;
      const w = scene.userData.spatialChamber.getApertures().find((w) => w.fileIds.includes(id));
      const up = camera.position.clone().set(0, 1, 0);
      const key = up.clone().set(-0.38, 0.86, 0.48).normalize();
      const crown = up.clone().multiplyScalar(0.86).addScaledVector(key, 0.14).normalize();
      const toGlass = up
        .clone()
        .set(...w.anchor)
        .sub(up.clone().set(...w.target))
        .normalize();
      return {
        members: w.fileIds,
        anchor: w.anchor,
        target: w.target,
        radiusStart: w.shaftStartRadius,
        radiusEnd: w.shaftEndRadius,
        crown: crown.toArray(),
        toGlass: toGlass.toArray(),
        degrees: (180 * crown.angleTo(toGlass)) / Math.PI,
      };
    }, offer);
    return { a, b, samples: [at(a.r), at(dist - b.r)], aperture, light };
  }
  return page.evaluate(
    ({ method, view, offer, use }) => {
      const circle = (selector: string) => {
        const el = document.querySelector(selector)!;
        const box = el.getBoundingClientRect();
        return {
          x: box.x + box.width / 2,
          y: box.y + box.height / 2,
          r: box.width / 2,
          ink: getComputedStyle(el).stroke,
        };
      };
      const world = view === "world" || view === "closer",
        sym = method === "POST" ? "Post" : "Get";
      const door = method === "POST" ? "POST api/payments" : "GET api/payments/{paymentId}";
      const a = circle(
        world
          ? '[data-door="uses:portal:gateway"] .w-door'
          : '.node-card[data-id="' + use + '"] .internals-anchor',
      );
      const b = circle(
        world
          ? '[data-door="offers:gateway:' + door + '"] .w-door'
          : '.node-card[data-id="' + offer + '"] .symbol-anchor.outbound[data-symbol="' + sym + '"]',
      );
      const line = document.querySelector<SVGPathElement>(
        world
          ? '[data-road="portal>gateway:' + door + ':contract"] .w-road'
          : '#map-connections .connection-path[data-target-symbol="' + sym + '"]:not(.bundle-run)',
      )!;
      const project = line.getScreenCTM()!;
      const samples = Array.from({ length: 201 }, (_, i) =>
        line.getPointAtLength((i * line.getTotalLength()) / 200).matrixTransform(project),
      );
      const gap = (q: DOMPoint) => Math.hypot(q.x - a.x, q.y - a.y);
      if (gap(samples[0]) > gap(samples[200])) samples.reverse();
      const faces = [...document.querySelectorAll<SVGGeometryElement>(".w-layer-blocks .w-face")].map(
        (f) => [f, f.getScreenCTM()!.inverse()] as const,
      );
      const inside = (q: DOMPoint) => faces.some(([f, m]) => f.isPointInFill(q.matrixTransform(m)));
      let length = 0,
        behind = 0,
        between = 0;
      for (let i = 1; i < samples.length; i++) {
        const q = samples[i],
          p = samples[i - 1],
          d = Math.hypot(q.x - p.x, q.y - p.y);
        length += d;
        if (world && inside(q)) behind += d;
        else if (gap(q) > a.r && Math.hypot(q.x - b.x, q.y - b.y) > b.r) between += d;
      }
      const positions = world
        ? []
        : [use, offer].map((id) => {
            const { x, y, width, height } = document
              .querySelector('.node-card[data-id="' + id + '"]')!
              .getBoundingClientRect();
            return { id, x, y, width, height };
          });
      return { a, b, length, behind, between, positions, samples: samples.map((p) => [p.x, p.y]) };
    },
    { method, view, offer, use },
  );
}
export async function capture(page: Page, method: string, view: string, folder: string) {
  const name = folder + "/" + method + "-" + view;
  const values = await read(page, method, view);
  writeFileSync(name + ".json", JSON.stringify(values, (_, x) => (typeof x === "number" ? round(x) : x)) + "\n");
  const { samples, ...info } = values;
  console.log(
    name,
    JSON.stringify(info, (_, x) => (typeof x === "number" ? round(x) : x)),
  );
  await page.screenshot({ path: name + ".jpg", quality: 95 });
  if (view === "rows") {
    const peer = page.locator('.node-card[data-id="' + offer + '"]');
    const extra = peer.locator('button[data-symbol-disclosure][data-disclosure-target="connected"]');
    if (await extra.count()) {
      const { localMapStill } = await import(pathToFileURL(resolve("tests/e2e/still-picture.ts")).href);
      await extra.click();
      await page.mouse.move(125, 60);
      await localMapStill(page);
      await page.waitForTimeout(350);
      await capture(page, method, "both", folder);
      await page.selectOption("#tuning-symbol-order", "appearance", { force: true });
      await page.waitForTimeout(550);
      await localMapStill(page);
      await capture(page, method, "file", folder);
    }
  }
  if (view === "world") {
    // Hold the exact same point for both operations.
    await page.mouse.move(600, 245);
    await page.mouse.wheel(0, -365);
    await page.mouse.move(120, 76);
    await page.waitForTimeout(800);
    await capture(page, method, "closer", folder);
  }
}
