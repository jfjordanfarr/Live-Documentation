// Other window sizes, and the circle of samtools with its one wire taken away.
import { createRequire } from "node:module"; const { chromium } = createRequire("/workspaces/Live-Documentation/package.json")("@playwright/test");
const here = new URL("..", import.meta.url).pathname, b = await chromium.launch();
for (const [w, h] of [[1280, 720], [1920, 1080]]) { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on("pageerror", e => console.log("ERROR", e.message)); await p.goto(`file://${here}two-sides.html`); for (const id of ["hole", "ways", "order"]) { const s = p.locator(`#${id}`); await s.scrollIntoViewIfNeeded(); if (id === "order") { await s.locator("nav button").nth(1).click(); await s.locator(".wire button").click(); } await p.mouse.move(w / 2, 3); await p.waitForTimeout(200); await s.screenshot({ path: `${here}shots/${id}-${w}.png` }); } await p.close(); }
await b.close();
