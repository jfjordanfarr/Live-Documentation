/** Capture Chromium script samples through the real wheel gesture on the motion sheet's three-file link. */
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require(path.resolve("node_modules/playwright"));
const { browserLaunchOptions } = require(path.resolve("tests/e2e/browser-launch.ts"));
const { openPage, serve, addressOf, prepare, mapStill } = require(path.resolve("scripts/motion-sheet/browser.ts"));
const { SCENARIOS } = require(path.resolve("scripts/motion-sheet/scenarios.ts"));
const {captureReal} = require(path.resolve("scripts/motion-sheet/real-clock.ts"));
const [out,...roots] = process.argv.slice(2);
const wheel = SCENARIOS.find(s => s.name === "zoom-wheel-sweep");
const fit = SCENARIOS.find(s => s.name === "fit-and-reset");
const options = { search: false, cpuThrottle: 1 };
fs.mkdirSync(out, {recursive:true});
async function run() {
 const browser = await chromium.launch(browserLaunchOptions());
 try {
  for (const root of roots) {
   const name = path.basename(root);
   const site = await serve(path.resolve(root));
   try {
    const {page,context,cdp} = await openPage(browser,site.origin,wheel,options);
    await page.goto(addressOf(site.origin,wheel));
    await mapStill(page); await prepare(page,wheel.prepare);
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.start");
    const point = await page.evaluate(id=>{
      const v=document.querySelector("#view-map").getBoundingClientRect();
      const r=document.querySelector('.node-card[data-id="'+id+'"]').getBoundingClientRect();
      const x=r.left+r.width/2, y=r.top+r.height/2;
      return x>v.left+40 && x<v.right-40 && y>v.top+80 && y<v.bottom-80 ?
        [Math.round(x),Math.round(y)] : [Math.round(v.left+v.width/2), Math.round(v.top+v.height/2)];
    },wheel.act.card);
    console.log(name,point);
    await page.mouse.move(...point);
    await page.evaluate(()=>{
      const start=performance.now(), tasks=[], frames=[], deltas=[];
      window.observed={tasks,frames,deltas};
      const view=document.querySelector("#map-viewport");
      const observer=new PerformanceObserver(list=>{
        for(const t of list.getEntries()) if(t.startTime>=start) tasks.push([Math.round(t.startTime-start),Math.round(t.duration)]);
      });
      observer.observe({type:"longtask"});
      document.addEventListener("wheel",e=>deltas.push([Math.round(performance.now()-start),e.deltaY,e.defaultPrevented]),{passive:true});
      function tick() {
        const k=+new DOMMatrix(getComputedStyle(view).transform).a.toFixed(6);
        frames.push([Math.round(performance.now()-start),k]);
        requestAnimationFrame(tick);
      }
      tick();
    });
    for (const leg of wheel.act.steps){
      for(let i=0;i<leg.count;i++){
        await page.mouse.wheel(0,leg.deltaY);
        await page.waitForTimeout(leg.intervalMs);
      }
      await page.waitForTimeout(450);
      const stage=leg.deltaY>0?'far':'near';
      await page.screenshot({path:path.join(out,name+'-'+stage+'.png')});
      const labels=await page.evaluate(()=>[...document.querySelectorAll('[data-pin-pill],.local-directory-label')].filter(e=>e.checkVisibility({visibilityProperty:true})).map(e=>{
        const r=e.getBoundingClientRect();return [e.innerText.trim(),...[r.left,r.top,r.width,r.height].map(x=>+x.toFixed(1))];
      }));
      fs.writeFileSync(path.join(out,name+'-'+stage+'.json'),JSON.stringify(labels,null,1));
    }
    const observed=await page.evaluate(()=>window.observed);
    const {profile}=await cdp.send("Profiler.stop");
    const byName={};
    for (const node of profile.nodes) {
      const name=node.callFrame.functionName||'(anonymous)';
      byName[name]=(byName[name]||0)+(node.hitCount||0);
    }
    const top=Object.entries(byName).sort((a,b)=>b[1]-a[1]).slice(0,18);
    const {tasks,frames,deltas}=observed;
    const metrics={samples:profile.samples.length,top,
      longTaskCount:tasks.filter(t=>t[1]>200).length,worstMs:Math.max(0,...tasks.map(t=>t[1])),
      maxRafMs:Math.max(...frames.slice(1).map((f,i)=>f[0]-frames[i][0])),
      elapsedMs:frames.at(-1)[0], lowestK:Math.min(...frames.map(f=>f[1])), lastK:frames.at(-1)[1], events:deltas.length};
    console.log(name,metrics);
    fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({...metrics,...observed},null,1));
    await context.close();
    if(name==='patched' || name==='explorer'){
      for(const scenario of [fit,wheel]){
        const result=await captureReal(browser,site.origin,name,scenario,{...options,capMs:2500,work:path.join(out,'raw')});
        console.log(name,scenario.name,result.oracles.summaryLine);
        fs.writeFileSync(path.join(out,name+'-'+scenario.name+'.json'),JSON.stringify({oracles:result.oracles,tasks:result.tasks,pictures:result.pictures.map(p=>[p.at,p.same]),frames:result.frames.map(f=>[f.ran,f.cameraScale,f.camera])},null,1));
      }
    }
   } finally { site.stop(); }
  }
 } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1});
