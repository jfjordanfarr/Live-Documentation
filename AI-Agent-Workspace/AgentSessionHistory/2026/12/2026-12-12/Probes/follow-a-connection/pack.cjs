// Keep both drawings of each file together. Refuse a different set, duplicate cards or a shell standing in for a file.
const fs = require("node:fs")
const rows = []
for(let i=0;i<12;i++){
  const d = JSON.parse(fs.readFileSync(process.argv[2]+"/"+i+".json"))
  const {subject, cards, bodies} = d
  if(!d.before.includes('Flow') || !d.after.includes('Flow') || !d.before.includes('3D') || !d.after.includes('2D')) throw Error(subject)
  const map = new Map(bodies.map(n=>[n.id,n]))
  if(map.size !== bodies.length || cards.length !== map.size || new Set(cards.map(c=>c.id)).size !== map.size) throw Error(subject+' unequal sets')
  const base = i<6?'samples/estate/':''
  const graph = JSON.parse(fs.readFileSync('dist/explorer/'+base+'explorer-data.json','utf8')).graph
  const {outbound,inbound} = graph.files[subject]
  const files=cards.map(c=>{
    const b=map.get(c.id)
    if(!b || c.column===undefined || !c.zoom) throw Error('unmatched '+c.id)
    return [c.id, +c.column, c.w,c.h, c.x/c.zoom,c.y/c.zoom,b.world.x,b.world.y,b.world.z,b.x,b.y,b.screenRadius, (outbound.includes(c.id)?1:0)+(inbound.includes(c.id)?2:0)].map(n=>typeof n==='number'? +n.toFixed(4):n)
  })
  rows.push({subject,files})
}
const lead = '// Flow pairs at 1440 × 900. File, column, card width and height, unscaled card centre x and y, body x y z, screen x y radius, outbound (1) and inbound (2) from subject.\n'
fs.writeFileSync(process.argv[3],lead+'const captures = [\n'+rows.map(r=>'  '+JSON.stringify(r)).join(',\n')+'\n]\nif (typeof module !== "undefined") module.exports = captures\n')
