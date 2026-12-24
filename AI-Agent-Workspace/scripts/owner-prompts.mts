/**
 * Finds what the owner has already said about something, newest first, across every session record in this archive.
 *
 * Three things can hide a message from a search, and each has an answer here. It may be buried under messages that only
 * run the session: every message carries a few subjects that an agent judged by reading it, kept in
 * owner-prompts.judged.txt. It may use other words for the same thing: an answer names the words the owner used beside
 * the ones asked for, and says how much there is to read whole. Or it may be missing or unjudged: an answer says what
 * it looked at, and an unjudged message is always shown.
 *
 * Usage (from anywhere in the repository):
 *   npx tsx AI-Agent-Workspace/scripts/owner-prompts.mts                          what is here, and the subjects
 *   npx tsx AI-Agent-Workspace/scripts/owner-prompts.mts look [words…] [options]  the owner's messages, newest first
 *   npx tsx AI-Agent-Workspace/scripts/owner-prompts.mts show <id>…               one message whole, with what was said around it
 *   npx tsx AI-Agent-Workspace/scripts/owner-prompts.mts unjudged                 the messages nobody has judged, to read
 *   npx tsx AI-Agent-Workspace/scripts/owner-prompts.mts judge < judgements       lines of `<id> <subject>…`
 *   npx tsx AI-Agent-Workspace/scripts/owner-prompts.mts sample <count> <seed> [--subjects]
 *
 * It only reads the archive. `judge` writes owner-prompts.judged.txt and nothing else.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { conversationIn, extractOwnerTurns, splitQuotedSegments, walkPrimarySessionRecords } from "./owner-turns.mts";

/** What a message can be about. The first four are the project; a message can carry any number of the seven. */
export const SUBJECTS = {
  screen: "what a person sees, moves through or feels when using what we make",
  facts: "what is read out of someone's code, and whether it is true and complete",
  purpose: "who it is for, what it is for, and what we value",
  building: "how the project itself is written, tested, measured and released, where the message says how",
  session: "how agents and the owner work together: chats, memory, instructions; or only go on, commit, here is the output",
  seen: "the owner had the thing before them and says how it was",
  again: "the owner had to repeat it, or to point at something already said or done"
} as const;

export type Subject = keyof typeof SUBJECTS;

/** Where two readers of the same sixty messages parted most (2026-12-24): a question that leans on one says so. */
const SOFT: ReadonlyMap<Subject | "project", string> = new Map([
  ["building", "a message that says to go on, and a little of how"],
  ["purpose", "a value said in passing"],
  ["again", "a reminder or a new request"]
]);

const PROJECT: readonly Subject[] = ["screen", "facts", "purpose", "building"];
const NAMES = Object.keys(SUBJECTS) as Subject[];

/** Where the archive is known to be incomplete, beyond the days with no record at all, which are worked out. */
const KNOWN_GAPS = [
  "2026-11-02, 11-08 and 11-17: one short message each stands only in the owner's export, not in the record.",
  "2026-12-12 and 12-15: some of the agent's replies were never captured; the owner's messages were.",
  "Pictures are not read. A message that is only a picture has no words to find."
];

const HERE = path.dirname(fileURLToPath(import.meta.url));
const COMMAND = "npx tsx AI-Agent-Workspace/scripts/owner-prompts.mts";
/** One answer stays under what a harness shows of a command's output before it cuts it. */
const ANSWER_BYTES = 26_000;
/** The newest messages stand whole in this much of it; every older one then has a line, so that the first is as plain as the last. */
const NEWEST_BYTES = 10_000;
/**
 * A message up to this long is shown whole, which is all but one in forty. What an agent leaves unread of a message is
 * lost as surely as one it never found: on 2026-12-22 the half about "road consistency" was.
 */
const WHOLE_BELOW = 2_500;

export interface Prompt {
  id: string;
  /** `<id>`, or `<id>~2` for the second time the same words were sent on the same day. */
  key: string;
  day: string;
  file: string;
  line: number;
  text: string;
  /** The owner's own words: `text` without what was quoted or pasted. */
  own: string;
  /** The reply this message answers, and the one that answered it. */
  before: string;
  after: string;
  subjects: ReadonlySet<Subject> | null;
}

