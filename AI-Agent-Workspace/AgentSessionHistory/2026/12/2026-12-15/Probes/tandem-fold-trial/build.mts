/**
 * Bundles `app.ts` + `choreography.ts` + captured `dist/Transitions/scenes.json` into a single
 * 100% offline, CSP-safe `dist/Transitions/Start.html` with zero external requests.
 *
 * Run:
 *   npx tsx AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Probes/tandem-fold-trial/build.mts
 */
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const REPO_ROOT = "/workspaces/Live-Documentation";
const PROBE_DIR = path.join(REPO_ROOT, "AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Probes/tandem-fold-trial");
const OUT_DIR = path.join(REPO_ROOT, "dist/Transitions");
const SCENES_PATH = path.join(OUT_DIR, "scenes.json");

async function main(): Promise<void> {
  if (!fs.existsSync(SCENES_PATH)) {
    throw new Error(`Missing ${SCENES_PATH} — run capture.mts via scripts/browser-lane.mjs first.`);
  }
  const scenesJson = fs.readFileSync(SCENES_PATH, "utf8");
  const bundled = await build({
    entryPoints: [path.join(PROBE_DIR, "app.ts")],
    bundle: true,
    write: false,
    format: "iife",
    target: ["es2022"],
    minify: false,
    define: {
      __TRIAL_DATA__: scenesJson
    }
  });
  const jsCode = bundled.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:;" />
<title>Live Documentation · Tandem 3D Flow ↔ 2D Isolate Motion Trial</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: var(--ground-page, #18181a);
    color: var(--text-normal, #e4e4e4);
  }
  #trial-root {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    background: var(--ground-page);
    color: var(--text-normal);
  }
  .trial-bar {
    flex: 0 0 40px;
    height: 40px;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 12px;
    background: var(--ground-deep);
    border-bottom: 1px solid var(--line-border);
    font-size: 12px;
    user-select: none;
    overflow-x: auto;
    white-space: nowrap;
  }
  .bar-group {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding-left: 8px;
    border-left: 1px solid var(--line-border);
  }
  .bar-group:first-child {
    padding-left: 0;
    border-left: 0;
  }
  .bar-btn {
    appearance: none;
    border: 1px solid transparent;
    border-radius: 4px;
    background: transparent;
    color: var(--text-normal);
    font: inherit;
    font-size: 12px;
    line-height: 1;
    padding: 5px 8px;
    cursor: pointer;
  }
  .bar-btn:hover {
    border-color: var(--line-border);
  }
  .bar-btn[aria-pressed="true"] {
    border-color: var(--state-selected);
    color: var(--text-strong);
    background: color-mix(in srgb, var(--state-selected) 14%, transparent);
    font-weight: 600;
  }
  .bar-btn:focus-visible, .bar-scrub:focus-visible {
    outline: 2px solid var(--state-selected);
    outline-offset: 1px;
  }
  .scrub-wrap {
    flex: 1 1 180px;
    min-width: 150px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding-left: 8px;
    border-left: 1px solid var(--line-border);
  }
  .scrub-end {
    font-size: 11px;
    color: var(--text-muted);
    font-weight: 500;
  }
  .bar-scrub {
    flex: 1 1 auto;
    accent-color: var(--role-offers);
    cursor: pointer;
    margin: 0;
  }
  .t-readout {
    min-width: 54px;
    text-align: right;
    font-variant-numeric: tabular-nums;
    font-size: 11.5px;
    color: var(--text-strong);
    font-weight: 600;
  }
  #trial-stage {
    flex: 1 1 auto;
    min-height: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
    gap: 1px;
    background: var(--line-border);
  }
  #trial-stage[data-view="A"],
  #trial-stage[data-view="B"],
  #trial-stage[data-view="C"],
  #trial-stage[data-view="D"] {
    grid-template-columns: 1fr;
    grid-template-rows: 1fr;
  }
  .quad-cell {
    position: relative;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    background: var(--ground-surface);
  }
  .quad-cell[hidden] {
    display: none;
  }
  .quad-canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .quad-badge {
    position: absolute;
    top: 8px;
    left: 10px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 8px;
    border-radius: 4px;
    border: 1px solid var(--line-border);
    background: color-mix(in srgb, var(--ground-deep) 88%, transparent);
    font-size: 11.5px;
    font-weight: 600;
    color: var(--text-strong);
    pointer-events: none;
  }
  .quad-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    border: 1.4px solid var(--role-offers);
    background: transparent;
    flex: none;
  }
  .quad-dot[data-active="true"] {
    background: var(--role-offers);
  }
</style>
</head>
<body>
<div id="trial-root" data-theme="dark">
  <header class="trial-bar" role="toolbar" aria-label="Transition trial controls">
    <div class="bar-group" role="group" aria-label="Scenario">
      <button type="button" class="bar-btn" data-scenario="estate" aria-pressed="true">Estate</button>
      <button type="button" class="bar-btn" data-scenario="history" aria-pressed="false">History</button>
    </div>
    <div class="bar-group" role="group" aria-label="Direction">
      <button type="button" class="bar-btn" data-direction="3d-to-2d" aria-pressed="true">3D → 2D</button>
      <button type="button" class="bar-btn" data-direction="2d-to-3d" aria-pressed="false">2D → 3D</button>
      <button type="button" class="bar-btn" data-direction="ping-pong" aria-pressed="false">Ping-Pong</button>
    </div>
    <div class="bar-group" role="group" aria-label="Theme">
      <button type="button" class="bar-btn" data-theme-pick="dark" aria-pressed="true">Dark</button>
      <button type="button" class="bar-btn" data-theme-pick="paper" aria-pressed="false">Paper</button>
    </div>
    <div class="bar-group" role="group" aria-label="View">
      <button type="button" class="bar-btn" data-view-pick="grid" aria-pressed="true">2×2</button>
      <button type="button" class="bar-btn" data-view-pick="A" aria-pressed="false">A</button>
      <button type="button" class="bar-btn" data-view-pick="B" aria-pressed="false">B</button>
      <button type="button" class="bar-btn" data-view-pick="C" aria-pressed="false">C</button>
      <button type="button" class="bar-btn" data-view-pick="D" aria-pressed="false">D</button>
    </div>
    <div class="bar-group" role="group" aria-label="Speed">
      <button type="button" class="bar-btn" data-speed="1" aria-pressed="true">1×</button>
      <button type="button" class="bar-btn" data-speed="0.25" aria-pressed="false">0.25×</button>
    </div>
    <div class="bar-group" role="group" aria-label="Playback">
      <button type="button" class="bar-btn" id="btn-play" aria-pressed="false">Play</button>
    </div>
    <div class="scrub-wrap">
      <span class="scrub-end">Flow Tunnel</span>
      <input id="trial-scrubber" class="bar-scrub" type="range" min="0" max="1000" value="0" aria-label="Transition progress from 3D Flow Tunnel to 2D Directory Contour" />
      <span class="scrub-end">Directory Contour</span>
      <span id="trial-t-readout" class="t-readout">t = 0.00</span>
    </div>
  </header>
  <main id="trial-stage" data-view="grid"></main>
</div>
<script>${jsCode}</script>
</body>
</html>
`;
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const outHtml = path.join(OUT_DIR, "Start.html");
  fs.writeFileSync(outHtml, html, "utf8");
  console.log(`Wrote ${outHtml} (${(Buffer.byteLength(html, "utf8") / 1024).toFixed(1)} KB, 100% offline CSP-safe)`);
}

void main();
