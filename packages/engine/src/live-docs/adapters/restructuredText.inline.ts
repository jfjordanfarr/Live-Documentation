/**
 * The inline markup of reStructuredText, read by docutils' own rules of where a span begins and ends, so that a title
 * and a paragraph can be said in plain words and a link inside a sentence is found where docutils finds one.
 *
 * @remarks
 * The rules are those of the reStructuredText specification ("Inline markup recognition rules") as
 * `docutils/parsers/rst/states.py` applies them: a start mark stands at the start of the text or after a space or an
 * opening character, and is followed by something other than a space; an end mark the other way round; a mark inside
 * quotes of its own, or after a backslash, is a character like any other.
 *
 * The work is linear in the text: each span found moves the reading behind it, and a mark for which no end was found
 * is not looked for again.
 *
 * @module
 */

/** One piece of inline markup. Its content is as written, backslashes included. */
export interface RstSpan {
  readonly kind: "literal" | "strong" | "emphasis" | "substitution" | "note" | "reference" | "role" | "target" | "name";
  readonly start: number;
  readonly end: number;
  readonly content: string;
  /** The role of interpreted text, without its colons; empty for the default role. */
  readonly role?: string;
}

/** What may stand before a start mark and behind an end mark: these of ASCII's marks, and any bracket, quote, dash or point beyond it. */
const OPENING = /[\s"'(<[{\-/:]/u, OPENING_BEYOND = /[\p{Ps}\p{Pi}\p{Pf}\p{Pd}\p{Po}]/u;
const CLOSING = /[\s\\.,;!?\-/:'")>\]}]/u, CLOSING_BEYOND = /[\p{Pe}\p{Pi}\p{Pf}\p{Pd}\p{Po}]/u;
const QUOTES: Readonly<Record<string, string>> = { "\"": "\"", "'": "'", "(": ")", "<": ">", "[": "]", "{": "}" };
const SPACE = /\s/u;

/** A reference name: letters and digits, with single marks between them. */
export const SIMPLE_NAME = "[\\p{L}\\p{N}]+(?:[-._+:][\\p{L}\\p{N}]+)*";
const WORD = new RegExp(SIMPLE_NAME, "uy");
const ROLE_BEFORE = new RegExp(`:(${SIMPLE_NAME}):(?=\`(?!\`))`, "uy");
const ROLE_AFTER = new RegExp(`(?::(${SIMPLE_NAME}):)?(__?)?`, "uy");
const NOTE = new RegExp(`\\[(?:[0-9]+|#(?:${SIMPLE_NAME})?|\\*|${SIMPLE_NAME})\\]_`, "uy");

const isOneOf = (character: string, ascii: RegExp, beyond: RegExp): boolean => ascii.test(character) || (character > "\u007f" && beyond.test(character));
const opens = (text: string, at: number): boolean => at === 0 || isOneOf(text[at - 1], OPENING, OPENING_BEYOND);
const closes = (text: string, at: number): boolean => at >= text.length || isOneOf(text[at], CLOSING, CLOSING_BEYOND);

function sticky(pattern: RegExp, text: string, at: number): RegExpExecArray | null {
  pattern.lastIndex = at;
  return pattern.exec(text);
}

/** The inline markup of one block of text, in order; nothing stands inside anything else, as docutils reads it. */
export function rstSpans(text: string): RstSpan[] {
  const spans: RstSpan[] = [];
  const escaped = new Uint8Array(text.length + 1);
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === "\\") {
      index += 1;
      escaped[index] = 1;
    }
  }
  /** The kinds of span that no end stands ahead of, so that none is looked for twice. */
  const endless = new Set<string>();

  /** Whether a start mark of `length` characters may begin a span here. */
  const starts = (at: number, length: number): boolean => {
    const next = text[at + length];
    if (next === undefined || SPACE.test(next) || !opens(text, at)) return false;
    return !(at > 0 && QUOTES[text[at - 1]] === next);
  };
  /** Where the end mark of a span stands whose content begins at `from`, `width` saying how long the mark is there; -1 where the text has none. */
  const endOf = (kind: RstSpan["kind"], mark: string, from: number, width: (at: number) => number): number => {
    if (endless.has(kind)) return -1;
    const verbatim = kind === "literal";
    for (let at = text.indexOf(mark, from + 1); at !== -1; at = text.indexOf(mark, at + 1)) {
      const spaced = SPACE.test(text[at - 1]) && (verbatim || escaped[at - 1] === 0);
      if (!spaced && (verbatim || escaped[at] === 0) && closes(text, at + width(at))) return at;
    }
    endless.add(kind);
    return -1;
  };
  /** Takes a span between two marks, and says where the reading goes on: behind the span, or behind a start mark that begins none. */
  const between = (kind: RstSpan["kind"], open: string, close: string, at: number, width = (_at: number): number => close.length): number => {
    const from = at + open.length;
    if (!starts(at, open.length)) return from;
    const end = endOf(kind, close, from, width);
    if (end === -1) return from;
    spans.push({ kind, start: at, end: end + width(end), content: text.slice(from, end) });
    return end + width(end);
  };

  let at = 0;
  while (at < text.length) {
    const character = text[at];
    if (character === "\\") {
      at += 2;
    } else if (character === "*") {
      at = text[at + 1] === "*" ? between("strong", "**", "**", at) : between("emphasis", "*", "*", at);
    } else if (character === "|" && text[at + 1] !== "|") {
      at = between("substitution", "|", "|", at, (end) => text.startsWith("__", end + 1) ? 3 : text[end + 1] === "_" ? 2 : 1);
    } else if (character === "_" && text[at + 1] === "`") {
      at = between("target", "_`", "`", at);
    } else if (character === "[" && opens(text, at)) {
      const note = sticky(NOTE, text, at);
      if (note !== null && closes(text, at + note[0].length)) {
        spans.push({ kind: "note", start: at, end: at + note[0].length, content: note[0].slice(1, -2) });
        at += note[0].length;
      } else {
        at += 1;
      }
    } else if (character === "`" && text[at + 1] === "`") {
      at = between("literal", "``", "``", at);
    } else if (character === "`" || (character === ":" && opens(text, at))) {
      const before = character === ":" ? sticky(ROLE_BEFORE, text, at) : null;
      if (character === ":" && before === null) {
        at += 1;
        continue;
      }
      const lead = before === null ? 1 : before[0].length + 1;
      const from = at + lead;
      if (!starts(at, lead)) {
        at = from;
        continue;
      }
      const after = (end: number): number => 1 + (sticky(ROLE_AFTER, text, end + 1)?.[0].length ?? 0);
      const end = endOf("role", "`", from, after);
      if (end === -1) {
        at = from;
        continue;
      }
      const tail = sticky(ROLE_AFTER, text, end + 1);
      const role = before?.[1] ?? tail?.[1];
      spans.push({
        kind: tail?.[2] !== undefined && role === undefined ? "reference" : "role",
        start: at,
        end: end + after(end),
        content: text.slice(from, end),
        ...(tail?.[2] !== undefined && role === undefined ? {} : { role: role ?? "" })
      });
      at = end + after(end);
    } else {
      const word = sticky(WORD, text, at);
      if (word === null) {
        at += 1;
        continue;
      }
      // A run of letters is passed whole, whether or not it names something.
      const end = at + word[0].length;
      const marks = text[end] !== "_" ? 0 : text[end + 1] === "_" ? 2 : 1;
      if (marks > 0 && opens(text, at) && closes(text, end + marks)) {
        spans.push({ kind: "name", start: at, end: end + marks, content: word[0] });
      }
      at = end + marks;
    }
  }
  return spans;
}

