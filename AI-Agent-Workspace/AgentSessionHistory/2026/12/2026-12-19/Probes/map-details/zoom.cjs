// Run through the single browser lane with Node --import tsx. Source and compared bundles belong to this checkout.
const { chromium } = require(process.cwd() + '/node_modules/playwright'), fs = require('fs'), { spawn } = require('child_process');
const { linkCode } = require(process.cwd() + '/tests/e2e/link-state.ts');
const { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } = require(process.cwd() + '/packages/explorer/src/client/persistence/local-storage.ts');
const [before, after, dir] = process.argv.slice(2);
if (!before || !after || !dir)
    throw new Error('Give baseline Explorer directory, changed Explorer directory and an empty results directory.');
const artifacts = [before, after];
fs.mkdirSync(dir, { recursive: true });
const servers = artifacts.map((root, i) => spawn('node_modules/.bin/http-server', [root, '-a', '127.0.0.1', '-p', String(19951 + i), '-c-1', '-s']));
const link = (i, sub = '') => 'http://127.0.0.1:' + (19951 + i) + '/?s=' + encodeURIComponent(linkCode({ start: 'cards', cards: 'structure', held: ['packages/explorer/src/client/' + sub], display: { code: true, tests: !!sub, docs: true, assets: true, unsupported: true } }));
const round = n => Math.round(n * 100) / 100;
const viewport = { width: 1366, height: 768 };
(async () => {
    let browser;
    try {
        browser = await chromium.launch();
        const samples = [];
        const settle = async (page) => { await page.locator(".node-card").first().waitFor({ timeout: 14000 }); await page.waitForTimeout(800); await page.getByRole('button', { name: 'Fit current scope', exact: true }).click(); await page.waitForTimeout(940); };
        const audit = async (p, scenario) => p.evaluate(scenario => { const r = e => e.getBoundingClientRect(), visible = e => e.checkVisibility({ visibilityProperty: true }) && !e.hidden, view = document.querySelector('#map-viewport'); const names = [...document.querySelectorAll('.local-schematic-name')].filter(visible), all = [...document.querySelectorAll('.node-card,.local-directory-closed')]; return { scenario, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, k: new DOMMatrix(getComputedStyle(view).transform).a, cards: all.filter(e => e.matches('.node-card')).length, folders: all.filter(e => e.matches('.local-directory-closed')).length, names: names.length, spill: names.filter(e => { const b = r(e), p = r(e.parentElement); return b.left < p.left || b.right > p.right || b.top < p.top || b.bottom > p.bottom; }).length, captionOverlap: names.filter(e => { const a = r(e); return names.some(f => { const b = r(f); return e !== f && b.top < a.bottom && b.bottom > a.top && b.right > a.left && b.left < a.right; }); }).length, lit: names.filter(n => n.parentElement.matches('.flow-lit')).map(e => e.dataset.name.replaceAll('\u200b', '')), held: document.querySelector('.hop-focused')?.dataset.id, wires: document.querySelectorAll('.structure-hover-wire').length, palette: document.documentElement.dataset.ground }; }, scenario);
        for (const i of [0, 1, 1, 0]) {
            const p = await browser.newPage({ viewport });
            const cdp = await p.context().newCDPSession(p);
            await cdp.send('Performance.enable');
            const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.filter(m => ['LayoutCount', 'LayoutDuration', 'ScriptDuration', 'TaskDuration', 'RecalcStyleDuration'].includes(m.name)).map(m => [m.name, m.value]));
            await p.waitForTimeout(400);
            await p.goto(link(i, 'views/localView/'));
            await settle(p);
            await p.mouse.move(122, 85);
            await p.waitForTimeout(400);
            const area = await audit(p, i === 0 ? 'before' : 'after');
            await p.evaluate(() => { const ds = []; let prev; window.ds = ds; const loop = t => { if (prev)
                ds.push(Math.round(t - prev)); prev = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
            const start = await read();
            for (const d of [-90, -90, -90, -90, -90, 90, 90, 90, 90, 90]) {
                await p.mouse.wheel(0, d);
                await p.waitForTimeout(73);
            }
            await p.waitForTimeout(410);
            const end = await read(), frames = await p.evaluate(() => window.ds);
            const result = { ...area, ms: Object.fromEntries(Object.keys(start).map(k => [k, round((end[k] - start[k]) * (k.endsWith('Count') ? 1 : 1000))])), frames: frames.length, maxFrameGap: Math.max(...frames), over50ms: frames.filter(n => n > 50).length };
            console.log(result);
            samples.push(result);
            await p.close();
        }
        await browser.close();
        fs.writeFileSync(dir + '/timing.json', JSON.stringify(samples, null, 2));
        const ext = require('node:path').resolve(dir, 'zoom-ext');
        fs.mkdirSync(ext, { recursive: true });
        fs.writeFileSync(ext + '/manifest.json', JSON.stringify({ manifest_version: 3, name: 'Local test of Chromium browser zoom', version: '1.0', background: { service_worker: 'zoom.js' } }));
        fs.writeFileSync(ext + '/zoom.js', 'chrome.runtime.onInstalled.addListener(() => {});');
        browser = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', viewport, args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext] });
        const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent("serviceworker", { timeout: 12000 });
        const p = browser.pages()[0] || await browser.newPage();
        await p.addInitScript(([key, version]) => localStorage.setItem(key, JSON.stringify({ version, tuning: { appearance: { palette: "paper" } } })), [PERSISTED_UI_KEY, PERSISTED_UI_VERSION]);
        await p.goto(link(1));
        await settle(p);
        const enlarged = [];
        for (const z of [1, 1.25, 1.5]) {
            console.log('browser zoom', await worker.evaluate(async (z) => { const [t] = await chrome.tabs.query({ active: true }); await chrome.tabs.setZoom(t.id, z); return chrome.tabs.getZoom(t.id); }, z));
            await p.waitForTimeout(480);
            await settle(p);
            const card = p.locator('.node-card[data-id="packages/explorer/src/client/palette.ts"]');
            const box = await card.boundingBox();
            const x = box.x + box.width * .35, y = box.y + 10;
            console.log('next click', x, y);
            await p.mouse.move(x, y);
            await p.waitForTimeout(340);
            await p.mouse.click(x, y);
            await p.mouse.move(12, 121);
            await p.waitForTimeout(620);
            await p.screenshot({ path: dir + '/browser-' + z + '.png' });
            const a = await audit(p, 'browser ' + z);
            console.log(a);
            enlarged.push(a);
            await p.mouse.click(x, y);
            await p.mouse.move(12, 121);
            await p.waitForTimeout(200);
        }
        fs.writeFileSync(dir + '/browser.json', JSON.stringify(enlarged, null, 2));
    }
    finally {
        await browser?.close();
        for (const server of servers)
            server.kill();
    }
})().catch(e => { console.error(e); process.exit(1); });
