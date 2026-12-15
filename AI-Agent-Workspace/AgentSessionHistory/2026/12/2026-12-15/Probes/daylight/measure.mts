/** Compare physical rendered pixels and recipient membership while changing only the finish. */
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
const req = createRequire(resolve("package.json"));
const { chromium } = req("playwright");
const { browserLaunchOptions } = await import(pathToFileURL(resolve("tests/e2e/browser-launch.ts")).href);
const b = await chromium.launch(browserLaunchOptions());
const out = process.argv[2] ?? "dist/Daylight/evidence";
mkdirSync(out, { recursive: true });
const page = await b.newPage({ viewport: { width: 1280, height: 760 } });
const errors: string[] = [],
  samples: any[] = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().substring(0, 1200));
});
page.on("request", (r) => {
  if (/^https?:/.test(r.url())) errors.push("Network " + r.url());
});
page.setDefaultTimeout(14000);
const entry = pathToFileURL(resolve("dist/Daylight/Start.html")).href;
const read = "(" + readFileSync(new URL("measure.js", import.meta.url), "utf8").trimEnd() + ")()";
const run = async (label: string, commands: string) => {
  await page.evaluate(commands);
  await page.waitForTimeout(240);
  const data = await page.evaluate(read);
  samples.push({ label, ...data });
  const r = data.pose.rows.find((row: any) => row.id === data.pose.selected);
  console.log(
    label,
    data.pose.rows.length,
    data.pose.windows.length,
    r?.rpx?.toFixed(1),
    data.metrics.map((sample: any) => {
      const item = sample.rows.find((item: any) => item.id === r?.id);
      return [item?.delta.toFixed(1), item?.toward?.toFixed(2), item?.peak.toFixed(1)].join(",");
    }),
    data.maxShift,
    data.unmatched,
    data.leak,
  );
};
try {
  for (const name of ["Post", "Portal", "Gateway", "Estate", "Structure", "Closed"]) {
    const url = name === "Post" ? entry : entry + (await page.evaluate('window.day.link("' + name + '")'));
    await page.goto(url);
    await page.waitForFunction(() => window.day?.ready);
    if (name === "Post") {
      for (const [shade, paper, night] of [
        ["DarkSun", 0, 0],
        ["DarkMoon", 0, 1],
        ["PaperSun", 1, 0],
        ["PaperMoon", 1, 1],
      ]) {
        await page.evaluate('day.change("paper",' + paper + ');day.change("night",' + night + ")");
        for (const angle of ["Side", "Behind", "Glint", "Wide", "Close", "Grazing"])
          await run(shade + "-" + angle, 'day.frame("' + angle + '")');
      }
      await page.evaluate('day.change("paper",0);day.change("night",0);day.change("camera","Side")');
    }
    await run(name, 'day.frame("Side")');
  }
} finally {
  writeFileSync(
    out + "/measurements.json",
    JSON.stringify({ errors, samples }, (k, x) => (typeof x === "number" ? Number(x.toFixed(5)) : x), 2),
  );
  await b.close();
}
if (errors.length || samples.some((s) => s.maxShift > 0.005 || s.unmatched || s.leak))
  throw Error(errors.join("\n") || "Layout mismatch or leakage");
