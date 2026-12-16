/**
 * The scales from the outside in, as the top bar's breadcrumb shows them: one crumb for each place a press can go out
 * to, the innermost the place shown. On the Local Map, the World Map's crumb when the bundle carries a board, then the
 * root folder's sanitized basename, then each directory down to the subject, then the subject file. Each crumb's words
 * are names the scan gives (a directory's or a file's own name).
 *
 * Pure-function module: no DOM.
 *
 * @module frame-crumbs
 */

import type { ViewName } from "../types";

/** What the Local Map is about: a file or a directory, by its path from the scan root ("" is the root). */
export type CrumbSubject = { kind: "file" | "directory"; path: string };

/** One crumb: a view, the root folder or a directory, or the subject file. */
export type Crumb =
  | { kind: "view"; view: Exclude<ViewName, "map">; current: boolean }
  | { kind: "directory"; path: string; name: string; current: boolean }
  | { kind: "file"; path: string; name: string; current: true };

/** What the crumbs are read from: the view shown, whether there is a World Map to go out to, the subject, and the root folder's real name. */
export interface CrumbInput {
  view: ViewName;
  hasBoard: boolean;
  subject: CrumbSubject | null;
  /** Sanitized display basename for the scan root (defaults to `"."`). */
  rootName?: string;
}

/** The crumbs, outermost first; the last is always the place shown. */
export function crumbsOf({ view, hasBoard, subject, rootName = "." }: CrumbInput): Crumb[] {
  if (view === "sources") {
    return hasBoard
      ? [{ kind: "view", view: "world", current: false }, { kind: "view", view: "sources", current: true }]
      : [{ kind: "view", view: "sources", current: true }];
  }
  const crumbs: Crumb[] = [];
  if (hasBoard || view === "world") crumbs.push({ kind: "view", view: "world", current: view === "world" });
  if (view !== "map") return crumbs;
  const path = subject?.path.replace(/^\/+|\/+$/g, "") ?? "";
  const parts = path ? path.split("/") : [];
  const directories = subject?.kind === "file" ? parts.slice(0, -1) : parts;
  crumbs.push({ kind: "directory", path: "", name: rootName || ".", current: directories.length === 0 && subject?.kind !== "file" });
  directories.forEach((name, index) => {
    crumbs.push({ kind: "directory", path: directories.slice(0, index + 1).join("/"), name, current: index === directories.length - 1 && subject?.kind !== "file" });
  });
  if (subject?.kind === "file" && parts.length) crumbs.push({ kind: "file", path, name: parts.at(-1)!, current: true });
  return crumbs;
}

/** The crumb a narrow window's back chevron goes out to: the one before the place shown, or none at the outermost. */
export function outwardCrumb(crumbs: readonly Crumb[]): Crumb | null {
  return crumbs.length > 1 ? crumbs[crumbs.length - 2] : null;
}
