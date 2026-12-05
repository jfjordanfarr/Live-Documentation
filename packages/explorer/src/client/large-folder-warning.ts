/**
 * Honest large-folder memory warning and repeated-copy detection for the scanning page's leave-out screen.
 *
 * @remarks
 * Pure-function module: no DOM.
 *
 * Memory figures rest on measurements across 24 real repositories (`AI-Agent-Workspace/AgentSessionHistory/2026/12/
 * 2026-12-04/Probes/large-folders/README.md` and `the-page.md`): after the 2026-12-04 memory mends, scanning holds a
 * fixed baseline of about 120 MiB (tree-sitter WebAssembly + TypeScript compiler) plus roughly 46 KiB of combined
 * worker and page-graph live heap per readable file and about 4 KiB per other kept file (unsupported or media).
 *
 * When Chromium exposes `performance.memory.jsHeapSizeLimit`, the warning compares the estimate against that ceiling
 * honestly — never claiming a folder needs "more memory than this browser gives a page" when the estimate is smaller
 * than the ceiling. When the browser does not expose a heap ceiling (Firefox, Safari, or restricted contexts), no RAM
 * limit is invented: the banner states only what the page knows for certain (file counts, on-disk text size when known,
 * and any repeated copies of one folder tree).
 *
 * @module large-folder-warning
 */

import { hasReader } from "@live-documentation/engine/config/liveDocumentationConfig";

const KIB = 1024;
const MIB = 1024 * KIB;
const GIB = 1024 * MIB;

/** Fixed baseline live heap for tree-sitter WebAssembly and the TypeScript runtime (bytes). */
export const SCAN_BASE_MEMORY_BYTES = 120 * MIB;
/** Estimated combined live heap (worker scan + opened graph) per readable source file (bytes). */
export const BYTES_PER_READABLE_FILE = 46 * KIB;
/** Estimated combined live heap per non-readable kept file (unsupported or media, bytes). */
export const BYTES_PER_OTHER_KEPT_FILE = 4 * KIB;

/** Readable-file threshold above which scanning in a browser tab warrants a calm heads-up even without copies. */
export const LARGE_READABLE_THRESHOLD = 12_000;
/** Total kept-file threshold above which scanning in a browser tab warrants a calm heads-up even without copies. */
export const LARGE_KEPT_THRESHOLD = 25_000;
/** Share of a reported browser heap limit at which a medium-to-large scan becomes tight (e.g. weak 1–2 GB tabs). */
export const TIGHT_HEAP_SHARE = 0.35;
/** Minimum readable files before tight-heap-share or repeated-copy warnings appear (keeps small repos quiet). */
export const MIN_WARN_READABLE_FILES = 5_000;
/** Share of a reported browser heap limit at which a scan risks running out of memory in the tab. */
export const HIGH_RISK_HEAP_SHARE = 0.75;

/** Repeated-copy detection bounds, verified for zero false positives across 21 ordinary real repositories. */
const MAX_COPY_DEPTH = 3;
const MIN_TOTAL_PER_COPY = 200;
const MIN_READABLE_PER_COPY = 150;
const MIN_OVERLAP = 0.65;
const MIN_JACCARD = 0.5;
const MIN_SHARED_SUBDIRS = 2;
const MIN_SAVED_READABLE = 500;
const MIN_SAVED_SHARE = 0.25;
const MAX_CANDIDATE_FOLDERS = 128;

const MAINLINE_NAMES = new Set(["trunk", "main", "master"]);
const ARCHIVE_CONTAINERS = new Set([
  "branches",
  "branch",
  "releases",
  "release",
  "tags",
  "tag",
  "archive",
  "archives",
  "backup",
  "backups",
  "old"
]);

const byNaturalName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** One group of disjoint folders that repeat the same subtree of relative file paths. */
export interface DuplicateCopyGroup {
  /** All matched copy roots (disjoint antichain, at least 2 folders). */
  readonly roots: readonly string[];
  /** Recommended copy to keep. */
  readonly keep: string;
  /** Sibling copies that "Keep one copy" will add to the leave-out list. */
  readonly leaveOut: readonly string[];
  /** Total kept files inside `leaveOut`. */
  readonly leftOutFiles: number;
  /** Readable kept files inside `leaveOut`. */
  readonly leftOutReadable: number;
  /** Share of all kept readable files that `leaveOut` represents (0..1). */
  readonly shareOfReadable: number;
}

