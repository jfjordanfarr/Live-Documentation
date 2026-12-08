/**
 * The contrast of text against what stands behind it, as WCAG 2 defines it, from the colours a browser computes:
 * the backgrounds of an element and its ancestors are laid over one another, the text's colour over them, and the
 * two relative luminances give the ratio. Pure, so that a spec reads the computed colours in the page and judges
 * them here; WCAG AA asks 4.5:1 of text that is not large. An element's `opacity` is not a colour the browser
 * computes: a spec that reads a faded element folds the opacity into the text's alpha itself.
 */

/** A colour as red, green and blue from 0 to 255 and an alpha from 0 to 1. */
export type Rgba = [number, number, number, number];

/**
 * The smallest ratio WCAG AA accepts for text (SC 1.4.3) that is not large: large text is 18 points (24 CSS px) or
 * more, or 14 points (about 18.66 CSS px) bold or more. No spec holds text to less, since none measures text so large.
 */
export const AA_SMALL_TEXT = 4.5;

/**
 * The smallest ratio WCAG AA accepts for a graphic a person needs to see to use a control or understand content, such
 * as a glyph that is a button's only sign (SC 1.4.11, Non-text Contrast). Never a floor for words.
 */
export const AA_NON_TEXT = 3;

/** A computed CSS colour: `rgb(…)`, `rgba(…)`, or CSS Color 4 `color(srgb r g b [/ a])` as `getComputedStyle` writes them. */
export function parseColour(css: string): Rgba {
  const trimmed = css.trim();
  const srgb = /^color\(\s*srgb\s+([^)]+)\)$/iu.exec(trimmed);
  if (srgb) {
    const tokens = srgb[1].match(/-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?%?/giu);
    if (!tokens || tokens.length < 3 || tokens.length > 4) throw new Error(`Not a computed rgb colour: ${css}`);
    const unit = (token: string): number => (token.endsWith("%") ? parseFloat(token) / 100 : parseFloat(token));
    const clampByte = (value: number): number => Math.max(0, Math.min(255, value * 255));
    const alpha = tokens[3] === undefined ? 1 : Math.max(0, Math.min(1, unit(tokens[3])));
    return [clampByte(unit(tokens[0])), clampByte(unit(tokens[1])), clampByte(unit(tokens[2])), alpha];
  }
  const numbers = trimmed.match(/-?[\d.]+/gu)?.map(Number);
  if (!/^rgba?\(/u.test(trimmed) || !numbers || numbers.length < 3) throw new Error(`Not a computed rgb colour: ${css}`);
  return [numbers[0], numbers[1], numbers[2], numbers[3] ?? 1];
}

/** One colour laid over an opaque one by its alpha. */
export function over(top: Rgba, below: Rgba): Rgba {
  const alpha = top[3];
  return [0, 1, 2].map(i => top[i] * alpha + below[i] * (1 - alpha)).concat(1) as Rgba;
}

/**
 * The opaque colour behind an element: its ancestors' backgrounds and its own, outermost first, laid over the
 * browser's white canvas.
 */
export function backdrop(layers: readonly string[]): Rgba {
  return layers.reduce<Rgba>((below, layer) => over(parseColour(layer), below), [255, 255, 255, 1]);
}

/** WCAG 2's relative luminance of an opaque colour. */
export function luminance(colour: Rgba): number {
  const linear = (channel: number): number => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(colour[0]) + 0.7152 * linear(colour[1]) + 0.0722 * linear(colour[2]);
}

/** The contrast ratio of a text colour, laid over its opaque backdrop when translucent, against that backdrop: 1 to 21. */
export function contrastRatio(text: Rgba, behind: Rgba): number {
  const a = luminance(over(text, behind));
  const b = luminance(behind);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
