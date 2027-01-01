/**
 * Makes the text of a C or C++ file readable to the grammar where it is not as it stands, and says which lines were given up
 * for it.
 *
 * The grammar reads a file as it is written, before any preprocessor: every branch of an `#if` at once, and a macro as an
 * ordinary name. Most files read well so. Where one does not, a single brace that two branches both open can cost the whole
 * file: curl's `lib/vtls/openssl.c` read as 5,616 lines that declare nothing (2026-12-31). So a file with unread lines is read
 * again, each time with one more thing made plain, and the reading that leaves the fewest lines unread is kept:
 *
 * 1. A conditional section whose branches do not close what they open is read in one branch.
 * 2. So is one the grammar could not read a line of, looked at by itself, without what stands inside a section within it.
 * 3. Words of one compiler's dialect are written over: `_Atomic(…)`, `__asm { … }`.
 * 4. So is a macro that only decorates a declaration: `CURL_EXTERN`, `GUARDED_BY(lock)`, `class API Name`.
 * 5. So is what else a macro writes that the grammar cannot know, one kind after another (`c.macros.ts`).
 * 6. In C, a name that is a word of C++ alone (`new`, `class`) stands under another while the file is read.
 *
 * Which branch is read is one answer for the whole file: every condition is taken to hold, or not to, whichever keeps more
 * lines, so that a brace opened under a condition is closed under the same one. The lines of the other branches are said
 * unread. A macro written over loses no line.
 */
import type { LineSpan } from "../coreTypes";
import { GIVEN, MACRO, ONE, plainer, RULES, STANDS_FOR, withoutCommentsInMacros } from "./c.macros";
import { inSpaces } from "./spaces";
import { joinedSpans, readTree, type SyntaxNode } from "./treeSitter";

/** What was read of a file, and the lines of it that were not. */
export interface ReadC<T> { value: T; unread: LineSpan[] }

const DIRECTIVE = /^[ \t]*#[ \t]*(ifdef|ifndef|if|elifdef|elifndef|elif|else|endif)\b(.*)$/u;
const linesOf = (spans: readonly LineSpan[]): number => spans.reduce((sum, { from, to }) => sum + to - from + 1, 0);

/** Reads a C or C++ text, made plainer step by step while lines of it stay unread. */
export async function readC<T>(text: string, cpp: boolean, read: (root: SyntaxNode) => T): Promise<ReadC<T>> {
  let grammar: LineSpan[] = [];
  const attempt = async (from: Plain): Promise<ReadC<T>> => {
    const value = await readTree("cpp", from.text, (root) => { grammar = unreadOf(root); return read(root); });
    return { value: from.names ? withNames(value, from.names) : value, unread: joinedSpans(grammar, from.unread) };
  };
  // The grammar knows a line that goes on only by a backslash right before the line feed, where Windows puts a sign between.
  let plain: Plain = { text: withoutCommentsInMacros(text.replace(/\\\r\n/gu, " \\\n")), unread: [] }, best = await attempt(plain), errors = grammar;
  const steps: ((from: Plain) => Plain)[] = [
    withoutDialect,
    (from) => inOneBranch(from, []),
    (from) => inOneBranch(from, errors),
    (from) => withoutDecoration(from, errors, cpp),
    ...RULES.map((rule) => (from: Plain): Plain => { const names = new Map(from.names ?? []), made = plainer(from.text, errors, rule, names); return { ...from, text: made, ...(names.size > 0 ? { names } : {}) }; }),
    ...(cpp ? [] : [withoutWordsOfCpp])
  ];
  // Every step once, and then once more, since what one of them mends may have hidden the fault of another.
  for (const step of [...steps, ...steps]) {
    if (errors.length === 0) break;
    const next = step(plain);
    if (next.text === plain.text) continue;
    const again = await attempt(next);
    if (linesOf(again.unread) >= linesOf(best.unread)) continue;
    plain = next; best = again; errors = grammar;
  }
  return best;
}

