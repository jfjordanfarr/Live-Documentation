/**
 * Interactive offline client for Track 3's Tandem 3D Flow <-> 2D Isolate Motion Trial (`dist/Transitions/Start.html`).
 *
 * Strictly offline, zero external requests, zero inline event handlers, zero emoji.
 * Yields immediately on scrubber drag, wheel scrub, or keyboard input (`Space`, `ArrowLeft`, `ArrowRight`, `1..4`, `0`/`Esc`).
 */
import { renderChoreographyFrame, VARIANTS, type FrameTelemetry, type TrialPalette, type VariantId } from "./choreography.ts";
import type { CapturedScenario } from "./capture.mts";

interface BundlePayload {
  capturedAt: string;
  palettes: { dark: TrialPalette; paper: TrialPalette };
  scenarios: CapturedScenario[];
}

declare const __TRIAL_DATA__: BundlePayload;

type DirectionMode = "3d-to-2d" | "2d-to-3d" | "ping-pong";
type ThemeMode = "dark" | "paper";
type ViewMode = "grid" | VariantId;

interface TrialState {
  scenarioId: string;
  direction: DirectionMode;
  theme: ThemeMode;
  view: ViewMode;
  speed: 1 | 0.25;
  playing: boolean;
  t: number;
  pingDir: 1 | -1;
}

const DURATION_MS = 1400;

