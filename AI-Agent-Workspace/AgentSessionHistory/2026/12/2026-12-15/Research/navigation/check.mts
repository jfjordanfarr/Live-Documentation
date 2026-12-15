/** Press the rendered wall, then inspect the pinned item and the next fresh browser's copy of the address. */
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const path = (file: string) => pathToFileURL(resolve(file)).href;
const { browserLaunchOptions } = await import(path("tests/e2e/browser-launch.ts"));
const { observeGraph } = await import(path("tests/e2e/force-graph-observation.ts"));
const { currentSnapshot } = await import(path("tests/e2e/search-bar.ts"));
const { compressSnapshot, DEFAULT_SNAPSHOT } = await import(
  path("packages/explorer/src/client/persistence/compressed-url-state.ts")
);
const { localMapStill } = await import(path("tests/e2e/still-picture.ts"));
const base = path(process.argv[2] || "dist/Hybrid/Estate.html");
const where = "dist/Journey/" + (process.argv[3] || "baseline");
mkdirSync(where, { recursive: true });
const errors: string[] = [];
const viewport = { width: 1280, height: 800 };
const browser = await chromium.launch(browserLaunchOptions());
const results: any[] = [];
const server = "Gateway/Controllers/PaymentsController.cs";
async function open(url: string, video = false) {
  const page = await browser.newPage({
    viewport,
    ...(video ? { recordVideo: { dir: where, size: viewport } } : {}),
  });
  page.setDefaultTimeout(8500);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (req) => {
    if (/^https?:/.test(req.url())) errors.push("Network " + req.url());
  });
  await page.addInitScript("window.__name = fn => fn");
  await observeGraph(page);
  await page.goto(url);
  return page;
}
async function still(page: Page, view: string) {
  await page.locator("#view-" + view + ".active").waitFor();
  if (view === "world") await page.waitForFunction(() => window.__worldMap?.ready);
  if (view === "map") await localMapStill(page);
  if (view === "graph") {
    await page.waitForFunction(
      () =>
        window.renderedGraph &&
        document.querySelector('#graph-svg[aria-busy="false"]:not([data-building])') &&
        !document.querySelector(".perspective-transition,.perspective-held"),
    );
  }
  await page.waitForTimeout(500);
}
async function note(page: Page, file?: string) {
  if (file) await page.screenshot({ path: where + "/" + file + ".jpg", quality: 88 });
  const { view, perspective, spatialLayout, reference, pathStep, pinSet, destination, worldMap } =
    currentSnapshot(page);
  return {
    view,
    perspective,
    spatialLayout,
    reference,
    pathStep,
    pins: pinSet.entries,
    destination,
    board: worldMap?.pinned,
    ...(await page.evaluate(() => {
      const w = window.__worldMap;
      const text = (s: string) => document.querySelector(s)?.textContent?.trim();
      const world = !!document.querySelector("#view-world.active");
      const graph = !!document.querySelector("#view-graph.active");
      const chamber = window.renderedGraph?.scene.userData.spatialChamber;
      return world
        ? {
            pinned: w.state().pinned,
            ports: [...document.querySelectorAll(".w-doorlabel")]
              .filter((o) => o.getBoundingClientRect().width > 0)
              .map((o) => o.textContent),
            marked: document.querySelector(".follow[aria-current]")?.getAttribute("aria-label"),
            gateway: w.screenPointOf("gateway"),
            k: w.state().k,
          }
        : {
            hop: text(".pathfind-path-hop.is-active-hop"),
            status: text("#pathfind-status"),
            ...(graph
              ? { windows: chamber?.getApertures().map((a) => a.fileIds) }
              : {
                  wires: [...document.querySelectorAll("#map-connections .connection-path")].map((o) => [
                    o.dataset.sourceSymbol,
                    o.dataset.targetSymbol,
                  ]),
                }),
          };
    })),
  };
}
// Only press a real, inward-facing frame. Confirm the exact hit by the chamber's independently reported hover.
async function wall(page: Page) {
  const pts = await page.evaluate((id) => {
    const { camera, scene } = window.renderedGraph;
    const canvas = document.querySelector("#graph-svg canvas");
    const r = canvas.getBoundingClientRect();
    const pts = [];
    for (const [i, w] of scene.userData.spatialChamber.getApertures().entries()) {
      if (!w.fileIds.includes(id)) continue;
      const a = camera.position.clone().set(...w.anchor),
        n = a.clone().set(...w.normal);
      if (n.dot(camera.position.clone().sub(a)) <= 0) continue;
      const tangent = n.clone().set(n.z, 0, -n.x).normalize();
      for (const u of [0, 0.23, -0.23, 0.37, -0.37])
        for (const v of [0, 0.22, -0.22, 0.35, -0.35]) {
          const p = a.clone().addScaledVector(tangent, w.width * u);
          p.y += v * w.height;
          p.project(camera);
          const x = r.x + ((1 + p.x) * r.width) / 2,
            y = r.y + ((1 - p.y) * r.height) / 2;
          if (Math.abs(p.z) > 1 || document.elementFromPoint(x, y) !== canvas || scene.userData.spatialPick(x, y))
            continue;
          pts.push({ x, y, i });
        }
    }
    return pts;
  }, server);
  for (const pt of pts.slice(0, 8)) {
    await page.mouse.move(pt.x, pt.y);
    await page.waitForTimeout(110);
    if (
      await page.evaluate(
        (i) => window.renderedGraph.scene.userData.spatialChamber.getState().hoveredAperture === i,
        pt.i,
      )
    )
      return pt;
  }
  return null;
}
async function run(method: string, entry: string) {
  const route = method === "POST" ? "POST api/payments" : "GET api/payments/{paymentId}";
  const kind = entry === "door" ? "door" : "road";
  const key = kind === "door" ? "offers:gateway:" + route : "portal>gateway:" + route + ":contract";
  const name = method + "-" + entry;
  const page = await open(
    base +
      "?s=" +
      compressSnapshot({
        ...DEFAULT_SNAPSHOT,
        view: "world",
        spatialLayout: process.env.LAYOUT || "flow",
        worldMap: { pinned: { kind, id: key } },
      }),
    process.env.CLIP === name,
  );
  const r: any = { method, entry };
  results.push(r);
  try {
    await still(page, "world");
    r.start = await note(page);
    if (process.env.SIGHT) await (await import("./measure-ends.mts")).capture(page, method, "world", where);
    if (r.start.pinned?.id !== key) throw Error("No such " + key);
    await page
      .locator(kind === "door" ? '[data-open-door="' + key + '"]' : ".world-evidence [data-open-reference]")
      .click();
    await still(page, "map");
    if (entry === "road") {
      await page.getByRole("button", { name: "Next hop in path" }).click();
      await still(page, "map");
    }
    r.inside = await note(page);
    if (process.env.SIGHT) await (await import("./measure-ends.mts")).capture(page, method, "rows", where);
    if (process.env.PRINT) {
      // The World Map reference should survive printing as well as changing perspective.
      await page.screenshot({ path: where + "/" + name + "-map.jpg", quality: 90 });
      await page.pdf({ path: where + "/" + name + ".pdf", format: "Letter", preferCSSPageSize: true });
      await still(page, "map");
      r.printed = await note(page);
      assert.deepEqual(r.printed, r.inside);
    }
    await page.getByRole("button", { name: "3D", exact: true }).click();
    await still(page, "graph");
    r.fold = await note(page);
    const link = page.url();
    let pt = await wall(page);
    if (!pt) {
      await note(page, name + "-arrival");
      const aim = await page.evaluate((id) => {
        const { camera, scene } = window.renderedGraph;
        const w = scene.userData.spatialChamber.getApertures().find((w) => w.fileIds.includes(id));
        if (!w) return null;
        const z = camera.position.clone().set(0, 0, 1).applyQuaternion(camera.quaternion);
        const d = z
          .clone()
          .set(...w.target)
          .sub(z.clone().set(...w.anchor))
          .normalize();
        const da = Math.atan2(d.x, d.z) - Math.atan2(z.x, z.z);
        const dp = Math.acos(d.y) - Math.acos(z.y);
        return {
          x: Math.round(Math.atan2(Math.sin(da), Math.cos(da)) / 0.14) + 3,
          y: Math.round(dp / 0.14) - 2,
          anchor: w.anchor,
          target: w.target,
          normal: w.normal,
        };
      }, server);
      r.aim = aim;
      if (aim) {
        await page.locator("#graph-svg").focus();
        for (let i = 0; i < Math.abs(aim.x); i++)
          await page.keyboard.press(aim.x > 0 ? "ArrowRight" : "ArrowLeft");
        for (let i = 0; i < Math.abs(aim.y); i++) await page.keyboard.press(aim.y > 0 ? "ArrowDown" : "ArrowUp");
        await page.waitForTimeout(480);
        pt = await wall(page);
      }
    }
    if (!pt) {
      await note(page, name + "-no-hit");
      throw Error("Cannot aim at server wall");
    }
    await page.waitForTimeout(400);
    r.hit = { ...pt, tip: await page.locator(".spatial-door-tooltip").innerText() };
    if (process.env.LIGHT) {
      r.light = await page.evaluate(() => {
        const day = window.day;
        const { line, opening, beamLine } = day.state();
        return { line, opening, file: beamLine?.id, material: day.uniforms.uFinish.value, reach: day.length.value };
      });
      assert.deepEqual(r.light, { line: true, opening: "offers:gateway:" + route, file: server, material: 3, reach: 1 });
      assert(r.hit.tip.includes(route));
    }
    await note(page, name + "-wall");
    if (process.env.SIGHT) await (await import("./measure-ends.mts")).capture(page, method, "room", where);
    await page.mouse.click(pt.x, pt.y);
    await still(page, "world");
    r.outside = await note(page, name + "-outside");
    if (process.env.LIGHT) assert.deepEqual(r.outside.pinned, { kind: "door", id: "offers:gateway:" + route });
    await page.goBack({ waitUntil: "commit" });
    await still(page, "graph");
    r.back = await note(page);
    const fresh = await open(link);
    try {
      await still(fresh, "graph");
      r.shared = await note(fresh);
      await fresh.getByRole("button", { name: "2D", exact: true }).click();
      await still(fresh, "map");
      r.shared2d = await note(fresh);
      await fresh.locator('.nav-item[data-view="world"]').click();
      await still(fresh, "world");
      r.sidebar = await note(fresh);
    } finally {
      await fresh.close();
    }
  } catch (e) {
    r.error = String(e);
    process.exitCode = 1;
    await note(page, name + "-failure").catch(() => {});
  } finally {
    const video = page.video();
    await page.close();
    if (video) {
      await video.saveAs(where + "/" + name + ".webm");
      await video.delete();
    }
    console.log(name, r.hit?.tip, r.outside?.pinned, r.back?.hop, r.sidebar?.pinned, r.error);
    writeFileSync(where + "/measurements.json", JSON.stringify({ results, errors }, null, 2) + "\n");
  }
}
try {
  for (const method of ["POST", "GET"])
    for (const entry of ["road", "door"]) {
      if (!process.env.ONLY || process.env.ONLY === entry || process.env.ONLY === method + "-" + entry)
        await run(method, entry);
    }
} finally {
  await browser.close();
}
if (errors.length) {
  console.error(errors);
  process.exitCode = 1;
}
