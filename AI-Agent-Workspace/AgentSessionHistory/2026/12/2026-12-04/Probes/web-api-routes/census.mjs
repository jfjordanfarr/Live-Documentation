// Census of how .NET Framework projects declare Web API 2 and MVC 5 routes, and how their scripts call them.
// Independent of the product: regular expressions over the text, comments blanked. Prints JSON.
// Usage: node census.mjs <name>=<folder> ...
import fs from "node:fs";
import path from "node:path";

const VENDOR = /(?:^|\/)(?:node_modules|bower_components|packages|bin|obj|lib|libs|vendor|Vendor|Lib|signalr|tinymce|ckeditor|fckeditor|editors|mediaelement)(?:\/|$)|\.min\.js$|(?:^|\/)(?:jquery|angular|bootstrap|knockout|modernizr|respond|kendo|moment|require|lodash|underscore|backbone|d3|highcharts|select2|toastr|swagger)[^/]*\.js$/iu;

function walk(root, out = []) {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (entry.name === ".git") continue;
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function blankComments(text, cs) {
  // Blank // and /* */ comments outside strings (approximate: strings "..." and @"..." and '...').
  let out = "";
  for (let i = 0; i < text.length; ) {
    const c = text[i], n = text[i + 1];
    if (c === "/" && n === "/") { const e = text.indexOf("\n", i); const end = e === -1 ? text.length : e; out += " ".repeat(end - i); i = end; continue; }
    if (c === "/" && n === "*") { const e = text.indexOf("*/", i + 2); const end = e === -1 ? text.length : e + 2; out += text.slice(i, end).replace(/[^\n]/gu, " "); i = end; continue; }
    if (c === "\"" || c === "'" || c === "`") {
      if (cs && c === "'") { const m = /^'(?:\\.|[^'\\])'/u.exec(text.slice(i, i + 12)); if (m) { out += m[0]; i += m[0].length; continue; } }
      const verbatim = cs && text[i - 1] === "@";
      let j = i + 1;
      while (j < text.length) {
        if (verbatim) { if (text[j] === "\"" && text[j + 1] === "\"") { j += 2; continue; } if (text[j] === "\"") break; }
        else { if (text[j] === "\\") { j += 2; continue; } if (text[j] === c) break; if (text[j] === "\n" && c !== "`") break; }
        j += 1;
      }
      out += text.slice(i, j + 1); i = j + 1; continue;
    }
    out += c; i += 1;
  }
  return out;
}

/** The argument list of a call starting at the `(` at `open`: the text between the parentheses, split at top-level commas. */
function callArguments(text, open) {
  let depth = 0, start = open + 1; const args = [];
  for (let i = open; i < text.length; i += 1) {
    const c = text[i];
    if (c === "\"") { const m = /^"(?:\\.|[^"\\])*"/u.exec(text.slice(i)); if (m) { i += m[0].length - 1; continue; } }
    if (c === "(" || c === "{" || c === "[") depth += 1;
    else if (c === ")" || c === "}" || c === "]") { depth -= 1; if (depth === 0) { args.push(text.slice(start, i).trim()); return args; } }
    else if (c === "," && depth === 1) { args.push(text.slice(start, i).trim()); start = i + 1; }
  }
  return args;
}

function lineOf(text, index) { return text.slice(0, index).split("\n").length; }

