/**
 * Shared presentation helpers for separately versioned nested repositories and git submodules
 * discovered inside a scan (`NestedRepository`, stored-form `LAYOUT_VERSION = 6`).
 *
 * Keeps the single `─○─` commit-pin glyph, honest status wording (never fabricating nested HEAD
 * or dirty counts without running `git -C`), and longest-prefix piece-ownership matching in one
 * place so World Map, 2D/3D Local Map, Knowledge Center, and History stay consistent and incur
 * zero DOM or pixel cost when `nestedRepositories` is absent or empty.
 *
 * @module nested-repos
 */

import type { NestedRepository } from "@live-documentation/stored-form";

export type { NestedRepository };

/** Inner SVG primitives for the compact `─○─` hollow-dot revision glyph (`viewBox="0 0 14 10"`). */
export const NESTED_REPO_GLYPH_PATHS =
  '<line x1="1" y1="5" x2="4.4" y2="5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>'
  + '<circle cx="7" cy="5" r="2.4" fill="none" stroke="currentColor" stroke-width="1.3"/>'
  + '<line x1="9.6" y1="5" x2="13" y2="5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>';

/** Inline HTML markup for a decorative `─○─` revision glyph styled via `currentColor`. */
export function nestedRepoGlyphMarkup(className = "nested-repo-glyph"): string {
  return `<svg class="${className}" viewBox="0 0 14 10" width="14" height="10" fill="none" aria-hidden="true">${NESTED_REPO_GLYPH_PATHS}</svg>`;
}

/** Normalizes a workspace-relative folder path for exact and prefix matching (`.` maps to `""`). */
export function normalizeRepoPath(raw: string): string {
  const clean = raw.replace(/\\/gu, "/").replace(/^\.\//u, "").replace(/\/+$/u, "");
  return clean === "." ? "" : clean;
}

/** Formats the exact honest status line for a nested repository or submodule without guessing nested Git state. */
export function formatNestedRepoStatus(repo: NestedRepository, parentName = "parent"): string {
  const sha = repo.pinnedSha ? repo.pinnedSha.slice(0, 8) : undefined;
  if (repo.state === "empty") {
    return sha ? `Not checked out · pinned ${sha}` : "Not checked out";
  }
  if (repo.kind === "submodule") {
    if (sha) {
      const parent = parentName.trim() || "parent";
      return `Pinned by ${parent} · ${sha} · working copy not diffed`;
    }
    return "Submodule · working copy not diffed";
  }
  return "Separate repository · working copy not diffed";
}

/** Formats the muted History step-panel note reminding readers that nested repositories are not replayed. */
export function formatNestedRepoHistoryNote(count: number): string {
  if (count <= 0) {
    return "";
  }
  return `${count.toLocaleString("en-US")} nested repository ${count === 1 ? "folder follows a separate history" : "folders follow separate histories"} — not replayed here`;
}

/**
 * Assigns each nested repository strictly to its deepest owning World Map piece using longest-prefix
 * folder matching (matching `countPinsByPiece`), so single-scan `From: .` pieces receive every nested
 * repo while carved `From: sub/` boards never duplicate a repo onto an enclosing fallback piece.
 */
export function assignNestedReposToPieces(
  pieces: ReadonlyArray<{ name: string; folder?: string }>,
  repos: readonly NestedRepository[] | undefined
): Map<string, NestedRepository[]> {
  const assigned = new Map<string, NestedRepository[]>();
  if (!repos || repos.length === 0) {
    return assigned;
  }
  const normalized = pieces
    .filter((piece): piece is { name: string; folder: string } => piece.folder !== undefined)
    .map((piece) => ({ name: piece.name, folder: normalizeRepoPath(piece.folder) }));
  if (normalized.length === 0) {
    return assigned;
  }
  for (const repo of repos) {
    const clean = normalizeRepoPath(repo.path);
    if (!clean) {
      continue;
    }
    let bestName: string | undefined;
    let bestLength = -1;
    for (const piece of normalized) {
      const matches = piece.folder === ""
        ? true
        : clean === piece.folder || clean.startsWith(`${piece.folder}/`);
      if (matches && piece.folder.length > bestLength) {
        bestLength = piece.folder.length;
        bestName = piece.name;
      }
    }
    if (bestName !== undefined) {
      let list = assigned.get(bestName);
      if (!list) {
        list = [];
        assigned.set(bestName, list);
      }
      list.push(repo);
    }
  }
  return assigned;
}

/** Indexes nested repositories by normalized canonical directory path. */
export function indexNestedReposByPath(repos: readonly NestedRepository[] | undefined): Map<string, NestedRepository> {
  const map = new Map<string, NestedRepository>();
  if (!repos || repos.length === 0) {
    return map;
  }
  for (const repo of repos) {
    const clean = normalizeRepoPath(repo.path);
    if (clean) {
      map.set(clean, repo);
    }
  }
  return map;
}

/** Returns the normalized parent directory of a workspace-relative path (`""` for top-level entries). */
export function parentRepoPath(raw: string): string {
  const clean = normalizeRepoPath(raw);
  const slash = clean.lastIndexOf("/");
  return slash < 0 ? "" : clean.slice(0, slash);
}

/** Returns the trailing folder segment of a workspace-relative path. */
export function leafRepoName(raw: string): string {
  const clean = normalizeRepoPath(raw);
  const slash = clean.lastIndexOf("/");
  return slash < 0 ? clean : clean.slice(slash + 1);
}

/** Groups empty (uninitialized) nested repositories by their immediate normalized parent directory. */
export function emptyNestedReposByParent(repos: readonly NestedRepository[] | undefined): Map<string, NestedRepository[]> {
  const grouped = new Map<string, NestedRepository[]>();
  if (!repos || repos.length === 0) {
    return grouped;
  }
  for (const repo of repos) {
    if (repo.state !== "empty") {
      continue;
    }
    const clean = normalizeRepoPath(repo.path);
    if (!clean) {
      continue;
    }
    const parent = parentRepoPath(clean);
    let list = grouped.get(parent);
    if (!list) {
      list = [];
      grouped.set(parent, list);
    }
    list.push(repo);
  }
  return grouped;
}

/** An empty (uninitialized) nested repository hosted on its nearest rendered ancestor directory (or `""` root). */
export interface HostedEmptyNestedRepo {
  repo: NestedRepository;
  /** Path relative to the hosting container (`"missing-sdk"` on `"vendor"`, `"vendor/missing-sdk"` on `""`). */
  label: string;
}

/**
 * Assigns each empty (uninitialized) nested repository to its deepest ancestor directory present in
 * `availableDirs`, falling back to `""` (root) when intermediate folders hold no rendered files.
 */
export function assignEmptyNestedReposToContainers(
  repos: readonly NestedRepository[] | undefined,
  availableDirs: ReadonlySet<string>
): Map<string, HostedEmptyNestedRepo[]> {
  const hosted = new Map<string, HostedEmptyNestedRepo[]>();
  if (!repos || repos.length === 0) {
    return hosted;
  }
  for (const repo of repos) {
    if (repo.state !== "empty") {
      continue;
    }
    const clean = normalizeRepoPath(repo.path);
    if (!clean) {
      continue;
    }
    let container = parentRepoPath(clean);
    while (container !== "" && !availableDirs.has(container)) {
      container = parentRepoPath(container);
    }
    const label = container === "" ? clean : clean.slice(container.length + 1);
    let list = hosted.get(container);
    if (!list) {
      list = [];
      hosted.set(container, list);
    }
    list.push({ repo, label });
  }
  return hosted;
}
