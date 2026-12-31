#!/usr/bin/env node
/**
 * Writes the conversation of a Claude Code session as one markdown file, both sides in order.
 *
 *   node AI-Agent-Workspace/scripts/claude-code-transcript.mjs <session-log.jsonl>... [--out <dir>]
 *   node AI-Agent-Workspace/scripts/claude-code-transcript.mjs --hook [--at-most-every <seconds>]
 *
 * `--hook` is how it normally runs: `.claude/settings.json` has Claude Code start it after each reply, and it reads
 * from standard input which session that was. It writes that session's transcript and no other. It never holds a
 * session up: whatever goes wrong becomes one line on the owner's screen, and the next reply tries again. While Claude is
 * still at work it runs beside the work too, at most once in so many seconds, so that what the owner sends in the middle
 * of a long turn stands there long before that turn is over.
 *
 * A session's transcript and its pictures go into the directory of the dev day it began, named for the date of its
 * first message: <out>/<year>/<month>/<date>/, where --out is the agent session history (by default
 * AI-Agent-Workspace/AgentSessionHistory).
 *
 * Claude Code keeps a log of every session outside the repository, one JSON object per line, and
 * deletes it after its retention period. The transcript written here is what stays. It holds the
 * owner's prompts, Claude's messages and one line for the work between; it leaves out commands,
 * tool output, reasoning, subagent reports and compaction summaries. Reasoning blocks are never read.
 *
 * What this script relies on in the log, none of it documented by the vendor:
 *
 * - An entry has a `uuid`. A log that was resumed repeats its entries, so the same `uuid` appears
 *   many times; the copies agree on everything a transcript needs.
 * - Entries are ordered by `timestamp`, not by their place in the file.
 * - A prompt is a `user` entry whose `origin.kind` is `human`. A prompt sent while Claude was
 *   working is an `attachment` of type `queued_command` instead, with the same origin.
 * - Claude's side is `assistant` entries, one content block each; this script reads the `text` and
 *   `tool_use` blocks. An API error, a stop by the model's safeguards among them, is an `assistant`
 *   entry of Claude Code's own, marked `isApiErrorMessage`.
 * - The message that ends a turn has the `stop_reason` `end_turn`; one Claude sends on its way has `tool_use`.
 * - A subagent's report is an entry whose `origin.kind` is `peer`; a wakeup Claude scheduled for
 *   itself is a `user` entry whose `turnOrigin` is `scheduled`.
 *
 * An entry this script does not recognise is named in the transcript, never dropped in silence.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { text as textFrom } from "node:stream/consumers";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { logLines } from "./log-lines.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const INTERRUPTED = /^\[Request interrupted by user/;
const OPENED_FILE = /^<ide_opened_file>The user opened the file (.+?) in the IDE\./;
const SELECTION   = /^<ide_selection>The user selected the lines (\d+) to (\d+) from (.+?):/;
const PASTED      = /(^|\n)([ \t]*>[ \t]*)?\n*<pasted_content id="[^"]*">\n?([\s\S]*?)\n?<\/pasted_content id="[^"]*">/g;
const COMMAND     = /<command-name>(.*?)<\/command-name>[\s\S]*?<command-args>([\s\S]*?)<\/command-args>/;
const STDOUT      = /<local-command-stdout>([\s\S]*?)<\/local-command-stdout>/;

/**
 * System entries that tell the owner nothing of their own: a refusal the API error beside it already states, each
 * retry of a request that failed, how long a turn took, and that this script's own hook ran.
 */
const UNSPOKEN = new Set(["model_refusal_no_fallback", "api_error", "turn_duration", "stop_hook_summary"]);

/** How a run of tool calls is counted in a work line: singular, plural. */
const TOOL_WORDS = {
  Bash:           ["shell command",    "shell commands"],
  Read:           ["file read",        "files read"],
  Write:          ["file written",     "files written"],
  Edit:           ["file edit",        "file edits"],
  WebSearch:      ["web search",       "web searches"],
  WebFetch:       ["page fetched",     "pages fetched"],
  Artifact:       ["page published",   "pages published"],
  Skill:          ["skill loaded",     "skills loaded"],
  ScheduleWakeup: ["wakeup scheduled", "wakeups scheduled"],
  Monitor:        ["watch started",    "watches started"],
  ToolSearch:     ["tool lookup",      "tool lookups"],
  ListAgents:     ["subagent listing", "subagent listings"],
  TaskStop:       ["background task stopped", "background tasks stopped"],
};

