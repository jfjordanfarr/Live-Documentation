/**
 * Draws the way between a building of the World Map and its inside (passage.ts): lays the board round the plan or the
 * room one is in, lets the building close over it as one steps back, and flies there and back when a button is pressed.
 * The board, the plan and the room each keep a camera of their own; here the three are held to one floor.
 */

import { settleViews } from "../dom";
import { drawDoorMark, type DoorMark } from "./doorMark";
import type { ForceGraphViewApi } from "./forceGraphView";
import { HandTurn } from "./handTurn";
import type { LocalViewApi } from "./localView/types";
import { ABOVE, backFrom, betweenSights, cameraAt, easeInOut, EVERYTHING, layPlan, openAt, wayBackOf, type FloorSeen, type FloorView } from "./passage";
import type { SharedFloor } from "./perspectiveTransition";
import { wheelPixels } from "./wheel";
import type { WorldMapView } from "./worldMap";

/** How long the way in takes, and the way out, which leads to a place already known. */
export const WAY_IN_MS = 1000, WAY_OUT_MS = 800;
/** How long the way into a room waits, before the building opens, for a room that has not been drawn yet. */
const WAIT_MS = 3000;

/** Which of a building's insides is shown. */
export type Inside = "plan" | "room";

/** The page's part in it. */
export interface PassageOptions {
  board: WorldMapView;
  plan: Pick<LocalViewApi, "restand" | "floorSeen" | "standAt" | "fitWhole">;
  room: Pick<ForceGraphViewApi, "floor" | "setGlance" | "setActive" | "setSurrounded" | "setGroundOutside" | "whenReady" | "fit" | "standAt">;
  /** The inside shown now, or nothing on the board or elsewhere. */
  shown(): Inside | null;
  /** The building it is the inside of, or EVERYTHING; nothing where there is no board. */
  building(): string | undefined;
  /** Makes the board the view shown, or the inside shown last, moving nothing. */
  show(what: "board" | "inside"): void;
  /** Turns the plan into the room, or the room into the plan that holds a file, as far as the hand on the wheel does. */
  turn(hand: HandTurn): void;
  /** Where on the screen the building stands that holds this file, unless one is inside of it. */
  buildingOf(file: string): { x: number; y: number } | null;
  /** Whether this browser draws rooms at all, and whether that of this plan stands ready; it is made ready from the first time this is asked. */
  rooms(): boolean;
  roomReady(): boolean;
}

/** A way in or out by a press. */
export interface Flight {
  into: boolean;
  building: string | undefined;
  inside: Inside;
  door?: DoorMark | null;
}

/** The way between the board and the insides of its buildings. */
export interface Passage {
  /** The plan lies among what is round it: the transform that lays it there, or null where it stands in the plane of the screen. */
  layPlan(floor: FloorView): string | null;
  /** The room has been drawn with its floor so, or without one, as the view frames it or as a hand has it; its longer side is so long in the room's own units. */
  layRoom(floor: FloorSeen | null, framed: boolean, side: number): void;
  /** Whether whoever leaves the plan now by a press passes through its room: where there is a board, the room stands ready and motion is wanted. */
  passesRoom(): boolean;
  /** The plan and the room turn into each other: each is left alone until they have. */
  turn(on: boolean): void;
  /** The wheel comes nearer in the room; says whether the room turns into a plan from there: that of the file under the hand, or the one that the same hand has just stepped back from. */
  into(nearer: { pixels: number; nearness: number; file: { id: string; at: { x: number; y: number } } | null }): boolean;
  /** Leads a turn by hand on to its end, the nearer one unless it is said which; says whether one was under way. */
  lead(to?: Inside): boolean;
  /** The one floor they share meanwhile, or nothing where no board lies round them. */
  sharedFloor(): SharedFloor | undefined;
  /** The building the same hand has just stepped back out of, and where its floor stood then and how large: the wheel leads back in by the same way. Nothing once the hand has moved on. */
  leftJustNow(): { piece: string; at: FloorSeen["at"]; size: number } | null;
  /** The board has come nearer by the wheel, about this building where one is under the pointer; says whether that led back into the one just stepped out of. */
  nearer(name: string | undefined): boolean;
  fly(flight: Flight): void;
  /** Another view may be shown now. Whichever way one went between the board and an inside, it is flown, unless it has been already. */
  follow(): void;
  /** Ends a flight where it leads to. */
  land(): void;
  /** Resolves once no flight is under way. */
  landed(): Promise<void>;
  dispose(): void;
}

