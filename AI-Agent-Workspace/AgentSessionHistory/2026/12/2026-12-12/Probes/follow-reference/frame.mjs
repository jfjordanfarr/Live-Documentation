// Check which file centres and connecting lines the renderer submits to Three on six fresh arrivals.
import {chromium} from "playwright"
import lz from "lz-string"
import fs from "node:fs"
if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error('Run with scripts/browser-lane.mjs')
const root=process.argv[2]
const url=(process.argv[3]??'http://127.0.0.1:8999/')+'samples/estate/'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {observeGraph,renderedNodes,renderedLinks}=await import(pathToFileURL(resolve('tests/e2e/force-graph-observation.ts')))
const href=s=>url+'?s='+lz.compressToEncodedURIComponent(JSON.stringify(s))
const browser=await chromium.launch({args:["--enable-unsafe-swiftshader"]})
const get=async (address,width=1280)=>{
 const p=await browser.newPage({viewport:{width,height:800}})
 p.setDefaultTimeout(10000)
 p.on('pageerror',e=>console.log('ERROR',e.message))
 await observeGraph(p);await p.goto(address)
 return p
}
const examples=JSON.parse(fs.readFileSync(root+'/places.json'))
const rows=[]
try{
for(const width of [390,1280,800]){
 for (const name of ['two','parameter']){
  const s={...examples[name],q:"3d"}
  const p=await get(href(s),width)
  await p.waitForFunction(()=>window.renderedFrames>2)
  await p.waitForTimeout(3500)
  const ends=[s.p[0].n,s.x.n]
  const nodes=(await renderedNodes(p)).filter(x=>ends.includes(x.id))
  const links=(await renderedLinks(p)).filter(x=>ends.includes(x.source)&&ends.includes(x.target))
  const rect=await p.locator("#graph-svg").boundingBox()
  const blockers=await p.locator(".perspective-controls:visible,#path-report:visible").evaluateAll(es=>es.map(e=>e.getBoundingClientRect().toJSON()))
  const seen=nodes.map(n=>({...n,displayed:n.x>=rect.x && n.x<=rect.x+rect.width && n.y>=rect.y && n.y<=rect.y+rect.height && blockers.every(b=>n.x<b.left||n.x>b.right||n.y<b.top||n.y>b.bottom)}))
  console.log(width,name,seen.map(n=>[n.id,Math.round(n.x),Math.round(n.y),n.displayed]),links.map(l=>[l.count,l.opacity]))
  rows.push({name,width,seen,links,rect,blockers})
  fs.writeFileSync(root+"/positions.json",JSON.stringify(rows,null,2))
  await p.screenshot({path:root+"/"+name+width+".jpg",quality:92})
  await p.getByRole("button",{name:"2D",exact:true}).click()
  await p.waitForTimeout(1800)
  await p.screenshot({path:root+"/again"+name+width+".jpg",quality:92})
  await p.close()
 }
}
}finally{await browser.close()}
