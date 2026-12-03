// The census of one checkout: every procedure a non-C# file creates, and every place in C# that may name one, each
// with the syntax around it. It is a net cast wider than any rule measured in the README: a place is taken when its
// string (folded through `const` strings) equals a created procedure's name, when its text holds EXEC, or when it is the
// name given beside `CommandType.StoredProcedure`. Whether a place truly names a procedure is judged by hand in the
// oracle, not here. Usage: node census.mjs <checkout> <out.json>
import fs from "node:fs";
import path from "node:path";

// Optional third and later arguments: `Method:index`, a project's method found by hand to pass its argument at that
// index on as a procedure's name, where the wrapper rule of this script does not see it (it is the net, not a rule).
const [root, out, ...handWrappers] = process.argv.slice(2);
const HAND = new Map(handWrappers.map((spec) => { const [name, index] = spec.split(":"); return [name, Number(index)]; }));
const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile()) files.push(full);
  }
})(root);
const rel = (f) => path.relative(root, f).split(path.sep).join("/");
const BINARY = new Set([".dll", ".exe", ".png", ".gif", ".jpg", ".jpeg", ".zip", ".pdb", ".ico", ".mdf", ".ldf", ".bmp", ".swf", ".woff", ".woff2", ".ttf", ".eot", ".pdf", ".7z", ".nupkg", ".snk", ".cab", ".msi", ".db", ".jar"]);
function read(f) {
  const b = fs.readFileSync(f);
  if (b[0] === 0xff && b[1] === 0xfe) return b.toString("utf16le").slice(1);
  const s = b.toString("utf8");
  return s.charCodeAt(0) === 0xfeff ? s.slice(1) : s;
}
const lineAt = (text, pos) => { let n = 1; for (let i = 0; i < pos; i++) if (text.charCodeAt(i) === 10) n++; return n; };

// ---- Procedures created outside C# ----
const CREATE = /\bCREATE\s+(?:OR\s+ALTER\s+)?PROC(?:EDURE)?\s+((?:\[[^\]\n]*\]|"[^"\n]*"|[^\s(\[".;]+)(?:\s*\.\s*(?:\[[^\]\n]*\]|"[^"\n]*"|[^\s(\[".;]+))*)/giu;
function nameParts(raw) {
  const parts = [];
  const re = /\[([^\]]*)\]|"([^"]*)"|([^.\s\[\]"]+)/gu;
  let m;
  while ((m = re.exec(raw))) parts.push(m[1] ?? m[2] ?? m[3]);
  return parts;
}
const definitions = []; // {name, schema, file, line, ext, inString?}
const commented = []; // a CREATE PROCEDURE written in a `--` comment: no definition
for (const f of files) {
  const ext = path.extname(f).toLowerCase();
  if (BINARY.has(ext) || ext === ".cs" || fs.statSync(f).size > 30e6) continue;
  const raw = read(f);
  if (!/CREATE\s+(?:OR\s+ALTER\s+)?PROC/iu.test(raw)) continue;
  // T-SQL's comments written over in spaces (lines kept), and where its quoted strings lie: a CREATE in a comment
  // creates nothing; one in a string creates its procedure only when that string is run (`sp_executesql`, `EXEC('…')`).
  let text = "";
  const strings = [];
  for (let i = 0; i < raw.length;) {
    if (raw[i] === "-" && raw[i + 1] === "-") { while (i < raw.length && raw[i] !== "\n") { text += " "; i++; } continue; }
    if (raw[i] === "/" && raw[i + 1] === "*") {
      let depth = 0;
      do {
        if (raw[i] === "/" && raw[i + 1] === "*") { depth++; text += "  "; i += 2; continue; }
        if (raw[i] === "*" && raw[i + 1] === "/") { depth--; text += "  "; i += 2; continue; }
        text += raw[i] === "\n" ? "\n" : " "; i++;
      } while (i < raw.length && depth > 0);
      continue;
    }
    if (raw[i] === "'") {
      const start = i;
      text += raw[i++];
      while (i < raw.length) { if (raw[i] === "'" && raw[i + 1] === "'") { text += "''"; i += 2; continue; } if (raw[i] === "'") break; text += raw[i++]; }
      text += raw[i] ?? ""; i++;
      strings.push([start, i]);
      continue;
    }
    text += raw[i++];
  }
  let m;
  CREATE.lastIndex = 0;
  while ((m = CREATE.exec(text))) {
    const parts = nameParts(m[1]);
    if (parts.length === 0) continue;
    const inString = strings.some(([a, b]) => m.index > a && m.index < b);
    definitions.push({ name: parts[parts.length - 1], schema: parts.length > 1 ? parts[parts.length - 2] : null, raw: m[1], file: rel(f), line: lineAt(raw, m.index), ext, ...(inString ? { inString: true } : {}) });
  }
  const commentedRe = /--[^\n]*\bCREATE\s+(?:OR\s+ALTER\s+)?PROC(?:EDURE)?\s+(\S+)/giu;
  while ((m = commentedRe.exec(raw))) { const parts = nameParts(m[1]); if (parts.length) commented.push({ name: parts[parts.length - 1], file: rel(f), line: lineAt(raw, m.index) }); }
}
const byName = new Map();
for (const d of definitions) {
  const key = d.name.toLowerCase();
  byName.set(key, [...(byName.get(key) ?? []), d]);
}

