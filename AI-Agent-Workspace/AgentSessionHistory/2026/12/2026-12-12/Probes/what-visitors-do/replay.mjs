// Check whether the picture after the second click still describes the map six seconds later.
// Runs inside scripts/browser-lane.mjs against the existing browser window used for visitors.
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error('Use scripts/browser-lane.mjs')
const folder = resolve(process.argv[2])
const window = spawn(process.execPath, ['AI-Agent-Workspace/scripts/playtest/browser-window.mjs',
  '--start','http://127.0.0.1:8999/samples/estate/', '--record',folder, '--after-each', '--disable-search','--cursor','--max-actions','30'],
  {stdio:['pipe','pipe','inherit']})
const lines = createInterface({input:window.stdout})[Symbol.asyncIterator]()
let id=0
async function call(name,args={}) {
  window.stdin.write(JSON.stringify({jsonrpc:'2.0',id:++id,method:'tools/call',params:{name,arguments:args}})+'\n')
  const answer=JSON.parse((await lines.next()).value)
  if(!answer.result?.content.some(c=>c.type==='image')) throw Error('Missing image at '+id)
  console.log(name,id,new Date().toISOString())
}
try {
  await call('look')
  await call('click',{x:709,y:330})
  await call('click',{x:364,y:740})
  await wait(6000)
  await call('look')
} finally { window.stdin.end() }
