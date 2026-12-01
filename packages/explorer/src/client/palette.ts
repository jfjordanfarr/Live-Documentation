/**
 * Every colour the Explorer draws, keyed by what the colour means (the colour pass of 2026-11-16). A palette is one
 * table from meanings to colours; the stylesheets read it as custom properties, written at build into the page's first
 * stylesheet and, for a palette chosen by name, onto the page's root; the 3D map, the 2D wires, the World Map and the
 * transition's canvas read it here. Nothing else in the client writes a colour: a unit test keeps it so.
 *
 * Every value is an opaque `#rrggbb`. A colour drawn at an opacity, or mixed toward another, is derived where it is
 * drawn from the meaning it shows (`rgba` here, and in a stylesheet `rgba(var(--meaning-rgb), alpha)`), never stored as a
 * second literal.
 *
 * Pure: no DOM. The mutable things are which palette is in force (`activePalette`), whether files are drawn as
 * marbles (`marblesDrawn`) and how their backing is marked (`backingMarksDrawn`), each chosen at startup and again
 * from Tuning.
 */

/**
 * How a file marks its backing (Tuning's Backing Marks, 2026-11-27): the tests' ring and the documentation's edge, or a
 * ring for each; on a 2D card, and on a 3D sphere in the trial of the same day.
 */
export type BackingMarks = "edge" | "rings";

/** A colour, `#rrggbb`. */
export type Colour = `#${string}`;

/** The tints a World Map region may wear, by the names a board's legend gives them. */
export interface WorldTints {
  blue: Colour;
  orange: Colour;
  green: Colour;
  grey: Colour;
  violet: Colour;
  rose: Colour;
}

/** The World Map in one of its two forms, the white board or the dark one. */
export interface WorldForm {
  /** Around the board. */
  page: Colour;
  /** The bench the pieces stand on. */
  board: Colour;
  /** The tools, help, tour and evidence panels. */
  panel: Colour;
  /** Panel borders, the bench's edge, the tool groups' rules. */
  line: Colour;
  /** Names and headings. */
  text: Colour;
  /** Sub-labels and help; what one piece stands on (its dotted line, its strands). */
  muted: Colour;
  /** Kinds in labels, counters, tiers. */
  faint: Colour;
  /** A piece's offering door; also the World's focus ring, pressed tool and links. */
  offers: Colour;
  /** A piece's using door. */
  uses: Colour;
  /** A declared crossing between regions, and the board names whose folder was not found. */
  warm: Colour;
  /** Dashes running along a wire from what offers to what uses. */
  flow: Colour;
  /** A piece's footprint and the panels' shadows. */
  shade: Colour;
  /** A piece's faces, shaded by the camera between these two ends. */
  faceLight: Colour;
  faceDark: Colour;
  /** A face's edge, and a drum's dashed edge. */
  faceEdge: Colour;
  drumEdge: Colour;
  /** The regions' tints. */
  tints: WorldTints;
}