/** A text on its way to be read: the lines given up so far, and the names that stand under another. */
interface Plain { text: string; unread: LineSpan[]; names?: ReadonlyMap<string, string> }

// ---------------------------------------------------------------------------
// Conditional sections
// ---------------------------------------------------------------------------

interface Section { branches: { line: number; holds: Condition | null }[]; end: number; within: Section | null }
/** What a branch asks: a condition by its text, and whether it asks that it hold or that it not hold; or an answer the text gives itself. */
type Condition = { key: string; is: boolean } | boolean;

/** What a directive asks. `#ifdef X`, `#if X` and `#if defined(X)` ask the same; anything longer is one condition by its whole text. */
function conditionOf(name: string, written: string): Condition {
  let text = written.replace(/\/\*.*?\*\/|\/\/.*$|\/\*.*$/gu, "").replace(/\s+/gu, " ").trim(), is = !name.endsWith("ndef");
  for (;;) {
    const denied = /^!\s*(\w+|\(.*\)|defined\s*\(?\s*\w+\s*\)?)$/u.exec(text);
    if (denied) { is = !is; text = denied[1]; continue; }
    const asked = /^defined\s*\(\s*(\w+)\s*\)$|^defined\s+(\w+)$|^\(\s*(\w+)\s*\)$/u.exec(text);
    if (!asked) break;
    text = asked[1] ?? asked[2] ?? asked[3];
  }
  if (/^\d+$/u.test(text)) return (Number(text) !== 0) === is;
  return { key: text.replace(/ /gu, ""), is };
}

/** Reads every section that splits a construct in one of its branches: one that leaves a bracket open or closes one it did not open, or one with an unread line of its own. */
function inOneBranch(from: Plain, errors: readonly LineSpan[]): Plain {
  const lines = from.text.split("\n"), depths = depthsOf(lines), sections: Section[] = [], open: Section[] = [], owner: (Section | null)[] = [];
  lines.forEach((line, at) => {
    const directive = depths.code[at] ? DIRECTIVE.exec(line.replace(/\r$/u, "")) : null; owner[at] = open.at(-1) ?? null;
    if (!directive) return;
    const [, name, rest] = directive;
    if (name.startsWith("if")) { const section: Section = { branches: [{ line: at, holds: conditionOf(name, rest) }], end: -1, within: open.at(-1) ?? null }; sections.push(section); open.push(section); owner[at] = section; }
    else if (open.length > 0) { const top = open.at(-1)!; if (name === "endif") { top.end = at; open.pop(); } else top.branches.push({ line: at, holds: name === "else" ? null : conditionOf(name, rest) }); }
  });
  const inError = new Set<Section>();
  for (const { from: first, to } of errors) for (let line = first - 1; line < to; line += 1) { const section = owner[line]; if (section) inError.add(section); }
  // A statement begun on the line before a section and ended in each of its branches: `do`, `else`, `if (x)`.
  for (const { to } of errors) { let next = to; while (next < lines.length && !lines[next].trim()) next += 1; const section = sections.find((one) => one.branches[0].line === next); if (section) inError.add(section); }
  const bounds = (section: Section): number[] => [...section.branches.map(({ line }) => line), section.end];
  const uneven = (section: Section): boolean => { const at = bounds(section); return section.branches.some((_, i) => { const before = depths.after[at[i]]; let lowest = before; for (let line = at[i] + 1; line < at[i + 1]; line += 1) lowest = Math.min(lowest, depths.lowest[line]); return lowest < before || depths.after[at[i + 1] - 1] !== before; }); };
  const split = sections.filter((section) => section.end >= 0 && (uneven(section) || inError.has(section)));
  if (split.length === 0) return from;
  // One answer for a condition, whichever keeps more lines.
  const weighs = new Map<string, number>(), filled = (first: number, end: number): number => { let n = 0; for (let line = first + 1; line < end; line += 1) if (lines[line].trim()) n += 1; return n; };
  for (const section of split) { const at = bounds(section), [first] = section.branches; if (typeof first.holds !== "object" || first.holds === null) continue; const { key, is } = first.holds, rest = filled(at[1], section.end); weighs.set(key, (weighs.get(key) ?? 0) + (filled(at[0], at[1]) - rest) * (is ? 1 : -1)); }
  const holds = (asked: Condition | null): boolean => asked === null || (typeof asked === "boolean" ? asked : ((weighs.get(asked.key) ?? 0) > 0) === asked.is);
  const gone = new Set<number>(), written = new Set<number>(), blank = (line: number): void => { lines[line] = inSpaces(lines[line]); written.add(line); };
  for (const section of split) {
    if (written.has(section.branches[0].line)) continue;
    const at = bounds(section), chosen = section.branches.findIndex(({ holds: asked }) => holds(asked));
    for (const line of at) blank(line);
    section.branches.forEach((_, i) => { if (i !== chosen) for (let line = at[i] + 1; line < at[i + 1]; line += 1) if (!written.has(line)) { if (lines[line].trim() && !DIRECTIVE.test(lines[line])) gone.add(line + 1); blank(line); } });
  }
  return { ...from, text: lines.join("\n"), unread: joinedSpans(from.unread, [...gone].map((line) => ({ from: line, to: line }))) };
}

