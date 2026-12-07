/**
 * Tuning Panel
 * 
 * Initializes and wires up the tuning/settings panel UI controls
 * for bezier curves, click behavior, visual options, and Local Map settings.
 */

import { applyMarbles, applyPalette } from "../dom";
import { layoutSettingsOf } from "../layout-presets";
import { DEFAULT_PALETTE, isPaletteName } from "../palette";
import { ARRIVAL_WAITS, ARRIVALS, CHAMBER_STYLE_CHOICES, CHANGE_EMPHASES, DIRECTION_MARKS, FLOW_POLARITIES, FRAME_CHOICES, FRAMINGS, GROUP_WRAPPERS, HUB_PINS, MARBLE_CHOICES, SCAN_GROWTHS, SCAN_PACES, STEPS, STRUCTURE_LINES, WAY_DOWNS, WHILE_MOVING, type ExplorerState, type FrameChoice } from "../types";
import { TUNING_HELP, tuningHelpId } from "./tuning-levers";
import { initTuningReset, type TuningReset } from "./tuning-reset";

/** Callback for when tuning values change; told the press when the change is Reset to defaults or its taking back. */
export type TuningChangeCallback = (reset?: TuningReset) => void;

/** Callback for when the current view needs to re-render */
export type RenderCallback = () => void;

/** Tuning panel configuration */
export interface TuningPanelConfig {
  state: ExplorerState;
  onTuningChange: TuningChangeCallback;
  onRender: RenderCallback;
  drawLocalConnections: () => void;
  /** Puts a frame in force: the sidebar, or the Bare trial's breadcrumb, key and sheet (frame.ts). */
  onFrame: (frame: FrameChoice) => void;
  /** The scan trial's order or pace was chosen: the 3D map, where it stands with nothing asked about, plays it from its start. */
  onScanGrowth: () => void;
}

/**
 * Initialize the tuning panel with all slider and checkbox controls.
 */
