// Census for the fourth milestone of `routes`: the Web Forms doors a page's script calls (ASMX methods, page methods,
// generic handlers) and the calls that name them. Independent of the product: regular expressions over the text, server
// and client comments blanked. Prints JSON: per corpus, the server's doors and every call naming `.asmx`, `.aspx` or
// `.ashx`, each with its file, line, the URL as written, how it is written and what kind of call it is.
// Usage: node census4.mjs <name>=<folder> ...
import fs from "node:fs";
import path from "node:path";

const SKIP = /(?:^|\/)(?:\.git|node_modules|bin|obj|packages|bower_components)(?:\/|$)/u;
const VENDOR = /\.min\.js$|(?:^|\/)(?:jquery|angular|bootstrap|knockout|modernizr|kendo|moment|require|lodash|underscore|backbone|tinymce|ckeditor|fckeditor|codemirror|ace|swfupload|plupload|yui|ext-|dojo|prototype|scriptaculous|mootools)[^/]*$|\/(?:tinymce|ckeditor|fckeditor|ckfinder|codemirror|yui|dojo|ext)\//iu;

function walk(root, out = []) {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name);
    if (SKIP.test(full)) continue;
    if (entry.isDirectory()) walk(full, out); else out.push(full);
  }
  return out;
}

function read(file) { try { return fs.readFileSync(file, "utf8").replace(/^﻿/u, ""); } catch { return ""; } }
const blankKeepLines = (s) => s.replace(/[^\n]/gu, " ");
function blankClike(text) {
  return text.replace(/\/\*[\s\S]*?\*\//gu, blankKeepLines).replace(/(^|[^:\\"'])\/\/[^\n]*/gu, (m, p) => p + " ".repeat(m.length - p.length));
}
function blankMarkup(text) {
  return text.replace(/<%--[\s\S]*?--%>/gu, blankKeepLines).replace(/<!--[\s\S]*?-->/gu, blankKeepLines).replace(/@\*[\s\S]*?\*@/gu, blankKeepLines);
}
const lineOf = (text, index) => text.slice(0, index).split("\n").length;

/** The script a browser runs from a page: each `<script>` block with no `src` and not `runat="server"`, at its place. */
function scriptBlocks(text) {
  const blocks = [];
  for (const m of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/giu)) {
    if (/\bsrc\s*=|runat\s*=\s*["']?server/iu.test(m[1])) continue;
    if (/type\s*=\s*["']?(?!text\/javascript|application\/javascript|module)[\w/+-]+/iu.test(m[1]) && !/type\s*=\s*["']?(?:text|application)\/(?:java|ecma)script/iu.test(m[1])) continue;
    blocks.push({ start: m.index + m[0].indexOf(m[2]), body: m[2] });
  }
  return blocks;
}

function classify(before, literal, after) {
  const server = /<%|@Url\.|@\(|@[A-Za-z]/u.test(literal);
  const computed = /\+\s*$/u.test(before) && !server;
  let kind = "other";
  const near = before.slice(-200);
  if (/\b(?:fetch|axios(?:\.\w+)?)\s*\(\s*$/u.test(near)) kind = "call";
  else if (/\$\.(?:ajax|get|post|getJSON)\s*\(\s*$|jQuery\.(?:ajax|get|post|getJSON)\s*\(\s*$/u.test(near)) kind = "call";
  else if (/\burl\s*:\s*(?:[^,{}]*\+\s*)?$/u.test(near)) kind = "call";
  else if (/\.open\s*\(\s*["'][A-Za-z]+["']\s*,\s*(?:[^,]*\+\s*)?$/u.test(near)) kind = "call";
  else if (/\.(?:load|getScript)\s*\(\s*(?:[^,]*\+\s*)?$/u.test(near)) kind = "call";
  else if (/(?:location(?:\.href)?|window\.open\s*\(|\.href|\.src|\.action)\s*=?\s*(?:[^;]*\+\s*)?$/u.test(near)) kind = "navigation";
  else if (/(?:var|let|const)\s+\w+\s*=\s*(?:[^;]*\+\s*)?$|\w+\s*=\s*(?:[^;=]*\+\s*)?$/u.test(near)) kind = "assigned";
  const form = server ? "server-expression" : computed ? "after-computed-base" : /\+\s*$/u.test(before) ? "after-computed-base" : "literal";
  return { form, kind, continued: /^\s*\+/u.test(after) };
}

const report = {};
for (const pair of process.argv.slice(2)) {
  const [name, folder] = pair.split("=");
  const files = walk(folder);
  const rel = (file) => path.relative(folder, file).split(path.sep).join("/");
  const r = { asmx: 0, asmxClasses: [], webMethodsOnAsmx: 0, pageMethods: [], ashx: 0, pageMethodsVb: 0, calls: [] };
  const csByClass = new Map();
  for (const file of files.filter((f) => f.endsWith(".cs"))) {
    const text = blankClike(read(file));
    for (const m of text.matchAll(/\bclass\s+(\w+)/gu)) csByClass.set(m[1], [...(csByClass.get(m[1]) ?? []), file]);
  }
  for (const file of files) {
    const lower = file.toLowerCase();
    if (lower.endsWith(".asmx")) {
      r.asmx += 1;
      const cls = /Class\s*=\s*"([^",]+)/iu.exec(read(file))?.[1]?.split(/[.+]/u).pop();
      const holders = cls ? csByClass.get(cls) ?? [] : [];
      let methods = 0;
      for (const holder of holders) methods += (blankClike(read(holder)).match(/\[\s*(?:System\.Web\.Services\.)?WebMethod\b/gu) ?? []).length;
      r.webMethodsOnAsmx += methods;
      r.asmxClasses.push(`${rel(file)} -> ${cls ?? "?"} (${holders.length} files, ${methods} [WebMethod])`);
    } else if (lower.endsWith(".ashx")) r.ashx += 1;
    else if (/\.(?:aspx|ascx|master)\.cs$/u.test(lower)) {
      const text = blankClike(read(file));
      for (const m of text.matchAll(/\[\s*(?:System\.Web\.Services\.)?WebMethod\b/gu)) {
        // The declaration after the attribute (and any other attributes), up to its parameter list.
        const head = /\]\s*((?:\[[^\]]*\]\s*)*)([^(;{]*)\(/u.exec(text.slice(m.index, m.index + 600));
        if (!head) continue;
        const words = head[2].trim().split(/\s+/u);
        if (words.includes("static") && words.includes("public")) r.pageMethods.push(`${rel(file)}:${lineOf(text, m.index)} ${words[words.length - 1]}`);
      }
    } else if (/\.(?:aspx|ascx|master)\.vb$/u.test(lower)) {
      r.pageMethodsVb += (read(file).match(/<\s*WebMethod/giu) ?? []).length;
    }
  }
  const scan = (file, text, offset, where) => {
    for (const m of text.matchAll(/"([^"\n]*\.(?:asmx|aspx|ashx)\b[^"\n]*)"|'([^'\n]*\.(?:asmx|aspx|ashx)\b[^'\n]*)'|`([^`\n]*\.(?:asmx|aspx|ashx)\b[^`\n]*)`/giu)) {
      m[2] = m[1] ?? m[2] ?? m[3];
      const before = text.slice(Math.max(0, m.index - 300), m.index);
      const after = text.slice(m.index + m[0].length, m.index + m[0].length + 20);
      const { form, kind, continued } = classify(before, m[2], after);
      r.calls.push({ file: rel(file), line: lineOf(text, m.index) + offset, where, url: m[2], form, kind, continued });
    }
  };
  for (const file of files) {
    const lower = file.toLowerCase();
    const relative = rel(file);
    if (lower.endsWith(".js") && !VENDOR.test(relative)) scan(file, blankClike(read(file)), 0, "js");
    else if (/\.(?:aspx|ascx|master|html?|cshtml)$/u.test(lower)) {
      const text = blankMarkup(read(file));
      for (const block of scriptBlocks(text)) scan(file, blankClike(block.body), lineOf(text, block.start) - 1, "page-block");
    } else if (lower.endsWith(".cs")) {
      const text = blankClike(read(file));
      for (const m of text.matchAll(/(?:\.(?:GetAsync|GetStringAsync|PostAsync|PostAsJsonAsync|PutAsync|DeleteAsync|SendAsync|DownloadString|DownloadData|UploadString|UploadValues|UploadData|OpenRead|DownloadStringAsync|DownloadStringTaskAsync|UploadStringTaskAsync)|WebRequest\.Create|HttpWebRequest\.Create)\s*\(([^;]{0,200})/gu)) {
        if (!/\.(?:asmx|aspx|ashx)\b/iu.test(m[1])) continue;
        r.calls.push({ file: rel(file), line: lineOf(text, m.index), where: "csharp", url: m[1].trim().slice(0, 160), form: /^\s*"[^"+]*"\s*[,)]/u.test(m[1]) ? "literal" : /^\s*\w/u.test(m[1]) && /\+/u.test(m[1]) ? "after-computed-base" : "other", kind: "call" });
      }
    }
  }
  report[name] = r;
}
console.log(JSON.stringify(report, null, 1));
