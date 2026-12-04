/**
 * A page's own `<script>` blocks, read by the script reader as the page's own script.
 *
 * @remarks
 * A page of `.html`, Web Forms (`.aspx`, `.ascx`, `.master`) or Razor (`.cshtml`) writes much of its script inside its
 * own markup. Each block a browser runs as script is parsed by the TypeScript compiler as a classic script of its own,
 * placed at its lines in the page, so that what the script reader finds in it (the routes it calls, by
 * `heuristics/routes.ts`'s rule for a `.js` file) is found the same way and stands at the page's own lines.
 *
 * What the server writes into a block before the browser sees it is not script: each `<%= … %>`, `<%: … %>`,
 * `<%# … %>` and `<%$ … %>` of Web Forms and each Razor expression (`@Model.X`, `@Url.Action(…)`, `@( … )`) stands as
 * `{}`, the hole the route rule already leaves unjoined inside a URL, and each code block (`<% … %>`, `@{ … }`, a
 * Razor statement's head such as `@if (…)`) as nothing, its lines kept. A block is script when its `type` is none, a
 * JavaScript MIME type or `module`, its `language` (where written) names JavaScript, and it has no `src` (whose own text
 * a browser does not run) and no `runat="server"` (the server's code).
 *
 * @module
 */

import ts from "typescript";

import { compareText } from "../../tooling/compareText";
import type { DependencyEntry, WorkspaceSymbolIndex } from "../coreTypes";
import { inferRouteDependencies } from "../heuristics/routes";
import type { WorkspaceFileIndex } from "./index";
import { scriptElements } from "./markupText";

/** How the server writes into a page: not at all, Web Forms' `<% … %>`, or Razor's `@`. */
export type MarkupDialect = "html" | "webforms" | "razor";

/** The `type` values a browser runs as script (WHATWG HTML, "JavaScript MIME type essence match"), and `module`. */
const SCRIPT_TYPES: ReadonlySet<string> = new Set([
  "", "module", "application/ecmascript", "application/javascript", "application/x-ecmascript", "application/x-javascript",
  "text/ecmascript", "text/javascript", "text/javascript1.0", "text/javascript1.1", "text/javascript1.2",
  "text/javascript1.3", "text/javascript1.4", "text/javascript1.5", "text/jscript", "text/livescript",
  "text/x-ecmascript", "text/x-javascript"
]);

/** A start tag's attributes by lower-cased name, each value as written without its quotes. */
export function tagAttributes(attributes: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const match of attributes.matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/gu)) {
    const name = match[1].toLowerCase();
    if (!found.has(name)) found.set(name, match[2] ?? match[3] ?? match[4] ?? "");
  }
  return found;
}

/** Whether a `<script>` element's own text is script a browser runs, by its attributes. */
export function runsAsScript(attributes: ReadonlyMap<string, string>): boolean {
  if (attributes.has("src")) return false;
  if ((attributes.get("runat") ?? "").trim().toLowerCase() === "server") return false;
  const type = (attributes.get("type") ?? "").split(";")[0].trim().toLowerCase();
  if (!SCRIPT_TYPES.has(type)) return false;
  const language = attributes.get("language");
  return language === undefined || type !== "" || /^(?:javascript[\d.]*|jscript|ecmascript|livescript)$/iu.test(language.trim());
}

/** A block of script a page writes in its own markup, parsed at its own lines. */
export interface ScriptBlock {
  sourceFile: ts.SourceFile;
}

/**
 * The page's own blocks of script, each parsed as a classic script whose lines are the page's: the block's text,
 * what the server writes into it held as holes ({@link holed}), after as many line breaks as come before it.
 *
 * @param markup - The page's text with its server comments (`<%-- --%>`, `@* *@`) written over, as the markup readers
 * read it, so that a block such a comment holds is none.
 */
export function pageScriptBlocks(markup: string, dialect: MarkupDialect, fileName: string): ScriptBlock[] {
  const blocks: ScriptBlock[] = [];
  for (const element of scriptElements(markup)) {
    if (!runsAsScript(tagAttributes(element.attributes))) continue;
    const before = markup.slice(0, element.start).split("\n").length - 1;
    const text = "\n".repeat(before) + holed(markup.slice(element.start, element.end), dialect);
    blocks.push({ sourceFile: ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS) });
  }
  return blocks;
}

/** The line breaks a piece of text holds, as text: what stands for it keeps the lines after it where they were. */
const linesOf = (text: string): string => "\n".repeat(text.split("\n").length - 1);

/**
 * A block's text with what the server writes into it held apart: each expression as `{}` and each code block as
 * nothing, each keeping its line breaks.
 */
