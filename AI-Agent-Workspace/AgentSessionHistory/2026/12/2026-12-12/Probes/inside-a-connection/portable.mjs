// Make a single-file copy for a reader without a web server. Run from the repository root.
import fs from "node:fs"
const read=name=>fs.readFileSync(new URL(name,import.meta.url),"utf8")
const html=read("index.html")
  .replace('<link rel="stylesheet" href="study.css">',()=>"<style>"+read("study.css")+"</style>")
  .replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>"<script>"+read(name).replace(/<\/script/gi,"<\\/script")+"</script>")
fs.mkdirSync("dist",{recursive:true})
fs.writeFileSync("dist/inside-a-connection.html",html)
