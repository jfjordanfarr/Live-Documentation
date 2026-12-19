// Open the public README examples from a local site. Record actual input and frame gaps without consulting hit targets.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";

const repo = process.cwd();
const { chromium } = createRequire(join(repo, "package.json"))("@playwright/test");
const { browserLaunchOptions } = await import(pathToFileURL(join(repo, "tests/e2e/browser-launch.ts")));
const views = JSON.parse(readFileSync(new URL("views.json", import.meta.url)));
const [base, output] = process.argv.slice(2);
mkdirSync(output, { recursive: true });
const throttle = Number(process.env.CPU_THROTTLE ?? 4);
const launch = browserLaunchOptions(process.env.HARDWARE ? process.env : {
  ...process.env, LIVE_DOCUMENTATION_BROWSER_RENDERER: "software", LIVE_DOCUMENTATION_BROWSER_CORES: "2"
});
for (const [view, link] of Object.entries(views)) {
  if (process.env.ONLY && !process.env.ONLY.split(",").includes(view)) continue;
  const browser = await chromium.launch(view === "refused" ? { ...launch, args: [...(launch.args ?? []), "--disable-3d-apis"] } : launch);
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message.slice(0, 180)));
    const cdp = await page.context().newCDPSession(page);
    if (throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
    await page.addInitScript(() => {
      const frames = window.framesForReport = [], tasks = window.tasksForReport = [];
      function onFrame(t) { frames.push(Math.round(t)); requestAnimationFrame(onFrame); }
      requestAnimationFrame(onFrame);
      new PerformanceObserver(list => {
        for (const { startTime, duration } of list.getEntries()) tasks.push([Math.round(startTime), duration]);
      }).observe({ type: "longtask", buffered: true });
    });
    const start = Date.now();
    const elapsed = () => Date.now() - start;
    const until = ms => page.waitForTimeout(Math.max(0, ms - elapsed()));
    const events = {};
    async function shot(label) {
      const at = elapsed();
      await page.screenshot({ path: join(output, view + "-" + label + ".jpg"), quality: 88, timeout: 10000 });
      events[label] = [at, elapsed()];
      console.log(view, label, ...events[label]);
    }
    await page.goto(new URL(link, base).href, { waitUntil: "commit", timeout: 10000 });
    await until(3000);
    await shot("early");
    await until(8200);
    await shot("settling");
    await until(12000);
    await shot("ready");
    await until(15400);
    const file = new URL(view + ".json", import.meta.url);
    const [x, y] = existsSync(file) ? JSON.parse(readFileSync(file)) : [640, 400];
    events.pointer = [elapsed(), x, y];
    console.log(view, "aim", x, y);
    await page.mouse.move(x, y);
    await page.waitForTimeout(1100);
    await shot("hover");
    events.zoom = elapsed();
    for (const delta of [-250, -250, 250, 250]) {
      await page.mouse.wheel(0, delta);
      await page.waitForTimeout(300);
    }
    await page.waitForTimeout(650);
    await shot("return");
    events.keyboard = elapsed();
    await page.keyboard.press("Tab");
    await page.waitForTimeout(400);
    await shot("skip");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.waitForTimeout(400);
    await shot("focus");
    const stats = await page.evaluate(() => {
      const name = document.activeElement.getAttribute("aria-label") || document.activeElement.className;
      const gl = document.createElement("canvas").getContext("webgl2");
      const info = gl?.getExtension("WEBGL_debug_renderer_info");
      return {
        duration: Math.round(performance.now()), name,
        renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl ? "WebGL" : "none",
        frames: window.framesForReport, tasks: window.tasksForReport
      };
    });
    const report = { view, throttle, browser: browser.version(), errors, events, ...stats };
    writeFileSync(join(output, view + ".json"), JSON.stringify(report) + "\n");
    console.log(view, report.renderer, report.name, errors);
  } catch (error) {
    console.error(view, error);
    process.exitCode = 1;
  } finally { await browser.close(); }
}
