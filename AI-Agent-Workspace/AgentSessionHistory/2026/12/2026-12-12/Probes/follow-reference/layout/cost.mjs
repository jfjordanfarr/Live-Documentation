// Inspect the renderer's actual cards, folder boundaries and sampled SVG wires after Fit.
import 'tsx/cjs'
import {createRequire} from 'node:module'
import {chromium} from 'playwright'
import fs from 'node:fs'
import lz from 'lz-string'

if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error('Use the browser lane')
const require=createRequire(import.meta.url)
const root=process.cwd()
const {readPicture,LOCAL_MAP,scoreExpanded,displayNames,loadGraph,symbolCounts,localMapStill}=require(root+'/tests/e2e/still-picture.ts')
const {textBoxes,overlapsAmong,truncations}=require(root+'/tests/e2e/design-audit.ts')
const [folder,base,price,...selected]=process.argv.slice(2)
const book=JSON.parse(fs.readFileSync(folder+'/camera.json'))
const browser=await chromium.launch()
const values=[]
const round=n=>+n.toFixed(2)
const compare=(a,b)=>Math.abs(a-b)<0.5?0:Math.sign(a-b)
try{
 for(const {id,subject,site,y} of book){
   if(selected.length&&!selected.includes(String(id))) continue
   const address=base+price+'/'+site
   const p=await browser.newPage({viewport:{width:1440,height:900}})
   // tsx's keepNames helper is normally supplied outside page.evaluate's serialized callback.
   await p.addInitScript(() => { window.__name = value => value })
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   p.setDefaultTimeout(12000)
   try{
     const code=lz.compressToEncodedURIComponent(JSON.stringify({v:3,n:subject,p:[{n:subject,s:'*'}],z:'flow'}))
     await p.goto(address+'?s='+code)
     await p.waitForSelector('.node-card[data-id]')
     await localMapStill(p)
     await p.getByRole('button',{name:'Fit current scope',exact:true}).click()
     await p.mouse.move(1,1)
     await localMapStill(p)
     const graph=await loadGraph(p,address)
     const picture=await readPicture(p,LOCAL_MAP,displayNames(graph,Object.keys(y)))
     const {flow,crossings,symbols}=scoreExpanded(picture,symbolCounts(graph))
     const boxes=await textBoxes(p,LOCAL_MAP.text)
     const overlaps=overlapsAmong(boxes)
     const cuts=await truncations(p,LOCAL_MAP.text)
     const centers=await p.locator(LOCAL_MAP.card).evaluateAll(cards=>Object.fromEntries(cards.map(card=>{
       const b=card.getBoundingClientRect()
       return [card.dataset.id,Math.round((b.y+b.height/2)*10)/10]
     })))
     const ids=Object.keys(centers)
     if(ids.length!==Object.keys(y).length||!ids.every(f=>f in y)) throw Error('File mismatch '+JSON.stringify({centers,y}))
     let all=0,pin=0,ties=0,near=0
     for(const [i,a] of ids.entries()) for(const b of ids.slice(0,i)){
       const dir=compare(y[a],y[b])*compare(centers[a],centers[b])
       if(dir<0) all++
       if(a!==subject&&b!==subject) continue
       if(dir<0) {pin++;if(Math.abs(y[a]-y[b])<12) near++}
       if(dir===0) ties++
     }
     const total=k=>picture.wires.reduce((n,w)=>n+w[k],0)
     const row={id,subject,count:ids.length,price:+price,pin,near,ties,all,
       fit:round(picture.scale*100),routes:picture.wires.length,
       drawn:flow.drawn,crossings:crossings.points,backward:flow.backward,
       length:Math.round(total('lengthPx')/picture.scale),vertical:Math.round(total('verticalPx')/picture.scale),
       occluded:total('occludedSamples'),foreign:total('foreignSamples'),samples:total('samples'),
       text:boxes.length,overlaps:overlaps.length,cuts:cuts.length,legible:symbols.legible,centers}
     if(errors.length) throw Error(JSON.stringify(errors))
     console.log([id,price,row.fit,pin,all,row.length,row.crossings,row.occluded,row.foreign,overlaps.length,cuts.length].join(' '))
     if(overlaps.length||cuts.length)console.log(JSON.stringify({overlaps,cuts}).slice(0,350))
     await p.screenshot({path:folder+'/'+id+'-'+price+'.jpg',quality:91})
     values.push(row)
     fs.writeFileSync(folder+'/result-'+price+'.json',JSON.stringify(values,null,2))
   } catch(e) { console.error(subject,errors);throw e } finally {await p.close()}
 }
} finally {await browser.close()}
