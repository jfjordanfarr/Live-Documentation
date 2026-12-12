// The visitor's screenshots, a controlled replay, and isolated placement trials answer different questions.
const sets = {
  gateway: ['The crossing', 'What connects the gateway to the hub?', [
    ['Board','board','The board author drew a tunnel. Configuration supplies the address. The small wire beside the file names opens this particular reference.'],
    ['2D','two','Web.config names an address offered by App.config. The scan identifies the row on the right. It attributes the left end to the file.'],
    ['3D','three','The two files stay connected. The strip still names the address while the drawing shows the files in their folders.'],
    ['Return','return','A colleague opened the shared 3D view, then World Map. The board marks the same reference in the lower left.'],
    ['Explore','leave','Back in 2D, opening the other connections leaves the route. Back restores it.']
  ]],
  evidence: ['Limits', 'How much do these files tell us?', [
    ['Address','two','The matching address is present. Configuration alone cannot establish whether any payment travelled this way.'],
    ['Staging','staging','The question asks about staging. The answer stops at App.config. The one recorded wire leads to a different row.'],
    ['Environment','environment','This time the source row is unsupported. The destination address is known.'],
    ['Missing','stale','An altered reference key cannot select a substitute. The request stays visible so the recipient can follow up.']
  ]],
  contracts: ['Two references', 'Which use of PaymentRequest?', [
    ['On the board','contracts','The controller imports the type and also takes it as a parameter. Try alternating between the next two pictures.'],
    ['Parameter','parameter','Post takes a parameter called request. Follow the wire from Post to the PaymentRequest row.'],
    ['Import','import','Same files and target. This wire starts at Internals, where a file import belongs.'],
    ['3D on a phone','parameter390','The two references share a single 3D line. The report identifies the chosen one. The other filename still has to fit on screen.']
  ]],
  visit: ['Mouse trial', 'What did a sender and recipient actually do?', [
    ['First click','sender.png','With search hidden, the sender clicked the wire. The task was to show the files and explain which uses which.'],
    ['Second click','pair.png','The sender chose the small wire in the panel. Both cards appeared. In six earlier attempts the only individual file links led to one file at a time.'],
    ['Recipient','next.png','A new recipient at 390 px chose Next and found the address. They wanted to send this step back, but the link still pointed to the start.'],
    ['Fit','fit.png','Fit shows the whole connection at the cost of readable names. The sender and recipient were models with mouse controls. These are their actual screens.'],
    ['Pin','pinned.png','In another window the recipient pinned the address. Both files remained, but the route was gone.']
  ]],
  phone: ['Shared step', 'Can a colleague follow the same step on a phone?', [
    ['Obstruction','covered','In the early build the return button covered the address. The counter still read 1 of 2.'],
    ['Sender','address','The button now clears the file. The second step is selected and written into the current link.'],
    ['Recipient','recipient','A fresh browser opens on that address. Next and Previous move within a single history entry.'],
    ['Into 3D','lost','The same step in an early 3D build. Both dots fit, yet the starting file lost its name.'],
    ['Now in 3D','recipient3d','The file name can shift inward at the edge. Both files and both folders have labels here.'],
    ['Back in 2D','recipient2d','The return to 2D keeps the address in view. The control at left takes you to Web.config.'],
    ['At 360 px','routes/360.jpg','In a separate visit, Hub sits above its folder and Web.config has lost its name.'],
    ['After adjustment','routes/edge360.jpg','The file name gets a second chance a little farther from the sphere. All five names stay visible on the return pan.']
  ]],
  lesson: ['This repository', 'Who uses Explorer?', [
    ['Explorer','lesson-1','On this build a fresh recipient identified Scripts and Tests. The proposed import from live-documentation has a separate place under declared.'],
    ['Generator','lesson-2','The recipient also recovered the direct connection from Explorer to Engine and the one through Generator. They credited the panels.'],
    ['Choose','choices.png','Given the live board, this reader opened the direct dependency from the panel and scrolled past test imports.'],
    ['Send back','received','They chose landingOf. I opened their link in a new window. Its graph parameter takes a type defined in Engine.'],
    ['Zoom in','board/selected.jpg','The long dotted curve passes the middle piece. A connection remains selectable from the panel even if a piece blocks the pointer.'],
    ['Covered','board/covered.jpg','From above, fitting the board can leave two of the selected neighbours behind the panel.'],
    ['Pan','board/pan.jpg','Moving up restores the evidence. Look at the top of the board.'],
    ['Pan and scale','board/clear.jpg','A small reduction in scale keeps the other pieces in view.']
  ]],
  layout: ['Placement trial', 'Can neighbours stay above or below the pin?', []]
}
const get = s => document.querySelector(s)
const select = get('#subject')
for (const scene of scenes) select.add(new Option(scene.name, scene.id))
const links = {}
for (const [key, [name]] of Object.entries(sets)) {
  const link = links[key] = document.createElement('a')
  link.href = '#'+key
  link.textContent = name
  get('nav').append(link)
}
let key, current, index
function openSet() {
  const hash=location.hash.slice(1)
  key = Object.hasOwn(sets,hash) ? hash : 'gateway'
  for (const [k,a] of Object.entries(links)) {
    if (k===key) a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  get('h2').textContent=sets[key][1]
  get('#cases').hidden=key!=='layout'
  index=0
  refresh()
}
function refresh() {
  current=key==='layout' ? scenes[select.selectedIndex].frames : sets[key][2]
  get('#frames').replaceChildren(...current.map(([label],n) => {
    const button=document.createElement('button')
    button.textContent=label
    button.onclick=()=>show(n)
    return button
  }))
  show(index)
}
function show(n) {
  index=(n+current.length)%current.length
  const [label,id,words]=current[index]
  const picture=id.includes('/')?id:'pictures/'+id+(id.includes('.')?'':'.jpg')
  const live=places[id] ?? (id==='recipient' ? places.address : undefined)
  const button=get('#open')
  button.hidden=!live
  if(live) button.href=live
  else button.removeAttribute('href')
  const image=get('img')
  image.alt=label+'. '+words
  image.src=picture
  get('#full').href=picture
  get('figcaption').textContent=words
  for(const [i,b] of [...get('#frames').children].entries()) b.setAttribute('aria-pressed',String(index===i))
}
select.onchange=refresh
window.addEventListener('hashchange',openSet)
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.target===select) return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault()
    show(index+(e.key==='ArrowRight'?1:-1))
    get('#frames').children[index].focus({preventScroll:true})
  }
})
openSet()
