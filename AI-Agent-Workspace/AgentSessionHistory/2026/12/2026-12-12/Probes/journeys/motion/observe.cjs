// Test each painted centre against the canvas path used for the folder in that same frame.
module.exports=()=>{
const ctx=CanvasRenderingContext2D.prototype, clear=ctx.clearRect, arc=ctx.arc, fill=ctx.fill
window.framesOfFold=[]
ctx.clearRect=function(...args){
  const layer=this.canvas.closest('.perspective-transition')
  if(layer) {
    window.spheres=[];window.envelope=null
    window.lastFold={file:document.getElementById('travel-room').dataset.file,ids:JSON.parse(layer.dataset.projectedIds??"null"),folder:layer.dataset.folderRims,alpha:Number(layer.style.opacity),spheres:window.spheres}
    window.framesOfFold.push(window.lastFold)
  }
  return clear.apply(this,args)
}
ctx.fill=function(...args){
  if(this.canvas.closest('.perspective-transition') && args[0] instanceof Path2D){
    window.envelope={path:args[0],transform:this.getTransform(),opacity:this.globalAlpha}
    window.lastFold.opacity=this.globalAlpha
  }
  return fill.apply(this,args)
}
ctx.arc=function(x,y,r,...args){
  const layer=this.canvas.closest('.perspective-transition')
  if(layer){
    window.lastFold.fold=Number(layer.dataset.wireFold)
    const w=window.envelope
    if(w){this.save();this.setTransform(w.transform)}
    const inside=w?this.isPointInPath(w.path,x*devicePixelRatio,y*devicePixelRatio):null
    window.spheres?.push({x,y,r,inside,a:this.globalAlpha})
    if(w)this.restore()
  }
  return arc.call(this,x,y,r,...args)
}
}
