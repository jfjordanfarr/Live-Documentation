#!/usr/bin/env node
// Runs one blind playtester: a headless agent session (`agy` or `claude`) whose only window tools are
// browser-window.mjs, given a link and a visitor's or rough-edge-hunter's brief. Made on 2026-11-18 and upgraded on
// 2026-12-11 for browser-lane compatibility, dynamic free ports, `--runner agy|claude`, `--persona rough-edge-hunter`,
// `--viewport`, `--disable-search`, `--motion-tools` (`zoom_strip`), and `--cursor`.
//
// Usage (recommended inside scripts/browser-lane.mjs):
//   node scripts/browser-lane.mjs --label playtest -- node AI-Agent-Workspace/scripts/playtest/playtest.mjs \
//        --task <id from tasks.json> [--runner agy|claude] [--model <id>] [--effort <level>]
//        [--persona visitor|rough-edge-hunter] [--variant look-only|after-each] [--viewport 1440x900]
//        [--disable-search] [--motion-tools] [--cursor] [--out <run folder>] [--max-actions 60]
//        [--site <built explorer dir>] [--setting <group>.<name>=<value> ...]
//   node AI-Agent-Workspace/scripts/playtest/playtest.mjs --page <file>[?query] --words <text> ...
//   node AI-Agent-Workspace/scripts/playtest/playtest.mjs --start <url> --words <message> ...
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { claudeProgram } from './claude-program.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback = null) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const hasFlag = (name) => args.includes(name);

const DEFAULT_AGY = '/home/node/.gemini/bin/agy';
const DEFAULT_PORT_PLACEHOLDER = 'http://127.0.0.1:8792/';
const lock = '/tmp/live-documentation-browser.lock';

const taskId = option('--task');
const task = taskId ? JSON.parse(fs.readFileSync(path.join(here, 'tasks.json'), 'utf8')).tasks.find((t) => t.id === taskId) : null;
if (taskId && !task) { console.error(`no task ${taskId} in tasks.json`); process.exit(2); }

// Auto-select `agy` when installed and `--claude` wasn't requested; otherwise `claude`.
const runner = option('--runner', (!option('--claude') && fs.existsSync(DEFAULT_AGY)) ? 'agy' : 'claude');
if (!['agy', 'claude'].includes(runner)) { console.error(`--runner takes agy or claude, not ${runner}`); process.exit(2); }
const program = runner === 'agy' ? option('--agy', DEFAULT_AGY) : claudeProgram(args);

const persona = option('--persona', task?.persona ?? 'visitor');
if (!['visitor', 'rough-edge-hunter'].includes(persona)) { console.error(`--persona takes visitor or rough-edge-hunter, not ${persona}`); process.exit(2); }

const model = option('--model', runner === 'agy' ? 'gemini-4-neon' : null);
const effort = option('--effort', runner === 'agy' ? 'low' : null);
const variant = option('--variant', persona === 'rough-edge-hunter' ? 'after-each' : 'look-only');
const maxActions = option('--max-actions', String(task?.maxActions ?? 60));
const printTimeoutSec = option('--print-timeout', '260');
const viewport = option('--viewport', task?.viewport ?? '1280x800');
const taskWindowFlags = new Set(task?.window ?? []);
const disableSearch = hasFlag('--disable-search') || taskWindowFlags.has('--disable-search');
const motionTools = hasFlag('--motion-tools') || taskWindowFlags.has('--motion-tools') || persona === 'rough-edge-hunter';
const showCursor = hasFlag('--cursor') || taskWindowFlags.has('--cursor') || persona === 'rough-edge-hunter';
const tools = ['look', 'point', 'click', 'drag', 'scroll', 'type', 'press', ...(motionTools ? ['zoom_strip'] : [])];

// The main checkout's built Explorer, also when this script runs from a worktree.
const mainCheckout = path.dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: here, encoding: 'utf8' }).trim());
const pageOption = option('--page', task?.page ? path.join(mainCheckout, task.page) + (task.query ?? '') : null);
const pageFile = pageOption ? path.resolve(pageOption.replace(/\?.*$/s, '')) : null;
const pageQuery = pageOption?.includes('?') ? pageOption.slice(pageOption.indexOf('?')) : '';
if (pageFile && !fs.existsSync(pageFile)) { console.error(`no page at ${pageFile}`); process.exit(2); }
const folder = option('--folder') && path.resolve(option('--folder'));
const handFolder = task?.handFolder ?? (folder ? { input: option('--input', 'input[type=file]'), ready: option('--ready') } : null);
if (handFolder && !folder) { console.error('this task hands the page a folder: name it with --folder <dir>'); process.exit(2); }
const presses = [...(task?.press ?? []), ...args.flatMap((arg, i) => (arg === '--press' ? [args[i + 1]] : []))];

