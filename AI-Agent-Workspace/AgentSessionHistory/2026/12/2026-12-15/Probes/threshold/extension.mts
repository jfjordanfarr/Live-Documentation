/** Bundle the daylight Explorer at this revision with a second way to reach a window during the tilt. */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const local = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
const together = process.argv.includes("--claims");
const out = "dist/Threshold/" + (together ? "together/" : "");
const base = pathToFileURL(
  resolve("AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Probes/daylight/build.mts"),
);
const study = (file: string) => readFileSync(new URL(file, base), "utf8");
const claims = together ? await import("./claims/add.mts") : undefined;
const extra = local("threshold.ts");
const styles = local("threshold.css") + "\n" + (claims?.claimsStyle ?? "");
function once(body: string, before: string, after: string) {
  if (body.split(before).length !== 2) throw Error("Review " + before);
  return body.replace(before, () => after);
}
function tilt(contents: string, path: string) {
  if (path.endsWith("/client/index.ts")) {
    const anchor = "window.day.through = chooseOutside;";
    contents =
      'import { symbolDoors as entryPointsOf } from "@live-documentation/engine/live-docs/board";\nimport {fileAt as entryFile} from "@live-documentation/engine/live-docs/graph";\n' +
      contents;
    const before = "    const sourceCapture = previous ===";
    contents = once(
      contents,
      before,
      `    if(previous==="2d" && perspective==="3d") window.day.takePanel();
` + before,
    );
    const restore = "      const capture = perspective ===";
    contents = once(
      contents,
      restore,
      `      if(previous==="3d"&&perspective==="2d")window.day.restorePanel();
` + restore,
    );
    const selected = "      const row = pathReference";
    contents = once(
      contents,
      selected,
      `      const target=window.day.carried?.();
      if(target && matchedDoors.some(d=>d.doorKey===target.door.doorKey && d.filePath===target.id && d.drawn))return target.door;
` + selected,
    );
    return once(
      contents,
      anchor,
      anchor +
        `
      // The current panel's checked reference can stay attended through one visit to the
      // room. A new subject, pin, moment, path or view ends the visit. No new file pin.
      let crossing;
      const sameSubject=()=>JSON.stringify([state.selectedNode?.id,state.pins?.entries??[]]);
      window.day.carried=()=>{
        if(crossing && (state.view!=="map" || shownMoment || state.destination || pathReference || sameSubject()!==crossing.subject))crossing=undefined;
        return crossing;
      };
      window.day.takePanel=()=>{
        crossing=undefined;
        const panel=document.querySelector("#view-map .wire-answer.pinned:not([hidden])");
        if(!panel?._reference || state.destination || pathReference)return;
        const current=window.day.anchor(panel._reference);
        if(!current?.door || !current.from)return;
        crossing={...current,subject:sameSubject(), restore:panel._restore};
      };
      window.day.restorePanel=()=>{
        const current=window.day.carried();
        crossing=undefined;
        current?.restore?.();
      };

      window.day.openings = (id,symbol) => {
        if(shownMoment||!id)return [];
        const names=outside(worldMapView.doors.filter(d=>d.filePath===id));
        if(!symbol)return names;
        const row=entryFile(files,id)?.symbols.filter(s=>s.name===symbol);
        if(row?.length!==1)return [];
        const points=entryPointsOf(row[0]);
        return names.filter(d=>points.some(p=>p.name===d.doorName&&p.kind===d.doorKind));
      };
      window.day.anchor = (panel) => {
        const pins=state.pins?.entries??[];
        const chosen=window.day.chosen();
        const line=panel??(chosen && pathReference && pins[0]?references.find(pins[0].nodeId,pathReference):null);
        const symbol = line ? rowOf(line.to,line.toSymbol) : chosen && pins[0]?.symbol;
        const road = line && worldMapView.roadForReference?.(line)?.road;
        const door = road?.kind==="call" && symbol && selectedWindowDoor(
          worldMapView.doors.filter(d=>d.pieceName===road.to && d.doorName===road.door?.name && d.doorKind===road.door?.kind),files,{nodeId:line.to,symbol});
        const pinned= pins.find(p=>p.nodeId===window.day.attention?.()?.[1]) ?? pins.find(p=>p.nodeId===state.selectedNode?.id) ?? pins.at(-1);
        if(door)return {door,id:line.to,symbol,from:line.from,caller:rowOf(line.from,line.fromSymbol)};
        if(chosen && !panel)return {door:chosen,id:chosen.filePath,symbol};
        return pinned && {id:pinned.nodeId};
      };
    `,
    );
  }
  if (path.endsWith("/worldMap/index.ts"))
    return once(contents, "return {label,open(){", "return {road,label,open(){");
  if (path.endsWith("/wire-answers.ts")) {
    const count = "const count = pairs.reduce((sum, lines) => sum + lines.length, 0);";
    const mount = "    host.view.append(this.hand, this.panel);";
    contents = once(
      contents,
      mount,
      mount +
        `
      host.view._lineFor = path => {
        if(!host.referencesFor || !path.dataset.connectionKey)return;
        const key = JSON.stringify([path.dataset.connectionKey,"band"]);
        const band = host.overlay.querySelector('.wire-band[data-connection-key="'+CSS.escape(key)+'"]');
        const answer = band && answerOf(band);
        if(answer?.words.references!==1)return;
        const pairs = wireReferences(answer.carries,host.referencesFor).flat();
        if(pairs.length===1)return pairs[0];
      };`,
    );
    contents = 'import {referenceKey as keyForTrip} from "../../reference";\n' + contents;
    const press = "    this.press = { pointerId: event.pointerId,";
    contents = once(
      contents,
      press,
      `    if(event.target instanceof Element && event.target.closest('button[title="Local Map in 3D"]')) { this.press=null;return; }
` + press,
    );
    return once(
      contents,
      count,
      count +
        `
      this.panel._reference = pinned && count===1 ? pairs.flat()[0]:undefined;
      if(this.panel._reference){
        const id=keyForTrip(this.panel._reference), key=this.shown?.band.dataset.connectionKey;
        this.panel._restore=()=>{
          const band=key && this.bandByKey(key), answer=band && answerOf(band);
          if(!answer||!this.host.referencesFor)return;
          const refs=wireReferences(answer.carries,this.host.referencesFor).flat();
          if(refs.length===1 && keyForTrip(refs[0])===id)this.show(band,this.anchorOfBand(band),true);
        };
      }`,
    );
  }
  if (path.endsWith("/forceGraphView.ts")) {
    const selected =
      "      const attention = hovered ? new Set([hovered]) : path?.length ? new Set(path) : null;";
    contents = once(
      contents,
      selected,
      `
      const ref=!hovered && window.day.carried?.();
      const samePair=(a,b)=>ref && (ref.id===a && ref.from===b || ref.from===a && ref.id===b);
      const available=ref&&graphLinks.some(link=>samePair(resolveLinkEndpoint(link.source),resolveLinkEndpoint(link.target)));
      const attention = hovered ? new Set([hovered]) : path?.length ? new Set(path) : available?new Set([ref.id,ref.from]):null;`,
    );
    const pair = "        const onPath = !!path?.length && pathPairs.has(JSON.stringify([a, b].sort()));";
    const where = contents.indexOf("      const regard = (link: ForceGraphLink)");
    if (where < 0) throw Error("Review attention");
    return (
      contents.slice(0, where) +
      once(
        contents.slice(where),
        pair,
        "        const onPath = !!path?.length ? pathPairs.has(JSON.stringify([a,b].sort())) : Boolean(available && samePair(a,b));",
      )
    );
  }
  if (path.endsWith("/forceGraphRenderer.ts")) {
    const capture = "frame, walls: draw(walls),";
    return once(
      contents,
      capture,
      "glass: window.day.captureGlass(frame), frame, walls:window.day.walls(()=>draw(walls)),",
    );
  }
  if (path.endsWith("/perspectiveTransition.ts")) {
    const local = "scene: { cards, wires, directories }";
    contents = once(contents, local, "scene: { cards, wires, directories, glass:window.day.glass?.read() }");
    const tick = "const positions = new Map<string, SceneFile>();";
    contents = once(contents, tick, tick + " window.day.samples ??= [];");
    const line = "    for (const file of positions.values()) {";
    contents = once(
      contents,
      line,
      `    const flash = window.day.traceGlass(context, scene.glass, room, {positions,local,progress,fold,plane,viewport,light,toGraph});
` + line,
    );
    const start = "      if (isLitDoor && light) {";
    const stop = "      // The token wears its sphere";
    if (contents.split(start).length !== 2 || contents.split(stop).length !== 2)
      throw Error("Review token lighting");
    contents =
      contents.slice(0, contents.indexOf(start)) +
      `
      if(isLitDoor && light)window.day.wash(context,room,file,x,y,radius,light,flash);
      context.beginPath(); context.arc(x,y,radius,0,2*Math.PI); context.fill();
` +
      contents.slice(contents.indexOf(stop));
    contents = once(
      contents,
      `        if (room && light && (room.doors.get(card.file.id) ?? 0) > .35) {
          const beam = rgba(light.beam, .52 * plane.incidence(room.key) * transitionEase(progress / .3));
          wrapper.style.boxShadow = \`0 -6px 24px \${beam}\`;
        }`,
      "",
    );
    const grab = "    layer.dataset.progress = String(elapsed);";
    return once(contents, grab, "    window.day.logGlass(flash, layer, toGraph, elapsed);\n" + grab);
  }
  return contents;
}
const endpoints =
  /\/client\/(index|persistence\/compressed-url-state|views\/(localView\/(controller|wire-answers)|worldMap\/(controller|index))|(?:views\/)?panels\/reference-pair)\.ts$/;
