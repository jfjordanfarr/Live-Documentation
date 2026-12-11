#!/usr/bin/env node
// A blind playtester's eyes and hands: an MCP server over stdio that drives one Chromium page and offers only what a
// person at a browser window has. Made on 2026-11-18 for the owner's blind UX tests, in which ever smaller models try
// a visitor's task or hunt visual/motion rough edges with keyboard, mouse and screenshots alone
// (AI-Agent-Workspace/scripts/playtest/README.md).
//
// Usage (started by playtest.mjs, never by hand, and always under the browser lane):
//   node browser-window.mjs --start <url> --record <dir> [--after-each] [--max-actions 60]
//        [--viewport 1280x800] [--open-history] [--hide-step-words] [--disable-search] [--motion-tools] [--cursor]
//        [--setting <group>.<name>=<value> ...]
//        [--hand-folder <dir> --hand-input <selector> [--ready <selector>]] [--press <selector> ...]
//
// Classic blind runs expose strictly seven tools: look, point, click, drag, scroll, type, press. Adding --motion-tools
// exposes an eighth eyes-only tool, `zoom_strip`, which performs a wheel zoom or control click while recording a real
// CDP screencast and hands back a 2x2 before/mid-1/mid-2/settled contact sheet PNG (still zero DOM/HTML/CSS access).
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const option = (name, fallback = null) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const startUrl = option('--start');
const recordDir = option('--record');
const afterEach = args.includes('--after-each');
const maxActions = Number(option('--max-actions', '60'));
const openHistory = args.includes('--open-history');
const hideStepWords = args.includes('--hide-step-words');
const disableSearch = args.includes('--disable-search');
const motionTools = args.includes('--motion-tools');
const showCursor = args.includes('--cursor');

const parseViewport = (text) => {
  const match = /^(\d+)x(\d+)$/i.exec(text ?? '');
  if (!match) { console.error(`--viewport takes WxH (e.g. 1440x900), not ${text}`); process.exit(2); }
  return { width: Number(match[1]), height: Number(match[2]) };
};
const viewport = parseViewport(option('--viewport', '1280x800'));

// A viewer's Tuning choice made before the page first loads (2026-11-21): `--setting <group>.<name>=<value>`, repeatable,
// as `localMap.framing=follows` or `colour.palette=paper`.
const settings = args.flatMap((arg, i) => (arg === '--setting' ? [args[i + 1]] : [])).map((text) => {
  const match = /^(\w+)\.(\w+)=(.+)$/.exec(text ?? '');
  if (!match) { console.error(`--setting takes <group>.<name>=<value>, not ${text}`); process.exit(2); }
  return { group: match[1], name: match[2], value: match[3] };
});
const handFolder = option('--hand-folder');
const handInput = option('--hand-input', 'input[type=file]');
const readySelector = option('--ready');
const presses = args.flatMap((arg, i) => (arg === '--press' ? [args[i + 1]] : []));
const SAVED_INTERFACE_KEY = 'live-docs-explorer:ui:v2'; // PERSISTED_UI_KEY in packages/explorer/src/client/persistence/local-storage.ts
if (!startUrl || !recordDir) {
  console.error('usage: browser-window.mjs --start <url> --record <dir> [--after-each] [--max-actions N] [--viewport WxH] [--disable-search] [--motion-tools] [--cursor]');
  process.exit(2);
}
const origin = new URL(startUrl).origin;
fs.mkdirSync(path.join(recordDir, 'shots'), { recursive: true });
const actionsLog = fs.createWriteStream(path.join(recordDir, 'actions.jsonl'), { flags: 'a' });
const clipboardLog = fs.createWriteStream(path.join(recordDir, 'clipboard.jsonl'), { flags: 'a' });
const began = Date.now();

let browser, context, page, cdp;
let actionCount = 0;
let lastClipboard = '';
let lastShot = { data: null, file: null };
let pointer = null;
const pending = []; // what happened outside the tester's action that a person would have noticed
const blocked = [];