/** Words alone, so that a hyphen, a line break or a capital never hides a phrase. Pictures are dropped. */
export function plain(text: string): string {
  const read = text
    .replace(/!\[[^\]\n]*\]\([^)\n]*\)/gu, " ")
    .replace(/\[([^\]\n]*)\]\([^)\n]*\)/gu, "$1")
    .toLowerCase()
    .replace(/[’']/gu, "");
  // The same rule twice: the first is several times as fast, and most messages need no more.
  return (/^[\x00-\x7f]*$/u.test(read) ? read.replace(/[^a-z0-9]+/gu, " ") : read.replace(/[^\p{L}\p{N}]+/gu, " ")).trim();
}

/** Names a message by its words, so the name holds when lines shift, a link is re-pointed or a picture gets a caption. */
export const idOf = (text: string): string =>
  createHash("sha256").update(plain(text).replaceAll(" ", "")).digest("hex").slice(0, 8);

/** Judgements as they stand in the file: a day on its own line, then `<key> <subject>…` for each message of it. */
export function readJudgements(source: string): Map<string, ReadonlySet<Subject>> {
  const judged = new Map<string, ReadonlySet<Subject>>();
  let day = "";
  for (const [index, raw] of source.split(/\r?\n/u).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (/^\d{4}-\d\d-\d\d$/u.test(line)) {
      day = line;
      continue;
    }
    const [key, ...names] = line.split(/\s+/u);
    const unknown = names.filter(name => !NAMES.includes(name as Subject));
    if (!day || !/^[0-9a-f]{8}(?:~\d+)?$/u.test(key) || names.length === 0 || unknown.length > 0) {
      throw new Error(`judgements, line ${index + 1}: cannot read "${line}"`);
    }
    judged.set(`${day} ${key}`, new Set(names as Subject[]));
  }
  return judged;
}

const JUDGED_HEADER = `# What each of the owner's messages is about, judged by an agent that read it. Written by \`judge\` in
# owner-prompts.mts, which explains the subjects. No message is copied here: each stands under its day, named by its words.
`;

export function writeJudgements(judged: ReadonlyMap<string, ReadonlySet<Subject>>, prompts: readonly Prompt[]): string {
  const order = new Map(prompts.map((prompt, index) => [`${prompt.day} ${prompt.key}`, index]));
  const place = (entry: string): number => order.get(entry) ?? Number.MAX_SAFE_INTEGER;
  const entries = [...judged].sort(
    ([a], [b]) => a.slice(0, 10).localeCompare(b.slice(0, 10)) || place(a) - place(b) || a.localeCompare(b)
  );
  let out = JUDGED_HEADER;
  let day = "";
  for (const [entry, subjects] of entries) {
    const [entryDay, key] = entry.split(" ");
    if (entryDay !== day) out += `${(day = entryDay)}\n`;
    out += `${key} ${NAMES.filter(name => subjects.has(name)).join(" ")}\n`;
  }
  return out;
}

export interface Archive {
  /** Every message, oldest first. */
  prompts: Prompt[];
  /** Records that hold something and gave no message: a form the cutter does not know, so a hole in every answer. */
  unread: string[];
}

export function readArchive(archive: string, judged: ReadonlyMap<string, ReadonlySet<Subject>>): Archive {
  const sessionOf = (file: string): number => Number(/\d{4}-\d\d-\d\d\.(\d+)/u.exec(path.basename(file))?.[1] ?? 0);
  const files = walkPrimarySessionRecords(archive)
    .map(file => ({ file, day: /\d{4}-\d\d-\d\d/u.exec(path.relative(archive, file))?.[0] ?? "" }))
    .filter(entry => entry.day !== "")
    .sort((a, b) => a.day.localeCompare(b.day) || sessionOf(a.file) - sessionOf(b.file) || a.file.localeCompare(b.file));
  const prompts: Prompt[] = [];
  const unread: string[] = [];
  const sent = new Map<string, number>();
  for (const { file, day } of files) {
    const turns = extractOwnerTurns(file);
    // Notes beside a transcript hold no message of their own: the transcript, read by itself, does.
    if (turns.length === 0 && fs.statSync(file).size > 0 && conversationIn(file) === file) unread.push(path.relative(archive, file));
    let before = "";
    for (const turn of turns) {
      const id = idOf(turn.text);
      const times = (sent.get(`${day} ${id}`) ?? 0) + 1;
      sent.set(`${day} ${id}`, times);
      const key = times > 1 ? `${id}~${times}` : id;
      const after = turn.reply?.text ?? "";
      prompts.push({
        id,
        key,
        day,
        file: path.relative(archive, file).split(path.sep).join("/"),
        line: turn.startLine,
        text: turn.text.trim(),
        own: splitQuotedSegments(turn.text).ownText,
        before,
        after,
        subjects: judged.get(`${day} ${key}`) ?? null
      });
      if (after) before = after;
    }
  }
  return { prompts, unread };
}

/** An unjudged message counts as the project: hiding one costs more than reading one too many. */
const isProject = (prompt: Prompt): boolean => !prompt.subjects || PROJECT.some(name => prompt.subjects?.has(name));

const ENDINGS = ["ies", "ing", "ed", "es", "s", "e", "y"];
const stems = new Map<string, string>();

/** `roads` and `road`, `collapsing` and `collapse`, `classes` and `class` are one word to a search. */
export function stem(word: string): string {
  const known = stems.get(word);
  if (known !== undefined) return known;
  let left = word;
  for (let round = 0; round < 2; round += 1) {
    const ending = ENDINGS.find(end => left.endsWith(end) && left.length - end.length >= 3 && /[aeiouy]/u.test(left.slice(0, -end.length)));
    if (ending === undefined) break;
    left = left.slice(0, -ending.length);
  }
  stems.set(word, left);
  return left;
}

const wordsOf = (text: string): string[] => plain(text).split(" ").filter(Boolean);

/** A word or a phrase asked for. `road*` also takes every word that only begins so, like `roadmap`. */
interface Term {
  stems: string[];
  open: boolean;
}

const termOf = (asked: string): Term => ({ stems: wordsOf(asked).map(stem), open: asked.trim().endsWith("*") });

/** Two words of a phrase may stand this many words apart, in any order: nobody says a thing the same way twice. */
const APART = 12;

/** Each way a term stands in a text, in the words of the text. */
function formsIn(words: readonly string[], term: Term): string[] {
  const last = term.stems.length - 1;
  const is = (at: number, part: number): boolean =>
    stem(words[at]) === term.stems[part] || (part === last && term.open && words[at].startsWith(term.stems[part]));
  const forms: string[] = [];
  for (let at = 0; at < words.length; at += 1) {
    if (!is(at, 0)) continue;
    if (term.stems.every((_, part) => at + part < words.length && is(at + part, part))) {
      forms.push(words.slice(at, at + last + 1).join(" "));
      continue;
    }
    const near = term.stems.map((_, part) => {
      for (let step = 0; step <= APART; step += 1) {
        if (at + step < words.length && is(at + step, part)) return at + step;
        if (at - step >= 0 && is(at - step, part)) return at - step;
      }
      return -1;
    });
    if (near.every(place => place >= 0)) forms.push([...near].sort((a, b) => a - b).map(place => words[place]).join(" … "));
  }
  return forms;
}

export interface Question {
  words: readonly string[];
  /** Each must hold; `project` is any of the first four. */
  about: readonly (Subject | "project")[];
  since: string;
  until: string;
  /** Also the messages that only run the session, pasted text, and answers to a reply that used the words. */
  wide: boolean;
}

export interface Answer {
  /** Newest first. */
  found: Prompt[];
  /** Messages in the dates and subjects asked for, whatever their words. */
  slice: Prompt[];
  /** Each form the words took, with the number of messages that hold it. */
  forms: Map<string, number>;
  /** Words that only begin like a word asked for, and were not taken. */
  passed: Map<string, number>;
  beside: string[];
  left: { session: number; pasted: number; answers: number };
}

const tally = (into: Map<string, number>, name: string): void => void into.set(name, (into.get(name) ?? 0) + 1);

export function ask(prompts: readonly Prompt[], question: Question): Answer {
  const terms = question.words.map(termOf).filter(term => term.stems.length > 0);
  const held = (text: string): string[] => {
    // Cutting a text into words costs far more than looking whether the letters are in it at all.
    const letters = text.toLowerCase().replace(/[’']/gu, "");
    const near = terms.filter(term => term.stems.every(part => letters.includes(part)));
    if (near.length === 0) return [];
    const words = wordsOf(text);
    return near.flatMap(term => formsIn(words, term));
  };
  const dated = prompts.filter(prompt => prompt.day >= question.since && prompt.day.slice(0, question.until.length) <= question.until);
  const fits = (prompt: Prompt): boolean =>
    question.about.length === 0
      ? question.wide || isProject(prompt)
      : question.about.every(name => (name === "project" ? isProject(prompt) : !prompt.subjects || prompt.subjects.has(name)));
  const slice = dated.filter(fits);

  const found: Prompt[] = [];
  const left = { session: 0, pasted: 0, answers: 0 };
  const forms = new Map<string, number>();
  const passed = new Map<string, number>();
  if (terms.length === 0) {
    found.push(...slice);
  } else {
    const begins = terms.filter(term => term.stems.length === 1 && !term.open).map(term => term.stems[0]);
    for (const prompt of slice) {
      const inOwn = new Set(held(prompt.own));
      for (const form of inOwn) tally(forms, form);
      const letters = prompt.own.toLowerCase().replace(/[’']/gu, "");
      for (const word of begins.some(part => letters.includes(part)) ? new Set(wordsOf(prompt.own)) : []) {
        if (!inOwn.has(word) && begins.some(part => word.startsWith(part))) tally(passed, word);
      }
      const pasted = inOwn.size === 0 && held(prompt.text).length > 0;
      const answers = inOwn.size === 0 && !pasted && held(prompt.before).length > 0;
      if (inOwn.size > 0 || (question.wide && (pasted || answers))) found.push(prompt);
      else if (pasted) left.pasted += 1;
      else if (answers) left.answers += 1;
    }
    if (question.about.length === 0 && !question.wide) {
      left.session = dated.filter(prompt => !fits(prompt) && held(prompt.own).length > 0).length;
    }
  }
  return {
    found: found.reverse(),
    slice: [...slice].reverse(),
    forms,
    passed,
    beside: terms.length > 0 ? wordsBeside(found, prompts.filter(isProject), new Set(terms.flatMap(term => term.stems))) : [],
    left
  };
}

/**
 * The words and pairs of words that the found messages share and the others seldom hold. A thing that changed its name
 * was usually called by both for a while, so its other names tend to stand here.
 */
export function wordsBeside(found: readonly Prompt[], among: readonly Prompt[], asked: ReadonlySet<string>): string[] {
  if (found.length < 5) return [];
  const spread = new Map<string, number>();
  const written = new Map<string, Map<string, number>>();
  const termsOf = new Map<Prompt, Set<string>>();
  for (const prompt of new Set([...among, ...found])) {
    const terms = new Set<string>();
    let previous = "";
    for (const word of wordsOf(prompt.own)) {
      const root = /^\d+$/u.test(word) || word.length < 3 ? "" : stem(word);
      for (const [term, form] of root ? [[root, word], ...(previous ? [[`${stem(previous)} ${root}`, `${previous} ${word}`]] : [])] : []) {
        terms.add(term);
        tally(written.get(term) ?? written.set(term, new Map()).get(term)!, form);
      }
      previous = root ? word : "";
    }
    termsOf.set(prompt, terms);
    for (const term of terms) tally(spread, term);
  }
  const held = new Map<string, number>();
  for (const prompt of found) for (const term of termsOf.get(prompt) ?? []) tally(held, term);
  const least = Math.max(2, Math.ceil(found.length / 12));
  const ranked = [...held]
    .map(([term, times]) => ({ term, times, rarer: (times / found.length) / ((spread.get(term) ?? times) / termsOf.size) }))
    .filter(({ term, times, rarer }) => {
      const parts = term.split(" ");
      return times >= least && rarer >= 4 && !parts.some(part => asked.has(part) || (spread.get(part) ?? 0) > termsOf.size / 12);
    })
    .sort((a, b) => Math.sqrt(b.times) * Math.log(b.rarer) - Math.sqrt(a.times) * Math.log(a.rarer) || a.term.localeCompare(b.term));
  const kept: string[] = [];
  const used = new Set<string>();
  for (const { term } of ranked) {
    const parts = term.split(" ");
    if (parts.some(part => used.has(part))) continue;
    // A word that mostly stands in one pair is told as the pair.
    const pair = parts.length === 1 ? ranked.find(other => other.term.includes(" ") && other.term.split(" ").includes(term) && other.times >= (held.get(term) ?? 0) * 0.6) : undefined;
    const told = pair?.term ?? term;
    for (const part of told.split(" ")) used.add(part);
    kept.push([...(written.get(told) ?? [])].sort(([, a], [, b]) => b - a)[0][0]);
    if (kept.length === 12) break;
  }
  return kept;
}

const bytes = (text: string): number => Buffer.byteLength(text, "utf8");
const size = (count: number): string => (count < 1_000 ? `${count} bytes` : `${Math.round(count / 1_000).toLocaleString("en")} KB`);
const many = (count: number, one: string): string => `${count.toLocaleString("en")} ${one}${count === 1 ? "" : "s"}`;

/** `2025-10 1, 2026-10 22`: where in time the found messages lie. */
function byMonth(prompts: readonly Prompt[]): string {
  const months = new Map<string, number>();
  for (const { day } of prompts) months.set(day.slice(0, 7), (months.get(day.slice(0, 7)) ?? 0) + 1);
  return [...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => `${month} ${count}`).join(", ");
}

/** Stretches of more than two weeks with no message: the archive is silent there, whatever was asked. */
export function silences(prompts: readonly Prompt[]): string[] {
  const days = [...new Set(prompts.map(prompt => prompt.day))].sort();
  return days.slice(1).flatMap((day, index) =>
    (Date.parse(day) - Date.parse(days[index])) / 86_400_000 > 15 ? [`${days[index]} to ${day}`] : []
  );
}

/** A long paste is told by its first line: whoever needs the rest opens the record. */
const foldPastes = (text: string): string =>
  text.replace(/^(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)\n\1[ \t]*$/gmu, (block, fence: string, kind: string, body: string) =>
    body.length <= 500 ? block : `${fence}${kind}\n${body.slice(0, body.indexOf("\n") < 0 ? 200 : Math.min(200, body.indexOf("\n")))}\n[… ${size(bytes(body))} pasted]\n${fence}`
  );

/** The paragraphs of a long message that hold the words, cut to what stands around them where one is very long. */
export function passages(text: string, words: readonly string[]): string {
  if (text.length <= WHOLE_BELOW) return text;
  const terms = words.map(termOf).filter(term => term.stems.length > 0);
  const holds = (piece: string): boolean => {
    const plainWords = wordsOf(piece);
    return terms.some(term => formsIn(plainWords, term).length > 0);
  };
  const kept: string[] = [];
  let skipped = false;
  for (const paragraph of text.split(/\n\s*\n/u)) {
    if (!holds(paragraph)) {
      skipped = true;
      continue;
    }
    if (skipped && kept.length > 0) kept.push("[…]");
    skipped = false;
    if (paragraph.length <= WHOLE_BELOW / 2) {
      kept.push(paragraph);
      continue;
    }
    // Every sentence that holds the words, with the ones on both sides of it: none may be passed over in silence.
    const sentences = paragraph.split(/(?<=[.!?:)]|\n)\s+/u);
    const hits = sentences.map(holds);
    const near = sentences.map((_, at) => hits.slice(Math.max(0, at - 1), at + 2).includes(true));
    // Words that stand together only across two sentences: the paragraph is shown whole.
    kept.push(near.includes(true) ? sentences.map((sentence, at) => (near[at] ? sentence : near[at - 1] || at === 0 ? "[…]" : "")).filter(Boolean).join(" ") : paragraph);
  }
  return kept.length > 0 ? kept.join("\n\n") : `${text.slice(0, text.lastIndexOf(" ", WHOLE_BELOW))} […]`;
}

/** One line of a message, from where the words first stand in it. */
function glimpse(text: string, words: readonly string[]): string {
  const flat = passages(text, words).replace(/!\[[^\]]*\]\([^)]*\)/gu, " ").replace(/\s+/gu, " ").trim();
  const parts = words.flatMap(word => wordsOf(word).map(stem));
  const at = parts.length > 0 ? flat.search(new RegExp(`(?<![\\p{L}\\p{N}])(?:${parts.join("|")})`, "iu")) : 0;
  const from = at > 50 ? flat.lastIndexOf(" ", at - 40) + 1 : 0;
  return `${from > 0 ? "…" : ""}${clip(flat.slice(from), 110)}`;
}

const describe = (prompt: Prompt): string =>
  `${prompt.day} · ${prompt.id} · ${prompt.subjects ? NAMES.filter(name => prompt.subjects?.has(name)).join(" ") : "NOT JUDGED"} · ${prompt.file}#L${prompt.line}`;

const indent = (text: string): string => text.split("\n").map(line => (line ? `  ${line}` : "")).join("\n");

function entry(prompt: Prompt, words: readonly string[], whole: boolean): string {
  const text = foldPastes(prompt.text);
  const shown = whole ? text : passages(text, words);
  const more = shown.length < text.length ? ` · part of ${size(bytes(text))}` : "";
  return `${describe(prompt)}${more}\n${indent(shown)}\n`;
}

function coverage({ prompts, unread }: Archive): string {
  const unjudged = prompts.filter(prompt => !prompt.subjects).length;
  const silent = silences(prompts);
  return [
    `${many(prompts.length, "message")} in ${new Set(prompts.map(prompt => prompt.file)).size} records, ${prompts[0]?.day} to ${prompts.at(-1)?.day}`,
    unjudged > 0 ? `${unjudged} not judged yet, which are always shown` : "all judged",
    ...(silent.length > 0 ? [`nothing recorded between ${silent.join(", or ")}`] : []),
    ...(unread.length > 0 ? [`COULD NOT READ ${unread.join(", ")}`] : [])
  ].join("; ");
}

export function look(archive: Archive, question: Question, whole: boolean): string {
  const { prompts } = archive;
  const { found, slice, forms, passed, beside, left } = ask(prompts, question);
  const out: string[] = [];
  const dates = question.since || question.until !== LAST ? `, ${question.since || prompts[0]?.day} to ${question.until === LAST ? "now" : question.until}` : "";
  const about = question.about.length > 0 ? question.about.join(" + ") : question.wide ? "any subject" : "project";
  const read = `${many(slice.length, "message")} (${about}${dates}), ${size(slice.reduce((sum, prompt) => sum + bytes(prompt.own), 0))}`;

  if (question.words.length > 0) {
    out.push(`${many(found.length, "message")} of ${read}, hold${found.length === 1 ? "s" : ""} ${question.words.map(word => `"${word}"`).join(" or ")}.`);
    const most = (of: Map<string, number>, limit: number): string =>
      [...of].sort(([, a], [, b]) => b - a).slice(0, limit).map(([form, times]) => `${form} ${times}`).join(", ") + (of.size > limit ? ", …" : "");
    if (forms.size > 0) out.push(`As: ${most(forms, 12)}.`);
    if (passed.size > 0) out.push(`Not taken: ${most(passed, 6)}. A star takes them: "${question.words.find(word => wordsOf(word).length === 1)}*".`);
  } else {
    out.push(`${read}.`);
  }
  if (found.length > 0) out.push(`When: ${byMonth(found)}.`);
  if (beside.length > 0) out.push(`Words the owner used beside them, seldom elsewhere: ${beside.join(", ")}.`);
  const also = [
    left.session > 0 ? `${left.session} that only run the session` : "",
    left.pasted > 0 ? `${left.pasted} that only paste or quote these words` : "",
    left.answers > 0 ? `${left.answers} that answer a reply which used them` : ""
  ].filter(Boolean);
  if (also.length > 0) out.push(`Left out: ${also.join(", ")}. --wide adds them.`);
  const soft = question.about.filter(name => SOFT.has(name));
  if (soft.length > 0) out.push(`Readers part over ${soft.map(name => `"${name}" (${SOFT.get(name)})`).join(" and ")}: some that belong here will be missing. Ask without it before you rely on a gap.`);
  if (question.words.length > 0) {
    out.push(
      found.length === 0
        ? "This does not say that the owner never spoke of it: only that they never used these words. Things here have changed their names. Try what they would have called it then, or what it looked like; or read a subject whole."
        : "A thing may have gone by other names: ask again with any word you see here that could be one."
    );
  }
  out.push(`Looked through ${coverage(archive)}.`, "");

  let used = 0;
  let next = 0;
  for (; next < found.length; next += 1) {
    const text = entry(found[next], question.words, whole);
    if (!whole && next > 0 && used + bytes(text) > NEWEST_BYTES) break;
    out.push(text);
    used += bytes(text);
  }
  if (next < found.length) {
    out.push(`Older, a line each:`);
    for (; next < found.length; next += 1) {
      const text = `${found[next].day} · ${found[next].id} · ${glimpse(found[next].text, question.words)}`;
      if (used + bytes(text) > ANSWER_BYTES) break;
      out.push(text);
      used += bytes(text) + 1;
    }
    const rest = found.slice(next);
    if (rest.length > 0) out.push(`${many(rest.length, "older message")} not shown (${byMonth(rest)}): --until ${rest[0].day}.`);
    out.push("");
  }
  if (found.length > 0) out.push(`Newer words replace older ones. \`show <id>\` gives a message whole, with what was said around it.`);
  return out.join("\n");
}

const clip = (text: string, length: number): string => (text.length <= length ? text : `${text.slice(0, text.lastIndexOf(" ", length))} […]`);
const clipStart = (text: string, length: number): string => (text.length <= length ? text : `[…] ${text.slice(text.indexOf(" ", text.length - length) + 1)}`);

export function show(prompts: readonly Prompt[], id: string): string {
  const same = prompts.filter(prompt => prompt.id === id.replace(/~\d+$/u, ""));
  if (same.length === 0) throw new Error(`no message is called ${id}`);
  const out: string[] = [];
  for (const prompt of same.slice(-3).reverse()) {
    const session = prompts.filter(other => other.file === prompt.file);
    const at = session.indexOf(prompt);
    const line = (other: Prompt): string => `  ${other.id} · L${other.line} · ${clip(other.text.replace(/\s+/gu, " "), 160)}`;
    out.push(
      describe(prompt),
      "",
      `What the owner had been told (end of the reply before):\n${indent(prompt.before ? clipStart(prompt.before, 1_500) : "nothing earlier in this record")}`,
      "",
      `THE OWNER'S MESSAGE\n${indent(prompt.text)}`,
      "",
      `What came back:\n${indent(prompt.after ? clip(prompt.after, 1_500) : "no reply kept for this message")}`,
      "",
      `Before and after it in the same session:\n${[...session.slice(Math.max(0, at - 2), at), ...session.slice(at + 1, at + 4)].map(line).join("\n") || "  nothing"}`,
      ""
    );
  }
  if (same.length > 3) out.push(`The same words were sent ${same.length} times; the newest three are above.`);
  return out.join("\n");
}

/** Lets a person who has not seen the subjects judge the same messages: drawn by a seed, printed without them. */
export function sample(prompts: readonly Prompt[], count: number, seed: number, withSubjects: boolean): string {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
  const pool = prompts.filter(prompt => prompt.subjects);
  const drawn: Prompt[] = [];
  while (drawn.length < count && pool.length > 0) drawn.push(...pool.splice(Math.floor(next() * pool.length), 1));
  const told = `${many(drawn.length, "message")} drawn by seed ${seed}`;
  if (withSubjects) return drawn.map(prompt => `${prompt.id} ${NAMES.filter(name => prompt.subjects?.has(name)).join(" ")}`).join("\n");
  // Said at both ends: what a terminal cuts off is then missed at once.
  return [`${told}. The last line says so again.`, "", ...drawn.map(forJudging), `End of ${told}.`].join("\n");
}

/** What a judge needs of a message: what it answers, and the message, whole but for long pastes. */
const forJudging = (prompt: Prompt): string =>
  `${prompt.id} · ${prompt.day} · ${prompt.file}#L${prompt.line}\nanswers: ${prompt.before ? clipStart(prompt.before.replace(/\s+/gu, " "), 400) : "nothing earlier in this record"}\n${indent(foldPastes(prompt.text))}\n`;

const subjectList = (): string => NAMES.map(name => `  ${name.padEnd(9)} ${SUBJECTS[name]}`).join("\n");

const HOW_TO_JUDGE = `Read each message whole, with what it answers, and give it every subject it holds even a trace of:
${subjectList()}
Judge by what it means, never by a word in it. When unsure whether it touches the project, say it does: a message
wrongly called session is lost to whoever looks for it, and one wrongly called project costs a moment's reading.
Then send \`<id> <subject> <subject>…\`, one message a line, to \`judge\`.`;

function overview(archive: Archive, orphans: readonly string[]): string {
  const { prompts } = archive;
  const row = (name: string, of: readonly Prompt[]): string =>
    `  ${name.padEnd(9)} ${String(of.length).padStart(5)} messages ${size(of.reduce((sum, prompt) => sum + bytes(prompt.own), 0)).padStart(8)}`;
  return [
    `What the owner has said in this workspace: ${coverage(archive)}.`,
    "",
    "Subjects. A message can carry several.",
    subjectList(),
    `  project   any of ${PROJECT.join(", ")}`,
    `Two readers of the same 60 messages agreed on project or session in 56, and on screen in all. They part over ${[...SOFT.keys()].join(", ")}.`,
    "",
    "In the owner's own words, without what was pasted:",
    row("project", prompts.filter(isProject)),
    ...NAMES.map(name => row(name, prompts.filter(prompt => prompt.subjects?.has(name)))),
    "",
    `When: ${byMonth(prompts)}.`,
    "",
    "What this cannot see:",
    ...KNOWN_GAPS.map(gap => `  ${gap}`),
    "",
    `${COMMAND}`,
    "  look [word or \"a phrase\" …]     project messages that hold any of them, newest first",
    "                                   (words of a phrase may stand apart; \"road*\" also takes roadway)",
    "       --about screen,again        only those that carry all of these subjects",
    "       --since 2026-10             from a day, a month or a year on; --until, up to one",
    "       --wide                      also session messages, pasted text, and answers to a reply that used the words",
    "       --whole                     every message whole and on one page, to send to a file and read through",
    "  show <id>                        a message whole, what it answered, what came back, and its neighbours",
    "  unjudged, judge                  what nobody has judged yet, and how to judge it",
    "  sample <count> <seed>            messages drawn at random, without their subjects; --subjects gives those alone",
    ...(orphans.length > 0 ? ["", `${many(orphans.length, "judgement")} match no message in the archive: ${orphans.slice(0, 5).join(", ")}`] : [])
  ].join("\n");
}

const LAST = "9999";

function main(argv: string[]): void {
  const flags = new Map<string, string>();
  const rest: string[] = [];
  const TAKES_VALUE = new Set(["--about", "--since", "--until", "--archive", "--judged"]);
  const ALONE = new Set(["--wide", "--whole", "--subjects"]);
  for (let index = 0; index < argv.length; index += 1) {
    const [name, given] = argv[index].split(/=(.*)/su);
    if (!name.startsWith("--")) rest.push(argv[index]);
    else if (ALONE.has(name)) flags.set(name, "yes");
    else if (TAKES_VALUE.has(name)) {
      const value = given ?? argv[++index];
      if (!value || value.startsWith("--")) throw new Error(`${name} needs a value`);
      flags.set(name, value);
    } else throw new Error(`there is no ${name}; run it alone to see what there is`);
  }
  const archive = path.resolve(flags.get("--archive") ?? path.join(HERE, "../AgentSessionHistory"));
  const judgedFile = path.resolve(flags.get("--judged") ?? path.join(HERE, "owner-prompts.judged.txt"));
  const judged = fs.existsSync(judgedFile) ? readJudgements(fs.readFileSync(judgedFile, "utf8")) : new Map<string, ReadonlySet<Subject>>();
  const found = readArchive(archive, judged);
  const { prompts } = found;
  if (prompts.length === 0) throw new Error(`no message found under ${archive}`);

  const [command, ...args] = rest;
  if (command === undefined) {
    const known = new Set(prompts.map(prompt => `${prompt.day} ${prompt.key}`));
    console.log(overview(found, [...judged.keys()].filter(entry => !known.has(entry))));
  } else if (command === "look") {
    const about = (flags.get("--about") ?? "").split(/[,\s]+/u).filter(Boolean);
    const unknown = about.filter(name => name !== "project" && !NAMES.includes(name as Subject));
    if (unknown.length > 0) throw new Error(`no subject is called ${unknown.join(" or ")}; there are project, ${NAMES.join(", ")}`);
    for (const name of ["--since", "--until"]) {
      if (flags.has(name) && !/^\d{4}(?:-\d\d(?:-\d\d)?)?$/u.test(flags.get(name) ?? "")) throw new Error(`${name} needs a date like 2026-10 or 2026-10-05`);
    }
    const question: Question = {
      words: args.filter(word => plain(word)),
      about: about as Question["about"],
      since: flags.get("--since") ?? "",
      until: flags.get("--until") ?? LAST,
      wide: flags.has("--wide")
    };
    console.log(look(found, question, flags.has("--whole")));
  } else if (command === "show" && args.length > 0) {
    console.log(args.map(id => show(prompts, id)).join("\n"));
  } else if (command === "unjudged") {
    const waiting = prompts.filter(prompt => !prompt.subjects);
    console.log(waiting.length === 0 ? "Every message has been judged." : `${HOW_TO_JUDGE}\n\n${waiting.map(forJudging).join("\n")}`);
  } else if (command === "judge") {
    const next = new Map(judged);
    let count = 0;
    for (const line of fs.readFileSync(0, "utf8").split(/\r?\n/u).filter(text => text.trim())) {
      const [id, ...names] = line.trim().split(/[\s,]+/u);
      const unknown = names.filter(name => !NAMES.includes(name as Subject));
      const same = prompts.filter(prompt => prompt.id === id);
      if (same.length === 0 || names.length === 0 || unknown.length > 0) {
        throw new Error(`cannot take "${line}": ${same.length === 0 ? `no message is called ${id}` : unknown.length > 0 ? `no subject is called ${unknown.join(" or ")}` : "no subject given"}. Nothing was written.`);
      }
      // The same words sent twice may be judged apart only by their place; a new judgement goes to those still waiting.
      const waiting = same.filter(prompt => !prompt.subjects);
      for (const prompt of waiting.length > 0 ? waiting : same.slice(-1)) next.set(`${prompt.day} ${prompt.key}`, new Set(names as Subject[]));
      count += 1;
    }
    fs.writeFileSync(judgedFile, writeJudgements(next, prompts));
    console.log(`Kept ${many(count, "judgement")}. ${many(prompts.filter(prompt => !next.has(`${prompt.day} ${prompt.key}`)).length, "message")} still not judged.`);
  } else if (command === "sample" && args.length === 2 && args.every(arg => /^\d+$/u.test(arg))) {
    console.log(sample(prompts, Number(args[0]), Number(args[1]), flags.has("--subjects")));
  } else {
    throw new Error(`cannot do "${rest.join(" ")}"; run it alone to see what there is`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`owner-prompts: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}
