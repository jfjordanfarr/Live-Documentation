/** Check the recipient's three pins under normal startup and two ways background work can be unavailable. */
const fs=require('node:fs'), {pathToFileURL}=require('node:url'), {chromium}=require("playwright")
const {browserLaunchOptions}=require(process.cwd()+'/tests/e2e/browser-launch.ts')
const {localMapSettled}=require(process.cwd()+'/tests/e2e/still-picture.ts')
const log=fs.readFileSync(__dirname+'/first-reader.jsonl','utf8').trim().split('\n').map(JSON.parse)
const address=log[46].address
const url=pathToFileURL(process.argv[2] || 'dist/Live-Documentation.html').href+'?'+address.split('?')[1]
;(async()=>{
 const browser=await chromium.launch(browserLaunchOptions()),runs=[]
 try{
 for(const mode of ['normal','absent','throws','throws','absent','normal']){
 const p=await browser.newPage({offline:true,viewport:{width:1440,height:900}})
 const errors=[];let count=0
 p.on('worker',()=>count++)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await p.addInitScript(mode=>{
   window.started=0;window.frames=[];window.__name=x=>x
   if(mode==='absent')window.Worker=undefined
   if(mode==='throws')window.Worker=class {constructor(){window.started++;throw Error("simulated startup failure")}}
   let last
   function tick(now) {
     if (last && document.querySelector('[data-search-status="running"]')) window.frames.push(now-last)
     last=now
     requestAnimationFrame(tick)
   }
   requestAnimationFrame(tick)
 },mode)
 await p.goto(url)
 await p.waitForSelector('.node-card')
 await localMapSettled(p)
 await p.waitForTimeout(600)
 await localMapSettled(p)
 const read=await p.evaluate(()=>{
   const root=document.querySelector('#map-container .local-placed')
   const scale=new DOMMatrix(getComputedStyle(document.querySelector('#map-viewport')).transform).a
   const {x:left,y:top}=root.getBoundingClientRect()
   const cards=[...document.querySelectorAll('.node-card')].map(c=>{
    const {x,y,width,height}=c.getBoundingClientRect()
    return [c.dataset.id.split('/').pop(),...[(x-left)/scale,(y-top)/scale,width/scale,height/scale].map(Math.round)]
   }).sort()
   return {attempts:window.started,...Object.fromEntries(Object.entries(root.dataset).filter(([k])=>['layoutSettled','orderStarts','searchStatus','searchTried','searchBest','searchAlignmentTried','searchCycleTried'].includes(k))),clientVisible:document.querySelector('#detail-panel.visible')?.innerText.includes('in-process'),frames:window.frames.length,longestMs:Math.round(Math.max(0,...window.frames)),cards}
 })
 const same=!runs.length||JSON.stringify(read.cards)===JSON.stringify(runs[0].cards)
 runs.push({mode,count,errors,...read,same})
 console.log(mode,count,read.attempts,read.searchStatus,read.searchTried,read.frames,read.longestMs,read.cards.length,read.clientVisible,same,errors)
 fs.writeFileSync(process.argv[3] || 'worker-check.json',JSON.stringify(runs,null,2))
 await p.close()
 }
 }finally{await browser.close()}
})()