/** Match tests/e2e/browser-launch.ts GPU WebGL launch options when WSL2 d3d12 is available. */
function launchOptions() {
  if (process.env.LIVE_DOCUMENTATION_BROWSER_RENDERER === 'software') return { headless: true };
  if (fs.existsSync('/dev/dxg') && fs.existsSync('/usr/lib/wsl/lib/libd3d12.so')) {
    return {
      headless: true,
      args: ['--use-angle=gl-egl', '--disable-gpu-compositing'],
      env: {
        ...process.env,
        GALLIUM_DRIVER: 'd3d12',
        LD_LIBRARY_PATH: ['/usr/lib/wsl/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
      }
    };
  }
  return { headless: true };
}

const HIDDEN_WORDS_CSS = '.history-step-panel, .history-step-dialog, .history-details, .history-step-more,'
  + ' .history-commit-result > span:not(.history-commit-meta) { display: none !important; }';

const DISABLE_SEARCH_CSS = '#search-bar, .search-bar { display: none !important; }';

const CURSOR_OVERLAY_SCRIPT = `(() => {
  const ensure = () => {
    if (document.getElementById('__playtest_cursor')) return;
    const style = document.createElement('style');
    style.textContent = \`
      #__playtest_cursor { position: fixed; left: -100px; top: -100px; width: 22px; height: 22px; pointer-events: none; z-index: 2147483647; transform: translate(-2px, -2px); }
      #__playtest_ripple { position: fixed; left: -100px; top: -100px; width: 24px; height: 24px; border-radius: 50%; border: 2px solid #ff5722; background: rgba(255,87,34,0.22); pointer-events: none; z-index: 2147483646; transform: translate(-12px, -12px); opacity: 0; }
    \`;
    (document.head || document.documentElement).append(style);
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrow.id = '__playtest_cursor';
    arrow.setAttribute('viewBox', '0 0 24 24');
    arrow.innerHTML = '<path d="M2 2 L2 19 L7 14 L11 22 L14 20.5 L10 13 L17 13 Z" fill="#ffffff" stroke="#111111" stroke-width="1.8" stroke-linejoin="round"/>';
    const ripple = document.createElement('div');
    ripple.id = '__playtest_ripple';
    (document.body || document.documentElement).append(arrow, ripple);
  };
  window.__playtestSetCursor = (x, y, clicked) => {
    ensure();
    const arrow = document.getElementById('__playtest_cursor');
    const ripple = document.getElementById('__playtest_ripple');
    if (arrow) { arrow.style.left = x + 'px'; arrow.style.top = y + 'px'; }
    if (ripple) {
      ripple.style.left = x + 'px';
      ripple.style.top = y + 'px';
      ripple.style.opacity = clicked ? '1' : '0';
    }
  };
  if (document.readyState !== 'loading') ensure();
  else document.addEventListener('DOMContentLoaded', ensure);
})();`;

async function open() {
  // A run has one setup. If this run's setup already failed, the new window ends at once.
  try {
    if (JSON.parse(fs.readFileSync(path.join(recordDir, 'setup.json'), 'utf8')).ok === false) process.exit(1);
  } catch { /* no setup yet */ }
  browser = await chromium.launch(launchOptions());
  context = await browser.newContext({ viewport, deviceScaleFactor: 1, acceptDownloads: false });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(origin + '/') || url === origin) return route.continue();
    if (url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    blocked.push(url);
    return route.abort('blockedbyclient');
  });
  if (hideStepWords) {
    await context.addInitScript((css) => {
      const add = () => { const style = document.createElement('style'); style.textContent = css; document.head.append(style); };
      if (document.head) add(); else document.addEventListener('DOMContentLoaded', add);
    }, HIDDEN_WORDS_CSS);
  }
  if (disableSearch) {
    await context.addInitScript((css) => {
      const add = () => { const style = document.createElement('style'); style.textContent = css; document.head.append(style); };
      if (document.head) add(); else document.addEventListener('DOMContentLoaded', add);
      window.addEventListener('keydown', (e) => {
        if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') || (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey)) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      }, true);
    }, DISABLE_SEARCH_CSS);
  }
  if (showCursor) {
    await context.addInitScript({ content: CURSOR_OVERLAY_SCRIPT });
  }
  if (motionTools) {
    await context.addInitScript(() => {
      window.__playtestTasks = [];
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) window.__playtestTasks.push([e.startTime, e.duration]);
        }).observe({ type: 'longtask', buffered: true });
      } catch { /* longtask unsupported */ }
    });
  }
  if (settings.length) {
    await context.addInitScript(({ key, settings: chosen }) => {
      if (sessionStorage.getItem('playtest-settings-written')) return;
      const tuning = {};
      for (const { group, name, value } of chosen) (tuning[group] ??= {})[name] = value;
      localStorage.setItem(key, JSON.stringify({ version: 2, tuning }));
      sessionStorage.setItem('playtest-settings-written', '1');
    }, { key: SAVED_INTERFACE_KEY, settings });
  }
  page = await context.newPage();
  cdp = await context.newCDPSession(page);
  watch(page);
  context.on('page', async (opened) => {
    watch(opened);
    page = opened;
    cdp = await context.newCDPSession(opened).catch(() => cdp);
    pending.push('A new tab opened and is now in front.');
  });
  await page.goto(startUrl, { waitUntil: 'load', timeout: 60000 });
  await rest(15000);
  if (openHistory || settings.length || handFolder || presses.length || disableSearch) await setUp();
}

