// Move the same button between drawings so a chosen file remains identifiable through a change of layout.
const byId = id => document.getElementById(id)
const plot = byId('plot'), example = byId('example'), track = byId('track')
const layouts = [
  ['camera','3D camera','Where the spheres appeared on screen.'],
  ['overhead','Overhead','Look down. Differences in height disappear.'],
  ['side','Side view','Keep height vertical. Turn around the files to separate them.'],
  ['rotated','Height to right','Turn the side view so higher files lie farther right.'],
  ['spread','Spread apart','Keep left and right, above and below as they appeared in 3D.'],
  ['role','By role','Separate the two sides of the original pin. Keep the vertical order.'],
  ['cards','2D columns','Keep the positions and spacing of the 2D cards.'],
  ['slide','Slide columns','Hold the pin still and slide whole columns vertically.']
]
const pct = n => n.toFixed(5)+'%'
let data, mode = 'overhead'
function follow(){
  for (const [i,b] of [...plot.children].entries()) b.setAttribute('aria-pressed',String(i===track.selectedIndex))
  track.title=track.value
}
function draw(){
  const dots = mode==='camera'
  plot.classList.toggle('dots',dots)
  for(const b of byId('modes').children) b.setAttribute('aria-pressed',String(b.value===mode))
  const view = data[mode]
  const points = dots ? data.files.map(f=>({x:f[9]-261,y:f[10]-50,w:2*f[11],h:2*f[11]})) : view.points
  const {correct,total}=oriented(data,points)
  byId('count').textContent=correct+' of '+total+' directions in place'
  points.forEach(({x,y,w,h},i)=>{
    const b=plot.children[i]
    Object.assign(b.style,{left:pct(100*x/W),top:pct(100*y/H),width:pct(100*w/W),height:pct(100*h/H)})
  })
  byId('fit').textContent=data.files.length+' files'+(dots?'':'   ·   '+Math.round(100*view.fit)+'% card size')
  byId('note').textContent=layouts.find(([key])=>key===mode)[2]
  const detail={
    camera:'The original view can hide one file behind another.',
    role:'A two-way neighbour keeps its original side. Above and below stay in order.',
    spread:'Make room for each pair on one axis. The distances can change.',
    cards:'Only the outer framing changes.',
    slide:'Keep card sizes and use the spare height to move files closer to their 3D positions.'
  }
  byId('detail').textContent=detail[mode] ?? 'Best fit at '+view.angle+'°. Card edges can touch. Wires and folder boundaries need extra space.'
}
function choose(){
  data = compare(captures[example.selectedIndex])
  track.replaceChildren()
  plot.replaceChildren()
  data.files.forEach(([file],i)=>{
    const b=document.createElement('button')
    const label=document.createElement('span')
    label.textContent=file.split('/').at(-1)
    b.dataset.role=String(data.files[i][12])
    b.append(label)
    b.setAttribute('aria-label',file)
    b.title=file+' · '+['original pin','used by the pin','uses the pin','both directions'][data.files[i][12]]
    b.addEventListener('click',()=>{track.selectedIndex=i;follow()})
    plot.append(b)
    track.add(new Option(file,file))
  })
  track.value=data.subject
  follow()
  draw()
}
captures.forEach(({subject},i)=>example.add(new Option((i<6?'Estate':'Repository')+'  /  '+subject.split('/').at(-1))))
layouts.forEach(([key,title])=>{
  const b=document.createElement('button')
  b.value=key
  b.textContent=title
  b.addEventListener('click',()=>{mode=key;draw()})
  byId('modes').append(b)
})
track.addEventListener('change',follow)
example.addEventListener('change',choose)
choose()
