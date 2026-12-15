/**
 * Offline Playwright recorder, 11-frame dense contact-sheet builder, and quantitative
 * oracle auditor for Track 3 (`dist/Transitions/Start.html`).
 *
 * Run strictly inside `scripts/browser-lane.mjs`:
 *   node scripts/browser-lane.mjs --label track3-round1 --max-seconds 240 -- npx tsx AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Probes/tandem-fold-trial/record.mts round1
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser, type Page } from "@playwright/test";

import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";

const REPO_ROOT = "/workspaces/Live-Documentation";
const DIST_DIR = path.join(REPO_ROOT, "dist/Transitions");
const START_HTML = path.join(DIST_DIR, "Start.html");
const FFMPEG = "/home/node/.cache/ms-playwright/ffmpeg-1011/ffmpeg-linux";

const ROUND = process.argv[2] ?? "round1";
const KEEPERS_DIR = process.argv.includes("--keepers")
  ? process.argv[process.argv.indexOf("--keepers") + 1]
  : "";
const KEEPERS_ONLY = process.argv.includes("--keepers-only");
const OUT_DIR = path.join(DIST_DIR, ROUND);
const FPS = 25;
const VIEWPORT = { width: 1366, height: 640 };

interface FrameEntry {
  jpeg: Buffer;
  caption: string;
}

class ExactWebmRecorder {
  private frames: Buffer[] = [];
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  get durationSec(): number {
    return this.frames.length / FPS;
  }

  async snap(count = 1): Promise<void> {
    const raw = await this.page.screenshot({ type: "jpeg", quality: 88 });
    for (let i = 0; i < count; i++) this.frames.push(raw);
  }

  async hold(seconds: number): Promise<void> {
    await this.snap(Math.max(1, Math.round(seconds * FPS)));
  }

  async sweep(tStart: number, tEnd: number, durationSec: number): Promise<void> {
    const steps = Math.max(2, Math.round(durationSec * FPS));
    for (let i = 0; i <= steps; i++) {
      const t = tStart + ((tEnd - tStart) * i) / steps;
      await this.page.evaluate((val) => {
        (window as unknown as { __trial: { setT: (v: number) => void } }).__trial.setT(val);
      }, t);
      await this.snap(1);
    }
  }

  async writeWebm(outPath: string): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const ff = spawn(FFMPEG, [
        "-y",
        "-f", "image2pipe",
        "-c:v", "mjpeg",
        "-framerate", String(FPS),
        "-i", "pipe:0",
        "-an",
        "-c:v", "libvpx",
        "-b:v", "4200k",
        "-deadline", "realtime",
        "-cpu-used", "4",
        "-threads", "2",
        "-pix_fmt", "yuv420p",
        outPath
      ], { stdio: ["pipe", "ignore", "pipe"] });
      let stderr = "";
      ff.stderr.on("data", c => { stderr += String(c); });
      ff.on("error", reject);
      ff.on("close", code => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited ${code}: ${stderr.slice(-500)}`));
      });
      (async () => {
        for (const f of this.frames) {
          if (!ff.stdin.write(f)) {
            await new Promise<void>(r => ff.stdin.once("drain", r));
          }
        }
        ff.stdin.end();
      })().catch(reject);
    });
  }
}

async function writeContactSheet(
  browser: Browser,
  frames: FrameEntry[],
  outJpegPath: string,
  title: string,
  cols = 4
): Promise<void> {
  const rows = Math.ceil(frames.length / cols);
  const tileW = 480;
  const tileH = Math.round((tileW * VIEWPORT.height) / VIEWPORT.width);
  const headerH = 24;
  const canvasW = cols * tileW;
  const canvasH = 44 + rows * (tileH + headerH);
  const sheetPage = await browser.newPage({ viewport: { width: canvasW, height: canvasH } });
  try {
    const items = frames.map((f) => ({
      src: `data:image/jpeg;base64,${f.jpeg.toString("base64")}`,
      caption: f.caption
    }));
    await sheetPage.setContent(`<!doctype html><html><body style="margin:0;background:#11141a;color:#eef2f7;font-family:system-ui,sans-serif;">
      <div style="height:44px;display:flex;align-items:center;padding:0 16px;font-size:15px;font-weight:700;background:#191e27;border-bottom:1px solid #2e3748;">${title}</div>
      <div style="display:grid;grid-template-columns:repeat(${cols},${tileW}px);">
        ${items.map(it => `<div style="border-right:1px solid #262e3d;border-bottom:1px solid #262e3d;">
          <div style="height:${headerH}px;line-height:${headerH}px;padding:0 8px;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:#171c25;">${it.caption}</div>
          <img src="${it.src}" style="display:block;width:${tileW}px;height:${tileH}px;object-fit:cover;"/>
        </div>`).join("")}
      </div>
    </body></html>`);
    await sheetPage.waitForTimeout(80);
    await sheetPage.screenshot({ path: outJpegPath, type: "jpeg", quality: 88, fullPage: true });
  } finally {
    await sheetPage.close();
  }
}

async function openTrialPage(browser: Browser): Promise<{ page: Page; errors: string[]; networkRequests: string[] }> {
  const page = await browser.newPage({ viewport: VIEWPORT });
  const errors: string[] = [];
  const networkRequests: string[] = [];
  page.on("pageerror", e => errors.push(`pageerror: ${String(e)}`));
  page.on("console", m => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
  page.on("request", req => {
    const url = req.url();
    if (!url.startsWith("file://") && !url.startsWith("data:")) {
      networkRequests.push(url);
    }
  });
  await page.goto(`file://${START_HTML}`);
  await page.waitForFunction(() => Boolean((window as unknown as { __trial?: unknown }).__trial));
  return { page, errors, networkRequests };
}

async function captureElevenFrameSheet(
  browser: Browser,
  page: Page,
  statePatch: Record<string, unknown>,
  outPath: string,
  title: string
): Promise<void> {
  const frames: FrameEntry[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    await page.evaluate(({ patch, val }) => {
      (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ ...patch, t: val });
    }, { patch: statePatch, val: t });
    const jpeg = await page.screenshot({ type: "jpeg", quality: 88 });
    frames.push({ jpeg, caption: `t = ${t.toFixed(1)} (${Math.round(t * 1400)} ms)` });
  }
  await writeContactSheet(browser, frames, outPath, title, 4);
}

interface FrameTelemetrySnap {
  contourVisibility: number;
  sdfLoopCount: number;
  contourAreaPx2: number;
  labelOverlapCount: number;
  maxPillAnchorDistPx: number;
  focalCenter: { x: number; y: number };
  landmarkCenters: Record<string, { x: number; y: number }>;
  maxEndpointErrorPx: number;
}

interface ScenesMeta {
  scenarios: Array<{
    id: string;
    cards2D: Array<{ w: number }>;
    dirs2D: Array<{ directory: string }>;
  }>;
}

async function auditMetrics(page: Page): Promise<Record<string, unknown>> {
  const scenesRaw = JSON.parse(fs.readFileSync(path.join(DIST_DIR, "scenes.json"), "utf8")) as ScenesMeta;
  const DURATION_MS = 1400;
  const GLANCE_MS = 250;
  const STEPS_60FPS = 84; // Exact 60 fps (`16.667 ms` per tick across `1400 ms` = `5.60 Glances`)
  const DT_MS = DURATION_MS / STEPS_60FPS;
  const results: Record<string, unknown> = {};

  for (const scenarioId of ["estate", "history"]) {
    const scMeta = scenesRaw.scenarios.find(s => s.id === scenarioId)!;
    const cardUnitPx = scMeta.cards2D.reduce((sum, c) => sum + c.w, 0) / Math.max(1, scMeta.cards2D.length);
    const leafDirCount = scMeta.dirs2D.filter(
      d => !scMeta.dirs2D.some(other => other.directory !== d.directory && other.directory.startsWith(`${d.directory}/`))
    ).length;

    const historyByVariant: Record<string, FrameTelemetrySnap[]> = { A: [], B: [], C: [], D: [] };
    const t0Start = performance.now();

    for (let i = 0; i <= STEPS_60FPS; i++) {
      const t = i / STEPS_60FPS;
      const telemetry = await page.evaluate(({ sid, val }) => {
        return (window as unknown as {
          __trial: {
            setState: (p: Record<string, unknown>) => Record<string, FrameTelemetrySnap>;
          };
        }).__trial.setState({ scenarioId: sid, theme: "dark", view: "grid", t: val });
      }, { sid: scenarioId, val: t });
      for (const v of ["A", "B", "C", "D"]) {
        historyByVariant[v].push(telemetry[v]);
      }
    }
    const elapsedMs = performance.now() - t0Start;

    const perVariant: Record<string, unknown> = {};
    for (const v of ["A", "B", "C", "D"]) {
      const frames = historyByVariant[v];
      let blackoutTicks = 0;
      let maxSdfLoops = 0;
      let prevActiveLoops = 0;
      let monotonicFission = true;
      const loopTransitions: string[] = [];
      let maxAlphaStep = 0;
      let maxAreaJumpPct = 0;
      let maxAreaJumpAtT = 0;
      let labelOverlapFrames = 0;
      let maxPillAnchorDistPx = 0;
      let peakFocalSpeedCPerG = 0;
      const peakLandmarkSpeedCPerG: Record<string, number> = {};

      for (let i = 0; i < frames.length; i++) {
        const f = frames[i];
        const t = i / STEPS_60FPS;
        if (f.contourVisibility < 0.05) blackoutTicks++;
        if (f.sdfLoopCount > maxSdfLoops) maxSdfLoops = f.sdfLoopCount;
        if (f.sdfLoopCount > 0) {
          if (f.sdfLoopCount !== prevActiveLoops) {
            loopTransitions.push(`${t.toFixed(2)}:${f.sdfLoopCount}`);
            if (prevActiveLoops > 0 && f.sdfLoopCount < prevActiveLoops) {
              monotonicFission = false;
            }
            prevActiveLoops = f.sdfLoopCount;
          }
          if (f.sdfLoopCount > leafDirCount) {
            monotonicFission = false;
          }
        }
        if (f.labelOverlapCount > 0) labelOverlapFrames++;
        if (f.maxPillAnchorDistPx > maxPillAnchorDistPx) maxPillAnchorDistPx = f.maxPillAnchorDistPx;

        if (i > 0) {
          const p = frames[i - 1];
          maxAlphaStep = Math.max(maxAlphaStep, Math.abs(f.contourVisibility - p.contourVisibility));
          if (f.contourAreaPx2 > 1500 && p.contourAreaPx2 > 1500) {
            const pct = (Math.abs(f.contourAreaPx2 - p.contourAreaPx2) / Math.max(f.contourAreaPx2, p.contourAreaPx2)) * 100;
            if (pct > maxAreaJumpPct) {
              maxAreaJumpPct = pct;
              maxAreaJumpAtT = t;
            }
          }
          const focalDx = Math.hypot(f.focalCenter.x - p.focalCenter.x, f.focalCenter.y - p.focalCenter.y);
          const focalCPerG = (focalDx / cardUnitPx) * (GLANCE_MS / DT_MS);
          if (focalCPerG > peakFocalSpeedCPerG) peakFocalSpeedCPerG = focalCPerG;

          for (const [lid, pos] of Object.entries(f.landmarkCenters)) {
            const prevPos = p.landmarkCenters[lid];
            if (!prevPos) continue;
            const d = Math.hypot(pos.x - prevPos.x, pos.y - prevPos.y);
            const cPerG = (d / cardUnitPx) * (GLANCE_MS / DT_MS);
            peakLandmarkSpeedCPerG[lid] = Math.max(peakLandmarkSpeedCPerG[lid] ?? 0, cPerG);
          }
        }
      }

      const blackoutMs = Math.round(blackoutTicks * DT_MS);
      perVariant[v] = {
        endpointErrorAtT0Px: frames[0].maxEndpointErrorPx,
        endpointErrorAtT1Px: frames[frames.length - 1].maxEndpointErrorPx,
        contourBlackoutMs: blackoutMs,
        contourBlackoutGlances: Number((blackoutMs / GLANCE_MS).toFixed(2)),
        maxSdfLoops,
        leafDirCount,
        monotonicFission: v === "B" || v === "D" ? monotonicFission && maxSdfLoops === leafDirCount : null,
        loopTransitions,
        maxSingleFrameAlphaStep: Number(maxAlphaStep.toFixed(4)),
        maxSingleFrameContourAreaJumpPct: Number(maxAreaJumpPct.toFixed(2)),
        maxSingleFrameContourAreaJumpAtT: Number(maxAreaJumpAtT.toFixed(3)),
        labelOverlapFrames,
        maxPillAnchorDistPx: Number(maxPillAnchorDistPx.toFixed(1)),
        peakFocalSpeedCardsPerGlance: Number(peakFocalSpeedCPerG.toFixed(2)),
        peakLandmarkSpeedCardsPerGlance: Object.fromEntries(
          Object.entries(peakLandmarkSpeedCPerG).map(([k, val]) => [k, Number(val.toFixed(2))])
        )
      };
    }

    const deciles = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0].map(t => {
      const idx = Math.round(t * STEPS_60FPS);
      return { t, B: historyByVariant.B[idx].sdfLoopCount, D: historyByVariant.D[idx].sdfLoopCount };
    });

    results[scenarioId] = {
      perceptualQuanta: {
        fps: 60,
        frameCount: STEPS_60FPS + 1,
        tickMs: Number(DT_MS.toFixed(2)),
        cardUnitPx: Number(cardUnitPx.toFixed(1)),
        glanceMs: GLANCE_MS,
        totalGlances: Number((DURATION_MS / GLANCE_MS).toFixed(2))
      },
      leafDirCount,
      maxEndpointErrorAtT0Px: Math.max(...["A", "B", "C", "D"].map(v => historyByVariant[v][0].maxEndpointErrorPx)),
      maxEndpointErrorAtT1Px: Math.max(...["A", "B", "C", "D"].map(v => historyByVariant[v][STEPS_60FPS].maxEndpointErrorPx)),
      sdfLoopsByDecile: deciles,
      avgFourQuadFrameMs: Math.round((elapsedMs / (STEPS_60FPS + 1)) * 100) / 100,
      variants: perVariant
    };
  }
  return results;
}

async function main(): Promise<void> {
  if (!fs.existsSync(START_HTML)) {
    throw new Error(`Missing ${START_HTML} — run build.mts first.`);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true, ...browserLaunchOptions() });
  const allErrors: string[] = [];
  const allNetwork: string[] = [];

  try {
    const { page, errors, networkRequests } = await openTrialPage(browser);

    if (KEEPERS_DIR) {
      fs.mkdirSync(KEEPERS_DIR, { recursive: true });
      const shots: Array<{ file: string; patch: Record<string, unknown> }> = [
        { file: "01-estate-2x2-dark-t046.jpg", patch: { scenarioId: "estate", theme: "dark", view: "grid", t: 0.46 } },
        { file: "02-estate-2x2-paper-t058.jpg", patch: { scenarioId: "estate", theme: "paper", view: "grid", t: 0.58 } },
        { file: "03-estate-focus-D-paper-t068.jpg", patch: { scenarioId: "estate", theme: "paper", view: "D", t: 0.68 } },
        { file: "04-estate-focus-D-paper-t100.jpg", patch: { scenarioId: "estate", theme: "paper", view: "D", t: 1.0 } },
        { file: "05-history-2x2-dark-t053.jpg", patch: { scenarioId: "history", theme: "dark", view: "grid", t: 0.53 } },
        { file: "06-history-focus-D-dark-t100.jpg", patch: { scenarioId: "history", theme: "dark", view: "D", t: 1.0 } }
      ];
      for (const s of shots) {
        await page.evaluate((p) => {
          (window as unknown as { __trial: { setState: (x: Record<string, unknown>) => void } }).__trial.setState(p);
        }, s.patch);
        await page.screenshot({ path: path.join(KEEPERS_DIR, s.file), type: "jpeg", quality: 90 });
      }
      if (KEEPERS_ONLY) {
        await page.close();
        console.log(`Saved ${shots.length} keeper JPEGs into ${KEEPERS_DIR}`);
        return;
      }
    }

    // 1. Quantitative oracle audit (0.00 px endpoints, blackout ms, SDF fission loop counts, frame timing)
    const metrics = await auditMetrics(page);

    // 2. 11-frame dense contact sheets (`t = 0.0..1.0` step `0.1`)
    await captureElevenFrameSheet(
      browser,
      page,
      { scenarioId: "estate", theme: "dark", view: "grid" },
      path.join(OUT_DIR, "sheet-estate-2x2-dark.jpg"),
      "Estate (Twin PaymentsControllers) · 2×2 Dark · t = 0.0 → 1.0"
    );
    await captureElevenFrameSheet(
      browser,
      page,
      { scenarioId: "estate", theme: "paper", view: "grid" },
      path.join(OUT_DIR, "sheet-estate-2x2-paper.jpg"),
      "Estate (Twin PaymentsControllers) · 2×2 Paper · t = 0.0 → 1.0"
    );
    await captureElevenFrameSheet(
      browser,
      page,
      { scenarioId: "estate", theme: "paper", view: "D" },
      path.join(OUT_DIR, "sheet-estate-focus-D-paper.jpg"),
      "Estate (Twin PaymentsControllers) · Focus D (Hybrid) Paper · t = 0.0 → 1.0"
    );
    await captureElevenFrameSheet(
      browser,
      page,
      { scenarioId: "history", theme: "dark", view: "grid" },
      path.join(OUT_DIR, "sheet-history-2x2-dark.jpg"),
      "Live-Documentation (History Store, 9 files / 4 folders) · 2×2 Dark · t = 0.0 → 1.0"
    );
    await captureElevenFrameSheet(
      browser,
      page,
      { scenarioId: "history", theme: "dark", view: "D" },
      path.join(OUT_DIR, "sheet-history-focus-D-dark.jpg"),
      "Live-Documentation (History Store, 9 files / 4 folders) · Focus D (Hybrid) Dark · t = 0.0 → 1.0"
    );

    // 3. WebM 1: Estate Dark — 2×2 (1× Fission & Fusion + 0.25× Fission) + Full-Viewport Focus B & D (0.25×)
    const rec1 = new ExactWebmRecorder(page);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ scenarioId: "estate", theme: "dark", view: "grid", direction: "3d-to-2d", speed: 1, t: 0 }));
    await rec1.hold(0.8);
    await rec1.sweep(0, 1, 1.4); // 1x Fission
    await rec1.hold(0.8);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ direction: "2d-to-3d" }));
    await rec1.sweep(1, 0, 1.4); // 1x Fusion
    await rec1.hold(0.7);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ direction: "3d-to-2d", speed: 0.25 }));
    await rec1.sweep(0, 1, 4.2); // Slowed 2x2 Fission
    await rec1.hold(0.7);
    // Full-viewport Focus B & D (Historian ZING #1: large unobstructed view!)
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ view: "B", t: 0 }));
    await rec1.hold(0.5);
    await rec1.sweep(0, 1, 3.6);
    await rec1.hold(0.6);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ view: "D", t: 0 }));
    await rec1.hold(0.5);
    await rec1.sweep(0, 1, 3.6);
    await rec1.hold(0.9);
    await rec1.writeWebm(path.join(OUT_DIR, "estate-dark-2x2-and-focus.webm"));

    // 4. WebM 2: Estate Paper — 2×2 (1× Fission & Fusion + 0.25× Fission) + Full-Viewport Focus C & D
    const rec2 = new ExactWebmRecorder(page);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ scenarioId: "estate", theme: "paper", view: "grid", direction: "3d-to-2d", speed: 1, t: 0 }));
    await rec2.hold(0.8);
    await rec2.sweep(0, 1, 1.4); // 1x Paper Fission
    await rec2.hold(0.8);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ direction: "2d-to-3d" }));
    await rec2.sweep(1, 0, 1.4); // 1x Paper Fusion
    await rec2.hold(0.7);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ direction: "3d-to-2d", speed: 0.25 }));
    await rec2.sweep(0, 1, 4.2); // Slowed Paper 2x2 Fission
    await rec2.hold(0.7);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ view: "C", t: 0 }));
    await rec2.hold(0.5);
    await rec2.sweep(0, 1, 3.2);
    await rec2.hold(0.6);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ view: "D", t: 0 }));
    await rec2.hold(0.5);
    await rec2.sweep(0, 1, 3.6);
    await rec2.hold(0.9);
    await rec2.writeWebm(path.join(OUT_DIR, "estate-paper-2x2-and-focus.webm"));

    // 5. WebM 3: Live-Documentation History Store (9 files / 4 folders) — 2×2 Dark (1× + slowed) + Focus D (Dark & Paper)
    const rec3 = new ExactWebmRecorder(page);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ scenarioId: "history", theme: "dark", view: "grid", direction: "3d-to-2d", speed: 1, t: 0 }));
    await rec3.hold(0.8);
    await rec3.sweep(0, 1, 1.4); // 1x Fission
    await rec3.hold(0.8);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ direction: "2d-to-3d" }));
    await rec3.sweep(1, 0, 1.4); // 1x Fusion
    await rec3.hold(0.6);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ direction: "3d-to-2d", speed: 0.25 }));
    await rec3.sweep(0, 1, 4.2); // Slowed 2x2 Fission
    await rec3.hold(0.7);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ view: "D", t: 0 }));
    await rec3.hold(0.5);
    await rec3.sweep(0, 1, 3.6);
    await rec3.hold(0.7);
    await page.evaluate(() => (window as unknown as { __trial: { setState: (p: Record<string, unknown>) => void } }).__trial.setState({ theme: "paper", view: "D", t: 0 }));
    await rec3.hold(0.5);
    await rec3.sweep(0, 1, 3.6);
    await rec3.hold(0.9);
    await rec3.writeWebm(path.join(OUT_DIR, "history-multi-folder-dark-and-paper.webm"));

    allErrors.push(...errors);
    allNetwork.push(...networkRequests);
    await page.close();

    const summary = {
      round: ROUND,
      viewport: VIEWPORT,
      fps: FPS,
      errors: allErrors,
      externalNetworkRequests: allNetwork,
      durationsSec: {
        estateDark: Number(rec1.durationSec.toFixed(2)),
        estatePaper: Number(rec2.durationSec.toFixed(2)),
        history: Number(rec3.durationSec.toFixed(2))
      },
      metrics
    };
    fs.writeFileSync(path.join(OUT_DIR, "metrics.json"), JSON.stringify(summary, null, 2), "utf8");

    const readme = `# Track 3 · Tandem 3D Flow ↔ 2D Isolate Motion Trial (${ROUND})

Open [../Start.html](../Start.html) directly offline to scrub \`t ∈ [0, 1]\` interactively.

## Walkthrough Videos (25 fps VP8 WebM, \`1366×640\`)

- [estate-dark-2x2-and-focus.webm](./estate-dark-2x2-and-focus.webm) (${summary.durationsSec.estateDark}s) — Estate Twin \`PaymentsController.cs\` in Dark: \`2×2\` Fission & Fusion at \`1×\`, slowed \`2×2\` Fission, plus full-viewport Focus \`B · Fission\` & \`D · Hybrid\`.
- [estate-paper-2x2-and-focus.webm](./estate-paper-2x2-and-focus.webm) (${summary.durationsSec.estatePaper}s) — Estate Twin \`PaymentsController.cs\` in \`Paper\`: \`2×2\` Fission & Fusion at \`1×\`, slowed \`2×2\`, plus full-viewport Focus \`C · Soft wash\` & \`D · Hybrid\`.
- [history-multi-folder-dark-and-paper.webm](./history-multi-folder-dark-and-paper.webm) (${summary.durationsSec.history}s) — Live-Documentation \`textStore.ts\` (9 files across 4 multi-file folders): \`2×2\` Dark (\`1×\` + slowed) plus full-viewport Focus \`D · Hybrid\` in Dark & \`Paper\`.

## 11-Frame Dense Contact Sheets (\`t = 0.0 .. 1.0\`, step \`0.1\`)

### Estate · \`2×2\` Dark
![](sheet-estate-2x2-dark.jpg)

### Estate · \`2×2\` Paper
![](sheet-estate-2x2-paper.jpg)

### Estate · Focus \`D · Hybrid\` Paper
![](sheet-estate-focus-D-paper.jpg)

### Live-Documentation \`history/\` · \`2×2\` Dark
![](sheet-history-2x2-dark.jpg)

### Live-Documentation \`history/\` · Focus \`D · Hybrid\` Dark
![](sheet-history-focus-D-dark.jpg)
`;
    fs.writeFileSync(path.join(OUT_DIR, "README.md"), readme, "utf8");
    console.log(JSON.stringify(summary, null, 2));
    if (allErrors.length > 0 || allNetwork.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

void main();
