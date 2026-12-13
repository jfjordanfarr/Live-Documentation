// Build the guided study separately from the checkout. Preserve the exact scan in the preceding brief.
const fs = require('node:fs')
const {join,resolve} = require('node:path')
const {execFileSync}=require('node:child_process')
const revision='5cbc4f1d975b4518da022d18403448bb9066346d'
const steps=require('./steps.json')
function excerpts(temp) {
  function quote(file,start,end,caption){
    const code=execFileSync('git',['show',revision+':tests/integration/programs/csharp/estate/'+file],{encoding:'utf8'})
    const lines = code.split(/\r?\n/).slice(start-1,end)
    if(lines.length !== end-start+1) throw Error(file)
    const indent = Math.min(...lines.filter(l=>l.trim()).map(l=>l.search(/\S/)))
    return {file,start,end,caption,code:lines.map(l=>l.slice(indent)).join('\n')}
  }
  const notes=steps.map(([id,out,a,b,back,c,d,file])=>({id,out:quote(id,a,b,out),reply:back?quote(file||id,c,d,back):null}))
  // Read the implementation behind a declaration at the stop where it matters.
  const more=(index,key,...extra)=>notes[index][key].related=extra.map(([file,start,end])=>quote(file,start,end))
  more(3,"out",["Gateway/GatewaySettings.cs",8,12])
  more(4,"out",["Gateway/Wcf/HubProxy.cs",20,23])
  more(5,"out",["Hub/App.config",5,7])
  more(6,"out",["Gateway/Web.config",4,5],["Hub/ServiceRouting.cs",6,10],["Hub/PaymentHub.cs",26,28])
  more(8,"reply",["PaymentService/PaymentService.cs",29,43])
  more(7,"reply",["Contracts/IPaymentService.cs",7,10],["Contracts/PaymentResult.cs",7,11])
  more(6,"reply",["Hub/PaymentHub.cs",26,32])
  more(5,"reply",["Contracts/IPaymentHub.cs",11,14])
  more(4,"reply",["Gateway/Wcf/HubProxy.cs",22,26])
  more(2,"reply",["Portal/Models/PaymentResultModel.cs",4,8])
  more(0,"reply",["Portal/Models/PaymentResultModel.cs",4,8])
  fs.writeFileSync(join(temp,'source/packages/explorer/src/client/excerpts.json'),JSON.stringify(notes,null,2))
}
async function build(revise){
  fs.mkdirSync('AI-Agent-Workspace/tmp',{recursive:true})
  const temp=fs.mkdtempSync(resolve('AI-Agent-Workspace/tmp/brief-'))
  const outputFile=resolve(process.argv[2]||"dist/Journeys/Start.html")
  fs.mkdirSync(require("node:path").dirname(outputFile),{recursive:true})
  try{
    const archive=execFileSync('git',['archive',revision,'tsconfig.base.json','packages/engine/grammars',
      ...['engine','explorer','stored-form','generator'].flatMap(pkg=>['src','package.json','tsconfig.json'].map(file=>join('packages',pkg,file)))],
      {maxBuffer:48*1024*1024})
    const cwd=join(temp,'source')
    fs.mkdirSync(cwd)
    execFileSync('tar',['-xf','-'],{cwd,input:archive})
    execFileSync('patch',['-p1','-i',join(__dirname,'journey.patch')],{cwd})
    // The motion comparisons open with the same skins. Keep the original brief reproducible too.
    const variant=process.argv[3]
    if(variant){
      const replace=(file,before,after)=>{
        const path=join(cwd,'packages/explorer/src/client',file)
        const text=fs.readFileSync(path,'utf8')
        if(text.split(before).length!==2) throw Error('Expected one matching line in '+file)
        fs.writeFileSync(path,text.replace(before,after))
      }
      replace('panels/frame.ts','skins.checked = false;', 'document.body.classList.add("travel-skins");')
      const stages=['room','cells','rim']
      if(variant==='time') replace('views/semantic-travel.ts','area,resolve,440);','area,resolve,1000);')
      else if(variant!=='first'){
        const glass=variant==='glass'
        const sky=glass||variant==='sun'||variant==='moon'
        const base=sky||variant==='depth'||variant==='flat'?'cells':variant
        if(!stages.includes(base)) throw Error('Choose first, time, room, cells, rim, flat, depth, sun, moon or glass')
        for(const stage of stages.slice(0,stages.indexOf(base)+1))
          execFileSync('patch',['-p1','-i',join(__dirname,'motion',stage+'.patch')],{cwd})
        if(variant==='flat') replace('views/semantic-travel.ts','area,resolve,1000,','area,resolve,1600,')
        if(variant==='depth'||sky){
          for(const part of sky?['plane','bearing','sky']:['plane','bearing'])
            execFileSync('patch',['-p1','-i',join(__dirname,'depth',part+'.patch')],{cwd})
          // Paired offline openings. Neither changes the reader's saved sky.
          if(glass){
            const client=join(cwd,'packages/explorer/src/client')
            const study=join(__dirname,'glass')
            execFileSync('patch',['-p1','-i',join(study,'board.patch')],{cwd})
            for(const file of ['field.ts','glass.ts','interior.ts','angle.ts'])fs.copyFileSync(join(study,file),join(client,'views',file))
            fs.appendFileSync(join(client,'styles/brief.css'),'\n'+fs.readFileSync(join(study,'glass.css'),'utf8'))
            // Test the existing buoyancy term on disconnected files in the study alone.
            replace('views/forceGraphPolarity.ts','export interface FlowPolaritySettings {',
              'export interface FlowPolaritySettings {\n  singles?: boolean;')
            replace('views/forceGraphLayout.ts','{ componentBuoyancyStiffness: 1.4',
              '{ singles: !!ps.singles, componentBuoyancyStiffness: 1.4')
            replace('views/forceGraphPhysics.ts','  componentBuoyancyStiffness?: number;',
              '  singles?: boolean;\n  componentBuoyancyStiffness?: number;')
            replace('views/forceGraphPhysics.ts','if (group.length < 2) continue;\n          let wSum = 0;',
              'if (group.length < 2 && !polarity.singles) continue;\n          let wSum = 0;')
            if(process.argv[4]==='measure'){
              execFileSync(process.execPath,['--import','tsx',join(study,'measure.cjs'),cwd],{stdio:'inherit'})
              return
            }
          }else if(sky) replace('views/worldMap/controller.ts','const stored = window.localStorage.getItem(WORLD_THEME_STORAGE_KEY);',
            'const stored: string = "'+(variant==='sun'?'light':'dark')+'";')
        }
      }
    }
    fs.copyFileSync(join(__dirname,'../cells/form.mjs'),join(cwd,"packages/explorer/src/client/views/form.js"))
    excerpts(temp)
    revise?.(cwd)
    fs.copyFileSync(join(__dirname,'check.json'),join(temp,'check.json'))
    execFileSync(process.execPath,['node_modules/typescript/bin/tsc','-p',join(temp,'check.json'),'--pretty','false'],{stdio:'inherit'})
    const {buildScannerHtml}=require(join(cwd,'packages/explorer/src/shared/scannerBuilder.ts'))
    await buildScannerHtml({outputFile,readOnly:true,embedScan:savedScan("dist/Branches/Estate.html")})
    console.log(outputFile)
  }finally{fs.rmSync(temp,{recursive:true})}
}
function savedScan(file){
  const source=fs.readFileSync(file,"utf8")
  const block=name=>source.match(new RegExp('id="live-docs-'+name+'"[^>]*>([^<]+)'))[1]
  const meta=JSON.parse(block("scan-meta"))
  delete meta.source
  delete meta.readOnly
  return {bytes:Buffer.from(block("stored-scan"),"base64"),meta}
}
module.exports={savedScan,build}
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1})