/** Input to {@link evaluateLargeFolderWarning}. */
export interface LargeFolderWarningInput {
  /** Workspace-relative paths of files currently kept (not left out). */
  readonly keptFiles: readonly string[];
  /** True once the leave-out folder walk has finished. */
  readonly ended: boolean;
  /** Whether file names match without regard to case. */
  readonly ignoreCase: boolean;
  /** Browser-reported per-tab JavaScript heap ceiling in bytes, or `null` when unavailable. */
  readonly heapLimitBytes: number | null;
  /** Total on-disk byte size of kept readable files when known without opening handles, else `null`. */
  readonly readableBytes: number | null;
}

/** Evaluated warning state for the Option B banner on the leave-out screen. */
export interface LargeFolderWarning {
  /** `"high"` when estimated memory is near or past the reported tab ceiling; `"caution"` otherwise. */
  readonly severity: "caution" | "high";
  /** Plain-language explanation shown in the banner. */
  readonly message: string;
  /** Estimated tab working memory in bytes. */
  readonly estimatedBytes: number;
  /** Browser-reported heap limit in bytes, or `null` when unavailable. */
  readonly heapLimitBytes: number | null;
  /** Count of kept files with a reader. */
  readonly readableCount: number;
  /** Total count of kept files. */
  readonly keptCount: number;
  /** Largest qualifying repeated-copy group (only computed once `ended` is true), or `null`. */
  readonly copies: DuplicateCopyGroup | null;
  /** One-click action label when `copies` is present (e.g. `"Keep one copy: WebsitePanel/Trunk"`). */
  readonly keepOneLabel: string | null;
  /** Tooltip describing how many folders and files the one-click button leaves out. */
  readonly keepOneTitle: string | null;
}

interface PerformanceWithMemory extends Performance {
  readonly memory?: {
    readonly jsHeapSizeLimit?: number;
  };
}

/**
 * Reads Chromium's per-tab JavaScript heap limit when exposed, or returns `null` in browsers that do not report it.
 * Never invents or guesses a ceiling.
 */
export function readBrowserHeapLimit(
  perf: PerformanceWithMemory | undefined = typeof performance !== "undefined" ? performance : undefined
): number | null {
  const limit = perf?.memory?.jsHeapSizeLimit;
  return typeof limit === "number" && Number.isFinite(limit) && limit > 0 ? limit : null;
}

/** Estimates combined working memory (worker scan + opened graph) in bytes from kept file counts. */
export function estimateScanMemoryBytes(readableCount: number, keptCount: number): number {
  const safeReadable = Math.max(0, readableCount);
  const safeOther = Math.max(0, keptCount - safeReadable);
  return SCAN_BASE_MEMORY_BYTES + safeReadable * BYTES_PER_READABLE_FILE + safeOther * BYTES_PER_OTHER_KEPT_FILE;
}

/** Formats a byte count cleanly for human prose (`"850 MB"` below 1 GiB, `"1.6 GB"` at or above 1 GiB). */
export function formatMemorySize(bytes: number): string {
  if (bytes >= GIB) return `${(bytes / GIB).toFixed(1)} GB`;
  const mib = Math.max(1, Math.round(bytes / MIB));
  return `${mib.toLocaleString()} MB`;
}

const depthOf = (folder: string): number => {
  let depth = 1;
  for (let i = 0; i < folder.length; i += 1) if (folder.charCodeAt(i) === 47) depth += 1;
  return depth;
};

const isAncestorOrSame = (a: string, b: string): boolean => a === b || b.startsWith(`${a}/`) || a.startsWith(`${b}/`);

/**
 * Ranks candidate copies of one tree so the most sensible copy is proposed to keep:
 * 1. Mainline name (`Trunk`, `Main`, `Master`) outside branch/release/archive containers.
 * 2. Any folder outside branch/release/archive containers.
 * 3. Folders inside branch/release/archive containers.
 * Within a tier: shallowest depth, then most readable files, then latest natural name (so `v2.0` beats `v1.0`).
 */
function copyKeepTier(folder: string): number {
  const parts = folder.split("/");
  const base = parts[parts.length - 1].toLowerCase();
  const inArchiveContainer = parts.slice(0, -1).some((segment) => ARCHIVE_CONTAINERS.has(segment.toLowerCase()));
  if (!inArchiveContainer && MAINLINE_NAMES.has(base)) return 0;
  if (!inArchiveContainer) return 1;
  return 2;
}

