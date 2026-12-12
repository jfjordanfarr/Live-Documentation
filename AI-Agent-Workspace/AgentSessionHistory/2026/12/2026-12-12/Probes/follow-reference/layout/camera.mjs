// Measure all the same files through the actual 3D camera. Run this separately from building any trial bundles.
import {chromium} from 'playwright'
import lz from 'lz-string'
import fs from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import deck from '../../follow-a-connection/measurements.js'

if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error('Use the browser lane')
const {observeGraph,renderedNodes}=await import(pathToFileURL(resolve('tests/e2e/force-graph-observation.ts')))
const [folder,base='http://127.0.0.1:8999/']=process.argv.slice(2)
fs.mkdirSync(folder,{recursive:true})
const camera=[]
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
  for(const [id,{subject}] of deck.entries()){
    const site=id<6?'samples/estate/':''
    const {inbound,outbound}=JSON.parse(fs.readFileSync('dist/explorer/'+site+'explorer-data.json')).graph.files[subject]
    const files=new Set([subject,...inbound,...outbound])
    const folders=new Set([''])
    for(const f of files){
      const path=f.split('/').slice(0,-1)
      for(let i=1;i<=path.length;i++) folders.add(path.slice(0,i).join('/'))
    }
    const snapshot={v:3,n:subject,p:[{n:subject,s:'*'}],q:'3d',z:'flow',k:[...folders]}
    const url=base+site+'?s='+lz.compressToEncodedURIComponent(JSON.stringify(snapshot))
    const page=await browser.newPage({viewport:{width:1440,height:900}})
    try {
      await observeGraph(page)
      await page.goto(url)
      await page.waitForFunction(()=>window.renderedGraph && document.querySelector('#graph-svg')?.getAttribute('aria-busy')==='false')
      await page.waitForTimeout(1350)
      await page.waitForSelector('#graph-svg[aria-busy="false"]')
      const points=(await renderedNodes(page)).filter(n=>n.opacity>0)
      const y=Object.fromEntries(points.map(n=>[n.id,Math.round(n.y*10)/10]))
      console.log(subject,files.size,points.length)
      if(points.length!==files.size||[...files].some(f=>!(f in y))) throw Error('Different sets '+JSON.stringify({y,files:[...files]}))
      await page.screenshot({path:folder+'/'+id+'-camera.jpg',quality:90})
      camera.push({id,subject,site,y})
      fs.writeFileSync(folder+'/camera.json',JSON.stringify(camera,null,2))
    } finally {await page.close()}
  }
} finally {await browser.close()}
