/**
 * Pure sanitized display name for the scan root shared between static site builds
 * (`staticBuilder.ts`) and Explorer client views (`client/root-name.ts`).
 *
 * Never falls back to `"Scan root"` and never exposes an absolute machine path,
 * path separators, control characters, or Unicode bidirectional overrides.
 *
 * @module rootName
 */

/** Minimal bundle shape needed to derive a display name for the scan root. */
export interface RootNameBundle {
  folderName?: string;
  board?: {
    path?: string;
    text?: string;
    title?: string;
  };
}

/** Minimal embedded scan metadata shape needed to derive a display name for the scan root. */
export interface RootNameMeta {
  folderName?: string;
  folders?: readonly string[];
}

/** Control characters (`< 0x20`, DEL, C1) and Unicode bidi overrides forbidden in displayed folder labels. */
// eslint-disable-next-line no-control-regex
const UNSAFE_LABEL_CHARS = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;

/**
 * Strips path prefixes, control bytes, and bidi overrides from a raw folder label,
 * returning only the final safe basename segment (or `""` when nothing safe remains).
 */
export function sanitizeFolderLabel(raw: string | undefined): string {
  if (!raw) return "";
  const cleaned = raw.replace(UNSAFE_LABEL_CHARS, "").trim();
  if (!cleaned) return "";
  const segments = cleaned.split(/[/\\]+/u).map(segment => segment.trim()).filter(segment => segment.length > 0 && segment !== "." && segment !== "..");
  if (segments.length === 0) return "";
  return segments[segments.length - 1];
}

/** Extracts the `# Title` heading from a board's Markdown text when present. */
function boardTitleOf(board: RootNameBundle["board"]): string | undefined {
  if (!board) return undefined;
  if (board.title) return board.title;
  if (!board.text) return undefined;
  const heading = /^#\s+(.+)$/mu.exec(board.text);
  return heading ? heading[1].trim() : undefined;
}

/**
 * Derives the sanitized basename for the scan root:
 * 1. `meta.folderName` (single-file / scanned-in-page metadata)
 * 2. `meta.folders[0]` when a single folder is listed
 * 3. `bundle.folderName` (static site build basename)
 * 4. `bundle.board` title when present and safe
 * 5. `"."` when genuinely unknown (never `"Scan root"`).
 */
export function rootDisplayName(bundle?: RootNameBundle | null, meta?: RootNameMeta | null): string {
  const candidates: Array<string | undefined> = [
    meta?.folderName,
    meta?.folders?.length === 1 ? meta.folders[0] : undefined,
    bundle?.folderName,
    boardTitleOf(bundle?.board)
  ];
  for (const candidate of candidates) {
    const safe = sanitizeFolderLabel(candidate);
    if (safe) return safe;
  }
  return ".";
}

/** Full display label for a workspace-relative directory path, replacing `""` with `rootName`. */
export function displayDirectoryName(directoryPath: string, rootName: string): string {
  return directoryPath || rootName || ".";
}

/** Short (last-segment) display label for a workspace-relative directory path, replacing `""` with `rootName`. */
export function shortDirectoryName(directoryPath: string, rootName: string): string {
  if (!directoryPath) return rootName || ".";
  const trimmed = directoryPath.replace(/\/+$/u, "");
  return trimmed.split("/").pop() || rootName || ".";
}
