/** In the place of fineness.ts: the same questions and answers, and the workers' time in the place of the card's. */
import type { Camera, Scene } from "three-itself";
import { Soft, type Wish } from "./soft";
import { change, eyeOpen, glare, least, near, pluck, sunColour, sunFrom, swell, through } from "shaders-itself";
export type { Wish };
const uniforms = () => ({ near: near.value, eye: eyeOpen.value, glare: glare.value, through: through.value, change: change.value, least: least.value, swell: swell.value, pluck: pluck.value, sunny: sunColour.value.toArray(), sun: sunFrom.value.toArray() });
export class Fineness {
  wish: Wish = "auto"; drawn = 1; constructor(private readonly renderer: any, _byHand: boolean) {}
  get moving(): number { return this.wish === "sharp" ? 1 : this.wish === "fast" ? 0.5 : Soft.one?.chooser.share ?? 1; } get measured(): boolean { return true; } get beside(): [Scene, Camera] { return [null!, null!]; } felt(): void { /* The workers say it. */ }
  draw(scene: Scene, camera: Camera, share: number): void { Soft.one?.draw(scene, camera, share, uniforms); }
}
