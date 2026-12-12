/** Capture the package study and payments estate with the same projected solids as the Explorer. */
import {readFileSync, writeFileSync} from "node:fs"
import {resolve} from "node:path"
import {pathToFileURL} from "node:url"

const load = path => import(pathToFileURL(resolve("packages", path + ".ts")).href)
const { plan } = await import(pathToFileURL(resolve("tests/e2e/package-board.ts")).href)
const view = "explorer/src/client/"
const world = view + "views/worldMap/"
const { parseBoard } = await load("engine/src/live-docs/board")
const { deriveBoardGraph } = await load("engine/src/live-docs/boardGraph")
const { buildWorldModel } = await load(world + "model")
const { compressSnapshot, DEFAULT_SNAPSHOT } = await load(view + "persistence/compressed-url-state")
const { PAPER, GRAPHITE_VIVID } = await load(view + "palette")
const { cuboidFaces, project, shade } = await load(world + "projection")
const { placePiece, UNIT } = await load(world + "layout")

const round = n => Math.round(n * 1000) / 1000
const pivot = { x:0, y:0 }
const cameras = []
for (const heading of [18,108,198,288,5,95,185,275]) {
  const camera = { theta:(heading - 45)*Math.PI/180, phi:(heading%90===5?61:37)*Math.PI/180 }
  const movement = Array.from({length:25}, (_,i)=>{
    const a=i/24
    const view={theta:camera.theta-(heading%90)*Math.PI/180*a,phi:camera.phi*(1-a)+Math.PI/2*a}
    const unit = (x,y,z)=>project(view,pivot,x,y,z).map(round)
    return [unit(UNIT,0,0),unit(0,UNIT,0),unit(0,0,UNIT)]
  })
  const solids = {}
  for (const shape of ["cube", "tile", "sheet", "cloud", "drum"]) {
    const piece = placePiece("",shape,[0,0])
    piece.z0=0
    if (piece.form === "block") {
      const faces = cuboidFaces(camera,pivot,piece).slice(3)
      solids[shape] = faces.map(face => ({light: round(shade(camera, face.normal)), points:face.points}))
    } else {
      solids[shape] = {r:piece.r,h:piece.h}
    }
  }
  cameras.push({solids,movement})
}
const boards = {}
const links = (path,kind,id) => !path ? id : path + "?s=" + compressSnapshot({...DEFAULT_SNAPSHOT,view:"world",worldMap:{layout:"flow",pinned:{kind,id}}})
for (const [name, path] of [["repository",""],["estate","samples/estate/"]]) {
  const {board,graph} = JSON.parse(readFileSync(resolve(process.argv[2] || "dist/explorer", path, "explorer-data.json"),"utf8"))
  const parsed = parseBoard(name==="repository"? plan : board.text)
  const model = buildWorldModel(parsed,deriveBoardGraph(parsed,graph,board.path),graph)
  if (model.issues.length) throw Error(model.issues.join("\n"))
  const pieces = model.pieces.map(({name,kind,shape,region,files,folder,imagined})=>({
    name,kind,shape,region,files:files.length,folder,imagined,pos:model.positions.get(name),href:links(path,"piece",name)
  }))
  // This comparison counted the references in source and tests together on each package link.
  const joined = new Map()
  for (const {id,from,to,basis,door,over,lines} of model.roads) {
    const key = id.replace(/:incidental$/, "")
    const road = joined.get(key) ?? {from,to,basis,door:door?.name,over,count:0,href:links(path,"road",id)}
    road.count+=lines.length
    joined.set(key,road)
  }
  const roads = [...joined.values()]
  boards[name] = {title:model.title,pieces,roads,regions:model.regions,crossings:model.crossings}
  console.log(name,pieces.length,roads.length,roads.reduce((s,r)=>s+r.count,0))
}
const pack = {boards,cameras,colors:[PAPER.world.light,GRAPHITE_VIVID.world.dark]}
writeFileSync(new URL("boards.js",import.meta.url),"// Built from local Explorer data by pack.mts.\nconst atlas = "+JSON.stringify(pack)+"\n")