// ---- C# lexing ----
const MULTI = ["==", "!=", "<=", ">=", "=>", "+=", "-=", "&&", "||", "??", "++", "--", "::"];
function lex(text) {
  const tokens = [];
  let i = 0, line = 1, atLineStart = true;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (c === "\n") { line++; i++; atLineStart = true; continue; }
    if (c === " " || c === "\t" || c === "\r" || c === "\f" || c === "\v" || c === "﻿") { i++; continue; }
    if (atLineStart && c === "#") { while (i < n && text[i] !== "\n") i++; continue; }
    atLineStart = false;
    if (c === "/" && text[i + 1] === "/") { while (i < n && text[i] !== "\n") i++; continue; }
    if (c === "/" && text[i + 1] === "*") { i += 2; while (i < n && !(text[i] === "*" && text[i + 1] === "/")) { if (text[i] === "\n") line++; i++; } i += 2; continue; }
    const startLine = line, start = i;
    // strings
    let prefix = "";
    if ((c === "$" || c === "@") && (text[i + 1] === "\"" || ((text[i + 1] === "$" || text[i + 1] === "@") && text[i + 2] === "\""))) {
      prefix = text[i + 1] === "\"" ? c : c + text[i + 1];
    }
    if (c === "\"" || prefix) {
      i += prefix.length + 1;
      const verbatim = prefix.includes("@"), interp = prefix.includes("$");
      let value = "", holes = 0;
      while (i < n) {
        const d = text[i];
        if (d === "\n") line++;
        if (verbatim && d === "\"" && text[i + 1] === "\"") { value += "\""; i += 2; continue; }
        if (!verbatim && d === "\\") { const e = text[i + 1]; value += e === "n" ? "\n" : e === "t" ? "\t" : e === "r" ? "\r" : e; i += 2; continue; }
        if (d === "\"") { i++; break; }
        if (interp && d === "{" && text[i + 1] === "{") { value += "{"; i += 2; continue; }
        if (interp && d === "}" && text[i + 1] === "}") { value += "}"; i += 2; continue; }
        if (interp && d === "{") {
          let depth = 1; i++;
          while (i < n && depth > 0) { if (text[i] === "{") depth++; else if (text[i] === "}") depth--; else if (text[i] === "\n") line++; i++; }
          value += "\u0000"; holes++; continue;
        }
        if (!verbatim && d === "\n") break; // an unterminated regular string
        value += d; i++;
      }
      tokens.push({ t: "s", v: value, line: startLine, interp, holes, start, end: i });
      continue;
    }
    if (c === "'") {
      i++;
      while (i < n && text[i] !== "'" && text[i] !== "\n") i += text[i] === "\\" ? 2 : 1;
      i++;
      tokens.push({ t: "c", v: "", line: startLine, start, end: i });
      continue;
    }
    if (/[A-Za-z_@À-￿]/u.test(c)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_À-￿]/u.test(text[j])) j++;
      tokens.push({ t: "i", v: text.slice(i, j).replace(/^@/u, ""), line: startLine, start, end: j });
      i = j; continue;
    }
    if (/[0-9]/u.test(c)) {
      let j = i + 1;
      while (j < n && /[0-9A-Za-z_.]/u.test(text[j])) j++;
      tokens.push({ t: "n", v: text.slice(i, j), line: startLine, start, end: j });
      i = j; continue;
    }
    const two = text.slice(i, i + 2);
    const op = MULTI.includes(two) ? two : c;
    tokens.push({ t: "p", v: op, line: startLine, start, end: i + op.length });
    i += op.length;
  }
  return tokens;
}