function boot(): void {
  const payload = __TRIAL_DATA__;
  const state: TrialState = {
    scenarioId: payload.scenarios[0].id,
    direction: "3d-to-2d",
    theme: "dark",
    view: "grid",
    speed: 1,
    playing: false,
    t: 0,
    pingDir: 1
  };

  const root = document.getElementById("trial-root")!;
  const stage = document.getElementById("trial-stage")!;
  const scrubber = document.getElementById("trial-scrubber") as HTMLInputElement;
  const readout = document.getElementById("trial-t-readout")!;
  const playBtn = document.getElementById("btn-play") as HTMLButtonElement;

  const cards = new Map<VariantId, {
    cell: HTMLElement;
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    tag: HTMLElement;
    dot: HTMLElement;
  }>();

  for (const meta of VARIANTS) {
    const cell = document.createElement("section");
    cell.className = "quad-cell";
    cell.dataset.variant = meta.id;
    cell.setAttribute("aria-label", meta.fullTitle);

    const canvas = document.createElement("canvas");
    canvas.className = "quad-canvas";
    const ctx = canvas.getContext("2d")!;

    const badge = document.createElement("div");
    badge.className = "quad-badge";
    const dot = document.createElement("span");
    dot.className = "quad-dot";
    const tag = document.createElement("span");
    tag.className = "quad-tag";
    tag.textContent = meta.shortLabel;
    badge.append(dot, tag);

    cell.append(canvas, badge);
    cell.addEventListener("dblclick", () => {
      state.view = state.view === "grid" ? meta.id : "grid";
      syncControls();
      renderNow();
    });

    stage.append(cell);
    cards.set(meta.id, { cell, canvas, ctx, tag, dot });
  }

  const activeScenario = (): CapturedScenario =>
    payload.scenarios.find(s => s.id === state.scenarioId) ?? payload.scenarios[0];

  const activePalette = (): TrialPalette =>
    state.theme === "paper" ? payload.palettes.paper : payload.palettes.dark;

  function applyThemeVars(): void {
    const p = activePalette();
    root.dataset.theme = state.theme;
    root.style.setProperty("--ground-page", p.groundPage);
    root.style.setProperty("--ground-deep", p.groundDeep);
    root.style.setProperty("--ground-surface", p.groundSurface);
    root.style.setProperty("--ground-card", p.groundCard);
    root.style.setProperty("--line-border", p.lineBorder);
    root.style.setProperty("--text-strong", p.textStrong);
    root.style.setProperty("--text-normal", p.textNormal);
    root.style.setProperty("--text-muted", p.textMuted);
    root.style.setProperty("--state-selected", p.stateSelected);
    root.style.setProperty("--role-offers", p.roleOffers);
  }

  function syncControls(): void {
    applyThemeVars();
    stage.dataset.view = state.view;
    for (const [id, entry] of cards) {
      entry.cell.hidden = state.view !== "grid" && state.view !== id;
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-scenario]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.scenario === state.scenarioId));
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-direction]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.direction === state.direction));
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-theme-pick]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.themePick === state.theme));
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-view-pick]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.viewPick === state.view));
    }
    for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-speed]")) {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.speed) === state.speed));
    }
    playBtn.setAttribute("aria-pressed", String(state.playing));
    playBtn.textContent = state.playing ? "Pause" : "Play";
    scrubber.value = String(Math.round(state.t * 1000));
    readout.textContent = `t = ${state.t.toFixed(2)}`;
  }

  const lastTelemetry = new Map<VariantId, FrameTelemetry>();

  function renderNow(): Record<VariantId, FrameTelemetry> {
    const scenario = activeScenario();
    const palette = activePalette();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const highDetail = state.view !== "grid";

    for (const [id, entry] of cards) {
      if (entry.cell.hidden) continue;
      const rect = entry.cell.getBoundingClientRect();
      const cssW = Math.max(120, Math.round(rect.width));
      const cssH = Math.max(90, Math.round(rect.height));
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (entry.canvas.width !== targetW || entry.canvas.height !== targetH) {
        entry.canvas.width = targetW;
        entry.canvas.height = targetH;
      }
      const ctx = entry.ctx;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Fill canvas backdrop cleanly with active ground before centered aspect-preserving stage transform
      const bg = palette.groundSurface;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cssW, cssH);

      const scale = Math.min(cssW / scenario.stageW, cssH / scenario.stageH);
      const ox = (cssW - scenario.stageW * scale) * 0.5;
      const oy = (cssH - scenario.stageH * scale) * 0.5;

      // Extend stage background seamlessly across letterbox edges so quads never show hard bars
      const frameProgress = 1 - state.t;
      const bgBlend = Math.max(0, Math.min(1, (frameProgress - 0.5) / 0.5));
      ctx.fillStyle = bgBlend > 0.5 ? palette.groundScene : palette.groundSurface;
      ctx.fillRect(0, 0, cssW, cssH);

      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      const telemetry = renderChoreographyFrame(ctx, scenario, palette, id, state.t, { highDetail });
      ctx.restore();

      lastTelemetry.set(id, telemetry);
      entry.dot.dataset.active = telemetry.contourVisibility > 0.05 ? "true" : "false";
    }

    scrubber.value = String(Math.round(state.t * 1000));
    readout.textContent = `t = ${state.t.toFixed(2)}`;
    return Object.fromEntries(lastTelemetry) as Record<VariantId, FrameTelemetry>;
  }

  let rafId = 0;
  let lastNow = 0;

  function stopPlayback(): void {
    state.playing = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    syncControls();
  }

  function stepAnimation(now: number): void {
    if (!state.playing) return;
    const dt = lastNow > 0 ? Math.min(80, now - lastNow) : 16;
    lastNow = now;
    const deltaT = (dt / DURATION_MS) * state.speed;

    if (state.direction === "3d-to-2d") {
      state.t = Math.min(1, state.t + deltaT);
      if (state.t >= 1) {
        renderNow();
        stopPlayback();
        return;
      }
    } else if (state.direction === "2d-to-3d") {
      state.t = Math.max(0, state.t - deltaT);
      if (state.t <= 0) {
        renderNow();
        stopPlayback();
        return;
      }
    } else {
      state.t += deltaT * state.pingDir;
      if (state.t >= 1) {
        state.t = 1;
        state.pingDir = -1;
      } else if (state.t <= 0) {
        state.t = 0;
        state.pingDir = 1;
      }
    }

    renderNow();
    rafId = requestAnimationFrame(stepAnimation);
  }

  function startPlayback(): void {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      state.t = state.direction === "2d-to-3d" ? 0 : 1;
      renderNow();
      return;
    }
    if (state.direction === "3d-to-2d" && state.t >= 0.999) state.t = 0;
    if (state.direction === "2d-to-3d" && state.t <= 0.001) state.t = 1;
    state.playing = true;
    lastNow = performance.now();
    syncControls();
    rafId = requestAnimationFrame(stepAnimation);
  }

  // Wire controls strictly via addEventListener (CSP-clean, zero inline handlers)
  for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-scenario]")) {
    btn.addEventListener("click", () => {
      state.scenarioId = btn.dataset.scenario!;
      syncControls();
      renderNow();
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-direction]")) {
    btn.addEventListener("click", () => {
      state.direction = btn.dataset.direction as DirectionMode;
      if (!state.playing) {
        state.t = state.direction === "2d-to-3d" ? 1 : 0;
      }
      syncControls();
      renderNow();
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-theme-pick]")) {
    btn.addEventListener("click", () => {
      state.theme = btn.dataset.themePick as ThemeMode;
      syncControls();
      renderNow();
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-view-pick]")) {
    btn.addEventListener("click", () => {
      state.view = btn.dataset.viewPick as ViewMode;
      syncControls();
      renderNow();
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>("[data-speed]")) {
    btn.addEventListener("click", () => {
      state.speed = Number(btn.dataset.speed) === 0.25 ? 0.25 : 1;
      syncControls();
    });
  }
  playBtn.addEventListener("click", () => {
    if (state.playing) stopPlayback();
    else startPlayback();
  });
  scrubber.addEventListener("input", () => {
    if (state.playing) stopPlayback();
    state.t = Number(scrubber.value) / 1000;
    renderNow();
  });
  stage.addEventListener("wheel", (event) => {
    event.preventDefault();
    if (state.playing) stopPlayback();
    const step = event.deltaY > 0 ? 0.04 : -0.04;
    state.t = Math.max(0, Math.min(1, state.t + step));
    renderNow();
  }, { passive: false });

  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement && event.key !== "Escape") return;
    if (event.key === " ") {
      event.preventDefault();
      if (state.playing) stopPlayback();
      else startPlayback();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      if (state.playing) stopPlayback();
      state.t = Math.min(1, state.t + 0.05);
      renderNow();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (state.playing) stopPlayback();
      state.t = Math.max(0, state.t - 0.05);
      renderNow();
    } else if (event.key === "Escape" || event.key === "0") {
      state.view = "grid";
      syncControls();
      renderNow();
    } else if (event.key === "1") { state.view = "A"; syncControls(); renderNow(); }
    else if (event.key === "2") { state.view = "B"; syncControls(); renderNow(); }
    else if (event.key === "3") { state.view = "C"; syncControls(); renderNow(); }
    else if (event.key === "4") { state.view = "D"; syncControls(); renderNow(); }
  });

  window.addEventListener("resize", () => { renderNow(); });

  // Expose deterministic inspection/recording handle for offline Playwright audit & WebM recording
  (window as unknown as Record<string, unknown>).__trial = {
    setState(patch: Partial<TrialState>) {
      if (state.playing) stopPlayback();
      Object.assign(state, patch);
      syncControls();
      return renderNow();
    },
    setT(value: number) {
      if (state.playing) stopPlayback();
      state.t = Math.max(0, Math.min(1, value));
      return renderNow();
    },
    getState: () => ({ ...state }),
    getTelemetry: () => Object.fromEntries(lastTelemetry)
  };

  syncControls();
  renderNow();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
