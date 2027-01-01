#!/usr/bin/env node
/**
 * @file hand.mjs
 * @description A browser window driven by sight: it takes only what a mouse and a keyboard can do, and keeps every
 * picture the browser presents, with its time. Whoever drives it looks at the last picture, decides, and acts again.
 * It never reads the page's elements. Beside the pictures it keeps a stopwatch: when the page was given each frame,
 * and how long the page was too busy to answer.
 *
 * node hand.mjs <folder> <address> [--size 1600x900] [--port 8931] [--no-pictures] [--card]
 * --card lets the graphics card put the page together as well; without it only the 3D picture is drawn by the card.
 * Then POST a list of acts to http://127.0.0.1:<port>/ ; the answer says what was recorded and where the last picture is.
 */
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const [folder, address, ...rest] = process.argv.slice(2);
const option = (name, fallback) => { const i = rest.indexOf(name); return i < 0 ? fallback : rest[i + 1]; };
const [width, height] = option("--size", "1600x900").split("x").map(Number);
const port = Number(option("--port", "8931"));
const pictures = !rest.includes("--no-pictures");
fs.mkdirSync(path.join(folder, "pictures"), { recursive: true });
const log = fs.createWriteStream(path.join(folder, "log.jsonl"), { flags: "a" });
const note = entry => log.write(JSON.stringify(entry) + "\n");

// As the repository's own browser tests launch it: WebGL on the graphics card through WSL2.
const browser = await chromium.launch({
  headless: true,
  args: rest.includes("--card") ? ["--use-angle=gl-egl", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] : ["--use-angle=gl-egl", "--disable-gpu-compositing"],
  env: { ...process.env, GALLIUM_DRIVER: "d3d12", LD_LIBRARY_PATH: ["/usr/lib/wsl/lib", process.env.LD_LIBRARY_PATH].filter(Boolean).join(":") }
});
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
await context.addInitScript(() => {
  const watch = (window.__watch = { frames: [], busy: [], origin: performance.timeOrigin });
  const loop = () => { watch.frames.push(performance.now()); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  try { new PerformanceObserver(list => { for (const e of list.getEntries()) watch.busy.push([e.startTime, e.duration]); }).observe({ type: "longtask", buffered: true }); } catch { /* not offered */ }
});
const page = await context.newPage();
page.on("pageerror", error => note({ kind: "error", at: Date.now(), text: String(error) }));
const cdp = await context.newCDPSession(page);
let count = 0, last = { at: 0, file: "", data: "" };
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
  const at = (metadata.timestamp ?? Date.now() / 1000) * 1000;
  if (data === last.data) return;
  const file = `p${String(count++).padStart(6, "0")}.jpg`;
  last = { at, file, data };
  fs.writeFileSync(path.join(folder, "pictures", file), Buffer.from(data, "base64"));
  note({ kind: "picture", at, file });
});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let pointer = { x: width / 2, y: height / 2 };

/** The hand moves as a hand does: slow, fast, slow, a little off the straight line. */
async function move(x, y, ms) {
  const from = { ...pointer }, distance = Math.hypot(x - from.x, y - from.y);
  const time = ms ?? Math.min(1100, 220 + distance * 0.75);
  const bow = Math.min(26, distance * 0.05), began = performance.now();
  for (;;) {
    const t = Math.min(1, (performance.now() - began) / time);
    const e = t * t * t * (10 - 15 * t + 6 * t * t), side = Math.sin(Math.PI * e) * bow;
    const nx = from.x + (x - from.x) * e - (distance ? (y - from.y) / distance * side : 0);
    const ny = from.y + (y - from.y) * e + (distance ? (x - from.x) / distance * side : 0);
    pointer = { x: nx, y: ny };
    note({ kind: "pointer", at: Date.now(), x: Math.round(nx * 10) / 10, y: Math.round(ny * 10) / 10 });
    page.mouse.move(nx, ny).catch(() => undefined);
    if (t >= 1) break;
    await sleep(15);
  }
}

const acts = {
  move: ({ to: [x, y], ms }) => move(x, y, ms),
  async click({ to, button = "left", hold = 90 }) {
    if (to) { await move(...to); await sleep(140); }
    note({ kind: "press", at: Date.now(), ...pointer, button });
    await page.mouse.down({ button }); await sleep(hold); await page.mouse.up({ button });
    note({ kind: "release", at: Date.now(), ...pointer });
  },
  async drag({ from, to, ms = 900, button = "left" }) {
    if (from) { await move(...from); await sleep(120); }
    note({ kind: "press", at: Date.now(), ...pointer, button });
    await page.mouse.down({ button }); await sleep(60); await move(...to, ms); await sleep(60); await page.mouse.up({ button });
    note({ kind: "release", at: Date.now(), ...pointer });
  },
  /** One notch of a mouse wheel is 100; back is toward the person. */
  async wheel({ notches, every = 160 }) {
    const step = Math.sign(notches);
    for (let i = 0; i < Math.abs(notches); i++) {
      note({ kind: "wheel", at: Date.now(), step, ...pointer });
      page.mouse.wheel(0, -step * 100).catch(() => undefined);
      await sleep(every * (0.85 + 0.3 * ((i * 7919) % 10) / 10));
    }
  },
  async key({ key, hold = 70 }) { note({ kind: "key", at: Date.now(), key }); await page.keyboard.press(key, { delay: hold }); },
  wait: ({ ms }) => sleep(ms),
  /** Until nothing new has been presented for `quiet` ms, as somebody waits who watches the picture. */
  async still({ quiet = 900, most = 20000 }) { const began = Date.now(); while (Date.now() - Math.max(last.at, began) < quiet && Date.now() - began < most) await sleep(40); },
  /** A line of my own, for the film's caption. Nothing happens on the page. */
  say: async ({ text }) => note({ kind: "say", at: Date.now(), text }),
  async open({ address: to }) { note({ kind: "open", at: Date.now(), to }); await page.goto(to); },
  async picture({ name }) { await page.screenshot({ path: path.join(folder, name) }); }
};

if (pictures) await cdp.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: width, maxHeight: height, everyNthFrame: 1 });
await page.goto(address);
await acts.still({});
http.createServer(async (request, response) => {
  let body = ""; for await (const chunk of request) body += chunk;
  const began = Date.now(), first = count;
  try {
    for (const act of JSON.parse(body || "[]")) {
      if (act.do === "end") { response.end("ended\n"); const w = await page.evaluate(() => window.__watch).catch(() => null); note({ kind: "watch", ...w }); await browser.close(); log.end(() => process.exit(0)); return; }
      note({ kind: "act", at: Date.now(), ...act });
      await acts[act.do](act);
    }
    const watch = await page.evaluate(began => { const w = window.__watch, o = w.origin; const f = w.frames.filter(t => t + o >= began); let worst = 0, over = 0; for (let i = 1; i < f.length; i++) { const g = f[i] - f[i - 1]; worst = Math.max(worst, g); if (g > 34) over++; } return { frames: f.length, worst: Math.round(worst), over34: over, busy: w.busy.filter(b => b[0] + o >= began).map(b => [Math.round(b[0] + o - began), Math.round(b[1])]) }; }, began).catch(() => null);
    response.end(JSON.stringify({ took: Date.now() - began, began, pictures: [first, count], pointer, last: path.join(folder, "pictures", last.file), watch }) + "\n");
  } catch (error) { response.statusCode = 500; response.end(String(error) + "\n"); }
}).listen(port, "127.0.0.1", () => console.log("ready"));
