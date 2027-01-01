/**
 * What a macro writes into C that the grammar cannot know: a type given to it as an argument, a type it makes, a string it
 * stands for, a word it sets before or after a name. Each is written over, on the lines where the grammar lost its way and the
 * one before and after each, with blanks, so that every other place in the text stays where it is. `c.readable.ts` makes one
 * more kind plain at each reading, and keeps what leaves fewer lines unread. Measured on SAMtools, libuv and bedtools on
 * January 1, 2027: of 201 C files with lines unread 32 have any left.
 */
import type { LineSpan } from "../coreTypes";
import { inSpaces } from "./spaces";

/** What is given to a macro, in brackets three deep; a macro as C writers name one, in capitals; and one with or without what is given to it. */
export const GIVEN = String.raw`\s*\([^();{}]*(?:\([^();{}]*(?:\([^();{}]*\)[^();{}]*)*\)[^();{}]*)*\)`, MACRO = String.raw`\b[A-Z][A-Z0-9_]{2,}\b`, ONE = `${MACRO}(?:${GIVEN})?`;
/** The letter that ends a name which stands for another while a file is read: no C file holds it, and every place in the text stays where it is. */
export const STANDS_FOR = "\u02D0";

/** The grammar ends a macro's body at a comment, and reads what follows it on the next lines as code. */
export function withoutCommentsInMacros(text: string): string {
  return text.replace(/^[ \t]*#[ \t]*define\b(?:[^\n]*\\\r?\n)+[^\n]*/gmu, (whole) => whole.replace(/"(?:[^"\\\n]|\\.)*"|\/\*[^]*?\*\//gu, (one) => one.startsWith("/") ? one.replace(/[^\\\r\n]|\\(?!\r?\n)/gu, " ") : one));
}

const PRIMITIVE = /^(?:bool|char|int|float|double|void|size_t|ssize_t|ptrdiff_t|intptr_t|uintptr_t|charptr_t|nullptr_t|max_align_t|u?int(?:8|16|32|64)_t|char(?:8|16|32|64)_t)$/u, SIZE = /^(?:unsigned|signed|long|short)$/u;
/** A type among what is given to a call, where C has values alone: `va_arg(list, unsigned char *)`, `kh_init(const char *)`. */
const GIVEN_TYPE = /(\b(?!(?:sizeof|alignof|_Alignof|decltype|typeof|__typeof__|return|if|while|for|switch)\b)[A-Za-z_]\w*\s*\(\s*|,\s*)((?:(?:const|volatile|struct|union|enum|unsigned|signed|long|short)\s+)*)([A-Za-z_]\w*)((?:\s*\*(?:\s*const\b)?)*)(?=\s*[,)])/gu;
/** Leaves the first thing found and writes over the second. */
const over = (line: string, pattern: RegExp): string => line.replace(pattern, (_whole, before: string, found: string) => before + inSpaces(found));

/** The beginning of what C declares a function with: words, and then a name that no macro has. */
const DECLARES = /^\s*(?!(?:return|else|do|case|goto|typedef)\b)(?:[A-Za-z_]\w*[\s*]+)+(?![A-Z][A-Z0-9_]{2,}\s*\()[A-Za-z_]\w*\s*\(/u;
/** Whether a line belongs to such a declaration, which may have begun a few lines above: there a type stands by itself rightly, as in `int open(const char *, void *);`. */
function isInDeclaration(lines: readonly string[], at: number): boolean {
  let from = at; while (from > 0 && at - from < 12 && !/(?:[;{}:]|\*\/|^\s*(?:#.*)?)\s*$/u.test(lines[from - 1])) from -= 1;
  const text = lines.slice(from, at + 1).join("\n"); return !text.includes("{") && DECLARES.test(text);
}

/** One line made plainer; the next line, a place to note which name stands for which, and whether the line declares a function. */
type Rule = (line: string, next: string, standing: Map<string, string>, declares: () => boolean) => string;
/** One kind of thing after another. */
export const RULES: readonly Rule[] = [
  (line, _next, standing, declares) => {
    if (declares()) return line;
    for (let again = 0; again < 2; again += 1) line = line.replace(GIVEN_TYPE, (whole, before: string, words: string, name: string, stars: string) => {
      const primitive = PRIMITIVE.test(name); if (!words && !stars.trim() && !primitive) return whole;
      let other = name; if (primitive || SIZE.test(name)) { other = name.slice(0, -1) + STANDS_FOR; standing.set(other, name); }
      return before + inSpaces(words) + other + inSpaces(stars);
    }).replace(/,(\s*),/gu, " $1,");
    return line;
  },
  // `khash_t(s2i) *names`, `(khash_t(s2i)*)`, `typedef khash_t(bin) bidx_t;`: what is left is the name of the macro, which stands for a type.
  (line) => over(line, /((?:^|[(,;{]|\b(?:const|static|extern|typedef|struct|inline)\b)\s*[A-Za-z_]\w*)(\s*\(\s*[A-Za-z_]\w*\s*\))(?=\s*\*+\s*(?:[A-Za-z_]|\))|\s+[A-Za-z_]\w*\s*(?:[;=,)[]))/gu),
  // `"at " PRId64 " of"`, `(PREFIX "name")`.
  (line) => {
    for (let again = 0; again < 3; again += 1) line = over(line.replace(/("(?:[^"\\]|\\.)*")(\s*)([A-Z]\w*(?:\(\s*\w+\s*\))?)(?=\s*(?:["),;]|\/[/*]|$))/gu, (_whole, before: string, gap: string, found: string) => before + gap + inSpaces(found)), /([(,]\s*|^\s*)([A-Z]\w*)(?=\s*"(?:[^"\\]|\\.)*"\s*(?:[),;"]|$))/gu);
    return line;
  },
  // `typedef BOOL (WINAPI *name)(…)`, `DISPPARAMS FAR* p`.
  (line) => over(over(line, /(\(\s*)([A-Z][A-Z0-9_]{2,}|__\w+)(?=\s*\*)/gu), /(\w\s+)(FAR|NEAR)(?=\s*\*)/gu),
  // `int ntot HTS_UNUSED = 0;`, `CURLM *multi HTS_UNUSED,`.
  (line) => over(over(line, AFTER_A_NAME), /(\w\s*)(__asm__\s*\([^()]*\))(?=\s*[=;])/gu),
  // `static inline ssize_t HTS_RESULT_USED` with the name on the next line; `void* __RPC_USER f(`; `char * HTS_FORMAT(PRINTF, 1, 2) f(`; `static kh_inline khint_t f(`.
  (line, next) => over(over(/^\s*[A-Za-z_]\w*\s*\(/u.test(next) ? over(line, BEFORE_A_LINE) : line, /^(\s*(?:[A-Za-z_]\w*[\s*]+)+)((?:__\w+|[A-Z][A-Z0-9_]{2,}))(?=\s+[A-Za-z_]\w*\s*\()/u), BEFORE_A_NAME)
    .replace(/^(\s*(?:static|extern)\s+)(\w*inline\w*)(?=\s)/u, (_whole, before: string, found: string) => before + (found === "inline" ? found : inSpaces(found)))
];
const AFTER_A_NAME = new RegExp(String.raw`((?<!\w)[A-Za-z_]\w*[\s*]+[A-Za-z_]\w*(?:\[[^\]]*\])*\s+)(${MACRO})(?=\s*[=,;)])`, "gu");
const BEFORE_A_LINE = new RegExp(String.raw`^(\s*(?:[A-Za-z_]\w*[\s*]+)+)(${ONE})(?=\s*$)`, "u"), BEFORE_A_NAME = new RegExp(String.raw`^(\s*(?:[A-Za-z_]\w*[\s*]+)+)(${MACRO}${GIVEN})(?=\s+[A-Za-z_]\w*\s*\()`, "u");

/** Goes over the lines the grammar could not read, and the one before and after each, with one rule. */
export function plainer(text: string, errors: readonly LineSpan[], rule: Rule, standing: Map<string, string>): string {
  const lines = text.split("\n"); let done = -1;
  for (const { from, to } of errors) for (let at = Math.max(done + 1, from - 2); at < Math.min(to + 1, lines.length); at += 1) { done = at; if (!/^\s*(?:#|$)/u.test(lines[at])) lines[at] = rule(lines[at], lines[at + 1] ?? "", standing, () => isInDeclaration(lines, at)); }
  return lines.join("\n");
}
