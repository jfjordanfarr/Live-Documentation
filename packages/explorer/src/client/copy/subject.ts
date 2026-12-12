/**
 * What a thing on the page copies. One answer, read by the keyboard's copy (Ctrl+C or Cmd+C with nothing selected,
 * `keyboard.ts`) and by the menus' Copy entries, so that the two can never disagree. The text is the command line's own
 * form of the thing: a file's workspace-relative path, `path#Symbol` for a symbol it exposes, a directory's path (`.`
 * for the scan root), as `npm run live-documentation:link -- --pin <path>[#Symbol]` and `--open <directory>` take them.
 */

import { INTERNAL_SYMBOL } from "../views/pin-state";

/** A thing that a copy names. A World Map thing with no folder, or a region, is named by its board name alone. */
export type CopySubject =
  | { kind: "file"; path: string }
  | { kind: "symbol"; path: string; symbol: string }
  | { kind: "directory"; path: string }
  | { kind: "named"; name: string };

/** What an element's marks say: a subject; a World Map piece, which the page resolves to its folder; a thing that copies nothing; or not a thing at all. */
export type MarkedSubject =
  | { kind: "subject"; subject: CopySubject }
  | { kind: "piece"; name: string }
  | { kind: "node"; id: string; symbol?: string }
  | { kind: "none" };

/** The marks of one element, read without a document: its attributes and its classes. */
export interface Marks {
  attribute(name: string): string | null;
  hasClass(name: string): boolean;
}

/** A menu's copy entry: its words and the text it puts on the clipboard. */
export interface CopyCommand {
  label: string;
  text: string;
}

const baseName = (path: string): string => path.slice(path.lastIndexOf("/") + 1) || path;

/** The text a copy of the thing puts on the clipboard, in the command line's form. */
export function copyText(subject: CopySubject): string {
  switch (subject.kind) {
    case "file": return subject.path;
    // Internals are a file's own parts, which no `#Symbol` names at the command line: the file stands for them.
    case "symbol": return subject.symbol === INTERNAL_SYMBOL ? subject.path : `${subject.path}#${subject.symbol}`;
    case "directory": return subject.path || ".";
    case "named": return subject.name;
  }
}

/** The thing's own name: a file's or directory's last segment, a symbol's name, a board thing's name. */
export function copyName(subject: CopySubject): string {
  switch (subject.kind) {
    case "file": return baseName(subject.path);
    case "symbol": return subject.symbol === INTERNAL_SYMBOL ? baseName(subject.path) : subject.symbol;
    case "directory": return subject.path ? baseName(subject.path) : ".";
    case "named": return subject.name;
  }
}

/**
 * The menu's copy entries for a thing, in their order: the command line's form first (Copy path, or Copy reference for a
 * symbol), then Copy name where the name is not the same text.
 */
export function copyCommands(subject: CopySubject): CopyCommand[] {
  const text = copyText(subject);
  const name = copyName(subject);
  const first: CopyCommand = subject.kind === "named" ? { label: "Copy name", text }
    : { label: subject.kind === "symbol" && subject.symbol !== INTERNAL_SYMBOL ? "Copy reference" : "Copy path", text };
  return name === text ? [first] : [first, { label: "Copy name", text: name }];
}

/**
 * What one element's marks say it stands for, or `undefined` when it is not a thing and the walk goes on to its parent.
 * The marks are the page's own: a panel's `data-copy-*`, a link's or a row's `data-node-id` (with `data-symbol`), a 2D
 * card's `data-id`, a hidden cell's `data-kind` and `data-path`, a directory's `data-directory`, and the World Map's
 * pieces, regions and links. A named address or connection can supply its own text. Otherwise stop at the
 * door or wire so the gesture never copies the thing behind it.
 */
export function subjectOfMarks(marks: Marks): MarkedSubject | undefined {
  const attribute = (name: string): string | null => marks.attribute(name);
  const name = attribute("data-copy-name");
  if (name) return { kind: "subject", subject: { kind: "named", name } };
  const copyFile = attribute("data-copy-file");
  if (copyFile !== null) {
    const symbol = attribute("data-copy-symbol");
    return { kind: "subject", subject: symbol ? { kind: "symbol", path: copyFile, symbol } : { kind: "file", path: copyFile } };
  }
  const copyDirectory = attribute("data-copy-directory");
  if (copyDirectory !== null) return { kind: "subject", subject: { kind: "directory", path: copyDirectory } };
  const nodeId = attribute("data-node-id");
  if (nodeId) {
    const symbol = attribute("data-symbol");
    return symbol ? { kind: "node", id: nodeId, symbol } : { kind: "node", id: nodeId };
  }
  const cardId = marks.hasClass("node-card") ? attribute("data-id") : null;
  if (cardId) return { kind: "node", id: cardId };
  if (marks.hasClass("local-cells-picker__item")) {
    const path = attribute("data-path");
    if (path !== null) return { kind: "subject", subject: attribute("data-kind") === "directory" ? { kind: "directory", path } : { kind: "file", path } };
  }
  const directory = attribute("data-directory");
  if (directory !== null) return { kind: "subject", subject: { kind: "directory", path: directory } };
  // The World Map.
  if (["data-door", "data-road", "data-crossing", "data-token", "data-open-road"].some(name => attribute(name) !== null) || marks.hasClass("w-doorlabel")) {
    return { kind: "none" };
  }
  // A file named by its path: Knowledge Sources' groups, the history panel's files, the World Map panel's file links;
  // and a bundled document, in the reader's tree and its links.
  const file = attribute("data-file") ?? attribute("data-doc-path");
  if (file) return { kind: "subject", subject: { kind: "file", path: file } };
  const pinKind = attribute("data-pin-kind");
  const pinId = attribute("data-pin-id");
  if (pinKind && pinId) return pinKind === "piece" ? { kind: "piece", name: pinId } : pinKind === "region" ? { kind: "subject", subject: { kind: "named", name: pinId } } : { kind: "none" };
  const piece = attribute("data-focus") ?? attribute("data-piece") ?? attribute("data-open");
  if (piece) return { kind: "piece", name: piece };
  const region = attribute("data-region");
  if (region) return { kind: "subject", subject: { kind: "named", name: region } };
  return undefined;
}

/** A World Map piece: its folder where it has one, which the Local Map opens; else its board name. */
export function pieceSubject(name: string, folder: string | undefined): CopySubject {
  return folder !== undefined ? { kind: "directory", path: folder } : { kind: "named", name };
}
