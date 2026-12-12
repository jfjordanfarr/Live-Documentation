/** Inspect the same scene when asked to look around at the root and when asked to show everything. */
const {chromium}=require("playwright")
const {browserLaunchOptions}=require(process.cwd()+"/tests/e2e/browser-launch.ts")
const {compressSnapshot,DEFAULT_SNAPSHOT}=require(process.cwd()+"/packages/explorer/src/client/persistence/compressed-url-state.ts")
const { observeGraph, renderedNodes } = require(process.cwd()+"/tests/e2e/force-graph-observation.ts")
const base=process.argv[2]||'http://127.0.0.1:8950/'
;(async()=>{
 const browser=await chromium.launch(browserLaunchOptions())
 try{
 for(const [kind,whole] of [['structure',false],['flow',false],['structure',true]]){
  const page=await browser.newPage({viewport:{width:1376,height:896}})
  await page.addInitScript("globalThis.__name = v=>v")
  await observeGraph(page)
  page.on('pageerror',e=>console.log(e))
  const key=kind+(whole?"-whole":"")
  const snap=async l=>{await page.screenshot({path:__dirname+'/'+key+'-'+l+'.jpg',quality:94});const n=(await renderedNodes(page)).filter(v=>v.opacity>0&&v.screenRadius>0)
  console.log(key,l,n.length,n.filter(v=>v.screenRadius>=5).length,await page.locator(".force-graph-label:visible").allInnerTexts().then(a=>a.slice(0,9)))}
  await page.goto(base+'?s='+compressSnapshot({...DEFAULT_SNAPSHOT,view:'map',perspective:'3d',spatialLayout:kind,openDirectories:new Set(whole?['']:[])}))
  await page.waitForSelector('#graph-svg canvas')
  await page.waitForTimeout(1450);await snap('arrive')
  await page.locator('#graph-svg[aria-busy="false"]').waitFor({timeout:75000})
  await page.waitForTimeout(1200);await snap('settle')
  await page.close()
 }
 }finally{await browser.close()}
})()