/** Coming nearer leads into a file from the third turn of the wheel on, as stepping back from a plan leads into its room. */
const INTO_FROM = Math.exp(-0.0015 * 200);

const calm = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const part = (t: number, from: number, to: number): number => easeInOut(Math.max(0, Math.min(1, (t - from) / (to - from))));

/** Holds the three to one floor. */
export function createPassage(page: PassageOptions): Passage {
  const { board, plan, room } = page;
  const views = document.getElementById("views")!, [boardView, planView, roomView] = ["view-world", "view-map", "view-graph"].map(id => document.getElementById(id)!);
  const layer = document.getElementById("map-viewport")!, viewOf = (inside: Inside): HTMLElement => inside === "plan" ? planView : roomView;
  const lifetime = new AbortController(), { signal } = lifetime;
  /** Under way by a press: how far back one stands by now, and what is seen of the inside, given what is seen of it at the end of the way. */
  let flight: { building: string; back: number; sight(inside: FloorSeen): FloorSeen } | null = null;
  const waiting: (() => void)[] = [];
  let landing = (): void => {};
  /** The building one has just stepped back out of, how large it was then and where, so that the same hand leads in again by the same way. */
  let steppedOutOf: { building: string; size: number; at: FloorSeen["at"] } | null = null;
  /** Where the wheel was last turned, and where it was as one stepped out, while the pointer has not left there. */
  let pointer: { x: number; y: number } | null = null, hand: { x: number; y: number } | null = null;
  let turning = false;
  /** Whether one has stood in the room since one came, and so has stepped back from it rather than arrived far from it. */
  let stoodIn = false;
  /** The room of everything lies down on the board as the board itself is seen, and is not left standing as small as one has stepped back. */
  let glancing = false, own: FloorSeen | null = null;
  /** How many pixels a unit of the room takes when the view frames it, and how large its floor stands then, as far as the window holds it. */
  let nearness = 0, whole = 1;
  const glanceBack = (name: string, back: number): void => {
    const ground = name === EVERYTHING && back > 0 ? board.seen(name) : null;
    if (glancing === Boolean(ground)) return;
    glancing = Boolean(ground);
    room.setGlance(ground && (seen => { own = seen; return betweenSights(seen, ground, easeInOut(backFrom(seen.size, wayBackOf(whole)))); }));
  };

  let laid = "", last: { inside: Inside; building: string } | null = null, was: Inside | null | undefined, exchanging = false, outside: string | null = null;
  /** Lays the board round this floor of the building one is inside of; without one there is nothing round it. */
  const lay = (inside: Inside, name: string | undefined, floor: FloorSeen | null, far: number): boolean => {
    // Rounded before anything is asked of it: the last moment of a flight is as good as arrived, and nothing of the way may stay behind.
    const back = Number(far.toFixed(4));
    const lies = floor !== null && name !== undefined && board.seen(name) !== null, open = openAt(back), view = viewOf(inside);
    board.lieRound(lies ? { piece: name, camera: floor.camera, size: floor.size, at: floor.at, open } : null);
    const said = `${inside} ${lies ? back : 0}`;
    if (lies) {
      last = { inside, building: name };
      // The light that comes in has the colour of the ground outside.
      const ground = name === EVERYTHING ? null : board.groundUnder(name);
      if (ground !== outside) {
        outside = ground;
        room.setGroundOutside(ground);
        if (ground) planView.style.setProperty("--ground-outside", ground); else planView.style.removeProperty("--ground-outside");
      }
    }
    if (said === laid) return lies;
    laid = said;
    for (const element of [boardView, view]) element.style.setProperty("--back", String(lies ? back : 0));
    (inside === "plan" ? layer : roomView.querySelector("canvas"))?.style.setProperty("opacity", lies && back > 0 ? open.toFixed(4) : "");
    // The names in the room are put away a little later than the plan's signs, so that they do not blink at a touch of the wheel.
    view.toggleAttribute("data-stepped-back", lies && back > (inside === "plan" ? 0 : 0.08));
    return lies;
  };

  /** One map takes the other's place where both show the same: neither fades. */
  const exchange = (view: HTMLElement, change: () => void): void => {
    view.classList.add("passage-still");
    exchanging = true;
    change();
    exchanging = false;
    void view.offsetHeight;
    settleViews();
    requestAnimationFrame(() => view.classList.remove("passage-still"));
  };

  /** One has stepped back as far as the board: from here on the board is what one is at, just as it lies. */
  const stepOut = (inside: Inside, name: string, { size, at }: Pick<FloorSeen, "size" | "at">): void => {
    if (page.shown() !== inside || flight || page.building() !== name) return;
    // From the board as a whole the wheel leads to one of its buildings, and never back into everything.
    steppedOutOf = name === EVERYTHING ? null : { building: name, size, at };
    hand = pointer;
    exchange(viewOf(inside), () => {
      board.lieRound(null, true);
      // Whoever comes back by another way finds the whole of it again.
      if (inside === "room") room.fit();
      page.show("board");
      if (inside === "plan") plan.standAt(null);
    });
  };

  // Any press on the board is a new beginning, and ends the way out to it; a hand still turning the wheel does not steer a flight.
  views.addEventListener("pointerdown", () => { steppedOutOf = null; fromPlan = false; if (views.dataset.passage === "out") landing(); }, { capture: true, signal });
  views.addEventListener("wheel", event => {
    pointer = { x: event.clientX, y: event.clientY };
    if (flight) { event.preventDefault(); event.stopPropagation(); }
  }, { capture: true, passive: false, signal });
  views.addEventListener("pointermove", event => {
    if (hand && Math.hypot(event.clientX - hand.x, event.clientY - hand.y) > 8) hand = null;
    if (fromPlan && !turner && pointer && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 8) fromPlan = false;
  }, { capture: true, passive: true, signal });

  // A plan that lies on the board is looked at, not read: whoever presses it, or reaches it by keyboard, has it before them again.
  const comeBack = (): void => { if (!flight && page.shown() === "plan" && planView.hasAttribute("data-stepped-back")) plan.fitWhole(); };
  let pressed: { x: number; y: number } | null = null;
  planView.addEventListener("pointerdown", event => { pressed = { x: event.clientX, y: event.clientY }; }, { capture: true, signal });
  planView.addEventListener("click", event => {
    const wall = (planView.querySelector(".is-wall") ?? planView.querySelector(".local-layout"))?.getBoundingClientRect();
    if (pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) <= 6 && wall && event.clientX >= wall.left && event.clientX <= wall.right && event.clientY >= wall.top && event.clientY <= wall.bottom) comeBack();
  }, { signal });
  layer.addEventListener("focusin", comeBack, { signal });

  /** The hand that turns the plan and the room into each other, for as long as it does. */
  let turner: HandTurn | null = null;
  /** Whether the hand on the wheel has stepped back from the plan into its room, and has not left its place since. */
  let fromPlan = false;
  const turnBy = (next: HandTurn): void => {
    turner = next;
    page.turn(next);
  };
  // While it turns nothing under it takes the hand: the wheel turns it, and a press leads it on.
  const overViews = (event: MouseEvent): boolean => { const { left, right, top, bottom } = views.getBoundingClientRect(); return event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom; };
  const onTurn = (event: MouseEvent): boolean => {
    if (!turner || !turning || !overViews(event) || event.target instanceof Element && event.target.closest("button, a, input")) return false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  };
  document.addEventListener("wheel", event => { wheeling = true; if (onTurn(event)) turner!.turn(wheelPixels(event.deltaY, event.deltaMode, views.clientHeight)); }, { capture: true, passive: false, signal });
  document.addEventListener("pointerdown", event => { wheeling = steppingBack = false; onTurn(event); }, { capture: true, signal });
  document.addEventListener("keydown", () => { wheeling = steppingBack = false; }, { capture: true, signal });
  document.addEventListener("click", event => { if (onTurn(event)) passage.lead(); }, { capture: true, signal });
  /** Whether it is the wheel that last moved anything here. */
  let wheeling = false;
  /** The plan's scale as last laid, and whether it has grown smaller since the hand last pressed anything: a room that is ready late still takes a hand on, and never one that has asked for something else meanwhile. */
  let scale = 0, steppingBack = false;

  const passage: Passage = {
    into({ pixels, nearness, file }) {
      if (turner || flight || page.shown() !== "room") return false;
      const back = fromPlan && nearness < 1.02;
      if (!back && (!file || nearness > INTO_FROM)) return false;
      const next = new HandTurn(false, back || !file ? undefined : { file: file.id, at: file.at });
      next.turn(pixels);
      turnBy(next);
      return true;
    },
    lead(to) {
      if (!turner || !turning) return false;
      turner.lead(to && Number((to === "room") === turner.out));
      return true;
    },
    layPlan(floor) {
      if (turning || !flight && page.shown() !== "plan") return null;
      const name = flight?.building ?? page.building(), seen = name === undefined ? null : board.seen(name), back = flight?.back ?? backFrom(floor.size, floor.wayBack);
      const above: FloorSeen = { camera: ABOVE, size: floor.size, at: floor.at };
      const before = scale;
      scale = floor.size / Math.max(floor.box.width, floor.box.height);
      if (scale !== before) steppingBack = scale < before;
      // Whoever steps back from the plan by the wheel stands in its room next, and from there goes out to the board.
      if (!flight && page.rooms()) {
        lay("plan", name, above, 0);
        if (turner || !steppingBack || floor.size > floor.wayBack.near || !page.roomReady()) return null;
        const next = turner = new HandTurn(true);
        next.turn(Math.log(floor.wayBack.near / floor.size) / 0.0015);
        queueMicrotask(() => {
          if (page.shown() !== "plan" || turner !== next) { turner = null; return; }
          plan.standAt({ size: 1.001 * floor.wayBack.near, at: floor.at });
          fromPlan = true;
          turnBy(next);
          // Two fingers, the button and the keys have no way to go on turning, so it goes on by itself.
          if (!wheeling) next.lead(1);
        });
        return null;
      }
      // It is the floor seen from above, and lies down on the board as one steps back from it.
      const sight = !seen ? null : flight ? flight.sight(above) : name === EVERYTHING ? betweenSights(above, seen, easeInOut(back)) : { ...above, camera: cameraAt(back, seen.camera) };
      if (!lay("plan", name, sight, back) || !sight || !back) return null;
      if (!flight && back >= 1) queueMicrotask(() => stepOut("plan", name!, floor));
      return layPlan(floor.box, sight, floor.origin);
    },
    layRoom(drawn, framed, side) {
      if (turning || !flight && page.shown() !== "room") return;
      const name = flight?.building ?? page.building(), floor = drawn && !flight && glancing ? own : drawn, most = 1.1 * Math.min(roomView.clientWidth, roomView.clientHeight);
      // A room that grows or shrinks under a press is as near as it was: only a hand steps back from it.
      if (floor && framed && !flight) nearness = floor.size / side;
      whole = nearness ? Math.min(nearness * side, most) : most;
      const back = flight?.back ?? (floor ? backFrom(floor.size, wayBackOf(whole)) : 0);
      // Seen from under its floor a room has no board round it.
      const lies = lay("room", name, drawn && drawn.camera.phi > 0 ? drawn : null, back);
      room.setSurrounded(lies, lies ? easeInOut(back) : 0, name === EVERYTHING);
      if (flight || !floor || name === undefined) return;
      glanceBack(name, back);
      if (back < 0.9) stoodIn = true;
      else if (back >= 1 && stoodIn) { stoodIn = false; glanceBack(name, 0); stepOut("room", name, floor); }
    },
    passesRoom() {
      const name = page.building();
      return page.shown() === "plan" && !turning && !flight && !calm() && name !== undefined && board.seen(name) !== null && page.rooms() && page.roomReady();
    },
    turn(on) {
      if (turning === on) return;
      turning = on;
      if (!on) turner = null;
      if (on) room.setSurrounded(page.building() !== undefined && plan.floorSeen() !== null);
      else plan.restand();
    },
    sharedFloor() {
      const flat = plan.floorSeen(), floor = room.floor(), name = page.building();
      return turning && flat && floor && name !== undefined && board.seen(name) ? { flat, room: floor, onSight: sight => { lay("plan", name, sight, 0); }, buildingOf: file => page.buildingOf(file) } : undefined;
    },
    leftJustNow: () => steppedOutOf && hand && page.building() === steppedOutOf.building ? { piece: steppedOutOf.building, at: steppedOutOf.at, size: steppedOutOf.size } : null,
    nearer(under) {
      const name = steppedOutOf?.building, seen = name !== undefined && page.building() === name && (under === name || hand) ? board.seen(name) : null;
      // Exactly as far back as one stepped out one is still at the board, whichever way the last digit is rounded.
      if (!seen || seen.size <= 1.001 * steppedOutOf!.size) return false;
      steppedOutOf = null;
      exchange(boardView, () => {
        page.show("inside");
        (page.shown() === "plan" ? plan : room).standAt(seen);
      });
      return true;
    },
    fly({ into, building: name, inside, door }) {
      landing();
      steppedOutOf = null;
      const seen = name === undefined ? null : board.seen(name), view = viewOf(inside);
      if (calm() || !seen || !view.offsetWidth || !boardView.offsetWidth) return;
      const mark = door && drawDoorMark(door);
      const stand = (t: number): void => {
        const way = easeInOut(t), sight = (end: FloorSeen): FloorSeen => betweenSights(seen, end, way);
        flight = { building: name!, back: 1 - way, sight };
        if (inside === "plan") plan.restand(); else room.setGlance(sight);
        mark?.draw(part(t, 0.3, 0.9), 1 - part(t, 0.85, 1));
      };
      let frame = 0, start = performance.now(), drawn = !into || inside === "plan";
      const asked = start, land = (): void => {
        cancelAnimationFrame(frame);
        landing = (): void => {};
        const leaving = into ? boardView : view;
        exchange(leaving, () => {
          flight = null;
          mark?.remove();
          delete views.dataset.passage;
          view.classList.remove("in-passage");
          if (!into) board.lieRound(null);
          if (inside === "plan") plan.restand();
          else { room.setGlance(null); room.setActive(page.shown() === "room"); }
        });
        for (const resolve of waiting.splice(0)) resolve();
      };
      views.dataset.passage = into ? "in" : "out";
      view.classList.add("in-passage");
      if (inside === "room") room.setActive(true);
      if (!drawn) void room.whenReady().then(() => { drawn = true; });
      stand(into ? 0 : 1);
      const step = (now: number): void => {
        if (!drawn && now - asked < WAIT_MS) start = now;
        const t = Math.max(0, now - start) / (into ? WAY_IN_MS : WAY_OUT_MS);
        if (t >= 1) { land(); return; }
        stand(into ? t : 1 - t);
        frame = requestAnimationFrame(step);
      };
      landing = land;
      frame = requestAnimationFrame(step);
    },
    follow() {
      const now = page.shown(), from = was;
      was = now;
      if (exchanging || from === undefined || Boolean(now) === Boolean(from)) return;
      const left = last;
      queueMicrotask(() => {
        if (flight || page.shown() !== now) return;
        if (now) passage.fly({ into: true, building: page.building(), inside: now });
        else if (left) passage.fly({ into: false, building: left.building, inside: left.inside });
      });
    },
    land: () => landing(),
    landed: () => flight ? new Promise(resolve => waiting.push(resolve)) : Promise.resolve(),
    dispose() { landing(); lifetime.abort(); }
  };
  return passage;
}
