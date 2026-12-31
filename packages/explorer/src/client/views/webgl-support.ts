/**
 * Detects whether the browser can create the WebGL 2 context needed by the 3D
 * Local Map and resolves requested perspectives cleanly back to 2D when it
 * cannot.
 *
 * Probes lazily on the first 3D request or once the page is idle so 2D visits
 * pay no GPU startup delay, immediately releases the test context, and leaves
 * a user's remembered 3D preference intact for capable browsers.
 */

import type { LocalMapPerspective } from "../types";

/**
 * Why 3D is not offered, said by the 3D control and by Tuning's 3D layout as their tooltip and accessible description.
 * "Does not offer" rather than "has turned off": a browser may refuse WebGL by a policy, a driver on its blocklist or a
 * machine with no graphics at all, and the sentence should not blame it for the last (the root's correction, 2026-11-21).
 */
export const WEBGL_REFUSED = "3D needs WebGL, which this browser does not offer";

/**
 * Why 3D is not offered while the browser holds the 3D map's WebGL context back (2026-12-04): a remote desktop session
 * that disconnects, a driver reset, or a browser that takes the context from a tab it put away. Said, as the refusal is,
 * by the 3D control; the browser may give the context back, and 3D is offered again then.
 */
export const WEBGL_LOST = "The browser has taken back 3D's drawing; 3D returns when the browser gives it back";

/**
 * How long a lost context is waited for before the person is shown the 2D map: a driver that resets gives it back within
 * about a second, and a picture that comes straight back should not be traded for another and back again.
 */
export const LOST_GRACE_MS = 2_000;

/** The WebGL 2 context's attributes `SpatialRenderer` asks for; Three adds only its defaults beside them. */
const RENDERER_CONTEXT: WebGLContextAttributes = { antialias: true, alpha: true };

/** Something that hands out a canvas, so that the question can be asked of a stand-in. */
export type CanvasSource = () => Pick<HTMLCanvasElement, "getContext">;

/** Whether pictures are made by the processor, for want of a graphics card, as far as the browser says. */
let byProcessor = false;

/** Whether a canvas from this source gives the 3D map's context; a refusal, by null or by a throw, is a no. */
export function drawsWebgl(canvas: CanvasSource): boolean {
  try {
    const context = canvas().getContext("webgl2", RENDERER_CONTEXT);
    if (!context) return false;
    // Who draws is asked of the same context: to make one takes a tenth of a second and more.
    const who = context.getExtension("WEBGL_debug_renderer_info"); byProcessor = who !== null && /swiftshader|llvmpipe|basic render|software/iu.test(String((context).getParameter(who.UNMASKED_RENDERER_WEBGL)));
    // The browser holds only a few contexts at once: this one is let go, not left for the collector.
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** The answer, once asked: the one place it is held for the page's life. */
let answer: boolean | undefined;

/** Whether this browser draws the 3D map, asked of a fresh canvas the first time and remembered for the page's life. */
export function webglOffered(): boolean {
  answer ??= drawsWebgl(() => document.createElement("canvas"));
  return answer;
}

/** Whether 3D pictures are made by the processor here, for want of a graphics card. */
export function webglByProcessor(): boolean {
  webglOffered();
  return byProcessor;
}

/** The answer if the browser has been asked, else undefined; asks nothing. */
export function webglKnown(): boolean | undefined {
  return answer;
}

/**
 * The perspective shown for one requested: the request, unless it is 3D and the browser cannot draw it. The browser is
 * asked only for a request of 3D, so that a 2D request costs nothing.
 */
export function perspectiveShown(requested: LocalMapPerspective, offered: () => boolean): LocalMapPerspective {
  return requested === "3d" && !offered() ? "2d" : requested;
}

/**
 * The perspective remembered for the next visit: the one shown where both can be drawn; where 3D cannot, the one
 * remembered before, so that a person who chose 3D still arrives in it on a browser that draws it; and before the
 * browser has been asked, the one remembered before as well, since a remembered 3D may only be put aside once the
 * browser is known to draw it.
 */
export function perspectiveRemembered(shown: LocalMapPerspective, before: LocalMapPerspective | undefined, offered: boolean | undefined): LocalMapPerspective {
  return offered === true ? shown : before ?? shown;
}

/**
 * Runs `then` once the page is idle, or after `most` ms whatever happens. Where the browser has no idle callback (Safari)
 * it runs after `most` ms: a timer of no delay would run before the first picture, which is what the wait is for.
 */
export function whenIdle(then: () => void, most: number): void {
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(() => then(), { timeout: most });
  else window.setTimeout(then, most);
}
