/**
 * @file histories.mjs
 * @description Records a history from its first day to its last as a person sees it, one step after another at an even pace,
 * and lays several such recordings beside each other for side-by-side.mjs.
 *
 * node histories.mjs record <explorer|trial|loose|board> <address> <folder> <days> [ms for each day]     an Explorer's address opens on the first day; loose is the trial with its folders let go, board the trial seen from its World Map
 * node histories.mjs plan <days.json> <plan.json> <folder>=<label>…                                three in a row
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const [what, ...rest] = process.argv.slice(2), MS = 2200, FPS = 30;
if (what === "record") {
  const { chromium } = createRequire(import.meta.url)("playwright"), [kind, address, folder, days, ms = MS] = rest; fs.rmSync(path.join(folder, "log.json"), { force: true }); fs.mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=gl-egl", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"], env: { ...process.env, GALLIUM_DRIVER: "d3d12", LD_LIBRARY_PATH: "/usr/lib/wsl/lib" } }), page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.on("pageerror", error => console.log(String(error).slice(0, 200)));
  await page.goto(address); if (kind === "explorer") await page.waitForSelector(".history-track", { timeout: 60_000 }); else await page.waitForFunction(() => document.documentElement.dataset.ready, undefined, { timeout: 60_000 }); await page.waitForTimeout(4000);
  await page.addStyleTag({ content: ".history-step-panel, .perspective-controls, .history-scrubber, .pin-tray, header, #days, #bar { opacity: 0 !important; }" });
  if (kind === "loose") { await page.click("#folders", { force: true }); await page.waitForTimeout(2500); }
  if (kind === "board") { await page.evaluate("trial.fly(trial.home())"); await page.waitForTimeout(3500); }
  const step = async day => { if (kind !== "explorer") await page.evaluate(day => { const slide = document.querySelector("#days input"); slide.value = String(day); slide.oninput(); }, day); else if (day) { await page.evaluate(() => document.querySelector(".history-track").focus()); await page.keyboard.press("ArrowRight"); } };
  const session = await page.context().newCDPSession(page), log = []; let began = 0, at = 0, count = 0;
  session.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { session.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined); const file = `${String(count++).padStart(5, "0")}.jpg`; fs.writeFileSync(path.join(folder, file), Buffer.from(data, "base64")); log.push({ step: at, t: Math.round(metadata.timestamp * 1000 - began), file }); });
  began = Date.now(); await session.send("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: 1280, maxHeight: 800, everyNthFrame: 2 });
  for (let day = 0; day < Number(days); day++) { began = Date.now(); at = day; await step(day); await page.waitForTimeout(Math.max(0, Number(ms) - (Date.now() - began))); }
  await session.send("Page.stopScreencast"); fs.writeFileSync(path.join(folder, "log.json"), JSON.stringify(log)); await browser.close(); console.log(folder, log.length, "pictures");
} else {
  const [daysFile, out, ...given] = rest, { days } = JSON.parse(fs.readFileSync(daysFile, "utf8")), rows = Math.ceil(given.length / 3), W = 640, H = 400, GAP = 4;
  const panels = given.map((one, i) => { const cut = one.indexOf("="), folder = path.resolve(one.slice(0, cut)); return { folder, label: one.slice(cut + 1), log: JSON.parse(fs.readFileSync(path.join(folder, "log.json"), "utf8")), x: (i % 3) * (W + GAP), y: Math.floor(i / 3) * (H + GAP) }; }), foot = rows * (H + GAP), frames = []; let there = 0;
  days.forEach(({ name, came, left, changed }, day) => { there += came.length - left.length; for (let t = 0; t < MS; t += 1000 / FPS) {
    const cells = panels.map(({ folder, log, x, y }) => ({ file: path.join(folder, (log.filter(shown => shown.step < day || shown.step === day && shown.t <= t).at(-1) ?? log[0]).file), x, y, w: W, h: H })), last = frames.at(-1); if (last?.day === day && JSON.stringify(last.cells) === JSON.stringify(cells)) { last.for++; continue; }
    frames.push({ day, for: 1, cells, words: [...panels.map(({ label, x, y }) => ({ text: label, x: x + 16, y: y + 13, size: 17, weight: 600, behind: "#000c" })), { text: name, x: 16, y: foot + 11, size: 25, colour: "#ffd400", weight: 600 }, { text: `${there.toLocaleString("en-US")} files${day ? `   ${came.length} came, ${left.length} left, ${changed.length} changed` : ""}`, x: 3 * (W + GAP) - 20, y: foot + 14, size: 21, align: "right", colour: "#b9bcc4" }] });
  } });
  fs.writeFileSync(out, JSON.stringify({ width: 3 * (W + GAP) - GAP, height: foot + 54, rate: FPS, frames })); console.log(frames.length, "pictures,", (days.length * MS / 1000).toFixed(0), "s");
}