/** One palette: every meaning the Explorer draws in colour. */
export interface Palette {
  /** The ground everything stands on, deepest first, and the black and white that shadows and washes are made of. */
  ground: {
    page: Colour;
    deep: Colour;
    surface: Colour;
    raised: Colour;
    card: Colour;
    cardHover: Colour;
    control: Colour;
    glass: Colour;
    shade: Colour;
    sheen: Colour;
  };
  /** Lines: borders and outlines. */
  line: {
    border: Colour;
    interactive: Colour;
    hover: Colour;
    /** An opened directory's outline on the 2D map, a step under a card's border. */
    membrane: Colour;
  };
  /** The tones of text, strongest first, the panels' two quiet tones, a 2D card's four, and words on a selected fill. */
  text: {
    strong: Colour;
    normal: Colour;
    secondary: Colour;
    muted: Colour;
    subtle: Colour;
    disabled: Colour;
    panelMuted: Colour;
    panelSubtle: Colour;
    cardFileName: Colour;
    cardSymbolName: Colour;
    cardProse: Colour;
    cardUnconnected: Colour;
    onSelected: Colour;
  };
  /** What is selected, active, pressed or focused. */
  state: {
    selected: Colour;
    selectedHover: Colour;
  };
  /** A connection's two ends: blue what an interface offers, green what uses it, at every scale. */
  role: {
    offers: Colour;
    uses: Colour;
  };
  /** A file's kind, and the one grey that the closed directories' cells wear when kinds are not told apart. */
  kind: {
    implementation: Colour;
    test: Colour;
    asset: Colour;
    document: Colour;
    directory: Colour;
    other: Colour;
    oneGrey: Colour;
    oneGreyRim: Colour;
  };
  /** A 2D card whose file tests use: the ring outside the card, and the words naming the tests. */
  hasTests: {
    mark: Colour;
    text: Colour;
    textMuted: Colour;
    label: Colour;
  };
  /** A 2D card whose file hand-authored documentation cites or links to: the card's own edge (a ring under Rings), and complementary text tints. */
  hasDocs: {
    mark: Colour;
    text: Colour;
    textMuted: Colour;
    label: Colour;
  };
  /** A file the commit shown changed. */
  history: {
    changed: Colour;
  };
  /** The signals: the 3D button's cue that connections run backward in 2D, an error, a path found. */
  signal: {
    cue: Colour;
    cueText: Colour;
    error: Colour;
    pathFound: Colour;
  };
  /** Links: to a file, inside a card's prose, a symbol named, inline code. */
  link: {
    file: Colour;
    fileHover: Colour;
    prose: Colour;
    symbol: Colour;
    code: Colour;
  };
  /** The badges on a symbol's row naming a type it returns, takes, extends or implements, and the plain badge. */
  typeRef: {
    returnsText: Colour;
    takesText: Colour;
    extends: Colour;
    extendsText: Colour;
    implements: Colour;
    implementsText: Colour;
    plain: Colour;
    plainText: Colour;
  };
  /** A file's private implementation, drawn as one dashed Internals row and its dot. */
  internals: {
    ground: Colour;
    line: Colour;
    text: Colour;
    pin: Colour;
    pinLine: Colour;
  };
  /** The 3D map: its ground and lights, its wires by what they mean, its skins, its labels, and the key's neutral sample. */
  scene: {
    ground: Colour;
    ambientLight: Colour;
    directionalLight: Colour;
    /** A reference between two files, and the path asked for. */
    wire: Colour;
    /** From a document to a file its links name. */
    citedBy: Colour;
    /** During the change of perspective, a 3D wire with no 2D counterpart. */
    unmatchedWire: Colour;
    skin: Colour;
    skinShine: Colour;
    cloud: Colour;
    hoverRim: Colour;
    keySample: Colour;
    labelGround: Colour;
    labelLine: Colour;
    labelText: Colour;
    chipText: Colour;
    chipLine: Colour;
    directoryLabel: Colour;
    directoryLabelLine: Colour;
    /** A name travelling during the change of perspective. */
    travellingName: Colour;
  };
  /** The World Map, in its light form and its dark one. */
  world: {
    light: WorldForm;
    dark: WorldForm;
  };
  /**
   * Semantic aliases kept for existing `--second-values-*` stylesheet properties. Every valid palette sets each entry
   * to its true semantic colour above (no legacy drift); `worldLightPressed` is the light World's `offers` mixed at
   * 16% over `world.light.board`.
   */
  secondValues: {
    /** Offers: the 2D pins and the return badge, matching `role.offers`. */
    offersPin: Colour;
    /** Uses: the 2D pins and the parameter badge, matching `role.uses`. */
    usesPin: Colour;
    /** Selected: the 2D subject card's ring, matching `state.selected`. */
    selectedRing: Colour;
    /** Hover in Knowledge Sources' bundled tree, matching `state.selectedHover`. */
    sourcesHover: Colour;
    /** The details panel's test label, matching `kind.test`. */
    testLabel: Colour;
    /** The details panel's kind labels' tints, matching `kind.implementation`, `kind.test`, and `kind.asset`. */
    implementationLabelTint: Colour;
    testLabelTint: Colour;
    assetLabelTint: Colour;
    /** The path finder's error and success washes, matching `signal.error` and `signal.pathFound`. */
    errorWash: Colour;
    pathFoundWash: Colour;
    /** The light World's pressed tool: `world.light.offers` mixed at 16% over `world.light.board`. */
    worldLightPressed: Colour;
    /** The World Map's wires in each form, matching that form's `offers` and `uses`. */
    worldLightWireOffers: Colour;
    worldLightWireUses: Colour;
    worldDarkWireOffers: Colour;
    worldDarkWireUses: Colour;
  };
}

