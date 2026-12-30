// node pace.mjs <page.html> [soft]: how long the page takes to be ready, and how even its frames are on the way, with nothing filmed.
import { createRequire } from "node:module";
import path from "node:path";
const { chromium } = createRequire("/workspaces/Live-Documentation/package.json")("playwright");
const soft = process.argv[3] === "soft";
const b = await chromium.launch({ args: soft ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--use-angle=gl-egl","--ignore-gpu-blocklist","--enable-gpu-rasterization"], env: soft ? process.env : { ...process.env, GALLIUM_DRIVER: "d3d12", LD_LIBRARY_PATH: "/usr/lib/wsl/lib" } });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), errors = []; p.on("pageerror", e => errors.push(String(e)));
const t = Date.now(); await p.goto(`file://${path.resolve(process.argv[2])}`); const at = {};
for (const key of ["ready", "ahead"]) { await p.waitForFunction(k => document.documentElement.dataset[k], key, { timeout: 40000 }); at[key] = [Date.now() - t, await p.evaluate(k => document.documentElement.dataset[k], key)]; }
console.log(process.argv[2], soft ? "software" : "graphics card", "| skins worked out by, ms of work:", at.ready, "| maps ahead by, how many:", at.ahead);
await p.waitForTimeout(1200);
const watch = () => p.evaluate(() => { window.gaps = []; let last = performance.now(); const f = n => { window.gaps.push(n - last); last = n; window.raf = requestAnimationFrame(f); }; window.raf = requestAnimationFrame(f); });
const tell = async name => { const g = (await p.evaluate(() => { cancelAnimationFrame(window.raf); return window.gaps; })).slice(1).sort((a, b) => a - b); console.log(" ", name, "frames", g.length, "median", g[g.length >> 1]?.toFixed(1), "p95", g[Math.floor(g.length * .95)]?.toFixed(1), "worst", g.at(-1)?.toFixed(0), "over 34 ms:", g.filter(x => x > 34).length); };
await watch(); await p.click("#trips button"); await p.waitForTimeout(7000); await tell("first step of a trip, 7 s"); await p.click("#home"); await p.waitForTimeout(3500);
await p.mouse.move(470, 150); await watch(); for (let i = 0; i < 24; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(110); } await p.waitForTimeout(500); for (let i = 0; i < 26; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(110); } await tell("wheel in 24 and out 26");
console.log(errors.slice(0, 3)); await b.close();