async function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
}

let pageServer = null;
if (pageFile) {
  pageServer = http.createServer((request, response) => {
    if (new URL(request.url, 'http://127.0.0.1').pathname !== '/') { response.writeHead(404); response.end(); return; }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    fs.createReadStream(pageFile).pipe(response);
  });
  await new Promise((resolve, reject) => pageServer.once('error', reject).listen(0, '127.0.0.1', resolve));
}

const site = path.resolve(option('--site', path.join(mainCheckout, 'dist', 'explorer')));
let server = null;
let port = option('--port') ? Number(option('--port')) : null;
const rawStart = pageFile ? `http://127.0.0.1:${pageServer.address().port}/${pageQuery}` : option('--start', task?.start);
const words = option('--words', task?.words);

if (!rawStart || !words || !model || !effort || !['look-only', 'after-each'].includes(variant)) {
  console.error('usage: playtest.mjs (--task <id> | --start <url> --words <text>) [--runner agy|claude] [--model <id>] [--effort <level|default>] [--persona visitor|rough-edge-hunter] [--variant look-only|after-each] [--viewport WxH] [--disable-search] [--motion-tools] [--cursor] [--out <dir>]');
  process.exit(2);
}

async function serving(p) {
  try { const response = await fetch(`http://127.0.0.1:${p}/`); return response.ok; } catch { return false; }
}

let start = rawStart;
if (!pageFile) {
  if (port && await serving(port)) {
    // Reuse explicitly requested live server.
  } else {
    if (!port) port = await freePort();
    if (!fs.existsSync(path.join(site, 'index.html'))) { console.error(`no built Explorer at ${site}`); process.exit(2); }
    const httpServer = createRequire(import.meta.url).resolve('http-server/bin/http-server');
    server = spawn(process.execPath, [httpServer, site, '-a', '127.0.0.1', '-p', String(port), '-c-1', '--silent'], { stdio: 'ignore' });
    for (let i = 0; i < 50 && !await serving(port); i++) await new Promise((r) => setTimeout(r, 200));
    if (!await serving(port)) { server.kill(); console.error('the site did not come up'); process.exit(1); }
  }
  if (start.startsWith(DEFAULT_PORT_PLACEHOLDER)) {
    start = `http://127.0.0.1:${port}/${start.slice(DEFAULT_PORT_PLACEHOLDER.length)}`;
  }
  if (!start.startsWith(`http://127.0.0.1:${port}/`)) {
    console.error(`the start address must be on http://127.0.0.1:${port}/ (or placeholder ${DEFAULT_PORT_PLACEHOLDER})`);
    server?.kill();
    process.exit(2);
  }
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const out = path.resolve(option('--out', path.join(mainCheckout, 'AI-Agent-Workspace', 'tmp', 'playtests', `${stamp}-${taskId ?? 'free'}-${runner}-${model}-${effort}-${variant}`)));
fs.mkdirSync(out, { recursive: true });

const VISITOR_SYSTEM = [
  'You are at a web browser window. Through your tools you can see the window and use its mouse and keyboard, and nothing else.',
  'Someone has sent you a link, already open in the window, and a message. Do what they ask as a visitor to the page would, then reply to them in plain words.',
  'Your reply is all they will read. If you copied something to the clipboard, say so: what you copied reaches them with your reply.'
].join(' ');

const ROUGH_EDGE_SYSTEM = [
  'You are an eyes-only visual and interaction quality reviewer at a web browser window. Through your tools you can see screenshots and use the mouse and keyboard, and nothing else.',
  'Use `zoom_strip` whenever you zoom or press a framing/view control (+, -, Fit, Reset ⟲, Structure) so you inspect 4-frame before / mid-1 / mid-2 / settled strips side by side.',
  'Actively hunt concrete visual and motion rough edges: (1) backwards zoom scaling (text/dots growing on zoom-out or shrinking on zoom-in),',
  '(2) mid-transition glitches (vanished filenames, blank cards/descriptions, missing/flashing green rings, detached wires snapping late, UI freezes),',
  '(3) framing & containment (cards clipped behind top search bar or bottom dock, Reset ⟲ stranding the subject off-screen),',
  '(4) visual salience (can you immediately spot which cards are pinned without opening the pin tray?),',
  '(5) text & label hygiene (colliding or microscopic directory labels, raw JSDoc tags like {@link ...}, four-dot truncations ...., mid-word wraps, giant empty card boxes in Paper/overview).',
  'Do not ask for more explanatory words on screen; report only concrete observed rough edges with the exact action/frame where you saw them.'
].join(' ');

const system = persona === 'rough-edge-hunter' ? ROUGH_EDGE_SYSTEM : VISITOR_SYSTEM;
const prompt = runner === 'agy' ? `${system}\n\n---\n\n${words}\n\n${start}` : `${words}\n\n${start}`;

// The program tells the tester its working folder, so the folder's name says nothing.
const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'session-'));
const windowArgs = [path.join(here, 'browser-window.mjs'), '--start', start, '--record', out, '--max-actions', maxActions, '--viewport', viewport];
if (variant === 'after-each') windowArgs.push('--after-each');
if (disableSearch) windowArgs.push('--disable-search');
if (motionTools) windowArgs.push('--motion-tools');
if (showCursor) windowArgs.push('--cursor');
for (const flag of task?.window ?? []) if (['--open-history', '--hide-step-words'].includes(flag)) windowArgs.push(flag);
const settings = [...(task?.settings ?? []), ...args.flatMap((arg, i) => (arg === '--setting' ? [args[i + 1]] : []))];
for (const setting of settings) windowArgs.push('--setting', setting);
if (handFolder) windowArgs.push('--hand-folder', folder, '--hand-input', handFolder.input, ...(handFolder.ready ? ['--ready', handFolder.ready] : []));
for (const selector of presses) windowArgs.push('--press', selector);

