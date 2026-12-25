/**
 * Takes one still of each scene in each form of the trial, and says how even its cards are and how its lines run: how many
 * cross, and what share of their way is steep. Written so that two forms are judged on the same files in the same window.
 *
 *   node scripts/browser-lane.mjs --label pictures --max-seconds 110 -- npx tsx --tsconfig tsconfig.base.json \
 *     AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-24/Research/folder-outlines/pictures.mts <pages> <out> <forms> [scenes]
 *
 * The pages are single files packed with `live-documentation pack --single-file`: payments.html (the estate sample),
 * repo.html (this repository), bugnet.html, and for each form a copy whose `<html` carries `data-trial="columns"` or
 * `"across"`; the form `now` is the file as packed. `W` and `H` set the window. Lines that meet at one pin count as
 * crossing, so compare the counts and do not quote them.
 */
import { chromium } from "@playwright/test";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { linkCode } from "../../../../../../../tests/e2e/link-state";
const [dir, out, forms, only] = process.argv.slice(2);
const SCENES: Record<string, { page: string; held: string[] }> = {
  service: { page: "payments", held: ["PaymentService/PaymentService.cs"] },
  chain: { page: "payments", held: ["Contracts/IPaymentService.cs", "PaymentService/PaymentService.cs"] },
  three: { page: "payments", held: ["Gateway/Wcf/HubProxy.cs", "Portal/Services/GatewayClient.cs", "Contracts/IPaymentService.cs"] },
  types: { page: "repo", held: ["packages/explorer/src/shared/types.ts"] },
  pathfind: { page: "repo", held: ["packages/explorer/src/client/pathfind.ts"] },
  slopcop: { page: "repo", held: ["scripts/slopcop/symbolReferences.ts"] },
  slopcop2: { page: "repo", held: ["scripts/slopcop/symbolReferences.ts", "scripts/slopcop/markdownShared.ts"] },
  bugnet: { page: "bugnet", held: ["src/BugNET.BLL/IssueNotificationManager.cs"] },
  bugnet2: { page: "bugnet", held: ["src/BugNET.BLL/Comparers/IssueComparer.cs"] }
};
const W = Number(process.env.W ?? 1440), H = Number(process.env.H ?? 900);
const jobs = Object.entries(SCENES).filter(([name]) => !only || only.split(",").includes(name)).flatMap(([name, scene]) => forms.split(",").map(form => ({ name, form, ...scene })));
const browser = await chromium.launch(browserLaunchOptions());
const context = await browser.newContext({ viewport: { width: W, height: H } });
await context.addInitScript("globalThis.__name = f => f");
let next = 0;
await Promise.all([1, 2, 3, 4].map(async () => {
  for (let job = jobs[next++]; job; job = jobs[next++]) {
    const page = await context.newPage();
    try {
      await page.goto(`file://${dir}/${job.page}${job.form === "now" ? "" : `-${job.form}`}.html#s=${linkCode({ start: "cards", held: job.held })}`);
      await page.locator("#map-container .thing-card").first().waitFor({ timeout: 15000 });
      await page.waitForTimeout(900);
      const said = await page.evaluate(() => {
    const paths = [...document.querySelectorAll<SVGPathElement>(".connections-layer path.thing-line")].filter(p => p.getTotalLength() > 4);
    const lines = paths.map(p => { const m = p.getScreenCTM()!, n = p.getTotalLength(); return Array.from({ length: 81 }, (_, i) => { const q = p.getPointAtLength(n * i / 80); return [q.x * m.a + q.y * m.c + m.e, q.x * m.b + q.y * m.d + m.f]; }); });
    const k = (() => { const c = document.querySelector<HTMLElement>("#map-container .thing-card")!; return c.getBoundingClientRect().width / c.offsetWidth; })();
    const cross = (a: number[], b: number[], c: number[], d: number[]) => { const s = (p: number[], q: number[], r: number[]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
    let crossings = 0, close = 0, all = 0, steep = 0;
    lines.forEach((l, i) => {
      for (let j = i + 1; j < lines.length; j++) for (let a = 0; a < 80; a++) for (let b = 0; b < 80; b++) if (cross(l[a], l[a + 1], lines[j][b], lines[j][b + 1])) crossings++;
      for (let a = 8; a < 73; a++) { all++; if (lines.some((o, j) => j !== i && o.some(p => Math.hypot(p[0] - l[a][0], p[1] - l[a][1]) < 4))) close++; if (Math.abs(l[a + 1][1] - l[a][1]) > 2.5 * Math.abs(l[a + 1][0] - l[a][0])) steep++; }
    });
    const cards = [...document.querySelectorAll("#map-container .thing")].map(e => e.getBoundingClientRect());
    const widths = [...new Set([...document.querySelectorAll<HTMLElement>("#map-container .thing-card")].map(card => card.offsetWidth))].sort((a, b) => a - b);
    return `${cards.length} cards, widths ${widths.join(" ")}, outlines ${document.querySelectorAll(".thing-outline").length}, lines ${lines.length}, scale ${k.toFixed(2)}, crossings ${crossings}, nearer than 4 px to another ${(100 * close / all).toFixed(0)}%, steep ${(100 * steep / all).toFixed(0)}%, tallest rise ${Math.round(Math.max(...lines.map(l => Math.abs(l[80][1] - l[0][1]))))}, picture ${Math.round((Math.max(...cards.map(c => c.right)) - Math.min(...cards.map(c => c.left))) / k)} x ${Math.round((Math.max(...cards.map(c => c.bottom)) - Math.min(...cards.map(c => c.top))) / k)}`;
      });
      console.log(job.name, job.form, said);
      await page.screenshot({ path: `${out}/${job.name}-${job.form}.png` });
    } catch (error) { console.log(job.name, job.form, "FAILED", String(error).slice(0, 200)); }
    await page.close();
  }
}));
await browser.close();