function combine(plugins: any[]) {
  const handlers = [];
  for (const p of plugins) p.setup({ onLoad: (opts, fn) => handlers.push([opts.filter, fn]) });
  return {
    name: "continuity",
    setup(loader: any) {
      loader.onLoad({ filter: /\.ts$/ }, (args) => {
        const path = args.path.replaceAll("\\", "/");
        const existing = handlers.find(([filter]) => filter.test(path))?.[1];
        const added = claims && endpoints.test(path);
        if (!existing && !added && !path.endsWith("/perspectiveTransition.ts")) return;
        let contents = existing ? existing(args).contents : readFileSync(args.path, "utf8");
        contents = tilt(contents, path);
        if (added) {
          console.log("claims", path.slice(path.lastIndexOf("/client/") + 8));
          contents = claims.extendClaims(contents, path);
        }
        return { contents, loader: "ts" };
      });
    },
  };
}
const shell = process.argv.slice(2).find((s) => !s.startsWith("--")) ?? "dist/Print/Estate.html";
process.argv.splice(2, Infinity, shell, "--preferred", "--explorer");
let code = study("build.mts")
  .replaceAll("import.meta.url", JSON.stringify(base.href))
  .replace(
    'import("../outside/return.mts")',
    "import(" + JSON.stringify(new URL("../outside/return.mts", base).href) + ")",
  );
