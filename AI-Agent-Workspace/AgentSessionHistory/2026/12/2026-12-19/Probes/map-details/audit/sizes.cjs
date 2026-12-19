/** Compare card names on the same closing link. Keep one context per site. */
const fs=require('fs'),path=require('path');
const {chromium}=require(path.resolve('node_modules/playwright'));
const {browserLaunchOptions}=require(path.resolve('tests/e2e/browser-launch.ts'));
const {openPage,serve,addressOf,mapStill,prepare,readFrameTelemetry}=require(path.resolve('scripts/motion-sheet/browser.ts'));
const {SCENARIOS}=require(path.resolve('scripts/motion-sheet/scenarios.ts'));
const [out,...roots]=process.argv.slice(2), opts={cpuThrottle:1,search:false};
fs.mkdirSync(out,{recursive:true});
const f=SCENARIOS.find(s=>s.name==='fit-and-reset');
async function run(){
 const browser=await chromium.launch(browserLaunchOptions());
 try{
 for(const root of roots){
  const name=path.basename(root);
  const site=await serve(root);
  try{
   const {page,context}=await openPage(browser,site.origin,f,opts);
   await page.goto(addressOf(site.origin,f));await mapStill(page);
   await prepare(page,f.prepare);
   for(const step of ['fit','reset','out-1','out-2','out-3']){
     if(step!=='fit')await prepare(page,[step==='reset'?f.act:{kind:'press',selector:'#controls [data-zoom="out"]'}]);
     await page.screenshot({path:path.join(out,name+'-'+step+'.png')});
     const metrics=await readFrameTelemetry(page,0,0);
     const stats=await page.evaluate(()=>{
       const spill=[],rows=[],collisions=[],lost=[];
       const rect=el=>el.getBoundingClientRect();
       const visible=e=>e?.checkVisibility({visibilityProperty:true})&&!e.hidden;
       for(const card of document.querySelectorAll('.node-card')){
         const title=card.querySelector('.node-title'),name=card.querySelector('.local-file-name-text'),controls=card.querySelector('.local-card-actions');
         const cap=card.querySelector('.local-schematic-name');
         const id=card.dataset.id;
         if(!title||!name){lost.push(id);continue}
         const range=document.createRange();range.selectNodeContents(name);
         const lines=[...range.getClientRects()].filter(r=>r.width>0);
         const box=rect(title),act=controls&&rect(controls);
         rows.push([id,new Set(lines.map(r=>Math.round(r.y))).size,title.offsetHeight,card.offsetWidth,card.offsetHeight]);
         if(lines.some(r=>r.left<box.left-1||r.right>box.right+1||r.top<box.top-1||r.bottom>box.bottom+1))spill.push(id);
         if(act&&lines.some(r=>r.left<act.right&&r.right>act.left&&r.top<act.bottom&&r.bottom>act.top+1))collisions.push(id);
         if(visible(cap)){
           const b=rect(cap),c=rect(card);
           if(b.left<c.left-.1||b.right>c.right+.1||b.top<c.top-.1||b.bottom>c.bottom+.1)spill.push('cap:'+id);
         }
       }
       return {rows,spill,collisions,lost};
     });
     const cards=metrics.cards.filter(c=>c.onScreen);
     const report={name,step,k:metrics.cameraScale,count:stats.rows.length,wraps:stats.rows.filter(r=>r[1]>1).length,names:cards.length,miss:cards.filter(c=>!c.titleVisible).map(c=>c.id),dupe:cards.filter(c=>c.dualTitleOverlap).map(c=>c.id),minPx:Math.min(...cards.filter(c=>c.titleVisible).map(c=>c.titlePx)),spill:stats.spill,collisions:stats.collisions,lost:stats.lost};
     console.log(report);
     fs.writeFileSync(path.join(out,name+'-'+step+'.json'), JSON.stringify({report,rows:stats.rows},null,1));
   }
   await context.close();
  }finally{site.stop()}
 }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exit(1)});