/** Of every line: whether it begins in code, and how deep in brackets the text is after it and at the least on it; comments, strings and directives, with the lines they go on over, count nothing. */
function depthsOf(lines: readonly string[]): { code: boolean[]; after: number[]; lowest: number[] } {
  const code: boolean[] = [], after: number[] = [], lowest: number[] = []; let depth = 0, comment = false, directive = false, text = "";
  for (const line of lines) {
    code.push(!comment && !directive); let low = depth;
    const goesOn = /\\\r?$/u.test(line);
    if (directive || (!comment && /^[ \t]*#/u.test(line))) { directive = goesOn; after.push(depth); lowest.push(low); if (!goesOn && /\/\*(?!.*\*\/)/u.test(line)) comment = true; continue; }
    for (let at = 0; at < line.length; at += 1) {
      const sign = line[at];
      if (comment) { if (sign === "*" && line[at + 1] === "/") { comment = false; at += 1; } continue; }
      if (sign === "/" && line[at + 1] === "/") break;
      if (sign === "/" && line[at + 1] === "*") { comment = true; at += 1; continue; }
      if (sign === "\"" || sign === "'" || text) { const ends = text || sign; for (at += text ? 0 : 1; at < line.length && line[at] !== ends; at += 1) if (line[at] === "\\") at += 1; text = at >= line.length && goesOn ? ends : ""; continue; }
      if (sign === "{" || sign === "(" || sign === "[") depth += 1;
      else if (sign === "}" || sign === ")" || sign === "]") { depth -= 1; low = Math.min(low, depth); }
    }
    after.push(depth); lowest.push(low);
  }
  return { code, after, lowest };
}

// ---------------------------------------------------------------------------
// Macros that decorate, and words of C++ in C
// ---------------------------------------------------------------------------

/** What may stand between a function's brackets and its end: `bool f(int x) const EXCLUSIVE_LOCKS_REQUIRED(lock);` */
const AFTER = new RegExp(String.raw`(\)(?:\s*(?:const|noexcept|override|final)\b)*\s*)((?:${ONE}\s*)+)(?=;|\{|=|:(?!:)|$)`, "gu");
/** The same on a line of its own, where the line before it ended a list of parameters. */
const AFTER_ALONE = new RegExp(String.raw`^(\s*)((?:${ONE}\s*)+)(?=;|\{|=|$)`, "u"), ENDS_PARAMETERS = /\)\s*(?:(?:const|noexcept|override|final)\s*)*$/u;
/** `class API Name {`, `struct EXPORT Options final : Base {`: looked for in the whole file, since the grammar takes such a class for a function and stumbles only over what stands in it. */
const NAMED_AFTER = new RegExp(String.raw`(\b(?:class|struct|union)\s+)(${ONE})(?=\s+[A-Za-z_]\w*\s*(?:final\s*)?[:{])`, "gu");
const ALONE = new RegExp(String.raw`^\s*${ONE}\s*$`, "u");
/** Each finds something that decorates, after what must stand before it. */
const DECORATION: readonly RegExp[] = [
  AFTER,
  // `int count GUARDED_BY(lock);`
  new RegExp(String.raw`(\b(?!(?:return|case|else|goto|throw|new|delete|sizeof|do|co_return|co_await)\b)[A-Za-z_]\w*(?:\[[^\]]*\])*\s+)(${MACRO}${GIVEN})(?=\s*(?:[;={]|$))`, "gu"),
  // `CURL_EXTERN CURLcode curl_easy_perform(CURL *curl);`
  new RegExp(String.raw`^(\s*(?:(?:extern|static|inline|typedef|template\s*<[^>]*>)\s+)*)(${ONE})(?=\s+(?:(?:const|struct|union|enum|unsigned|signed|static|inline|extern|virtual|explicit|constexpr)\s+)*[A-Za-z_][\w:]*(?:<[^;(){}]*>)?[\s*&]+[A-Za-z_~])`, "gu"),
  // `int HTS_RESULT_USED parse(const char *text)`
  new RegExp(String.raw`(^\s*(?:[A-Za-z_][\w:]*(?:<[^;(){}]*>)?[\s*&]+)+)(${MACRO})(?=\s+[A-Za-z_][\w:]*\s*\()`, "gu"),
  // `const STACK_OF(X509_EXTENSION) *names`: what is left is the name of a type.
  new RegExp(String.raw`(${MACRO})(\s*\(\s*[A-Za-z_]\w*\s*\))(?=\s*\*+\s*[A-Za-z_)])`, "gu"),
  // `Env& operator=(const Env&) = delete;`
  /(\)\s*(?:(?:const|noexcept|override)\s*)*)(=\s*(?:delete|default|0))(?=\s*;)/gu
];
/** The lines the grammar lost. A `;` or a `,` that it supposes after a call is none: the macro writes it itself, as `KHASH_MAP_INIT_STR(names, int)` does, or opens the block that follows. */
function unreadOf(root: SyntaxNode): LineSpan[] {
  const lost: LineSpan[] = [], lineOf = (node: SyntaxNode): number => node.startPosition.row + 1;
  const walk = (node: SyntaxNode): void => {
    const from = lineOf(node), end = node.endPosition;
    if (node.type === "ERROR") { const first = node.equals(root) ? 1 : from; lost.push({ from: first, to: Math.max(first, end.column === 0 && end.row + 1 > first ? end.row : end.row + 1) }); return; }
    if (node.isMissing) {
      const up = node.parent, before = up?.namedChildren.filter((one) => one && one.type !== "comment" && !one.isMissing).at(-1);
      if (!(node.type === ";" && up?.type === "expression_statement" && before?.type === "call_expression") && !(node.type === "," && up?.type === "enumerator_list")) lost.push({ from, to: from });
      return;
    }
    if (!node.hasError) return;
    const inside = node.children.filter((child) => child && (child.hasError || child.isMissing));
    if (inside.length === 0) lost.push({ from, to: Math.max(from, end.row + 1) }); else for (const child of inside) walk(child);
  };
  walk(root); return joinedSpans(lost, []);
}

