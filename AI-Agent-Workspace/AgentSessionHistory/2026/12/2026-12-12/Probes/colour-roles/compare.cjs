/** Measure actual visible wire contrast on both sides of the map and compare redundant non-colour role cues. */
const fs = require('node:fs')
const {chromium}=require("playwright")
const {browserLaunchOptions}=require(process.cwd()+'/tests/e2e/browser-launch.ts')
const {PALETTES,customProperties}=require(process.cwd()+'/packages/explorer/src/client/palette.ts')
const [base,out,mode='shipped']=process.argv.slice(2)
const final=mode!=="trial"
const lum=rgb=>rgb.map(v=>v/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0)
const contrast=(a,b)=>{let x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
const rgb=str=>str.match(/\d+/g).map(Number)
const effective=(a,b,t)=>a.map((v,i)=>Math.round(v*t+b[i]*(1-t)))
;(async()=>{
fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch(browserLaunchOptions())
try{
const rows=[]
for(const palette of Object.keys(PALETTES)) for(const theme of ["light","dark"]){
const page=await browser.newPage({viewport:{width:1440,height:880},reducedMotion:"reduce"})
await page.addInitScript(({palette,theme})=>{
 localStorage.setItem("live-docs-explorer:ui:v2",JSON.stringify({version:2,tuning:{appearance:{palette}}}))
 localStorage.setItem("live-docs.world.theme",theme)
},{palette,theme})
if(!final || mode==="neutral"){
 await page.route("**/explorer-data.json",async r=>{
 const response=await r.fetch()
 const data=await response.json()
 if(mode==='neutral')data.board.text=data.board.text.replace('#### `GITHUB`\n- Kind: cloud\n','#### `GITHUB`\n')
 else data.board.text=data.board.text.replace(/^- `(build|local)` as (blue|green)$/gm,'- `$1` as grey').replace(/^# .+/,'# Browser scanner')
 data.bundledMarkdown[data.board.path]=data.board.text
 await r.fulfill({response,json:data})
 })
}
await page.goto(base+"?view=world")
await page.waitForFunction(()=>window.__worldMap?.ready)
await page.waitForTimeout(550)
const properties=customProperties(PALETTES[palette])
const different=await page.evaluate(pairs=>{
 const style=getComputedStyle(document.documentElement)
 return pairs.filter(([k,v])=>style.getPropertyValue(k).trim().toLowerCase()!==v.toLowerCase())
},properties)
if(different.length)throw Error("Palette differs at "+different[0][0])
const info=await page.evaluate(()=>{
const sample=document.querySelector("path.w-road.declared"), grad=document.querySelector("#"+sample.getAttribute("stroke").slice(5,-1))
return {bg:getComputedStyle(document.querySelector(".w-bench")).fill,tints:[...document.querySelectorAll("polygon.w-region")].map(g=>getComputedStyle(g).fill),
  stops:[...grad.children].map(g=>getComputedStyle(g).stopColor),opacity:Number(getComputedStyle(sample).strokeOpacity),offers:getComputedStyle(document.querySelector(".w-door.offers")).stroke,uses:getComputedStyle(document.querySelector(".w-door.uses")).stroke}
})
const m=PALETTES[palette].world[theme]
for(const role of ["offers","uses"]){
 const tone=m[role].slice(1).match(/../g).map(i=>parseInt(i,16))
 const col=rgb(info[role])
 if(String(tone)!==String(col)||String(rgb(info.stops[role==="offers"?0:3]))!==String(col))throw Error([palette,theme,role,tone,col,info.stops])
 for(const b of new Set([...info.tints,info.bg])){
 const bg=rgb(b),solid=contrast(col,bg), actual=contrast(effective(col,bg,info.opacity),bg)
 rows.push({palette,theme,role,bg:b,colour:m[role],opacity:info.opacity,solid,actual})
 }
}
const picture=async name=>page.screenshot({path:out+"/"+palette+"-"+theme+"-"+name+".png",clip:{x:285,y:148,width:1150,height:641}})
if(["graphiteVivid","rosewoodJade","paper","auroraNight"].includes(palette)){
 await picture("colour")
 await page.addStyleTag({content:".world{filter:grayscale(1)}"})
 await picture("mono")
 if(!final){
  await page.addStyleTag({content:".w-stand.declared,.w-road.declared{stroke-opacity:1!important} .world .w-door.uses {fill:var(--w-uses)}"})
  await picture("fill")
  await page.evaluate(()=>{
    for(const dot of document.querySelectorAll(".w-door.uses")){
       const s=dot.getBBox(),r=document.createElementNS(dot.namespaceURI,"rect")
       r.setAttribute("x",s.x);r.setAttribute("y",s.y);r.setAttribute("width",s.width);r.setAttribute("height",s.height)
       r.setAttribute("class","w-door uses");r.style.fill="var(--w-board)";r.setAttribute("transform",dot.getAttribute("transform")||"")
       dot.replaceWith(r)
    }
  })
  await picture("square")
 }
}
if(mode==="shipped" && ["graphiteVivid","paper","rosewoodJade"].includes(palette)){
 await page.goto(base+"samples/estate/?view=world")
 await page.waitForFunction(()=>window.__worldMap?.ready)
 await page.evaluate(()=>window.__worldMap.pin("road","gateway>hub:net.tcp://hub.onprem.example:8731/PaymentHub:configuration"))
 const screen=async name=>{await page.waitForTimeout(900);await page.screenshot({path:out+"/"+palette+"-"+name+".png"})}
 await screen(theme+"-estate")
 if(theme==="light"){
  await page.locator(".world-evidence").getByRole("button",{name:/Web\.config.*App\.config/}).click()
  await page.waitForSelector("#view-map.active.has-path")
  await screen("local")
  await page.getByRole("button",{name:"3D",exact:true}).click()
  await page.waitForSelector("#graph-svg[aria-busy=false]")
  const flow=page.getByRole("button",{name:"Flow",exact:true})
  if(await flow.isVisible() && await flow.getAttribute("aria-pressed")!=="true")await flow.click()
  await page.waitForSelector("#graph-svg[aria-busy=false]")
  await screen("space")
 }
}
await page.close()
}
console.table(rows.filter(r=>r.palette==="graphiteVivid"&&r.role==="uses"))
console.log("Pairs",rows.length,"below 3",rows.filter(r=>r.actual<3).length,"at full opacity",rows.filter(r=>r.solid<3).length)
fs.writeFileSync(out+"/measurements.json",JSON.stringify(rows,null,2)+"\n")
}finally{await browser.close()}
})()
