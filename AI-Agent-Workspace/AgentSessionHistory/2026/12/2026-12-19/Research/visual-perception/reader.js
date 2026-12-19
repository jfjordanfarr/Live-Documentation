/** Measure a first visual decision separately from the claim a reader makes about it. */
"use strict";
const pictures = {
  regular: "../../../2026-12-15/Screenshots/print/Isolate-Letter.png",
  mirror: "../../../2026-12-15/Screenshots/print/Mirror-Letter.png",
  quiet: "../../../2026-12-15/Screenshots/print/Quiet-Letter.png",
  highlight: "../../Probes/flow-on-paper/comparison-arch-d2.png",
  pair: "../../Probes/flow-on-paper/path.png",
  full: "../../../../10/2026-10-07/Screenshots/repository-five-membrane-depth-full.png",
  flat: "../../../../10/2026-10-07/Screenshots/repository-five-membrane-depth-0.png",
  start: "../../Probes/release/folder-fit.png",
  expanded: "../../Probes/release/pins-fit.png",
  return: "../../Probes/release/home.png"
};
const given = new URLSearchParams(location.search).get("form");
const form = /^[1-6]$/.test(given) ? +given : 1 + Math.floor(Math.random()*6);
const page = ["regular","mirror","quiet"][(form-1)%3];
const archive = form <= 3 ? "full" : "flat";
const hidden = "Not shown here", unsure = "I can’t tell";
const result = "PaymentResultModel", row = "LiveDocGraph";
const steps = [
  {
    id:"model", pic:page, title:"Looking up a payment",
    ask:"Which model does GetPaymentAsync use? Mark the model’s card if the map shows a connection.",
    options:[result,"PaymentRequestModel","Both models"], answer:page==="quiet" ? hidden : result,
    zones:page==="quiet" ? {} : {model:page==="regular" ? [86,299,347,402] : [881,299,1142,402]},
    why:page==="quiet" ? "This page hides all ten lines. Neither model can be established from it." :
      "Only the result model has a line to the GetPaymentAsync row. Other lines on the same card refer to different rows."
  },{
    id:"explain", pic:page, title:"Tell a colleague",
    ask:"Someone wants to change PaymentRequestModel. Does this picture give the same reason to check looking up a payment as submitting one? Explain what you would show them and what you still don’t know.",
    free:true,
    why:page==="quiet" ? "The names suggest a story, but the page hides the evidence for these links." :
      "A request line reaches PostPaymentAsync, the submission action. There is no such line to GetPaymentAsync. The diagram alone cannot predict failure or rule out an indirect effect."
  },{
    id:"folder", pic:page, title:"Two files with the same name",
    ask:"Which PaymentsController.cs shows the POST route? Mark that controller’s card.",
    options:["Portal","Gateway","Both"],answer:"Gateway",
    zones:{controller:page==="regular" ? [73,625,360,795] : [867,625,1156,795]},
    why:"The lower card names the route. Its enclosing folder says Gateway / Controllers."
  },{
    id:"action",pic:"highlight",title:"A setting changes",
    ask:"Which action is recorded as using PaymentsEnabled? Mark the evidence for your answer.",
    options:["Get","Post","Both"], answer:"Post",
    zones:{caption:[36,43,277,68],post:[708,402,948,427]},
    why:"Get is selected. The caption says the use was recorded on Post. The line stops at the file header."
  },{
    id:"transfer",pic:"pair",title:"A different system",
    ask:"Someone changes choosePalette. Mark the file that uses it and decide what to tell your colleague.",
    options:["Check dom.ts for an effect","Check palette.ts as the consumer","dom.ts will definitely fail"],
    answer:"Check dom.ts for an effect",zones:{consumer:[90,318,468,599]},
    why:"The square offers choosePalette. The circle belongs to dom.ts. The link is a reason to investigate, with no guarantee of a failure."
  },{
    id:"trace",pic:archive,title:"Trace one line",
    ask:"Follow the line from getNeighbors in pathfind.ts to graph.ts. Mark the row it reaches on graph.ts.",
    options:["GraphFile","DocLocation",row],answer:row,
    zones:{row:archive==="full" ? [761,538,1124,557] : [761,458,1124,477]},
    why:"The line meets LiveDocGraph. GraphFile is one row below it."
  },
  ...["start","expanded","return"].map((pic,i)=>({
    id:pic,pic,title:["In a folder","Two files pinned","Back in the folder"][i],
    ask:"Mark the card for graph-helpers.ts"+["."," after the map expanded."," after the pins were removed."][i],
    zones:{card:i===1 ? [705,366,761,392] : [515,209,651,304]},
    why:i===1 ? "The card begins with graph- above the tall striped card on the right." :
      "It sits just above palette.ts in the third column."
  }))
];
const main = document.querySelector("main");
const data = {version:1,form,records:[]};
let active;
const now = () => Math.round(performance.now());
const make = (parent,tag,label) => {
  const element = document.createElement(tag);
  if(label) element.textContent=label;
  parent.append(element);
  return element;
};
function button(parent,label,handler,primary=false) {
  const b = make(parent,"button",label);
  b.onclick = handler;
  if(primary) b.className="primary";
  return b;
}
function task(index) {
  if(index===steps.length) return finish();
  const step = steps[index];
  const log = {id:step.id,picture:step.pic,events:[]};
  main.replaceChildren();
  main.className="question";
  const stage=make(main,"div");
  stage.id="stage";
  const photo=make(stage,"div");
  photo.id="photo";
  const side=make(main,"aside");
  make(side,"small","Question "+(index+1)+" of "+steps.length);
  const heading=make(side,"h2",step.title);
  heading.tabIndex=-1;
  heading.focus();
  make(side,"p",step.ask);
  const actions=make(side,"div");
  actions.id="actions";
  const foot=make(side,"div");
  foot.className="foot";
  const img=new Image();
  img.alt="Software map for "+step.title;
  img.draggable=false;
  let origin, native=false, locked=false, point;
  const elapsed=()=>now()-origin;
  function size() {
    const scale=native ? 1 : Math.min(1,stage.clientWidth/img.naturalWidth,stage.clientHeight/img.naturalHeight);
    img.style.width=img.naturalWidth*scale+"px";
    return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,scale:img.width/img.naturalWidth};
  }
  function end() {
    active=null;
    data.records.push(log);
    task(index+1);
  }
  function commit(value) {
    log.answer=value;
    log.ms=elapsed();
    if(step.free) {
      actions.replaceChildren();
      foot.replaceChildren();
      make(actions,"p","Would you choose this sheet to explain the change to a colleague?");
      for(const label of ["Yes","No","Unsure","Skip opinion"])
        button(actions,label,()=>{log.useForTeaching=label; end();});
      return;
    }
    if(value===unsure) return end();
    actions.replaceChildren();
    foot.replaceChildren();
    make(actions,"p","How sure are you?");
    for(const label of ["Very sure","Fairly sure","Guessing"])
      button(actions,label,()=>{log.confidence=label; end();});
  }
  function mark(x,y,method) {
    if(locked) return;
    locked=true;
    log.firstMs=elapsed();
    const hit=Object.entries(step.zones).find(([, [l,t,r,b]])=>x>=l&&x<=r&&y>=t&&y<=b);
    const placed=method!=="withheld";
    if(placed) {
      log.point=[x,y];
      move(x,y);
    } else if(point) point.dot.remove();
    log.method=method;
    log.zone=hit?.[0]??null;
    photo.onclick=photo.onkeydown=null;
    photo.removeAttribute("tabindex");
    photo.className="";
    if(!step.options) return commit(placed ? "Marked" : unsure);
    actions.replaceChildren();
    for(const label of [...step.options,hidden,unsure]) button(actions,label,()=>commit(label));
  }
  function move(x,y) {
    if(!point) {
      const dot=make(photo,"div");
      dot.id="marker";
      point={dot};
    }
    point.x=Math.max(0,Math.min(img.naturalWidth-1,x));
    point.y=Math.max(0,Math.min(img.naturalHeight-1,y));
    point.dot.style.left=100*point.x/img.naturalWidth+"%";
    point.dot.style.top=100*point.y/img.naturalHeight+"%";
  }
  async function show() {
    actions.replaceChildren();
    try {
      img.src=pictures[step.pic];
      await img.decode();
    } catch {
      make(actions,"p","Picture unavailable. Please check the local copy.");
      button(actions,"Skip missing picture",()=>{log.missing=true; end();});
      return;
    }
    photo.append(img);
    log.display=size();
    const zoom=button(foot,"Actual size",()=>{
      native=!native;
      stage.scrollTo(0,0);
      log.events.push({ms:elapsed(),native,...size()});
      zoom.textContent=native ? "Fit picture" : "Actual size";
    });
    button(foot,"Skip",()=>{log.skipped=true;log.skipMs=elapsed();end();});
    origin=now();
    active=event=>log.events.push({ms:elapsed(),event,hidden:document.hidden,...size()});
    if(document.hidden) active("hidden at start");
    if(step.free) {
      const text=make(actions,"textarea");
      text.placeholder="Optional · No names or private details";
      text.setAttribute("aria-label","Your explanation");
      button(actions,"Continue",()=>commit(text.value.trim() || null),true);
      return;
    }
    photo.tabIndex=0;
    photo.className="aim";
    photo.setAttribute("aria-label","Mark evidence with the arrow keys and Enter");
    photo.onclick=e=>{
      const r=img.getBoundingClientRect();
      mark(Math.floor((e.clientX-r.left)*img.naturalWidth/r.width),
           Math.floor((e.clientY-r.top)*img.naturalHeight/r.height),"pointer");
    };
    photo.onkeydown=e=>{
      const dirs={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
      if(e.key==="Enter" && point) { e.preventDefault();mark(point.x,point.y,"keys");return; }
      if(!dirs[e.key]) return;
      e.preventDefault();
      const n=e.shiftKey?30:3;
      const [dx,dy]=dirs[e.key];
      move((point?.x??img.naturalWidth>>1)+dx*n,(point?.y??img.naturalHeight>>1)+dy*n);
      point.dot.scrollIntoView({block:"nearest",inline:"nearest"});
    };
    button(actions,step.options ? "Continue without marking" : unsure,()=>mark(-1,-1,"withheld"));
    photo.focus({preventScroll:true});
  }
  button(actions,"Show picture",show,true);
}
function outcome(r,s) {
  if(r.skipped||r.missing) return "Skipped";
  if(s.free) return r.answer ? "For discussion" : "No written answer";
  if(r.answer===unsure) return "Unsure";
  if(!s.options) return r.zone ? "Located" : "Outside card";
  if(s.answer===hidden) return r.answer!==hidden ? "Unsupported claim" :
    r.point ? "Marked despite hidden link" : "Withheld correctly";
  if(r.answer!==s.answer) return r.zone ? "Located, wrong answer" : "Wrong answer";
  return r.zone ? "Located and answered" : "Answer only";
}
function finish() {
  main.className="";
  main.replaceChildren();
  make(main,"small","Form "+form+"  /  End of exercise");
  make(main,"h1","Review your answers");
  make(main,"p","These notes compare your marks with the diagram and its sources. A missed mark can also be a slip. Nothing has been sent.");
  data.records.forEach((r,i)=>{
    const d=make(main,"details");
    const s=steps[i];
    r.outcome=outcome(r,s);
    if(s.options && !r.skipped && !r.missing) r.choiceMatchesKey=r.answer===s.answer;
    r.confidentError=r.confidence==="Very sure" && ["Outside card","Wrong answer","Located, wrong answer","Unsupported claim"].includes(r.outcome);
    make(d,"summary",s.title+" · "+r.outcome);
    if(r.answer) make(d,"p",r.answer);
    make(d,"p",s.why);
  });
  make(main,"p","The optional file includes any written explanation. Close this tab to discard the session.");
  button(main,"Save responses locally",()=>{
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
    a.download="reader-form-"+form+".json";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  },true);
  window.scrollTo(0,0);
}
window.addEventListener("resize",()=>active?.("resize"));
document.addEventListener("visibilitychange",()=>active?.("visibility"));
document.getElementById("start").onclick=()=>task(0);
