import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";

import { activePalette, AURORA_NIGHT, channels, chooseMarbles, choosePalette, customProperties, DEFAULT_PALETTE, GRAPHITE_VIVID, groundKey, isPaletteName, marblesDrawn, mix, MOONLIT_INK, PALETTES, PAPER, paletteStylesheet, readPaletteName, rgba, ROSEWOOD_JADE, SLATE_STRUCTURE, TODAY, unitChannels, whenPaletteChanges, type Palette } from "./palette";
import { fileShares, MARBLE_COLOUR, MARBLE_FRAGMENT_PARS, MARBLE_SHINE, MARBLE_VEINS, MARBLE_VERTEX, MARBLE_VERTEX_PARS, marbleAmount, marbleCounts, marbleOf, marbleSeed, marbleShares, marbleTint, type SpatialKind } from "./views/forceGraphAppearance";

describe("the palette", () => {
  it("holds every meaning as one opaque #rrggbb colour, each named once as a custom property with its channels beside it", () => {
    expect(Object.keys(PALETTES).sort()).toEqual(["auroraNight", "graphiteVivid", "moonlitInk", "paper", "rosewoodJade", "slateStructure", "today"]);
    expect(DEFAULT_PALETTE).toBe("graphiteVivid");
    for (const palette of Object.values(PALETTES)) {
      const properties = customProperties(palette);
      for (const [name, value] of properties) {
        expect(value, name).toMatch(name.endsWith("-rgb") ? /^\d{1,3}, \d{1,3}, \d{1,3}$/ : /^#[0-9a-f]{6}$/);
        expect(name, name).toMatch(/^--[a-z]+(-[a-z]+)*$/);
      }
      expect(new Set(properties.map(([name]) => name)).size).toBe(properties.length);
      const sheet = paletteStylesheet(palette);
      for (const [name, value] of properties) expect(sheet).toContain(`${name}: ${value};`);
    }
  });

  it("names a custom property by its place in the table", () => {
    const names = new Map(customProperties(GRAPHITE_VIVID));
    expect(names.get("--ground-card-hover")).toBe(GRAPHITE_VIVID.ground.cardHover);
    expect(names.get("--role-offers")).toBe(GRAPHITE_VIVID.role.offers);
    expect(names.get("--text-card-unconnected")).toBe(GRAPHITE_VIVID.text.cardUnconnected);
    expect(names.get("--world-dark-tints-blue")).toBe(GRAPHITE_VIVID.world.dark.tints.blue);
    expect(names.get("--second-values-offers-pin")).toBe(GRAPHITE_VIVID.secondValues.offersPin);
    expect(names.get("--signal-cue-rgb")).toBe(channels(GRAPHITE_VIVID.signal.cue).join(", "));
    expect(names.get("--has-tests-mark")).toBe(GRAPHITE_VIVID.hasTests.mark);
    expect(names.get("--has-docs-mark")).toBe(GRAPHITE_VIVID.hasDocs.mark);
    expect(names.get("--has-docs-mark-rgb")).toBe(channels(GRAPHITE_VIVID.hasDocs.mark).join(", "));
    expect(names.get("--doorway-sun-beam")).toBe(GRAPHITE_VIVID.doorway.sun.beam);
    expect(names.get("--doorway-moon-beam")).toBe(GRAPHITE_VIVID.doorway.moon.beam);
  });

  it("puts a palette in force by name, and the default for a name it does not have", () => {
    expect(choosePalette("today")).toBe(TODAY);
    expect(activePalette()).toBe(TODAY);
    expect(choosePalette("no such palette")).toBe(PALETTES[DEFAULT_PALETTE]);
    expect(activePalette()).toBe(GRAPHITE_VIVID);
    expect(isPaletteName("graphiteVivid")).toBe(true);
    expect(isPaletteName("today")).toBe(true);
    expect(isPaletteName("slateStructure")).toBe(true);
    expect(isPaletteName("moonlitInk")).toBe(true);
    expect(isPaletteName("auroraNight")).toBe(true);
    expect(isPaletteName("rosewoodJade")).toBe(true);
    expect(isPaletteName("paper")).toBe(true);
    expect(isPaletteName("proposed")).toBe(false);
    expect(isPaletteName("vividKinds")).toBe(false);
    expect(isPaletteName("toString")).toBe(false);
    expect(isPaletteName(undefined)).toBe(false);
    // Display label renamed from "Today" to "Legacy" (2026-12-06); internal key "today" stays canonical and "legacy" is accepted as an alias.
    expect(readPaletteName("today")).toBe("today");
    expect(readPaletteName("legacy")).toBe("today");
    expect(readPaletteName("graphiteVivid")).toBe("graphiteVivid");
    expect(readPaletteName("unknown")).toBeUndefined();
  });

  it("finds a palette's ground light or dark by its page, never by its name", () => {
    expect(Object.fromEntries(Object.entries(PALETTES).map(([name, palette]) => [name, groundKey(palette)]))).toEqual({
      graphiteVivid: "dark", moonlitInk: "dark", slateStructure: "dark", today: "dark", auroraNight: "dark", rosewoodJade: "dark", paper: "light"
    });
    // The page alone decides: Paper's colours on Today's page are a dark ground's.
    expect(groundKey({ ...PAPER, ground: { ...PAPER.ground, page: TODAY.ground.page } })).toBe("dark");
    expect(groundKey({ ...TODAY, ground: { ...TODAY.ground, page: "#ffffff" } })).toBe("light");
  });

  it("derives a colour at an opacity, between two colours and as a shader reads it", () => {
    expect(channels("#e9984d")).toEqual([233, 152, 77]);
    expect(() => channels("blue")).toThrow(/#rrggbb/);
    expect(rgba("#e9984d", 0.35)).toBe("rgba(233, 152, 77, 0.35)");
    expect(rgba("#ffffff", "1.000")).toBe("rgba(255, 255, 255, 1.000)");
    expect(mix("#000000", "#ffffff", 0.5)).toBe("rgb(128,128,128)");
    expect(unitChannels("#ff0000")).toEqual([1, 0, 0]);
  });
});

/**
 * Today's palette preserves its classic dark charcoal 2D ground, midnight-navy 3D ground, wrapper shader constants,
 * World Map tints, and transition sweep, while adopting valid OKLab/CVD identity separation and solar gold changes.
 */
describe("today's palette preserves its classic charcoal and midnight-navy frame", () => {
  const { scene, world } = TODAY;

  it("keeps the midnight-navy 3D ground, neutral white wires, and wrapper shader constants", () => {
    expect([scene.ground, scene.ambientLight, scene.directionalLight]).toEqual(["#000011", "#cccccc", "#ffffff"]);
    expect(rgba(scene.wire, 0.9)).toBe("rgba(255, 255, 255, 0.9)");
    expect(rgba(scene.wire, 0.16)).toBe("rgba(255, 255, 255, 0.16)");
    const before: Array<[string, number[]]> = [[scene.skin, [0.514, 0.725, 0.831]], [scene.skinShine, [0.32, 0.44, 0.54]], [scene.cloud, [0.545, 0.675, 0.78]], [scene.hoverRim, [0.86, 0.93, 1]]];
    for (const [colour, constants] of before) {
      unitChannels(colour).forEach((value, i) => expect(Math.abs(value - constants[i]), colour).toBeLessThanOrEqual(0.5 / 255));
    }
  });

  it("keeps the World's region tints as their hsl() resolved", () => {
    const hsl = (h: number, s: number, l: number): string => {
      const a = (s / 100) * Math.min(l / 100, 1 - l / 100), f = (n: number): number => { const k = (n + h / 30) % 12; return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
      return `#${[f(0), f(8), f(4)].map(value => Math.round(value * 255).toString(16).padStart(2, "0")).join("")}`;
    };
    expect(world.light.tints).toEqual({ blue: hsl(212, 60, 87), orange: hsl(30, 72, 85), green: hsl(150, 42, 83), grey: hsl(215, 12, 86), violet: hsl(262, 50, 90), rose: hsl(345, 56, 89) });
    expect(world.dark.tints).toEqual({ blue: hsl(214, 29, 24), orange: hsl(30, 25, 22), green: hsl(150, 22, 20), grey: hsl(215, 12, 23), violet: hsl(262, 24, 27), rose: hsl(345, 22, 26) });
  });

  it("runs the transition's background from the 2D ground to the 3D ground", () => {
    expect(mix(TODAY.ground.surface, scene.ground, 0)).toBe("rgb(30,30,30)");
    expect(mix(TODAY.ground.surface, scene.ground, 1)).toBe("rgb(0,0,17)");
    expect(mix(TODAY.ground.surface, scene.ground, 0.5)).toBe("rgb(15,15,24)");
  });
});

/**
 * What makes a palette valid (the colour pass, 2026-11-16, strengthened 2026-11-25): the colours that tell a fact apart
 * stand apart, for full colour vision and under simulated red-green colour blindness; returning-connection cues stand
 * off-orthogonally apart from solar gold changes and directory orange; the test-backed ring and documented edge stand clear of role wires;
 * every mark stands out from its ground, words from a card (and unconnected symbol text from card hover as well),
 * text on selection clears WCAG AA, and every `secondValues` alias equals its true semantic meaning. Distances are
 * OKLab x100; protanopia and deuteranopia are simulated after Machado, Oliveira and Fernandes (2009) at full severity;
 * contrast is WCAG's.
 */
const linear = (hex: string): number[] => channels(hex).map(value => value / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const labOf = ([r, g, b]: number[]): number[] => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const SIMULATED = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]]
} as const;
type Vision = keyof typeof SIMULATED | "full";
const seen = (hex: string, vision: Vision): number[] => {
  const rgb = linear(hex);
  return labOf(vision === "full" ? rgb : SIMULATED[vision].map(row => Math.max(0, Math.min(1, row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]))));
};
/** Two colours' distance in OKLab x100, as a person of that vision sees them. */
const apart = (a: string, b: string, vision: Vision): number => { const p = seen(a, vision), q = seen(b, vision); return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const luminance = (hex: string): number => { const [r, g, b] = linear(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** WCAG contrast. */
const contrast = (a: string, b: string): number => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/** Every way a palette falls short, one sentence each; none for a valid palette. */
function shortfalls(palette: Palette): string[] {
  const found: string[] = [];
  const pairs = (named: Record<string, string>, fullFloor = 15, cvdFloor = 8): void => {
    const entries = Object.entries(named);
    for (let i = 0; i < entries.length; i++) for (let j = i + 1; j < entries.length; j++) {
      const [[a, x], [b, y]] = [entries[i], entries[j]];
      if (apart(x, y, "full") < fullFloor) found.push(`${a} and ${b} are ${apart(x, y, "full").toFixed(1)} apart`);
      for (const vision of ["protanopia", "deuteranopia"] as const) if (apart(x, y, vision) < cvdFloor) found.push(`${a} and ${b} are ${apart(x, y, vision).toFixed(1)} apart under ${vision}`);
    }
  };
  const stands = (named: Record<string, string>, grounds: Record<string, string>, floor: number): void => {
    for (const [mark, colour] of Object.entries(named)) for (const [ground, under] of Object.entries(grounds)) {
      if (contrast(colour, under) < floor) found.push(`${mark} stands at ${contrast(colour, under).toFixed(2)}:1 on ${ground}`);
    }
  };
  // The colours that identify. `kind.other` is left out on purpose: it is the neutral, the colour of no kind, which a
  // file no reader read wears in 3D (`forceGraphAppearance.ts`) and the 2D map draws hollow.
  const { role, kind, hasTests, hasDocs, history, doorway, signal, state, ground, scene, text, world, secondValues } = palette;
  const identities = { offers: role.offers, uses: role.uses, implementation: kind.implementation, test: kind.test, asset: kind.asset, document: kind.document, directory: kind.directory, changed: history.changed };
  pairs(identities);
  stands(identities, { "the page": ground.page, "a card": ground.card, "the 3D ground": scene.ground }, 3);
  // The neutral is no identity, so it is held apart from none; but an unsupported file's sphere wears it (2026-12-04), so
  // it stands out from the ground it is drawn on.
  stands({ "the neutral an unsupported sphere wears": kind.other }, { "the 3D ground": scene.ground }, 3);

  // World Map marks and region tint separation against their board.
  for (const form of ["light", "dark"] as const) {
    const marks = { [`${form} offers`]: world[form].offers, [`${form} uses`]: world[form].uses, [`${form} warm`]: world[form].warm };
    pairs(marks);
    stands(marks, { [`the ${form} board`]: world[form].board }, 3);
    const tintFloor = form === "light" ? 1.2 : 1.3;
    for (const [tintName, tintColour] of Object.entries(world[form].tints)) {
      const ratio = contrast(tintColour, world[form].board);
      if (ratio < tintFloor) found.push(`${form} tint ${tintName} stands at ${ratio.toFixed(2)}:1 on the ${form} board (need >= ${tintFloor.toFixed(2)}:1)`);
    }
  }

  // Returning-connection cue vs solar gold history change and directory orange.
  pairs({ "signal.cue": signal.cue, "history.changed": history.changed }, 18, 10);
  if (apart(signal.cue, kind.directory, "full") < 15) found.push(`signal.cue and directory are ${apart(signal.cue, kind.directory, "full").toFixed(1)} apart`);
  stands({ "signal.cue": signal.cue }, { "deep ground": ground.deep, "a surface": ground.surface, "a card": ground.card }, 3);
  stands({ "signal.cueText": signal.cueText }, { "deep ground": ground.deep }, 4.5);

  // Test-backed and Documented card marks stand out from card/surface, apart from offering/using wires, and apart from each other.
  stands({ "hasTests.mark": hasTests.mark, "hasDocs.mark": hasDocs.mark }, { "a card": ground.card, "a surface": ground.surface }, 3);
  if (apart(hasTests.mark, role.uses, "full") < 15) found.push(`hasTests.mark and uses are ${apart(hasTests.mark, role.uses, "full").toFixed(1)} apart`);
  if (apart(hasTests.mark, role.offers, "full") < 15) found.push(`hasTests.mark and offers are ${apart(hasTests.mark, role.offers, "full").toFixed(1)} apart`);
  if (apart(hasDocs.mark, role.uses, "full") < 15) found.push(`hasDocs.mark and uses are ${apart(hasDocs.mark, role.uses, "full").toFixed(1)} apart`);
  if (apart(hasDocs.mark, role.offers, "full") < 15) found.push(`hasDocs.mark and offers are ${apart(hasDocs.mark, role.offers, "full").toFixed(1)} apart`);
  pairs({ "hasTests.mark": hasTests.mark, "hasDocs.mark": hasDocs.mark });
  stands(
    {
      "hasTests.text": hasTests.text,
      "hasTests.textMuted": hasTests.textMuted,
      "hasTests.label": hasTests.label,
      "hasDocs.text": hasDocs.text,
      "hasDocs.textMuted": hasDocs.textMuted,
      "hasDocs.label": hasDocs.label
    },
    { "a card": ground.card },
    4.5
  );

  // Words on a card, unconnected symbol text on card and card hover, and text on selected chrome.
  const words = { strong: text.strong, normal: text.normal, secondary: text.secondary, muted: text.muted, subtle: text.subtle, panelMuted: text.panelMuted, panelSubtle: text.panelSubtle, cardFileName: text.cardFileName, cardSymbolName: text.cardSymbolName, cardProse: text.cardProse, cardUnconnected: text.cardUnconnected };
  stands(words, { "a card": ground.card }, 4.5);
  stands({ cardUnconnected: text.cardUnconnected }, { "a hovered card": ground.cardHover }, 4.5);
  stands({ onSelected: text.onSelected }, { selected: state.selected }, 4.5);

  // External doorway light tokens: BOTH daytime sunlight (`sun`) and nighttime moonlight (`moon`) clear 3:1 UI
  // contrast on the threshold bar and 4.5:1 WCAG AA on route badge text and symbol names across card ground,
  // card hover, and blended doorway light wash.
  const blend = (base: string, over: string, alpha: number): string => {
    const a = channels(base), b = channels(over);
    return `#${a.map((v, i) => Math.round(v * (1 - alpha) + b[i] * alpha).toString(16).padStart(2, "0")).join("")}`;
  };
  // 2D Local Map luminance hierarchy: cards must stand >= 1.18:1 apart from the worst-case capped directory fill
  // (dark palettes cap accumulated sheen at <= 0.03 over ground.page; light palettes step down by >= 0.035 at depth 0).
  const worstDirFill = blend(ground.page, ground.sheen, groundKey(palette) === "light" ? 0.035 : 0.03);
  const cardDirContrast = contrast(ground.card, worstDirFill);
  if (cardDirContrast < 1.18) {
    found.push(`2D card stands at ${cardDirContrast.toFixed(2)}:1 against capped directory fill ${worstDirFill} (need >= 1.18:1)`);
  }
  for (const sky of ["sun", "moon"] as const) {
    const light = doorway[sky];
    const doorwaySurface = blend(ground.card, light.wash, groundKey(palette) === "light" ? 0.36 : 0.22);
    stands({ [`doorway.${sky}.beam`]: light.beam }, { "a card": ground.card }, 3);
    stands({ [`doorway.${sky}.text`]: light.text }, { "a card": ground.card, "a hovered card": ground.cardHover, [`the doorway ${sky} wash`]: doorwaySurface }, 4.5);
    stands({ cardSymbolName: text.cardSymbolName }, { [`the doorway ${sky} wash`]: doorwaySurface }, 4.5);
  }
  if (doorway.sun.beam === doorway.moon.beam) {
    found.push("doorway.sun.beam and doorway.moon.beam must be distinct");
  }

  // Every `secondValues` entry matches its true semantic meaning (no legacy drift).
  const expectedSecond: Array<[keyof Palette["secondValues"], string]> = [
    ["offersPin", role.offers],
    ["usesPin", role.uses],
    ["selectedRing", state.selected],
    ["sourcesHover", state.selectedHover],
    ["testLabel", kind.test],
    ["implementationLabelTint", kind.implementation],
    ["testLabelTint", kind.test],
    ["assetLabelTint", kind.asset],
    ["errorWash", signal.error],
    ["pathFoundWash", signal.pathFound],
    ["worldLightWireOffers", world.light.offers],
    ["worldLightWireUses", world.light.uses],
    ["worldDarkWireOffers", world.dark.offers],
    ["worldDarkWireUses", world.dark.uses]
  ];
  for (const [key, expected] of expectedSecond) {
    if (secondValues[key] !== expected) found.push(`secondValues.${key} is ${secondValues[key]}, expected ${expected}`);
  }
  const pressedExpected = mix(world.light.board, world.light.offers, 0.16);
  const pressedActual = `rgb(${channels(secondValues.worldLightPressed).join(",")})`;
  if (pressedActual !== pressedExpected) found.push(`secondValues.worldLightPressed is ${pressedActual}, expected ${pressedExpected}`);

  return found;
}

describe("a valid palette", () => {
  it("measures as the colour pass's bench did", () => {
    expect(apart("#38bdf8", "#0091ff", "full")).toBeCloseTo(12.7, 1);
    expect(apart("#28a745", "#e9984d", "protanopia")).toBeCloseTo(2.5, 1);
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 5);
  });

  it("holds for all seven palettes: Graphite vivid, Moonlit ink, Slate structure, Today, and the trials Aurora night, Rosewood jade and Paper", () => {
    expect(shortfalls(GRAPHITE_VIVID)).toEqual([]);
    expect(shortfalls(MOONLIT_INK)).toEqual([]);
    expect(shortfalls(SLATE_STRUCTURE)).toEqual([]);
    expect(shortfalls(TODAY)).toEqual([]);
    expect(shortfalls(AURORA_NIGHT)).toEqual([]);
    expect(shortfalls(ROSEWOOD_JADE)).toEqual([]);
    expect(shortfalls(PAPER)).toEqual([]);
    for (const [name, palette] of Object.entries(PALETTES)) {
      expect(shortfalls(palette), name).toEqual([]);
    }
  });

  it("gives Graphite vivid its meadow-green test-backed ring and amethyst-purple documented edge", () => {
    expect(GRAPHITE_VIVID.kind.test).toBe("#80b83a");
    expect(GRAPHITE_VIVID.kind.document).toBe("#a95ec9");
    expect(GRAPHITE_VIVID.scene.citedBy).toBe("#d9c5f0");
    expect(apart(GRAPHITE_VIVID.hasTests.mark, GRAPHITE_VIVID.role.uses, "full")).toBeGreaterThanOrEqual(15);
    expect(apart(GRAPHITE_VIVID.hasDocs.mark, GRAPHITE_VIVID.role.uses, "full")).toBeGreaterThan(30);
    expect(apart(GRAPHITE_VIVID.kind.document, GRAPHITE_VIVID.kind.test, "full")).toBeGreaterThan(30);
    for (const [name, palette] of Object.entries(PALETTES)) {
      expect(palette.hasTests.mark, `${name} hasTests.mark matches kind.test`).toBe(palette.kind.test);
      expect(palette.hasDocs.mark, `${name} hasDocs.mark matches kind.document`).toBe(palette.kind.document);
    }
  });

  it("keeps Paper's 3D stage calmer than its page chrome and carries warm paper light tokens", () => {
    expect(luminance(PAPER.scene.ground)).toBeLessThan(luminance(PAPER.ground.raised));
    expect(PAPER.scene.ambientLight).not.toBe(TODAY.scene.ambientLight);
    expect(PAPER.scene.directionalLight).not.toBe(TODAY.scene.directionalLight);
  });
});

describe("changing the palette", () => {
  it("tells whoever listens when another palette comes into force, and only then", () => {
    const heard: Palette[] = [];
    const stop = whenPaletteChanges(palette => heard.push(palette));
    choosePalette("graphiteVivid");
    choosePalette("moonlitInk");
    choosePalette("moonlitInk");
    choosePalette("graphiteVivid");
    stop();
    choosePalette("slateStructure");
    choosePalette("graphiteVivid");
    expect(heard).toEqual([MOONLIT_INK, GRAPHITE_VIVID]);
  });
});

/**
 * The marble (the trial of 2026-11-17, the owner's ask of the November 16 record, Turns 7 to 9): a file's ball is its
 * kind's glass with a blue vein for the files that use it and a green one for the files it uses, and from far away the
 * three mixed in linear light. What must hold is measured here, as facts, against the default palette (Graphite vivid).
 */
describe("the marble", () => {
  const linearMix = (parts: Array<[string, number]>): number[] => parts.reduce((sum, [colour, weight]) => sum.map((value, i) => value + linear(colour)[i] * weight), [0, 0, 0]);

  it("gives a count of files its share of the veins: 1 a third, 3 two thirds, 7 and more all", () => {
    [0, 1 / 3, 2 / 3, 1, 1, 1].forEach((amount, i) => expect(marbleAmount([0, 1, 3, 7, 15, 200][i])).toBeCloseTo(amount, 12));
    for (let n = 0; n < 100; n++) expect(marbleAmount(n + 1), String(n)).toBeGreaterThanOrEqual(marbleAmount(n));
  });

  it("is its glass exactly where a file has no connections, and its veins never take the whole ball", () => {
    for (const glass of Object.values(GRAPHITE_VIVID.kind)) expect(marbleTint(glass, { offers: 0, uses: 0 }, GRAPHITE_VIVID)).toBe(glass);
    for (const kind of ["implementation", "test", "asset", "document", "other"] as SpatialKind[]) for (const usedBy of [0, 1, 5, 40]) for (const uses of [0, 2, 9, 99]) {
      const shares = marbleShares(kind, { usedBy, uses });
      expect(shares.offers + shares.uses, `${kind} ${usedBy} ${uses}`).toBeLessThanOrEqual(MARBLE_VEINS.together + 1e-12);
    }
    expect(MARBLE_VEINS.together).toBeLessThan(1);
    // One vein alone takes its whole share; both full are held to what the two may take together, in proportion.
    expect(marbleShares("implementation", { usedBy: 15, uses: 0 })).toEqual({ offers: MARBLE_VEINS.quiet, uses: 0 });
    const both = marbleShares("implementation", { usedBy: 15, uses: 15 });
    expect([both.offers, both.uses].map(share => +share.toFixed(12))).toEqual([MARBLE_VEINS.together / 2, MARBLE_VEINS.together / 2]);
    expect(marbleShares("test", { usedBy: 40, uses: 40 })).toEqual({ offers: MARBLE_VEINS.tinted, uses: MARBLE_VEINS.tinted });
  });

  it("reads from far away as its glass and veins mixed in linear light, as the eye averages them", () => {
    const shares = { offers: 0.3, uses: 0.2 }, far = marbleTint(GRAPHITE_VIVID.kind.implementation, shares, GRAPHITE_VIVID);
    const expected = linearMix([[GRAPHITE_VIVID.kind.implementation, 0.5], [GRAPHITE_VIVID.role.offers, 0.3], [GRAPHITE_VIVID.role.uses, 0.2]]);
    linear(far).forEach((value, i) => expect(Math.abs(value - expected[i]), far).toBeLessThan(0.004));
    // The 2D map's cells mix the same three in two steps (local.css): the green over the mix of the blue and the glass.
    const offersFirst = shares.offers / (1 - shares.uses);
    const inTwo = linear(GRAPHITE_VIVID.role.uses).map((value, i) => value * shares.uses + (linear(GRAPHITE_VIVID.role.offers)[i] * offersFirst + linear(GRAPHITE_VIVID.kind.implementation)[i] * (1 - offersFirst)) * (1 - shares.uses));
    inTwo.forEach((value, i) => expect(value).toBeCloseTo(expected[i], 10));
  });

  it("counts each file's users and what it uses once each, from the links, leaving out a file's references to itself", () => {
    const counts = marbleCounts({ links: [
      { source: "a.ts", target: "b.ts" }, { source: "a.ts", target: "b.ts" }, { source: "c.ts", target: "b.ts" }, { source: "a.ts", target: "a.ts" }, { source: { id: "b.ts" }, target: { id: "d.ts" } }
    ] });
    expect(Object.fromEntries(counts)).toEqual({ "a.ts": { usedBy: 0, uses: 1 }, "b.ts": { usedBy: 2, uses: 1 }, "c.ts": { usedBy: 0, uses: 1 }, "d.ts": { usedBy: 1, uses: 0 } });
    // A directory's hub is no marble, and a document's citations give it no veins.
    expect(marbleOf("directory:src", "directory", counts)).toBeNull();
    expect(fileShares("related:notes.md", "related-doc", new Map([["related:notes.md", { usedBy: 4, uses: 4 }]]))).toEqual({ offers: 0, uses: 0 });
    expect(marbleOf("b.ts", "implementation", counts, GRAPHITE_VIVID)).toEqual({ glass: GRAPHITE_VIVID.kind.implementation, offers: marbleAmount(2) * MARBLE_VEINS.quiet, uses: marbleAmount(1) * MARBLE_VEINS.quiet, seed: marbleSeed("b.ts") });
    expect(marbleSeed("b.ts")).toBe(marbleSeed("b.ts"));
    expect(new Set(["a.ts", "b.ts", "c.ts", "src/index.ts"].map(marbleSeed)).size).toBe(4);
    for (const id of ["", "a", "packages/engine/src/live-docs/archetype.ts"]) { expect(marbleSeed(id)).toBeGreaterThanOrEqual(0); expect(marbleSeed(id)).toBeLessThan(1); }
  });

  // The grid of counts both measured facts walk: none to more than fifteen of each.
  const COUNTS = [0, 1, 2, 3, 4, 5, 7, 10, 15, 30];
  /** The kinds whose glass is a colour of their own; the neutral that an unsupported file wears is none. */
  type Glass = Exclude<SpatialKind, "unsupported" | "other">;
  const OTHERS = (kind: Glass): Glass[] => (["implementation", "test", "asset", "document", "directory"] as Glass[]).filter(other => other !== kind);

  it("keeps an implementation ball's far tint under Graphite vivid apart from every other kind's glass, at the palette's floors", () => {
    const short: string[] = [];
    for (const usedBy of COUNTS) for (const uses of COUNTS) {
      const far = marbleTint(GRAPHITE_VIVID.kind.implementation, marbleShares("implementation", { usedBy, uses }), GRAPHITE_VIVID);
      for (const other of OTHERS("implementation")) for (const vision of ["full", "protanopia", "deuteranopia"] as const) {
        const distance = apart(far, GRAPHITE_VIVID.kind[other], vision), floor = vision === "full" ? 15 : 8;
        if (distance < floor) short.push(`used by ${usedBy}, using ${uses}: ${far} is ${distance.toFixed(1)} from ${other} under ${vision}`);
      }
    }
    expect(short).toEqual([]);
  });

  it("keeps a tinted kind's ball nearer its own glass than any other kind's from far away, its veins held to the tinted share", () => {
    const astray = (most: number): string[] => {
      const found: string[] = [];
      for (const kind of ["test", "asset", "document"] as Glass[]) for (let b = 0; b <= 10; b++) for (let g = 0; g <= 10; g++) {
        const shares = { offers: most * b / 10, uses: most * g / 10 }, far = marbleTint(GRAPHITE_VIVID.kind[kind], shares, GRAPHITE_VIVID), own = apart(far, GRAPHITE_VIVID.kind[kind], "full");
        for (const other of OTHERS(kind)) if (apart(far, GRAPHITE_VIVID.kind[other], "full") <= own) found.push(`${kind} at ${shares.offers.toFixed(2)} and ${shares.uses.toFixed(2)} reads as ${other}`);
      }
      return found;
    };
    expect(astray(MARBLE_VEINS.tinted)).toEqual([]);
    // Why the tinted share is lower, as measured: held as quiet glass is, a document full of both veins reads as implementation.
    expect(astray(MARBLE_VEINS.together / 2)).toContain("document at 0.45 and 0.45 reads as implementation");
  });

  it("is compiled into a shader only while marbles are drawn: every chunk stands whole inside one guard", () => {
    // Skipped by a test inside the shader alone, the pattern cost this repository's picture a sixth of its frames with
    // no marble drawn (2026-11-17). A chunk outside the guard is that cost again, or a shader that does not compile.
    for (const [name, chunk] of Object.entries({ MARBLE_VERTEX_PARS, MARBLE_VERTEX, MARBLE_FRAGMENT_PARS, MARBLE_COLOUR, MARBLE_SHINE })) {
      const lines = chunk.split("\n");
      expect(lines.slice(0, 2), name).toEqual(["", "#ifdef MARBLES"]);
      expect(lines[lines.length - 1], name).toBe("#endif");
      expect(lines.filter(line => /^\s*#\s*(?:if|ifdef|ifndef|endif|else|elif)\b/.test(line)), name).toEqual(["#ifdef MARBLES", "#endif"]);
    }
  });

  it("is drawn or not as the viewer chooses, and tells whoever listens to the palette when that changes", () => {
    const heard: boolean[] = [];
    const stop = whenPaletteChanges(() => heard.push(marblesDrawn()));
    chooseMarbles(true);
    chooseMarbles(true);
    chooseMarbles(false);
    stop();
    expect(heard).toEqual([true, false]);
    expect(marblesDrawn()).toBe(false);
  });
});

/** A colour written out where a palette's meaning should be read: hex, a colour function of numbers, a named colour, `0x`. */
const NAMED = "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen";
const NAMED_WORD = new RegExp(`(?<![\\w-])(?:${NAMED.split(" ").join("|")})(?![\\w-])`, "i");
const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/i;
// A named colour given as a colour, in a string: to a colour property, a canvas style or an SVG paint, in code or
// in markup (quoted, or ended as a declaration is); a name bare in code is a variable's.
const NAMED_VALUE = new RegExp(`(?:colou?r|fill|stroke|background(?:-color)?|stop-color|fillStyle|strokeStyle|setClearColor)["']?\\s*[:=(,]\\s*(?:["'\`](${NAMED.split(" ").join("|")})(?![\\w-])|(${NAMED.split(" ").join("|")})\\s*;)`, "i");
const COLOUR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[\d.]/i;

/** Every colour literal in a stylesheet or a script, by line. */
function colourLiterals(source: string, language: "css" | "ts"): string[] {
  const found: string[] = [];
  source.split("\n").forEach((line, index) => {
    const at = (what: string): void => { found.push(`${index + 1}: ${what}`); };
    const hex = HEX.exec(line), call = COLOUR_FUNCTION.exec(line);
    if (hex) at(hex[0]);
    if (call) at(call[0]);
    if (language === "ts") {
      const number = /\b0x[0-9a-f]{6}\b/i.exec(line);
      if (number) at(number[0]);
      const named = NAMED_VALUE.exec(line);
      if (named) at(named[1] ?? named[2]);
    }
  });
  if (language === "css") {
    // A named colour in a declaration's value; a selector is followed by a brace, a value by a semicolon or a brace.
    const css = source.replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, " "));
    for (const match of css.matchAll(/([a-z-]+)\s*:\s*([^;{}]+)(?=[;}])/gi)) {
      const named = NAMED_WORD.exec(match[2]);
      if (named) found.push(`${css.slice(0, match.index).split("\n").length}: ${named[0]} in ${match[1]}`);
    }
  }
  return found;
}

/**
 * Where the disabled tone is drawn, as `file:line: selector`, outside a disabled control. `text.disabled` is under 3:1
 * on every ground, which WCAG exempts only for a control that cannot be used (SC 1.4.3); on 2026-11-18 it drew five
 * things a person must read, the sidebar's section labels and four of the search's words and signs.
 */
function disabledToneOutsideDisabled(source: string, language: "css" | "ts"): string[] {
  const lineOf = (text: string, index: number): number => text.slice(0, index).split("\n").length;
  if (language === "ts") return [...source.matchAll(/--text-disabled\b|\btext\.disabled\b/g)].map(match => `${lineOf(source, match.index)}: ${match[0]}`);
  const css = source.replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, " "));
  const found: string[] = [];
  for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/var\(\s*--text-disabled\b/.test(rule[2])) continue;
    for (const selector of rule[1].split(",").map(part => part.trim())) {
      if (!/:disabled\b|\[disabled\]|\[aria-disabled="true"\]/.test(selector)) found.push(`${lineOf(css, rule.index + rule[0].indexOf(selector))}: ${selector}`);
    }
  }
  return found;
}

