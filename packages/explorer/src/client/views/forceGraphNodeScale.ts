/**
 * Pure 3D Local Map node sizing curves blending public symbol surface and on-disk file byte size.
 *
 * @remarks
 * Directories and hand-authored `related-doc` nodes remain at their constant four-unit volume marker
 * (`4`, radius `4 * cbrt(4) ≈ 6.35` at default `nodeSize = 4`), independent of file sizes and symbol scaling.
 *
 * File nodes normalize both public symbol count and byte size against corpus-level positive medians
 * ({@link nodeScaleReferenceOf}) so sizing stays scale-free across codebases and stable as the viewer pins,
 * hops, or filters. When a scan carries no `fileBytes` (legacy docs or historical snapshots), every curve
 * degrades cleanly to the baseline public-surface volume `(1 + symbols)^symbolScale`.
 *
 * @module forceGraphNodeScale
 */

import { sizeOf } from "@live-documentation/engine/live-docs/history/stir";

import { isDocumentArchetypeLike } from "../graph-helpers";
import type { ForceGraphTuning } from "../types";

/** Directory hubs and hand-authored documents keep this constant volume in baseline units. */
export const NON_FILE_NODE_VALUE = 4;

/** Minimum information needed to size a node or compute corpus medians. */
export interface ScaleMeasurableNode {
  publicSymbols: readonly string[];
  symbolCount?: number;
  fileBytes?: number;
  directoryPath?: string;
  shellFiles?: number;
  archetype?: string;
}

/** Corpus-level medians computed once over all real file nodes of a scan. */
export interface NodeScaleReference {
  /** Median public-symbol count among files exposing at least one symbol (defaults to `1` if none do). */
  readonly medianSymbols: number;
  /** Median byte size among files with positive `fileBytes`, or `undefined` when the scan carries no byte sizes. */
  readonly medianBytes?: number;
}

/**
 * Sizing strategies evaluated for the 3D Local Map (2026-12-07):
 * - `"surface"`: baseline `(1 + symbols)^symbolScale` (ignores `fileBytes`).
 * - `"bytes"`: pure median-normalized log byte size (`1 + 0.62 * log2(1 + bytes / medianBytes)`).
 * - `"weighted"`: 50/50 weighted average of median-normalized log surface and log bytes.
 * - `"envelope"`: smooth L3 envelope `cbrt(z_s^3 + z_b^3)` with sublinear power tail and soft `tanh` ceiling so
 *   both compact high-surface interfaces and multi-MB unsupported binaries read truthfully without swallowing the scene.
 */
export type NodeScaleCurve = "surface" | "bytes" | "weighted" | "envelope";

/** Default 3D node sizing curve. */
export const DEFAULT_NODE_SCALE_CURVE: NodeScaleCurve = "envelope";

/** Smooth ceiling above baseline radius (`1 + MAX_EXTRA_RADIUS_MULT` = 15x `nodeSize`, i.e. 60 units at `nodeSize = 4`). */
const MAX_EXTRA_RADIUS_MULT = 14;

/** Whether a node is a non-file marker (directory hub or document) sized at {@link NON_FILE_NODE_VALUE}. */
function isFixedMarker(node: Pick<ScaleMeasurableNode, "directoryPath" | "archetype">): boolean {
  return node.directoryPath !== undefined || isDocumentArchetypeLike(node.archetype);
}

/** Validated non-negative finite symbol count for a node; hostile or missing values read as `0`. */
function safeSymbolCount(node: Pick<ScaleMeasurableNode, "publicSymbols" | "symbolCount">): number {
  const count: unknown = node.symbolCount ?? node.publicSymbols?.length;
  return typeof count === "number" && Number.isFinite(count) && count >= 0 ? count : 0;
}

/** Validated non-negative finite byte size for a node, or `undefined` when absent or malformed. */
export function safeFileBytes(node: Pick<ScaleMeasurableNode, "fileBytes">): number | undefined {
  const raw: unknown = node.fileBytes;
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? raw : undefined;
}

/** Median of a non-empty array of finite numbers. */
function medianOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Computes deterministic corpus-level positive medians from all file nodes in a graph.
 *
 * Uses strictly positive counts for both medians so repositories where more than half of files are assets or
 * unsupported binaries (0 public symbols) never collapse `medianSymbols` to zero. Directory hubs, related
 * documents, and directory shells are excluded.
 */
