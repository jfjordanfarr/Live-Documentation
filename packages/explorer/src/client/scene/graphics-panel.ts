/**
 * Where somebody chooses how the scene is drawn: five levels, as in a game, and behind a fold each thing by itself. What is
 * turned there is seen at once, and under the levels stands how it goes: how many pictures a second, what one costs, and how large it is.
 */
import { type Look, lookOf, type Wish } from "./graphics";

/** How it goes: what is asked for and what that comes to here; pictures a second while it moved last; what one costs the card, in milliseconds; and how many pixels it has. */
export interface Going { wish: Wish; byProcessor: boolean; second: number | null; cost: number | null; size: readonly [wide: number, high: number] }

const NAMES: readonly (readonly [Exclude<Wish, Look>, string, string])[] = [["auto", "Automatic", "As fine as this machine can keep up with"], ["low", "Low", "Fewer pixels while it moves, no smooth edges, no glow"], ["medium", "Medium", "Every pixel, smooth edges"], ["high", "High", "Smoother edges, glass that mirrors its windows, and a glow round what gives light"], ["ultra", "Ultra", "Four times the pixels; for a strong graphics card"]];
const element = <K extends keyof HTMLElementTagNameMap>(tag: K, kind = "", text = ""): HTMLElementTagNameMap[K] => { const one = document.createElement(tag); one.className = kind; one.textContent = text; return one; };

/** Fills a section of the key. `going` is null while no scene is shown, and the section is hidden then. */
export function graphicsPanel(box: HTMLElement, going: () => Going | null, choose: (wish: Wish) => void): { sync(): void; dispose(): void } {
  const levels = element("div", "graphics-levels"), says = element("p", "graphics-says"), more = element("details"), rows = element("div"); levels.setAttribute("role", "group"); levels.setAttribute("aria-label", "Graphics"); more.append(element("summary", "", "Each by itself"), rows); box.append(levels, says, more); let shown = "";
  const buttons = NAMES.map(([wish, name, title]) => { const button = element("button", "graphics-level", name); button.type = "button"; button.title = title; button.onclick = () => { choose(wish); sync(); }; levels.append(button); return [wish, button] as const; });
  const own = (change: Partial<Look>): void => { const now = going(); if (now) { choose({ ...lookOf(now.wish, now.byProcessor), ...change }); shown = ""; tell(); mark(); } };
  const slide = (name: string, value: number, from: number, to: number, step: number, say: (v: number) => string, put: (v: number) => void): void => { const row = element("label", "tuning-slider"), input = element("input"), out = element("output", "", say(value)); input.type = "range"; input.min = String(from); input.max = String(to); input.step = String(step); input.value = String(value); input.oninput = () => { out.textContent = say(Number(input.value)); put(Number(input.value)); }; row.append(element("span", "", name), input, out); rows.append(row); };
  const turn = (name: string, on: boolean, put: (on: boolean) => void): void => { const row = element("div", "frame-key-toggle-row"), button = element("button", "frame-switch"); button.type = "button"; button.setAttribute("role", "switch"); button.setAttribute("aria-label", name); button.setAttribute("aria-checked", String(on)); button.onclick = () => { const next = button.getAttribute("aria-checked") !== "true"; button.setAttribute("aria-checked", String(next)); put(next); }; row.append(element("span", "frame-key-toggle-label", name), button); rows.append(row); };
  const mark = (): void => { const now = going(); for (const [wish, button] of buttons) button.setAttribute("aria-pressed", String(now?.wish === wish)); };
  const tell = (): void => { const now = going(); if (!now) return; const { second, cost, size: [wide, high] } = now; says.textContent = [second === null ? "" : `${Math.round(second)} pictures a second`, cost === null ? "" : `${cost.toFixed(1)} ms each`, `${wide} × ${high}`].filter(Boolean).join(" · "); };
  const draw = (look: Look): void => {
    rows.replaceChildren(); slide("Resolution", look.resolution === "auto" ? 1 : look.resolution, 0.3, 2, 0.05, v => `${Math.round(100 * v)}%`, resolution => own({ resolution }));
    const row = element("label", "tuning-slider"), pick = element("select"); for (const [value, text] of [[0, "As they are"], [4, "4 samples"], [8, "8 samples"]] as const) { const option = element("option", "", text); option.value = String(value); option.selected = value === look.edges; pick.append(option); } pick.onchange = () => own({ edges: Number(pick.value) as Look["edges"] }); row.append(element("span", "", "Edges"), pick); rows.append(row);
    slide("Finer at rest", look.rest, 1, 64, 1, v => v < 2 ? "off" : `${v}×`, rest => own({ rest })); slide("Glow", look.glow, 0, 1, 0.05, v => v < 0.03 ? "off" : `${Math.round(100 * v)}%`, glow => own({ glow })); turn("Glass mirrors its windows", look.mirror, mirror => own({ mirror })); turn("Specks and bubbles", look.water, water => own({ water }));
  };
  const sync = (): void => { const now = going(); box.hidden = !now; if (!now) return; mark(); tell(); const look = lookOf(now.wish, now.byProcessor), key = JSON.stringify(look); if (key !== shown && !rows.contains(document.activeElement)) { shown = key; draw(look); } };
  // How it goes is said anew twice a second, for as long as somebody can see it.
  const clock = setInterval(() => { if (box.offsetParent) tell(); }, 500); return { sync, dispose: () => clearInterval(clock) };
}
