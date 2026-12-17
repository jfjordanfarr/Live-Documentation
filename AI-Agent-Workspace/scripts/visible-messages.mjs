#!/usr/bin/env node
// Lists the user-facing conversation of a Claude Code or Antigravity root session from its JSONL log: what the owner
// typed and what the root's turn showed as a message. Made on 2026-11-16, after a root had noted eight replies as told
// to the owner that the harness never showed (AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md,
// the notes after Turn 12); extended on 2026-12-16 for Antigravity `transcript_full.jsonl` after an audit showed 5 of 13
// late-2026 agent-maintained Antigravity records had slipped into third-person root-reply summaries.
//
// Usage:
//   node AI-Agent-Workspace/scripts/visible-messages.mjs <session-log.jsonl> [sinceISO] [untilISO] [index|full]
//
//   index  one line a message: time, speaker, length, first words. Use it after a reply to see that it was shown.
//   full   every message whole, for copying root's replies into the day's record.
//
// The session's log is the harness's own file, outside the repository:
//   - Claude Code: ~/.claude/projects/<project>/<session>.jsonl
//   - Antigravity: ~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript_full.jsonl
//
// What it admits, and nothing else (the archive's rule: AI-Agent-Workspace/AgentSessionHistory/README.md, Source captures):
//   - from the root session only, never a delegated thread (Claude side chains are skipped);
//   - Claude Code: assistant `text` blocks, user typed text (non-meta/compact), queued human commands;
//   - Antigravity: `USER_INPUT` text (unwrapping `<USER_REQUEST>...</USER_REQUEST>`) and visible `PLANNER_RESPONSE.content`
//     (`response`/`text` fallback); skips `SYSTEM_MESSAGE`, `GENERIC`, `CHECKPOINT`, and `ERROR_MESSAGE`.
// It never reads or prints reasoning (`thinking`), tool inputs, or tool results.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';

export const HARNESS_NOTICE_RE = /^\s*<(task-notification|system-reminder|local-command|command-name|command-message|command-args|local-command-stdout|user-prompt-submit-hook|bash-input|bash-stdout|ide_|fork)/;
const userRequestTag = /<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/;
const additionalMetadataTag = /<ADDITIONAL_METADATA>([\s\S]*?)<\/ADDITIONAL_METADATA>/;
const metadataItemHeaderRe = /^@\[([^\]]+)\] is a \[([^\]]+)\]:[ \t]*\r?\n/gm;

/** Extract ordered `@[Quote] is a [Text Block]:` bodies from Antigravity `<ADDITIONAL_METADATA>`. */
export function extractUserQuotes(rawContent) {
  const metaMatch = rawContent.match(additionalMetadataTag);
  if (!metaMatch) return [];
  const meta = metaMatch[1];
  const headers = [...meta.matchAll(metadataItemHeaderRe)];
  const quotes = [];
  for (let i = 0; i < headers.length; i += 1) {
    const h = headers[i];
    if (h[1] !== 'Quote' || h[2] !== 'Text Block') continue;
    const start = (h.index ?? 0) + h[0].length;
    const end = i + 1 < headers.length ? (headers[i + 1].index ?? meta.length) : meta.length;
    quotes.push(meta.slice(start, end).replace(/\r\n/g, '\n').trim());
  }
  return quotes;
}

/**
 * Read strictly user-facing messages from a Claude Code or Antigravity root session JSONL log.
 * Never reads or returns `thinking`, tool inputs, or tool results.
 */
export async function readVisibleMessages(file, options = {}) {
  const { since = '', until = '9999', antigravityOnly = false, includeQuotes = false } = options;
  const messages = [];
  const lines = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line) continue;
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }
    if (entry.isSidechain) continue;
    const at = entry.timestamp || entry.created_at || '';
    if (at < since || at > until) continue;
    if (entry.type === 'USER_INPUT' && typeof entry.content === 'string') {
      const match = entry.content.match(userRequestTag);
      const text = (match ? match[1] : entry.content).replace(/\r\n/g, '\n').trim();
      if (text) {
        const msg = { at, who: 'owner', text };
        if (includeQuotes) msg.quotes = extractUserQuotes(entry.content);
        messages.push(msg);
      }
      continue;
    }
    if (entry.type === 'PLANNER_RESPONSE') {
      const text = typeof entry.content === 'string' ? entry.content
        : typeof entry.response === 'string' ? entry.response
        : typeof entry.text === 'string' ? entry.text : '';
      if (text.trim()) messages.push({ at, who: 'root', text: text.replace(/\r\n/g, '\n') });
      continue;
    }
    if (antigravityOnly) continue;
    const content = entry.message && entry.message.content;
    if (entry.type === 'assistant' && Array.isArray(content)) {
      for (const block of content) if (block && block.type === 'text' && typeof block.text === 'string' && block.text.trim()) messages.push({ at, who: 'root', text: block.text });
    } else if (entry.type === 'user' && !entry.isMeta && !entry.isCompactSummary && !entry.isVisibleInTranscriptOnly) {
      const texts = typeof content === 'string' ? [content] : Array.isArray(content) ? content.filter(block => block && block.type === 'text' && typeof block.text === 'string').map(block => block.text) : [];
      for (const text of texts) messages.push({ at, who: 'owner', text });
    } else if (entry.type === 'attachment' && entry.attachment && entry.attachment.type === 'queued_command' && entry.attachment.origin && entry.attachment.origin.kind === 'human') {
      const prompt = entry.attachment.prompt;
      const texts = typeof prompt === 'string' ? [prompt] : Array.isArray(prompt) ? prompt.filter(block => block && block.type === 'text' && typeof block.text === 'string').map(block => block.text) : [];
      for (const text of texts) messages.push({ at, who: 'owner, while root worked', text });
    }
  }
  messages.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  return messages;
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  const [file, since = '', until = '9999', mode = 'index'] = process.argv.slice(2);
  if (!file || !fs.existsSync(file) || !['index', 'full'].includes(mode)) {
    console.error('usage: visible-messages.mjs <session-log.jsonl> [sinceISO] [untilISO] [index|full]');
    process.exit(2);
  }
  const messages = await readVisibleMessages(file, { since, until });
  for (const { at, who, text } of messages) {
    const isNotice = who !== 'root' && HARNESS_NOTICE_RE.test(text);
    if (mode === 'index') console.log(`${at}\t${who}\t${text.length}\t${isNotice ? '[harness notice]' : JSON.stringify(text.slice(0, 110))}`);
    else if (isNotice) console.log(`\n===== ${at} ${who} [harness notice, ${text.length} characters, not printed] =====`);
    else console.log(`\n===== ${at} ${who} (${text.length} characters) =====\n${text}`);
  }
  console.error(`${messages.length} messages`);
}
