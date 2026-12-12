// Build comparison pages without editing any shipped asset. Keep the same solver for placements on the page and in its worker.
import {build} from 'esbuild'
import fs from 'node:fs'
import {resolve} from 'node:path'
const [folder,output,...prices]=process.argv.slice(2)
if (!output || !prices.length) throw Error('Pass a capture directory, new output directory and weights')
const cameras=fs.readFileSync(folder+'/camera.json','utf-8')
const client='packages/explorer/src/client'
const before='  const ranking = rankByNetworkSimplex(count, constraints);'
// One-sided penalty. Give the two centres at least 12 pixels' separation in the recorded order when
// possible. The auxiliary point rests at the first centre or 12 above the second, whichever is higher.
// Only its distance to the first is priced. These constraints can never force a different stacking order.
const penalty=`
  const previous=deck.find(record=>input.heights.has(record.subject)
    && Object.keys(record.y).every(id=>input.heights.has(id)))
  if (!previous) throw Error("No matching camera for "+[...input.heights.keys()].join(','))
  const center=id=>Math.round(height(id)/2)
  const subject=previous.subject
  for (const [id,screenY] of Object.entries(previous.y)) {
    if (screenY===previous.y[subject]) continue
    const [a,b]=screenY<previous.y[subject]?[id,subject]:[subject,id]
    const aux=node("trial:"+id)
    constraints.push({tail:aux,head:itemNode(a),delta:-center(a),weight:Math.round(PRICE*WIRE_WEIGHT)})
    constraints.push({tail:aux,head:itemNode(b),delta:12-center(b),weight:0})
  }
`
for(const cost of prices.map(Number)){
  if(!Number.isFinite(cost)||cost<0) throw Error('Expected a non-negative weight')
  const options={bundle:true,write:false,format:'iife',platform:'browser',target:'es2022',minify:true,
    tsconfig:client+'/tsconfig.json',plugins:[{name:'placement',setup(api){
      if(cost) api.onLoad({filter:/[\\/]branch-placement\.ts$/},args=>{
        const code=fs.readFileSync(args.path,'utf-8')
        if(code.split(before).length!==2) throw Error('Placement changed')
        return {loader:'ts',contents:'const deck='+cameras+'\nconst PRICE='+cost+'\n'+code.replace(before,penalty+before)}
      })
    }}]}
  const worker=await build({...options,entryPoints:[client+'/views/localView/layout-worker-entry.ts']})
  const page=await build({...options,entryPoints:[client+'/index.ts'],define:{LAYOUT_WORKER_SCRIPT:JSON.stringify(worker.outputFiles[0].text)}})
  for (const site of ['', 'samples/estate/']){
    const source='dist/explorer/'+site
    const target=resolve(output,String(cost),site)
    fs.mkdirSync(target+'/static',{recursive:true})
    for(const file of ['index.html','explorer-data.json','static/styles.css','explorer-history.fpk']){
      if(fs.existsSync(source+file)) fs.copyFileSync(source+file,target+'/'+file)
    }
    fs.cpSync(source+'static/styles',target+'/static/styles',{recursive:true})
    fs.writeFileSync(target+'/static/index.js',page.outputFiles[0].text)
  }
  console.log('Built',cost)
}
