// Looks at the page: each part, each example, and what pointing does. One browser.
import { createRequire } from "node:module"; const { chromium } = createRequire("/workspaces/Live-Documentation/package.json")("@playwright/test");
const here = new URL("..", import.meta.url).pathname, [w, h] = (process.argv[2] ?? "1440x900").split("x").map(Number), only = process.argv[3];
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: w, height: h } }); p.on("pageerror", e => console.log("ERROR", e.message)); p.on("console", m => m.type() === "error" && console.log("console", m.text()));
await p.goto(`file://${here}two-sides.html`);
for (const id of ["hole", "ways", "order"]) { if (only && only !== id) continue; const s = p.locator(`#${id}`), n = await s.locator("nav button").count(); for (let i = 0; i < n; i++) { await s.locator("nav button").nth(i).click(); await s.scrollIntoViewIfNeeded(); await p.mouse.move(w / 2, 5); await p.waitForTimeout(200); await s.screenshot({ path: `${here}shots/${id}-${i}-${w}.png` }); } }
await b.close();
