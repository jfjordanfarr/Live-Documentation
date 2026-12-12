/** Move from the file after PaymentService's listener to the client, first with the drawer then with the adjacent comparison. */
const {chromium}=require('playwright')
const fs=require('node:fs'),{resolve}=require('node:path'),{pathToFileURL}=require('node:url')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const {decompressSnapshot,compressSnapshot}=require(resolve('packages/explorer/src/client/persistence/compressed-url-state'))
const src=process.argv[2]||__dirname+'/out'
const query=[...fs.readFileSync('dist/Branches/Start.html','utf8').matchAll(/href="Estate.html([?]s=[^"]+)/g)][1][1]
const base=decompressSnapshot(new URLSearchParams(query).get('s'))
const file=pathToFileURL(resolve(src,'Estate.html')).href
;(async()=>{
 const browser=await chromium.launch(browserLaunchOptions())
 const page=await browser.newPage({viewport:{width:1440,height:900},offline:true})
 page.setDefaultTimeout(3200)
 const go=async(q)=>{await page.goto(file+'?'+new URLSearchParams({s:compressSnapshot(q)}));await page.waitForTimeout(1800)}
 const verify=async(kind,nodeId,index)=>{
    await page.waitForTimeout(1200)
    const current=decompressSnapshot(new URL(page.url()).searchParams.get('s'))
    const comparison=await page.locator('.local-evidence').count()
    const drawer=await page.locator('#detail-panel.visible').count()
    console.log(kind,nodeId,index,drawer,comparison,current.inspection?.nodeId,current.pathStep?.index)
    if((kind==='drawer')!==!!drawer || (kind==='card')!==!!comparison || nodeId!==current.inspection?.nodeId || index!==current.pathStep?.index)throw Error('Mismatch')
 }
 const press=name=>page.locator('[aria-label="'+name+' hop in path"]').click()
 const hub='Hub/App.config',service='PaymentService/App.config',after='PaymentService/PaymentService.cs'
 try{
  await go({...base,pathStep:{index:8,nodeId:after},inspection:{kind:'file',nodeId:after}})
  await verify('drawer',after,8)
  await press('Previous');await verify('drawer',service,7)
  await press('Previous');await verify('drawer',hub,6)
  await go({...base,pathStep:{index:6,nodeId:hub},inspection:{kind:'file',nodeId:hub,symbol:'PaymentService.Consumer.Staging'}})
  await verify('card',hub,6)
  await press('Next');await verify('card',service,7)
  await press('Previous');await verify('card',hub,6)
  await press('Previous');await verify('closed',undefined,5)
 }finally{await browser.close()}
})()