/**
 * Plain type-reference badges shared across all palettes: return/parameter hints stay blue/green while extends and
 * implements use the neutral plain badge so rose and amber remain free for assets, directories and cues.
 */
const PLAIN_TYPE_REF: Palette["typeRef"] = {
  returnsText: "#64c8ff", takesText: "#64ffc8", extends: "#646478", extendsText: "#b4b4c8", implements: "#646478",
  implementsText: "#b4b4c8", plain: "#646478", plainText: "#b4b4c8"
};

/**
 * The classic Explorer look, upgraded (2026-11-25) to a fully valid OKLab/CVD semantic palette: dark charcoal 2D
 * grounds, midnight-navy 3D space, blue-chrome selection with WCAG-compliant dark ink, classic blue implementation,
 * emerald test and test-backed ring, purple document and documented edge, solar gold history changes, coral-amber cue,
 * and zero `secondValues` drift.
 */
export const TODAY: Palette = {
  ground: {
    page: "#18181a", deep: "#111111", surface: "#1e1e1e", raised: "#1f1f22", card: "#232326", cardHover: "#2f2f33",
    control: "#333333", glass: "#222225", shade: "#000000", sheen: "#ffffff"
  },
  line: { border: "#2f2f34", interactive: "#3f3f46", hover: "#777777", membrane: "#3d3d45" },
  text: {
    strong: "#ffffff", normal: "#e4e4e4", secondary: "#cccccc", muted: "#939393", subtle: "#8a8a8a", disabled: "#666666",
    panelMuted: "#9ca3bc", panelSubtle: "#828a9a", cardFileName: "#f2f2f2", cardSymbolName: "#ededed", cardProse: "#b0b0b0",
    cardUnconnected: "#97979e", onSelected: "#08101a"
  },
  state: { selected: "#1e9bff", selectedHover: "#4bb0ff" },
  role: { offers: "#5ad8ff", uses: "#4cf5a8" },
  kind: {
    implementation: "#0084f5", test: "#46c320", asset: "#f24886", document: "#b395d7", directory: "#c66a08", other: "#888888",
    oneGrey: "#b9c1cc", oneGreyRim: "#e4e9ef"
  },
  hasTests: { mark: "#46c320", text: "#e4fae0", textMuted: "#c0edb8", label: "#96dc8a" },
  hasDocs: { mark: "#b395d7", text: "#f3ecfc", textMuted: "#dfd0f2", label: "#cbb2ea" },
  history: { changed: "#ffe638" },
  signal: { cue: "#f5a06f", cueText: "#fad0b6", error: "#ff8888", pathFound: "#8bd49a" },
  link: { file: "#7dd3fc", fileHover: "#a5f3fc", prose: "#9ed2fa", symbol: "#f0abfc", code: "#e8a0ff" },
  typeRef: PLAIN_TYPE_REF,
  internals: { ground: "#282832", line: "#646478", text: "#e6e6f0", pin: "#505064", pinLine: "#78788c" },
  scene: {
    ground: "#000011", ambientLight: "#cccccc", directionalLight: "#ffffff", wire: "#ffffff", citedBy: "#d9c5f0",
    unmatchedWire: "#9baec5", skin: "#83b9d4", skinShine: "#52708a", cloud: "#8bacc7", hoverRim: "#dbedff",
    keySample: "#aeb8c6", labelGround: "#080c16", labelLine: "#485164", labelText: "#ffffff", chipText: "#eeeeee",
    chipLine: "#555555", directoryLabel: "#f4c18d", directoryLabelLine: "#6f5237", travellingName: "#15191f"
  },
  world: {
    light: {
      page: "#e3e6eb", board: "#ffffff", panel: "#ffffff", line: "#c3cad4", text: "#0f141b", muted: "#4b5563", faint: "#8b95a5",
      offers: "#046aac", uses: "#008e60", warm: "#a86003", flow: "#ffffff", shade: "#000000",
      faceLight: "#ffffff", faceDark: "#98a2b1", faceEdge: "#505c6b", drumEdge: "#505c6b",
      tints: { blue: "#ddeaf8", orange: "#f9e8d8", green: "#daf1e6", grey: "#e5e8eb", violet: "#ebe3f7", rose: "#f8e2e8" }
    },
    dark: {
      page: "#0b0d11", board: "#14171d", panel: "#161b23", line: "#283040", text: "#e6ebf2", muted: "#94a1b3", faint: "#5f6d80",
      offers: "#5ad8ff", uses: "#4cf5a8", warm: "#f5a06f", flow: "#ffffff", shade: "#000000",
      faceLight: "#4a5468", faceDark: "#1f2530", faceEdge: "#0b0d11", drumEdge: "#6b7a90",
      tints: { blue: "#17202c", orange: "#25211d", green: "#19241f", grey: "#212327", violet: "#221d2b", rose: "#2a1d20" }
    }
  },
  secondValues: {
    offersPin: "#5ad8ff", usesPin: "#4cf5a8", selectedRing: "#1e9bff", sourcesHover: "#4bb0ff", testLabel: "#46c320",
    implementationLabelTint: "#0084f5", testLabelTint: "#46c320", assetLabelTint: "#f24886", errorWash: "#ff8888",
    pathFoundWash: "#8bd49a", worldLightPressed: "#d7e7f2", worldLightWireOffers: "#046aac", worldLightWireUses: "#008e60",
    worldDarkWireOffers: "#5ad8ff", worldDarkWireUses: "#4cf5a8"
  }
};

