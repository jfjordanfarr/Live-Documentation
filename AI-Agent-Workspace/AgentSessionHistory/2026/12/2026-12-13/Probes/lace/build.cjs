// Add an isolated sheet and one hash-authorized script to an otherwise intact read-only Explorer.
const fs=require("node:fs"),{join}=require("node:path")
const {createHash}=require("node:crypto")
const {compressSnapshot,DEFAULT_SNAPSHOT}=require(join(process.cwd(),"packages/explorer/src/client/persistence/compressed-url-state.ts"))
const read=f=>fs.readFileSync(join(__dirname,f),"utf8")
const example=(file,symbol)=>"?s="+compressSnapshot({...DEFAULT_SNAPSHOT,view:"map",perspective:"2d",localLayout:"flow",
 selectedNodeId:file,layout:{localMap:{arrival:"reading"}},pinSet:{entries:[{nodeId:file,symbol}]},descriptions:false})
const urls=[
 example("packages/explorer/src/client/views/forceGraphLighting.ts","WorldSky"),
 example("packages/explorer/src/client/views/worldMap/projection.ts"),
 example("vitest.config.ts")
]
const code=read("lace.js").replace("__START__",JSON.stringify(urls))
const hash=createHash("sha256").update(code).digest("base64")
const html=fs.readFileSync(process.argv[2],"utf8")
if(!html.includes("script-src 'sha256-")||!html.includes('<section id="path-report"'))throw Error("reader structure")
const result=html.replace("script-src ","script-src 'sha256-"+hash+"' ")
 .replace("</head>",()=>"<style>"+read("lace.css")+"</style></head>")
 .replace('<section id="path-report"',()=>read("controls.template")+'\n<section id="path-report"')
 .replace('<script id="live-docs-stored-scan"',()=>"<script>"+code+'</script>\n<script id="live-docs-stored-scan"')
fs.mkdirSync("dist/Lace",{recursive:true})
fs.writeFileSync("dist/Lace/Start.html",result)
console.log(urls)
