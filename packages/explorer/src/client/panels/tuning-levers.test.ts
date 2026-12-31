import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { getDefaultTuning } from "../persistence/local-storage";
import type { TuningConfig } from "../types";
import { TUNING_HELP, tuningHelpId } from "./tuning-levers";

const template = readFileSync(path.resolve(__dirname, "../../shared/template.html"), "utf8");

/** The tuning controls the template declares: every range input and select whose id begins `tuning-`, and how finely the one scene is drawn. */
const templateControlIds = (): string[] =>
  [...template.matchAll(/<(?:input type="range"|select)[^>]*\bid="(tuning-[^"]+|scene-wish)"/g)].map(match => match[1]);

describe("tuning help", () => {
  it("covers every tuning control in the template, and names no control the template lacks", () => {
    const ids = templateControlIds();
    // Width Cost joined the 2D layout group on 2026-11-13, beside Height Cost; Closed Directory and Zoomed Out Fully the same day;
    // Descriptions Zoomed Out on 2026-11-15, with the closed directory's two choices that made it 62; Return Cost on
    // 2026-11-16; the Palette, the colour pass's, on 2026-11-17, and Marbles beside it the same day (the marble trial);
    // Hidden Files the same day, the trial of cells in place of an encasing directory's count; Beyond the Hops on 2026-11-18,
    // the 3D map's trial of the next step past the hops; Arrival on 2026-11-19, how the 2D camera meets a new subject; Framing the same night, the camera that follows the pins;
    // Frame the same day, in a group of its own, Page (the trial of a page without its sidebar); Step on 2026-11-21, what the
    // 2D camera frames after a step (a trial beside the least pan), and Cut Counted beside it the same day; Wire Answers and
    // Direction Marks the same day in the 2D wires group, the trials of a wire that says who uses what, and of its way;
    // Arrival Waits the same evening, beside Arrival, the trial of a pull-back that waits while the subject is pointed at;
    // Arrival Rest on 2026-11-22, the least time an arrival stays at reading size (the owner's "minimum of N seconds");
    // Way Down the same day, before Arrival, the trial of a way down from the World Map that carries its question;
    // Scan Growth and Scan Pace the same day, the 3D map's trial of a picture that fills as a scan would, and Drag
    // the same day in its forces, the trial of what is tied to a dragged sphere swinging after it.
    // Mirror Turn the same day in the 2D layout group, the trial of how the picture moves when the mirror button is pressed.
    // Unconnected on 2026-11-23 beside it, the trial of what a whole file's card does with the rows nothing connects to;
    // Drag left the same day, the owner having chosen Swings, which every drag now does.
    // Flow Ancestors (2D Layout) and Structure Lines (3D Layout -> Appearance) joined on 2026-11-24 for the Flow & Directory trial.
    // Wire Routing left on 2026-11-25 when curved 3D bundling was removed in favour of straight wires and occlusion.
    // Backing Marks (2D Layout) joined on 2026-11-27, the owner's chosen marks of a card's backing and the Rings trial.
    // Move Clock (2D Layout) joined on 2026-11-30, a trial of whose clock a move keeps where frames are slow.
    // Least Gain (2D Layout, beside the search's other dials) joined the same day, a trial of the owner's threshold on a gain.
    // Structure Members (3D Layout -> Spacing) joined on 2026-12-02, a trial of where an open hub's members stand: around, a hand or a plate.
    // Unread Files (2D Layout) joined on 2026-12-03, a trial of how a card of a file no reader read says so, and left the
    // same evening when the owner chose its receding card as the one look.
    // While Moving (3D Layout -> Appearance) joined on 2026-12-04, a trial of the 3D drawing buffer drawn smaller while slow.
    // On 2026-12-06 20 settled logical-branching controls (Bucket A) were retired, leaving 71 controls;
    // Membrane Frost (3D Layout -> Appearance) joined the same day for independent frosted-marble tuning (72).
    // Flow Polarity (3D Layout -> Forces) joined on 2026-12-07 to compare Hyphae, Gentle, Outward, and Off polarity regimes (73).
    // Chamber (3D Layout -> Appearance) joined on 2026-12-07 to toggle the settled World-Primitive Terrarium enclosure (74).
    // Door Pull (3D Layout -> Forces) joined on 2026-12-07 to tune exterior doorway outward tug live (75).
    // Text Resistance, Control Resistance, and Name Growth left on 2026-12-11 with Pure-GPU Monotonic 2D Zoom (72).
    // Structure Lines left on 2026-12-15 when the unified Show Connections toolbar toggle replaced it across all views (71).
    // Frame left on 2026-12-16 when the single-frame shell retired the sidebar (70).
    // Arrival, Arrival Waits, Arrival Rest, Framing and Pin That Many Use left on 2026-12-22, when a held file came to draw
    // only what it touches: nothing folds, and the camera keeps the frame a person chose; Slot Lines left with the
    // descriptions under each name (64). How finely the one scene is drawn joined on 2026-12-31 (70).
    expect(ids.length).toBe(70);
    expect(Object.keys(TUNING_HELP).sort()).toEqual([...ids].sort());
  });

  it("says each control's effect in one short sentence", () => {
    for (const [id, sentence] of Object.entries(TUNING_HELP)) {
      expect(sentence, id).toMatch(/^[A-Z][^.!?]*\.$/);
      expect(sentence.length, id).toBeLessThanOrEqual(120);
    }
  });

  it("leaves the sentences to the table: the template carries none of its own", () => {
    expect(template).not.toMatch(/class="tuning-slider" title=/);
  });

  it("names a description element apart from the control's own id", () => {
    expect(tuningHelpId("tuning-force-gravity")).toBe("tuning-force-gravity-help");
  });
});

