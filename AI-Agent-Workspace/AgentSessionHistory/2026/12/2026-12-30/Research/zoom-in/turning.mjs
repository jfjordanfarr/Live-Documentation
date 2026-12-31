/**
 * @file turning.mjs
 * @description Measures how freely one can go round what grows in a room: from the whole view one turns the wheel in by so
 * many notches, then turns all the way round by dragging, as a hand does, and at each bearing it is asked whether the
 * camera stands inside a skin, and how many skins stand open, each of which dims all the rest.
 * node turning.mjs <page.html> [system, 0] [folder with Playwright, the workspace]
 */
import path from "node:path"; import { createRequire } from "node:module";
const [page, which = "0", root = "/workspaces/Live-Documentation"] = process.argv.slice(2), { chromium } = createRequire(`${root}/package.json`)("playwright");
const browser = await chromium.launch({ args: ["--use-angle=gl-egl", "--ignore-gpu-blocklist"], env: { ...process.env, GALLIUM_DRIVER: "d3d12", LD_LIBRARY_PATH: "/usr/lib/wsl/lib" } }), tab = await browser.newPage({ viewport: { width: 1400, height: 850 } });
await tab.goto(`file://${path.resolve(page)}`); await tab.waitForFunction(() => document.documentElement.dataset.ready, undefined, { timeout: 60000 });
const BEARINGS = 12, rows = [];
for (const notches of [0, 1, 2, 4]) {
  await tab.evaluate(i => trial.fly({ ...trial.around(trial.systems[i]), turn: Math.PI / 4, lift: 0.3 }), Number(which)); await tab.waitForTimeout(notches ? 3200 : 5200);
  await tab.mouse.move(700, 425); for (let i = 0; i < notches; i++) { await tab.mouse.wheel(0, -100); await tab.waitForTimeout(140); } await tab.waitForTimeout(700);
  let inside = 0, open = 0, light = 0;
  for (let i = 0; i < BEARINGS; i++) {
    await tab.mouse.move(700, 425); await tab.mouse.down({ button: "right" }); await tab.mouse.move(700 + 2 * Math.PI / BEARINGS / 0.006, 425, { steps: 4 }); await tab.mouse.up({ button: "right" }); await tab.waitForTimeout(260);
    const seen = await tab.evaluate(i => { const system = trial.systems[i], at = trial.camera.position, own = trial.folders.filter(folder => folder.system === system && folder.parent); return { inside: own.some(folder => folder.within.some(file => file.at.distanceTo(at) < file.r + file.halo + folder.off)), open: own.filter(folder => folder.open > 0.5).length, light: 0.74 ** own.reduce((sum, folder) => sum + (folder.open > 0.02 && folder.entered > 0.5 ? folder.open : 0), 0) }; }, Number(which));
    inside += seen.inside ? 1 : 0; open += seen.open; light += seen.light;
  }
  rows.push({ "notches in": notches, "bearings with the camera inside a skin": `${inside} of ${BEARINGS}`, "skins open": (open / BEARINGS).toFixed(1), "light of the room left": `${Math.round(100 * light / BEARINGS)}%` });
}
console.table(rows); await browser.close();