/** Text without its backslashes: an escaped space is nothing, any other escaped character itself. */
export function unescapeRst(text: string): string {
  return text.replace(/\\([\s\S]?)/gu, (_, character: string) => SPACE.test(character) ? "" : character);
}

/** An address as docutils reads it from the lines it is written over: spaces taken out, but for an escaped one. */
export function rstAddress(text: string): string {
  return text.replace(/\\([\s\S]?)|\s+/gu, (_, character: string | undefined) => character ?? "");
}

/** The words of a reference and the address or name in angle brackets behind them, where it holds one. */
export function embeddedTarget(content: string, needsSpace: boolean): { text: string; target: string } | undefined {
  if (!content.endsWith(">") || content.endsWith("\\>")) return undefined;
  const open = content.lastIndexOf("<");
  if (open === -1 || (open > 0 && (content[open - 1] === "\\" || (needsSpace && !SPACE.test(content[open - 1]))))) return undefined;
  const target = content.slice(open + 1, -1);
  return target === "" || SPACE.test(target[0]) ? undefined : { text: content.slice(0, open).trim(), target };
}

/** A name as references are matched: in lower case, its spaces single. */
export const rstName = (name: string): string => unescapeRst(name).toLowerCase().replace(/\s+/gu, " ").trim();

/** What a document defines for its references: the texts that stand for a substitution, and the names it gives its targets. */
export interface RstDefinitions {
  readonly substitutions: ReadonlyMap<string, string>;
  readonly targets: ReadonlySet<string>;
}