// ---------------------------------------------------------------------------------------------
// Reading a log
// ---------------------------------------------------------------------------------------------

/**
 * Reads one session log into events in the order they happened, plus what Claude wrote that a
 * transcript does not show (tool descriptions, the files it wrote), kept only so that a quote in a
 * prompt can be traced to where it came from.
 */
async function readLog(logPath) {
  const entries = new Map();
  let line   = 0;
  let end    = "";
  let broken = null;
  for await (const text of logLines(logPath)) {
    if (broken) throw new Error(`line ${line} of the log is not JSON (${broken.message})`);
    line += 1;
    if (text.length === 0) continue;
    let entry;
    // The last line can be half written while Claude Code is at work. Anywhere else a broken line is an error.
    try { entry = JSON.parse(text); } catch (error) { broken = error; continue; }
    if (!entry.uuid || entry.isSidechain) continue;
    if (entry.timestamp > end) end = entry.timestamp;
    if (isToolResult(entry)) continue;
    const seen = entries.get(entry.uuid);
    entries.set(entry.uuid, { line: seen ? seen.line : line, entry });
  }

  const inFileOrder = [...entries.values()].sort((a, b) => a.line - b.line);
  const events      = [];
  const unseen      = [];
  const unknown     = [];
  const modelNames  = new Map();
  let   command     = null;

  for (const { line: at, entry } of inFileOrder) {
    const time = entry.timestamp;
    const add  = (event) => events.push({ time, at, ...event });

    if (entry.type === "assistant") {
      const model = entry.message.model;
      if (entry.isApiErrorMessage || model === "<synthetic>") {
        add({ kind: "notice", text: textOf(entry.message.content) });
        continue;
      }
      for (const block of entry.message.content ?? []) {
        if (block.type === "text" && block.text.trim()) add({ kind: "say", model, text: block.text, closes: entry.message.stop_reason === "end_turn" });
        if (block.type === "tool_use") {
          const input = block.input ?? {};
          const subject = block.name === "Workflow" ? workflowNamed(input) : (input.description ?? input.to ?? "");
          add({ kind: "tool", model, name: block.name, subject, resumed: Boolean(input.resumeFromRunId) });
          if (input.description) unseen.push({ time, what: "description", text: input.description });
          for (const written of [input.content, input.new_string]) {
            if (typeof written === "string" && input.file_path) unseen.push({ time, what: "file", file: inRepo(input.file_path), text: written });
          }
          if (typeof input.command === "string") unseen.push({ time, what: "command", text: input.command });
        }
      }
      continue;
    }

    if (entry.type === "system") {
      if      (entry.subtype === "compact_boundary")          add({ kind: "compaction", ...entry.compactMetadata });
      else if (entry.subtype === "informational")             add({ kind: "notice", text: entry.content });
      else if (UNSPOKEN.has(entry.subtype)) continue;
      else if (entry.subtype === "local_command" && command)  { command.output = outputOf(entry.content); command = null; }
      else unknown.push(`system entry of subtype ${entry.subtype}`);
      continue;
    }

    if (entry.type === "attachment") {
      const attachment = entry.attachment;
      if (attachment.type === "model" && attachment.identity) {
        modelNames.set(attachment.identity.modelId, attachment.identity.marketingName);
      }
      if (attachment.type !== "queued_command") continue;
      const origin = attachment.origin?.kind;
      if (origin === "human") add({ kind: "prompt", steering: true, ...promptOf(attachment.prompt, unknown) });
      if (origin === "peer")  add({ kind: "report", agent: attachment.origin.from });
      continue;
    }

    if (entry.type !== "user") continue;
    const content = entry.message.content;
    const origin  = entry.origin?.kind;
    const words   = textOf(content);

    if      (origin === "human")               add({ kind: "prompt", steering: false, ...promptOf(content, unknown) });
    else if (origin === "peer")                add({ kind: "report", agent: entry.origin.from });
    else if (origin === "task-notification")   continue;
    else if (entry.isCompactSummary)           continue;
    else if (entry.turnOrigin === "scheduled") add({ kind: "wakeup", text: words });
    else if (INTERRUPTED.test(words))          add({ kind: "interrupt" });
    else if (COMMAND.test(words)) {
      const [, name, args] = COMMAND.exec(words);
      command = { time, at, kind: "command", name, args: args.trim(), output: "" };
      events.push(command);
    }
    else if (STDOUT.test(words)) { if (command) { command.output = outputOf(words); command = null; } }
    else if (entry.isMeta)       continue;
    else unknown.push(`user entry: ${words.slice(0, 80)}`);
  }

  events.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : a.at - b.at));
  const kinds = Map.groupBy(unknown, (entry) => entry);
  return {
    events: withoutRepeatedPrompts(events), unseen, modelNames, end,
    unknown: [...kinds].map(([entry, times]) => (times.length === 1 ? entry : `${entry} (${times.length} times)`)),
  };
}