// Blocks: each `{` is a namespace, a type, a member's body or an inner block; every token learns its member.
function blocks(tokens) {
  const stack = [];
  const members = []; // {id, open, close, header:[start,end], name, params}
  let headerStart = 0;
  for (let k = 0; k < tokens.length; k++) {
    const tok = tokens[k];
    tok.member = [...stack].reverse().find((b) => b.kind === "member")?.id ?? -1;
    tok.depth = stack.length;
    if (tok.t !== "p") continue;
    if (tok.v === "{") {
      const header = tokens.slice(headerStart, k);
      const words = header.filter((h) => h.t === "i").map((h) => h.v);
      const parent = stack[stack.length - 1];
      let kind;
      if (words.includes("namespace")) kind = "ns";
      else if (["class", "struct", "interface", "enum", "record"].some((w) => words.includes(w)) && !words.includes("where") && !words.includes("new")) kind = "type";
      else if (!parent || parent.kind === "ns" || parent.kind === "type") kind = "member";
      else kind = "inner";
      const block = { kind, id: kind === "member" ? members.length : -1, open: k };
      if (kind === "member") {
        const paren = header.findIndex((h) => h.t === "p" && h.v === "(");
        const name = paren > 0 && header[paren - 1].t === "i" ? header[paren - 1].v : (words[words.length - 1] ?? "");
        const params = [];
        if (paren >= 0) {
          let depth = 0, current = [];
          for (let h = paren; h < header.length; h++) {
            const x = header[h];
            if (x.t === "p" && (x.v === "(" || x.v === "<" || x.v === "[")) { depth++; if (depth === 1) continue; }
            if (x.t === "p" && (x.v === ")" || x.v === ">" || x.v === "]")) { depth--; if (depth === 0) { params.push(current); break; } }
            if (depth === 1 && x.t === "p" && x.v === ",") { params.push(current); current = []; continue; }
            current.push(x);
          }
        }
        const paramInfo = params.filter((p) => p.length > 0).map((p) => {
          const eq = p.findIndex((x) => x.t === "p" && x.v === "=");
          const decl = eq >= 0 ? p.slice(0, eq) : p;
          const ids = decl.filter((x) => x.t === "i" && !["this", "params", "ref", "out", "in"].includes(x.v));
          return { name: ids[ids.length - 1]?.v, type: ids.slice(0, -1).map((x) => x.v).join("."), optional: eq >= 0 };
        });
        members.push({ id: members.length, open: k, name, params: paramInfo, headerLine: header[0]?.line });
      }
      stack.push(block);
      tokens[k].member = block.kind === "member" ? block.id : tok.member;
      headerStart = k + 1;
    } else if (tok.v === "}") {
      const block = stack.pop();
      if (block?.kind === "member") members[block.id].close = k;
      headerStart = k + 1;
    } else if (tok.v === ";") {
      headerStart = k + 1;
    }
  }
  return members;
}

// ---- Constants, across the checkout, by simple name ----
const csFiles = files.filter((f) => path.extname(f).toLowerCase() === ".cs");
const lexed = new Map();
for (const f of csFiles) {
  const tokens = lex(read(f));
  const members = blocks(tokens);
  lexed.set(f, { tokens, members });
}
const consts = new Map(); // name -> [{value, file, line, kind}]
for (const [f, { tokens }] of lexed) {
  for (let k = 0; k < tokens.length - 3; k++) {
    const isConst = tokens[k].t === "i" && tokens[k].v === "const";
    const isReadonly = tokens[k].t === "i" && tokens[k].v === "readonly";
    if (!isConst && !isReadonly) continue;
    if (!(tokens[k + 1].t === "i" && (tokens[k + 1].v === "string" || tokens[k + 1].v === "String"))) continue;
    let j = k + 2;
    while (j < tokens.length && !(tokens[j].t === "p" && tokens[j].v === ";")) {
      if (tokens[j].t === "i" && tokens[j + 1]?.t === "p" && tokens[j + 1].v === "=") {
        const expr = [];
        let h = j + 2;
        while (h < tokens.length && !(tokens[h].t === "p" && (tokens[h].v === ";" || tokens[h].v === ","))) expr.push(tokens[h++]);
        consts.set(tokens[j].v, [...(consts.get(tokens[j].v) ?? []), { expr, file: rel(f), line: tokens[j].line, kind: isConst ? "const" : "readonly" }]);
        j = h;
        if (tokens[j]?.v === ",") { j++; continue; }
        break;
      }
      j++;
    }
  }
}
function constValue(name, seen = new Set()) {
  const entries = consts.get(name) ?? [];
  const values = new Set();
  for (const e of entries) {
    if (e.kind !== "const") continue;
    const v = foldExpr(e.expr, seen);
    if (v !== null) values.add(v);
  }
  return values.size === 1 ? [...values][0] : values.size > 1 ? { ambiguous: [...values] } : null;
}
function foldExpr(expr, seen = new Set()) {
  let text = "";
  for (let k = 0; k < expr.length; k++) {
    const x = expr[k];
    if (x.t === "s" && !x.interp) text += x.v;
    else if (x.t === "p" && (x.v === "+" || x.v === "(" || x.v === ")")) continue;
    else if (x.t === "i") {
      // a dotted name: the last identifier
      if (expr[k + 1]?.t === "p" && expr[k + 1].v === ".") continue;
      if (seen.has(x.v)) return null;
      const v = constValue(x.v, new Set([...seen, x.v]));
      if (typeof v !== "string") return null;
      text += v;
    } else if (x.t === "p" && x.v === ".") continue;
    else return null;
  }
  return text;
}

