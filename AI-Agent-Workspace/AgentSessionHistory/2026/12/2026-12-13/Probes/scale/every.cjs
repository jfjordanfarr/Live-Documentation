// Traverse the visible selectors. Every group must account for its share of actual names
// and paths, even where the source contains many package manifests with the same basename.
const fs=require("node:fs"),{resolve,join}=require("node:path")
const {pathToFileURL}=require("node:url")
const {chromium}=require("playwright"),assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [dir]=process.argv.slice(2)
;(async()=>{
 const b=await chromium.launch(browserLaunchOptions())
 try{
  const p=await b.newPage({offline:true,viewport:{width:1240,height:780},reducedMotion:"reduce"})
  await p.goto(pathToFileURL(resolve("dist/Scale/Start.html")).href)
  console.log("input\trole\tgroups visited\tentries matched")
  for(const [i,key] of ["dnn-platform","bitwarden-whole","websitepanel-trunk"].entries()){
   const scan=JSON.parse(fs.readFileSync(join(dir,key+".json")))
   await p.selectOption("#piece",String(i))
   for(const ground of [false,true]){
    await p.locator(ground?"#libs":"#doors").click()
    const got=await p.evaluate(()=>{
      const select=document.querySelector("#groups"),sheet=document.querySelector("#sheet")
      const rows=[]
      function choose(el,v){el.value=v;el.dispatchEvent(new Event("change",{bubbles:true}))}
      for(const kind of Array.from(select.options,o=>o.value)){
        choose(select,kind)
        for(const group of Array.from(sheet.options,o=>o.value)){
          choose(sheet,group)
          rows.push(Array.from(document.querySelectorAll("#entries button"),b=>[kind,b.title]))
        }
      }
      return rows
    })
    assert.ok(got.every(group=>group.length>=1&&group.length<=16))
    const wanted=ground?scan.declared.map(d=>[d.manifest,d.label+" · "+d.manifest]):scan.doors.map(d=>[d.kind,d.name+" · "+d.file])
    const sorted=list=>list.map(v=>JSON.stringify(v)).sort()
    assert.deepEqual(sorted(got.flat()),sorted(wanted))
    console.log([key,ground?"declared":"offered",got.length,wanted.length].join("\t"))
   }
  }
 }finally{await b.close()}
})()
