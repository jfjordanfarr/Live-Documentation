// A clip changes the journey being watched. A drawing changes only how the same instant looks.
const byId=id=>document.getElementById(id)
const data=JSON.parse(byId('recordings').textContent)
const clip=byId('clip'), play=byId('play'), speed=byId('speed'), frame=byId('frame')
const main=document.querySelector('main')
const buttons=[...document.querySelectorAll('nav button')]
let version=2, last=0, timer=0, direction=1
let images
function loadImages(){
  images=data[version][clip.selectedIndex].map(jpeg=>{
    const img=new Image()
    img.alt=clip.value+' · '+buttons[version].textContent
    img.src='data:image/jpeg;base64,'+jpeg
    return img
  })
  paint()
}
function paint(){
  main.replaceChildren(images[frame.valueAsNumber])
  document.querySelector('output').textContent=(32*frame.valueAsNumber)+' ms'
}
function choose(i){
  version=i
  buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)))
  loadImages()
}
function stop(){
  cancelAnimationFrame(timer)
  timer=0
  play.textContent='Play'
}
function tick(now){
  const dt=Number(speed.value)*32
  if(now-last>=dt){
    const n=frame.valueAsNumber+direction
    if(n<0||n>31){
      direction*=-1
      last=now+280
    }else{
      last+=dt
      frame.value=n
      paint()
    }
  }
  timer=requestAnimationFrame(tick)
}
function toggle(){
  if(timer)return stop()
  last=performance.now()
  play.textContent='Pause'
  timer=requestAnimationFrame(tick)
}
buttons.forEach((b,i)=>b.addEventListener('click',()=>choose(i)))
clip.addEventListener('change',loadImages)
frame.addEventListener('input',()=>{stop();paint()})
play.addEventListener('click',toggle)
function scrub(e){
  const box=main.getBoundingClientRect()
  frame.value=Math.round((e.clientX-box.left)*31/box.width)
  paint()
}
main.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return
  stop()
  main.setPointerCapture(e.pointerId)
  scrub(e)
})
main.addEventListener('pointermove',e=>{if(main.hasPointerCapture(e.pointerId))scrub(e)})
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.target instanceof HTMLSelectElement)return
  if(e.code==='Space'&&e.target!==play){
    e.preventDefault()
    if(!e.repeat)toggle()
  }
  if(/^[123]$/.test(e.key))choose(Number(e.key)-1)
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault()
    stop()
    frame.value=frame.valueAsNumber+(e.key==='ArrowRight'?1:-1)
    paint()
  }
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
choose(version)
