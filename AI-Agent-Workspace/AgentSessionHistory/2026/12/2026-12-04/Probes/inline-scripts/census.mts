/**
 * Counts, independently of the product, the calls a page's own `<script>` blocks make: in every `.html`, `.htm`,
 * `.cshtml`, `.aspx`, `.ascx` and `.master` file of a folder, each `<script>` element with no `src`, no `runat="server"`
 * and a script type (none, or a JavaScript MIME type), and in it each `fetch(`, `$.ajax(`, `$.get(`, `$.post(`,
 * `$.getJSON(`, `jQuery.…(`, `axios…(` and `.open("METHOD"`, by regular expressions over the text with HTML and server
 * comments blanked. It prints where each is, to be read by hand; it judges nothing.
 *
 *   npx tsx census.mts <folder> [--list]
 *
 * 2026-12-04, builder `scripts`, second milestone. Run from the repository root.
 */
import fs from "node:fs";
import path from "node:path";

const [root, ...rest] = process.argv.slice(2);
const MARKUP = /\.(html?|cshtml|aspx|ascx|master)$/iu;
const SCRIPT_TYPES = /^(|text\/javascript|application\/javascript|text\/ecmascript|application\/ecmascript|text\/jscript|module)$/iu;
const CALL = /(?<![\w$.])(fetch|\$\s*\.\s*(?:ajax|get|post|getJSON)|jQuery\s*\.\s*(?:ajax|get|post|getJSON)|axios(?:\s*\.\s*(?:get|post|put|delete|patch))?)\s*\(|\.open\s*\(\s*["'](?:GET|POST|PUT|DELETE|PATCH)["']/gu;

const blank = (text: string, pattern: RegExp): string => text.replace(pattern, (match) => match.replace(/[^\n]/gu, " "));
const files: string[] = [];
const walk = (dir: string): void => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (![".git", "node_modules", "bin", "obj", "packages"].includes(entry.name)) walk(path.join(dir, entry.name)); continue; }
    if (MARKUP.test(entry.name)) files.push(path.relative(root, path.join(dir, entry.name)).split(path.sep).join("/"));
  }
};
walk(root);
let blocks = 0, pagesWithBlocks = 0, calls = 0, pagesWithCalls = 0;
for (const file of files.sort()) {
  let text = fs.readFileSync(path.join(root, file), "utf8");
  text = blank(text, /<%--[\s\S]*?--%>/gu);
  text = blank(text, /@\*[\s\S]*?\*@/gu);
  text = blank(text, /<!--[\s\S]*?-->/gu);
  let pageBlocks = 0, pageCalls = 0;
  for (const match of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/giu)) {
    const attributes = match[1];
    if (/\bsrc\s*=/iu.test(attributes) || /\brunat\s*=\s*["']?server/iu.test(attributes)) continue;
    const type = /\btype\s*=\s*["']?([^"'\s>]*)/iu.exec(attributes)?.[1] ?? "";
    if (!SCRIPT_TYPES.test(type)) continue;
    pageBlocks += 1;
    const start = match.index + match[0].indexOf(">") + 1;
    for (const call of match[2].matchAll(CALL)) {
      pageCalls += 1;
      const line = text.slice(0, start + call.index).split("\n").length;
      if (rest.includes("--list")) console.log(`${file}:${line} ${call[0].replace(/\s+/gu, "")}`);
    }
  }
  blocks += pageBlocks; calls += pageCalls;
  if (pageBlocks > 0) pagesWithBlocks += 1;
  if (pageCalls > 0) pagesWithCalls += 1;
}
console.log(`markup files ${files.length}; with a script block ${pagesWithBlocks} (${blocks} blocks); with a call ${pagesWithCalls} (${calls} calls)`);