const mcp = { mcpServers: { window: { type: 'stdio', command: process.execPath, args: windowArgs } } };
const env = { HOME: os.homedir(), PATH: process.env.PATH, LANG: process.env.LANG ?? 'C.UTF-8', TERM: 'dumb',
  MCP_TIMEOUT: '120000', MCP_TOOL_TIMEOUT: '120000', ...(process.env.CLAUDE_CONFIG_DIR ? { CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR } : {}) };

let runnerArgs;
if (runner === 'agy') {
  const agySettings = path.join(empty, 'agy-settings.json');
  fs.writeFileSync(agySettings, JSON.stringify({ mcpServers: { window: { command: process.execPath, args: windowArgs } } }, null, 2));
  runnerArgs = [
    '--print', prompt,
    '--model', model,
    '--effort', effort === 'default' ? 'low' : effort,
    '--new-project',
    '--output-format', 'stream-json',
    '--dangerously-skip-permissions',
    '--disable-slash-commands',
    '--print-timeout', `${printTimeoutSec}s`,
    '--settings', agySettings
  ];
} else {
  runnerArgs = [
    '-p', prompt,
    '--model', model, ...(effort === 'default' ? [] : ['--effort', effort]),
    '--system-prompt', system,
    '--tools', '',
    '--strict-mcp-config', '--mcp-config', JSON.stringify(mcp),
    '--allowedTools', tools.map((t) => `mcp__window__${t}`).join(','),
    '--permission-mode', 'dontAsk',
    '--setting-sources', '',
    '--disable-slash-commands',
    '--no-session-persistence',
    '--output-format', 'stream-json', '--verbose'
  ];
}

const siteStamp = () => pageFile ? { [pageFile]: fs.statSync(pageFile).mtime.toISOString() } : Object.fromEntries(['index.html', 'explorer-data.json', 'samples/estate/explorer-data.json'].map((file) => {
  try { return [file, fs.statSync(path.join(site, file)).mtime.toISOString()]; } catch { return [file, null]; }
}));
const siteAtStart = siteStamp();
fs.writeFileSync(path.join(out, 'run.json'), JSON.stringify({
  task: taskId, runner, persona, start, words, model, effort, variant, viewport, disableSearch, motionTools, showCursor,
  settings, maxActions: Number(maxActions), site: pageFile ?? site, siteAtStart,
  ...(pageFile ? { page: pageFile, query: pageQuery } : {}), ...(handFolder ? { folder, handFolder } : {}), ...(presses.length ? { presses } : {}),
  systemPrompt: system, prompt, startedAt: new Date().toISOString()
}, null, 2) + '\n');

const began = Date.now();
const insideLane = Boolean(process.env.LIVE_DOCUMENTATION_BROWSER_LANE);
const child = insideLane
  ? spawn(program, runnerArgs, { cwd: empty, env, stdio: ['ignore', 'pipe', 'pipe'] })
  : spawn('flock', ['-s', lock, program, ...runnerArgs], { cwd: empty, env, stdio: ['ignore', 'pipe', 'pipe'] });