/**
 * A workflow by the name its script declares, or, when it was started from a file, by the file's
 * name less its extensions and the run number Claude Code appends to a saved copy.
 */
function workflowNamed(input) {
  const declared = /\bname:\s*["'`]([^"'`]+)["'`]/.exec(input.script ?? "");
  if (declared) return declared[1];
  if (!input.scriptPath) return "unnamed";
  return path.basename(input.scriptPath).replace(/(\.workflow)?\.m?js$/, "").replace(/-wf_[0-9a-f-]+$/, "");
}

function isToolResult(entry) {
  const content = entry.type === "user" ? entry.message?.content : null;
  return Array.isArray(content) && content.length > 0 && content.every((block) => block.type === "tool_result");
}

function textOf(content) {
  if (typeof content === "string") return content;
  return (content ?? []).filter((block) => block.type === "text").map((block) => block.text).join("\n\n");
}

function outputOf(text) {
  const found = STDOUT.exec(text ?? "");
  return (found ? found[1] : "").trim();
}

/**
 * Splits a prompt into the owner's words, the pictures pasted with them, and what the editor added.
 * The editor wraps a long paste in a tag the owner never sees; the paste stays and the tag goes, and
 * a paste that follows a bare ">" is the quote that mark opened.
 */
function promptOf(content, unknown) {
  const blocks = typeof content === "string" ? [{ type: "text", text: content }] : (content ?? []);
  const words = [], images = [], editor = [];
  for (const block of blocks) {
    if (block.type === "image") { images.push(block.source); continue; }
    if (block.type !== "text")  continue;
    const opened   = OPENED_FILE.exec(block.text);
    const selected = SELECTION.exec(block.text);
    if      (opened)                        editor.push(`\`${inRepo(opened[1])}\` open in the editor`);
    else if (selected)                      editor.push(`lines ${selected[1]} to ${selected[2]} of \`${inRepo(selected[3])}\` selected in the editor`);
    else if (block.text.startsWith("<ide_")) unknown.push(`editor context not recognised: ${block.text.slice(0, 80)}`);
    else                                    words.push(block.text.replace(PASTED, (whole, start, mark, pasted) => (mark ? `${start}${mark}${pasted}` : `${start}${pasted}`)));
  }
  return { text: words.join("\n\n"), images, editor };
}

/** A prompt that waited in the queue can be logged both as a queued command and as a prompt. */
function withoutRepeatedPrompts(events) {
  const kept = [];
  for (const event of events) {
    const twin = event.kind === "prompt" && kept.find((other) =>
      other.kind === "prompt" && other.text === event.text && Math.abs(Date.parse(other.time) - Date.parse(event.time)) < 60_000);
    if (twin) twin.steering = twin.steering && event.steering;
    else      kept.push(event);
  }
  return kept;
}

/** A path as the repository names it; a file outside the repository keeps its own path. */
function inRepo(file) {
  if (!path.isAbsolute(file))             return file;
  if (file.startsWith(repoRoot + path.sep)) return path.relative(repoRoot, file);
  return file.replace(os.homedir(), "~");
}

// ---------------------------------------------------------------------------------------------
// What the log does not hold
// ---------------------------------------------------------------------------------------------

/** The commits that landed between two moments, from git, by the time each was committed. */
function commitsBetween(start, end) {
  const log = execFileSync("git", ["log", "--abbrev=8", "--format=%h%x09%cI%x09%s"], { cwd: repoRoot, encoding: "utf8" });
  return log.split("\n").filter(Boolean)
    .map((row) => row.split("\t"))
    .map(([hash, committed, subject]) => ({ kind: "commit", time: new Date(committed).toISOString(), at: 0, hash, subject }))
    .filter((commit) => commit.time >= start && commit.time <= end);
}

/** What each subagent of a session was launched to do, from the notes Claude Code keeps beside the log. */
function subagentsOf(logPath) {
  const folder = path.join(logPath.replace(/\.jsonl$/, ""), "subagents");
  const tasks  = new Map();
  if (!existsSync(folder)) return tasks;
  for (const file of readdirSync(folder)) {
    const named = /^agent-(.+)\.meta\.json$/.exec(file);
    if (named) tasks.set(named[1], JSON.parse(readFileSync(path.join(folder, file), "utf8")).description);
  }
  return tasks;
}