/**
 * The default palette (promoted 2026-11-25, OKLab/CVD & marble verified): neutral graphite grounds in 2D and 3D,
 * silver skins and quiet chrome, electric-blue implementation, warm meadow-green test and test-backed card ring
 * (distinct from implementation blue at small 3D dot sizes), amethyst-purple document and documented card edge,
 * warm burnt-orange directory, lemon-solar-gold history changes, and coral-amber returning-connection cue.
 */
export const GRAPHITE_VIVID: Palette = {
  ...TODAY,
  text: { ...TODAY.text, onSelected: "#111318" },
  state: { selected: "#c9ced8", selectedHover: "#aab1bd" },
  role: { offers: "#5ed6f7", uses: "#50f2a8" },
  kind: { ...TODAY.kind, implementation: "#008dfe", test: "#80b83a", asset: "#fe4986", document: "#a95ec9", directory: "#c66a08" },
  hasTests: { mark: "#80b83a", text: "#edf7df", textMuted: "#d4e8ba", label: "#b2d684" },
  hasDocs: { mark: "#a95ec9", text: "#f2e8fa", textMuted: "#dcc6ee", label: "#c8a3e6" },
  history: { changed: "#ffe638" },
  signal: { ...TODAY.signal, cue: "#f5a06f", cueText: "#fad0b6" },
  typeRef: PLAIN_TYPE_REF,
  scene: {
    ...TODAY.scene,
    ground: "#0c0d10", citedBy: "#d9c5f0", unmatchedWire: "#a3a9b3", skin: "#b4bcc8", skinShine: "#5a6070",
    cloud: "#a5adb8", hoverRim: "#e6eaf0", keySample: "#aeb4be", labelGround: "#0a0b0e", labelLine: "#4a4f59",
    directoryLabel: "#eab27a", directoryLabelLine: "#6a4a26", travellingName: "#15171b"
  },
  world: {
    light: TODAY.world.light,
    dark: { ...TODAY.world.dark, offers: "#5ed6f7", uses: "#50f2a8", warm: "#f5a06f" }
  },
  secondValues: {
    offersPin: "#5ed6f7", usesPin: "#50f2a8", selectedRing: "#c9ced8", sourcesHover: "#aab1bd",
    testLabel: "#80b83a", implementationLabelTint: "#008dfe", testLabelTint: "#80b83a", assetLabelTint: "#fe4986",
    errorWash: "#ff8888", pathFoundWash: "#8bd49a", worldLightPressed: "#d7e7f2",
    worldLightWireOffers: "#046aac", worldLightWireUses: "#008e60", worldDarkWireOffers: "#5ed6f7", worldDarkWireUses: "#50f2a8"
  }
};

