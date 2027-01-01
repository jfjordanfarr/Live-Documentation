/**
 * Lazy, zero-overhead Gamepad API adapter for 2D/3D Local Map camera control,
 * FROM/TO path stepping, History scrubbing, and keyboard-equivalent actions.
 *
 * Installs ZERO animation frames when no controller is connected; starts polling
 * exclusively on `gamepadconnected` and tears down immediately once the last
 * controller disconnects. Pure deadzone/response-curve math is exported for tests.
 */

/** Pure radial/axis deadzone with smooth quadratic response curve for precise low-speed navigation. */
export function applyGamepadDeadzone(value: number, deadzone = 0.16): number {
  const abs = Math.abs(value);
  if (abs <= deadzone) return 0;
  const norm = Math.min(1, (abs - deadzone) / (1 - deadzone));
  return Math.sign(value) * norm * norm;
}

/** Standard Gamepad stick axes after deadzone shaping. */
export interface GamepadSticks {
  /** Left stick X (`-1` left .. `+1` right). */
  leftX: number;
  /** Left stick Y (`-1` up .. `+1` down). */
  leftY: number;
  /** Right stick X (`-1` left .. `+1` right). */
  rightX: number;
  /** Right stick Y (`-1` up .. `+1` down). */
  rightY: number;
}

/** Extract shaped dual-stick axes from a raw `Gamepad.axes` array. */
export function sampleGamepadSticks(axes: readonly number[], deadzone = 0.16): GamepadSticks {
  return {
    leftX: applyGamepadDeadzone(axes[0] ?? 0, deadzone),
    leftY: applyGamepadDeadzone(axes[1] ?? 0, deadzone),
    rightX: applyGamepadDeadzone(axes[2] ?? 0, deadzone),
    rightY: applyGamepadDeadzone(axes[3] ?? 0, deadzone)
  };
}

/** Standard Gamepad button indices (W3C Standard Gamepad layout). */
export const GAMEPAD_BUTTON = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  DPAD_UP: 12,
  DPAD_DOWN: 13,
  DPAD_LEFT: 14,
  DPAD_RIGHT: 15
} as const;

/** Compute newly pressed button indices (rising edges) between consecutive frames. */
export function risingButtonEdges(previous: readonly boolean[], current: readonly boolean[]): number[] {
  const pressed: number[] = [];
  for (let i = 0; i < current.length; i++) {
    if (current[i] && !previous[i]) pressed.push(i);
  }
  return pressed;
}

/** Application hooks driven by a connected Gamepad. */
export interface GamepadActions {
  /** Whether the active surface should consume gamepad camera/navigation input. */
  isActive(): boolean;
  /** Left stick (2D pan or 3D orbit) scaled by frame delta seconds. */
  onLeftStick(x: number, y: number, dtSec: number): void;
  /** Right stick (2D/3D zoom via Y + 3D pan / 2D fine pan via X) scaled by frame delta seconds. */
  onRightStick(x: number, y: number, dtSec: number): void;
  /** Shoulder bumpers (`-1` = LB / previous, `+1` = RB / next): step Path or History. */
  onStepShoulder(delta: -1 | 1): void;
  /** D-pad discrete stepping (`dx`, `dy` in `{-1, 0, 1}`). */
  onDpad(dx: -1 | 0 | 1, dy: -1 | 0 | 1): void;
  /** A button: activate / inspect focused item. */
  onPrimary(): void;
  /** X button: into the focused item. */
  onEnter(): void;
  /** B button: Escape / dismiss reader or menu. */
  onBack(): void;
  /** Y button: Fit / recenter camera. */
  onFit(): void;
}

/** Lifecycle handle for the lazy Gamepad API controller. */
export interface GamepadController {
  /** Whether at least one gamepad is currently polling. */
  isConnected(): boolean;
  /** Remove event listeners and cancel any active poll frame. */
  dispose(): void;
}

/**
 * Attach lazy Gamepad API support to `window`. No `requestAnimationFrame` runs
 * until a controller connects (`gamepadconnected`) or is already reported connected.
 */
export function createGamepadController(actions: GamepadActions): GamepadController {
  let frame = 0;
  let lastTime = 0;
  let connected = false;
  const prevButtons = new Map<number, boolean[]>();

  const listGamepads = (): Array<Gamepad | null> => {
    if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return [];
    try {
      return Array.from(navigator.getGamepads() ?? []);
    } catch {
      return [];
    }
  };

  const stop = (): void => {
    connected = false;
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    prevButtons.clear();
  };

  const tick = (now: number): void => {
    frame = 0;
    const pads = listGamepads().filter((pad): pad is Gamepad => Boolean(pad && pad.connected));
    if (!pads.length) {
      stop();
      return;
    }
    const dtSec = lastTime > 0 ? Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)) : 1 / 60;
    lastTime = now;

    if (actions.isActive() && document.visibilityState !== "hidden") {
      for (const pad of pads) {
        const sticks = sampleGamepadSticks(pad.axes);
        if (sticks.leftX !== 0 || sticks.leftY !== 0) {
          actions.onLeftStick(sticks.leftX, sticks.leftY, dtSec);
        }
        if (sticks.rightX !== 0 || sticks.rightY !== 0) {
          actions.onRightStick(sticks.rightX, sticks.rightY, dtSec);
        }
        const curr = pad.buttons.map(btn => Boolean(btn?.pressed));
        const prev = prevButtons.get(pad.index) ?? [];
        const edges = risingButtonEdges(prev, curr);
        prevButtons.set(pad.index, curr);
        for (const btn of edges) {
          if (btn === GAMEPAD_BUTTON.LB) actions.onStepShoulder(-1);
          else if (btn === GAMEPAD_BUTTON.RB) actions.onStepShoulder(1);
          else if (btn === GAMEPAD_BUTTON.A) actions.onPrimary();
          else if (btn === GAMEPAD_BUTTON.X) actions.onEnter();
          else if (btn === GAMEPAD_BUTTON.B) actions.onBack();
          else if (btn === GAMEPAD_BUTTON.Y) actions.onFit();
          else if (btn === GAMEPAD_BUTTON.DPAD_LEFT) actions.onDpad(-1, 0);
          else if (btn === GAMEPAD_BUTTON.DPAD_RIGHT) actions.onDpad(1, 0);
          else if (btn === GAMEPAD_BUTTON.DPAD_UP) actions.onDpad(0, -1);
          else if (btn === GAMEPAD_BUTTON.DPAD_DOWN) actions.onDpad(0, 1);
        }
      }
    }
    frame = requestAnimationFrame(tick);
  };

  const start = (): void => {
    connected = true;
    if (!frame) {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const onConnected = (): void => start();
  const onDisconnected = (): void => {
    const remaining = listGamepads().some(pad => Boolean(pad && pad.connected));
    if (!remaining) stop();
  };

  if (typeof window !== "undefined") {
    window.addEventListener("gamepadconnected", onConnected);
    window.addEventListener("gamepaddisconnected", onDisconnected);
    if (listGamepads().some(pad => Boolean(pad && pad.connected))) {
      start();
    }
  }

  return {
    isConnected: () => connected,
    dispose(): void {
      stop();
      if (typeof window !== "undefined") {
        window.removeEventListener("gamepadconnected", onConnected);
        window.removeEventListener("gamepaddisconnected", onDisconnected);
      }
    }
  };
}
