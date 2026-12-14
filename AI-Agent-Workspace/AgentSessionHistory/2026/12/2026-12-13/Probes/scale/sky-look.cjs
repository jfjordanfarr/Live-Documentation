// Exercise both count bases, all framings, tilt and daylight from a local offline copy.
const {chromium}=require("playwright")
const {join,resolve}=require("node:path"),fs=require("node:fs"),assert=require("node:assert/strict")
const {pathToFileURL}=require("node:url")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [dir,...sizes]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const browser=await chromium.launch(browserLaunchOptions()),errors=[]
 const table=["width\tstate\toffers\tdeclared\toverlaps\tpage overflow"]
 try{
 for(const width of sizes.length?sizes.map(Number):[1366,868,390,320]){
   const phone=width<500
   const p=await browser.newPage({viewport:{width,height:phone?844:width===868?901:820},offline:true,hasTouch:phone})
   p.setDefaultTimeout(10000)
   p.on("pageerror",e=>{console.log(e);errors.push(e.message)})
   p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
   p.on("console",m=>{if(m.type()==="error")errors.push(m.text())})
   const press=sel=>phone?p.locator(sel).tap():p.locator(sel).click()
   const sun=async n=>{
     await p.locator("#sun").fill(String(n))
     await p.locator("#sun").dispatchEvent("input")
   }
   async function snap(state,distinct=false){
     await p.waitForTimeout(100)
     await p.screenshot({path:join(dir,state+"-"+width+".jpg"),quality:94})
     const report=await p.evaluate(()=>{
       const list=[...document.querySelectorAll(".n")]
       const boxes=list.filter(el=>el.getBoundingClientRect().width).map(el=>el.getBoundingClientRect())
       const overlaps=boxes.flatMap((a,i)=>boxes.slice(i+1).filter(b=>a.right>b.left&&b.right>a.left&&a.bottom>b.top&&b.bottom>a.top)).length
       return [list.map(el=>el.querySelector(".above").textContent).join(","),list.map(el=>el.querySelector(".below").textContent).join(","),overlaps,document.body.scrollWidth-innerWidth]
     })
     table.push([width,state,...report].join("\t"))
     assert.equal(report[0],"51,1632,542")
     assert.equal(report[1],distinct?"253,110,55":"1027,133,384")
   }
   await p.goto(pathToFileURL(resolve("dist/Scale/Sky.html")).href)
   if(errors.length)throw Error(errors.join(" "))
   await snap("first")
   await press('nav [data-i="-1"]')
   await snap("all")
   await sun(76);await snap("west")
   await press("#low");await snap("under")
   await press("#labels");await snap("fewer",true)
   await press("#pairs")
   await press("main [data-i='0']");await snap("dnn")
   await press("#high")
   await press("nav [data-i='1']");await snap("bitwarden")
   await press("nav [data-i='2']");await snap("website")
   const r=await p.locator("canvas").boundingBox()
   await p.mouse.move(width*.5,r.y+r.height*.55);await p.mouse.down()
   await p.mouse.move(width*.4,r.y+r.height*.68,{steps:3});await p.mouse.up()
   await snap("drag")
   const key=async(which,side)=>{
     await press("nav [data-i='"+which+"']")
     await press(side==="libs"?"#low":"#high")
     await press("header a")
     await p.waitForSelector("#entries button")
     assert.equal(await p.locator("#piece").inputValue(),String(which))
     assert.equal(await p.locator("#"+side).getAttribute("aria-pressed"),"true")
     await p.goBack()
     await p.waitForSelector("canvas")
   }
   await key(0,"libs");await key(1,"doors");await key(2,"libs")
   await p.close()
 }
 assert.deepEqual(errors,[])
 }finally{fs.writeFileSync(join(dir,"look.tsv"),table.join("\n")+"\n");await browser.close()}
})()