/** The captions a person wrote for a session's pictures: lines of the form "- `name.png`: caption". */
function captionsIn(folder) {
  const captions = new Map();
  const readme   = path.join(folder, "README.md");
  if (!existsSync(readme)) return captions;
  for (const row of readFileSync(readme, "utf8").split("\n")) {
    const found = /^- `([^`]+)`: (.+)$/.exec(row);
    if (found) captions.set(found[1], found[2]);
  }
  return captions;
}

// ---------------------------------------------------------------------------------------------
// Quotes
// ---------------------------------------------------------------------------------------------

/** Text as it reads once rendered, so that a quote copied from the screen matches its source. */
function plain(text) {
  return text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[`*_#>|~\\]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** The lines a prompt quotes, each long enough to be told from any other. */
function quotesIn(text) {
  return text.split("\n")
    .map((row) => /^\s*>\s?(.*)$/.exec(row)?.[1] ?? "")
    .filter((quote) => plain(quote).length >= 12);
}

/**
 * For each prompt, finds the quotes that are not from anything this record shows. The editor shows
 * the description of each tool call as well, and the owner quotes those, and quotes the pages
 * Claude wrote; the transcript says where such a quote came from. The editor also shows lines the
 * log holds only as reasoning, which this script does not read, so a quote found nowhere else is
 * said to be from the editor and no more. A day often opens with an answer to the last reply of the
 * session before, so that session's transcript is looked in first.
 */
function traceQuotes(events, unseen, before) {
  const readable   = (passage) => ({ ...passage, plain: plain(passage.text) });
  const shown      = events.filter((event) => ["say", "notice"].includes(event.kind)).map(readable);
  const notShown   = unseen.map(readable);
  const unresolved = [];
  const earlier    = before && { ...before, plain: plain(readFileSync(before.path, "utf8")) };

  for (const prompt of events.filter((event) => event.kind === "prompt")) {
    const origins = new Map();
    for (const quote of quotesIn(prompt.text)) {
      // A page can put a label before its words, so the end of a quote is tried as well as its start.
      const ends  = [plain(quote).slice(0, 80), plain(quote).slice(-60)];
      const holds = (passage) => passage.time <= prompt.time && ends.some((end) => passage.plain.includes(end));
      if (shown.some(holds)) continue;

      const origin = ["description", "file", "command"]
        .map((what) => notShown.findLast((passage) => passage.what === what && holds(passage)))
        .find(Boolean);
      const when  = origin && under(prompt.time, origin.time);
      if (!origin && earlier && ends.some((end) => earlier.plain.includes(end))) {
        origins.set(earlier.path, `words from the session before this one, in [its transcript](${earlier.link})`);
      }
      else if (!origin) {
        unresolved.push({ time: prompt.time, quote });
        origins.set("editor", "words the editor showed while Claude worked, which this record does not keep");
      }
      else if (origin.what === "description") origins.set(origin.text, `the description of a tool call Claude made at ${when} UTC, which the editor shows and this record leaves out: "${origin.text}"`);
      else if (origin.what === "file")        origins.set(origin.file, `\`${origin.file}\`, which Claude wrote at ${when} UTC`);
      else                                    origins.set(origin.text, `a command Claude ran at ${when} UTC, which the editor shows and this record leaves out`);
    }
    prompt.origins = [...origins.values()];
  }
  return unresolved;
}

// ---------------------------------------------------------------------------------------------
// Writing a transcript
// ---------------------------------------------------------------------------------------------

const day   = (time) => time.slice(0, 10);
const clock = (time) => time.slice(11, 16);
const stamp = (time) => `${day(time)} ${clock(time)} UTC`;

/** A time as it reads under a heading that already gave the date. */
const under = (heading, time) => (day(time) === day(heading) ? clock(time) : `${day(time)} ${clock(time)}`);

function count(n, [one, many]) {
  return `${n} ${n === 1 ? one : many}`;
}