async function setUp() {
  const check = { viewport, disableSearch, motionTools, showCursor };
  if (handFolder) {
    check.handedFolder = { folder: path.basename(handFolder), input: handInput, ready: readySelector ?? null };
    try {
      const given = Date.now();
      await page.setInputFiles(handInput, handFolder, { timeout: 200000 });
      if (readySelector) {
        await page.waitForFunction((selector) => {
          const element = document.querySelector(selector);
          return Boolean(element && element.offsetParent !== null && element.textContent.trim());
        }, readySelector, { timeout: 200000 });
        check.handedFolder.readyText = (await page.textContent(readySelector)).trim();
      }
      check.handedFolder.ms = Date.now() - given;
      await rest(15000);
      check.handedFolder.ok = true;
    } catch (error) {
      check.handedFolder.ok = false;
      check.error = String(error?.message ?? error).split('\n')[0];
    }
  }
  if (presses.length && !check.error) {
    check.pressed = [];
    for (const selector of presses) {
      const done = await page.locator(selector).first().click({ timeout: 15000 }).then(() => true, () => false);
      check.pressed.push({ selector, done });
      await rest(8000);
    }
  }
  if (settings.length) {
    check.settings = [];
    for (const { group, name, value } of settings) {
      const control = `#tuning-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
      const shown = await page.locator(control).first().inputValue({ timeout: 5000 }).catch(() => null);
      check.settings.push({ setting: `${group}.${name}`, wanted: value, shown });
    }
  }
  if (openHistory) {
    Object.assign(check, { openedHistory: false, scrubberVisible: false, stepPanelVisible: null, hideStepWords });
    try {
      await page.getByRole('button', { name: 'History', exact: true }).first().click({ timeout: 15000 });
      check.openedHistory = true;
      await page.locator('.history-scrubber').first().waitFor({ state: 'visible', timeout: 30000 });
      check.scrubberVisible = true;
      await rest(8000);
      check.stepPanelVisible = await page.locator('.history-step-panel').first().isVisible().catch(() => false);
    } catch (error) {
      check.error = String(error?.message ?? error).split('\n')[0];
    }
  }
  if (disableSearch) {
    check.searchHidden = await page.locator('#search-bar').first().isVisible().then((v) => !v, () => true);
  }
  check.ok = (!handFolder || check.handedFolder.ok) && (check.pressed ?? []).every((p) => p.done)
    && (check.settings ?? []).every((s) => s.shown === s.wanted)
    && (!openHistory || (check.scrubberVisible && (hideStepWords ? check.stepPanelVisible === false : check.stepPanelVisible === true)))
    && (!disableSearch || check.searchHidden === true);
  fs.writeFileSync(path.join(recordDir, 'setup.json'), JSON.stringify(check, null, 2) + '\n');
  if (!check.ok) { console.error('setup failed:', JSON.stringify(check)); await browser.close(); process.exit(1); }
}

function watch(p) {
  p.on('dialog', async (dialog) => { pending.push(`A dialog said: ${dialog.message()}`); await dialog.dismiss().catch(() => {}); });
  p.on('download', (download) => { pending.push('The page offered a download; this window does not keep downloads.'); download.cancel().catch(() => {}); });
}

async function setCursor(x, y, clicked = false) {
  if (!showCursor) return;
  await page.evaluate(({ x, y, clicked }) => {
    if (typeof window.__playtestSetCursor === 'function') window.__playtestSetCursor(x, y, clicked);
  }, { x, y, clicked }).catch(() => {});
}

/** Wait until two pictures in a row are the same, or the limit passes. Says whether the page came to rest. */
async function rest(limitMs = 4000) {
  const until = Date.now() + limitMs;
  let previous = null;
  await page.waitForTimeout(120);
  while (Date.now() < until) {
    const shot = await page.screenshot({ type: 'png' }).catch(() => null);
    if (shot && previous && shot.equals(previous)) return { settled: true, shot };
    previous = shot;
    await page.waitForTimeout(200);
  }
  return { settled: false, shot: previous ?? await page.screenshot({ type: 'png' }) };
}

/** The harness reads the clipboard for the judge; the tester learns of it only as a person would, from the page. */
async function readClipboard(n) {
  const text = await page.evaluate(() => navigator.clipboard.readText().catch(() => null)).catch(() => null);
  if (typeof text === 'string' && text !== lastClipboard) {
    lastClipboard = text;
    clipboardLog.write(JSON.stringify({ afterAction: n, at: new Date().toISOString(), text }) + '\n');
  }
}

/**
 * Stitch 4 transition frames (before, mid-1, mid-2, settled) into one labelled 2x2 contact-sheet PNG via an isolated
 * helper page — keeping the Explorer page untouched and leaking zero DOM to the playtester.
 */
async function stitchFourFrameStrip(frames, heading) {
  const tileWidth = Math.min(720, Math.round(viewport.width * 0.5));
  const tileHeight = Math.round(tileWidth * (viewport.height / viewport.width));
  const sheetWidth = tileWidth * 2 + 36;
  const helperContext = await browser.newContext({ viewport: { width: sheetWidth, height: tileHeight * 2 + 120 }, deviceScaleFactor: 1 });
  try {
    const helper = await helperContext.newPage();
    const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
    const cells = frames.map((f, i) => `
      <figure>
        <figcaption>${esc(f.label)}</figcaption>
        <img data-idx="${i}" width="${tileWidth}" height="${tileHeight}" />
      </figure>
    `).join('');
    await helper.setContent(`<!doctype html><meta charset="utf-8"><style>
      body { margin: 0; padding: 12px; background: #14161a; color: #ececf0; font: 13px/1.3 system-ui, sans-serif; width: ${sheetWidth - 24}px; }
      h1 { margin: 0 0 10px; font-size: 14px; font-weight: 600; color: #ffd84a; }
      .grid { display: grid; grid-template-columns: repeat(2, ${tileWidth}px); gap: 12px; }
      figure { margin: 0; }
      figcaption { font: 600 12px/1.2 ui-monospace, monospace; color: #9cd4ff; margin-bottom: 4px; }
      img { display: block; outline: 1px solid #3c404a; background: #000; }
    </style><h1>${esc(heading)}</h1><div class="grid">${cells}</div>`);
    const sources = frames.map((f) => `data:${f.mime};base64,${f.data}`);
    await helper.evaluate(async (srcs) => {
      const imgs = [...document.querySelectorAll('img[data-idx]')];
      imgs.forEach((img, idx) => { img.src = srcs[idx]; });
      await Promise.all(imgs.map((img) => img.decode().catch(() => {})));
    }, sources);
    return await helper.locator('body').screenshot({ type: 'png' });
  } finally {
    await helperContext.close();
  }
}

const point = { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' } }, required: ['x', 'y'] };
const modifiers = { type: 'array', items: { type: 'string', enum: ['Shift', 'Control', 'Alt', 'Meta'] }, description: 'Keys held during the action.' };
const tools = [
  { name: 'look', description: `See the browser window: a picture of the page (${viewport.width} by ${viewport.height} pixels, x to the right and y down from the top left), with the address and the tab's title.`,
    inputSchema: { type: 'object', properties: {} } },
  { name: 'point', description: 'Move the mouse pointer to x, y and leave it there, as when hovering.', inputSchema: point },
  { name: 'click', description: 'Click at x, y.',
    inputSchema: { type: 'object', properties: { ...point.properties, button: { type: 'string', enum: ['left', 'right', 'middle'] },
      count: { type: 'integer', minimum: 1, maximum: 3, description: '2 for a double click.' }, modifiers }, required: ['x', 'y'] } },
  { name: 'drag', description: 'Press a mouse button at x1, y1, move to x2, y2 and release.',
    inputSchema: { type: 'object', properties: { x1: { type: 'number' }, y1: { type: 'number' }, x2: { type: 'number' }, y2: { type: 'number' },
      button: { type: 'string', enum: ['left', 'right', 'middle'] }, modifiers }, required: ['x1', 'y1', 'x2', 'y2'] } },
  { name: 'scroll', description: 'Turn the mouse wheel with the pointer at x, y. Positive dy scrolls down, positive dx right; 100 is about one notch.',
    inputSchema: { type: 'object', properties: { ...point.properties, dx: { type: 'number' }, dy: { type: 'number' }, modifiers }, required: ['x', 'y'] } },
  { name: 'type', description: 'Type text on the keyboard, into whatever has focus.',
    inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } },
  { name: 'press', description: 'Press a key or a combination, for example Enter, Escape, Tab, Shift+Tab, ArrowDown, Backspace, Control+a.',
    inputSchema: { type: 'object', properties: { key: { type: 'string' } }, required: ['key'] } }
];
for (const tool of tools.slice(1)) {
  tool.description += afterEach ? ' Answers with a picture of the window, taken once the page has come to rest.' : ' Answers without a picture; look to see the result.';
}
if (motionTools) {
  tools.push({
    name: 'zoom_strip',
    description: 'Perform a zoom wheel step or click a transition control (such as +, -, Fit, Reset, Structure) at x, y while capturing a 4-frame before / mid-1 / mid-2 / settled 2x2 contact sheet so you can compare adjacent sizes and spot mid-transition glitches (vanished titles, clipped rings, detached wires, freezes). Always answers with the 2x2 contact sheet.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['wheel', 'click'], description: 'wheel (default) turns the mouse wheel by dy; click presses the control at x, y.' },
        x: { type: 'number' },
        y: { type: 'number' },
        dy: { type: 'number', description: 'Mouse wheel deltaY for action=wheel (positive zooms out, negative zooms in; default 120).' },
        notches: { type: 'integer', minimum: 1, maximum: 8, description: 'Number of wheel notches for action=wheel (default 1).' },
        label: { type: 'string', description: 'Optional short caption for this transition.' }
      },
      required: ['x', 'y']
    }
  });
}

async function hold(keys, action) {
  for (const key of keys ?? []) await page.keyboard.down(key);
  try { await action(); } finally { for (const key of [...(keys ?? [])].reverse()) await page.keyboard.up(key); }
}

const act = {
  look: async () => {},
  point: async ({ x, y }) => { await page.mouse.move(x, y, { steps: 4 }); await setCursor(x, y, false); },
  click: async ({ x, y, button = 'left', count = 1, modifiers: keys }) => hold(keys, async () => {
    await setCursor(x, y, true);
    await page.mouse.click(x, y, { button, clickCount: count, delay: 40 });
  }),
  drag: async ({ x1, y1, x2, y2, button = 'left', modifiers: keys }) => hold(keys, async () => {
    await page.mouse.move(x1, y1, { steps: 3 });
    await setCursor(x1, y1, true);
    await page.mouse.down({ button });
    await page.mouse.move(x2, y2, { steps: 16 });
    await setCursor(x2, y2, false);
    await page.mouse.up({ button });
  }),
  scroll: async ({ x, y, dx = 0, dy = 0, modifiers: keys }) => hold(keys, async () => {
    await page.mouse.move(x, y, { steps: 2 });
    await setCursor(x, y, false);
    await page.mouse.wheel(dx, dy);
  }),
  type: async ({ text }) => page.keyboard.type(String(text), { delay: 25 }),
  press: async ({ key }) => page.keyboard.press(String(key))
};

async function runZoomStrip(n, input) {
  const action = input.action === 'click' ? 'click' : 'wheel';
  const x = Number(input.x), y = Number(input.y);
  const dy = Number.isFinite(input.dy) ? Number(input.dy) : 120;
  const notches = Math.max(1, Math.min(8, Math.round(Number(input.notches) || 1)));
  pointer = { x, y };
  await page.mouse.move(x, y, { steps: 2 });
  await setCursor(x, y, action === 'click');

  const beforePng = await page.screenshot({ type: 'png' });
  const taskIndexBefore = await page.evaluate(() => (window.__playtestTasks ? window.__playtestTasks.length : 0)).catch(() => 0);

  const captured = [];
  let prevB64 = '';
  const actStartWall = Date.now();
  const onFrame = ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    if (data === prevB64) return;
    prevB64 = data;
    const tsMs = metadata?.timestamp ? metadata.timestamp * 1000 : Date.now();
    captured.push({ data, tsMs });
  };
  cdp.on('Page.screencastFrame', onFrame);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 });
  let settled = false;
  let settledPng = beforePng;
  let failure = null;
  try {
    if (action === 'click') {
      await page.mouse.click(x, y, { delay: 40 });
    } else {
      for (let i = 0; i < notches; i++) {
        await page.mouse.wheel(0, dy);
        if (i + 1 < notches) await page.waitForTimeout(60);
      }
    }
    const r = await rest(3500);
    settled = r.settled;
    settledPng = r.shot;
  } catch (error) {
    failure = String(error?.message ?? error).split('\n')[0];
  } finally {
    cdp.off('Page.screencastFrame', onFrame);
    await cdp.send('Page.stopScreencast').catch(() => {});
  }
  const elapsedTotal = Date.now() - actStartWall;
  const maxLongTaskMs = await page.evaluate((fromIdx) => {
    const list = (window.__playtestTasks || []).slice(fromIdx);
    return list.reduce((most, [, dur]) => Math.max(most, Math.round(dur)), 0);
  }, taskIndexBefore).catch(() => 0);

  // Pick 2 informative intermediate frames (~30% and ~70% through distinct screencast captures).
  const firstTs = captured[0]?.tsMs ?? actStartWall;
  const mid1 = captured.length >= 3 ? captured[Math.max(1, Math.floor(captured.length * 0.3))] : captured[0] ?? null;
  const mid2 = captured.length >= 4 ? captured[Math.max(2, Math.floor(captured.length * 0.7))] : captured[captured.length - 1] ?? null;
  const relMs = (f) => (f ? Math.max(0, Math.round(f.tsMs - firstTs)) : 0);

  const four = [
    { label: '1 · Before (0 ms)', mime: 'image/png', data: beforePng.toString('base64') },
    { label: mid1 ? `2 · Mid 1 (+${relMs(mid1)} ms)` : '2 · Mid 1 (same as before)', mime: mid1 ? 'image/jpeg' : 'image/png', data: mid1 ? mid1.data : beforePng.toString('base64') },
    { label: mid2 ? `3 · Mid 2 (+${relMs(mid2)} ms)` : '3 · Mid 2 (same as settled)', mime: mid2 ? 'image/jpeg' : 'image/png', data: mid2 ? mid2.data : settledPng.toString('base64') },
    { label: `4 · Settled (+${elapsedTotal} ms${settled ? '' : ', still moving'})`, mime: 'image/png', data: settledPng.toString('base64') }
  ];
  const labelText = input.label ? `${input.label} — ` : '';
  const heading = `${labelText}${action === 'click' ? `click (${x}, ${y})` : `wheel dy=${dy} x${notches} at (${x}, ${y})`} · ${captured.length} distinct mid-frames${maxLongTaskMs > 200 ? ` · UI paused ${maxLongTaskMs} ms` : ''}`;
  const stripPng = await stitchFourFrameStrip(four, heading);

  const file = `shots/${String(n).padStart(3, '0')}-zoom_strip.png`;
  fs.writeFileSync(path.join(recordDir, file), stripPng);
  lastShot = { data: settledPng, file };

  const address = page.url();
  const title = await page.title().catch(() => '');
  await readClipboard(n);
  const notes = pending.splice(0);
  actionsLog.write(JSON.stringify({
    n, at: new Date().toISOString(), elapsedMs: Date.now() - began, tool: 'zoom_strip', args: input, settled,
    address, title, shot: file, screencastFrames: captured.length, maxLongTaskMs, notes, failure, blocked: blocked.splice(0)
  }) + '\n');

  const lines = [];
  if (failure) lines.push(`That did not work: ${failure}`);
  lines.push(...notes);
  lines.push(`Transition: ${heading}`);
  if (maxLongTaskMs > 200) lines.push(`Notice: the page froze for ${maxLongTaskMs} ms during this transition.`);
  lines.push(`Address: ${address}`, `Title: ${title}`, `Pointer: ${x}, ${y}`);
  if (!settled) lines.push('The page was still moving when the final frame was taken.');
  return {
    content: [
      { type: 'text', text: lines.join('\n') },
      { type: 'image', data: stripPng.toString('base64'), mimeType: 'image/png' }
    ]
  };
}

