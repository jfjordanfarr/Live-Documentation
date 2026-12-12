// Exercise scan commands on a local workbench without opening or saving any user files.
const fs=require('node:fs'),{resolve,join}=require('node:path'),{pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))

const assert=require('node:assert/strict')
const [build,out]=process.argv.slice(2)
const errors=[]
async function check(){
 fs.mkdirSync(out,{recursive:true})
 const b=await chromium.launch(browserLaunchOptions())
 try{
 for(const width of [1280,390]){
  const p=await b.newPage({viewport:{width,height:800},offline:true})
  p.setDefaultTimeout(7200)
  p.on("pageerror",e=>errors.push(String(e)))
  p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,164))})
  const shot=name=>p.screenshot({path:join(out,'work-'+width+'-'+name+'.jpg'),quality:89})
  await p.goto(pathToFileURL(resolve(build,'Bench.html')).href)
  await p.waitForSelector('.frame-views-button')
  await p.waitForTimeout(900)
  await shot("start")
  await p.locator('.frame-views-button').click()
  for(const name of ["add-folder","save-copy","new-scan"]){
   const can=p.locator('#scanner-'+name+'-btn')
   await can.waitFor()
   const {x,y,width:w,height:h}=await can.boundingBox()
   assert(x>=0&&x+w<=width&&y>=0&&y+h<=800)
  }
  await shot("menu")
  await p.locator('#scanner-save-copy-btn').click()
  await p.waitForSelector('#scanner-save-dialog')
  await shot("save")
  await p.keyboard.press('ArrowDown')
  assert(await p.locator('#scanner-save-filled-html').evaluate(e=>document.activeElement===e))
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('#scanner-save-dialog').count(),0)
  if(!(await p.locator('#scanner-add-folder-btn').isVisible()))await p.locator('.frame-views-button').click()
  // The native directory chooser has no Playwright event. Check cancellation, then the input fallback.
  await p.evaluate(()=>{window.showDirectoryPicker=async opts=>{window.picker=opts.mode;throw new DOMException("Cancelled","AbortError")}})
  await p.locator('#scanner-add-folder-btn').click()
  assert.equal(await p.evaluate(()=>window.picker),'read')
  await p.evaluate(()=>{window.showDirectoryPicker=undefined})
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.locator('#scanner-add-folder-btn').click()])
  assert(await chooser.element().evaluate(el=>el.hasAttribute('webkitdirectory')))
  // Leave this picker empty.
  await p.locator('#scanner-new-scan-btn').click()
  await p.waitForURL(/\?new=/)
  await p.waitForTimeout(500)
  await shot("new")
  console.log(width,await p.locator('h1').allTextContents())
  await p.close()
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
