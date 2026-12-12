/** Compare the same 3D Flow group under three settling rules, then nudge Tether by one keyboard step. */
const fs = require("node:fs");
const { resolve, join } = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const [action, output, which] = process.argv.slice(2);
const variants = ["stiff", "ordinary", "group"];
const rosetta = "tests/integration/programs/rosetta-manifest.json";
const engine = "packages/engine/src/live-docs/graph.ts";
const client = resolve("packages/explorer/src/client");

async function build() {
  if (process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error("Build before taking the lane");
  const { withExplorerAssets, bundleLayoutWorkerScript } = require(resolve("packages/explorer/src/shared/buildAssets.ts"));
  const source = "dist/explorer";
  const hash = createHash("sha256").update(fs.readFileSync(source + "/explorer-data.json")).digest("hex");
  console.log({ hash });
  const original = "changingExtent ? null : filterStayingIds, { steps }";
  // Ordinary folder opening later changed both files and removed the experimental hold option.
  const measured = name => execFileSync("git", ["show", "3c1d3492b:packages/explorer/src/client/views/" + name], {encoding:"utf8"});
  const layout = measured("forceGraphLayout.ts");
  const view = measured("forceGraphView.ts");
  if (view.split(original).length !== 2) throw Error("Expected one change of group to compare");
  await withExplorerAssets(async ({ outDir }) => {
    for (const variant of variants) {
      const site = join(output, variant);
      fs.mkdirSync(site, {recursive: true});
      for (const file of ["index.html", "explorer-data.json", "explorer-history.fpk"]) {
        if (fs.existsSync(source + "/" + file)) fs.copyFileSync(source + "/" + file, join(site, file));
      }
      fs.cpSync(outDir, join(site, "static"), {recursive: true});
      const change = variant === "group" ? original : variant === "stiff" ? "filterStayingIds, { steps }"
        : "filterStayingIds, { steps, stayingTether: 0.02 }";
      await require("esbuild").build({
        entryPoints: [client + "/index.ts"], outfile: join(site, "static/index.js"),
        bundle: true, target: "es2022", minify: true, format: "iife", sourcemap: true,
        define: { LAYOUT_WORKER_SCRIPT: JSON.stringify(await bundleLayoutWorkerScript()) },
        plugins: [{name: "tether", setup(api) {
          api.onLoad({filter: /forceGraphLayout\.ts$/}, () => ({loader: "ts", contents: layout}));
          api.onLoad({filter: /forceGraphView\.ts$/}, () => ({loader: "ts", contents: view.replace(original, change)}));
        }}]
      });
    }
  });
}

async function visit(browser, url, variant, file) {
  const { observeGraph, renderedNodes, renderedLinks } = require(resolve("tests/e2e/force-graph-observation.ts"));
  const { compressSnapshot, DEFAULT_SNAPSHOT } = require(client + "/persistence/compressed-url-state.ts");
  const page = await browser.newPage({viewport: {width: 1440, height: 900}});
  page.setDefaultTimeout(90000);
  await page.addInitScript("globalThis.__name = v=>v");
  await observeGraph(page);
  const code = compressSnapshot({...DEFAULT_SNAPSHOT, view: "map", perspective: "3d", spatialLayout: "flow", selectedNodeId: file});
  await page.goto(url + variant + "/?s=" + code);
  async function rest() {
    await page.waitForSelector('#graph-svg[aria-busy="false"]');
    await page.waitForTimeout(1050);
    return (await renderedNodes(page)).filter(n => n.opacity > 0 && n.screenRadius > 0);
  }
  const start = await rest();
  const t = Date.now();
  await page.getByRole("button", {name: "Connected group", exact: true}).click();
  const before = await rest();
  const ms = Date.now() - t;
  const links = (await renderedLinks(page)).length;
  await page.getByText("Tuning", {exact: true}).click();
  const slider = page.locator("#tuning-force-tether");
  await slider.focus();
  const from = await slider.inputValue();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(250);
  const to = await slider.inputValue();
  if (+to <= +from) throw Error("Tether did not increase");
  const after = await rest();
  const nodes = new Map(after.map(n => [n.id, n]));
  if (before.length !== nodes.size || before.some(n => !nodes.has(n.id))) throw Error("Nudge changed membership");
  const distances = before.map(n => Math.hypot(nodes.get(n.id).x - n.x, nodes.get(n.id).y - n.y)).sort((a, b) => a - b);
  const c = await page.locator("#graph-svg canvas").boundingBox();
  const outside = after.filter(n => n.x < c.x || n.x > c.x + c.width || n.y < c.y || n.y > c.y + c.height).length;
  const round = n => Math.round(n * 100) / 100;
  console.log(JSON.stringify({file, variant, from, to, start: start.length, open: before.length, links, outside,
    ms, median: round((distances[Math.floor((distances.length - 1) / 2)] + distances[Math.floor(distances.length / 2)]) / 2),
    max: round(distances.at(-1))}));
  await page.close();
}

async function nudge() {
  if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error("Run through browser-lane.mjs");
  const { browserLaunchOptions } = require(resolve("tests/e2e/browser-launch.ts"));
  const server = require("http-server").createServer({root: output, cache: -1});
  await new Promise(done => server.listen(0, "127.0.0.1", done));
  const base = "http://127.0.0.1:" + server.server.address().port + "/";
  const browser = await require("playwright").chromium.launch(browserLaunchOptions());
  try {
    for (const file of which === "engine" ? [engine] : [rosetta]) {
      for (const variant of variants) await visit(browser, base, variant, file);
    }
  } finally { await browser.close(); server.close(); }
}
if (!output || !["build", "nudge"].includes(action)) throw Error("Use build or nudge followed by scratch directory");
(action === "build" ? build() : nudge()).catch(error => { console.error(error); process.exitCode = 1; });
