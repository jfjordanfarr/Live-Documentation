/**
 * Shared Playwright helper for reading binary `explorer-history.fpk` companions served alongside static Explorer
 * bundles (`explorer-data.json`), keeping every browser spec decoupled from the binary wire layout.
 */
import { expect, type Page } from "@playwright/test";

import type { CommitInfo, ShapeTimeline } from "../../packages/engine/src/live-docs/history/format";
import { timelineOfReader } from "../../packages/engine/src/live-docs/history/sequence";
import {
  memoryByteRangeSource,
  openHistoryPack,
  type HistoryPackReader
} from "../../packages/stored-form/src/historyPack";

/** Opens a served bundle's `explorer-history.fpk` companion and ensures all `SHAPE_CHUNK`s are decoded for assertions. */
export async function loadHistoryReader(page: Page, base: string): Promise<HistoryPackReader> {
  const dataResp = await page.request.get(`${base}explorer-data.json`);
  expect(dataResp.ok(), `${base}explorer-data.json is reachable`).toBe(true);
  const data = (await dataResp.json()) as { history?: { file: string } };
  expect(data.history, `${base} carries a history`).toBeDefined();
  const packResp = await page.request.get(`${base}${data.history!.file}`);
  expect(packResp.ok(), `${base}${data.history!.file} is reachable`).toBe(true);
  const body = await packResp.body();
  const opened = await openHistoryPack(memoryByteRangeSource(new Uint8Array(body.buffer, body.byteOffset, body.byteLength)));
  if (!opened.ok) {
    throw new Error(`Failed to open ${base}${data.history!.file}: ${opened.reason}`);
  }
  await opened.value.ensureAllShapeChunks();
  return opened.value;
}

/** Opens a served bundle's `explorer-history.fpk` and returns its reader, synchronous `ShapeTimeline`, and commits. */
export async function loadHistoryTimeline(
  page: Page,
  base: string
): Promise<{ reader: HistoryPackReader; timeline: ShapeTimeline; commits: readonly CommitInfo[] }> {
  const reader = await loadHistoryReader(page, base);
  return { reader, timeline: timelineOfReader(reader), commits: reader.commits };
}

/** The bundle's commits, oldest first, read from its `explorer-history.fpk` companion. */
export async function commitsOf(page: Page, base: string): Promise<readonly CommitInfo[]> {
  const reader = await loadHistoryReader(page, base);
  return reader.commits;
}