async function call(name, input) {
  if (name === 'zoom_strip' && motionTools) {
    const n = ++actionCount;
    if (n > maxActions) {
      actionsLog.write(JSON.stringify({ n, at: new Date().toISOString(), tool: name, args: input, refused: 'action limit' }) + '\n');
      return { content: [{ type: 'text', text: 'Your time with the window is over. Give your answer now from what you have seen.' }] };
    }
    return runZoomStrip(n, input ?? {});
  }
  if (!act[name]) return { isError: true, content: [{ type: 'text', text: `No such control: ${name}` }] };
  const n = ++actionCount;
  const at = new Date();
  if (n > maxActions) {
    actionsLog.write(JSON.stringify({ n, at: at.toISOString(), tool: name, args: input, refused: 'action limit' }) + '\n');
    return { content: [{ type: 'text', text: 'Your time with the window is over. Give your answer now from what you have seen.' }] };
  }
  let failure = null;
  try { await act[name](input ?? {}); } catch (error) { failure = String(error?.message ?? error).split('\n')[0]; }
  if (!failure && input) {
    if (Number.isFinite(input.x) && Number.isFinite(input.y)) pointer = { x: input.x, y: input.y };
    if (Number.isFinite(input.x2) && Number.isFinite(input.y2)) pointer = { x: input.x2, y: input.y2 };
  }
  const { settled, shot } = await rest(name === 'look' ? 1500 : 4000);
  const address = page.url();
  const title = await page.title().catch(() => '');
  await readClipboard(n);
  // A picture the same as the last one written is named, not written again (a look after an action is usually one).
  let file = lastShot.file;
  if (!lastShot.data || !shot.equals(lastShot.data)) {
    file = `shots/${String(n).padStart(3, '0')}-${name}.png`;
    fs.writeFileSync(path.join(recordDir, file), shot);
    lastShot = { data: shot, file };
  }
  const notes = pending.splice(0);
  actionsLog.write(JSON.stringify({ n, at: at.toISOString(), elapsedMs: Date.now() - began, tool: name, args: input ?? {}, settled,
    address, title, shot: file, notes, failure, blocked: blocked.splice(0) }) + '\n');
  const lines = [];
  if (failure) lines.push(`That did not work: ${failure}`);
  lines.push(...notes);
  const showPicture = name === 'look' || afterEach;
  if (showPicture) {
    lines.push(`Address: ${address}`, `Title: ${title}`, pointer ? `Pointer: ${pointer.x}, ${pointer.y}` : 'Pointer: not yet over the page');
    if (!settled) lines.push('The page was still moving when this picture was taken.');
  } else if (!failure) lines.push('Done.');
  const content = [{ type: 'text', text: lines.join('\n') }];
  if (showPicture) content.push({ type: 'image', data: shot.toString('base64'), mimeType: 'image/png' });
  return { content };
}

// JSON-RPC 2.0 over stdio, one message a line: the small part of MCP a client needs for tools.
const send = (message) => process.stdout.write(JSON.stringify(message) + '\n');
const ready = open().catch((error) => { console.error('could not open the page:', error); process.exit(1); });
let queue = Promise.resolve();
readline.createInterface({ input: process.stdin }).on('line', (line) => {
  let message;
  try { message = JSON.parse(line); } catch { return; }
  queue = queue.then(() => handle(message)).catch((error) => console.error(error));
}).on('close', async () => { await queue; await browser?.close().catch(() => {}); actionsLog.end(); clipboardLog.end(); process.exit(0); });

async function handle({ id, method, params }) {
  if (id === undefined) return; // notifications need no answer
  if (method === 'initialize') {
    return send({ jsonrpc: '2.0', id, result: { protocolVersion: params?.protocolVersion ?? '2025-06-18',
      capabilities: { tools: {} }, serverInfo: { name: 'window', version: '1.1.0' } } });
  }
  if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
  if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools } });
  if (method === 'tools/call') {
    await ready;
    return send({ jsonrpc: '2.0', id, result: await call(params?.name, params?.arguments) });
  }
  send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
}
