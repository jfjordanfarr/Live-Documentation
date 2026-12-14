// Start from the estate.fpk and Parallel.md produced by compare.cjs. Make the same map in both orders.
const {join, resolve} = require('node:path')
const {readFileSync, writeFileSync, copyFileSync, mkdirSync} = require('node:fs')
const {execFileSync} = require('node:child_process')
const assert = require('node:assert/strict')
const {parseBoard,renderBoard,lintBoard} = require(resolve('packages/engine/src/live-docs/board.ts'))
const out=resolve(process.argv[2])
mkdirSync(join(out,'.live-documentation'),{recursive:true})
copyFileSync(join(out,'estate.fpk'),join(out,'.live-documentation','scan.fpk'))
const pair=parseBoard(readFileSync(join(out,'Parallel.md'),'utf8'))
const [crossing,https,sftp]=pair.connections
const extra=[{...crossing,over:'VPN'},{...https,door:'GET api/payments/{paymentId}'},{...https,door:'POST api/payments'},{...https,dependency:true},{...sftp,dependency:true},{...sftp,over:'métro: 50% & "<test>"'}]
const cases={Parallel: pair.connections, Reversed: [crossing,sftp,https], Choices:[...pair.connections,...extra]}
console.log('map\tdeclarations\tCLI declared\ttransports')
for (const [name,connections] of Object.entries(cases)) {
  const text=renderBoard({...pair,connections})
  const b=parseBoard(text)
  assert.deepEqual(lintBoard(b),[])
  const file = name+'.md'
  writeFileSync(join(out,file),text)
  const run=(tool, ...args) => execFileSync('npm',['run','-s','live-documentation:'+tool,'--','--workspace',out,...args],{encoding:'utf8'})
  const json=JSON.parse(run('board',join(out,file),'--json'))
  const declared=json.wires.filter(w=>w.basis==='declared')
  assert.equal(declared.length,connections.length)
  console.log([name,connections.length,declared.length,declared.map(w=>w.over).join(',')].join('\t'))
  run('visualize','--from-stored-form',join(out,'estate.fpk'),'--single-file',join(out,name+'.html'),'--history','none','--read-only','--board',file)
}
