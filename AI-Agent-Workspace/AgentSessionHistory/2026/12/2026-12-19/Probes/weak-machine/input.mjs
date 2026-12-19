// Fixed-time physical input independent of the page's readiness. No screenshots, video or Playwright locators.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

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
      const events = [], frames = [], tasks = [], paint = [], states = [];
      window.report = { events, frames, tasks, paint, states };
      const now = () => Math.round(performance.now());
      const focused = e => e.id || e.getAttribute?.("aria-label") || e.className || e.tagName;
      function tick(t) {
        const graph = document.getElementById("graph-svg");
        const status = [document.querySelector(".view-container.active")?.id, graph?.dataset.building, graph?.getAttribute("aria-busy")];
        if (!states.length || status.some((s, i) => s !== states.at(-1)[i + 1])) states.push([now(), ...status]);
        frames.push(now());
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
      for (const type of ["keydown", "wheel", "pointermove", "focusin"]) {
        addEventListener(type, e => {
          const line = [type, e.key ?? e.deltaY ?? null, Math.round(e.timeStamp), now(), focused(e.target)];
          events.push(line);
          requestAnimationFrame(() => {
            line.push(now(), focused(document.activeElement));
            requestAnimationFrame(() => line.push(now()));
          });
        }, { capture: true, passive: true });
      }
      new PerformanceObserver(list => {
        for (const { startTime, duration } of list.getEntries()) tasks.push([Math.round(startTime), duration]);
      }).observe({ type: "longtask", buffered: true });
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) paint.push([e.name, Math.round(e.startTime), Math.round(e.processingStart), Math.round(e.processingEnd), e.duration]);
      }).observe({ type: "event", durationThreshold: 16, buffered: true });
    });
    const start = Date.now();
    const elapsed = () => Date.now() - start;
    const until = ms => page.waitForTimeout(Math.max(0, ms - elapsed()));
    const sent = [];
    async function send(at, action, input) {
      await until(at);
      const record = [action, elapsed()];
      sent.push(record);
      await input();
      record.push(elapsed());
    }
    await page.goto(new URL(link, base).href, { waitUntil: "commit", timeout: 10000 });
    const [x, y] = JSON.parse(readFileSync(new URL(view + ".json", import.meta.url)));
    await Promise.all([
      send(11500, "move", () => page.mouse.move(x, y)),
      send(13000, "Tab", () => page.keyboard.press("Tab")),
      send(15000, "Enter", () => page.keyboard.press("Enter")),
      send(17000, "Tab", () => page.keyboard.press("Tab")),
      send(19000, "in", () => page.mouse.wheel(0, -250)),
      send(20500, "out", () => page.mouse.wheel(0, 250)),
      until(25000)
    ]);
    const stats = await page.evaluate(() => {
      const name = document.activeElement.id || document.activeElement.getAttribute("aria-label") || document.activeElement.className;
      const gl = document.createElement("canvas").getContext("webgl2");
      const info = gl?.getExtension("WEBGL_debug_renderer_info");
      return {
        duration: Math.round(performance.now()), name, cards: document.querySelectorAll(".node-card").length,
        renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl ? "WebGL" : "none",
        ...window.report
      };
    });
    const report = { view, throttle, browser: browser.version(), errors, sent, ...stats };
    writeFileSync(join(output, view + ".json"), JSON.stringify(report) + "\n");
    console.log(view, report.renderer, report.name, errors, sent, report.states, report.paint);
  } catch (error) {
    console.error(view, error);
    process.exitCode = 1;
  } finally { await browser.close(); }
}