/**
 * The setting a control stands for, from its id: `tuning-force-…` in the 3D layout's group, `tuning-history-…` in the
 * history's, and any other in whichever of the 2D groups, the wires' or the layout's, has the key. The key is the rest of
 * the id in camel case, `tuning-row-levelness` for `rowLevelness`.
 */
function settingOf(id: string, defaults: TuningConfig): { group: keyof TuningConfig; key: string } {
  const rest = id.replace(/^tuning-/, "");
  const camel = (name: string): string => name.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase());
  if (rest.startsWith("force-")) return { group: "forceGraph", key: camel(rest.slice("force-".length)) };
  if (rest.startsWith("history-")) return { group: "history", key: camel(rest.slice("history-".length)) };
  if (rest === "palette" || rest === "marbles") return { group: "appearance", key: rest };
  if (rest === "while-moving") return { group: "appearance", key: "whileMoving" };
  const key = camel(rest);
  const groups = (["bezier", "localMap"] as const).filter(group => key in defaults[group]);
  if (groups.length !== 1) throw new Error(`${id}: ${key} names ${groups.length} settings`);
  return { group: groups[0], key };
}

/** What the template shows before the panel syncs from the state: a slider's value and its readout, a select's chosen option. */
function initialOf(id: string): { value: string; readout?: string } {
  const select = new RegExp(`<select id="${id}">([\\s\\S]*?)</select>`).exec(template);
  if (select) {
    const options = [...select[1].matchAll(/<option value="([^"]*)"( selected)?>/g)];
    return { value: (options.find(option => option[2]) ?? options[0])[1] };
  }
  const input = new RegExp(`<input type="range" id="${id}"[^>]*\\bvalue="([^"]*)"`).exec(template);
  const readout = new RegExp(`<output id="${id}-value">([^<]*)</output>`).exec(template);
  if (!input || !readout) throw new Error(`${id}: no slider with a value and a readout`);
  return { value: input[1], readout: readout[1] };
}

describe("the template's initial tuning values", () => {
  // The panel overwrites every control from the state as it starts, so a stale value here shows only before that sync,
  // and in the markup itself; on 2026-10-30 Row Levelness read 0.25 and Axis "By step" against defaults of 2 and by date.
  it("equal the defaults in getDefaultTuning for every control", () => {
    const defaults = getDefaultTuning();
    const ids = templateControlIds().filter(id => id !== "scene-wish"); // The scene keeps that one for itself.
    expect(ids.length).toBe(69);
    for (const id of ids) {
      const { group, key } = settingOf(id, defaults);
      const expected = (defaults[group] as unknown as Record<string, unknown>)[key];
      expect(expected, `${id} names ${group}.${key}`).toBeDefined();
      const { value, readout } = initialOf(id);
      if (typeof expected === "number") {
        expect(Number(value), id).toBe(expected);
        expect(Number(readout), `${id}'s readout`).toBe(expected);
      } else {
        expect(value, id).toBe(expected);
      }
    }
  });
});