// ---- Places ----
const EXEC = /\bEXEC(?:UTE)?\s+(?:@\w+\s*=\s*)?((?:\[[^\]]*\]|[A-Za-z_#][\w$#]*)(?:\.(?:\[[^\]]*\]|[A-Za-z_][\w$#]*))*)/giu;
const isP = (t, v) => t && t.t === "p" && t.v === v;
const isI = (t, v) => t && t.t === "i" && (v === undefined || t.v === v);
function spAt(tokens, k) { return isI(tokens[k], "CommandType") && isP(tokens[k + 1], ".") && isI(tokens[k + 2], "StoredProcedure"); }

// Does a variable get `CommandType.StoredProcedure` in this member (or in the initializer of what it is given)?
function spOnVariableIn(tokens, members, member, variable) {
  if (member < 0 || !variable) return false;
  const m = members[member];
  for (let j = m.open; j < (m.close ?? tokens.length); j++) {
    if (!(isI(tokens[j], "CommandType") && isP(tokens[j + 1], "=") && spAt(tokens, j + 2))) continue;
    // `x.CommandType =`, `x.SelectCommand.CommandType =`, or `CommandType =` inside `new X(...) { }` given to x
    const chain = [];
    let h = j - 1;
    while (isP(tokens[h], ".") && isI(tokens[h - 1])) { chain.unshift(tokens[h - 1].v); h -= 2; }
    if (chain[0] === variable) return true;
    if (chain.length === 0) {
      let depth = 0, q = j - 1;
      for (; q > m.open; q--) { if (isP(tokens[q], "}")) depth++; else if (isP(tokens[q], "{")) { if (depth === 0) break; depth--; } }
      let r = q - 1;
      if (isP(tokens[r], ")")) { let d = 0; for (; r > m.open; r--) { if (isP(tokens[r], ")")) d++; else if (isP(tokens[r], "(")) { d--; if (d === 0) break; } } r--; }
      while (isI(tokens[r]) && isP(tokens[r - 1], ".")) r -= 2;
      if (isI(tokens[r]) && isI(tokens[r - 1], "new") && isP(tokens[r - 2], "=") && tokens[r - 3]?.v === variable) return true;
    }
  }
  return false;
}
const COMMAND_TYPES = /(?:Command|DataAdapter)$/u;

const places = [];
const spPlaces = [];
for (const [f, { tokens, members }] of lexed) {
  const file = rel(f);
  const taken = new Set();
  // A string expression: maximal run of strings, names and dotted names joined by `+`.
  const exprAround = (k) => {
    const isOperand = (x) => x && (x.t === "s" || x.t === "i");
    let a = k, b = k;
    // extend over dotted names
    const left = (j) => { while (isP(tokens[j - 1], ".") && isI(tokens[j - 2])) j -= 2; return j; };
    const right = (j) => { while (isP(tokens[j + 1], ".") && isI(tokens[j + 2])) j += 2; return j; };
    a = left(a); b = right(b);
    while (isP(tokens[a - 1], "+") && isOperand(tokens[a - 2])) a = left(a - 2);
    while (isP(tokens[b + 1], "+") && isOperand(tokens[b + 2])) b = right(b + 2);
    return [a, b];
  };
  const valueOf = (a, b) => {
    let text = "", holes = 0, parts = [];
    for (let j = a; j <= b; j++) {
      const x = tokens[j];
      if (x.t === "s") { text += x.v; holes += x.holes ?? 0; parts.push(x.interp ? "interpolated" : "literal"); }
      else if (x.t === "i") {
        if (isP(tokens[j + 1], ".")) continue;
        const v = constValue(x.v);
        if (typeof v === "string") { text += v; parts.push("const"); }
        else { text += "\u0000"; holes++; parts.push(consts.has(x.v) ? "readonly-or-ambiguous" : "runtime"); }
      }
    }
    return { text, holes, parts };
  };
  const context = (a, b) => {
    const before = tokens[a - 1], before2 = tokens[a - 2];
    const ctx = { kind: "other" };
    if (isP(before, "=") && isI(before2, "CommandText")) {
      ctx.kind = "commandtext";
      ctx.variable = isP(tokens[a - 3], ".") && isI(tokens[a - 4]) ? tokens[a - 4].v : "(initializer)";
      if (ctx.variable === "(initializer)") {
        // the same initializer's `CommandType = CommandType.StoredProcedure`
        let depth = 0, q = a - 3;
        for (; q > 0; q--) { if (isP(tokens[q], "}")) depth++; else if (isP(tokens[q], "{")) { if (depth === 0) break; depth--; } }
        depth = 0;
        for (let r = q + 1; r < tokens.length; r++) {
          if (isP(tokens[r], "{")) depth++;
          else if (isP(tokens[r], "}")) { if (depth === 0) break; depth--; }
          else if (depth === 0 && isI(tokens[r], "CommandType") && isP(tokens[r + 1], "=") && spAt(tokens, r + 2)) ctx.initializerSp = true;
        }
      }
      return ctx;
    }
    // the enclosing argument list
    let depth = 0, j = a - 1, argIndex = 0;
    for (; j >= 0; j--) {
      const x = tokens[j];
      if (x.t === "p" && (x.v === ")" || x.v === "]" || x.v === "}")) depth++;
      else if (x.t === "p" && (x.v === "(" || x.v === "[" || x.v === "{")) { if (depth === 0) break; depth--; }
      else if (x.t === "p" && (x.v === ";")) { j = -1; break; }
      else if (depth === 0 && x.t === "p" && x.v === ",") argIndex++;
    }
    if (j < 0 || !isP(tokens[j], "(")) {
      if (isP(before, "=") && isI(before2)) { ctx.kind = "assigned"; ctx.variable = before2.v; }
      else if (isI(before, "return")) ctx.kind = "returned";
      return ctx;
    }
    // close of the list, and every argument's first token
    let close = j + 1; depth = 0;
    const argStarts = [j + 1];
    for (; close < tokens.length; close++) {
      const x = tokens[close];
      if (x.t === "p" && (x.v === "(" || x.v === "[" || x.v === "{")) depth++;
      else if (x.t === "p" && (x.v === ")" || x.v === "]" || x.v === "}")) { if (depth === 0) break; depth--; }
      else if (depth === 0 && x.t === "p" && x.v === ",") argStarts.push(close + 1);
    }
    const callee = tokens[j - 1];
    ctx.argIndex = argIndex;
    ctx.argCount = argStarts.length;
    const spIndex = argStarts.findIndex((s) => spAt(tokens, s) || (isI(tokens[s]) && isP(tokens[s + 1], ".") && spAt(tokens, s + 2)));
    if (isI(callee) && isI(tokens[j - 2], "new")) {
      ctx.kind = "ctor"; ctx.type = callee.v;
      // the variable it is given to
      let s = j - 3;
      if (isP(tokens[s], "=") && isI(tokens[s - 1])) ctx.variable = tokens[s - 1].v;
    } else if (isI(callee)) {
      ctx.kind = "call"; ctx.callee = callee.v;
      ctx.qualifier = isP(tokens[j - 2], ".") && isI(tokens[j - 3]) ? tokens[j - 3].v : null;
    } else {
      ctx.kind = "paren";
    }
    if (spIndex >= 0) { ctx.spArgIndex = spIndex; }
    return ctx;
  };
  const spOnVariable = (member, variable) => spOnVariableIn(tokens, members, member, variable);

  const consider = (k, why) => {
    const [a, b] = exprAround(k);
    const key = `${a}:${b}`;
    if (taken.has(key)) return;
    const { text, holes, parts } = valueOf(a, b);
    const trimmed = text.trim();
    const execNames = [];
    let m;
    EXEC.lastIndex = 0;
    while ((m = EXEC.exec(text))) { const p = nameParts(m[1]); if (p.length) execNames.push(p[p.length - 1]); }
    const bare = holes === 0 && /^(?:\[[^\]]+\]|[A-Za-z_][\w$#]*)(?:\.(?:\[[^\]]+\]|[A-Za-z_][\w$#]*))*$/u.test(trimmed) ? nameParts(trimmed) : null;
    const named = bare ? bare[bare.length - 1] : null;
    const defined = named ? byName.get(named.toLowerCase()) ?? [] : [];
    if (why === "string" && defined.length === 0 && execNames.length === 0) return;
    taken.add(key);
    // the value of a `const` or `readonly` string's declaration is not a place: its uses are
    if (isP(tokens[a - 1], "=") && isI(tokens[a - 2]) && (consts.get(tokens[a - 2].v) ?? []).some((e) => e.file === file && e.line === tokens[a - 2].line)) return;
    const ctx = context(a, b);
    const variable = ctx.variable;
    places.push({
      file, line: tokens[a].line, why, member: tokens[a].member, memberName: members[tokens[a].member]?.name ?? null,
      expression: tokens.slice(a, b + 1).map((x) => (x.t === "s" ? JSON.stringify(x.v) : x.v)).join(" "),
      value: holes ? text.replace(/\u0000/gu, "{?}") : text, parts, held: parts.includes("runtime") || parts.includes("readonly-or-ambiguous") || parts.includes("interpolated") ? "built at run time" : parts.includes("const") ? (parts.length > 1 ? "built from consts" : "const") : parts.length > 1 ? "built from literals" : "literal",
      named, execNames, ctx, spOnVariable: ctx.initializerSp === true || spOnVariable(tokens[a].member, variable), start: a, end: b
    });
  };
  for (let k = 0; k < tokens.length; k++) {
    const x = tokens[k];
    if (x.t === "s") consider(k, "string");
    else if (x.t === "i" && consts.has(x.v) && !isP(tokens[k + 1], "=")) {
      const v = constValue(x.v);
      if (typeof v === "string" && (byName.has(v.trim().toLowerCase()) || /\bEXEC/iu.test(v))) consider(k, "string");
    }
    if (spAt(tokens, k)) spPlaces.push({ file, line: x.line, k, member: x.member });
  }
  // every `CommandType.StoredProcedure`: the name beside it, if not already taken
  const paramsOf = (member) => new Set((members[member]?.params ?? []).map((p) => p.name));
  for (const sp of spPlaces.filter((s) => s.file === file)) {
    const k = sp.k;
    const assigned = isP(tokens[k - 1], "=");
    // as an argument: the next argument
    let j = k + 3;
    if (!assigned && isP(tokens[j], ",")) {
      const t = tokens[j + 1];
      if (t && t.t === "i" && !consts.has(t.v)) {
        const [a, b] = exprAround(j + 1);
        const single = a === j + 1 && (b === j + 1 || tokens.slice(a, b + 1).every((x) => x.t === "i" || isP(x, ".")));
        sp.place = single && paramsOf(sp.member).has(t.v) ? "a parameter of its own method (a wrapper's body)" : single ? `a value held at run time: ${tokens.slice(a, b + 1).map((x) => x.v).join("")}` : undefined;
        if (sp.place) continue;
      }
      if (t && (t.t === "s" || t.t === "i")) { const before = places.length; consider(j + 1, "beside-sp"); sp.place = places.length > before ? "place" : "taken"; }
      continue;
    }
    if (!assigned) { sp.place = "an argument with no name after it"; continue; }
    // `x.CommandType = CommandType.StoredProcedure`: the name x is given, in this member
    const chain = [];
    let h = k - 3;
    while (isP(tokens[h], ".") && isI(tokens[h - 1])) { chain.unshift(tokens[h - 1].v); h -= 2; }
    sp.variable = chain[0] ?? "(initializer)";
    sp.place = "assignment";
    const covered = places.some((p) => p.file === file && p.member === sp.member && (p.ctx.variable === sp.variable || (sp.variable === "(initializer)" && p.ctx.initializerSp)) && p.spOnVariable);
    if (covered) { sp.place = "place"; continue; }
    // the name its command is given in this member, taken as a place even when no file creates it
    const m = members[sp.member];
    if (sp.variable === "(initializer)") {
      // `new SqlCommand("name", c) { CommandType = … }`, or `new SqlCommand { CommandText = "name", CommandType = … }`
      let depth = 0, q = k - 3;
      for (; q > 0; q--) { if (isP(tokens[q], "}")) depth++; else if (isP(tokens[q], "{")) { if (depth === 0) break; depth--; } }
      let start;
      depth = 0;
      for (let r = q + 1; r < tokens.length; r++) {
        if (isP(tokens[r], "{")) depth++;
        else if (isP(tokens[r], "}")) { if (depth === 0) break; depth--; }
        else if (depth === 0 && isI(tokens[r], "CommandText") && isP(tokens[r + 1], "=")) start = r + 2;
      }
      if (start === undefined && isP(tokens[q - 1], ")")) {
        let r = q - 1, d = 0;
        for (; r > 0; r--) { if (isP(tokens[r], ")")) d++; else if (isP(tokens[r], "(")) { d--; if (d === 0) break; } }
        if (isI(tokens[r - 1]) && COMMAND_TYPES.test(tokens[r - 1].v) && isI(tokens[r - 2], "new")) start = r + 1;
      }
      const t = tokens[start];
      if (t && (t.t === "s" || (t.t === "i" && consts.has(t.v)))) {
        const before = places.length;
        consider(start, "beside-sp");
        const pl = places.length > before ? places[places.length - 1] : places.find((p) => p.file === file && p.start <= start && p.end >= start);
        if (pl) { pl.spOnVariable = true; if (pl.ctx.kind === "ctor") pl.ctx.initializerSp = true; }
        sp.place = "place";
      } else if (t) {
        sp.place = `a value held at run time: ${t.v}`;
      }
      continue;
    }
    for (let q = m?.open ?? 0; m && q < (m.close ?? tokens.length); q++) {
      let start;
      if (isI(tokens[q], sp.variable) && isP(tokens[q + 1], ".") && isI(tokens[q + 2], "CommandText") && isP(tokens[q + 3], "=")) start = q + 4;
      if (isI(tokens[q], sp.variable) && isP(tokens[q + 1], "=") && isI(tokens[q + 2], "new") && isI(tokens[q + 3]) && COMMAND_TYPES.test(tokens[q + 3].v) && isP(tokens[q + 4], "(") && !isP(tokens[q + 5], ")")) start = q + 5;
      if (start === undefined) continue;
      const t = tokens[start];
      if (t.t === "s" || (t.t === "i" && consts.has(t.v))) { consider(start, "beside-sp"); sp.place = "place"; }
      break;
    }
  }
  lexed.get(f).file = file;
  lexed.get(f).consider = consider;
}

// ---- Wrappers: a member whose string parameter it passes on as a procedure's name, by its own body ----
const wrappers = new Map(); // name -> [{file, member, paramIndex, arity, minArity}]
function addWrapper(file, m, index) {
  const key = m.name;
  const list = wrappers.get(key) ?? [];
  if (list.some((w) => w.file === file && w.member === m.id && w.paramIndex === index)) return false;
  list.push({ file, member: m.id, line: m.headerLine, paramIndex: index, arity: m.params.length, minArity: m.params.filter((p) => !p.optional).length });
  wrappers.set(key, list);
  return true;
}
for (let round = 0, grew = true; grew && round < 6; round++) {
  grew = false;
  for (const [, { tokens, members, file }] of lexed) {
    for (const m of members) {
      m.params.forEach((p, index) => {
        if (!p.name || !/^(string|String|System\.String)$/u.test(p.type)) return;
        for (let j = m.open; j < (m.close ?? tokens.length); j++) {
          if (!isI(tokens[j], p.name)) continue;
          const pl = places.find((q) => q.file === file && q.start === j && q.end === j);
          const passes = (() => {
            // as the argument after CommandType.StoredProcedure
            if (isP(tokens[j - 1], ",") && spAt(tokens, j - 4)) return true;
            if (isP(tokens[j - 1], ",") && isI(tokens[j - 6]) && isP(tokens[j - 5], ".") && spAt(tokens, j - 4)) return true;
            // as CommandText or a command's constructor argument, on a variable set to StoredProcedure here
            if (!pl) return false;
            return false;
          })();
          // `x.CommandText = p`, or `x = new SqlCommand(p, …)`, with x set to StoredProcedure in this body
          let commandVariable;
          if (isP(tokens[j - 1], "=") && isI(tokens[j - 2], "CommandText") && isP(tokens[j - 3], ".") && isI(tokens[j - 4])) commandVariable = tokens[j - 4].v;
          if (isP(tokens[j - 1], "(") && isI(tokens[j - 2]) && COMMAND_TYPES.test(tokens[j - 2].v) && isI(tokens[j - 3], "new") && isP(tokens[j - 4], "=") && isI(tokens[j - 5])) commandVariable = tokens[j - 5].v;
          const viaCommandSp = commandVariable !== undefined && spOnVariableIn(tokens, members, m.id, commandVariable);
          // as the name argument of a wrapper already known
          let viaWrapper = false;
          if (isP(tokens[j - 1], "(") || isP(tokens[j - 1], ",")) {
            let depth = 0, q = j - 1, argIndex = 0;
            for (; q > m.open; q--) {
              const x = tokens[q];
              if (isP(x, ")")) depth++;
              else if (isP(x, "(")) { if (depth === 0) break; depth--; }
              else if (depth === 0 && isP(x, ",")) argIndex++;
            }
            const callee = tokens[q - 1];
            if (isI(callee) && (wrappers.get(callee.v) ?? []).some((w) => w.paramIndex === argIndex && !(w.file === file && w.member === m.id))) viaWrapper = true;
          }
          if (passes || viaCommandSp || viaWrapper) { if (addWrapper(file, m, index)) grew = true; }
        }
      });
    }
  }
}
// a wrapper's name argument is a place even when no file creates the procedure it names
for (const [, { tokens, consider }] of lexed) {
  for (let k = 1; k < tokens.length; k++) {
    if (!(isI(tokens[k - 1]) && isP(tokens[k], "(") && (wrappers.has(tokens[k - 1].v) || HAND.has(tokens[k - 1].v)))) continue;
    const argStarts = [k + 1];
    let depth = 0, close = k + 1;
    for (; close < tokens.length; close++) {
      const x = tokens[close];
      if (x.t === "p" && (x.v === "(" || x.v === "[" || x.v === "{")) depth++;
      else if (x.t === "p" && (x.v === ")" || x.v === "]" || x.v === "}")) { if (depth === 0) break; depth--; }
      else if (depth === 0 && x.t === "p" && x.v === ",") argStarts.push(close + 1);
    }
    const known = wrappers.get(tokens[k - 1].v) ?? [{ paramIndex: HAND.get(tokens[k - 1].v), minArity: 0, arity: Infinity }];
    for (const w of known) {
      if (argStarts.length < w.minArity || argStarts.length > w.arity) continue;
      const t = tokens[argStarts[w.paramIndex]];
      if (t && t.t === "s" && !t.interp && /^\s*[A-Za-z_][\w.\[\]]*\s*$/u.test(t.v)) consider(argStarts[w.paramIndex], "beside-sp");
    }
  }
}
// a call to a wrapper, by name and a count of arguments it accepts, with its name argument a place
for (const pl of places) {
  if (pl.ctx.kind !== "call") continue;
  const list = (wrappers.get(pl.ctx.callee) ?? []).filter((w) => w.paramIndex === pl.ctx.argIndex && pl.ctx.argCount >= w.minArity && pl.ctx.argCount <= w.arity);
  if (list.length > 0) pl.wrapper = list.map((w) => `${w.file}:${w.line}`);
}

// ---- Forms ----
const declaredMethods = new Set();
for (const [, { members }] of lexed) for (const m of members) if (m.params.length > 0) declaredMethods.add(m.name);
for (const pl of places) {
  const c = pl.ctx;
  let form;
  if (pl.execNames.length > 0) form = "SQL text with EXEC";
  else if (c.kind === "call" && c.spArgIndex !== undefined && c.argIndex === c.spArgIndex + 1) form = /^(ExecuteReader|ExecuteNonQuery|ExecuteScalar|ExecuteDataset|ExecuteXmlReader|FillDataset|UpdateDataset)$/u.test(c.callee) && /SqlHelper/u.test(c.qualifier ?? "") ? "SqlHelper with CommandType.StoredProcedure" : "a helper's argument after CommandType.StoredProcedure";
  else if (pl.wrapper) form = "a project's wrapper (no command type at the call)";
  else if (((c.kind === "ctor" && COMMAND_TYPES.test(c.type) && c.argIndex === 0) || c.kind === "commandtext") && pl.spOnVariable) form = c.kind === "ctor" ? "command's constructor, CommandType set on it in the method" : "CommandText, CommandType set on it in the method";
  else if ((c.kind === "ctor" && COMMAND_TYPES.test(c.type) && c.argIndex === 0) || c.kind === "commandtext") form = "command's constructor or CommandText, no CommandType on it in the method";
  else if (c.kind === "call" && /^(GetStoredProcCommand|ExecuteSqlCommand|SqlQuery|ExecuteStoredProcedure\w*)$/u.test(c.callee)) form = `${c.callee}`;
  else if (c.kind === "call" && declaredMethods.has(c.callee) && pl.named && byName.has(pl.named.toLowerCase())) form = "a project's method given the name, its body not read through by the wrapper rule";
  else form = "a name in some other place";
  pl.form = form;
}

// An assignment of StoredProcedure that no place explains: what its command's name is, in that member.
for (const sp of spPlaces) {
  if (sp.place !== "assignment") continue;
  const covered = places.some((p) => p.file === sp.file && p.member === sp.member && (p.ctx.variable === sp.variable || (sp.variable === "(initializer)" && p.ctx.initializerSp)) && p.spOnVariable);
  if (covered) { sp.place = "place"; continue; }
  const { tokens, members } = [...lexed.values()].find((x) => x.file === sp.file);
  const m = members[sp.member];
  const params = new Set((m?.params ?? []).map((p) => p.name));
  let found;
  for (let j = m?.open ?? 0; m && j < (m.close ?? tokens.length); j++) {
    let start;
    if (isI(tokens[j], sp.variable) && isP(tokens[j + 1], ".") && isI(tokens[j + 2], "CommandText") && isP(tokens[j + 3], "=")) start = j + 4;
    if (isI(tokens[j], sp.variable) && isP(tokens[j + 1], "=") && isI(tokens[j + 2], "new") && isI(tokens[j + 3]) && COMMAND_TYPES.test(tokens[j + 3].v) && isP(tokens[j + 4], "(") && !isP(tokens[j + 5], ")")) start = j + 5;
    if (start === undefined) continue;
    let end = start;
    while (end < tokens.length && !(isP(tokens[end], ",") || isP(tokens[end], ")") || isP(tokens[end], ";"))) end++;
    found = tokens.slice(start, end).map((x) => (x.t === "s" ? JSON.stringify(x.v) : x.v)).join("");
    sp.place = end === start + 1 && params.has(tokens[start].v) ? "a parameter of its own method (a wrapper's body)" : `a value held at run time: ${found}`;
    break;
  }
  if (!found) sp.place = "no name found for its command in the method";
}
const unexplainedSp = spPlaces.filter((s) => s.place !== "place" && s.place !== "taken").map(({ file, line, place }) => ({ file, line, place }));
fs.writeFileSync(out, JSON.stringify({ root, definitions, commented, places, wrappers: Object.fromEntries(wrappers), spPlaces: spPlaces.map(({ file, line, place }) => ({ file, line, place: typeof place === "number" ? "place" : place ?? "none" })), unexplainedSp }, null, 1));
const tally = (key) => { const m = new Map(); for (const p of places) m.set(p[key], (m.get(p[key]) ?? 0) + 1); return [...m].sort((x, y) => y[1] - x[1]); };
const spTally = new Map();
for (const s of unexplainedSp) { const key = s.place.replace(/:.*/u, ""); spTally.set(key, (spTally.get(key) ?? 0) + 1); }
console.log(JSON.stringify({ definitions: definitions.length, inStrings: definitions.filter((d) => d.inString).length, commented: commented.length, sqlFiles: new Set(definitions.filter((d) => d.ext === ".sql").map((d) => d.file)).size, sqlDefinitions: definitions.filter((d) => d.ext === ".sql").length, distinct: byName.size, places: places.length, forms: tally("form"), held: tally("held"), spPlaces: spPlaces.length, spNotAPlace: [...spTally], wrapperNames: [...wrappers.keys()] }));
