/**
 * Does anything repeat in a 3D picture? For each program given, opens the built Explorer in 3D, waits until the picture is
 * at rest, and reports how even the drawn distances between joined files are and how many sizes of sphere there are.
 * Each is taken twice: as the product draws it, and with Tuning's Coupling at 0, where every joined pair has one distance.
 *
 *   npm run e2e:bundles
 *   node scripts/browser-lane.mjs --label root --max-seconds 295 -- npx tsx --tsconfig tsconfig.base.json <this file> <folder for pictures>
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const root = process.cwd(), out = path.resolve(process.argv[2] ?? "rhythm-out"), require = createRequire(path.join(root, "package.json"));
const { chromium } = require("@playwright/test");
const { observeGraph, renderedNodes, renderedLinks } = await import(path.join(root, "tests/e2e/force-graph-observation.ts"));
const { linkCode } = await import(path.join(root, "tests/e2e/link-state.ts"));
const { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } = await import(path.join(root, "packages/explorer/src/client/persistence/local-storage.ts"));

const programs: Array<[name: string, page: string, held: string[]]> = [
  ["csharp", "/samples/rosetta/csharp/", ["src/"]],
  ["python", "/samples/rosetta/python/", ["."]],
  ["ruby", "/samples/rosetta/ruby/", ["."]],
  ["typescript", "/samples/rosetta/typescript/", ["src/"]]
];
const port = 4992;
const server = spawn(process.execPath, [require.resolve("http-server/bin/http-server"), "dist/explorer", "-a", "127.0.0.1", "-p", String(port), "-c-1", "-s"], { stdio: "ignore" });
await new Promise(resolve => setTimeout(resolve, 900));
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
mkdirSync(out, { recursive: true });
const rows: string[] = ["picture,joined pairs,mean distance,spread,longest over shortest,sizes,files"];
try {
  for (const [way, forceGraph] of [["now", {}], ["even", { coupling: 0 }]] as const) for (const [name, base, held] of programs) {
    const page = await (await browser.newContext({ viewport: { width: 900, height: 700 } })).newPage();
    await page.addInitScript("globalThis.__name = f => f");
    await observeGraph(page);
    await page.addInitScript(({ key, value }: { key: string; value: string }) => localStorage.setItem(key, value),
      { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { forceGraph } }) });
    await page.goto(`http://127.0.0.1:${port}${base}?s=${linkCode({ start: "room", held })}`);
    await page.waitForTimeout(1500);
    for (const label of ["Flow", "Whole", "Show connections"]) {
      const button = page.getByRole("button", { name: label, exact: true });
      if (await button.count() && await button.isVisible() && await button.getAttribute("aria-pressed") !== "true") await button.click();
      await page.waitForTimeout(300);
    }
    await page.waitForFunction(() => document.querySelector("#graph-svg")?.getAttribute("aria-busy") === "false", null, { timeout: 120_000 });
    await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
    await page.mouse.move(880, 300);
    await page.waitForTimeout(1800);
    const files = (await renderedNodes(page)).filter((node: { id: string }) => !node.id.includes(":"));
    const at = new Map<string, { world: { x: number; y: number; z: number } }>(files.map((node: { id: string }) => [node.id, node]));
    const far: number[] = (await renderedLinks(page)).filter((link: { source: string; target: string; visible: boolean }) => link.visible && at.has(link.source) && at.has(link.target))
      .map((link: { source: string; target: string }) => { const a = at.get(link.source)!.world, b = at.get(link.target)!.world; return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); });
    const mean = far.reduce((sum, each) => sum + each, 0) / far.length, spread = Math.sqrt(far.reduce((sum, each) => sum + (each - mean) ** 2, 0) / far.length) / mean;
    const sizes = new Set(files.map((node: { radius: number }) => node.radius.toFixed(2))).size;
    rows.push([`${way}-${name}`, far.length, mean.toFixed(0), spread.toFixed(2), (Math.max(...far) / Math.min(...far)).toFixed(1), sizes, files.length].join(","));
    await page.screenshot({ path: path.join(out, `${way}-${name}.png`) });
    await page.context().close();
  }
} finally {
  await browser.close();
  server.kill();
}
writeFileSync(path.join(out, "numbers.csv"), `${rows.join("\n")}\n`);
console.log(rows.join("\n"));
