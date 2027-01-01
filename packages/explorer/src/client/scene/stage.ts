/**
 * What the scene is drawn on: its two canvases, the names over them, and between those and the page's bars the 2D map, which
 * the Explorer lends it for as long as it is shown. It is a tree of its own (a shadow root), so that neither the Explorer's
 * styles nor its names reach in; what comes in is the palette, whose properties are inherited. Everything with a button on it
 * is the page's (page.ts).
 */
import { SCENE_MARKS } from "../palette";

const STYLE = `
*{box-sizing:border-box}:host{position:absolute;inset:0;display:block}#stage{position:absolute;inset:0;overflow:hidden;background:var(--world-light-page);font:13px/1.42 "Segoe UI",system-ui,-apple-system,sans-serif;color:var(--text-normal)}#stage.night{background:var(--world-dark-page)}
#view,#scene,#lines,#labels,#dusk{position:absolute;inset:0;width:100%;height:100%}#view{cursor:grab;touch-action:none;outline:none}#lines,#labels,#dusk{pointer-events:none}#dusk{opacity:0}#labels{overflow:hidden;isolation:isolate}
.name{position:absolute;left:0;top:0;white-space:nowrap;padding:2px 7px;border-radius:5px;background:rgba(var(--scene-label-ground-rgb), 0.86);color:var(--scene-label-text);font-size:12px}.name i{font-style:normal;color:var(--text-panel-muted);margin-left:7px}
.name i.gold{color:var(--history-changed);font-weight:600}.name.folder{border:1px solid var(--scene-label-line);color:var(--scene-directory-label)}.name.changed{border:1px solid rgba(var(--history-changed-rgb), 0.6);color:var(--history-changed)}
.name.partly::before{content:"";display:inline-block;width:11px;height:10px;margin-right:5px;background:${SCENE_MARKS.doubt[1]};clip-path:polygon(50% 0,100% 100%,0 100%)}.name.end{z-index:1}.name.end.used{border:1px solid rgba(var(--role-uses-rgb), 0.6)}.name.end.user{border:1px solid rgba(var(--role-offers-rgb), 0.6)}.name.held{border:1px solid var(--state-selected);font-weight:600;z-index:2}
.name.system{background:none;color:var(--world-light-text);font-weight:700;font-size:14px;text-align:center;text-shadow:0 0 4px var(--world-light-panel),0 0 4px var(--world-light-panel)}.name.system i{display:block;margin:0;font-weight:400;font-size:11.5px;color:var(--world-light-muted)}
#stage:is(.night,.inside) .name.system{color:var(--world-dark-text);text-shadow:0 0 4px var(--world-dark-page),0 0 4px var(--world-dark-page)}#stage:is(.night,.inside) .name.system i{color:var(--world-dark-muted)}
#stops{position:absolute;inset:0;overflow:hidden;pointer-events:none}#stops button{position:absolute;left:0;top:0;margin:0;padding:0;border:0;background:none;color:transparent;font-size:1px;overflow:hidden;opacity:0}#stops button:focus-visible{opacity:1;border-radius:10px;outline:3px solid var(--state-selected);outline-offset:3px}
.name.part{background:none;padding:0;color:var(--world-light-muted);font-weight:700;font-size:11.5px;letter-spacing:.09em;text-shadow:0 0 4px var(--world-light-panel),0 0 4px var(--world-light-panel)}#stage.night .name.part{color:var(--world-dark-muted);text-shadow:0 0 4px var(--world-dark-page),0 0 4px var(--world-dark-page)}
#stage .name.system i.gold{display:table;margin:1px auto 0;padding:0 7px;border-radius:9px;background:var(--history-changed);color:var(--world-light-text);font-weight:700;text-shadow:none}
`;
const PARTS = `<div id="view" tabindex="-1"><canvas id="scene"></canvas><canvas id="lines"></canvas></div><div id="dusk"></div><div id="labels"></div><div id="stops"></div><slot></slot>`;
/** Sets a stage up in an element and gives its tree. */
export function stageIn(host: HTMLElement): ShadowRoot {
  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" }), style = document.createElement("style"), stage = document.createElement("div"); style.textContent = STYLE; stage.id = "stage"; stage.innerHTML = PARTS;
  root.replaceChildren(style, stage); return root;
}