export function initTuningPanel(config: TuningPanelConfig): () => void {
  const { state, onTuningChange: persistChange, onRender, drawLocalConnections, onFrame, onScanGrowth } = config;
  describeTuningControls();
  let controlPerspective: ExplorerState["perspective"] | undefined;
  const onTuningChange = (reset?: TuningReset): void => {
    persistChange(reset);
    refreshChanges();
  };
  // Reset to defaults takes the path every lever's change takes: the looks the page wears, the controls, the save and
  // the address, and the picture drawn again.
  const refreshChanges = initTuningReset({ state, apply: press => {
    applyPalette(state.tuning.appearance.palette);
    applyMarbles(state.tuning.appearance.marbles);
    syncTuningControlsFromState();
    onTuningChange(press);
    if (state.view === "map") onRender();
    onScanGrowth();
  } });
  const packingSliders = [
    ...([ ["itemGap", "item-gap"], ["bandGap", "band-gap"], ["heightCost", "height-cost"], ["widthCost", "width-cost"] ] as const).map(([key, name]) => ({
      id: `tuning-${name}`, get: () => state.tuning.localMap[key], set: (value: number) => { state.tuning.localMap[key] = value; }
    })),
    ...([ ["linkGap", "link-gap"], ["charge", "charge"], ["collisionGap", "collision-gap"],
      ["coupling", "coupling"], ["nodeSize", "node-size"], ["symbolScale", "symbol-scale"], ["linkWidth", "link-width"],
      ["nodeZoomResistance", "node-zoom-resistance"], ["wireZoomResistance", "wire-zoom-resistance"],
      ["gravity", "gravity"], ["componentSeparation", "component-separation"], ["chargeRange", "charge-range"], ["approximation", "approximation"], ["linkStrength", "link-strength"], ["updateEnergy", "update-energy"], ["tether", "tether"], ["settleHold", "settle-hold"],
      ["citedByPull", "cited-by-pull"], ["doorPull", "door-pull"], ["shellDepth", "shell-depth"], ["revealFrames", "reveal-frames"], ["nameAt", "name-at"], ["veilFrost", "veil-frost"] ] as const).map(([key, name]) => ({
      id: `tuning-force-${name}`, get: () => state.tuning.forceGraph[key], set: (value: number) => { state.tuning.forceGraph[key] = value; }
    }))
  ];
  const stubFactorInput = document.getElementById("tuning-stub-factor") as HTMLInputElement | null;
  const stubMinInput = document.getElementById("tuning-stub-min") as HTMLInputElement | null;
  const stubMaxOffsetInput = document.getElementById("tuning-stub-max-offset") as HTMLInputElement | null;
  const verticalOffsetInput = document.getElementById("tuning-vertical-offset") as HTMLInputElement | null;
  const columnGapInput = document.getElementById("tuning-column-gap") as HTMLInputElement | null;
  const hoverDimSymbolsInput = document.getElementById("tuning-hover-dim-symbols") as HTMLInputElement | null;
  const hoverDimConnectionsInput = document.getElementById("tuning-hover-dim-connections") as HTMLInputElement | null;
  const selfLoopTaperInput = document.getElementById("tuning-self-loop-taper") as HTMLInputElement | null;
  const laceReachInput = document.getElementById("tuning-lace-reach") as HTMLInputElement | null;
  const laceCurlInput = document.getElementById("tuning-lace-curl") as HTMLInputElement | null;
  const laceWidthInput = document.getElementById("tuning-lace-width") as HTMLInputElement | null;
  const symbolOrderSelect = document.getElementById("tuning-symbol-order") as HTMLSelectElement | null;
  const moveMsInput = document.getElementById("tuning-move-ms") as HTMLInputElement | null;
  const arrivalSelect = document.getElementById("tuning-arrival") as HTMLSelectElement | null;
  const arrivalWaitsSelect = document.getElementById("tuning-arrival-waits") as HTMLSelectElement | null;
  const arrivalRestInput = document.getElementById("tuning-arrival-rest") as HTMLInputElement | null;
  const framingSelect = document.getElementById("tuning-framing") as HTMLSelectElement | null;
  const stepSelect = document.getElementById("tuning-step") as HTMLSelectElement | null;
  const directionMarksSelect = document.getElementById("tuning-direction-marks") as HTMLSelectElement | null;
  const wayDownSelect = document.getElementById("tuning-way-down") as HTMLSelectElement | null;
  const paletteSelect = document.getElementById("tuning-palette") as HTMLSelectElement | null;
  const marblesSelect = document.getElementById("tuning-marbles") as HTMLSelectElement | null;
  const whileMovingSelect = document.getElementById("tuning-while-moving") as HTMLSelectElement | null;
  const frameSelect = document.getElementById("tuning-frame") as HTMLSelectElement | null;
  const hubPinsSelect = document.getElementById("tuning-hub-pins") as HTMLSelectElement | null;
  const slotLinesInput = document.getElementById("tuning-slot-lines") as HTMLInputElement | null;
  const textResistanceInput = document.getElementById("tuning-text-resistance") as HTMLInputElement | null;
  const controlResistanceInput = document.getElementById("tuning-control-resistance") as HTMLInputElement | null;
  const nameGrowthInput = document.getElementById("tuning-name-growth") as HTMLInputElement | null;
  const orderStartsInput = document.getElementById("tuning-order-starts") as HTMLInputElement | null;
  const searchStartsInput = document.getElementById("tuning-search-starts") as HTMLInputElement | null;
  const searchPatienceInput = document.getElementById("tuning-search-patience") as HTMLInputElement | null;
  // Least Gain, a trial of 2026-11-30, in per cent of the shown picture's price; it takes effect at the next picture's search.
  const searchLeastGainInput = document.getElementById("tuning-search-least-gain") as HTMLInputElement | null;
  const churnCostInput = document.getElementById("tuning-churn-cost") as HTMLInputElement | null;
  const membraneEvennessInput = document.getElementById("tuning-membrane-evenness") as HTMLInputElement | null;
  const membraneSimplicityInput = document.getElementById("tuning-membrane-simplicity") as HTMLInputElement | null;
  const rowLevelnessInput = document.getElementById("tuning-row-levelness") as HTMLInputElement | null;
  const returnCostInput = document.getElementById("tuning-return-cost") as HTMLInputElement | null;
  const historyAxisSelect = document.getElementById("tuning-history-axis") as HTMLSelectElement | null;
  const historyGranularitySelect = document.getElementById("tuning-history-granularity") as HTMLSelectElement | null;
  const historyPlayRateInput = document.getElementById("tuning-history-play-rate") as HTMLInputElement | null;
  const historyChangeEmphasisSelect = document.getElementById("tuning-history-change-emphasis") as HTMLSelectElement | null;
  const groupWrappersSelect = document.getElementById("tuning-force-group-wrappers") as HTMLSelectElement | null;
  const scanGrowthSelect = document.getElementById("tuning-force-scan-growth") as HTMLSelectElement | null;
  const scanPaceSelect = document.getElementById("tuning-force-scan-pace") as HTMLSelectElement | null;
  const structureLinesSelect = document.getElementById("tuning-force-structure-lines") as HTMLSelectElement | null;
  const flowPolaritySelect = document.getElementById("tuning-force-flow-polarity") as HTMLSelectElement | null;
  const chamberStyleSelect = document.getElementById("tuning-force-chamber-style") as HTMLSelectElement | null;

  const wireSlider = (input: HTMLInputElement | null, outputId: string, setter: (v: number) => void): void => {
    if (!input) return;
    const output = document.getElementById(outputId) as HTMLOutputElement | null;
    input.addEventListener("input", () => {
      const value = parseFloat(input.value);
      setter(value);
      if (output) output.textContent = input.value;
      onTuningChange();
      if (state.view === "map" && state.perspective === "2d") {
        drawLocalConnections();
      }
    });
  };

  // Wire slider that also updates CSS custom property on the local-layout container
  const wireLocalMapSlider = (
    input: HTMLInputElement | null,
    outputId: string,
    cssProperty: string,
    setter: (v: number) => void
  ): void => {
    if (!input) return;
    const output = document.getElementById(outputId) as HTMLOutputElement | null;
    input.addEventListener("input", () => {
      const value = parseFloat(input.value);
      setter(value);
      if (output) output.textContent = input.value;
      onTuningChange();
      // Update CSS custom property on root (cascades to the Local Map)
      const cssValue = cssProperty === "--local-column-gap" ? `${value}px` : String(value);
      document.documentElement.style.setProperty(cssProperty, cssValue);
      if (state.view === "map" && state.perspective === "2d") {
        if (cssProperty === "--local-column-gap") onRender();
        else drawLocalConnections();
      }
    });
  };

  const clampToInput = (input: HTMLInputElement, value: number): number => {
    const min = input.min ? parseFloat(input.min) : Number.NEGATIVE_INFINITY;
    const max = input.max ? parseFloat(input.max) : Number.POSITIVE_INFINITY;
    if (!Number.isFinite(value)) {
      return parseFloat(input.value);
    }
    return Math.min(max, Math.max(min, value));
  };

  const setSlider = (input: HTMLInputElement | null, outputId: string, value: number, format?: (v: number) => string): number => {
    if (!input) return value;
    const clamped = clampToInput(input, value);
    input.value = String(clamped);
    const output = document.getElementById(outputId) as HTMLOutputElement | null;
    if (output) {
      output.textContent = format ? format(clamped) : input.value;
    }
    return clamped;
  };

  const syncTuningControlsFromState = (): void => {
    if (controlPerspective !== state.perspective) {
      document.querySelectorAll<HTMLDetailsElement>("details[data-tuning-perspective]").forEach(group => {
        group.open = group.dataset.tuningPerspective === state.perspective;
      });
      controlPerspective = state.perspective;
    }
    for (const slider of packingSliders) {
      slider.set(setSlider(document.getElementById(slider.id) as HTMLInputElement | null, `${slider.id}-value`, slider.get()));
    }
    state.tuning.bezier.stubFactor = setSlider(stubFactorInput, "tuning-stub-factor-value", state.tuning.bezier.stubFactor);
    state.tuning.bezier.stubMin = setSlider(stubMinInput, "tuning-stub-min-value", state.tuning.bezier.stubMin);
    state.tuning.bezier.stubMaxOffset = setSlider(stubMaxOffsetInput, "tuning-stub-max-offset-value", state.tuning.bezier.stubMaxOffset);
    state.tuning.bezier.verticalOffset = setSlider(verticalOffsetInput, "tuning-vertical-offset-value", state.tuning.bezier.verticalOffset);

    state.tuning.localMap.columnGap = setSlider(columnGapInput, "tuning-column-gap-value", state.tuning.localMap.columnGap, v => String(v));
    state.tuning.localMap.hoverDimSymbols = setSlider(hoverDimSymbolsInput, "tuning-hover-dim-symbols-value", state.tuning.localMap.hoverDimSymbols);
    state.tuning.localMap.hoverDimConnections = setSlider(hoverDimConnectionsInput, "tuning-hover-dim-connections-value", state.tuning.localMap.hoverDimConnections);
    state.tuning.localMap.selfLoopTaper = setSlider(selfLoopTaperInput, "tuning-self-loop-taper-value", state.tuning.localMap.selfLoopTaper);
    state.tuning.localMap.laceReach = setSlider(laceReachInput, "tuning-lace-reach-value", state.tuning.localMap.laceReach);
    state.tuning.localMap.laceCurl = setSlider(laceCurlInput, "tuning-lace-curl-value", state.tuning.localMap.laceCurl);
    state.tuning.localMap.laceWidth = setSlider(laceWidthInput, "tuning-lace-width-value", state.tuning.localMap.laceWidth);
    if (symbolOrderSelect) symbolOrderSelect.value = state.tuning.localMap.symbolOrder;
    state.tuning.localMap.moveMs = setSlider(moveMsInput, "tuning-move-ms-value", state.tuning.localMap.moveMs, v => String(v));
    if (arrivalSelect) arrivalSelect.value = state.tuning.localMap.arrival;
    if (arrivalWaitsSelect) arrivalWaitsSelect.value = state.tuning.localMap.arrivalWaits;
    state.tuning.localMap.arrivalRest = setSlider(arrivalRestInput, "tuning-arrival-rest-value", state.tuning.localMap.arrivalRest, v => String(v));
    if (framingSelect) framingSelect.value = state.tuning.localMap.framing;
    if (stepSelect) stepSelect.value = state.tuning.localMap.step;
    if (directionMarksSelect) directionMarksSelect.value = state.tuning.localMap.directionMarks;
    if (wayDownSelect) wayDownSelect.value = state.tuning.localMap.wayDown;
    if (paletteSelect) paletteSelect.value = state.tuning.appearance.palette;
    if (marblesSelect) marblesSelect.value = state.tuning.appearance.marbles;
    if (whileMovingSelect) whileMovingSelect.value = state.tuning.appearance.whileMoving;
    if (frameSelect) frameSelect.value = state.tuning.appearance.frame;
    if (hubPinsSelect) hubPinsSelect.value = state.tuning.localMap.hubPins;
    state.tuning.localMap.slotLines = setSlider(slotLinesInput, "tuning-slot-lines-value", state.tuning.localMap.slotLines, v => String(v));
    state.tuning.localMap.textResistance = setSlider(textResistanceInput, "tuning-text-resistance-value", state.tuning.localMap.textResistance, v => String(v));
    state.tuning.localMap.controlResistance = setSlider(controlResistanceInput, "tuning-control-resistance-value", state.tuning.localMap.controlResistance, v => String(v));
    state.tuning.localMap.nameGrowth = setSlider(nameGrowthInput, "tuning-name-growth-value", state.tuning.localMap.nameGrowth, v => String(v));
    state.tuning.localMap.orderStarts = setSlider(orderStartsInput, "tuning-order-starts-value", state.tuning.localMap.orderStarts, v => String(v));
    state.tuning.localMap.searchStarts = setSlider(searchStartsInput, "tuning-search-starts-value", state.tuning.localMap.searchStarts, v => String(v));
    state.tuning.localMap.searchPatience = setSlider(searchPatienceInput, "tuning-search-patience-value", state.tuning.localMap.searchPatience, v => String(v));
    state.tuning.localMap.searchLeastGain = setSlider(searchLeastGainInput, "tuning-search-least-gain-value", state.tuning.localMap.searchLeastGain, v => String(v));
    state.tuning.localMap.churnCost = setSlider(churnCostInput, "tuning-churn-cost-value", state.tuning.localMap.churnCost, v => String(v));
    state.tuning.localMap.membraneEvenness = setSlider(membraneEvennessInput, "tuning-membrane-evenness-value", state.tuning.localMap.membraneEvenness, v => String(v));
    state.tuning.localMap.membraneSimplicity = setSlider(membraneSimplicityInput, "tuning-membrane-simplicity-value", state.tuning.localMap.membraneSimplicity, v => String(v));
    state.tuning.localMap.rowLevelness = setSlider(rowLevelnessInput, "tuning-row-levelness-value", state.tuning.localMap.rowLevelness, v => String(v));
    state.tuning.localMap.returnCost = setSlider(returnCostInput, "tuning-return-cost-value", state.tuning.localMap.returnCost, v => String(v));
    if (historyAxisSelect) historyAxisSelect.value = state.tuning.history.axis;
    if (historyGranularitySelect) historyGranularitySelect.value = state.tuning.history.granularity;
    state.tuning.history.playRate = setSlider(historyPlayRateInput, "tuning-history-play-rate-value", state.tuning.history.playRate, v => String(v));
    if (historyChangeEmphasisSelect) historyChangeEmphasisSelect.value = state.tuning.history.changeEmphasis;
    if (groupWrappersSelect) groupWrappersSelect.value = state.tuning.forceGraph.groupWrappers;
    if (scanGrowthSelect) scanGrowthSelect.value = state.tuning.forceGraph.scanGrowth;
    if (scanPaceSelect) scanPaceSelect.value = state.tuning.forceGraph.scanPace;
    if (structureLinesSelect) structureLinesSelect.value = state.tuning.forceGraph.structureLines;
    if (flowPolaritySelect) flowPolaritySelect.value = state.tuning.forceGraph.flowPolarity;
    if (chamberStyleSelect) chamberStyleSelect.value = state.tuning.forceGraph.chamberStyle;

    // Set CSS custom properties on document root so they cascade to both views
    document.documentElement.style.setProperty("--local-column-gap", `${state.tuning.localMap.columnGap}px`);
    document.documentElement.style.setProperty("--hover-dim-symbols", String(state.tuning.localMap.hoverDimSymbols));
    document.documentElement.style.setProperty("--hover-dim-connections", String(state.tuning.localMap.hoverDimConnections));
    document.documentElement.style.setProperty("--self-loop-taper", String(state.tuning.localMap.selfLoopTaper));
  };

  // Ensure controls reflect restored state before wiring events.
  syncTuningControlsFromState();

  wireSlider(stubFactorInput, "tuning-stub-factor-value", v => { state.tuning.bezier.stubFactor = v; });
  wireSlider(stubMinInput, "tuning-stub-min-value", v => { state.tuning.bezier.stubMin = v; });
  wireSlider(stubMaxOffsetInput, "tuning-stub-max-offset-value", v => { state.tuning.bezier.stubMaxOffset = v; });
  wireSlider(verticalOffsetInput, "tuning-vertical-offset-value", v => { state.tuning.bezier.verticalOffset = v; });

  // Local Map tuning sliders
  wireLocalMapSlider(columnGapInput, "tuning-column-gap-value", "--local-column-gap", v => { state.tuning.localMap.columnGap = v; });
  wireLocalMapSlider(hoverDimSymbolsInput, "tuning-hover-dim-symbols-value", "--hover-dim-symbols", v => { state.tuning.localMap.hoverDimSymbols = v; });
  wireLocalMapSlider(hoverDimConnectionsInput, "tuning-hover-dim-connections-value", "--hover-dim-connections", v => { state.tuning.localMap.hoverDimConnections = v; });
  wireLocalMapSlider(selfLoopTaperInput, "tuning-self-loop-taper-value", "--self-loop-taper", v => { state.tuning.localMap.selfLoopTaper = v; });
  // The laces' shape: each dial redraws the wires, where the laces are, as it moves (the owner's ask, 2026-10-06).
  wireSlider(laceReachInput, "tuning-lace-reach-value", v => { state.tuning.localMap.laceReach = v; });
  wireSlider(laceCurlInput, "tuning-lace-curl-value", v => { state.tuning.localMap.laceCurl = v; });
  wireSlider(laceWidthInput, "tuning-lace-width-value", v => { state.tuning.localMap.laceWidth = v; });

  // The symbol order changes where every card's rows stand: the view re-renders.
  if (symbolOrderSelect) {
    symbolOrderSelect.addEventListener("change", () => {
      const value = symbolOrderSelect.value;
      state.tuning.localMap.symbolOrder = value === "alphabetical" || value === "appearance" ? value : "layout";
      onTuningChange();
      if (state.view === "map" && state.perspective === "2d") onRender();
    });
  }

  // The move's length takes effect at the next change of picture; nothing redraws now.
  if (moveMsInput) {
    const output = document.getElementById("tuning-move-ms-value") as HTMLOutputElement | null;
    moveMsInput.addEventListener("input", () => {
      state.tuning.localMap.moveMs = parseFloat(moveMsInput.value);
      if (output) output.textContent = moveMsInput.value;
      onTuningChange();
    });
  }
  // How the camera meets a new subject changes no picture: the next arrival reads it.
  if (arrivalSelect) {
    arrivalSelect.addEventListener("change", () => {
      state.tuning.localMap.arrival = ARRIVALS.find(choice => choice === arrivalSelect.value) ?? ARRIVALS[0];
      onTuningChange();
    });
  }
  if (arrivalWaitsSelect) {
    arrivalWaitsSelect.addEventListener("change", () => {
      state.tuning.localMap.arrivalWaits = ARRIVAL_WAITS.find(choice => choice === arrivalWaitsSelect.value) ?? ARRIVAL_WAITS[0];
      onTuningChange();
    });
  }
  if (arrivalRestInput) {
    const output = document.getElementById("tuning-arrival-rest-value") as HTMLOutputElement | null;
    arrivalRestInput.addEventListener("input", () => {
      state.tuning.localMap.arrivalRest = parseFloat(arrivalRestInput.value);
      if (output) output.textContent = arrivalRestInput.value;
      onTuningChange();
    });
  }
  // Who frames the camera changes no picture: the next re-frame or Fit reads it, and Fit's state says it at once.
  if (framingSelect) {
    framingSelect.addEventListener("change", () => {
      state.tuning.localMap.framing = FRAMINGS.find(choice => choice === framingSelect.value) ?? FRAMINGS[0];
      onTuningChange();
    });
  }
  // What a step frames changes no picture: the next step reads it.
  if (stepSelect) {
    stepSelect.addEventListener("change", () => {
      state.tuning.localMap.step = STEPS.find(choice => choice === stepSelect.value) ?? STEPS[0];
      onTuningChange();
    });
  }
  // The way down changes no picture: the next way down from the World Map reads it, and the board's panels and bar with it.
  if (wayDownSelect) {
    wayDownSelect.addEventListener("change", () => {
      state.tuning.localMap.wayDown = WAY_DOWNS.find(choice => choice === wayDownSelect.value) ?? WAY_DOWNS[0];
      onTuningChange();
    });
  }
  if (directionMarksSelect) {
    directionMarksSelect.addEventListener("change", () => {
      state.tuning.localMap.directionMarks = DIRECTION_MARKS.find(choice => choice === directionMarksSelect.value) ?? DIRECTION_MARKS[0];
      onTuningChange();
      if (state.view === "map" && state.perspective === "2d") drawLocalConnections();
    });
  }
  // The palette the page is drawn in (the colour pass, 2026-11-16): everything on screen takes it at once, nothing
  // moving, so that the choice can be judged and changed back in place; the viewer's own, saved and never in a link.
  if (paletteSelect) {
    paletteSelect.addEventListener("change", () => {
      state.tuning.appearance.palette = isPaletteName(paletteSelect.value) ? paletteSelect.value : DEFAULT_PALETTE;
      applyPalette(state.tuning.appearance.palette);
      onTuningChange();
    });
  }
  // Whether files are drawn as marbles (the marble trial, 2026-11-17): taken at once as a palette is, nothing moving.
  if (marblesSelect) {
    marblesSelect.addEventListener("change", () => {
      state.tuning.appearance.marbles = MARBLE_CHOICES.find(choice => choice === marblesSelect.value) ?? MARBLE_CHOICES[0];
      applyMarbles(state.tuning.appearance.marbles);
      onTuningChange();
    });
  }
  // How the 3D map draws while it moves (the While Moving trial, 2026-12-04): read by the renderer at its next frame.
  if (whileMovingSelect) {
    whileMovingSelect.addEventListener("change", () => {
      state.tuning.appearance.whileMoving = WHILE_MOVING.find(choice => choice === whileMovingSelect.value) ?? WHILE_MOVING[0];
      onTuningChange();
    });
  }
  // What frames the map (the Bare trial, 2026-11-19): taken at once, the select keeping focus wherever it now stands.
  if (frameSelect) {
    frameSelect.addEventListener("change", () => {
      state.tuning.appearance.frame = FRAME_CHOICES.find(choice => choice === frameSelect.value) ?? FRAME_CHOICES[0];
      onFrame(state.tuning.appearance.frame);
      onTuningChange();
    });
  }
  // What a pin on a file that many use draws changes which cards and closed directories the picture holds: it re-renders.
  if (hubPinsSelect) {
    hubPinsSelect.addEventListener("change", () => {
      state.tuning.localMap.hubPins = HUB_PINS.find(choice => choice === hubPinsSelect.value) ?? HUB_PINS[0];
      onTuningChange();
      if (state.view === "map" && state.perspective === "2d") onRender();
    });
  }

  // The starts before paint and the continuing search's cap and patience change which picture is drawn: the view re-renders.
  const rerenderSlider = (input: HTMLInputElement | null, outputId: string, setter: (v: number) => void): void => {
    if (!input) return;
    const output = document.getElementById(outputId) as HTMLOutputElement | null;
    input.addEventListener("input", () => {
      setter(parseFloat(input.value));
      if (output) output.textContent = input.value;
      onTuningChange();
      if (state.view === "map" && state.perspective === "2d") onRender();
    });
  };
  rerenderSlider(orderStartsInput, "tuning-order-starts-value", v => { state.tuning.localMap.orderStarts = v; });
  rerenderSlider(slotLinesInput, "tuning-slot-lines-value", v => { state.tuning.localMap.slotLines = v; });
  rerenderSlider(textResistanceInput, "tuning-text-resistance-value", v => { state.tuning.localMap.textResistance = v; });
  rerenderSlider(controlResistanceInput, "tuning-control-resistance-value", v => { state.tuning.localMap.controlResistance = v; });
  rerenderSlider(nameGrowthInput, "tuning-name-growth-value", v => { state.tuning.localMap.nameGrowth = v; });
  rerenderSlider(searchStartsInput, "tuning-search-starts-value", v => { state.tuning.localMap.searchStarts = v; });
  rerenderSlider(searchPatienceInput, "tuning-search-patience-value", v => { state.tuning.localMap.searchPatience = v; });
  rerenderSlider(searchLeastGainInput, "tuning-search-least-gain-value", v => { state.tuning.localMap.searchLeastGain = v; });
  rerenderSlider(churnCostInput, "tuning-churn-cost-value", v => { state.tuning.localMap.churnCost = v; });
  rerenderSlider(membraneEvennessInput, "tuning-membrane-evenness-value", v => { state.tuning.localMap.membraneEvenness = v; });
  rerenderSlider(membraneSimplicityInput, "tuning-membrane-simplicity-value", v => { state.tuning.localMap.membraneSimplicity = v; });
  rerenderSlider(rowLevelnessInput, "tuning-row-levelness-value", v => { state.tuning.localMap.rowLevelness = v; });
  rerenderSlider(returnCostInput, "tuning-return-cost-value", v => { state.tuning.localMap.returnCost = v; });

  // The history's scrubber redraws its ticks from these; the picture itself does not change.
  if (historyAxisSelect) {
    historyAxisSelect.addEventListener("change", () => {
      state.tuning.history.axis = historyAxisSelect.value === "time" ? "time" : "steps";
      onTuningChange();
      if (state.view === "map" && state.perspective === "3d") onRender();
    });
  }
  if (historyGranularitySelect) {
    historyGranularitySelect.addEventListener("change", () => {
      const value = historyGranularitySelect.value;
      state.tuning.history.granularity = value === "step" || value === "day" || value === "week" || value === "month" || value === "salient" ? value : "auto";
      onTuningChange();
      if (state.view === "map" && state.perspective === "3d") onRender();
    });
  }
  if (historyPlayRateInput) {
    const output = document.getElementById("tuning-history-play-rate-value") as HTMLOutputElement | null;
    historyPlayRateInput.addEventListener("input", () => {
      state.tuning.history.playRate = parseFloat(historyPlayRateInput.value);
      if (output) output.textContent = historyPlayRateInput.value;
      onTuningChange();
    });
  }
  // How a step's changed files are told apart in the picture: the 3D view draws them again at once (2026-10-31).
  if (historyChangeEmphasisSelect) {
    historyChangeEmphasisSelect.addEventListener("change", () => {
      const value = historyChangeEmphasisSelect.value;
      state.tuning.history.changeEmphasis = CHANGE_EMPHASES.find(emphasis => emphasis === value) ?? "glow";
      onTuningChange();
      if (state.view === "map" && state.perspective === "3d") onRender();
    });
  }

  // How the groups shown only by their seed are wrapped, an experiment (2026-11-05): the 3D view draws again at once.
  if (groupWrappersSelect) {
    groupWrappersSelect.addEventListener("change", () => {
      const value = groupWrappersSelect.value;
      state.tuning.forceGraph.groupWrappers = GROUP_WRAPPERS.find(wrappers => wrappers === value) ?? "off";
      onTuningChange();
      if (state.view === "map" && state.perspective === "3d") onRender();
    });
  }

  // The scan trial (2026-11-22): a choice of its order or its pace plays it from the start, so that it can be watched again.
  if (scanGrowthSelect) {
    scanGrowthSelect.addEventListener("change", () => {
      state.tuning.forceGraph.scanGrowth = SCAN_GROWTHS.find(choice => choice === scanGrowthSelect.value) ?? SCAN_GROWTHS[0];
      onTuningChange();
      onScanGrowth();
    });
  }
  if (scanPaceSelect) {
    scanPaceSelect.addEventListener("change", () => {
      state.tuning.forceGraph.scanPace = SCAN_PACES.find(choice => choice === scanPaceSelect.value) ?? SCAN_PACES[0];
      onTuningChange();
      onScanGrowth();
    });
  }
  // When 3D Structure draws file-to-file reference wires across the tree (2026-11-24): updates appearance without reheating.
  if (structureLinesSelect) {
    structureLinesSelect.addEventListener("change", () => {
      state.tuning.forceGraph.structureLines = STRUCTURE_LINES.find(choice => choice === structureLinesSelect.value) ?? STRUCTURE_LINES[0];
      onTuningChange();
      if (state.view === "map" && state.perspective === "3d") onRender();
    });
  }
  // Apical/basal vertical polarity and outward doorway pull in 3D Flow (2026-12-07).
  if (flowPolaritySelect) {
    flowPolaritySelect.addEventListener("change", () => {
      state.tuning.forceGraph.flowPolarity = FLOW_POLARITIES.find(choice => choice === flowPolaritySelect.value) ?? FLOW_POLARITIES[0];
      onTuningChange();
      if (state.view === "map" && state.perspective === "3d") onRender();
    });
  }
  // Architectural World-Primitive 3D cutaway chamber style (2026-12-07): appearance-only switch, no physics reheat.
  if (chamberStyleSelect) {
    chamberStyleSelect.addEventListener("change", () => {
      state.tuning.forceGraph.chamberStyle = CHAMBER_STYLE_CHOICES.find(choice => choice === chamberStyleSelect.value) ?? CHAMBER_STYLE_CHOICES[0];
      onTuningChange();
      if (state.view === "map" && state.perspective === "3d") onRender();
    });
  }

  for (const slider of packingSliders) {
    const input = document.getElementById(slider.id) as HTMLInputElement | null;
    input?.addEventListener("input", () => {
      slider.set(Number(input.value));
      syncTuningControlsFromState();
      onTuningChange();
      if (state.view === "map") onRender();
    });
  }
  document.getElementById("export-layout-settings")?.addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(layoutSettingsOf(state.tuning), null, 2) + "\n"], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "local-map-layout.json"; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  });
  refreshChanges();
  return () => { syncTuningControlsFromState(); refreshChanges(); };
}

