// Points at things and takes what it looks like: both sides must answer.
import { createRequire } from "node:module"; const { chromium } = createRequire("/workspaces/Live-Documentation/package.json")("@playwright/test");
const here = new URL("..", import.meta.url).pathname, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on("pageerror", e => console.log("ERROR", e.message)); await p.goto(`file://${here}two-sides.html`);
const shot = (id, n) => p.locator(id).screenshot({ path: `${here}shots/point-${n}.png` }), at = async (l, i = 0) => { const q = await l.nth(i).boundingBox(); await p.mouse.move(q.x + q.width / 2, q.y + q.height / 2, { steps: 4 }); await p.waitForTimeout(250); };
await at(p.locator("#hole .key"), 2); await shot("#hole", "hole");
await p.locator("#ways").scrollIntoViewIfNeeded(); await at(p.locator("#ways svg g.hit text", { hasText: "plugin_kuberne" }), 1); await shot("#ways", "ways");
const s = await p.locator("#ways").boundingBox(); await p.mouse.click(s.x + 1290, s.y + 860); await p.waitForTimeout(200); await p.mouse.move(700, 300); await p.waitForTimeout(200); await shot("#ways", "ways-before");
await p.locator("#order").scrollIntoViewIfNeeded(); await at(p.locator("#order svg text", { hasText: "OctalUnescaper" }), 0); await shot("#order", "order");
await p.locator("#order .wire button").click(); await p.mouse.move(720, 300); await p.waitForTimeout(250); await shot("#order", "order-off");
await b.close();
