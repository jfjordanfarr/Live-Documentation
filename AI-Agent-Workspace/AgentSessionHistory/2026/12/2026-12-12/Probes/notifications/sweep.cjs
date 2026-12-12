// Compare the drawn connections with their source records, including records without a crossing on any board.
const root=process.cwd()+"/"
const {explorerGraphOf}=require(root+"packages/explorer/src/shared/graph")
const {referenceIndex,referenceKey}=require(root+"packages/explorer/src/client/reference")
const {wireLine}=require(root+"packages/engine/src/live-docs/boardGraph")
const {isDocumentArchetype}=require(root+"packages/engine/src/config/liveDocumentationConfig")
for (const site of process.argv.slice(2)){
 const {graph}=require(root+site+"/explorer-data.json")
 const index=referenceIndex(graph)
 const {links}=explorerGraphOf(graph)
 const missing=[],unmatched=[],seen=new Set(),pairs=new Map()
 let edges=0,matched=0,duplicates=0,drawn=0,citations=0,parallel=0,most=0
 for (const {source, target, sourceSymbol, targetSymbol, referenceCount, kind} of links) {
  if(kind==='related-doc'||kind==='cited-by'){citations++;continue}
  const id=JSON.stringify([source,target,sourceSymbol,targetSymbol])
  if(!pairs.has(id))pairs.set(id,{link:{sourceId:source,targetId:target,sourceSymbol,targetSymbol},count:0})
  pairs.get(id).count+=referenceCount
 }
 for (const {link,count} of pairs.values()){
  const lines=index.forLink(link)
  if(lines.length!==count)unmatched.push({link,count,lines})
  if(lines.length>1)parallel++
  most=Math.max(most,lines.length)
  drawn+=lines.length
  for(const line of lines){
   const key=referenceKey(line)
   if(seen.has(key))duplicates++
   seen.add(key)
  }
 }
 for(const file of Object.values(graph.files)){
  if(isDocumentArchetype(file)) continue
  for(const edge of file.edges){
   if(!edge.to||edge.to===file.codePath||isDocumentArchetype(graph.files[edge.to]))continue
   edges++
   const line=wireLine(file.codePath,edge)
   const key=referenceKey(line)
   const active=index.find(file.codePath,key)
   if(active&&seen.has(key))matched++
   else missing.push(line)
  }
 }
 console.log(site,JSON.stringify({edges,matched,drawn,parallel,most,duplicates,citations,missing:missing.length,unmatched:unmatched.length}))
 if(missing.length||unmatched.length){console.log(JSON.stringify({missing:missing.slice(0,2),unmatched:unmatched.slice(0,2)}));process.exitCode=1}
}