describe("the disabled tone", () => {
  it("is found on anything but a disabled control, and only there", () => {
    expect(disabledToneOutsideDisabled(".section-label { color: var(--text-disabled); }", "css")).toEqual(["1: .section-label"]);
    expect(disabledToneOutsideDisabled("a::placeholder,\nb:disabled { color: var(--text-disabled); }", "css")).toEqual(["1: a::placeholder"]);
    expect(disabledToneOutsideDisabled("@media (x) { button:disabled, [aria-disabled=\"true\"] { color: var(--text-disabled); } }", "css")).toEqual([]);
    expect(disabledToneOutsideDisabled("a { color: var(--text-muted); }", "css")).toEqual([]);
    expect(disabledToneOutsideDisabled("const grey = palette.text.disabled;", "ts")).toEqual(["1: text.disabled"]);
  });

  it("draws nothing in the Explorer's client but a disabled control", () => {
    const root = __dirname, found: string[] = [];
    const walk = (directory: string): void => {
      for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) { walk(full); continue; }
        if (full === path.join(root, "palette.ts") || /\.test\.ts$/.test(entry.name)) continue;
        const language = entry.name.endsWith(".css") ? "css" : entry.name.endsWith(".ts") ? "ts" : null;
        if (language) for (const use of disabledToneOutsideDisabled(fs.readFileSync(full, "utf8"), language)) found.push(`${path.relative(root, full)}:${use}`);
      }
    };
    walk(root);
    expect(found).toEqual([]);
  });
});

