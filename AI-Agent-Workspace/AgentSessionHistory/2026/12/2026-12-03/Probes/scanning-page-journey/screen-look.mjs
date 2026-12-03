// Two looks at the scanning page's leave-out screen (2026-12-03), a folder dropped by the browser's own drag:
//   --look contrast  the contrast of its words, read and faded, as the browser computes the colours (the later pages of
//                    "By kind" opened so that a faded kind is on the screen), and a still;
//   --look scan-early Scan pressed one second after the drop, while the folder is still listed, then what the page
//                    shows and does for --watch seconds, with a still.
//   node screen-look.mjs --page <scanner html> --folder <dir> --look contrast|scan-early --out <dir> [--throttle 4] [--watch 120]
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const argv = process.argv.slice(2);
const arg = (name, fallback) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const out = path.resolve(arg("out"));
fs.mkdirSync(out, { recursive: true });
const look = arg("look");
const throttle = Number(arg("throttle", "1"));

const CONTRAST = `(() => {
  const parse = (c) => { const m = /rgba?\\(([^)]+)\\)/.exec(c); if (!m) return [0, 0, 0, 0]; const p = m[1].split(",").map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const lum = (rgb) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); };
  const measure = (el) => {
    if (!el) return null;
    const fg = parse(getComputedStyle(el).color);
    let alpha = fg[3];
    for (let n = el; n; n = n.parentElement) alpha *= Number(getComputedStyle(n).opacity);
    let bg = [255, 255, 255, 1];
    for (let n = el; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c[3] > 0) { bg = c; break; } }
    const seen = [0, 1, 2].map((i) => fg[i] * alpha + bg[i] * (1 - alpha));
    const [a, b] = [lum(seen), lum(bg)].sort((x, y) => y - x);
    return { text: (el.textContent || "").trim().slice(0, 40), seen: "rgb(" + seen.map(Math.round).join(", ") + ")", background: "rgb(" + bg.slice(0, 3).join(", ") + ")", ratio: Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100, fontSize: getComputedStyle(el).fontSize };
  };
  return {
    totalsRead: measure(document.querySelector("#scanner-totals .scanner-totals-strong")),
    totalsFaded: measure(document.querySelector("#scanner-totals .scanner-faded")),
    folderReadCount: measure(document.querySelector("#scanner-will-read .scanner-count-read")),
    folderPlus: measure(document.querySelector("#scanner-will-read .scanner-counts .scanner-faded")),
    folderFadedName: measure(document.querySelector("#scanner-will-read .scanner-row-grow.scanner-faded")),
    kindRead: measure(document.querySelector('#scanner-will-read [data-kept-as="read"] .scanner-code-path')),
    kindNotRead: measure(document.querySelector('#scanner-will-read [data-kept-as="notRead"] .scanner-code-path')),
    kindNotReadLabel: measure(document.querySelector('#scanner-will-read [data-kept-as="notRead"] .scanner-quiet')),
    kindNothing: measure(document.querySelector('#scanner-will-read [data-kept-as="nothing"] .scanner-code-path'))
  };
})()`;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
if (throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
await page.goto(pathToFileURL(path.resolve(arg("page"))).href);
await page.locator("#scanner-drop-zone").waitFor();
const box = await page.locator("#scanner-drop-zone").boundingBox();
const data = { items: [], files: [path.resolve(arg("folder"))], dragOperationsMask: 1 };
const dropped = Date.now();
for (const type of ["dragEnter", "dragOver", "drop"]) await cdp.send("Input.dispatchDragEvent", { type, x: box.x + 50, y: box.y + 50, data });
const result = { look, throttle };

if (look === "contrast") {
  await page.waitForFunction(() => document.querySelector("#scanner-totals")?.textContent?.includes("will be read"), undefined, { timeout: 120_000 });
  const more = page.locator("#scanner-will-read").getByRole("button", { name: /more not shown/u });
  while (await more.count()) await more.first().click();
  const notRead = page.locator('#scanner-will-read [data-kept-as="notRead"]').first();
  if (await notRead.count()) await notRead.scrollIntoViewIfNeeded();
  result.contrast = await page.evaluate(CONTRAST);
  await page.screenshot({ path: path.join(out, "contrast.jpg"), type: "jpeg", quality: 90 });
} else {
  await page.waitForTimeout(1000);
  result.totalsWhenPressed = await page.locator("#scanner-totals").textContent();
  result.scanEnabled = await page.locator("#scanner-start-scan").isEnabled();
  await page.locator("#scanner-start-scan").click();
  const pressed = Date.now();
  const seen = [];
  const deadline = pressed + Number(arg("watch", "120")) * 1000;
  let still = false;
  while (Date.now() < deadline) {
    const state = await page.evaluate(() => window.__liveDocsScanner?.state);
    const heading = await page.locator("#scanner-progress-heading").textContent().catch(() => null);
    if (!seen.length || seen.at(-1).heading !== heading || seen.at(-1).state !== state) seen.push({ at: Date.now() - pressed, state, heading });
    if (!still && Date.now() - pressed > 8000) { still = true; await page.screenshot({ path: path.join(out, "scan-early.jpg"), type: "jpeg", quality: 90 }); }
    if (state === "explorer") break;
    await page.waitForTimeout(500);
  }
  result.afterPress = seen.filter((_, i) => i < 40 || i === seen.length - 1);
  result.statsLine = await page.locator("#stats-line").textContent().catch(() => null);
  result.headLeftOut = await page.evaluate(async () => {
    const bytes = window.__liveDocsScanner?.getLastScanBytes?.();
    return bytes ? bytes.byteLength : null;
  });
}
result.msFromDrop = Date.now() - dropped;
fs.writeFileSync(path.join(out, `${look}.json`), `${JSON.stringify(result, null, 1)}\n`);
console.log(JSON.stringify(result).slice(0, 4000));
await browser.close();
