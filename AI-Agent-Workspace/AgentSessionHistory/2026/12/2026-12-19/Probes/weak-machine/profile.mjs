// Profile the actual renderer during the first 3D Structure visit. Keep this separate from the input timings.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const repo = process.cwd();
const { chromium } = createRequire(join(repo, "package.json"))("@playwright/test");
const { browserLaunchOptions } = await import(pathToFileURL(join(repo, "tests/e2e/browser-launch.ts")));
const { observeGraph } = await import(pathToFileURL(join(repo, "tests/e2e/force-graph-observation.ts")));
const { structure } = JSON.parse(readFileSync(new URL("views.json", import.meta.url)));
const [base, output] = process.argv.slice(2);
mkdirSync(output, { recursive: true });
for (const throttle of [4, 1]) {
  const browser = await chromium.launch(browserLaunchOptions({
    ...process.env, LIVE_DOCUMENTATION_BROWSER_RENDERER: "software", LIVE_DOCUMENTATION_BROWSER_CORES: "2"
  }));
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const cdp = await page.context().newCDPSession(page);
    if (throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
    await observeGraph(page);
    await page.addInitScript(() => {
      const series = window.sample = [];
      function tick() {
        const study = window.__spatialVisualStudy?.getState();
        const map = document.getElementById("graph-svg");
        if (map && study) {
          const { building, motionSubsteps, motionUndrawn } = map.dataset;
          const mem = window.renderedGraph?.scene.userData.spatialMembranes?.getState();
          series.push([Math.round(performance.now()), study.lastRenderMs, window.renderedFrames, building, motionSubsteps, motionUndrawn, mem?.triangleCount, mem?.buildMs, document.getElementsByClassName("force-graph-label").length]);
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    await cdp.send("Profiler.enable");
    await page.goto(new URL(structure, base).href, { waitUntil: "commit" });
    await page.waitForTimeout(5300);
    await cdp.send("Profiler.start");
    await page.waitForTimeout(5200);
    const { profile } = await cdp.send("Profiler.stop");
    writeFileSync(join(output, throttle + ".cpuprofile"), JSON.stringify(profile));
    const stats = await page.evaluate(() => {
      const { scene, renderer } = window.renderedGraph;
      const mesh = [];
      scene.traverse(obj => {
        if (obj.geometry) mesh.push([obj.name, obj.type, obj.count, obj.geometry.index?.count, obj.geometry.attributes?.position?.count, obj.visible]);
      });
      return {
        at: Math.round(performance.now()), series: window.sample, study: window.__spatialVisualStudy.getState(),
        mem: scene.userData.spatialMembranes?.getState(), count: window.renderedPieces, last: renderer.info.render, mesh
      };
    });
    writeFileSync(join(output, throttle + ".json"), JSON.stringify(stats) + "\n");
    console.log(throttle, stats.count, stats.series.slice(-3), stats.last, stats.study);
  } finally { await browser.close(); }
}
