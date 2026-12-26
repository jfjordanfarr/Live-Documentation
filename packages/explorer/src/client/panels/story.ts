/**
 * A story told on the map: one small card at the lower left with a sentence of the board's author, and two arrows. Each
 * step presses what the step is about, and the map does what it always does with a thing pressed, on the board and
 * inside a system alike. The arrows never move, so a whole story can be told without looking for them. Whoever listens
 * may press anything else at any moment; the card then waits, and leads back.
 */

import { parseHeld, type Held } from "@live-documentation/engine/live-docs/address";
import type { ToldStep, ToldStory } from "@live-documentation/engine/live-docs/story";

import { CLOSE_ICON, iconButton } from "./icon-button";

/** Where a story stands: which one, by its place on the board, and at which step, from 0. */
export interface StoryPlace { story: number; at: number }

/** What a story asks of the page. */
export interface StoryHost {
  /** Press what a step is about. `before` are the steps already told, so that the way walked can stay drawn; `still` is false once another step was asked. */
  stand(thing: Held, before: readonly Held[], still: () => boolean): Promise<void>;
  /** What is shown now, as one text: when it is no longer what the step left, the listener has gone their own way. */
  shown(): string;
  /** The story moved or ended: the address says so. */
  changed(): void;
}

/** A story being told. */
export interface StoryTeller {
  /** Go to a step and press what it is about. */
  go(place: StoryPlace): Promise<void>;
  /** Show the card at a step whose picture is already there, as a link brings it. */
  arrive(place: StoryPlace): void;
  leave(): void;
  /** Tell the card that the picture may have changed. */
  look(): void;
  readonly place: StoryPlace | null;
  readonly element: HTMLElement;
}

const BACK = '<path d="m15 5-7 7 7 7"/>', NEXT = '<path d="m9 5 7 7-7 7"/>', RETURN = '<path d="M9 7 4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2"/>';

/** What a step stands on; undefined where it stands on nothing any more. */
export function thingOfStep(step: ToldStep): Held | undefined {
  const parsed = step.held === undefined ? undefined : parseHeld(step.held);
  return parsed?.ok ? parsed.value : undefined;
}

/** Stand the card in the page, hidden until a story begins. */
export function createStoryTeller(parent: HTMLElement, stories: readonly ToldStory[], host: StoryHost, signal?: AbortSignal): StoryTeller {
  const card = document.createElement("section"), head = document.createElement("div"), title = document.createElement("h2"), when = document.createElement("div");
  const words = document.createElement("p"), fault = document.createElement("p"), foot = document.createElement("div"), way = document.createElement("input"), count = document.createElement("span");
  const back = iconButton("Back", BACK), next = iconButton("Next", NEXT), close = iconButton("End the story", CLOSE_ICON), again = iconButton("Back to this step", RETURN);
  card.id = card.className = "story-card";
  card.hidden = true;
  head.className = "story-head"; when.className = "story-when"; words.className = "story-words"; fault.className = "story-fault"; foot.className = "story-foot"; count.className = "story-count";
  words.setAttribute("aria-live", "polite");
  way.type = "range"; way.min = "1"; way.step = "1"; way.className = "story-way";
  next.classList.add("story-next");
  head.append(title, close);
  foot.append(back, way, count, again, next);
  card.append(head, when, words, fault, foot);
  parent.append(card);

  let place: StoryPlace | null = null, turn = 0, stood: string | null = null;
  const draw = (): void => {
    card.hidden = !place;
    document.body.classList.toggle("story-on", !!place);
    if (!place) { document.body.classList.remove("story-away"); parent.style.removeProperty("--story-room"); return; }
    const story = stories[place.story], step = story.steps[place.at], last = story.steps.length;
    card.setAttribute("aria-label", story.title);
    title.textContent = story.title;
    when.textContent = step.when ?? ""; when.hidden = !step.when;
    words.textContent = step.words;
    fault.textContent = step.fault ?? ""; fault.hidden = !step.fault;
    way.max = String(last); way.value = String(place.at + 1);
    way.setAttribute("aria-label", "Step"); way.setAttribute("aria-valuetext", `${place.at + 1} of ${last}`);
    count.textContent = `${place.at + 1} / ${last}`;
    back.disabled = place.at === 0; next.disabled = place.at === last - 1;
    parent.style.setProperty("--story-room", `${card.offsetHeight + 8}px`);
    look();
  };
  const look = (): void => {
    const away = !!place && stood !== null && stood !== host.shown();
    document.body.classList.toggle("story-away", away);
    again.hidden = !away;
  };
  const go = async (to: StoryPlace): Promise<void> => {
    const story = stories[to.story];
    if (!story?.steps[to.at]) return;
    const mine = ++turn, still = (): boolean => mine === turn && !signal?.aborted;
    place = to; stood = null;
    draw();
    const thing = thingOfStep(story.steps[to.at]), before = story.steps.slice(0, to.at).map(thingOfStep).filter(each => each !== undefined);
    if (thing) await host.stand(thing, before, still);
    if (!still()) return;
    stood = host.shown();
    look();
    host.changed();
  };
  const move = (by: number): void => { if (place) void go({ ...place, at: Math.min(stories[place.story].steps.length - 1, Math.max(0, place.at + by)) }); };
  const leave = (): void => { if (!place) return; turn++; place = null; draw(); host.changed(); };

  back.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  again.addEventListener("click", () => move(0));
  close.addEventListener("click", leave);
  way.addEventListener("change", () => { if (place) void go({ ...place, at: Number(way.value) - 1 }); });
  way.addEventListener("input", () => { count.textContent = `${way.value} / ${way.max}`; });
  // A presenter's clicker sends these two keys.
  window.addEventListener("keydown", event => {
    if (!place || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || (event.key !== "PageDown" && event.key !== "PageUp")) return;
    event.preventDefault();
    move(event.key === "PageDown" ? 1 : -1);
  }, { signal });
  return {
    go, leave, look,
    arrive(to) { if (!stories[to.story]?.steps[to.at]) return; turn++; place = to; stood = host.shown(); draw(); },
    get place() { return place; },
    element: card
  };
}