code = once(code, 'out = "dist/Daylight/"', "out = " + JSON.stringify(out));
code = once(
  code,
  'contents: study("study.ts")',
  'contents: study("study.ts")+"\\n"+globalThis.extend.approach',
);
code = once(code, '(outward?.returnStyle || "")', '(outward?.returnStyle || "") + globalThis.extend.styles');
code = once(
  code,
  "plugins: outward ? [plugin, outward.returnPlugin] : [plugin]",
  "plugins: [globalThis.extend.combine([plugin,outward.returnPlugin])]",
);
globalThis.extend = { combine, styles, approach: extra };
const { transform } = await import("esbuild");
await import(
  "data:text/javascript;base64," +
    Buffer.from((await transform(code, { loader: "ts", format: "esm", target: "node24" })).code).toString(
      "base64",
    )
);
const { compressSnapshot, DEFAULT_SNAPSHOT } = await import(
  pathToFileURL(resolve("packages/explorer/src/client/persistence/compressed-url-state.ts")).href
);
const { facts } = JSON.parse(study("../../Research/navigation/connections.json"));
function launcher(name, scene, params, data) {
  const s = compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", ...data });
  const href = "Visit.html?outward=named&amp;scene=" + scene + "&amp;" + params + "&amp;s=" + s;
  writeFileSync(
    out + name + ".html",
    '<meta charset="utf-8"><meta name="color-scheme" content="dark"><meta http-equiv="refresh" content="0;url=' +
      href +
      '"><a href="' +
      href +
      '">Open ' +
      name +
      "</a>",
  );
}
const pin = (nodeId) => ({ entries: [{ nodeId, symbol: "*" }] });
for (const verb of ["Post", "Get"]) {
  const { file, peer, key, to, door } = facts[verb.toLowerCase()];
  const selection = {
    selectedNodeId: peer,
    pinSet: pin(file),
    reference: key,
    pathStep: { index: 1, nodeId: peer, symbol: to },
    destination: { kind: "file", nodeId: peer, symbol: to },
    worldMap: { pinned: { kind: "road", id: "portal>gateway:" + door + ":contract" } },
  };
  launcher(verb, verb, "pane=branch", selection);
  launcher(verb + "Wire", verb, "pane=wire", selection);
  launcher(verb + "Flat", verb, "pane=wire", { ...selection, perspective: "2d" });
}
launcher("File", "File", "pane=branch", { selectedNodeId: facts.post.peer, pinSet: pin(facts.post.peer) });
console.log(out + "Visit.html");
