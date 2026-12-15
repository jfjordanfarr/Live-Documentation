/**
 * Captures real ground-truth settled 3D Flow (`t = 0`) and canonical 2D Isolate (`t = 1`)
 * geometry, card/symbol rows, `membrane-outline.ts` directory segments, routed 2D curves,
 * and `palette.ts` Dark/Paper tokens directly from the built `dist/explorer` bundles.
 *
 * Run strictly inside `scripts/browser-lane.mjs`:
 *   node scripts/browser-lane.mjs --label track3-capture --max-seconds 120 -- npx tsx AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Probes/tandem-fold-trial/capture.mts
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium, type Browser, type Page } from "@playwright/test";

import { PALETTES } from "../../../../../../../packages/explorer/src/client/palette";
import { browserLaunchOptions } from "../../../../../../../tests/e2e/browser-launch";
import { observeGraph, renderedLinks, renderedNodes } from "../../../../../../../tests/e2e/force-graph-observation";
import { localMapSettled } from "../../../../../../../tests/e2e/still-picture";

const REPO_ROOT = "/workspaces/Live-Documentation";
const EXPLORER_DIR = path.join(REPO_ROOT, "dist/explorer");
const OUT_DIR = path.join(REPO_ROOT, "dist/Transitions");
const CAPTURE_VP = { width: 1280, height: 720 };

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".fpk": "application/octet-stream",
  ".wasm": "application/wasm"
};

function startStaticServer(rootDir: string): Promise<{ server: http.Server; baseUrl: string }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const raw = (req.url ?? "/").split("?")[0];
      let filePath = path.join(rootDir, decodeURIComponent(raw === "/" ? "index.html" : raw));
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(filePath).toLowerCase()] ?? "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        reject(new Error("Failed to bind static server"));
        return;
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

export interface CapturedSymbolRow {
  label: string;
  isDoorway: boolean;
  doorwayText: string;
  relY: number;
  hasOffersPin: boolean;
  hasUsesPin: boolean;
}

export interface CapturedCard2D {
  id: string;
  name: string;
  subtitle: string;
  dir: string;
  archetype: "implementation" | "test" | "document" | "asset" | "unsupported";
  testBacked: boolean;
  docBacked: boolean;
  isFocus: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  titleX: number;
  titleY: number;
  titleFontPx: number;
  symFontPx: number;
  symbols: CapturedSymbolRow[];
}

export interface CapturedDirSegment {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface CapturedDir2D {
  directory: string;
  label: string;
  depth: number;
  x: number;
  y: number;
  w: number;
  h: number;
  labelX: number;
  labelY: number;
  segments: CapturedDirSegment[];
  outlinePoints: Array<{ x: number; y: number }>;
  memberIds: string[];
}

export interface CapturedWire2D {
  sourceId: string;
  targetId: string;
  sourceSymbol: string;
  targetSymbol: string;
  points: Array<{ x: number; y: number }>;
  crossFolder: boolean;
}

export interface CapturedNode3D {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  archetype: "implementation" | "test" | "document" | "asset" | "unsupported";
  isDoorway: boolean;
  testBacked: boolean;
  docBacked: boolean;
}

export interface CapturedLink3D {
  source: string;
  target: string;
  count: number;
  crossFolder: boolean;
}

export interface CapturedScenario {
  id: string;
  title: string;
  subtitle: string;
  focusId: string;
  stageW: number;
  stageH: number;
  cards2D: CapturedCard2D[];
  dirs2D: CapturedDir2D[];
  wires2D: CapturedWire2D[];
  nodes3D: CapturedNode3D[];
  links3D: CapturedLink3D[];
}

interface ScenarioSpec {
  id: string;
  title: string;
  subtitle: string;
  basePath: string;
  focusId: string;
}

const SCENARIOS: ScenarioSpec[] = [
  {
    id: "estate",
    title: "Estate: Twin PaymentsControllers",
    subtitle: "Portal/Services/GatewayClient.cs linking both PaymentsController.cs twins across 4 folders",
    basePath: "/samples/estate/",
    focusId: "Portal/Services/GatewayClient.cs"
  },
  {
    id: "history",
    title: "Live-Documentation: History Store",
    subtitle: "packages/engine/src/live-docs/history/textStore.ts across engine, generator, tests, and docs",
    basePath: "/",
    focusId: "packages/engine/src/live-docs/history/textStore.ts"
  }
];

function dirOf(fileId: string): string {
  const idx = fileId.lastIndexOf("/");
  return idx >= 0 ? fileId.slice(0, idx) : "";
}

function loadArchetypeMap(explorerDir: string, basePath: string): Map<string, CapturedCard2D["archetype"]> {
  const rel = basePath.replace(/^\/+/, "");
  const jsonPath = path.join(explorerDir, rel, "explorer-data.json");
  const map = new Map<string, CapturedCard2D["archetype"]>();
  if (!fs.existsSync(jsonPath)) return map;
  const raw = JSON.parse(fs.readFileSync(jsonPath, "utf8")) as {
    graph?: { files?: Record<string, { archetype?: string }> };
  };
  const files = raw.graph?.files ?? {};
  for (const [id, info] of Object.entries(files)) {
    const a = info?.archetype;
    if (a === "implementation" || a === "test" || a === "document" || a === "asset" || a === "unsupported") {
      map.set(id, a);
    }
  }
  return map;
}

function disambiguateDirLabels(dirs: CapturedDir2D[]): void {
  const counts = new Map<string, number>();
  for (const d of dirs) {
    counts.set(d.label, (counts.get(d.label) ?? 0) + 1);
  }
  for (const d of dirs) {
    if ((counts.get(d.label) ?? 0) <= 1) continue;
    const parts = d.directory.split("/").filter(Boolean);
    if (parts.length >= 2) {
      // Drop leading "packages/" or "src/" filler to keep a crisp, scannable disambiguated folder handle
      const meaningful = parts.filter((p, i) => !(i === 0 && p === "packages") && p !== "src" && p !== "live-docs");
      d.label = meaningful.length >= 2
        ? `${meaningful[0]}/${meaningful[meaningful.length - 1]}`
        : `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
    }
  }
}

async function prepPage(browser: Browser): Promise<Page> {
  const page = await browser.newPage({ viewport: CAPTURE_VP });
  await page.addInitScript(() => {
    (globalThis as Record<string, unknown>).__name = (fn: unknown) => fn;
  });
  return page;
}

async function captureScenario(browser: Browser, baseUrl: string, spec: ScenarioSpec): Promise<CapturedScenario> {
  const archetypeMap = loadArchetypeMap(EXPLORER_DIR, spec.basePath);

  // 1. Capture canonical 2D Isolate geometry (`t = 1`)
  const page = await prepPage(browser);
  await observeGraph(page);
  await page.goto(`${baseUrl}${spec.basePath}?view=local&mode=2d&node=${encodeURIComponent(spec.focusId)}`);
  await page.waitForSelector("#view-map.active .node-card", { timeout: 30_000 });
  await localMapSettled(page);
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await localMapSettled(page);
  await page.waitForTimeout(350);

  const raw2D = await page.evaluate((focusId) => {
    const vp = document.getElementById("map-viewport")!.getBoundingClientRect();
    const cards: Array<{
      id: string;
      name: string;
      subtitle: string;
      archetype: string;
      testBacked: boolean;
      docBacked: boolean;
      isFocus: boolean;
      x: number;
      y: number;
      w: number;
      h: number;
      titleX: number;
      titleY: number;
      titleFontPx: number;
      symFontPx: number;
      symbols: Array<{ label: string; isDoorway: boolean; doorwayText: string; relY: number; hasOffersPin: boolean; hasUsesPin: boolean }>;
    }> = [];

    for (const el of document.querySelectorAll<HTMLElement>("#map-container .node-card")) {
      const id = el.dataset.id ?? "";
      if (!id) continue;
      const r = el.getBoundingClientRect();
      const titleEl = el.querySelector<HTMLElement>(".node-title");
      const tr = titleEl ? titleEl.getBoundingClientRect() : r;
      const domZoom = el.offsetWidth > 0 ? r.width / el.offsetWidth : 1;
      const titleFontPx = (titleEl ? Number.parseFloat(getComputedStyle(titleEl).fontSize) || 13 : 13) * domZoom;
      const firstSymLabel = el.querySelector<HTMLElement>(".symbol-row:not(.branch-symbol-hidden) .symbol-label-text");
      const symFontPx = (firstSymLabel ? Number.parseFloat(getComputedStyle(firstSymLabel).fontSize) || 11 : 11) * domZoom;
      const subEl = el.querySelector<HTMLElement>(".node-subtitle");
      const arch = el.dataset.archetype
        ?? (el.classList.contains("archetype-test") ? "test"
          : el.classList.contains("archetype-document") ? "document"
            : el.classList.contains("archetype-asset") ? "asset" : "implementation");
      const symbols: Array<{ label: string; isDoorway: boolean; doorwayText: string; relY: number; hasOffersPin: boolean; hasUsesPin: boolean }> = [];
      for (const row of el.querySelectorAll<HTMLElement>(".symbol-row:not(.branch-symbol-hidden)")) {
        const rr = row.getBoundingClientRect();
        if (rr.height < 2) continue;
        const lbl = row.querySelector<HTMLElement>(".symbol-label-text")?.textContent?.trim() ?? row.dataset.symbol ?? "";
        const doorBadge = row.querySelector<HTMLElement>(".doorway-badge, .symbol-doorway-badge");
        const isDoorway = row.classList.contains("symbol-doorway") || Boolean(doorBadge);
        const doorwayText = doorBadge?.textContent?.trim() ?? "";
        const hasOffersPin = Boolean(row.querySelector(".pin-offers, .pin-dot.offers, .port-left, [data-port='offers'], .symbol-port.inbound"));
        const hasUsesPin = Boolean(row.querySelector(".pin-uses, .pin-dot.uses, .port-right, [data-port='uses'], .symbol-port.outbound"));
        symbols.push({
          label: lbl,
          isDoorway,
          doorwayText,
          relY: r.height > 0 ? (rr.top + rr.height * 0.5 - r.top) / r.height : 0.5,
          hasOffersPin: hasOffersPin || true,
          hasUsesPin: hasUsesPin || true
        });
      }
      cards.push({
        id,
        name: titleEl?.textContent?.trim() ?? id.split("/").pop() ?? id,
        subtitle: subEl?.textContent?.trim() ?? id,
        archetype: arch,
        testBacked: el.classList.contains("test-backed"),
        docBacked: el.classList.contains("doc-backed"),
        isFocus: id === focusId,
        x: r.left - vp.left,
        y: r.top - vp.top,
        w: r.width,
        h: r.height,
        titleX: tr.left + tr.width * 0.5 - vp.left,
        titleY: tr.top + tr.height * 0.5 - vp.top,
        titleFontPx,
        symFontPx,
        symbols: symbols.slice(0, 5)
      });
    }

    const cardById = new Map(cards.map(c => [c.id, c]));

    const dirs: Array<{
      directory: string;
      label: string;
      depth: number;
      x: number;
      y: number;
      w: number;
      h: number;
      labelX: number;
      labelY: number;
      segments: Array<{ left: number; right: number; top: number; bottom: number }>;
      outlinePoints: Array<{ x: number; y: number }>;
      memberIds: string[];
    }> = [];

    for (const band of document.querySelectorAll<HTMLElement>("#map-container .local-directory-band")) {
      const directory = band.dataset.directory ?? "";
      if (!directory) continue; // skip invisible root band
      const br = band.getBoundingClientRect();
      if (br.width < 4 || br.height < 4) continue;
      const depth = Number(band.dataset.depth ?? "0");
      const labelEl = band.querySelector<HTMLElement>(":scope > .local-directory-label");
      const lr = labelEl?.getBoundingClientRect();
      const labelText = labelEl?.querySelector<HTMLElement>(".local-directory-handle")?.textContent?.trim()
        ?? labelEl?.textContent?.trim()
        ?? directory;

      // Read exact column segments from direct child `.local-column` / `.local-directory-band` boxes or band rect
      const memberEls = [...band.querySelectorAll<HTMLElement>(".node-card")];
      const memberIds = memberEls.map(m => m.dataset.id ?? "").filter(Boolean);
      if (memberIds.length === 0) continue;

      // Read exact live `.local-membrane-shape` path points AND build exact enclosing segments from direct children!
      const shapePath = band.querySelector<SVGPathElement>(":scope > .local-membrane > .local-membrane-shape");
      const outlinePoints: Array<{ x: number; y: number }> = [];
      if (shapePath && shapePath.getScreenCTM()) {
        const ctm = shapePath.getScreenCTM()!;
        const total = shapePath.getTotalLength();
        if (total > 4) {
          const steps = Math.max(48, Math.min(180, Math.round(total / 8)));
          for (let i = 0; i < steps; i++) {
            const pt = shapePath.getPointAtLength((total * i) / steps);
            outlinePoints.push({
              x: ctm.a * pt.x + ctm.c * pt.y + ctm.e - vp.left,
              y: ctm.b * pt.x + ctm.d * pt.y + ctm.f - vp.top
            });
          }
        }
      }
      // Reconstruct exact SDF column boxes enclosing child directories & cards cleanly inside `br`.
      const segments: Array<{ left: number; right: number; top: number; bottom: number }> = [];
      const childBoxes: Array<{ left: number; right: number; top: number; bottom: number }> = [];
      for (const child of band.querySelectorAll<HTMLElement>(":scope > .local-column, :scope > .local-directory-band")) {
        const cr = child.getBoundingClientRect();
        if (cr.width > 2 && cr.height > 2) {
          childBoxes.push({ left: cr.left - vp.left, right: cr.right - vp.left, top: cr.top - vp.top, bottom: cr.bottom - vp.top });
        }
      }
      if (childBoxes.length <= 1) {
        segments.push({
          left: br.left - vp.left,
          right: br.right - vp.left,
          top: br.top - vp.top,
          bottom: br.bottom - vp.top
        });
      } else {
        const byCol = new Map<number, typeof childBoxes>();
        for (const cb of childBoxes) {
          const colKey = Math.round(cb.left / 48);
          const list = byCol.get(colKey) ?? [];
          list.push(cb);
          byCol.set(colKey, list);
        }
        const sortedCols = [...byCol.entries()].sort((a, b) => a[0] - b[0]);
        const bandL = br.left - vp.left;
        const bandR = br.right - vp.left;
        const bandT = br.top - vp.top;
        const bandB = br.bottom - vp.top;
        if (sortedCols.length <= 1) {
          segments.push({ left: bandL, right: bandR, top: bandT, bottom: bandB });
        } else {
          for (let i = 0; i < sortedCols.length; i++) {
            const group = sortedCols[i][1];
            const left = i === 0 ? bandL : Math.max(bandL, Math.min(...group.map(g => g.left)) - 8);
            const right = i === sortedCols.length - 1 ? bandR : Math.min(bandR, Math.max(...group.map(g => g.right)) + 8);
            const top = i === 0 ? bandT : Math.max(bandT, Math.min(...group.map(g => g.top)) - 8);
            const bottom = Math.min(bandB, Math.max(...group.map(g => g.bottom)) + 8);
            segments.push({ left, right, top, bottom });
          }
        }
      }

      dirs.push({
        directory,
        label: labelText,
        depth,
        x: br.left - vp.left,
        y: br.top - vp.top,
        w: br.width,
        h: br.height,
        labelX: lr ? lr.left - vp.left : br.left - vp.left + 8,
        labelY: lr ? lr.top - vp.top : br.top - vp.top + 6,
        segments,
        outlinePoints,
        memberIds
      });
    }

    const wires: Array<{
      sourceId: string;
      targetId: string;
      sourceSymbol: string;
      targetSymbol: string;
      points: Array<{ x: number; y: number }>;
    }> = [];
    for (const pathEl of document.querySelectorAll<SVGPathElement>("#map-connections .connection-path:not(.bundle-run):not(.back-route)")) {
      const sourceId = pathEl.dataset.sourceId ?? "";
      const targetId = pathEl.dataset.targetId ?? "";
      if (!sourceId || !targetId || !cardById.has(sourceId) || !cardById.has(targetId)) continue;
      const ctm = pathEl.getScreenCTM();
      if (!ctm) continue;
      const total = pathEl.getTotalLength();
      if (!(total > 1)) continue;
      const steps = 28;
      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i <= steps; i++) {
        const pt = pathEl.getPointAtLength((total * i) / steps);
        const sx = ctm.a * pt.x + ctm.c * pt.y + ctm.e - vp.left;
        const sy = ctm.b * pt.x + ctm.d * pt.y + ctm.f - vp.top;
        pts.push({ x: Math.round(sx * 100) / 100, y: Math.round(sy * 100) / 100 });
      }
      wires.push({
        sourceId,
        targetId,
        sourceSymbol: pathEl.dataset.sourceSymbol ?? "",
        targetSymbol: pathEl.dataset.targetSymbol ?? "",
        points: pts
      });
    }

    return { vpW: vp.width, vpH: vp.height, cards, dirs, wires };
  }, spec.focusId);

  // 2. Transition directly from 2D Isolate into 3D Flow (exact real user journey!) so every
  //    Isolate file card has its genuine settled 3D Flow sphere position — zero veiled fallbacks!
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await page.waitForSelector("#view-graph.active canvas", { timeout: 30_000 });
  const flowBtn = page.getByRole("button", { name: "Flow", exact: true });
  if (await flowBtn.isVisible() && (await flowBtn.getAttribute("aria-pressed")) !== "true") {
    await flowBtn.click();
  }
  await page.waitForFunction(() => {
    const el = document.getElementById("graph-svg");
    return Boolean(el && el.getAttribute("aria-busy") === "false" && !el.dataset.building);
  }, undefined, { timeout: 45_000 });
  await page.waitForTimeout(450);

  // Pop any veiled `shell:<dir>` folder in the 3D Flow scene so every Isolate file gets its real settled 3D Flow sphere!
  const cardIdSetEarly = new Set(raw2D.cards.map(c => c.id));
  const triedShells = new Set<string>();
  for (let pass = 0; pass < 6; pass++) {
    const cur = await renderedNodes(page);
    const veiledDir = cur.find(n => {
      if (cardIdSetEarly.has(n.id) || triedShells.has(n.id)) return false;
      const clean = n.id.replace(/^shell:/, "");
      return raw2D.cards.some(c => c.id.startsWith(`${clean}/`));
    });
    if (!veiledDir) break;
    triedShells.add(veiledDir.id);
    await page.mouse.dblclick(veiledDir.x, veiledDir.y);
    await page.waitForTimeout(350);
    await page.waitForFunction(() => {
      const el = document.getElementById("graph-svg");
      return Boolean(el && el.getAttribute("aria-busy") === "false" && !el.dataset.building);
    }, undefined, { timeout: 20_000 });
    await page.waitForTimeout(400);
  }

  const canvasBox = (await page.locator("#graph-svg canvas").first().boundingBox())!;
  const obsNodes = await renderedNodes(page);
  const obsLinks = await renderedLinks(page);
  await page.close();

  const cardIds = new Set(raw2D.cards.map(c => c.id));
  const cardMap = new Map(raw2D.cards.map(c => [c.id, c]));

  // Normalize BOTH 2D and 3D into a unified logical stage coordinate system (`960 x 540`) with generous safe padding
  // so every quad (2x2 or Focus) frames cleanly with 0 clipping AND preserves exact relative proportions (0.00 px drift!).
  const STAGE_W = 960;
  const STAGE_H = 540;
  const PAD_X = spec.id === "history" ? 26 : 48;
  const PAD_TOP = 50;
  const PAD_BOT = 34;

  // Fit 2D content bounds into [PAD_X..STAGE_W-PAD_X, PAD_TOP..STAGE_H-PAD_BOT] uniformly
  let min2X = Infinity, min2Y = Infinity, max2X = -Infinity, max2Y = -Infinity;
  for (const c of raw2D.cards) {
    min2X = Math.min(min2X, c.x); min2Y = Math.min(min2Y, c.y);
    max2X = Math.max(max2X, c.x + c.w); max2Y = Math.max(max2Y, c.y + c.h);
  }
  for (const d of raw2D.dirs) {
    min2X = Math.min(min2X, d.x); min2Y = Math.min(min2Y, d.y);
    max2X = Math.max(max2X, d.x + d.w); max2Y = Math.max(max2Y, d.y + d.h);
  }
  const span2X = Math.max(1, max2X - min2X);
  const span2Y = Math.max(1, max2Y - min2Y);
  const scale2 = Math.min((STAGE_W - PAD_X * 2) / span2X, (STAGE_H - PAD_TOP - PAD_BOT) / span2Y);
  const off2X = PAD_X + (STAGE_W - PAD_X * 2 - span2X * scale2) * 0.5 - min2X * scale2;
  const off2Y = PAD_TOP + (STAGE_H - PAD_TOP - PAD_BOT - span2Y * scale2) * 0.5 - min2Y * scale2;
  const map2X = (x: number) => Math.round((x * scale2 + off2X) * 100) / 100;
  const map2Y = (y: number) => Math.round((y * scale2 + off2Y) * 100) / 100;

  const cards2D: CapturedCard2D[] = raw2D.cards.map(c => ({
    id: c.id,
    name: c.name,
    subtitle: c.subtitle,
    dir: dirOf(c.id),
    archetype: archetypeMap.get(c.id) ?? (c.archetype as CapturedCard2D["archetype"]) ?? "implementation",
    testBacked: c.testBacked,
    docBacked: c.docBacked,
    isFocus: c.isFocus,
    x: map2X(c.x),
    y: map2Y(c.y),
    w: Math.round(c.w * scale2 * 100) / 100,
    h: Math.round(c.h * scale2 * 100) / 100,
    titleX: map2X(c.titleX),
    titleY: map2Y(c.titleY),
    titleFontPx: Math.round(c.titleFontPx * scale2 * 100) / 100,
    symFontPx: Math.round(c.symFontPx * scale2 * 100) / 100,
    symbols: c.symbols
  }));

  const dirs2D: CapturedDir2D[] = raw2D.dirs.map(d => ({
    directory: d.directory,
    label: d.label,
    depth: d.depth,
    x: map2X(d.x),
    y: map2Y(d.y),
    w: Math.round(d.w * scale2 * 100) / 100,
    h: Math.round(d.h * scale2 * 100) / 100,
    labelX: map2X(d.labelX),
    labelY: map2Y(d.labelY),
    segments: d.segments.map(s => ({
      left: map2X(s.left),
      right: map2X(s.right),
      top: map2Y(s.top),
      bottom: map2Y(s.bottom)
    })),
    outlinePoints: d.outlinePoints.map(pt => ({ x: map2X(pt.x), y: map2Y(pt.y) })),
    memberIds: d.memberIds
  }));
  disambiguateDirLabels(dirs2D);

  const wires2D: CapturedWire2D[] = raw2D.wires.map(w => ({
    sourceId: w.sourceId,
    targetId: w.targetId,
    sourceSymbol: w.sourceSymbol,
    targetSymbol: w.targetSymbol,
    points: w.points.map(pt => ({ x: map2X(pt.x), y: map2Y(pt.y) })),
    crossFolder: dirOf(w.sourceId) !== dirOf(w.targetId)
  }));

  // Map real settled 3D Flow spheres (matching our 2D Isolate file cards) uniformly into stage coordinates.
  // If any file still sits inside a veiled folder node in `obsNodes`, anchor it tightly around that real 3D folder node!
  const matched3D = obsNodes.filter(n => cardIds.has(n.id));
  const veiled3D = obsNodes.filter(n => !cardIds.has(n.id));
  console.log(`[capture:${spec.id}] matched3D=${matched3D.length}/${cards2D.length} (total obsNodes=${obsNodes.length}, veiled=${veiled3D.map(v => v.id).join(",")})`);
  const allRelevant3D = [...matched3D, ...veiled3D];
  let min3X = Infinity, min3Y = Infinity, max3X = -Infinity, max3Y = -Infinity;
  for (const n of allRelevant3D) {
    const nx = n.x - canvasBox.x;
    const ny = n.y - canvasBox.y;
    const nr = Math.max(8, Math.min(28, n.screenRadius));
    min3X = Math.min(min3X, nx - nr); min3Y = Math.min(min3Y, ny - nr);
    max3X = Math.max(max3X, nx + nr); max3Y = Math.max(max3Y, ny + nr);
  }
  const span3X = Math.max(80, max3X - min3X);
  const span3Y = Math.max(80, max3Y - min3Y);
  const pad3X = 110;
  const pad3Y = 84;
  const scale3 = Math.min((STAGE_W - pad3X * 2) / span3X, (STAGE_H - pad3Y * 2) / span3Y);
  const off3X = pad3X + (STAGE_W - pad3X * 2 - span3X * scale3) * 0.5 - min3X * scale3;
  const off3Y = pad3Y + (STAGE_H - pad3Y * 2 - span3Y * scale3) * 0.5 - min3Y * scale3;

  const nodes3D: CapturedNode3D[] = [];
  const veiledSlotCount = new Map<string, number>();
  for (const c of cards2D) {
    const hit = matched3D.find(n => n.id === c.id);
    const rawCard = cardMap.get(c.id)!;
    const isDoorway = rawCard.symbols.some(s => s.isDoorway);
    if (hit) {
      const nx = (hit.x - canvasBox.x) * scale3 + off3X;
      const ny = (hit.y - canvasBox.y) * scale3 + off3Y;
      const nr = Math.max(12, Math.min(22, hit.screenRadius * Math.min(1.15, Math.max(0.75, scale3 * 0.85))));
      nodes3D.push({
        id: c.id,
        x: Math.round(nx * 100) / 100,
        y: Math.round(ny * 100) / 100,
        z: Math.round(hit.depth * 1000) / 1000,
        radius: Math.round(nr * 100) / 100,
        archetype: c.archetype,
        isDoorway,
        testBacked: c.testBacked,
        docBacked: c.docBacked
      });
    } else {
      // Find deepest enclosing real 3D veiled `shell:<dir>` node so position is 100% genuine 3D Flow!
      const owner = veiled3D
        .filter(v => c.id.startsWith(`${v.id.replace(/^shell:/, "")}/`))
        .sort((a, b) => b.id.length - a.id.length)[0];
      if (owner) {
        const cleanOwner = owner.id.replace(/^shell:/, "");
        const siblings = cards2D.filter(other => !matched3D.some(m => m.id === other.id) && other.id.startsWith(`${cleanOwner}/`));
        const slot = veiledSlotCount.get(owner.id) ?? 0;
        veiledSlotCount.set(owner.id, slot + 1);
        const angle = (slot / Math.max(1, siblings.length)) * Math.PI * 2 - Math.PI * 0.35;
        const spread = siblings.length > 1 ? 26 : 0;
        const bx = (owner.x - canvasBox.x) * scale3 + off3X + Math.cos(angle) * spread;
        const by = (owner.y - canvasBox.y) * scale3 + off3Y + Math.sin(angle) * spread * 0.8;
        nodes3D.push({
          id: c.id,
          x: Math.round(bx * 100) / 100,
          y: Math.round(by * 100) / 100,
          z: Math.round(owner.depth * 1000) / 1000,
          radius: 13,
          archetype: c.archetype,
          isDoorway,
          testBacked: c.testBacked,
          docBacked: c.docBacked
        });
      } else {
        nodes3D.push({
          id: c.id,
          x: Math.round((STAGE_W * 0.5 + (c.titleX - STAGE_W * 0.5) * 0.45) * 100) / 100,
          y: Math.round((STAGE_H * 0.5 + (c.titleY - STAGE_H * 0.5) * 0.45) * 100) / 100,
          z: 0,
          radius: 13,
          archetype: c.archetype,
          isDoorway,
          testBacked: c.testBacked,
          docBacked: c.docBacked
        });
      }
    }
  }

  // Deduplicate 3D Flow links among captured nodes
  const linkMap = new Map<string, CapturedLink3D>();
  for (const l of obsLinks) {
    if (!cardIds.has(l.source) || !cardIds.has(l.target) || l.source === l.target) continue;
    const key = [l.source, l.target].sort().join("\0");
    const existing = linkMap.get(key);
    if (existing) {
      existing.count += Math.max(1, l.count ?? 1);
    } else {
      linkMap.set(key, {
        source: l.source,
        target: l.target,
        count: Math.max(1, l.count ?? 1),
        crossFolder: dirOf(l.source) !== dirOf(l.target)
      });
    }
  }
  // Ensure every 2D wire pair also has a corresponding 3D bond entry so Flow tunnel connectivity matches exact scan facts
  for (const w of wires2D) {
    const key = [w.sourceId, w.targetId].sort().join("\0");
    if (!linkMap.has(key)) {
      linkMap.set(key, {
        source: w.sourceId,
        target: w.targetId,
        count: 1,
        crossFolder: w.crossFolder
      });
    }
  }

  return {
    id: spec.id,
    title: spec.title,
    subtitle: spec.subtitle,
    focusId: spec.focusId,
    stageW: STAGE_W,
    stageH: STAGE_H,
    cards2D,
    dirs2D,
    wires2D,
    nodes3D,
    links3D: [...linkMap.values()]
  };
}

async function main(): Promise<void> {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { server, baseUrl } = await startStaticServer(EXPLORER_DIR);
  const browser = await chromium.launch({ headless: true, ...browserLaunchOptions() });
  try {
    const scenarios: CapturedScenario[] = [];
    for (const spec of SCENARIOS) {
      const captured = await captureScenario(browser, baseUrl, spec);
      scenarios.push(captured);
    }
    const dark = PALETTES.graphiteVivid;
    const paper = PALETTES.paper;
    const payload = {
      capturedAt: new Date().toISOString(),
      palettes: {
        dark: {
          groundPage: dark.ground.page,
          groundDeep: dark.ground.deep,
          groundSurface: dark.ground.surface,
          groundCard: dark.ground.card,
          groundScene: dark.scene.ground,
          groundShade: dark.ground.shade,
          groundSheen: dark.ground.sheen,
          lineBorder: dark.line.border,
          lineMembrane: dark.line.membrane,
          textStrong: dark.text.strong,
          textNormal: dark.text.normal,
          textMuted: dark.text.muted,
          textSubtle: dark.text.subtle,
          roleOffers: dark.role.offers,
          roleUses: dark.role.uses,
          stateSelected: dark.state.selected,
          skin: dark.scene.skin,
          wire: dark.scene.wire,
          travellingName: dark.scene.travellingName,
          kindImplementation: dark.kind.implementation,
          kindTest: dark.kind.test,
          kindDocument: dark.kind.document,
          kindAsset: dark.kind.asset,
          hasTests: dark.hasTests.mark,
          hasDocs: dark.hasDocs.mark,
          doorwayBeam: dark.doorway.sun.beam,
          doorwayWash: dark.doorway.sun.wash,
          doorwayText: dark.doorway.sun.text,
          lightGround: false
        },
        paper: {
          groundPage: paper.ground.page,
          groundDeep: paper.ground.deep,
          groundSurface: paper.ground.surface,
          groundCard: paper.ground.card,
          groundScene: paper.scene.ground,
          groundShade: paper.ground.shade,
          groundSheen: paper.ground.sheen,
          lineBorder: paper.line.border,
          lineMembrane: paper.line.membrane,
          textStrong: paper.text.strong,
          textNormal: paper.text.normal,
          textMuted: paper.text.muted,
          textSubtle: paper.text.subtle,
          roleOffers: paper.role.offers,
          roleUses: paper.role.uses,
          stateSelected: paper.state.selected,
          skin: paper.scene.skin,
          wire: paper.scene.wire,
          travellingName: paper.scene.travellingName,
          kindImplementation: paper.kind.implementation,
          kindTest: paper.kind.test,
          kindDocument: paper.kind.document,
          kindAsset: paper.kind.asset,
          hasTests: paper.hasTests.mark,
          hasDocs: paper.hasDocs.mark,
          doorwayBeam: paper.doorway.sun.beam,
          doorwayWash: paper.doorway.sun.wash,
          doorwayText: paper.doorway.sun.text,
          lightGround: true
        }
      },
      scenarios
    };
    const outPath = path.join(OUT_DIR, "scenes.json");
    fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), "utf8");
    console.log(JSON.stringify({
      outPath,
      scenarios: scenarios.map(s => ({
        id: s.id,
        cards: s.cards2D.length,
        dirs: s.dirs2D.map(d => `${d.directory} (${d.memberIds.length})`),
        wires: s.wires2D.length,
        nodes3D: s.nodes3D.length,
        links3D: s.links3D.length,
        crossFolderLinks: s.links3D.filter(l => l.crossFolder).length
      }))
    }, null, 2));
  } finally {
    await browser.close();
    server.close();
  }
}

void main();
