// A proposal, not a change: for each palette, the caution hue that stands farthest from every identity colour and the
// signals (error, change, cue), at least 3:1 on the card and the page, measured as palette.test.ts measures.
import path from "node:path";
import { pathToFileURL } from "node:url";

// Usage, from the repository root: npx tsx --tsconfig ./tsconfig.base.json <this folder>/caution-hue.mts "$PWD"
const REPO = process.argv[2];
const palettes = await import(pathToFileURL(path.join(REPO, "packages/explorer/src/client/palette.ts")).href);

const channels = (hex: string): number[] => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const linear = (hex: string): number[] => channels(hex).map(v => v / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const labOf = ([r, g, b]: number[]): number[] => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const SIM: Record<string, number[][]> = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]]
};
const seen = (hex: string, vision: string): number[] => {
  const rgb = linear(hex);
  return labOf(vision === "full" ? rgb : SIM[vision].map(row => Math.max(0, Math.min(1, row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]))));
};
const apart = (a: string, b: string, vision: string): number => { const p = seen(a, vision), q = seen(b, vision); return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const luminance = (hex: string): number => { const [r, g, b] = linear(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string): number => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// OKLCH to sRGB hex, or null when out of gamut.
const fromOklch = (L: number, C: number, h: number): string | null => {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  if (rgb.some(v => v < -0.0005 || v > 1.0005)) return null;
  return `#${rgb.map(v => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055))).map(v => Math.min(255, Math.max(0, v)).toString(16).padStart(2, "0")).join("")}`;
};

for (const [from, to, step] of [[0, 358, 2], [40, 100, 1]] as const) for (const [name, key] of [["Graphite Vivid", "GRAPHITE_VIVID"], ["Today", "TODAY"], ["Moonlit Ink", "MOONLIT_INK"], ["Slate Structure", "SLATE_STRUCTURE"], ["Aurora Night", "AURORA_NIGHT"], ["Rosewood Jade", "ROSEWOOD_JADE"], ["Paper", "PAPER"]] as const) {
  const p = palettes[key];
  const others: Record<string, string> = {
    offers: p.role.offers, uses: p.role.uses, implementation: p.kind.implementation, test: p.kind.test, asset: p.kind.asset, document: p.kind.document, directory: p.kind.directory,
    changed: p.history.changed, cue: p.signal.cue, error: p.signal.error, hasTests: p.hasTests.mark, hasDocs: p.hasDocs.mark
  };
  let best: { hex: string; score: number; nearest: string; full: number; cvd: number; card: number; page: number } | null = null;
  for (let L = 0.3; L <= 0.95; L += 0.01) for (let C = 0.06; C <= 0.25; C += 0.01) for (let h = from; h <= to; h += step) {
    const hex = fromOklch(L, C, h);
    if (!hex) continue;
    const card = contrast(hex, p.ground.card), page = contrast(hex, p.ground.page);
    if (card < 3 || page < 3) continue;
    let full = Infinity, cvd = Infinity, nearest = "";
    for (const [other, colour] of Object.entries(others)) {
      const f = apart(hex, colour, "full");
      if (f < full) { full = f; nearest = other; }
      cvd = Math.min(cvd, apart(hex, colour, "protanopia"), apart(hex, colour, "deuteranopia"));
    }
    // Full vision counts most; a colour-blind reader's floor is the palette test's 8.
    const score = Math.min(full, cvd * 15 / 8);
    if (!best || score > best.score) best = { hex, score, nearest, full, cvd, card, page };
  }
  console.log(`hue ${from} to ${to}, ${name}: ${best!.hex}  nearest ${best!.nearest} at ${best!.full.toFixed(1)} (CVD least ${best!.cvd.toFixed(1)}); ${best!.card.toFixed(2)}:1 on the card, ${best!.page.toFixed(2)}:1 on the page`);
}