/**
 * Give every tuning control its sentence from {@link TUNING_HELP}: as the tooltip of the control and of its label, for a
 * pointer, and in a visually hidden element beside the label that the control names by `aria-describedby`, for a screen
 * reader. The element stands outside the label so that the sentence describes the control without joining its name.
 */
function describeTuningControls(): void {
  for (const [id, sentence] of Object.entries(TUNING_HELP)) {
    const control = document.getElementById(id);
    if (!control) continue;
    const label = control.closest<HTMLElement>(".tuning-slider");
    const helpId = tuningHelpId(id);
    if (!document.getElementById(helpId)) {
      const help = document.createElement("span");
      help.id = helpId;
      help.className = "visually-hidden";
      (label ?? control).after(help);
    }
    control.setAttribute("aria-describedby", helpId);
    sayOfControl(id, sentence);
  }
}

/** Write a control's sentence: its tooltip and its label's, and the visually hidden description it names. */
function sayOfControl(id: string, sentence: string): void {
  const control = document.getElementById(id);
  if (!control) return;
  control.title = sentence;
  const label = control.closest<HTMLElement>(".tuning-slider");
  if (label) label.title = sentence;
  const help = document.getElementById(tuningHelpId(id));
  if (help) help.textContent = sentence;
}

/**
 * Where the browser cannot draw 3D (2026-11-21), the 3D layout's group is not offered, as the 3D control is not: its
 * levers would change a picture this browser never shows. The group stays where it stands, closed, its heading a focus
 * stop marked `aria-disabled` whose tooltip and description say why, and a press on it opens nothing. Its stored values
 * are left as they are, for the browser that draws 3D. The History group, also kept for 3D before 2026-11-19, drives the
 * scrubber both maps share and stays offered. The group is found by the lever it holds, the 3D map's Repulsion. Called
 * once, when the browser is known to refuse WebGL, which may be after the page's first picture (`index.ts`).
 */
export function withholdThreeDLayout(why: string): void {
  const group = document.getElementById("tuning-force-charge")?.closest<HTMLDetailsElement>('details[data-tuning-perspective="3d"]');
  const heading = group?.querySelector<HTMLElement>(":scope > summary");
  if (!group || !heading) return;
  group.open = false;
  heading.setAttribute("aria-disabled", "true");
  heading.title = why;
  heading.addEventListener("click", event => event.preventDefault());
  group.addEventListener("toggle", () => { if (group.open) group.open = false; });
}

/**
 * Where the bundle carries no history (2026-11-22), the scan trial's first-commit order is not offered, since only a
 * history says when each file was first committed: the choice stays in its list, disabled, and the lever's tooltip and
 * description say why, as the 3D control does where the browser refuses WebGL. A stored choice of it is left as it is.
 */
export function withholdFirstCommitOrder(why: string): void {
  const select = document.getElementById("tuning-force-scan-growth") as HTMLSelectElement | null;
  const option = select?.querySelector<HTMLOptionElement>('option[value="first-commit"]');
  if (!select || !option) return;
  option.disabled = true;
  sayOfControl("tuning-force-scan-growth", `${TUNING_HELP["tuning-force-scan-growth"]} ${why}`);
}
