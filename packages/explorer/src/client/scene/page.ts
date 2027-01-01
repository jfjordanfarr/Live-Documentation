/**
 * What the one scene and the page round it say to each other. Everything with a word or a button on it is the page's: the dock,
 * the panel of a file, the story's card, the line of names. The scene tells what it is at and what is on, and does what it is
 * asked. Until December 31, 2026 it had a bar, a panel, a story card and a slider of its own beside the page's, which the owner
 * called "demo-like UI elements added atop the experience rather than a coherent UI system"
 * (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-31/Research/controls/README.md).
 */
import type { ToldStep } from "@live-documentation/engine/live-docs/story";

import type { Named } from "../panels/name-line";
import type { Wish } from "./graphics";

/** The page, as the scene knows it. */
export interface Page {
  /** Where the scene's cards and its bar of time stand, and the element that is told how much room the bar takes at the foot. */
  readonly parent: HTMLElement; readonly room: HTMLElement;
  /** Where the desk stands at which its sound is tuned: in the panel of settings. */
  readonly desk: HTMLElement;
  /** Where one is, from the outside in. */
  places(this: void, parts: readonly { text: string; go: () => void }[]): void;
  /** One is out on the board by day, or no longer. */
  outside(this: void, yes: boolean): void;
  /** Turns the light of the board over, from day to night and back. */
  light(this: void): void;
  /** What can be done, what is on, or where one stands is another than before. */
  changed(this: void): void;
  /** A file is held, or none any more: its panel says what it is joined to. */
  held(this: void, path: string | null): void;
  /** What the pointer is on, for the line of names; and what was pressed last, to go back to it. */
  pointed(this: void, what: Named | null): void; pressed(this: void, what: Named & { go: () => void }): void;
}

/** What the dock shows of the scene. */
export interface Shown {
  /** One is in a building that has files in it. */
  inside: boolean;
  /** The 2D map is what one sees. */
  flat: boolean;
  /** Which file is held. */
  held: string | null;
  /** Files stand by their folders, and not by use alone. */
  folders: boolean;
  /** Every connection is drawn: between the buildings while one is outside, and between files while one is in one. */
  lines: boolean;
  /** There are 2D maps to go down to on the day that is shown, and one goes down to them. */
  maps: boolean; below: boolean;
  /** What changed is lit; null where nothing is known of a change. */
  changed: boolean | null;
  /** The bar of time is there; null where nothing is known of the past. */
  time: boolean | null;
  sound: boolean;
}

/** What the page can ask of the scene. */
export interface Asked {
  /** All of where one is: the building one is in, or the whole board. */
  fit(): void;
  /** A quarter round, to the left or to the right; and from above, or back. */
  turn(by: 1 | -1): void; above(): void;
  folders(on: boolean): void; lines(on: boolean): void; changed(on: boolean): void; time(on: boolean): void; sound(on: boolean): void; night(on: boolean): void;
  /** Other kinds of files are to be shown than before. */
  kinds(): void;
  /** Whether one goes down to 2D maps at all. */
  below(on: boolean): void;
  /** Into the 2D map of the file that is held, or of the one that stands foremost. */
  into(): void;
  /** For whoever has a gamepad: the picture pushed aside by so much of the window; round and up or down; nearer or further; to the next thing that way, on to which the light falls; and a press on it, or into it. */
  push(x: number, y: number): void; orbit(turn: number, lift: number): void; near(by: number): void; walk(x: number, y: number): void; act(into: boolean): void;
  /** One step on in the history, or back. */
  step(by: 1 | -1): void;
  /** Lets go of what is held. */
  release(): void;
  /** Lights a file, or none. */
  light(path: string | null): void;
  /** Stands at a step of a story, with those that come after it; fulfilled once one is there. */
  tell(steps: readonly ToldStep[], at: number): Promise<void>;
  /** No story is told any more. */
  told(): void;
  /** How finely it is drawn. */
  wish(wish: Wish): void;
}
