// Begin with the same missing tests on both builds, using the public view encoding.
const {resolve}=require('node:path')
const {compressSnapshot,DEFAULT_SNAPSHOT}=require(resolve('packages/explorer/src/client/persistence/compressed-url-state.ts'))
const start = 'packages/explorer/src/client/errors.ts'
const question = 'Repository.html?' + new URLSearchParams({s:compressSnapshot({...DEFAULT_SNAPSHOT,view:'map',perspective:'2d',selectedNodeId:start,pinSet:{entries:[{nodeId:start,symbol:'*'}]},filters:{showCode:true,showTests:false,showAssets:true,showDocs:true,showUnsupported:true}})})
module.exports = {question}
