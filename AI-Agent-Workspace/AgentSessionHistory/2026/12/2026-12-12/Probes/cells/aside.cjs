// Independently check the printed cut against the surviving connections while files stay still.
const fs = require("node:fs")
const {resolve,join} = require('node:path')
const {pathToFileURL} = require("node:url")
const {chromium}=require('playwright')
const assert = require('node:assert/strict')
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [file,folder,widths="1280,390,834,320",mode] = process.argv.slice(2)
const problems=[]
fs.mkdirSync(folder,{recursive:true})
async function run(){
 const browser=await chromium.launch(browserLaunchOptions())
 try {
  for(const width of widths.split(',').map(Number)){
   const height=width<600?844:800
   const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:width<600})
   p.on("pageerror",e=>{console.log(e);problems.push(e.message)})
   p.on("request",r=>{if(/^https?:/.test(r.url()))problems.push(r.url())})
   p.setDefaultTimeout(9500)
   const shot=async tag=>p.screenshot({path:join(folder,width+"-"+tag+".jpg"),quality:92})
   const wait=ms=>p.waitForTimeout(ms)
   const press=async loc=>width<600?loc.tap():loc.click()
   try {
    await p.goto(pathToFileURL(resolve(file)).href)
    await p.waitForSelector('canvas')
    await wait(380)
    const state=()=>p.evaluate(()=>window.cellScene())
    const rest=async()=>p.waitForFunction(()=>window.cellScene().rest)
    const push=async sel=>{await press(p.locator(sel));await rest()}
    const choose=async file=>{
      await p.selectOption("#file",{label:file})
      await rest()
    }
    const record=[]
    const initial=await state()
    const original=initial.files.map(f=>[f.id,f.p,f.radius,f.x,f.y])
    await push('[data-key="sphere"]')
    await shot("sphere")
    await push('[data-key="convex"]')
    await shot("convex")
    await push('[data-key="close"]')
    await shot("tight")
    await push('[data-key="linked"]')
    await push('#probe')
    await shot('trace')
    await push('[data-key="compiler"]')
    await shot('compiler')
    const sources=[await state(),initial]
    for(const source of sources){
      const key=source.source
      await push('[data-key="'+key+'"]')
      for (const name of ['processor.c','processor.h']){
        await choose(name)
        assert.equal(await p.locator('#probe').innerText(),'Set aside')
        await push("#probe")
        const after=await state(),omit=after.files.findIndex(f=>!f.visible)
        assert(after.aside&&after.files[omit].id.endsWith('/'+name))
        assert.equal(after.files.filter(f=>f.visible).length,10)
        assert.deepEqual(after.files.map(f=>[f.id,f.p,f.radius,f.x,f.y]),original)
        assert.deepEqual(after.links,source.links.filter(pair=>!pair.includes(omit)))
        const count=await p.locator('#status').innerText()
        const expected=name==='processor.c'?"7 + 3":key==='scan'?"6 + 4":"10"
        assert.equal(count,"Without "+name+" · "+expected+" files")
        assert(await p.locator('#openFile').isDisabled())
        await shot(key+'-omit-'+name.at(-1))
        record.push({key,name,count,pairs:after.links.length})
        await push("#probe")
        assert.deepEqual((await state()).links,source.links)
        assert((await state()).files.every(f=>f.visible))
      }
    }
    await choose("processor.c")
    await push('#probe')
    await push('[data-key="compiler"]')
    await shot('alternate')
    assert((await p.locator('#status').innerText()).includes("7 + 3 files"))
    await push('[data-key="convex"]')
    assert(await p.locator("#pop").isDisabled())
    await choose("processor.h")
    assert(!(await state()).aside)
    assert.equal((await state()).links.length,27)
    await p.keyboard.press('Escape')
    await push('[data-key="linked"]')
    await p.selectOption("#case","go")
    await p.waitForFunction(()=>window.cellScene().key==='go'&&window.cellScene().rest)
    await shot("two")
    await push('[data-key="loose"]')
    await shot("bridge")
    await p.selectOption("#case","rust")
    await p.waitForFunction(()=>window.cellScene().key==='rust'&&window.cellScene().rest)
    await push('[data-key="structure"]')
    await push('[data-key="close"]')
    await shot("rust-close")
    await push('[data-key="linked"]')
    await shot("rust-linked")
    console.log(width,record)
   } catch(e) {await shot("error");throw e} finally {await p.close()}
  }
  assert.deepEqual(problems,[])
 } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
