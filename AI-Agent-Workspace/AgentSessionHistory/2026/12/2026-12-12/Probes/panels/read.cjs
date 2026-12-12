/** Offline replays of the same path to and from the matched service. Pass a build and artifact directory. */
const {chromium}=require('playwright')
const fs=require('node:fs'),{resolve}=require('node:path'),{pathToFileURL}=require('node:url')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const {decompressSnapshot,compressSnapshot}=require(resolve('packages/explorer/src/client/persistence/compressed-url-state'))
const [src=__dirname+'/out',dest=src,...sizes]=process.argv.slice(2)
const [base,original]=[...fs.readFileSync('dist/Branches/Start.html','utf8').matchAll(/href="Estate.html([?]s=[^"]+)/g)].slice(1,3).map(m=>m[1])
const decode=query=>decompressSnapshot(new URLSearchParams(query).get('s'))
const q=decode(original);delete q.inspection.presentation;delete q.layout;q.pathStep={index:6,nodeId:'Hub/App.config'}
const direct='?'+new URLSearchParams({s:compressSnapshot(q)})
const file=pathToFileURL(resolve(src,'Estate.html')).href
const source='.node-card[data-id="Hub/App.config"]', listener='.node-card[data-id="PaymentService/App.config"]'
const staging=source+' .symbol-row[data-symbol$="Staging"] .symbol-label'
const prod=source+' .symbol-row[data-symbol$="Production"] .symbol-label'
const row=listener+' .symbol-row[data-symbol^="net.tcp://payments."] .symbol-label'
const inspect=source+' [data-address-for$="Staging"] button'
const link=source+' [data-address-for$="Production"] a'
const selectors={source,listener,staging,prod,row,inspect,link,title:source+' .local-file-name',unmatched:source+' [data-address-for$="Staging"] code',more:source+' [data-outside]',close:'#detail-panel.visible',fold:source+' button.local-refold-symbols',next:'[aria-label="Next hop in path"]',prev:'[aria-label="Previous hop in path"]'}
const results={}
fs.mkdirSync(dest,{recursive:true})
function save(){fs.writeFileSync(resolve(dest,'read.json'),JSON.stringify(results,null,1)+'\n')}
async function run(browser,width,height){
 const touch=width<500
 const p=await browser.newPage({viewport:{width,height},hasTouch:touch,offline:true})
 p.setDefaultTimeout(2900)
 const output=results[width+'x'+height]={errors:[]}
 p.on('pageerror',e=>output.errors.push(e.message))
 p.on('request',req=>{if(/^https?:/.test(req.url()))output.errors.push(req.url())})
 const L=name=>p.locator(selectors[name]||name).first()
 const press=name=>touch?L(name).tap():L(name).click()
 const photo=id=>p.screenshot({path:resolve(dest,width+id+'.png')})
 const start=async query=>{await p.goto(file+query);await L('staging').waitFor({state:'attached'})}
 const snap=async(id,wait=1250)=>{
  await p.waitForTimeout(wait)
  const moment=await p.evaluate(selectors=>{
   const boxes={}
   for(const [key,selector] of Object.entries(selectors)){
    const e=document.querySelector(selector)
    if(!e)continue
    const b=e.getBoundingClientRect()
    boxes[key]=[b.x,b.y,b.width,b.height,e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))?1:0]
   }
   const texts=[...document.querySelectorAll('.local-evidence code')].map(e=>e.textContent)
   const count=document.querySelector('.pathfind-step-counter')?.textContent
   return {count,boxes,texts,active:document.activeElement.getAttribute('aria-label')||document.activeElement.className}
  },selectors)
  const snapshot=decode(new URL(p.url()).search)
  moment.step=snapshot?.pathStep;moment.target=snapshot?.inspection
  await photo(id)
  output[id]=moment
  console.log(width,id,moment.count,moment.step?.index,moment.target?.symbol,moment.texts.length,moment.boxes.source?.slice(0,2),Object.keys(moment.boxes).filter(k=>moment.boxes[k][4]).join(','))
  save()
 }
 try {
  await start(direct);await snap('direct',1850)
  await press('next');await snap('next')
  await press('next');await snap('afterPair')
  await start(direct);await p.waitForTimeout(1600)
  await press('prev');await snap('beforePair')
  await start(base);await snap('base',1850)
  await press('prev');await snap('source')
  await p.evaluate(({title,staging,prod})=>{
   const start=performance.now();window.trace=[]
   function read(){
    const t=performance.now()-start
    const boxes=[title,prod,staging].map(selector=>document.querySelector(selector)?.getBoundingClientRect())
    window.trace.push([Math.round(t),...boxes.flatMap(b=>[b?.x,b?.y])])
    if(t<1000)requestAnimationFrame(read)
   }
   read()
  },selectors)
  await press('staging');await snap('open')
  const trace=await p.evaluate(()=>window.trace)
  const delta=a=>Math.max(...a)-Math.min(...a)
  output.motion={frames:trace.length,missing:trace.filter(line=>line.includes(null)).length,dx:delta(trace.map(line=>line[1])),dy:delta(trace.map(line=>line[2])),relativeProd:delta(trace.map(line=>line[4]-line[2])),relativeStaging:delta(trace.map(line=>line[6]-line[2]))}
  console.log('movement',output.motion)
  await press('link');await snap('listener')
  await p.goBack();await snap('back',2050)
  await p.goForward();await snap('forward',1900)
  await p.goBack();await p.waitForTimeout(1900)
  await press('#share-view-btn')
  await press('.share-popover-settings input')
  const code=(await L('.share-popover-input--code').inputValue()).replace(/^ld:/,'')
  const recipient=decompressSnapshot(code)
  const shared='?'+new URLSearchParams({s:code})
  output.share={step:recipient?.pathStep,target:recipient?.inspection,layout:!!recipient?.layout,href:'Estate.html'+shared}
  await p.keyboard.press('Escape')
  await L('inspect').focus();await p.keyboard.press('Enter');await snap('reader')
  await p.goBack();await snap('fromReader')
  await p.keyboard.press('Escape');await snap('closed')
  const peer=await browser.newPage({viewport:{width,height},hasTouch:touch,offline:true})
  try{
   await peer.goto(file+shared);await peer.waitForTimeout(1950)
   const linkBox=await peer.locator(link).boundingBox({timeout:2500})
   output.share.linkBox=linkBox
   output.share.texts=await peer.locator('.local-evidence code').allTextContents()
   output.share.count=await peer.locator('.pathfind-step-counter').textContent({timeout:2500})
   await peer.screenshot({path:resolve(dest,width+'reopening.png')})
   console.log('Recipient',width,output.share.count,output.share.texts.length,linkBox)
  }finally{await peer.close()}
 }catch(e){output.errors.push(String(e).slice(0,1000));console.log('error',width,output.errors);await photo('fault')}
 await p.close();save()
}
;(async()=>{
 const browser=await chromium.launch(browserLaunchOptions())
 try{
 for(const size of sizes.length?sizes:['1280x800','390x844','320x800','1440x900']){
  await run(browser,...size.split('x').map(Number))
 }
 }finally{await browser.close()}
})()
