/** Package this comparison and its captured board facts into one file that works without a server. */
import {readFileSync, writeFileSync} from "node:fs"
const destination=process.argv[2]
if(!destination)throw Error('Pass the output HTML file as the first argument')
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const html=read('index.html')
  .replace('<link rel="stylesheet" href="study.css">',()=>'<style>\n'+read('study.css')+'\n</style>')
  .replace(/<script src="(boards|study)\.js"><\/script>/g,(_,name)=>'<script>\n'+read(name+'.js').replace(/<\/script/gi,'<\\/script')+'\n</script>')
writeFileSync(destination,html)
