// Switch between the three one-second folds on the same frame, using the actual stepped recordings.
const {readFileSync:read,writeFileSync:write}=require('node:fs')
const {join}=require('node:path')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const [destination,...folders]=process.argv.slice(2)
assert.equal(folders.length,3)
let baseline
const frames=folders.map(folder=>{
  const rows=JSON.parse(read(join(folder,'crossings.json')))
  const parts=[]
  for(const [i,row] of rows.entries()){
    if(row.stage!=='fold')continue
    if(rows[i-1].stage!=='fold')parts.push([])
    parts.at(-1).push(row)
  }
  assert.deepEqual(parts.map(r=>r.length),[32,32,32,32])
  const track=parts.map(part=>part.map(({frame,trip,file,step,fold})=>[frame,trip,file,step,fold]))
  if(baseline)assert.deepEqual(track,baseline)
  baseline=track
  return parts.map(part=>part.map(({frame})=>read(join(folder,String(frame).padStart(4,'0')+'.jpg'),'base64')))
})
const script=read(join(__dirname,'scrub.js'),'utf8')
const sha=createHash('sha256').update(script).digest('base64')
write(destination,`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Payments · Follow the folder</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${sha}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<style>
*{box-sizing:border-box}
:root{color-scheme:dark;font:15px/1.4 system-ui,sans-serif;background:#121317;color:#e5e9ef;accent-color:#cae6f4}
body{margin:auto;display:grid;min-height:100vh;min-height:100svh;align-content:center;max-width:1100px}
header,footer,nav{display:flex;align-items:center;gap:8px}
header,footer{justify-content:space-between;padding:14px 16px;flex-wrap:wrap}
nav{gap:3px;background:#101114;border-radius:10px;border:1px solid #383f49;padding:3px}
button,select{background:#1d2127;border:1px solid #434c56;border-radius:7px;color:inherit;cursor:pointer;padding:7px 12px;min-height:38px;font:inherit}
nav button{background:transparent;border:1px solid transparent;color:#c0c8d2}
button[aria-pressed=true]{border-color:#708497;background:#374655;color:white}
button:hover,select:hover{background:#323a43}
:focus-visible{outline:2px solid #def2fc;outline-offset:2px}
main{overflow:hidden;aspect-ratio:1100/580;position:relative;background:#202020;cursor:ew-resize;touch-action:pan-y pinch-zoom}
img{position:absolute;top:-25.862069%;width:100%;display:block;pointer-events:none;user-select:none}
output{font-variant-numeric:tabular-nums;min-width:6ch;text-align:right;color:#cad4df}
input{flex:1;min-width:65px;cursor:ew-resize;height:32px;margin:0}
#play{min-width:76px}
@media(max-width:620px){
header,footer{padding:10px 8px}
select#clip,nav{width:100%}
nav button{flex:1;padding:6px 4px}
body{font-size:14px}
#play{min-width:64px}
}
@media(max-height:620px) and (orientation:landscape){
body{width:max(500px,calc((100svh - 112px)*1.89655));max-width:100vw}
header,footer{padding:3px 8px}
nav button{padding-inline:8px}
}
</style>
<body>
<header>
<select id="clip" aria-label="Part of the POST journey">
<option>3 · Leaving Portal</option>
<option>4 · Entering Gateway</option>
<option>20 · Leaving Gateway</option>
<option>21 · Returning to Portal</option>
</select>
<nav aria-label="Compare the same instant">
<button title="1 · Follow the filename">Filename</button>
<button title="2 · Carry the other files too">Cells</button>
<button title="3 · Follow the folder boundaries too">Folders</button>
</nav>
</header>
<main title="Drag to scrub through the recording"></main>
<footer>
<button id="play" title="Space to play or pause">Play</button>
<input id="frame" type="range" min="0" max="31" value="15" aria-label="Frame of the transition">
<output for="frame"></output>
<select id="speed" aria-label="Playback speed"><option value="4">¼×</option><option value="2">½×</option><option value="1">1×</option></select>
</footer>
<script type="application/json" id="recordings">${JSON.stringify(frames)}</script>
<script>${script}</script>
</body>
</html>`)