/**
 * Moonlit ink (holistically revised 2026-12-01, OKLab/CVD, marble & overview backing-mark verified): preserves the
 * signature cool nocturnal ink ground (`#13151b` / `#1d2028` / `#070a12`) and crisp silver selection, paired with
 * luminous sky/mint wires (`#52d4fb` / `#48f2a8`), twilight sapphire implementation (`#0486fc`), fresh meadow-emerald
 * test and test-backed ring (`#84be36`), moonlit amethyst document and documented edge (`#ad58c2`, balanced at overview
 * so the test ring matches or exceeds edge contrast), coral-rose assets, warm amber directories, and solar gold changes.
 */
export const MOONLIT_INK: Palette = {
  ...TODAY,
  ground: {
    page: "#13151b", deep: "#0c0e13", surface: "#171a21", raised: "#1a1d24", card: "#1d2028", cardHover: "#282c36",
    control: "#2c303a", glass: "#1c1f27", shade: "#000000", sheen: "#ffffff"
  },
  line: { border: "#2a2e38", interactive: "#3a3f4c", hover: "#737b8a", membrane: "#383d4a" },
  text: { ...TODAY.text, cardUnconnected: "#8e94a3", onSelected: "#10131a" },
  state: { selected: "#dfe5ef", selectedHover: "#bcc5d3" },
  role: { offers: "#52d4fb", uses: "#48f2a8" },
  kind: { ...TODAY.kind, implementation: "#0486fc", test: "#84be36", asset: "#fc4686", document: "#ad58c2", directory: "#c46806" },
  hasTests: { mark: "#84be36", text: "#eef8e0", textMuted: "#d5e9ba", label: "#b4d984" },
  hasDocs: { mark: "#ad58c2", text: "#f4eafb", textMuted: "#dfc8f0", label: "#cc9fe6" },
  history: { changed: "#ffe638" },
  signal: { ...TODAY.signal, cue: "#f59f64", cueText: "#fad0b6", error: "#ff6674" },
  typeRef: PLAIN_TYPE_REF,
  scene: {
    ...TODAY.scene,
    ground: "#070a12", citedBy: "#dfbef2", skin: "#929eb0", skinShine: "#4d596b", cloud: "#8896ab",
    hoverRim: "#dde8ff", keySample: "#aab4c4", labelGround: "#070a12", labelLine: "#3f4a60",
    directoryLabel: "#f0b47a", directoryLabelLine: "#6b4a28", travellingName: "#12151c"
  },
  world: {
    light: TODAY.world.light,
    dark: { ...TODAY.world.dark, offers: "#52d4fb", uses: "#48f2a8", warm: "#f59f64" }
  },
  secondValues: {
    offersPin: "#52d4fb", usesPin: "#48f2a8", selectedRing: "#dfe5ef", sourcesHover: "#bcc5d3",
    testLabel: "#84be36", implementationLabelTint: "#0486fc", testLabelTint: "#84be36", assetLabelTint: "#fc4686",
    errorWash: "#ff6674", pathFoundWash: "#8bd49a", worldLightPressed: "#d7e7f2",
    worldLightWireOffers: "#046aac", worldLightWireUses: "#008e60", worldDarkWireOffers: "#52d4fb", worldDarkWireUses: "#48f2a8"
  }
};

/**
 * Slate structure (refined 2026-11-25, OKLab/CVD verified): unmistakable cool architectural blue-slate twilight in 2D
 * paired with strong slate-dusk 3D presence, pewter directories, periwinkle implementation, crisp sky-blue offering
 * wires, brightened emerald-lime tests, warm apricot documents, solar gold history changes, and coral-amber cue.
 */
