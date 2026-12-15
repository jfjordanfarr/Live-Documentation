/** Capture the live page, preset changes, a held orbit and a real pointer drag. */
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
const req = createRequire(resolve("package.json"));
const { chromium } = req("playwright");
const { browserLaunchOptions } = await import(pathToFileURL(resolve("tests/e2e/browser-launch.ts")).href);
const b = await chromium.launch(browserLaunchOptions());
const out = (process.argv[2] ?? "dist/Daylight/check") + "/";
mkdirSync(out, { recursive: true });
const size = { width: 1280, height: 760 };
const page = await b.newPage({ viewport: size, recordVideo: { dir: out, size } });
const errors = [],
  log = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().substring(0, 1200));
});
page.on("request", (r) => {
  if (/^https?:/.test(r.url())) errors.push("Network " + r.url());
});
page.setDefaultTimeout(7000);
const entry = pathToFileURL(resolve("dist/Daylight/Start.html")).href;
const shot = async (title, delay = 670) => {
  await page.waitForTimeout(delay);
  const state = await page.evaluate("window.day.state()");
  const t = (Date.now() - start) / 1000;
  console.log(t, title, state.line, state.windows.length, state.size);
  log.push({ title, t, state });
  await page.screenshot({ path: out + title + ".png" });
};
const change = async (key, value, title, delay = 670) => {
  if (key === "camera" || key === "scene") await page.selectOption("select[data-key=" + key + "]", value);
  else if (key === "names" || key === "line")
    await page.locator("input[data-key=" + key + "]").setChecked(Boolean(value));
  else await page.locator("button[data-key=" + key + '][value="' + value + '"]').click();
  await page.mouse.move(2, 5);
  if (title) await shot(title, delay);
};
const start = Date.now();
try {
  await page.goto(entry + "?m=0");
  await page.waitForFunction(() => window.day?.ready);
  await shot("01-current", 1100);
  for (const [m, title] of [
    [1, "02-plain"],
    [2, "03-metal"],
    [3, "04-fluorescent"],
    [4, "05-glaze"],
  ])
    await change("m", m, title);
  await change("long", 1, "06-reach");
  await change("names", 0);
  await change("line", 1, "07-connector");
  await change("night", 1, "08-moon");
  await change("line", 0);
  await change("names", 1);
  await change("camera", "Grazing", "09-grazing");
  await change("paper", 1, "10-paper");
  await change("camera", "Side", "11-paper-side");
  await change("night", 0, "12-paper-sun");
  await change("paper", 0);
  await change("camera", "Glint", "13-glint");
  await change("line", 1, "13-behind-camera");
  await change("line", 0);
  const n = await page.evaluate(async () => {
    const t = performance.now(),
      traces = [];
    for (;;) {
      const u = Math.min((performance.now() - t) / 4500, 1);
      window.day.frame("Glint", 49 + (161 - 49) * u * u * (3 - 2 * u), 55);
      const state = window.day.state(),
        f = state.rows.find((r) => r.id === state.selected);
      traces.push([u, f?.slot, f?.x, f?.y, f?.rpx]);
      if (u === 1) break;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    return traces;
  });
  log.push({ orbit: n });
  await change("camera", "Behind", "14-behind");
  await change("names", 0);
  await change("line", 1, "14-backlit");
  await change("line", 0);
  await change("names", 1);
  await change("camera", "Close", "15-close");
  await page.mouse.move(890, 490);
  await page.mouse.down();
  await page.mouse.move(800, 466, { steps: 19 });
  await page.mouse.up();
  await shot("16-drag", 550);
  await change("camera", "Side", "17-side");
  await page.waitForTimeout(420);
  await page.selectOption("select[data-key=scene]", "Structure");
  await page.waitForFunction(() => window.day?.ready);
  await shot("18-structure");
  await change("camera", "Close", "19-neighbours");
  await change("m", 1, "20-plain");
  await change("m", 4, "21-glaze");
} finally {
  await page.close();
  await page.video().saveAs(out + "receivers.webm");
  writeFileSync(
    out + "walk.json",
    JSON.stringify({ errors, log }, (k, x) => (typeof x === "number" ? Number(x.toFixed(4)) : x), 2),
  );
  await b.close();
}
if (errors.length || !log.find((x) => x.title === "07-connector").state.line)
  throw Error(errors.join("\n") || "Line absent");
