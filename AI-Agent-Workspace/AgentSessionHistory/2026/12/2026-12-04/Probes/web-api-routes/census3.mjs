// Census for the third milestone: (1) which ASP.NET framework the text of each controller file with route attributes
// settles, by its using directives (and the project's global usings), by attributes written with their namespace, or
// not at all; (2) calls named like HttpClient's methods, by what the file declares their receiver to be.
// Independent of the product: regular expressions over the text, comments and strings blanked. Usage:
//   node census3.mjs <name>=<folder> ...   (prints JSON)
import fs from "node:fs";
import path from "node:path";

const FRAMEWORKS = { "System.Web.Http": "webapi", "System.Web.Mvc": "mvc5", "Microsoft.AspNetCore.Mvc": "core" };
const CLIENT_METHODS = ["GetAsync", "GetStringAsync", "GetStreamAsync", "GetByteArrayAsync", "GetFromJsonAsync", "PostAsync", "PostAsJsonAsync", "PostAsXmlAsync", "PutAsync", "PutAsJsonAsync", "PutAsXmlAsync", "PatchAsync", "PatchAsJsonAsync", "DeleteAsync", "DeleteFromJsonAsync"];

function walk(root, out = []) {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "bin" || entry.name === "obj" || entry.name === "packages") continue;
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) walk(full, out); else out.push(full);
  }
  return out;
}

/** Comments blanked; strings kept (route templates live in them). */
function blank(text) {
  let out = "";
  for (let i = 0; i < text.length; ) {
    const c = text[i], n = text[i + 1];
    if (c === "/" && n === "/") { const e = text.indexOf("\n", i); const end = e === -1 ? text.length : e; out += " ".repeat(end - i); i = end; continue; }
    if (c === "/" && n === "*") { const e = text.indexOf("*/", i + 2); const end = e === -1 ? text.length : e + 2; out += text.slice(i, end).replace(/[^\n]/gu, " "); i = end; continue; }
    if (c === "\"") { const verbatim = text[i - 1] === "@"; let j = i + 1; while (j < text.length) { if (verbatim) { if (text[j] === "\"" && text[j + 1] === "\"") { j += 2; continue; } if (text[j] === "\"") break; } else { if (text[j] === "\\") { j += 2; continue; } if (text[j] === "\"" || text[j] === "\n") break; } j += 1; } out += text.slice(i, j + 1); i = j + 1; continue; }
    out += c; i += 1;
  }
  return out;
}

const report = {};
for (const pair of process.argv.slice(2)) {
  const [name, folder] = pair.split("=");
  const files = walk(folder).filter((file) => file.endsWith(".cs"));
  const projects = walk(folder).filter((file) => /\.csproj$/iu.test(file)).map((file) => path.dirname(file));
  const projectOf = (file) => projects.filter((p) => file.startsWith(p + path.sep)).sort((a, b) => b.length - a.length)[0] ?? "";
  const globals = new Map();
  const texts = new Map();
  for (const file of files) {
    const text = blank(fs.readFileSync(file, "utf8").replace(/^﻿/u, ""));
    texts.set(file, text);
    for (const m of text.matchAll(/^\s*global\s+using\s+([\w.]+)\s*;/gmu)) {
      const p = projectOf(file);
      globals.set(p, new Set([...(globals.get(p) ?? []), m[1]]));
    }
  }
  const r = { routeFiles: 0, byUsings: { one: 0, none: 0, several: 0 }, oneBy: { webapi: 0, mvc5: 0, core: 0 }, noneSettledByWritten: 0, noneUnsettled: [], severalInConditional: 0, several: [], clientCalls: { total: 0, httpClient: 0, other: [], undeclared: [] } };
  for (const file of files) {
    const text = texts.get(file);
    const rel = path.relative(folder, file);
    const routed = /\[\s*(?:[\w.]+\.)?(?:Route|RoutePrefix|RouteArea)(?:Attribute)?\s*\(|\[\s*(?:[\w.]+\.)?Http(?:Get|Post|Put|Delete|Patch|Head|Options)(?:Attribute)?\s*\(\s*"/u.test(text);
    if (routed) {
      r.routeFiles += 1;
      const opened = new Set();
      for (const m of text.matchAll(/^\s*using\s+(?:static\s+)?(?:(\w+)\s*=\s*)?([\w.]+)\s*;/gmu)) {
        const target = m[2];
        for (const ns of Object.keys(FRAMEWORKS)) if (target === ns || (m[1] && target.startsWith(ns + "."))) opened.add(FRAMEWORKS[ns]);
      }
      for (const ns of globals.get(projectOf(file)) ?? []) if (FRAMEWORKS[ns]) opened.add(FRAMEWORKS[ns]);
      const conditional = /^\s*#\s*if\b[\s\S]*?^\s*using\s/mu.test(text);
      if (opened.size === 1) { r.byUsings.one += 1; r.oneBy[[...opened][0]] += 1; }
      else if (opened.size === 0) {
        r.byUsings.none += 1;
        const written = new Set();
        for (const m of text.matchAll(/\[\s*(System\.Web\.Http|System\.Web\.Mvc|Microsoft\.AspNetCore\.Mvc)\.(?:Route|RoutePrefix|RouteArea|Http\w+)/gu)) written.add(FRAMEWORKS[m[1]]);
        if (written.size === 1) r.noneSettledByWritten += 1; else r.noneUnsettled.push(rel);
      } else {
        r.byUsings.several += 1;
        if (conditional) r.severalInConditional += 1;
        r.several.push(`${rel} [${[...opened].join(",")}]${conditional ? " (#if)" : ""}`);
      }
    }
    for (const m of text.matchAll(new RegExp(`(\\b[\\w]+|\\))\\s*\\.\\s*(${CLIENT_METHODS.join("|")})\\s*[(<]`, "gu"))) {
      r.clientCalls.total += 1;
      const receiver = m[1];
      const line = text.slice(0, m.index).split("\n").length;
      if (receiver === ")") { r.clientCalls.undeclared.push(`${rel}:${line} (an expression)`); continue; }
      const declaration = new RegExp(`([\\w.<>\\[\\],?]+)\\s+${receiver}\\s*(?:[=;,)]|$)`, "mu").exec(text);
      const assigned = new RegExp(`\\b${receiver}\\s*=\\s*new\\s+([\\w.]+)`, "u").exec(text);
      const type = declaration?.[1] === "var" ? assigned?.[1] : declaration?.[1] ?? assigned?.[1];
      if (type && /(^|\.)HttpClient$/u.test(type)) r.clientCalls.httpClient += 1;
      else if (type && !/^(return|await|new|in|out|ref|is|as)$/u.test(type)) r.clientCalls.other.push(`${rel}:${line} ${receiver}: ${type}`);
      else r.clientCalls.undeclared.push(`${rel}:${line} ${receiver}`);
    }
  }
  report[name] = r;
}
console.log(JSON.stringify(report, null, 1));