export function holed(text: string, dialect: MarkupDialect): string {
  if (dialect === "webforms") {
    return text.replace(/<%([=:#$]?)([\s\S]*?)(?:%>|$)/gu, (whole, mark: string) => (mark === "" ? "" : "{}") + linesOf(whole));
  }
  if (dialect === "razor") return razorHoled(text);
  return text;
}

const RAZOR_STATEMENTS = /^(?:if|else|for|foreach|while|do|switch|using|lock|try|catch|finally|section|functions|helper|model|inherits|inject|layout|page|addTagHelper|removeTagHelper)\b/u;

/** Razor's `@` transitions in a block's text held apart; an `@` after a letter or digit is text (an address), `@@` is `@`. */
function razorHoled(text: string): string {
  let result = "";
  let at = 0;
  for (let index = text.indexOf("@"); index !== -1; index = text.indexOf("@", at)) {
    result += text.slice(at, index);
    const previous = index > 0 ? text[index - 1] : "";
    const next = text[index + 1] ?? "";
    if (/[\p{L}\p{N}_]/u.test(previous)) {
      result += "@";
      at = index + 1;
    } else if (next === "@") {
      result += "@";
      at = index + 2;
    } else if (next === "(") {
      const end = balanced(text, index + 1);
      result += "{}" + linesOf(text.slice(index, end));
      at = end;
    } else if (next === "{") {
      const end = balanced(text, index + 1);
      result += linesOf(text.slice(index, end));
      at = end;
    } else if (next === ":") {
      at = index + 2;
    } else if (RAZOR_STATEMENTS.test(text.slice(index + 1))) {
      // A statement's head, `@if (…)`, `@foreach (…)`: its braces hold what the browser is sent, which stays.
      let end = index + 1 + (RAZOR_STATEMENTS.exec(text.slice(index + 1))?.[0].length ?? 0);
      while (/\s/u.test(text[end] ?? "") && text[end] !== "\n") end += 1;
      if (text[end] === "(") end = balanced(text, end);
      result += linesOf(text.slice(index, end));
      at = end;
    } else if (/[\p{L}_]/u.test(next)) {
      // An implicit expression: a name, then `.name`, `(…)` and `[…]`, as Razor reads one.
      let end = index + 1;
      for (;;) {
        const name = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(text.slice(end));
        if (name) end += name[0].length;
        if (text[end] === "(" || text[end] === "[") end = balanced(text, end);
        else if (text[end] === "." && /[\p{L}_]/u.test(text[end + 1] ?? "")) end += 1;
        else break;
      }
      result += "{}" + linesOf(text.slice(index, end));
      at = end;
    } else {
      result += "@";
      at = index + 1;
    }
  }
  return result + text.slice(at);
}

/** The index just past the bracket that closes the one at `open`, C#'s strings and characters passed over; the text's end when none does. */
function balanced(text: string, open: number): number {
  const pairs: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
  const closing: string[] = [];
  for (let index = open; index < text.length; index += 1) {
    const char = text[index];
    if (char === "\"" || char === "'") {
      for (index += 1; index < text.length && text[index] !== char; index += 1) if (text[index] === "\\") index += 1;
    } else if (pairs[char]) {
      closing.push(pairs[char]);
    } else if (char === closing[closing.length - 1]) {
      closing.pop();
      if (closing.length === 0) return index + 1;
    }
  }
  return text.length;
}

/**
 * The routes a page's own blocks of script call, by the rule a `.js` file's calls are joined by
 * (`heuristics/routes.ts`), each block read as the page's own script: one dependency for each file that serves a route
 * called, with the routes it serves, and each route nothing in the workspace serves kept by its name.
 */
export function pageScriptRoutes(blocks: readonly ScriptBlock[], sourcePath: string, fileIndex: WorkspaceFileIndex | undefined, symbolIndex: WorkspaceSymbolIndex | undefined): DependencyEntry[] {
  if (!symbolIndex || blocks.length === 0) return [];
  const byKey = new Map<string, DependencyEntry>();
  for (const block of blocks) {
    for (const dependency of inferRouteDependencies({ sourceFile: block.sourceFile, sourcePath, fileIndex, symbolIndex })) {
      const existing = byKey.get(dependency.specifier);
      if (!existing) byKey.set(dependency.specifier, { ...dependency, symbols: [...dependency.symbols] });
      else for (const symbol of dependency.symbols) if (!existing.symbols.includes(symbol)) existing.symbols.push(symbol);
    }
  }
  const dependencies = Array.from(byKey.values());
  for (const dependency of dependencies) dependency.symbols.sort(compareText);
  return dependencies.sort((a, b) => Number(!a.resolvedPath) - Number(!b.resolvedPath) || compareText(a.specifier, b.specifier));
}
