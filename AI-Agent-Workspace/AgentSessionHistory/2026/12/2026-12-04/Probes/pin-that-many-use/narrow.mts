/**
 * Scratch: makes the hub's program (as hub-pins.spec.ts makes it, the folder names given), builds it with the checkout
 * given, and in a browser pins the hub, presses src/app's count, then Fit, then one press out, screenshotting each and
 * listing every count outside its box or over a name.
 *   REPO=<checkout> npx tsx narrow.mts --names short|long --out <prefix>
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = process.env.REPO!;
const { chromium } = await import(pathToFileURL(path.join(REPO, "node_modules/@playwright/test/index.mjs")).href);
const { browserLaunchOptions } = await import(pathToFileURL(path.join(REPO, "tests/e2e/browser-launch.ts")).href);
const { compressSnapshot, DEFAULT_SNAPSHOT } = await import(pathToFileURL(path.join(REPO, "packages/explorer/src/client/persistence/compressed-url-state.ts")).href);
const { addPin, EMPTY_PIN_SET } = await import(pathToFileURL(path.join(REPO, "packages/explorer/src/client/views/pin-state.ts")).href);
const argv = process.argv.slice(2);
const arg = (name: string): string => argv[argv.indexOf(`--${name}`) + 1];
const names = arg("names") === "long" ? Array.from({ length: 10 }, (_, i) => `feature${i}-reconciliation-of-settlements`)
  : ["Entities", "Services", "Utilities", "Security", "Framework", "Providers", "Modules", "Lists", "Data", "Common"];
const out = arg("out");
const site = arg("site");
if (!fs.existsSync(path.join(site, "index.html"))) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "narrow-"));
  const write = (relative: string, text: string): void => { fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true }); fs.writeFileSync(path.join(root, relative), text); };
  write("tsconfig.json", JSON.stringify({ compilerOptions: { target: "es2022", module: "esnext", moduleResolution: "bundler", strict: true } }));
  const lib = ["part0", "part1", "part2", "part3"];
  for (const part of lib) write(`src/lib/${part}.ts`, `export function ${part}(): number { return ${part.length}; }\n`);
  write("src/core/hub.ts", `${lib.map(part => `import { ${part} } from "../lib/${part}";`).join("\n")}\n\nexport function hub(): number {\n  return ${lib.map(part => `${part}()`).join(" + ")};\n}\n`);
  const user = (relative: string, toHub: string, name: string): void => write(relative, `import { hub } from "${toHub}";\n\nexport function ${name}(): number {\n  return hub();\n}\n`);
  for (let at = 0; at < 120; at += 1) user(`src/core/near${at}.ts`, "./hub", `near${at}`);
  for (let at = 0; at < 100; at += 1) user(`src/app/${names[at % 10]}/use${at}.ts`, "../../core/hub", `use${at}`);
  for (let at = 0; at < 80; at += 1) user(`tools/tool${at}.ts`, "../src/core/hub", `tool${at}`);
  execFileSync(process.execPath, [path.join("node_modules", "tsx", "dist", "cli.mjs"), "--tsconfig", "./tsconfig.base.json", "scripts/live-docs/visualize-sample.ts", "--program", root, "--output", site], { cwd: REPO, stdio: "ignore" });
  fs.rmSync(root, { recursive: true, force: true });
  if (argv.includes("--build-only")) process.exit(0);
}
const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const server = http.createServer((request, response) => {
  const url = new URL(request.url!, "http://127.0.0.1");
  const local = path.join(site, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
  if (!local.startsWith(site) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) { response.writeHead(404); response.end(); return; }
  response.writeHead(200, { "content-type": types[path.extname(local)] ?? "application/octet-stream" });
  fs.createReadStream(local).pipe(response);
});
await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
const browser = await chromium.launch({ ...browserLaunchOptions(process.env), headless: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage();
page.setDefaultTimeout(60_000);
await page.addInitScript("window.__name = (f) => f;");
const settled = async (): Promise<void> => {
  await page.waitForFunction(() => {
    const map = document.querySelector<HTMLElement>("#map-container"), root = map?.querySelector<HTMLElement>(".local-placed");
    return !!map && !!root && map.dataset.camera !== "moving" && !map.classList.contains("local-look-fading") && root.dataset.moving !== "true" && root.dataset.searchStatus !== "running";
  }, undefined, { timeout: 60_000 }).catch(() => console.log("not settled"));
  await page.waitForTimeout(500);
};
const faults = () => page.evaluate(() => {
  const found: string[] = [];
  const shown = (e: Element): boolean => e instanceof HTMLElement && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
  const meets = (a: DOMRect, b: DOMRect): boolean => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const counts = [...document.querySelectorAll<HTMLElement>("#map-container .local-directory-joined .local-disclosure")].filter(shown);
  const names = [...document.querySelectorAll<HTMLElement>("#map-container .local-directory-closed__held, #map-container .local-directory-closed__text, #map-container .local-directory-leaf")].filter(shown);
  for (const count of counts) {
    const r = count.getBoundingClientRect(), box = count.closest<HTMLElement>(".local-directory-closed"), owner = count.closest<HTMLElement>("[data-directory]");
    const what = `${count.textContent} of ${owner?.dataset.directory}`;
    if (box) { const b = box.getBoundingClientRect(); if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) found.push(`${what} outside its box`); }
    for (const name of names) if (name.closest("[data-directory]") !== owner && meets(r, name.getBoundingClientRect())) found.push(`${what} over ${name.closest<HTMLElement>("[data-directory]")?.dataset.directory}`);
  }
  return { look: document.querySelector<HTMLElement>("#map-container")!.dataset.look, counts: counts.length, found };
});
const snapshot = { ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: "src/core/hub.ts", pinSet: addPin(EMPTY_PIN_SET, "src/core/hub.ts", "*") };
await page.goto(`${base}/?s=${compressSnapshot(snapshot)}`);
await page.locator('#map-container .node-card[data-id="src/core/hub.ts"]').waitFor();
await settled();
await page.locator('#map-container .local-directory-closed[data-directory="src/app"] button.local-directory-joined__users').click();
await settled();
await page.screenshot({ path: `${out}-pressed.jpg`, type: "jpeg", quality: 90 });
console.log("pressed", JSON.stringify(await faults()));
await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
await settled();
await page.screenshot({ path: `${out}-fit.jpg`, type: "jpeg", quality: 90 });
console.log("fit", JSON.stringify(await faults()));
await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
await settled();
await page.screenshot({ path: `${out}-out.jpg`, type: "jpeg", quality: 90 });
console.log("out", JSON.stringify(await faults()));
await browser.close();
server.close();