function listed(items) {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** Claude's words with their headings two levels deeper and their links resolving from the transcript. */
function settled(text, toRoot) {
  let fence = "";
  const rows = text.split("\n").map((row) => {
    const next = fenceAfter(fence, row);
    if (fence || next) { fence = next; return row; }
    const deeper = row.replace(/^(#{1,6})(?=\s)/, (marks) => "#".repeat(Math.min(6, marks.length + 2)));
    return deeper.split(/(`+[^`]*`+)/).map((part, i) => (i % 2 === 1 ? part : relinked(part, toRoot))).join("");
  });
  // A code block left open would swallow every message after it.
  if (fence) rows.push(fence);
  return rows.join("\n");
}

/** The code fence that is open after a row, given the one open before it: its marks, or nothing. */
function fenceAfter(fence, row) {
  const marks = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(row);
  if (!marks) return fence;
  if (!fence) return marks[1][0] === "`" && marks[2].includes("`") ? "" : marks[1];
  return marks[1][0] === fence[0] && marks[1].length >= fence.length && marks[2].trim() === "" ? "" : fence;
}

/**
 * The owner's words, untouched. Where they hold a heading, or open a code block and leave it open, they stand inside a
 * code block of their own, so that what was pasted into a prompt cannot pass for the transcript's own outline.
 */
function owned(text) {
  let fence = "", heading = false;
  for (const row of text.split("\n")) {
    heading ||= !fence && /^ {0,3}#{1,6}(\s|$)/.test(row);
    fence = fenceAfter(fence, row);
  }
  if (!heading && !fence) return text;
  const longest = Math.max(3, ...[...text.matchAll(/`{3,}/g)].map(([run]) => run.length + 1));
  return `${"`".repeat(longest)}text\n${text}\n${"`".repeat(longest)}`;
}

function relinked(text, toRoot) {
  return text.replace(/\]\((<?)([^)\s>]+)(>?)([^)]*)\)/g, (whole, open, target, close, rest) => {
    if (/^([a-z][a-z0-9+.-]*:|#|\.\.?\/)/i.test(target)) return whole;
    const local = path.isAbsolute(target) ? (target.startsWith(repoRoot) ? path.relative(repoRoot, target) : null) : target;
    return local === null ? whole : `](${open}${toRoot}/${local}${close}${rest})`;
  });
}

function render(session, transcriptPath) {
  const { events, modelNames, tasks, captions, imageFolder } = session;
  const toRoot   = path.relative(path.dirname(transcriptPath), repoRoot).split(path.sep).join("/");
  const toImages = path.basename(imageFolder);
  const modelOf  = (id) => modelNames.get(id) ?? id;
  const taskOf   = (id) => (tasks.has(id) ? `"${tasks.get(id)}"` : "a subagent");

  const out    = [];
  const images = [];
  let heading  = session.start;
  let speaker  = null;
  let model    = null;
  let work     = [];

  const put = (...blocks) => out.push(...blocks.flatMap((block) => [block, ""]));

  const workLine = () => {
    if (work.length === 0) return;
    const tools   = new Map();
    const launched = [], messaged = [], reported = [], committed = [], started = [], resumed = [];
    for (const item of work) {
      if      (item.kind === "report")      reported.push(taskOf(item.agent));
      else if (item.kind === "commit")      committed.push(`${item.hash} "${item.subject}"`);
      else if (item.name === "Agent")       launched.push(`"${item.subject}"`);
      else if (item.name === "SendMessage") messaged.push(taskOf(item.subject));
      else if (item.name === "Workflow")    (item.resumed ? resumed : started).push(`"${item.subject}"`);
      else                                  tools.set(item.name, (tools.get(item.name) ?? 0) + 1);
    }
    const counted = [...tools].map(([name, n]) => (TOOL_WORDS[name] ? count(n, TOOL_WORDS[name]) : `${n} × ${name}`));
    const parts   = [];
    if (counted.length)   parts.push(counted.join(", "));
    if (launched.length)  parts.push(`launched ${launched.length === 1 ? "subagent" : "subagents"} ${listed(launched)}`);
    if (started.length)   parts.push(`started ${started.length === 1 ? "workflow" : "workflows"} ${listed(started)}`);
    if (resumed.length)   parts.push(`resumed workflow ${listed(resumed)}${resumed.length > 1 ? ` (${resumed.length} tries)` : ""}`);
    if (messaged.length)  parts.push(`wrote to ${listed([...new Set(messaged)])}`);
    if (reported.length)  parts.push(`received the ${reported.length === 1 ? "report" : "reports"} of ${listed(reported)}`);
    if (committed.length) parts.push(`committed ${listed(committed)}`);

    const from = under(heading, work[0].time), to = under(heading, work.at(-1).time);
    put(`_Work, ${from === to ? from : `${from} to ${to}`} UTC: ${parts.join("; ")}._`);
    work = [];
  };

  const claude = (event) => {
    if (!event.closes && speaker === "claude" && (!event.model || event.model === model)) return;
    workLine();
    model   = event.model ?? model;
    heading = event.time;
    // What Claude does after a reply that closed a turn belongs to another turn, under a heading of its own.
    speaker = event.closes ? null : "claude";
    put(`## Claude${model ? ` (${modelOf(model)})` : ""} · ${stamp(event.time)}${event.closes ? CLOSING : ""}`);
  };

  const aside = (event, text) => {
    workLine();
    speaker = null;
    put(`_${stamp(event.time)}: ${text}_`);
  };

  events.forEach((event, i) => {
    const previous = events[i - 1];
    switch (event.kind) {
      case "prompt": {
        workLine();
        const how = event.steering ? " · sent while Claude was working"
                  : previous?.kind === "interrupt" ? " · sent after interrupting Claude"
                  : "";
        heading = event.time;
        speaker = "owner";
        put(`## Owner · ${stamp(event.time)}${how}`);
        if (event.editor.length) put(`_With ${listed(event.editor)}._`);
        for (const origin of event.origins) put(`_Quoted below: ${origin}_`);
        event.images.forEach((source, n) => {
          const name = `${day(event.time)}-${clock(event.time).replace(":", "")}-${n + 1}.${source.media_type.split("/")[1]}`;
          images.push({ name, data: Buffer.from(source.data, "base64") });
          put(`![${captions.get(name) ?? `Picture ${n + 1} pasted with this prompt`}](${toImages}/${name})`);
        });
        put(owned(event.text));
        break;
      }
      case "say":
        claude(event);
        workLine();
        put(settled(event.text, toRoot));
        break;
      case "tool":
      case "report":
        claude(event);
        work.push(event);
        break;
      case "commit":
        if (speaker === "claude") work.push(event);
        else                      aside(event, `commit ${event.hash} landed, "${event.subject}".`);
        break;
      case "interrupt":
        aside(event, "the owner interrupted Claude.");
        break;
      case "notice":
        aside(event, "Claude Code said:");
        put(event.text.trim().split("\n").map((row) => `> ${row}`.trimEnd()).join("\n"));
        break;
      case "wakeup":
        aside(event, `a wakeup Claude had scheduled fired, with the note it had left itself: "${event.text}"`);
        break;
      case "command": {
        const next = events.slice(i + 1).find((later) => later.kind === "compaction" || later.kind === "prompt");
        if (event.name === "/compact" && next?.kind === "compaction") break;
        const ran = `the owner ran \`${[event.name, event.args].filter(Boolean).join(" ")}\``;
        aside(event, event.output ? `${ran}, which answered "${event.output}"` : `${ran}.`);
        break;
      }
      case "compaction": {
        const who = event.trigger === "manual" ? "the owner ran `/compact`" : "Claude Code compacted the context on its own";
        aside(event, `${who}. ${Number(event.preTokens).toLocaleString("en-US")} tokens of context became a summary, and Claude's working memory starts over here.`);
        break;
      }
    }
  });
  workLine();

  return { markdown: [...preamble(session, transcriptPath, modelOf), ...out].join("\n").trimEnd() + "\n", images };
}

/** How the heading of a reply that closed a turn ends, apart from the notes Claude sent while it worked. */
const CLOSING = " · closing reply";

/** The start of a transcript's first line, which names the session by the minute it began. */
const title = (start) => `# Claude Code session, ${stamp(start).replace(" UTC", "")} to `;

function preamble(session, transcriptPath, modelOf) {
  const { events } = session;
  const of      = (kind) => events.filter((event) => event.kind === kind);
  const prompts = of("prompt");
  const models  = [];
  for (const event of events) {
    if (event.model && event.model !== models.at(-1)?.id) models.push({ id: event.model, since: event.time });
  }
  const script   = path.relative(path.dirname(transcriptPath), fileURLToPath(import.meta.url)).split(path.sep).join("/");
  const steering = prompts.filter((prompt) => prompt.steering).length;
  const launched = of("tool").filter((tool) => tool.name === "Agent").length;
  const flows    = of("tool").filter((tool) => tool.name === "Workflow");
  const runs     = flows.length === 0 ? "" : `, ${count(flows.filter((flow) => !flow.resumed).length, ["workflow", "workflows"])} started and ${count(flows.filter((flow) => flow.resumed).length, ["resume", "resumes"])}`;

  return [
    `${title(session.start)}${under(session.start, session.end)} UTC`,
    "",
    `_Both sides of the session in order, rebuilt from Claude Code's session log by [${path.basename(script)}](${script}). The owner's prompts are verbatim; a line starting with \`>\` in one is the owner quoting Claude. Claude's messages are verbatim, a reply that closed a turn under a heading that says so, except in two places: their headings sit two levels deeper, so that the speakers stay the outline, and their links to files in the repository are rewritten to resolve from this folder. The work between is one line in italics: tool calls counted, subagents, workflows and commits named. What Claude Code itself said, an error or a notice, is quoted under an italic line. Commands, tool output, reasoning, the progress lines the editor showed while Claude worked, subagent reports and compaction summaries are not kept._`,
    "",
    `- Session: \`${session.id}\`.`,
    `- Model: ${models.map((used, i) => (i === 0 ? modelOf(used.id) : `${modelOf(used.id)} from ${stamp(used.since)}`)).join(", ")}.`,
    `- The owner: ${count(prompts.length - steering, ["prompt", "prompts"])}, and ${count(steering, ["message", "messages"])} sent while Claude was working.`,
    `- Claude: ${count(of("say").length, ["message", "messages"])}, ${count(of("tool").length, ["tool call", "tool calls"])}, ${count(launched, ["subagent", "subagents"])} launched${runs}.`,
    `- The repository: ${count(of("commit").length, ["commit", "commits"])}. The context: compacted ${count(of("compaction").length, ["time", "times"])}.`,
    ...session.unknown.map((entry) => `- Not recognised in the log, and so not shown: ${entry.replace(/\s+/g, " ")}.`),
    "",
  ];
}

// ---------------------------------------------------------------------------------------------
// One session
// ---------------------------------------------------------------------------------------------

/**
 * The number of a session's transcript among those of its day. A session keeps the number its transcript already has.
 * A new one takes the number of a record that links to a transcript nobody has written yet, since that is its own
 * notes; otherwise the next number that neither a transcript nor a record of any harness holds.
 */
function numberOf(folder, session) {
  const date    = day(session.start);
  const names   = existsSync(folder) ? readdirSync(folder) : [];
  const head    = (name) => readFileSync(path.join(folder, name), "utf8");
  let   highest = 0;
  let   waiting = null;
  for (const name of names) {
    const found = new RegExp(`^${date}\\.(\\d+)\\.(record\\.)?md$`).exec(name);
    if (!found) continue;
    const number = Number(found[1]);
    highest = Math.max(highest, number);
    if (found[2]) {
      const transcript = `${date}.${number}.md`;
      if (!names.includes(transcript) && head(name).includes(`](${transcript})`)) waiting = number;
      continue;
    }
    const text  = head(name);
    const named = /^- Session: `([^`]+)`\.$/m.exec(text.slice(0, 4_000));
    // Transcripts written before 2026-12-22 name their session only by the minute it began.
    if (named ? named[1] === session.id : text.startsWith(title(session.start))) return number;
  }
  return waiting ?? highest + 1;
}

/** The newest transcript older than the one at `own`, and a link to it from there. */
function transcriptBefore(own, out) {
  const newestFirst = (folder, shape) => readdirSync(folder).filter((name) => shape.test(name))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  for (const year of newestFirst(out, /^\d{4}$/))
    for (const month of newestFirst(path.join(out, year), /^\d{2}$/))
      for (const date of newestFirst(path.join(out, year, month), /^\d{4}-\d{2}-\d{2}$/))
        for (const name of newestFirst(path.join(out, year, month, date), /^\d{4}-\d{2}-\d{2}\.\d+\.md$/)) {
          if (name.localeCompare(path.basename(own), undefined, { numeric: true }) >= 0) continue;
          const found = path.join(out, year, month, date, name);
          return { path: found, link: path.relative(path.dirname(own), found).split(path.sep).join("/") };
        }
  return null;
}

/** Reads a session's log and writes its transcript, or returns null when the owner never spoke in it. */
async function writeTranscript(logPath, out) {
  const begun = Date.now(), session = await readLog(logPath);
  if (!session.events.some((event) => event.kind === "prompt")) return null;
  session.id    = path.basename(logPath, ".jsonl");
  session.start = session.events[0].time;
  session.tasks = subagentsOf(logPath);

  const date           = day(session.start);
  const folder         = path.join(out, date.slice(0, 4), date.slice(5, 7), date);
  const number         = numberOf(folder, session);
  const transcriptPath = path.join(folder, `${date}.${number}.md`);
  session.imageFolder  = path.join(folder, `${date}.${number}.images`);
  session.captions     = captionsIn(session.imageFolder);
  session.events       = [...session.events, ...commitsBetween(session.start, session.end)]
    .sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : a.at - b.at));

  mkdirSync(folder, { recursive: true });
  const unresolved           = traceQuotes(session.events, session.unseen, transcriptBefore(transcriptPath, out));
  const { markdown, images } = render(session, transcriptPath);

  if (images.length) mkdirSync(session.imageFolder, { recursive: true });
  for (const image of images) writeFileSync(path.join(session.imageFolder, image.name), image.data);
  // Written beside and moved into place, so that a run cut short leaves the last whole transcript standing.
  const unfinished = `${transcriptPath}.${process.pid}.unfinished`;
  writeFileSync(unfinished, markdown);
  // Another run that began to read later, after the last reply say, may have been the faster: what it wrote stays.
  if (existsSync(transcriptPath) && statSync(transcriptPath).mtimeMs > begun) rmSync(unfinished); else renameSync(unfinished, transcriptPath);
  return { session, transcriptPath, images, unresolved };
}

/**
 * Runs after a reply, told by Claude Code on standard input which session's log to read and what the reply was. The
 * log can trail the reply by a moment, so it is read again until it holds the reply's words.
 */
async function hook(out, seconds) {
  if (seconds !== undefined) return between(out, seconds);
  try {
    const { transcript_path: logPath, last_assistant_message: reply } = JSON.parse(await textFrom(process.stdin));
    if (!logPath) throw new Error("Claude Code did not say where the session's log is");
    let written;
    for (let tries = 0; tries < 20; tries += 1) {
      if (tries > 0) await pause(250);
      written = await writeTranscript(logPath, out);
      if (!written || !reply?.trim()) return;
      if (written.session.events.some((event) => event.kind === "say" && event.text.trim() === reply.trim())) return;
    }
    throw new Error("Claude Code's log does not hold the last reply yet");
  } catch (error) {
    console.log(JSON.stringify({ systemMessage: `The chat transcript is not up to date: ${error.message}. The next reply tries again.` }));
  }
}

/** Runs beside the work, after a tool was used: writes what there is so far unless that was done a moment ago. What goes wrong here is said after the reply. */
async function between(out, seconds) {
  try {
    const { transcript_path: logPath } = JSON.parse(await textFrom(process.stdin)), stamp = path.join(os.tmpdir(), `${path.basename(logPath, ".jsonl")}.transcript-written`);
    if (existsSync(stamp) && Date.now() - statSync(stamp).mtimeMs < seconds * 1000) return;
    writeFileSync(stamp, ""); await writeTranscript(logPath, out);
  } catch { /* The run after the reply says it. */ }
}

async function main() {
  const args = process.argv.slice(2);
  const at   = args.indexOf("--out");
  const out  = at === -1 ? path.join(repoRoot, "AI-Agent-Workspace", "AgentSessionHistory") : path.resolve(args.splice(at, 2)[1]);
  if (args[0] === "--hook") return hook(out, args[1] === "--at-most-every" ? Number(args[2]) : undefined);
  if (args.length === 0 || args.some((arg) => arg.startsWith("--"))) {
    console.error("usage: claude-code-transcript.mjs <session-log.jsonl>... [--out <dir>], or --hook [--at-most-every <seconds>] with the hook's input on standard input");
    process.exitCode = 2;
    return;
  }

  for (const logPath of args) {
    const written = await writeTranscript(path.resolve(logPath), out);
    if (!written) { console.log(`${path.basename(logPath)}: the owner says nothing in it; no transcript`); continue; }
    const { session, transcriptPath, images, unresolved } = written;
    const said = session.events.filter((event) => event.kind === "say").length;
    console.log(`${path.relative(repoRoot, transcriptPath)}: ${count(said, ["message", "messages"])} of Claude's, ${count(images.length, ["picture", "pictures"])}, from ${path.basename(logPath)}`);
    for (const image of images.filter((each) => !session.captions.has(each.name))) {
      console.log(`  no caption for ${image.name} in ${path.relative(repoRoot, session.imageFolder)}/README.md`);
    }
    for (const entry of session.unknown) console.log(`  not recognised: ${entry}`);
    for (const { time, quote } of unresolved) console.log(`  quote not found in the log, ${stamp(time)}: ${quote.slice(0, 100)}`);
  }
}

await main();
