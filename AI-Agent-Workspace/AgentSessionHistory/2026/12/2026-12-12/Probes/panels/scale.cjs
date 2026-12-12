// Observe what survives an explicit trip out of the 2D comparison and back.
const {chromium}=require('playwright')
const {resolve,join}=require('node:path')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const {step}=require('./views.json')
const [src,out]=process.argv.slice(2)
async function run(){
 const browser=await chromium.launch(browserLaunchOptions())
 const log=[]
 fs.mkdirSync(out,{recursive:true})
 try{
  for(const width of [1280,390]){
   const p=await browser.newPage({offline:true,viewport:{width,height:width===390?844:800}})
   p.setDefaultTimeout(8500)
   const errors=[]
   p.on('pageerror',e=>errors.push(String(e)))
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,100))})
   const snap=async name=>{
    await p.waitForTimeout(1850)
    const data=await p.evaluate(()=>({
     map:document.querySelector('.view-container.active')?.id,
     hop:document.querySelector('.pathfind-step-counter')?.textContent,
     evidence:!!document.querySelector('#view-map.active .local-evidence'),
     drawer:!!document.querySelector('#detail-panel.visible'),
     visible:document.querySelector('.file-switches').offsetWidth>0
    }))
    const record={width,name,...data,errors}
    console.log(JSON.stringify(record))
    log.push(record)
    await p.screenshot({path:join(out,width+'-'+name+'.jpg'),quality:89})
   }
   await p.goto(new URL(step,pathToFileURL(resolve(src,'Start.html'))).href)
   await p.waitForSelector('.local-evidence')
   await snap('local')
   for(const [label,name] of [['3D','graph'],['2D','return']]){
    const button=p.getByRole('button',{name:label,exact:true})
    if(!await button.isVisible()){await snap('blocked');break}
    await button.click()
    await snap(name)
    if(await p.locator('#detail-panel.visible').count())await p.locator('#detail-close').click()
   }
   await p.close()
  }
 }finally{
  fs.writeFileSync(join(out,'scale.json'),JSON.stringify(log,null,2)+'\n')
  await browser.close()
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
