// Measure mouse presses and list scrolling on the served Dec 18 trial in fresh Chromium contexts.
// From repo root: node scripts/browser-lane.mjs --label press -- node <this file> <trial URL>
const { chromium } = require(process.cwd() + "/node_modules/playwright");

async function trial(browser, url, control) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  if (control) {
    await page.route("**/closed-folder-trial.js", async route => {
      const response = await route.fetch();
      // Discard the trial's own synchronous writes, leaving the observer intact between frames.
      const body = (await response.text())
        .replace("const obs = new MutationObserver", "const obs = window.trialObserver = new MutationObserver")
        .replace("      render();\n    });", "      render();\n      window.trialObserver?.takeRecords();\n    });");
      if (!body.includes("takeRecords()")) throw new Error("Unexpected trial version");
      await route.fulfill({ response, body });
    });
  }
  await page.addInitScript(blockListWheel => {
    if (blockListWheel) addEventListener("wheel", e => {
      if (e.target.closest(".cft-popover-list")) e.stopImmediatePropagation();
    }, { capture: true, passive: true });
    addEventListener("pointerdown", e => { window.press = { button:e.target.closest("button"), clicked:false }; }, true);
    addEventListener("pointerup", e => { window.press.detached = !window.press.button?.isConnected; }, true);
    addEventListener("click", e => { if(e.isTrusted && window.press?.button) window.press.clicked = window.press.button === e.target.closest("button"); }, true);
  }, control === 2);
  async function reset() {
    await page.mouse.move(0, 0);
    await page.goto(url);
    await page.waitForSelector(".cft-wall-pill", { state: "attached" });
    await page.waitForTimeout(1800);
  }
  await reset();
  const result = { control:["as served","discard own writes","discard own writes and keep wheel in list"][control] };
  result.replacementsIn30Frames = await page.evaluate(async () => {
    let count = 0;
    for (let i = 0; i < 30; i++) {
      const button = document.querySelector(".cft-wall-pill");
      await new Promise(requestAnimationFrame);
      if (!button.isConnected) count++;
    }
    return count;
  });
  const center = (selector, label) => page.evaluate(([css,text]) => {
    const item = [...document.querySelectorAll(css)].find(b => b.textContent.includes(text));
    if(!item) throw new Error("missing "+text);
    const r = item.getBoundingClientRect();
    return [Math.round(r.x+r.width/2), Math.round(r.y+r.height/2)];
  }, [selector,label]);
  const click = async (at, delay) => {
    await page.mouse.click(...at, { delay });
    await page.waitForTimeout(120);
    return page.evaluate(() => {
      const {detached,clicked} = window.press;
      if(!window.press.button) throw new Error("missed button");
      return {detached, clicked, popover:!!document.querySelector(".cft-popover")};
    });
  };
  const at = await center(".cft-wall-pill", "12 files");
  result.A = { at, trials:[] };
  for (const ms of [50,80,100,130,200]) {
    result.A.trials.push({ms,...await click(at, ms)});
    if (result.A.trials.at(-1).popover) {
      await page.evaluate(() => window.__closedFolderTrial.openPopover(null));
      await page.waitForTimeout(100);
    }
  }
  await page.evaluate(() => window.__closedFolderTrial.openPopover("packages/explorer/src/client/views"));
  const point = await center(".cft-popover-list", "forceGraph");
  await page.mouse.move(...point);
  await page.waitForTimeout(200);
  const zoom = () => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")).transform).a);
  const before = await zoom();
  await page.evaluate(() => { window.list = document.querySelector(".cft-popover-list"); });
  await page.mouse.wheel(0, 180);
  await page.waitForTimeout(500);
  result.wheel180 = { point, zoom:[before, await zoom()], ...await page.evaluate(() => {
    const el = document.querySelector(".cft-popover-list");
    return { at:el?.scrollTop, max:el?.scrollHeight-el?.clientHeight, sameList:el===window.list };
  })};
  if (control !== 2) {
    for (const [mode, selector] of [["B",".cft-tab-row"],["C",".cft-mini-card"],["D",".cft-chip"]]) {
      await page.evaluate(()=>{ localStorage.clear(); sessionStorage.clear(); });
      await reset();
      await page.evaluate(m => window.__closedFolderTrial.setMode(m), mode);
      await page.waitForTimeout(250);
      const at = await center(selector,"local-storage.ts");
      const pointed = await page.evaluate(([x,y]) => document.elementFromPoint(x,y)?.closest("button")?.textContent,[...at]);
      if(!pointed?.includes("local-storage.ts")) throw new Error("pointed at "+pointed+" in "+mode+" at "+at);
      const press = await click(at,100);
      await page.waitForTimeout(850);
      const folder = await page.evaluate(() => document.querySelector("#frame-crumbs").textContent.trim().endsWith("persistence")?"persistence":"client");
      result[mode] = { at, ms:100, ...press, folder };
    }
  }
  await page.context().close();
  return result;
}

(async () => {
  const b = await chromium.launch();
  try {
    console.log(JSON.stringify({chromium:b.version(), viewport:"1366x768"}));
    for (const n of [0,1,2]) console.log(JSON.stringify(await trial(b, process.argv[2], n)));
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
