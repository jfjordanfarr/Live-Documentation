/// <reference lib="dom" />
/**
 * @file static-audit.ts
 * @description Live breakpoint-agnostic static & interaction rough-edge audit over the 3-pin closing link at 1440×900,
 * exercising the product-truth visual invariants in `tests/e2e/design-audit.ts` across Arrival, Fit, ⟲ Reset, Reading
 * (Descriptions on), Paper palette, and 2D Structure.
 */
import type { Browser } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import {
  cardLayoutHygiene,
  directoryHandleAudit,
  pinSalienceAudit,
  proseHygieneViolations,
  safeAreaViolations
} from "../../tests/e2e/design-audit";
import { localMapStill } from "../../tests/e2e/still-picture";
import { mapStill, readFrameTelemetry } from "./browser";
import { checkSubjectContinuity, summarizeOracles, type OracleReport, type OracleVerdict } from "./oracles";
import {
  CLOSING_LINK_EXPORT,
  CLOSING_LINK_HEAD_CHECK,
  closingLinkAddress,
  LAPTOP_VIEWPORT
} from "./scenarios";

/** Audit findings for one interactive state of the closing link. */
export interface StaticStateAudit {
  state: string;
  description: string;
  screenshot: string;
  cameraScale: number;
  report: OracleReport;
}

/** Complete output of the closing-link static rough-edge audit. */
export interface StaticAuditResult {
  viewport: { width: number; height: number };
  passed: boolean;
  failedVerdicts: number;
  totalVerdicts: number;
  states: StaticStateAudit[];
  errors: string[];
}

function verdict(
  name: string,
  violations: string[],
  passSummary: string,
  metrics: Record<string, number | string | boolean | null>
): OracleVerdict {
  const passed = violations.length === 0;
  return {
    name,
    passed,
    summary: passed ? passSummary : violations.slice(0, 3).join("; "),
    violations,
    metrics
  };
}