/** Words before a type or a name that the grammar does not know: `_Atomic(int) count` is an `int`, and Microsoft's `__asm` block is no C. */
function withoutDialect(from: Plain): Plain {
  return { ...from, text: from.text
    .replace(/\b_Atomic(\s*\()([^()\n]*)\)/gu, (_whole, open: string, type: string) => `${inSpaces(`_Atomic${open}`)}${type} `)
    .replace(/\b_{1,2}asm(?:m__)?\b[ \t]*(?:\r?\n[ \t]*)?\{[^{}]*\}/gu, inSpaces)
    .replace(/^([ \t]*)_{1,2}asm\b(?!\s*(?:\(|volatile|goto|\{)).*$/gmu, inSpaces)
    .replace(/\b(?:__cdecl|__stdcall|__fastcall|__forceinline|_Noreturn|__inline__|__extension__|__restrict__)\b/gu, inSpaces) };
}

/** Writes over what decorates a declaration, on the lines the grammar could not read and the one before and after each. */
function withoutDecoration(from: Plain, errors: readonly LineSpan[], cpp: boolean): Plain {
  const lines = from.text.replace(NAMED_AFTER, (_whole, before: string, found: string) => before + inSpaces(found)).split("\n"); let done = -1;
  for (const { from: first, to } of errors) for (let at = Math.max(done + 1, first - 2); at < Math.min(to + 1, lines.length); at += 1) {
    done = at; let line = lines[at]; if (/^\s*(?:#|$)/u.test(line)) continue;
    for (const pattern of DECORATION) line = line.replace(pattern, (_whole, before: string, found: string) => before + inSpaces(found));
    const before = lines.slice(Math.max(0, at - 3), at).filter((one) => one.trim()).at(-1) ?? "";
    // `HTSLIB_EXPORT` on the line before what it exports.
    if (ALONE.test(line) && (before === "" || /(?:[;{}:]|\*\/|^\s*(?:#|\/\/).*)\s*$/u.test(before))) line = inSpaces(line);
    if (AFTER_ALONE.test(line) && ENDS_PARAMETERS.test(before)) line = line.replace(AFTER_ALONE, (_whole, before: string, found: string) => before + inSpaces(found));
    // `"at %"PRId64" of"`: the grammar takes the macro's name for a part of the text's own ending.
    if (!cpp) line = line.replace(/("(?:[^"\\]|\\.)*")([A-Za-z_]\w*)(?=\s*(?:["),;]|$))/gu, (_whole, before: string, found: string) => before + inSpaces(found));
    lines[at] = line;
  }
  return { ...from, text: lines.join("\n") };
}

/** Words that C++ keeps for itself and C gives to anybody. */
const WORDS_OF_CPP = /(?<![\w"'.#>])(?:catch|class|co_await|co_return|co_yield|concept|const_cast|delete|dynamic_cast|explicit|export|final|friend|mutable|namespace|new|operator|override|private|protected|public|reinterpret_cast|requires|static_cast|template|this|throw|try|typeid|typename|using|virtual)\b|(?<=[.>]\s*)(?:class|delete|export|namespace|new|operator|private|protected|public|template|this|try|typename|using|virtual)\b/gu;
/** Whether a header is written for C++ and for nobody else. */
const FOR_CPP = /^[ \t]*(?:class\s+\w+[^;]*\{|namespace\b|template\s*<|(?:public|private|protected)\s*:|using\s)/mu;

/** Lets the names of a C file that are words of C++ stand under others of the same length while it is read. */
function withoutWordsOfCpp(from: Plain): Plain {
  if (FOR_CPP.test(from.text)) return from;
  const names = new Map<string, string>(from.names ?? []);
  // The last letter becomes one no C file holds, so that every place in the text stays where it is.
  const text = from.text.replace(WORDS_OF_CPP, (word) => { const other = word.slice(0, -1) + STANDS_FOR; names.set(other, word); return other; });
  return { ...from, text, names };
}

/** What was read, with every name that stood under another as it is written. */
function withNames<T>(value: T, names: ReadonlyMap<string, string>): T {
  if (typeof value === "string") { let text: string = value; if (text.includes(STANDS_FOR)) for (const [other, word] of names) text = text.replaceAll(other, word); return text as T; }
  if (value instanceof Set) return new Set([...value].map((one: unknown) => withNames(one, names))) as T;
  if (value instanceof Map) return new Map([...value].map((one: unknown) => withNames(one, names) as [unknown, unknown])) as T;
  if (Array.isArray(value)) return value.map((one: unknown) => withNames(one, names)) as T;
  if (typeof value === "object" && value !== null) return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, withNames(one, names)])) as T;
  return value;
}