/**
 * Detects disjoint folder roots (depth 1..4) that repeat the same codebase tree by relative file path.
 *
 * A pair of non-nested folders matches only when:
 * - each holds at least 200 kept files and at least 150 readable files,
 * - they share at least 65% of the smaller folder's relative paths and at least 50% of their union (Jaccard), and
 * - their shared paths span at least 2 distinct relative subdirectories (ruling out flat layer/provider folders).
 *
 * Only clusters whose extra copies account for at least 500 readable files AND at least 25% of all readable files in
 * the scanned folder are returned, sorted by largest readable-file savings first.
 */
export function detectDuplicateTreeCopies(keptFiles: readonly string[], ignoreCase = true): DuplicateCopyGroup[] {
  if (keptFiles.length < MIN_TOTAL_PER_COPY * 2) return [];

  // Pass 1: count kept & readable files per ancestor folder (depth 1..MAX_COPY_DEPTH) without slicing relative paths.
  let totalReadable = 0;
  const folderTotal = new Map<string, number>();
  const folderReadable = new Map<string, number>();

  for (const file of keptFiles) {
    const readable = hasReader(file);
    if (readable) totalReadable += 1;
    let slash = file.indexOf("/");
    let depth = 0;
    while (slash !== -1 && depth < MAX_COPY_DEPTH) {
      depth += 1;
      const folder = file.slice(0, slash);
      folderTotal.set(folder, (folderTotal.get(folder) ?? 0) + 1);
      if (readable) folderReadable.set(folder, (folderReadable.get(folder) ?? 0) + 1);
      slash = file.indexOf("/", slash + 1);
    }
  }

  if (totalReadable < MIN_SAVED_READABLE) return [];

  let candidates: string[] = [];
  for (const [folder, total] of folderTotal) {
    if (total >= MIN_TOTAL_PER_COPY && (folderReadable.get(folder) ?? 0) >= MIN_READABLE_PER_COPY) {
      candidates.push(folder);
    }
  }
  if (candidates.length < 2) return [];

  // Cap pathological trees to the largest candidate folders first, then sort shallowest-first for maximal roots.
  if (candidates.length > MAX_CANDIDATE_FOLDERS) {
    candidates.sort((a, b) => (folderReadable.get(b) ?? 0) - (folderReadable.get(a) ?? 0) || (a < b ? -1 : 1));
    candidates = candidates.slice(0, MAX_CANDIDATE_FOLDERS);
  }
  candidates.sort((a, b) => depthOf(a) - depthOf(b) || (a < b ? -1 : a > b ? 1 : 0));

  const candidateIndex = new Map<string, number>(candidates.map((folder, index) => [folder, index]));
  const n = candidates.length;
  const candidateSets: Array<Set<string>> = Array.from({ length: n }, () => new Set<string>());

  // Pass 2: collect relative readable-file paths only for qualifying candidate folders.
  // Comparing readable source files (rather than shared image/asset packs) is both faster and truer to scan cost.
  for (const file of keptFiles) {
    if (!hasReader(file)) continue;
    let slash = file.indexOf("/");
    let depth = 0;
    while (slash !== -1 && depth < MAX_COPY_DEPTH) {
      depth += 1;
      const idx = candidateIndex.get(file.slice(0, slash));
      if (idx !== undefined) {
        const rel = file.slice(slash + 1);
        candidateSets[idx].add(ignoreCase ? rel.toLowerCase() : rel);
      }
      slash = file.indexOf("/", slash + 1);
    }
  }

  // Inverted index from relative path -> candidate folder indices that contain it.
  const relToCands = new Map<string, number[]>();
  for (let i = 0; i < n; i += 1) {
    for (const rel of candidateSets[i]) {
      let list = relToCands.get(rel);
      if (!list) {
        list = [];
        relToCands.set(rel, list);
      }
      list.push(i);
    }
  }

  // Count shared relative paths and distinct shared subdirectories between non-nested candidate pairs.
  const sharedCounts = new Map<number, number>();
  const sharedSubdirs = new Map<number, Set<string>>();
  for (const [rel, list] of relToCands) {
    if (list.length < 2) continue;
    const slash = rel.lastIndexOf("/");
    const subdir = slash === -1 ? "" : rel.slice(0, slash);
    for (let a = 0; a < list.length; a += 1) {
      const ia = list[a];
      for (let b = a + 1; b < list.length; b += 1) {
        const ib = list[b];
        const pairKey = ia * n + ib;
        sharedCounts.set(pairKey, (sharedCounts.get(pairKey) ?? 0) + 1);
        if (subdir) {
          let dirs = sharedSubdirs.get(pairKey);
          if (!dirs) {
            dirs = new Set<string>();
            sharedSubdirs.set(pairKey, dirs);
          }
          if (dirs.size < MIN_SHARED_SUBDIRS) dirs.add(subdir);
        }
      }
    }
  }

  const adj = new Map<number, number[]>();
  for (const [pairKey, shared] of sharedCounts) {
    const ia = Math.floor(pairKey / n);
    const ib = pairKey % n;
    const fa = candidates[ia];
    const fb = candidates[ib];
    if (isAncestorOrSame(fa, fb)) continue;
    if ((sharedSubdirs.get(pairKey)?.size ?? 0) < MIN_SHARED_SUBDIRS) continue;
    const sizeA = candidateSets[ia].size;
    const sizeB = candidateSets[ib].size;
    const overlap = shared / Math.min(sizeA, sizeB);
    const jaccard = shared / (sizeA + sizeB - shared);
    if (overlap >= MIN_OVERLAP && jaccard >= MIN_JACCARD) {
      let listA = adj.get(ia);
      if (!listA) {
        listA = [];
        adj.set(ia, listA);
      }
      let listB = adj.get(ib);
      if (!listB) {
        listB = [];
        adj.set(ib, listB);
      }
      listA.push(ib);
      listB.push(ia);
    }
  }

  const visited = new Set<number>();
  const rawClusters: Array<DuplicateCopyGroup & { avgDepth: number }> = [];

  for (let i = 0; i < n; i += 1) {
    if (visited.has(i) || !adj.has(i)) continue;
    const component: number[] = [];
    const queue = [i];
    visited.add(i);
    while (queue.length > 0) {
      const current = queue.shift()!;
      component.push(current);
      for (const next of adj.get(current) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }

    const roots = component
      .map((idx) => candidates[idx])
      .sort((a, b) => depthOf(a) - depthOf(b) || (a < b ? -1 : a > b ? 1 : 0));

    // Keep only an antichain within this component (no root nested inside another root in the same component).
    const cleanRoots: string[] = [];
    for (const root of roots) {
      if (cleanRoots.some((earlier) => root.startsWith(`${earlier}/`))) continue;
      cleanRoots.push(root);
    }
    if (cleanRoots.length < 2) continue;

    const ranked = [...cleanRoots].sort((a, b) => {
      const tierDiff = copyKeepTier(a) - copyKeepTier(b);
      if (tierDiff !== 0) return tierDiff;
      const depthDiff = depthOf(a) - depthOf(b);
      if (depthDiff !== 0) return depthDiff;
      const readableDiff = (folderReadable.get(b) ?? 0) - (folderReadable.get(a) ?? 0);
      if (readableDiff !== 0) return readableDiff;
      return byNaturalName.compare(b, a);
    });

    const keep = ranked[0];
    const leaveOut = ranked.slice(1).sort((a, b) => byNaturalName.compare(a, b));
    const leftOutFiles = leaveOut.reduce((sum, folder) => sum + (folderTotal.get(folder) ?? 0), 0);
    const leftOutReadable = leaveOut.reduce((sum, folder) => sum + (folderReadable.get(folder) ?? 0), 0);
    const shareOfReadable = totalReadable > 0 ? leftOutReadable / totalReadable : 0;

    if (leftOutReadable >= MIN_SAVED_READABLE && shareOfReadable >= MIN_SAVED_SHARE) {
      const avgDepth = cleanRoots.reduce((sum, folder) => sum + depthOf(folder), 0) / cleanRoots.length;
      rawClusters.push({
        roots: cleanRoots,
        keep,
        leaveOut,
        leftOutFiles,
        leftOutReadable,
        shareOfReadable,
        avgDepth
      });
    }
  }

  // Prefer the cluster that eliminates the most duplicate readable files first (so true multi-copy roots like
  // Trunk + Branches/1.0 + Branches/2.0 + Releases/1.0 always beat accidental container matches like Branches vs
  // Releases that happen to share one version folder name); break ties by shallowest average depth so outer roots
  // always beat their own subdirectories.
  rawClusters.sort((a, b) => b.leftOutReadable - a.leftOutReadable || a.avgDepth - b.avgDepth);

  const chosenRoots: string[] = [];
  const clusters: DuplicateCopyGroup[] = [];
  for (const candidate of rawClusters) {
    if (candidate.roots.some((root) => chosenRoots.some((chosen) => isAncestorOrSame(root, chosen)))) continue;
    chosenRoots.push(...candidate.roots);
    const { avgDepth: _ignored, ...group } = candidate;
    clusters.push(group);
  }

  return clusters;
}

/**
 * Evaluates whether the leave-out screen should display the Option B large-folder warning banner, and builds the
 * honest plain-language message and optional `"Keep one copy"` action.
 */
export function evaluateLargeFolderWarning(input: LargeFolderWarningInput): LargeFolderWarning | null {
  const keptCount = input.keptFiles.length;
  let readableCount = 0;
  for (const file of input.keptFiles) {
    if (hasReader(file)) readableCount += 1;
  }

  const estimatedBytes = estimateScanMemoryBytes(readableCount, keptCount);
  const heapLimitBytes =
    input.heapLimitBytes !== null && Number.isFinite(input.heapLimitBytes) && input.heapLimitBytes > 0
      ? input.heapLimitBytes
      : null;

  const exceedsScale = readableCount >= LARGE_READABLE_THRESHOLD || keptCount >= LARGE_KEPT_THRESHOLD;
  const tightForHeap =
    heapLimitBytes !== null &&
    readableCount >= MIN_WARN_READABLE_FILES &&
    estimatedBytes >= heapLimitBytes * TIGHT_HEAP_SHARE;

  // Only pay for duplicate-tree detection once the walk has ended and the folder is large enough to warn.
  const copies =
    input.ended && (exceedsScale || tightForHeap || readableCount >= MIN_WARN_READABLE_FILES)
      ? (detectDuplicateTreeCopies(input.keptFiles, input.ignoreCase)[0] ?? null)
      : null;

  const largeDuplicateExport = copies !== null && readableCount >= MIN_WARN_READABLE_FILES;

  if (!exceedsScale && !tightForHeap && !largeDuplicateExport) {
    return null;
  }

  const highRisk = heapLimitBytes !== null && estimatedBytes >= heapLimitBytes * HIGH_RISK_HEAP_SHARE;
  const severity: "caution" | "high" = highRisk ? "high" : "caution";

  const readableLabel = `${readableCount.toLocaleString()} ${readableCount === 1 ? "file" : "files"} to read`;
  const estText = formatMemorySize(estimatedBytes);

  let lead: string;
  if (heapLimitBytes !== null) {
    const limitText = formatMemorySize(heapLimitBytes);
    if (estimatedBytes > heapLimitBytes) {
      lead = `May run out of memory in this tab: ${readableLabel} (roughly ${estText} \u2014 more than this tab's ${limitText} limit)`;
    } else if (highRisk) {
      lead = `May run out of memory in this tab: ${readableLabel} (roughly ${estText} against this tab's ${limitText} limit)`;
    } else {
      lead = `Large folder for a browser tab: ${readableLabel} (roughly ${estText} of this tab's ${limitText} limit)`;
    }
  } else {
    const parts: string[] = [];
    if (keptCount > readableCount) parts.push(`${keptCount.toLocaleString()} kept`);
    if (input.readableBytes !== null && Number.isFinite(input.readableBytes) && input.readableBytes > 0) {
      parts.push(`${formatMemorySize(input.readableBytes)} of text`);
    }
    const detail = parts.length > 0 ? ` (${parts.join(", ")})` : "";
    lead = `Large folder for a browser tab: ${readableLabel}${detail}`;
  }

  let message: string;
  let keepOneLabel: string | null = null;
  let keepOneTitle: string | null = null;

  if (copies) {
    const extraCount = copies.leaveOut.length;
    const copyNoun = extraCount === 1 ? "copy" : "copies";
    message = `${lead}, with ${extraCount.toLocaleString()} other ${copyNoun} of ${copies.keep}.`;
    keepOneLabel = `Keep one copy: ${copies.keep}`;
    keepOneTitle = `Leave out ${extraCount.toLocaleString()} duplicate ${extraCount === 1 ? "folder" : "folders"} (${copies.leftOutFiles.toLocaleString()} files)`;
  } else {
    message = `${lead}. Leave out folders you do not need to speed up the scan.`;
  }

  return {
    severity,
    message,
    estimatedBytes,
    heapLimitBytes,
    readableCount,
    keptCount,
    copies,
    keepOneLabel,
    keepOneTitle
  };
}
