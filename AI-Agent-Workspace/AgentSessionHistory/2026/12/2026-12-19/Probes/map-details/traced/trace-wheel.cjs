/** Locate the cost of crossing the zoom boundary on the motion sheet's three-pin view. */
const fs = require("node:fs"), path = require("node:path");
const { chromium } = require(path.resolve("node_modules/playwright"));
const { browserLaunchOptions } = require(path.resolve("tests/e2e/browser-launch.ts"));
const { openPage,serve,addressOf,prepare,mapStill } = require(path.resolve("scripts/motion-sheet/browser.ts"));
const { SCENARIOS } = require(path.resolve("scripts/motion-sheet/scenarios.ts"));
const [out,...roots] = process.argv.slice(2);
const wheel = SCENARIOS.find(s => s.name==="zoom-wheel-sweep");
const options={search:false,cpuThrottle:1};
fs.mkdirSync(out,{recursive:true});
async function run() {
 const browser=await chromium.launch(browserLaunchOptions());
 try {
  for(const root of roots){
   const name=path.basename(root), site=await serve(path.resolve(root));
   try{
    const {page,context,cdp}=await openPage(browser,site.origin,wheel,options);
    await page.goto(addressOf(site.origin,wheel)); await mapStill(page); await prepare(page,wheel.prepare);
    const point = await page.evaluate(id=>{
      const v=document.querySelector("#view-map").getBoundingClientRect();
      const r=document.querySelector('.node-card[data-id="'+id+'"]').getBoundingClientRect();
      const x=r.left+r.width/2, y=r.top+r.height/2;
      return x>v.left+40 && x<v.right-40 && y>v.top+80 && y<v.bottom-80 ?
        [Math.round(x),Math.round(y)] : [Math.round(v.left+v.width/2), Math.round(v.top+v.height/2)];
    },wheel.act.card);
    await page.mouse.move(...point); await page.waitForTimeout(310);
    const events=[];
    cdp.on("Tracing.dataCollected",({value})=>events.push(...value.filter(e=>e.dur||e.name.startsWith('ld.'))));
    await cdp.send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline',transferMode:'ReportEvents'});
    const count=await page.evaluate(()=>{
      const view=document.querySelector("#map-viewport");
      new MutationObserver(()=>performance.mark("ld."+(view.dataset.cardLod||"read"))).observe(view,{attributes:true,attributeFilter:["data-card-lod"]});
      performance.mark("ld.begin");
      return [view.querySelectorAll(".node-card").length,view.querySelectorAll("*").length];
    });
    for(const leg of wheel.act.steps){
     for(let i=0;i<leg.count;i++){
      await page.mouse.wheel(0,leg.deltaY);
      await page.waitForTimeout(leg.intervalMs);
     }
     await page.waitForTimeout(400);
     const stage=leg.deltaY>0?"far":"near";
     const dims=await page.evaluate(()=>{
       const v=document.querySelector("#map-viewport");
       const cards=[...document.querySelectorAll(".node-card")];
       const p=cards.flatMap(c=>[...c.querySelectorAll("*")]).filter(e=>getComputedStyle(e).pointerEvents!=="none").length;
       const a=cards.map(e=>{const b=e.getBoundingClientRect();return [e.dataset.id,...[b.left,b.top,b.width,b.height].map(v=>+v.toFixed(2))]});
       return {pointer:p,mode:v.dataset.cardLod,cards:a};
     });
     console.log(name,stage,dims.pointer,dims.mode);
     fs.writeFileSync(path.join(out,name+"-"+stage+".json"),JSON.stringify(dims));
     await page.screenshot({path:path.join(out,name+"-"+stage+".png")});
    }
    const done=new Promise(r=>cdp.once("Tracing.tracingComplete",r));
    await cdp.send('Tracing.end');await done;
    const base=events.find(e=>e.name==="ld.begin");
    const main=events.filter(e=>e.tid===base.tid&&e.pid===base.pid).sort((a,b)=>a.ts-b.ts);
    const marks=main.filter(e=>e.name.startsWith("ld."));
    const times=main.filter(e=>e.name==="RunTask"&&e.dur>30000).map(e=>{
     const row={at:Math.round((e.ts-base.ts)/1000),duration:Math.round(e.dur/1000)};
     const end=e.ts+e.dur;
     for(const f of main){
      if(f.ts<e.ts||f===e)continue;
      if(f.ts>=end)break;
      if(f.name.startsWith("ld."))row[f.name]=true;
      if(!['UpdateLayoutTree','Layout','Paint','PrePaint','FunctionCall','Layerize','Commit','V8.GC_SCAVENGER'].includes(f.name))continue;
      row[f.name]=Math.round(((row[f.name]||0)+f.dur/1000)*10)/10;
      if(f.name==='UpdateLayoutTree') row.elements=(row.elements||0)+(f.args?.elementCount||0);
     }
     return row;
    });
    const evidence={count,point,marks:marks.map(x=>[x.name,Math.round((x.ts-base.ts)/1000)]),times};
    console.log(name,count,evidence.marks);
    console.table(times.filter(x=>x.duration>=100||x['ld.schematic']||x['ld.read']));
    fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(evidence,null,1));
    await context.close();
   }finally{site.stop()}
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
