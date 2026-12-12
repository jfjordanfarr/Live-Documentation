/** Matched 2D pictures of a parameter reference before and after reversing the reading order. */
const {chromium}=require("playwright")
const {browserLaunchOptions}=require(process.cwd()+"/tests/e2e/browser-launch.ts")
const base=process.argv[2]||'http://127.0.0.1:8950/'
const stage=process.argv[3]||'try'
;(async()=>{
 const browser=await chromium.launch(browserLaunchOptions())
 try {
 for(const palette of ['graphiteVivid','rosewoodJade','paper']){
  const page=await browser.newPage({viewport:{width:1440,height:880},reducedMotion:"reduce"})
  await page.addInitScript(palette=>localStorage.setItem("live-docs-explorer:ui:v2",JSON.stringify({version:2,tuning:{appearance:{palette}}})),palette)
  page.setDefaultTimeout(7000)
  const snap=async key=>{await page.waitForTimeout(650);await page.screenshot({path:__dirname+'/'+stage+'-'+palette+'-'+key+'.png'})}
  await page.goto(base+'samples/estate/?view=world')
  await page.waitForFunction(()=>window.__worldMap?.ready)
  await page.evaluate(()=>window.__worldMap.pin("road","gateway>contracts::source"))
  await page.locator('.world-evidence').getByRole('button',{name:/PaymentsController\.cs .*parameter request .*PaymentRequest\.cs/}).click()
  await page.waitForSelector('#view-map.active.has-path')
  if(stage==='try'){
   await snap("round")
   await page.addStyleTag({content:'.symbol-anchor.outbound,.legend-symbol--outbound,.reference-pair-wire::before{border-radius:0}'})
  }
  await snap('square')
  console.log(await page.locator('.legend-symbol--outbound').evaluate(e=>getComputedStyle(e).borderRadius))
  await page.getByRole('button',{name:/Mirror/}).first().click()
  await snap('mirror')
  await page.goto(base+'samples/estate/?view=local&node=Gateway/Controllers/PaymentsController.cs')
  await page.waitForSelector('.node-card')
  if(stage==='try')await page.addStyleTag({content:'.symbol-anchor.outbound,.legend-symbol--outbound{border-radius:0}'})
  await snap('wide')
  await page.close()
 }
 }finally{await browser.close()}
})()
