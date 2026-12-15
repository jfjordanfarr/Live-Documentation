/** Add the pinned wire's reading targets and exact road bookmark to the offline Explorer. */
import { bookmark } from "./bookmarks.mts";
import { readFileSync } from "node:fs";
const local = (name: string) => readFileSync(new URL(name, import.meta.url), "utf8");
export const claimsStyle = local("claims.css");

export function extendClaims(text: string, path: string) {
  function edit(a: string, b: string) {
    if (text.split(a).length !== 2) throw Error("Review " + path + " near " + a);
    text = text.replace(a, () => b);
  }
  if (path.endsWith("/client/index.ts")) {
    edit("    worldReference: line => {", "    readClaim, worldReference: line => {");
    const report = "if (from && to) report.title = SHORTEST_CONNECTION_HELP;";
    edit(
      report,
      report +
        `
      if(line && !limited && !shownMoment) {
        const button=document.createElement("button");
        button.type="button";
        button.className="path-proof";
        button.textContent=reportText;
        button.title="Read "+line.label;
        button.onclick=()=>readClaim(null,line);
        report.replaceChildren(button,notDrawn);
      }`,
    );
    edit(
      "    onOpenReference: openReference,",
      "    onOpenReference: openReference, readFact: line=>readClaim(null,line),",
    );
    edit(
      '? () => openInspection({ kind: "bundled-doc", path: boardPath })',
      `? declaration => {
      openInspection({kind:"bundled-doc",path:boardPath});
      if(declaration) requestAnimationFrame(()=>pointToDeclaration(declaration));
    }`,
    );
    edit(
      "  function focusSidebar(",
      `
      function readClaim(target,line){
        if(shownMoment)return;
        if(line){
          const serving=line.basis==="contract";
          target=serving
            ? {kind:"file",nodeId:line.to,symbol:rowOf(line.to,line.toSymbol)}
            : {kind:"file",nodeId:line.from,symbol:rowOf(line.from,line.fromSymbol)??INTERNAL_SYMBOL};
        }
        document.querySelector("#detail-panel .wire-evidence")?.classList.remove("wire-evidence");
        openInspection(target);
        if(line) requestAnimationFrame(()=>{
          if(state.inspection?.nodeId===target.nodeId)pointToFact(target,line,rowOf(line.to,line.toSymbol));
        });
      }
      function focusSidebar(`,
    );
    text += "\n" + local("reader.ts");
  }
  if (path.endsWith("/localView/controller.ts")) {
    const k = "worldReference: options.worldReference,";
    edit(k, k + " readClaim: options.readClaim,");
  }
  if (path.endsWith("/wire-answers.ts")) {
    // Allow the panel to change sides if opening the Reader took away the room it occupied.
    const roomCheck = "    if (!shown.offset) {";
    edit(
      roomCheck,
      `    const area = [room.left,room.right,room.top,room.bottom].join(",");
      if(shown.area !== area) { shown.area = area; shown.offset = null; }
` + roomCheck,
    );
    edit(
      "avoid.push({ box: inView(box), weight });",
      "avoid.push({ box: inView(box), weight, priority: endpoint });",
    );
    const place = "      const at = panelBeside(";
    edit(
      place,
      `      const pane = this.host.view.querySelector(".window-pane:not([hidden])");
      if(pane)avoid.push({box:inView(pane.getBoundingClientRect()),weight:8,priority:true});
` + place,
    );
    const pair = "    return referencePair(lines, {";
    edit(
      pair,
      `    const connect = pinned && this.host.readClaim ? (target, fact) => {
      this.host.readClaim(target,fact);
      requestAnimationFrame(()=>this.follow());
    } : undefined;
    return referencePair(lines, { connect,`,
    );
    // Preserve the existing shortcut from the selected stroke to Follow.
    edit(
      'const first = this.panel.querySelector("button");',
      'const first = this.panel.querySelector(".follow") ?? this.panel.querySelector("button");',
    );
    edit('const named=new URLSearchParams(location.search).get("outward")==="named";', "const named=true;");
    const leave =
      "if (event.target instanceof Node && this.panel.contains(event.target)) { this.press = null;";
    edit(
      leave,
      'if(this.shown?.pinned && event.target instanceof Element && event.target.closest("#detail-panel, .reading-dialog-backdrop")){ this.press=null;return; } ' +
        leave,
    );
  }
  if (path.endsWith("/reference-pair.ts")) {
    text = 'import { INTERNAL_SYMBOL } from "../views/pin-state";\n' + text;
    edit(
      "usesFirst, action, world }: ReferencePairOptions",
      "usesFirst, action, world, connect }: ReferencePairOptions",
    );

    edit(
      "  return pair;",
      `  if(connect) makeReadable(pair,lines,graph,uses,offers,join,connect);
    return pair;`,
    );
    text += "\n" + local("pair.ts");
  }
  // A board can have an active reference without imposing a path on the Local Map.
  // The ordinary view code carries its lookup key only on the active road.
  if (path.endsWith("/compressed-url-state.ts")) {
    const a = "out.p = { k: worldMap.pinned.kind, i: worldMap.pinned.id };";
    const b = "out.pinned = { kind: pin.k as WorldPinKind, id: pin.i };";
    edit(a, a + ' if(out.p.k==="road" && worldMap.pinned.reference) out.p.r=worldMap.pinned.reference;');
    edit(b, b + ' if(pin.k==="road" && typeof pin.r==="string" && pin.r) out.pinned.reference=pin.r;');
  }
  if (path.endsWith("/worldMap/index.ts")) {
    edit(
      "model, graph, onReadBoard, onOpenFile,",
      "model, graph, readFact:options.readFact, onReadBoard, onOpenFile,",
    );
    edit(
      'controller.pin({kind:"road",id:road.id});',
      'controller.pin({kind:"road",id:road.id,reference:referenceKey(line)});',
    );
  }
  if (path.endsWith("/worldMap/controller.ts")) {
    const set = "this.onOpenReference = options.onOpenReference;";
    edit(set, set + " this.readDeclaration=options.onReadBoard; this.readFact=options.readFact;");
    edit(
      "body: escapeHtml(declarationDetail(crossing))",
      'body: `<span class="declaration">${escapeHtml(declarationDetail(crossing))}</span>`',
    );
    edit('<div class="k">${escapeHtml(sub)}</div>', '<div class="k door-kind">${escapeHtml(sub)}</div>');
    const pin = '      const headEl = box.querySelector(".head");';
    edit(pin, "      linkRoadFacts(this,box,h);" + pin);

    edit(
      "const door = road.door ? `<div>${escapeHtml(road.door.name)}",
      `
      const matches=road.kind==="call"&&road.door ? this.doors.filter(d=>d.role==="offers"&&d.roads.includes(road.id)):[];
      const route=matches.length===1 && matches[0];
      const door = road.door ? \`<div>\${full && route ? this.pinLink("door",route.key,road.door.name) : escapeHtml(road.door.name)}`,
    );
    edit(
      'const source = road.basis === "declared" ? "" :',
      'const source = road.basis === "declared" || (full && road.lines.length===1) ? "" :',
    );
    edit(
      "${source}${lines}${open}",
      '${full && road.lines.length>1 ? `<details class="road-rows" open><summary>${referenceCount(road)}</summary>${lines}</details>` : source+lines}${open}',
    );
    text += "\n" + local("board.ts");
    const r = "this.revealPin(validPin, false);";
    edit(
      r,
      r +
        `
      if (validPin.kind === "road" && validPin.reference) {
        const road = this.model.roads.find(r => r.id === validPin.id);
        const rows = road?.lines.filter(line => referenceKey(line) === validPin.reference);
        if(rows?.length === 1) this.markReference(rows[0]);
        else {
          this.evidence.querySelector(".follow[aria-current]")?.removeAttribute("aria-current");
          delete validPin.reference;
        }
      }`,
    );
  }
  bookmark(path, edit);
  return text;
}