/** Run the closing-link static rough-edge audit on a served Explorer build and write JSON + state screenshots to `outDir`. */
export async function runStaticClosingLinkAudit(
  browser: Browser,
  origin: string,
  outDir: string
): Promise<StaticAuditResult> {
  const auditDir = path.join(outDir, "static-audit");
  fs.mkdirSync(auditDir, { recursive: true });
  const errors: string[] = [];
  const states: StaticStateAudit[] = [];

  const openClosingLink = async (subject: string, localMapTuning: Record<string, unknown> = {}, palette?: string) => {
    const stored: Record<string, unknown> = {
      version: PERSISTED_UI_VERSION,
      tuning: { localMap: { searchStarts: 0, ...localMapTuning }, ...(palette ? { colour: { palette } } : null) }
    };
    const context = await browser.newContext({
      viewport: LAPTOP_VIEWPORT,
      deviceScaleFactor: 1,
      storageState: {
        cookies: [],
        origins: [{ origin, localStorage: [{ name: PERSISTED_UI_KEY, value: JSON.stringify(stored) }] }]
      }
    });
    const page = await context.newPage();
    page.on("pageerror", err => errors.push(String(err)));
    await page.addInitScript({ content: "globalThis.__name = value => value;" });
    await page.goto(`${origin}/${closingLinkAddress(subject)}`);
    await mapStill(page);
    return { context, page };
  };

  const evaluateMapState = async (
    page: import("@playwright/test").Page,
    state: string,
    description: string,
    checks: {
      safeAreaSelector?: string;
      checkAllDirsSafeArea?: boolean;
      checkPinSalience?: boolean;
      checkProse?: boolean;
      checkDirectoryHandles?: boolean;
      checkCardHygiene?: boolean;
      checkSubject?: string;
    }
  ): Promise<StaticStateAudit> => {
    const shotPath = path.join(auditDir, `${state}.png`);
    await page.screenshot({ path: shotPath, type: "png", caret: "hide" });
    const telemetry = await readFrameTelemetry(page, 1, 0);
    const verdicts: OracleVerdict[] = [];

    if (checks.safeAreaSelector) {
      const sa = await safeAreaViolations(page, checks.safeAreaSelector);
      verdicts.push(verdict(
        "safe-area-pins",
        sa.violations.map(v => `${v.id} clipped ${v.clippedPx} px at ${v.edge} (${v.occludedBy})`),
        `all ${sa.checked} pinned card(s) + rings inside safe viewport`,
        { checked: sa.checked, violations: sa.violations.length, maxClippedPx: sa.violations[0]?.clippedPx ?? 0 }
      ));
    }

    if (checks.checkAllDirsSafeArea) {
      const sa = await safeAreaViolations(page, "#map-container .local-directory-label");
      verdicts.push(verdict(
        "safe-area-directories",
        sa.violations.map(v => `${v.id} clipped ${v.clippedPx} px at ${v.edge} (${v.occludedBy})`),
        `all ${sa.checked} directory handle(s) inside safe viewport`,
        { checked: sa.checked, violations: sa.violations.length, maxClippedPx: sa.violations[0]?.clippedPx ?? 0 }
      ));
    }

    if (checks.checkSubject) {
      verdicts.push(checkSubjectContinuity([telemetry], checks.checkSubject));
    }

    if (checks.checkPinSalience) {
      const ps = await pinSalienceAudit(page);
      verdicts.push(verdict(
        "pin-salience",
        ps.failures.map(f => `${f.id}: ${f.reason ?? "indistinguishable"}`),
        `all ${ps.checked} pinned card(s) visually distinct from ${ps.unpinnedCompared} unpinned neighbors`,
        { checked: ps.checked, failed: ps.failures.length, worstRingPx: ps.failures[0]?.distinctRingScreenPx ?? null }
      ));
    }

    if (checks.checkProse) {
      const prose = await proseHygieneViolations(page);
      verdicts.push(verdict(
        "prose-hygiene",
        prose.map(i => `${i.owner} [${i.kind}] "${i.match}" in "${i.excerpt}"`),
        "zero raw JSDoc tags or four-dot truncations on visible cards",
        { issues: prose.length, rawTags: prose.filter(i => i.kind === "raw-jsdoc-tag").length, fourDots: prose.filter(i => i.kind === "four-dot-truncation").length }
      ));
    }

    if (checks.checkDirectoryHandles) {
      const dh = await directoryHandleAudit(page, { minFontPx: 8 });
      const dhViolations = [
        ...dh.overlaps.map(o => `handle collision "${o.a.text}" x "${o.b.text}" (${o.area} px²)`),
        ...dh.prefixGlitches.map(g => `prefix glitch on "${g.directory}": ${g.reason}`),
        ...dh.microscopic.map(h => `microscopic handle "${h.directory}" (${h.renderedFontPx} px < 8 px)`)
      ];
      verdicts.push(verdict(
        "directory-handles",
        dhViolations,
        `all ${dh.checked} directory handles clear and >= 8 px`,
        { checked: dh.checked, collisions: dh.overlaps.length, prefixGlitches: dh.prefixGlitches.length, microscopic: dh.microscopic.length, smallestPx: dh.microscopic[0]?.renderedFontPx ?? null }
      ));
    }

    if (checks.checkCardHygiene) {
      const ch = await cardLayoutHygiene(page, { maxEmptyRatio: 0.72 });
      const chViolations = [
        ...ch.emptyCards.slice(0, 6).map(c => `${c.id} is ${Math.round(c.emptyRatio * 100)}% empty (${c.cardWidth}x${c.cardHeight} px)`),
        ...ch.midWordWraps.slice(0, 6).map(w => `${w.owner} wraps mid-word (${w.breakBetween[0]} / ${w.breakBetween[1]})`)
      ];
      verdicts.push(verdict(
        "card-layout-hygiene",
        chViolations,
        `all ${ch.checkedCards} cards populated (<= 72% empty) with clean seam wraps`,
        { checkedCards: ch.checkedCards, emptyCards: ch.emptyCards.length, worstEmptyRatio: ch.emptyCards[0]?.emptyRatio ?? null, midWordWraps: ch.midWordWraps.length }
      ));
    }

    return {
      state,
      description,
      screenshot: path.relative(outDir, shotPath),
      cameraScale: telemetry.cameraScale,
      report: summarizeOracles(verdicts)
    };
  };

  // 1. Default multi-pin arrival -> 2. Fit -> 3. ⟲ Reset -> 6. 2D Structure
  const session1 = await openClosingLink(CLOSING_LINK_HEAD_CHECK);
  try {
    const { page } = session1;
    states.push(await evaluateMapState(page, "01-arrival", "Default 3-pin closing-link arrival at 1440×900", {
      safeAreaSelector: '#map-container .node-card.file-pinned, #map-container .local-directory-label[data-directory="packages/stored-form/src"], #map-container .local-directory-label[data-directory="packages/generator/src/history"]',
      checkPinSalience: true,
      checkDirectoryHandles: true,
      checkCardHygiene: true
    }));

    const fitBtn = page.locator('.perspective-controls button[aria-label="Fit current scope"], .perspective-controls button[aria-label="Follow pins"]').first();
    await fitBtn.click();
    await localMapStill(page);
    states.push(await evaluateMapState(page, "02-fit", "After pressing Fit on the 3-pin closing link", {
      safeAreaSelector: "#map-container .node-card.file-pinned",
      checkPinSalience: true,
      checkDirectoryHandles: true,
      checkCardHygiene: true
    }));

    const resetBtn = page.locator('#controls [data-zoom="reset"]').first();
    await resetBtn.click();
    await localMapStill(page);
    states.push(await evaluateMapState(page, "03-reset", "After pressing ⟲ (Return to reading size) from Fit", {
      checkSubject: CLOSING_LINK_HEAD_CHECK
    }));

    // Switch to 2D Structure from Fit
    await fitBtn.click();
    await localMapStill(page);
    const structureBtn = page.locator('.perspective-controls button[aria-label="Structure"]:visible').first();
    if (await structureBtn.count()) {
      await structureBtn.click();
      await localMapStill(page);
      states.push(await evaluateMapState(page, "06-structure-2d", "2D Structure on the 3-pin closing link", {
        safeAreaSelector: "#map-container .node-card.file-pinned",
        checkAllDirsSafeArea: true,
        checkPinSalience: true,
        checkDirectoryHandles: true
      }));
    }
  } finally {
    await session1.context.close();
  }

  // 4. Reading scale on export.ts with Descriptions on
  const session2 = await openClosingLink(CLOSING_LINK_EXPORT, { arrival: "reading" });
  try {
    states.push(await evaluateMapState(session2.page, "04-reading-descriptions", "Reading scale on export.ts with Descriptions on", {
      checkProse: true,
      checkPinSalience: true
    }));
  } finally {
    await session2.context.close();
  }

  // 5. Paper palette in Fit
  const session3 = await openClosingLink(CLOSING_LINK_HEAD_CHECK, {}, "paper");
  try {
    const { page } = session3;
    // Also ensure Paper palette is active via select control if localStorage schema differs.
    const paletteSelect = page.locator("#tuning-palette");
    if (await paletteSelect.count()) {
      const val = await paletteSelect.inputValue().catch(() => "");
      if (val !== "paper") {
        await paletteSelect.selectOption("paper", { force: true }).catch(() => undefined);
        await localMapStill(page);
      }
    }
    const fitBtn = page.locator('.perspective-controls button[aria-label="Fit current scope"], .perspective-controls button[aria-label="Follow pins"]').first();
    if (await fitBtn.count()) {
      await fitBtn.click();
      await localMapStill(page);
    }
    states.push(await evaluateMapState(page, "05-paper-fit", "Paper light palette in Fit on the 3-pin closing link", {
      safeAreaSelector: "#map-container .node-card.file-pinned",
      checkPinSalience: true,
      checkDirectoryHandles: true,
      checkCardHygiene: true
    }));
  } finally {
    await session3.context.close();
  }

  const allVerdicts = states.flatMap(s => s.report.verdicts);
  const failedVerdicts = allVerdicts.filter(v => !v.passed).length;
  const result: StaticAuditResult = {
    viewport: LAPTOP_VIEWPORT,
    passed: failedVerdicts === 0 && errors.length === 0,
    failedVerdicts,
    totalVerdicts: allVerdicts.length,
    states,
    errors
  };
  fs.writeFileSync(path.join(auditDir, "static-audit.json"), JSON.stringify(result, null, 2) + "\n");
  return result;
}