export function nodeScaleReferenceOf(nodes: readonly ScaleMeasurableNode[]): NodeScaleReference {
  const positiveSymbols: number[] = [];
  const positiveBytes: number[] = [];
  for (const node of nodes) {
    if (isFixedMarker(node) || node.shellFiles !== undefined) continue;
    const symbols = safeSymbolCount(node);
    if (symbols > 0) positiveSymbols.push(symbols);
    const bytes = safeFileBytes(node);
    if (bytes !== undefined && bytes > 0) positiveBytes.push(bytes);
  }
  const medianSymbols = positiveSymbols.length > 0 ? medianOf(positiveSymbols) : 1;
  return positiveBytes.length > 0
    ? { medianSymbols, medianBytes: medianOf(positiveBytes) }
    : { medianSymbols };
}

/**
 * Radius multiplier relative to `tuning.nodeSize` at `symbolScale = 1` (always finite and `>= 1`).
 */
export function nodeRadiusMultiplier(
  node: ScaleMeasurableNode,
  reference?: NodeScaleReference,
  curve: NodeScaleCurve = DEFAULT_NODE_SCALE_CURVE
): number {
  const symbols = safeSymbolCount(node);
  const baselineMult = Math.cbrt(1 + symbols);
  if (curve === "surface") return baselineMult;

  const medianBytes =
    reference && typeof reference.medianBytes === "number" && Number.isFinite(reference.medianBytes) && reference.medianBytes > 0
      ? reference.medianBytes
      : undefined;
  if (medianBytes === undefined) return baselineMult;

  const medianSymbols =
    reference && typeof reference.medianSymbols === "number" && Number.isFinite(reference.medianSymbols) && reference.medianSymbols > 0
      ? reference.medianSymbols
      : 1;

  const bytes = safeFileBytes(node);
  const zs = Math.log2(1 + symbols / medianSymbols);
  const zb = bytes !== undefined ? Math.log2(1 + bytes / medianBytes) : 0;

  switch (curve) {
    case "bytes":
      return bytes !== undefined ? 1 + 0.62 * zb : baselineMult;
    case "weighted": {
      const z = 0.5 * zs + 0.5 * zb;
      return 1 + 0.62 * z;
    }
    case "envelope": {
      // The same measure says how much a step of a history moved.
      const raw = 0.42 * Math.pow(sizeOf({ symbols, fileBytes: bytes }, { medianSymbols, medianBytes }), 1.25);
      return 1 + MAX_EXTRA_RADIUS_MULT * Math.tanh(raw / MAX_EXTRA_RADIUS_MULT);
    }
  }
}

/**
 * Sphere volume in baseline units for a node under the selected curve and `tuning.symbolScale`.
 *
 * Directories and `related-doc` nodes always return {@link NON_FILE_NODE_VALUE} (`4`). When `symbolScale` is `0`,
 * every file returns `1` (uniform `nodeSize` radius). When `reference` carries no `medianBytes`, degrades cleanly
 * to `(1 + symbols)^symbolScale`.
 */
export function nodeScaleValue(
  node: ScaleMeasurableNode,
  tuning: Pick<ForceGraphTuning, "symbolScale">,
  reference?: NodeScaleReference,
  curve: NodeScaleCurve = DEFAULT_NODE_SCALE_CURVE
): number {
  if (isFixedMarker(node)) return NON_FILE_NODE_VALUE;
  const rawScale: unknown = tuning.symbolScale;
  const scale = typeof rawScale === "number" && Number.isFinite(rawScale) && rawScale >= 0 ? rawScale : 0;
  if (scale === 0) return 1;

  const medianBytes =
    reference && typeof reference.medianBytes === "number" && Number.isFinite(reference.medianBytes) && reference.medianBytes > 0
      ? reference.medianBytes
      : undefined;
  if (curve === "surface" || medianBytes === undefined) {
    return Math.pow(1 + safeSymbolCount(node), scale);
  }

  const mult = nodeRadiusMultiplier(node, reference, curve);
  return Math.pow(mult, 3 * scale);
}