export const SLATE_STRUCTURE: Palette = {
  ...TODAY,
  ground: {
    page: "#151e2c", deep: "#0e1520", surface: "#1b2638", raised: "#1e2a3d", card: "#24334a", cardHover: "#2e405c",
    control: "#344866", glass: "#1d293c", shade: "#000000", sheen: "#ffffff"
  },
  line: { border: "#344663", interactive: "#455c80", hover: "#829ac0", membrane: "#405575" },
  text: {
    strong: "#ffffff", normal: "#e6ecf5", secondary: "#cfd9e8", muted: "#a4b3c8", subtle: "#9cb0c9", disabled: "#667891",
    panelMuted: "#a8b8d0", panelSubtle: "#9cb0ca", cardFileName: "#f2f6fc", cardSymbolName: "#e9eff8", cardProse: "#bdcadc",
    cardUnconnected: "#9bacc4", onSelected: "#0e1522"
  },
  state: { selected: "#dce4f0", selectedHover: "#becae0" },
  role: { offers: "#7cd9ff", uses: "#46fdb6" },
  kind: { ...TODAY.kind, implementation: "#6082fe", test: "#6fb120", asset: "#dc5679", document: "#f7aa7c", directory: "#8fa2b1" },
  hasTests: { mark: "#6fb120", text: "#eff9dc", textMuted: "#d4e8b0", label: "#b3d778" },
  hasDocs: { mark: "#f7aa7c", text: "#fef1e8", textMuted: "#f5d7c4", label: "#f0be9e" },
  history: { changed: "#ffe848" },
  signal: { ...TODAY.signal, cue: "#f49772", cueText: "#fad0be" },
  typeRef: PLAIN_TYPE_REF,
  internals: { ground: "#283954", line: "#657da1", text: "#e4ecf8", pin: "#4f6587", pinLine: "#7a93b8" },
  scene: {
    ...TODAY.scene,
    ground: "#141820", citedBy: "#fbd4ba", unmatchedWire: "#9aa6b5", skin: "#a9b4c2", skinShine: "#586272",
    cloud: "#9aa5b4", hoverRim: "#e3e9f2", keySample: "#aab3bf", labelGround: "#10131a", labelLine: "#4a5260",
    chipLine: "#565c66", directoryLabel: "#c9d2de", directoryLabelLine: "#4f5866", travellingName: "#171a20"
  },
  world: {
    light: TODAY.world.light,
    dark: { ...TODAY.world.dark, offers: "#7cd9ff", uses: "#46fdb6", warm: "#f49772" }
  },
  secondValues: {
    offersPin: "#7cd9ff", usesPin: "#46fdb6", selectedRing: "#dce4f0", sourcesHover: "#becae0",
    testLabel: "#6fb120", implementationLabelTint: "#6082fe", testLabelTint: "#6fb120", assetLabelTint: "#dc5679",
    errorWash: "#ff8888", pathFoundWash: "#8bd49a", worldLightPressed: "#d7e7f2",
    worldLightWireOffers: "#046aac", worldLightWireUses: "#008e60", worldDarkWireOffers: "#7cd9ff", worldDarkWireUses: "#46fdb6"
  }
};

/** The palettes a viewer may choose, by name. */
export const PALETTES = {
  graphiteVivid: GRAPHITE_VIVID,
  moonlitInk: MOONLIT_INK,
  slateStructure: SLATE_STRUCTURE,
  today: TODAY
} as const satisfies Record<string, Palette>;

/** A palette's name. */
export type PaletteName = keyof typeof PALETTES;

/** The palette drawn when none is chosen. */
export const DEFAULT_PALETTE: PaletteName = "graphiteVivid";

/** Whether a saved name is a palette's. */
export const isPaletteName = (name: unknown): name is PaletteName => typeof name === "string" && Object.hasOwn(PALETTES, name);

/** A cell mask's luminance where the cells stay drawn: not a colour a person sees, and fixed in every palette. */
export const MASK_KEEP: Colour = "#ffffff";
/** A cell mask's luminance where the cells fade, at a field's end. */
export const MASK_FADE: Colour = "#111111";

let active: Palette = PALETTES[DEFAULT_PALETTE];
let marbles = false;

/** The palette in force. */
export const activePalette = (): Palette => active;

/**
 * Whether files are drawn as marbles (the marble trial, 2026-11-17): each file's colour its kind's glass with veins of
 * what it offers and what it uses (`marbleOf` in views/forceGraphAppearance.ts). Off until the page applies the
 * viewer's choice as it starts, which is off unless they turned it on (the default again since 2026-11-19; on was the
 * default on 2026-11-18 and 19).
 */