const PUNCTUATION = /[!-/:-@[-`{-~]/u;
/** How long a text may become by what is put in for its substitutions; no text that is read grows so, and one made to exhaust the reader could. */
const LONGEST = 1 << 16;

/** A role that names code, by Sphinx's domains; and among them those that name what is called. */
const NAMES_CODE = /^(?:(?:py|c|cpp|js):)?(?:func|meth|class|attr|mod|exc|data|const|obj|type|member|macro|struct|enum|deco)$/u;
const NAMES_A_CALL = /(?:^|:)(?:func|meth)$/u;

/** What Sphinx shows for a role's text where no words are written for it: `~os.path.join` as `join()`, `.Session` as `Session`, a `!` before a name that shall be no link not at all. */
function shownByRole(role: string, text: string): string {
  if (role === "pep" || role === "rfc") return `${role.toUpperCase()} ${text}`;
  if (!NAMES_CODE.test(role)) return text.replace(/^!/u, "");
  const bare = text.replace(/^[!.]+/u, "");
  const name = bare.startsWith("~") ? bare.slice(Math.max(bare.lastIndexOf("."), 0) + 1) : bare;
  return NAMES_A_CALL.test(role) && !name.endsWith(")") ? `${name}()` : name;
}

/**
 * A block of text in words: a title's as they are read (`plain`), a paragraph's in Markdown, which shares emphasis and
 * strong text with reStructuredText and writes code between single backticks. A link is its words; where it leads, the
 * document's links say.
 *
 * Nothing where the text holds a substitution this document does not define (`|version|`, which the build fills in),
 * since what it says is then not in the text.
 */
export function rstWords(text: string, definitions: RstDefinitions, plain: boolean): string | undefined {
  const between = (from: number, to: number): string => {
    const part = text.slice(from, to);
    return plain ? unescapeRst(part) : part.replace(/\\([\s\S]?)/gu, (whole, character: string) => SPACE.test(character) ? "" : PUNCTUATION.test(character) ? whole : character);
  };
  let words = "", at = 0;
  for (const span of rstSpans(text)) {
    words += between(at, span.start);
    at = span.end;
    if (span.kind === "literal") {
      words += plain ? span.content : span.content.includes("`") ? `\`\` ${span.content} \`\`` : `\`${span.content}\``;
    } else if (span.kind === "strong" || span.kind === "emphasis") {
      const mark = plain ? "" : span.kind === "strong" ? "**" : "*";
      words += `${mark}${unescapeRst(span.content)}${mark}`;
    } else if (span.kind === "substitution") {
      const replacement = definitions.substitutions.get(rstName(span.content));
      const said = replacement === undefined ? undefined : rstWords(replacement, { ...definitions, substitutions: new Map() }, plain);
      if (said === undefined || words.length + said.length > text.length + LONGEST) return undefined;
      words += said;
    } else if (span.kind === "note") {
      // The mark of a footnote says nothing without the note; the space before it goes with it.
      words = words.trimEnd();
    } else if (span.kind === "reference" || span.kind === "role") {
      const embedded = embeddedTarget(span.content, span.kind === "reference");
      const shown = unescapeRst(embedded ? embedded.text || embedded.target : span.content);
      words += embedded || !span.role ? shown : shownByRole(span.role, shown);
    } else if (span.kind === "target") {
      words += unescapeRst(span.content);
    } else {
      // A name with an underscore behind it is a reference only where the document has such a target.
      words += text.startsWith("__", span.end - 2) || definitions.targets.has(rstName(span.content)) ? span.content : text.slice(span.start, span.end);
    }
  }
  return (words + between(at, text.length)).replace(/\s+/gu, " ").trim();
}