const transcript = fs.createWriteStream(path.join(out, 'transcript.jsonl'));
child.stderr.pipe(fs.createWriteStream(path.join(out, 'stderr.log')));
let init = null;
let initAt = null;
let result = null;
let assistantMessages = 0;
let toolCalls = 0;
let buffer = '';
child.stdout.on('data', (chunk) => {
  buffer += chunk;
  let newline;
  while ((newline = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (line.trim()) take(line);
  }
});

function take(line) {
  let event;
  try { event = JSON.parse(line); } catch { return; }
  const at = new Date().toISOString();
  if (event.type === 'system' && event.subtype === 'init') {
    initAt = Date.now();
    init = { cwd: event.cwd, model: event.model, permissionMode: event.permissionMode, tools: event.tools, mcp_servers: event.mcp_servers,
      slash_commands: event.slash_commands, skills: event.skills, agents: event.agents, plugins: event.plugins, output_style: event.output_style };
    transcript.write(JSON.stringify({ at, kind: 'init', ...init }) + '\n');
  } else if (event.type === 'assistant') {
    assistantMessages++;
    for (const block of event.message?.content ?? []) {
      if (block.type === 'text') transcript.write(JSON.stringify({ at, kind: 'said', text: block.text }) + '\n');
      if (block.type === 'tool_use') { toolCalls++; transcript.write(JSON.stringify({ at, kind: 'used', tool: block.name, input: block.input }) + '\n'); }
    }
  } else if (event.type === 'user') {
    for (const block of event.message?.content ?? []) {
      if (block.type !== 'tool_result') continue;
      const parts = Array.isArray(block.content) ? block.content : [{ type: 'text', text: String(block.content ?? '') }];
      transcript.write(JSON.stringify({ at, kind: 'got', error: Boolean(block.is_error),
        text: parts.filter((p) => p.type === 'text').map((p) => p.text).join('\n'), pictures: parts.filter((p) => p.type === 'image').length }) + '\n');
    }
  } else if (event.type === 'result') {
    result = event;
  }
}

let setupFailed = false;
const setupWatch = setInterval(() => {
  try {
    if (JSON.parse(fs.readFileSync(path.join(out, 'setup.json'), 'utf8')).ok !== false) return;
  } catch { return; }
  setupFailed = true;
  clearInterval(setupWatch);
  try { execFileSync('pkill', ['-TERM', '-P', String(child.pid)]); } catch { child.kill(); }
}, 500);
const code = await new Promise((resolve) => child.on('close', resolve));
clearInterval(setupWatch);
const wallMs = Date.now() - (initAt ?? began);
const lockWaitMs = (initAt ?? began) - began;
server?.kill();
pageServer?.close();
fs.rmSync(empty, { recursive: true, force: true });

const actions = fs.existsSync(path.join(out, 'actions.jsonl'))
  ? fs.readFileSync(path.join(out, 'actions.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
const answer = result?.result ?? '';
fs.writeFileSync(path.join(out, 'answer.md'), answer + '\n');
const summary = {
  ...JSON.parse(fs.readFileSync(path.join(out, 'run.json'), 'utf8')),
  finishedAt: new Date().toISOString(), siteAtEnd: siteStamp(),
  setup: fs.existsSync(path.join(out, 'setup.json')) ? JSON.parse(fs.readFileSync(path.join(out, 'setup.json'), 'utf8')) : null,
  siteChanged: JSON.stringify(siteStamp()) !== JSON.stringify(siteAtStart), exitCode: code, outcome: setupFailed ? 'setup failed' : result?.subtype ?? 'no result', wallMs, lockWaitMs, apiMs: result?.duration_api_ms,
  turns: result?.num_turns, assistantMessages, toolCalls, actions: actions.length,
  actionsByTool: Object.fromEntries(tools.map((t) => [t, actions.filter((a) => a.tool === t).length])),
  usage: result?.usage && { input: result.usage.input_tokens, cacheWrite: result.usage.cache_creation_input_tokens,
    cacheRead: result.usage.cache_read_input_tokens, output: result.usage.output_tokens },
  costUsd: result?.total_cost_usd, modelUsage: result?.modelUsage, clipboard: fs.existsSync(path.join(out, 'clipboard.jsonl'))
    ? fs.readFileSync(path.join(out, 'clipboard.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [],
  finalAddress: actions.at(-1)?.address ?? null, init
};
fs.writeFileSync(path.join(out, 'run.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(`${summary.outcome}: ${summary.turns} turns, ${summary.actions} actions, ${(wallMs / 1000).toFixed(0)} s${summary.costUsd !== undefined ? `, $${summary.costUsd.toFixed(2)}` : ''}`);
console.log(out);
