// Every declaration that shares a label must stay reachable, even when only
// one representative defines that label's place on the building.
const fs=require("node:fs"),{resolve,join}=require("node:path")
const {pathToFileURL}=require("node:url")
const {chromium}=require("playwright"),assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [dir,pictures]=process.argv.slice(2)
fs.mkdirSync(pictures,{recursive:true})
;(async()=>{
 const browser=await chromium.launch(browserLaunchOptions())
 try{
  for(const [width,height] of [[1240,780],[320,720]]){
   const p=await browser.newPage({offline:true,viewport:{width,height},reducedMotion:"reduce",hasTouch:width===320})
   p.setDefaultTimeout(5200)
   await p.goto(pathToFileURL(resolve("dist/Scale/Start.html")).href)
   for(const [i,key] of ["dnn-platform","bitwarden-whole","websitepanel-trunk"].entries()){
    const labels=JSON.parse(fs.readFileSync(join(dir,key+".labels.json")))
    const most=Object.keys(labels).sort((a,b)=>labels[b].length-labels[a].length)[0]
    await p.selectOption("#piece",String(i))
    await p.locator("#libs").click()
    const got=await p.evaluate(most=>{
     const sheet=document.querySelector("#sheet"),list=document.querySelector("#entries")
     const rows={},select=n=>{sheet.value=n;sheet.dispatchEvent(new Event("change",{bubbles:true}))}
     let largest
     for(let i=0;;i++){
       for(const [j,b] of Array.from(list.querySelectorAll("button")).entries()){
         const fresh=()=>list.querySelectorAll("button")[j]
         const name=fresh().textContent
         fresh().click()
         rows[name]=[...list.querySelectorAll("small")].map(v=>v.textContent)
         fresh().click()
         if(name===most)largest={group:document.querySelector("#groups").value,sheet:sheet.value,j}
       }
       if(document.querySelector("#next").disabled)break
       document.querySelector("#next").click()
     }
     return {rows,largest}
    },most)
    assert.deepEqual(got.rows,labels)
    await p.selectOption("#groups",got.largest.group)
    await p.selectOption("#sheet",got.largest.sheet)
    const press=el=>width===320?el.tap():el.click()
    await press(p.locator('#entries button').nth(got.largest.j))
    await press(p.locator("#entries summary"))
    assert.equal(await p.locator("#entries details small:visible").count(),labels[most].length-1)
    await p.screenshot({path:join(pictures,key+"-"+width+".jpg"),quality:95})
    console.log(width,key,Object.keys(labels).length,Object.values(labels).flat().length,most,labels[most].length)
   }
   await p.close()
  }
 }finally{await browser.close()}
})()