export const marblesDrawn = (): boolean => marbles;

/** A palette by name, the default for a name no palette has. */
export const paletteNamed = (name: unknown): Palette => PALETTES[isPaletteName(name) ? name : DEFAULT_PALETTE];

const listeners = new Set<(palette: Palette) => void>();

/**
 * Calls `listener` each time another palette is put in force, the marbles are turned on or off, or another way of marking
 * a file's backing is chosen, so that what a script drew is drawn again as it now should be; returns the unsubscription.
 */
export function whenPaletteChanges(listener: (palette: Palette) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Puts a palette in force by name, the default for a name no palette has, tells whoever listens if it changed, and returns it. */
export function choosePalette(name: unknown): Palette {
  const chosen = paletteNamed(name);
  if (chosen === active) return active;
  active = chosen;
  for (const listener of listeners) listener(active);
  return active;
}

/** Turns the marbles on or off, and tells whoever listens to the palette if that changed: the same redraw, nothing moving. */
export function chooseMarbles(on: boolean): void {
  if (on === marbles) return;
  marbles = on;
  for (const listener of listeners) listener(active);
}

let backing: BackingMarks = "edge";

/**
 * How a file's backing is marked, Tuning's Backing Marks (2026-11-27): the one lever for the 2D cards, whose stylesheet
 * reads it from the page's root, and for the 3D spheres (`forceGraphBackingMarks.ts`), which read it here.
 */
export const backingMarksDrawn = (): BackingMarks => backing;

/** Chooses how a file's backing is marked, and tells whoever listens to the palette if that changed: the same redraw, nothing moving. */
export function chooseBackingMarks(choice: BackingMarks): void {
  if (choice === backing) return;
  backing = choice;
  for (const listener of listeners) listener(active);
}

/** A colour's channels, 0 to 255. */
export function channels(colour: string): [number, number, number] {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour);
  if (!match) throw new Error(`A palette's colour is #rrggbb, not ${JSON.stringify(colour)}.`);
  return [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)];
}

/** A colour at an opacity, as `rgba(r, g, b, alpha)`, the alpha written as given. */
export function rgba(colour: string, alpha: number | string): string {
  const [r, g, b] = channels(colour);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** A colour's channels, 0 to 1, for a shader. */
export const unitChannels = (colour: string): [number, number, number] => channels(colour).map(value => value / 255) as [number, number, number];

/** A colour between two, `t` of the way from `a` to `b`, each channel rounded, as `rgb(r,g,b)`. */
export function mix(a: string, b: string, t: number): string {
  const A = channels(a), B = channels(b);
  return `rgb(${A.map((value, i) => Math.round(value + (B[i] - value) * t)).join(",")})`;
}

const kebab = (key: string): string => key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);

/**
 * A palette as the stylesheets read it: one custom property for each meaning, named by its place in the table
 * (`ground.cardHover` is `--ground-card-hover`, `world.dark.tints.blue` is `--world-dark-tints-blue`), and beside it
 * its channels (`--ground-card-hover-rgb: 47, 47, 51`), from which a stylesheet draws the colour at an opacity as
 * `rgba(var(--ground-card-hover-rgb), 0.5)`: a colour the browser keeps, computes and animates as it always has.
 */
export function customProperties(palette: Palette): Array<[string, string]> {
  const properties: Array<[string, string]> = [];
  const walk = (value: object, prefix: string): void => {
    for (const [key, entry] of Object.entries(value) as Array<[string, Colour | object]>) {
      const name = `${prefix}-${kebab(key)}`;
      if (typeof entry === "string") properties.push([name, entry], [`${name}-rgb`, channels(entry).join(", ")]);
      else walk(entry, name);
    }
  };
  walk(palette, "-");
  return properties;
}

/** The stylesheet that sets a palette's custom properties on the page's root: the build writes the default's. */
export function paletteStylesheet(palette: Palette): string {
  return `/* Generated from the Explorer's palette (client/palette.ts); edit the palette, not this file. */\n:root {\n${customProperties(palette).map(([name, value]) => `    ${name}: ${value};`).join("\n")}\n}\n`;
}