const report = {};
for (const pair of process.argv.slice(2)) {
  const [name, folder] = pair.split("=");
  const files = walk(folder).map((file) => path.relative(folder, file).split(path.sep).join("/"));
  const projectFolders = files.filter((file) => /\.csproj$/iu.test(file)).map((file) => path.posix.dirname(file));
  const projectOf = (file) => { let best; for (const p of projectFolders) if ((p === "." || file.startsWith(p + "/")) && (!best || p.length > best.length)) best = p; return best ?? "(none)"; };
  const r = {
    apiControllers: 0, apiDirect: 0, apiThroughOwnBase: [], apiAttributeRouted: 0, apiConventionOnly: 0, apiMixed: 0,
    mvcControllers: 0, mvcAttributeRouted: 0,
    mapHttpRoute: [], mapRoute: [], mapHttpAttributeRoutes: 0, mapMvcAttributeRoutes: 0,
    actionName: 0, nonAction: 0, areaRegistrations: 0, routePrefixes: 0,
    apiControllersByProject: {}, registrationsByProject: {},
    scriptCalls: []
  };
  for (const file of files) {
    const full = path.join(folder, file);
    if (/\.cs$/iu.test(file)) {
      const text = blankComments(fs.readFileSync(full, "utf8").replace(/^\uFEFF/u, ""), true);
      const usesWebApi = /using\s+System\.Web\.Http\s*;/u.test(text);
      const usesMvc = /using\s+System\.Web\.Mvc\s*;/u.test(text);
      for (const m of text.matchAll(/\b((?:public|internal|sealed|abstract|partial|static)\s+)*class\s+(\w+)(?:<[^>]*>)?\s*:\s*([\w.<>]+)/gu)) {
        const [whole, , cls, base] = m;
        const abstract = /\babstract\b/u.test(whole);
        const baseName = base.replace(/<.*$/u, "").split(".").pop();
        const head = text.slice(Math.max(0, m.index - 600), m.index);
        const classAttributes = head.slice(head.lastIndexOf("}") + 1);
        const bodyStart = text.indexOf("{", m.index);
        let depth = 0, bodyEnd = bodyStart;
        for (let i = bodyStart; i < text.length; i += 1) { if (text[i] === "{") depth += 1; else if (text[i] === "}") { depth -= 1; if (depth === 0) { bodyEnd = i; break; } } }
        const body = text.slice(bodyStart, bodyEnd);
        const routed = /\[\s*(?:System\.Web\.Http\.)?Route\s*\(/u.test(body) || /\[\s*Route\s*\(/u.test(classAttributes);
        const unrouted = /public\s+(?!static|class|override)[\w<>\[\],.? ]+\s+\w+\s*\([^)]*\)\s*\{/u.test(body.replace(/\[\s*Route\s*\([^)]*\)\s*\][\s\S]*?\{/gu, ""));
        if (/RoutePrefix\s*\(/u.test(classAttributes)) r.routePrefixes += 1;
        if (!/Controller$/u.test(cls) || abstract) continue;
        const project = projectOf(file);
        if (baseName === "ApiController" || (usesWebApi && /ApiController$/u.test(baseName))) {
          r.apiControllers += 1;
          if (baseName === "ApiController") r.apiDirect += 1; else r.apiThroughOwnBase.push(`${file} : ${base}`);
          if (routed && !unrouted) r.apiAttributeRouted += 1; else if (routed) r.apiMixed += 1; else r.apiConventionOnly += 1;
          r.apiControllersByProject[project] = (r.apiControllersByProject[project] ?? 0) + 1;
        } else if (baseName === "Controller" || (usesMvc && /Controller$/u.test(baseName))) {
          r.mvcControllers += 1;
          if (routed) r.mvcAttributeRouted += 1;
        }
      }
      r.actionName += (text.match(/\[\s*ActionName\s*\(/gu) ?? []).length;
      r.nonAction += (text.match(/\[\s*NonAction\b/gu) ?? []).length;
      r.areaRegistrations += (text.match(/:\s*(?:Portable)?AreaRegistration\b/gu) ?? []).length;
      r.mapHttpAttributeRoutes += (text.match(/\.MapHttpAttributeRoutes\s*\(/gu) ?? []).length;
      r.mapMvcAttributeRoutes += (text.match(/\.MapMvcAttributeRoutes\s*\(/gu) ?? []).length;
      for (const [kind, list] of [["MapHttpRoute", r.mapHttpRoute], ["MapRoute", r.mapRoute]]) {
        for (const m of text.matchAll(new RegExp(`\\.${kind}\\s*\\(`, "gu"))) {
          const args = callArguments(text, m.index + m[0].length - 1);
          const named = new Map(); const positional = [];
          for (const a of args) { const n = /^(\w+)\s*:\s*([\s\S]*)$/u.exec(a); if (n && !/^\w+\s*:\s*:/u.test(a)) named.set(n[1], n[2].trim()); else positional.push(a); }
          const template = named.get(kind === "MapHttpRoute" ? "routeTemplate" : "url") ?? positional[1];
          const defaults = named.get("defaults") ?? positional[2];
          const rest = named.get("constraints") ?? named.get("namespaces") ?? named.get("handler") ?? positional[3];
          const literal = template !== undefined && /^"[^"]*"$/u.test(template);
          const defaultsOnlyOptional = defaults === undefined || defaults === "null" || /^new\s*\{\s*(?:\w+\s*=\s*(?:System\.Web\.Http\.)?(?:RouteParameter|UrlParameter)\.Optional\s*,?\s*)*\}$/u.test(defaults);
          list.push({ file, line: lineOf(text, m.index), project: projectOf(file), template, literal, controllerToken: literal && /\{controller\}/u.test(template), actionToken: literal && /\{action\}/u.test(template), defaults: defaults ?? null, more: rest ?? null, plain: literal && /\{controller\}/u.test(template) && defaultsOnlyOptional && rest === undefined, args: args.length });
          r.registrationsByProject[projectOf(file)] = (r.registrationsByProject[projectOf(file)] ?? 0) + 1;
        }
      }
    } else if (/\.(?:js|aspx|ascx|master|cshtml|html?)$/iu.test(file) && !VENDOR.test(file)) {
      const text = blankComments(fs.readFileSync(full, "utf8").replace(/^\uFEFF/u, ""), false);
      for (const m of text.matchAll(/(["'`])(\/?(?:api|API|Api)\/[^"'`\s]*)\1/gu)) {
        const before = text.slice(Math.max(0, m.index - 160), m.index);
        const lineBefore = before.slice(before.lastIndexOf("\n") + 1);
        const computedBefore = /\+\s*$/u.test(before);
        let form = "other";
        if (/\bfetch\s*\(\s*$/u.test(before)) form = "fetch";
        else if (/\$\.(?:get|post|getJSON)\s*\(\s*$|jQuery\.(?:get|post|getJSON)\s*\(\s*$/u.test(before)) form = "jquery-verb";
        else if (/\burl\s*:\s*(?:[\w.$]+\s*\+\s*)?$/u.test(before) && /\$\.ajax\s*\(\s*\{[^}]*$/u.test(before)) form = "jquery-ajax";
        else if (/\.open\s*\(\s*["'][A-Za-z]+["']\s*,\s*(?:[\w.$]+\s*\+\s*)?$/u.test(before)) form = "xhr";
        else if (/\baxios(?:\.\w+)?\s*\(\s*$/u.test(before)) form = "axios";
        else if (/\$http\.\w+\s*\(\s*$|\$http\s*\(\s*\{[^}]*url\s*:\s*$/u.test(before)) form = "angular-http";
        else if (/\b[\w$]+\.[\w$]+\s*\(\s*(?:[\w.$]+\s*\(\s*)?$/u.test(lineBefore)) form = "call-of-own-function";
        else if (/\burl\s*:\s*$/u.test(before)) form = "url-property-elsewhere";
        else if (/[=:]\s*$/u.test(before)) form = "assigned";
        r.scriptCalls.push({ file, line: lineOf(text, m.index), url: m[2], form, computedBefore });
      }
    }
  }
  report[name] = r;
}
console.log(JSON.stringify(report, null, 1));
