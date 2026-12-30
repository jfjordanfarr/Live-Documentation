/**
 * @file frame.mjs
 * @description Makes a one-file Explorer ready to stand inside the trial page as the last skin's inside: its bars are out
 * of sight and its ground is clear, and a turn of the wheel outward, once nothing is left to step back from, is handed on.
 * node frame.mjs <one-file Explorer.html> <out.html>
 */
import { createHash } from "node:crypto";
import fs from "node:fs";

const [from, out] = process.argv.slice(2);
const style = "html,body,#main,#views,#view-map,.view-container,.viewport-layer{background:transparent!important}#frame-header,.perspective-controls,.pin-tray,.local-help-btn,#controls,#explorer-loading,.perspective-ground{display:none!important}.world.lies-round{visibility:hidden!important}.local-directory-band.is-wall>.local-membrane>.local-membrane-shape{fill:var(--trial-floor,#0e0f12)!important}html,#views,#views>*{--map-ground:transparent!important}#views{top:0!important}";
const script = `(() => {
  const gold = document.createElement("style"); let depth = 0, quiet = true; const say = what => parent.postMessage(what, "*"), here = () => location.search + location.hash, real = window.matchMedia.bind(window);
  // Its own 3D room is never shown here, and was made ready behind the map just as somebody was on the way.
  const context = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : context.call(this, kind, ...rest); };
  // While it is out of sight the map stands at once where it will stand, instead of moving there.
  window.matchMedia = query => { const list = real(query); return /prefers-reduced-motion/.test(query) ? new Proxy(list, { get: (on, key) => key === "matches" ? quiet || on.matches : typeof on[key] === "function" ? on[key].bind(on) : on[key] }) : list; };
  addEventListener("wheel", event => {
    if (event.deltaY > 0 && depth <= 0) { event.preventDefault(); event.stopImmediatePropagation(); say({ out: event.deltaY, mode: event.deltaMode, where: here() }); return; }
    depth = Math.max(0, depth - Math.sign(event.deltaY));
  }, { capture: true, passive: false });
  addEventListener("keydown", event => { if (event.key === "Escape") { event.stopImmediatePropagation(); say({ leave: true, where: here() }); } }, { capture: true });
  const box = element => { const r = element.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(n => Math.round(n * 10) / 10); };
  const lines = () => [...document.querySelectorAll("#map-connections path.connection-path[data-source-id][data-target-id]")].flatMap(path => { const m = path.getScreenCTM(), d = path.getAttribute("d"); return m && d ? [[path.dataset.sourceId, path.dataset.targetId, d, m.a, m.d, m.e, m.f]] : []; });
  const seen = () => ({ font: (title => title ? getComputedStyle(title).fontWeight + " 1px " + getComputedStyle(title).fontFamily : undefined)(document.querySelector("#map-container .node-card .local-file-name-text")), subject: document.querySelector("#map-container .node-card.selected")?.dataset.id, cards: [...document.querySelectorAll("#map-container .node-card[data-id]")].map(card => { const title = card.querySelector(".local-file-name-text"); return [card.dataset.id, ...box(card), ...(title ? [...box(title), Math.round(parseFloat(getComputedStyle(title).fontSize) * title.getBoundingClientRect().height / Math.max(1, title.offsetHeight) * 10) / 10] : [])]; }), folders: [...document.querySelectorAll("#map-container .local-directory-band[data-directory]")].map(band => [band.dataset.directory, ...box(band)]) });
  // Under the bars of the trial, in the middle of what is left; a map larger than that stands as the Explorer has it.
  const middle = () => { const views = document.getElementById("views"), wall = document.querySelector("#map-container .local-directory-band.is-wall") ?? document.querySelector("#map-container .local-layout"); if (!wall) return; views.style.transform = ""; const r = wall.getBoundingClientRect(), room = innerHeight - 56 - 14; if (r.height <= room) views.style.transform = "translateY(" + Math.round(56 + (room - r.height) / 2 - r.y) + "px)"; };
  /** Says where everything stands once it stands still. */
  const tell = to => { let last = "", calm = 0, tries = 0, set = false; const look = () => { const now = seen(), text = JSON.stringify(now); calm = text === last && now.cards.length && (!to || now.subject === to) ? calm + 1 : 0; last = text; if (calm === 1 && !set) { set = true; middle(); } if (calm >= 3) say({ shown: to ?? now.subject, ...now, lines: lines() }); else if (++tries < 400) requestAnimationFrame(look); }; requestAnimationFrame(look); };
  addEventListener("message", event => {
    if (event.source !== parent) return; const { to, live, floor } = event.data ?? {};
    if (typeof floor === "string") { document.documentElement.style.setProperty("--trial-floor", floor); return; }
    if (typeof live === "boolean") { quiet = !live; return; }
    if (Array.isArray(event.data?.changed)) { gold.textContent = event.data.changed.map(id => ".node-card[data-id=" + JSON.stringify(id) + "]").join(",") + (event.data.changed.length ? "{outline:1.6px solid #ffe638!important;outline-offset:-1px}" + event.data.changed.map(id => ".thing-row[data-key=" + JSON.stringify(id) + "] :is(button,span)").join(",") + "{color:#ffe638!important}" : ""); if (!gold.isConnected) document.head.append(gold); return; }
    if (typeof to !== "string") return;
    depth = 0; history.replaceState(history.state, "", "?view=local&node=" + encodeURIComponent(to)); dispatchEvent(new PopStateEvent("popstate", { state: history.state })); tell(to);
  });
  const begun = () => document.querySelector("#map-container .node-card") ? say({ ready: true }) : setTimeout(begun, 60); addEventListener("DOMContentLoaded", begun);
})();`;
const page = fs.readFileSync(from, "utf8"), hash = createHash("sha256").update(script).digest("base64");
const ready = page.replace("script-src '", () => `script-src 'sha256-${hash}' '`).replace("</head>", () => `<style>${style}</style><script>${script}</script></head>`);
if (ready.length < page.length + style.length + script.length) throw new Error("The page is not as expected: nothing was put in.");
fs.writeFileSync(out, ready); console.log(out, (fs.statSync(out).size / 1048576).toFixed(1), "MB");