describe("no colour is written outside the palette", () => {
  it("finds a colour written out, and nothing else", () => {
    expect(colourLiterals("a { color: #fff; }", "css")).toHaveLength(1);
    expect(colourLiterals("a { box-shadow: 0 0 2px rgba(0, 0, 0, .2); }", "css")).toHaveLength(1);
    expect(colourLiterals("a { background: white; }", "css")).toHaveLength(1);
    expect(colourLiterals("a { white-space: nowrap; color: var(--text-normal); }\n#detail-body:hover { fill: transparent; }", "css")).toEqual([]);
    expect(colourLiterals(`const c = "#38bdf8";`, "ts")).toHaveLength(1);
    expect(colourLiterals(`renderer.setClearColor(0x000011, 1);`, "ts")).toHaveLength(1);
    expect(colourLiterals("context.fillStyle = \"white\";", "ts")).toHaveLength(1);
    expect(colourLiterals("const html = `<rect fill=\"black\"/>`;", "ts")).toHaveLength(1);
    expect(colourLiterals("const html = `<pre style=\"color:red;\">`;", "ts")).toHaveLength(1);
    expect(colourLiterals("const sphere = { color: white, alpha };", "ts")).toEqual([]);
    expect(colourLiterals("const look = closedCells === \"grey\" ? 1 : 0; return `rgb(${A.join(\",\")})`;", "ts")).toEqual([]);
  });

  it("finds none in the Explorer's client outside the palette and the tests", () => {
    const root = __dirname, found: string[] = [];
    const walk = (directory: string): void => {
      for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) { walk(full); continue; }
        if (full === path.join(root, "palette.ts") || /\.test\.ts$/.test(entry.name)) continue;
        const language = entry.name.endsWith(".css") ? "css" : entry.name.endsWith(".ts") ? "ts" : null;
        if (language) for (const literal of colourLiterals(fs.readFileSync(full, "utf8"), language)) found.push(`${path.relative(root, full)}:${literal}`);
      }
    };
    walk(root);
    expect(found).toEqual([]);
  });
});
