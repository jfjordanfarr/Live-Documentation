// Only the frozen copy of the Payments walkthrough changes. The normal Explorer keeps its zoom controls.
const fs=require("node:fs")
const {join}=require("node:path")
module.exports=cwd=>{
  const client=join(cwd,"packages/explorer/src/client")
  function change(name,from,to){
    const path=join(client,name+".ts"),source=fs.readFileSync(path,"utf8")
    if(source.split(from).length!==2)throw Error(name+" changed around "+from)
    fs.writeFileSync(path,source.replace(from,to))
  }
  fs.copyFileSync(join(__dirname,"depth.ts"),join(client,"views/depth.ts"))
  fs.appendFileSync(join(client,"styles/journey.css"),"\n"+fs.readFileSync(join(__dirname,"depth.css"),"utf8"))
  change("brief",'  if(!new URLSearchParams(location.search).get("s")&&!location.hash.includes("s=")){','  { document.body.dataset.depth="loading";')
  change("brief","    if (anchor) {",'    if(!anchor) void api.open(at(gateway,tunnel),{isolate:true});\n    if (anchor) {')
  change("index","        if (first) await travel.travel(undefined, first, apply, options?.via);\n        else await apply();",
    "        await apply();\n        if (first) travel.depth(first);")
  change("views/semantic-travel","import { foldInRoom }",'import { installDepth } from "./depth";\nimport { foldInRoom }')
  change("views/semantic-travel","    preview, travel, cancel, moving:",`    depth(file:string){
      const lens=mount(), r=room??=createTravelRoom(tuning(),lens,board.api!);
      installDepth(board,lens,r,piece(file)!,file,centred);
    },
    preview, travel, cancel, moving:`)
  change("views/travel-room","function draw(progress: number)","function draw(progress: number, zoom=1)")
  change("views/travel-room","const distance=initialDistance*(finish/initialDistance)**t;","const distance=initialDistance*(finish/initialDistance)**t/zoom;")
  change("views/travel-room","const scale=initialScale*(finalScale/initialScale)**t;","const scale=initialScale*(finalScale/initialScale)**t*zoom;")
}
