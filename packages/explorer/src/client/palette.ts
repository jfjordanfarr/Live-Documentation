/**
 * Every colour the Explorer draws, keyed by what the colour means (the colour pass of 2026-11-16, specified in
 * [Visual Foundations](../../../../docs/design-system/visual-foundations.md)). A palette is one
 * table from meanings to colours; the stylesheets read it as custom properties, written at build into the page's first
 * stylesheet and, for a palette chosen by name, onto the page's root; the 3D map, the 2D wires, the World Map and the
 * transition's canvas read it here. Nothing else in the client writes a colour: a unit test keeps it so.
 *
 * Every value is an opaque `#rrggbb`. A colour drawn at an opacity, or mixed toward another, is derived where it is
 * drawn from the meaning it shows (`rgba` here, and in a stylesheet `rgba(var(--meaning-rgb), alpha)`), never stored as a
 * second literal.
 *
 * Pure: no DOM. The mutable things are which palette is in force (`activePalette`) and whether files are drawn as
 * marbles (`marblesDrawn`), each chosen at startup and again from Tuning.
 */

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
  /** The tools, help and evidence panels. */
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
  /** A black box: a piece that is there and whose inside the scan never read. Its lit and its shaded face, darker than any read one. */
  sealedLight: Colour;
  sealedDark: Colour;
  /** The regions' tints. */
  tints: WorldTints;
}

/** Lighting tokens for a 2D doorway symbol row under one World Map sky state (daytime sunlight or nighttime moonlight). */
export interface DoorwayLight {
  /** The luminous doorway threshold bar and beam core entering from the World Map. */
  beam: Colour;
  /** The soft interior light wash pouring across the doorway symbol row. */
  wash: Colour;
  /** The doorway's route/opening badge accent text, clearing WCAG AA on the card and doorway wash. */
  text: Colour;
}

/** One palette: every meaning the Explorer draws in colour. */
export interface Palette {
  /** The ground everything stands on, deepest first, and the two tones that shadows and washes are made of. */
  ground: {
    page: Colour;
    deep: Colour;
    surface: Colour;
    raised: Colour;
    card: Colour;
    cardHover: Colour;
    control: Colour;
    glass: Colour;
    /** What a shadow, a dialog's backdrop and the map's edge fades are laid in: black on a dark ground, warm ink on paper. */
    shade: Colour;
    /**
     * What a hover, a quiet separator, a nesting depth or a closed directory's glass is washed in, at a low opacity: the
     * tone that stands away from the ground toward the words, white on a dark ground and ink on paper (Paper,
     * 2026-12-02), where a white wash would vanish.
     */
    sheen: Colour;
  };
  /** Lines: borders and outlines. */
  line: {
    border: Colour;
    interactive: Colour;
    hover: Colour;
    /** An opened directory's outline on the 2D map, a step under a card's border. */
    membrane: Colour;
    /**
     * The dashes running along a focused 2D wire from what offers to what uses, as the World's `flow` runs on its wires:
     * white, the wire's line broken by moving light or paper, in every palette so far. Apart from `ground.sheen` since
     * 2026-12-02, when Paper's sheen became ink.
     */
    flow: Colour;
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
  /**
   * A connection's two ends, what an interface offers and what uses it, at every scale: blue and green in the four
   * long-standing palettes, violet and mint in Aurora night, fuchsia and pale aqua in Rosewood jade (the trials of 2026-12-02).
   */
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
  /**
   * An external doorway on a 2D symbol row (HTTP route, hosted SOAP contract, database object): where light from the
   * World Map shines into the Local Map — warm golden sunlight when the World Map is in daytime light mode
   * (`data-world-sky="light"`), cool silvery-blue moonlight when the World Map is in dark mode
   * (`data-world-sky="dark"`), tailored to each palette's ground (the owner, 2026-12-06 Turn 9).
   */
  doorway: {
    /** Daytime World Map sky (`data-world-sky="light"`): warm golden sunlight pouring through the doorway. */
    sun: DoorwayLight;
    /** Nighttime World Map sky (`data-world-sky="dark"`): cool silvery-blue moonlight pouring through the doorway. */
    moon: DoorwayLight;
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
 * Plain type-reference badges shared by the palettes whose roles are blue and green: return/parameter hints stay
 * blue/green while extends and implements use the neutral plain badge so rose and amber remain free for assets,
 * directories and cues. A palette whose roles leave blue and green tints these hints from its own roles instead.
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
    page: "#0f0f12", deep: "#111111", surface: "#1e1e1e", raised: "#1f1f22", card: "#26262a", cardHover: "#2f2f35",
    control: "#333333", glass: "#222225", shade: "#000000", sheen: "#ffffff"
  },
  line: { border: "#34343a", interactive: "#45454e", hover: "#7c7c85", membrane: "#36363f", flow: "#ffffff" },
  text: {
    strong: "#ffffff", normal: "#e4e4e4", secondary: "#cccccc", muted: "#939393", subtle: "#8e8e94", disabled: "#666666",
    panelMuted: "#9ca3bc", panelSubtle: "#868e9e", cardFileName: "#f2f2f2", cardSymbolName: "#ededed", cardProse: "#b0b0b0",
    cardUnconnected: "#9898a0", onSelected: "#08101a"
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
  doorway: {
    sun: { beam: "#ffd278", wash: "#e5a638", text: "#ffebc2" },
    moon: { beam: "#cfe4ff", wash: "#8eb8f0", text: "#dcecff" }
  },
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
      page: "#dde0e4", board: "#f6f7f9", panel: "#ffffff", line: "#c3cad4", text: "#0f141b", muted: "#4b5563", faint: "#8b95a5",
      offers: "#046aac", uses: "#008e60", warm: "#824200", flow: "#ffffff", shade: "#000000",
      faceLight: "#ffffff", faceDark: "#7889a1", faceEdge: "#475466", drumEdge: "#475466", sealedLight: "#3b424d", sealedDark: "#14171c",
      tints: { blue: "#caddf2", orange: "#f4d9bd", green: "#c1e6d4", grey: "#d7dbe0", violet: "#e2d9f2", rose: "#f3d3db" }
    },
    dark: {
      page: "#0d0f12", board: "#1d222a", panel: "#161b23", line: "#283040", text: "#e6ebf2", muted: "#94a1b3", faint: "#5f6d80",
      offers: "#5ad8ff", uses: "#4cf5a8", warm: "#f5a06f", flow: "#ffffff", shade: "#000000",
      faceLight: "#8e9fb8", faceDark: "#2f394c", faceEdge: "#a5afc0", drumEdge: "#a5afc0", sealedLight: "#171b22", sealedDark: "#050608",
      tints: { blue: "#2b3b4f", orange: "#46382a", green: "#283e33", grey: "#343942", violet: "#403455", rose: "#51343b" }
    }
  },
  secondValues: {
    offersPin: "#5ad8ff", usesPin: "#4cf5a8", selectedRing: "#1e9bff", sourcesHover: "#4bb0ff", testLabel: "#46c320",
    implementationLabelTint: "#0084f5", testLabelTint: "#46c320", assetLabelTint: "#f24886", errorWash: "#ff8888",
    pathFoundWash: "#8bd49a", worldLightPressed: "#cfe0ed", worldLightWireOffers: "#046aac", worldLightWireUses: "#008e60",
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
  ground: { ...TODAY.ground, page: "#0f1013", card: "#26282d", cardHover: "#2f3138" },
  line: { ...TODAY.line, border: "#353840", interactive: "#474b56", membrane: "#363a44" },
  text: { ...TODAY.text, subtle: "#8e9096", panelSubtle: "#8890a0", cardUnconnected: "#9a9ca4", onSelected: "#111318" },
  state: { selected: "#c9ced8", selectedHover: "#aab1bd" },
  role: { offers: "#5ed6f7", uses: "#50f2a8" },
  kind: { ...TODAY.kind, implementation: "#008dfe", test: "#80b83a", asset: "#fe4986", document: "#a95ec9", directory: "#c66a08" },
  hasTests: { mark: "#80b83a", text: "#edf7df", textMuted: "#d4e8ba", label: "#b2d684" },
  hasDocs: { mark: "#a95ec9", text: "#f2e8fa", textMuted: "#dcc6ee", label: "#c8a3e6" },
  history: { changed: "#ffe638" },
  doorway: {
    sun: { beam: "#ffd47a", wash: "#e6a83a", text: "#ffedc4" },
    moon: { beam: "#d2e6ff", wash: "#8db8f2", text: "#deeeff" }
  },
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
    errorWash: "#ff8888", pathFoundWash: "#8bd49a", worldLightPressed: "#cfe0ed",
    worldLightWireOffers: "#046aac", worldLightWireUses: "#008e60", worldDarkWireOffers: "#5ed6f7", worldDarkWireUses: "#50f2a8"
  }
};

/**
 * Moonlit ink (refined 2026-11-25, OKLab/CVD verified): a deep cool-ink ground in 2D and 3D, crisp silver selection,
 * azure and soft-mint wires, luminous ice-periwinkle implementation (apart from grey shells and white wires), moonlit
 * lavender test and test-backed ring, warm ivory document and documented edge, rose assets, amber directories, solar
 * gold history changes, and a coral cue. A holistic revision of 2026-12-01 (sapphire implementation, meadow-green tests,
 * amethyst documents) was withdrawn on 2026-12-02 at the owner's word, who preferred this one; these are its values as
 * they stood before. Known and kept: at the farthest zoom look its lavender ring is much fainter than its ivory edge,
 * and its ivory edge sits close to its silver selection.
 */
export const MOONLIT_INK: Palette = {
  ...TODAY,
  ground: {
    page: "#0b0d12", deep: "#0c0e13", surface: "#171a21", raised: "#1a1d24", card: "#222630", cardHover: "#2b303c",
    control: "#2c303a", glass: "#1c1f27", shade: "#000000", sheen: "#ffffff"
  },
  line: { border: "#2e3340", interactive: "#404656", hover: "#788191", membrane: "#323846", flow: "#ffffff" },
  text: { ...TODAY.text, subtle: "#8e929e", panelSubtle: "#868fa2", cardUnconnected: "#949aa8", onSelected: "#10131a" },
  state: { selected: "#dfe5ef", selectedHover: "#bcc5d3" },
  role: { offers: "#01aafd", uses: "#64e9a4" },
  kind: { ...TODAY.kind, implementation: "#a8d2ff", test: "#b686c9", asset: "#de4282", document: "#fef4e1", directory: "#c66905" },
  hasTests: { mark: "#b686c9", text: "#f3ebfc", textMuted: "#dfd0f2", label: "#cab0e8" },
  hasDocs: { mark: "#fef4e1", text: "#fef9ef", textMuted: "#ede2cc", label: "#d9c8a8" },
  history: { changed: "#ffe438" },
  doorway: {
    sun: { beam: "#ffd884", wash: "#e6ac42", text: "#fff0cc" },
    moon: { beam: "#dceaff", wash: "#96c0f8", text: "#e2efff" }
  },
  signal: { ...TODAY.signal, cue: "#f78b7e", cueText: "#fad0be" },
  typeRef: PLAIN_TYPE_REF,
  scene: {
    ...TODAY.scene,
    ground: "#070a12", citedBy: "#fbf6e8", skin: "#929eb0", skinShine: "#4d596b", cloud: "#8896ab",
    hoverRim: "#dde8ff", keySample: "#aab4c4", labelGround: "#070a12", labelLine: "#3f4a60",
    directoryLabel: "#f0b47a", directoryLabelLine: "#6b4a28", travellingName: "#12151c"
  },
  world: {
    light: TODAY.world.light,
    dark: { ...TODAY.world.dark, offers: "#01aafd", uses: "#64e9a4", warm: "#f78b7e" }
  },
  secondValues: {
    offersPin: "#01aafd", usesPin: "#64e9a4", selectedRing: "#dfe5ef", sourcesHover: "#bcc5d3",
    testLabel: "#b686c9", implementationLabelTint: "#a8d2ff", testLabelTint: "#b686c9", assetLabelTint: "#de4282",
    errorWash: "#ff8888", pathFoundWash: "#8bd49a", worldLightPressed: "#cfe0ed",
    worldLightWireOffers: "#046aac", worldLightWireUses: "#008e60", worldDarkWireOffers: "#01aafd", worldDarkWireUses: "#64e9a4"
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
  line: { border: "#344663", interactive: "#455c80", hover: "#829ac0", membrane: "#405575", flow: "#ffffff" },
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
  doorway: {
    sun: { beam: "#ffda88", wash: "#e8b048", text: "#fff2d0" },
    moon: { beam: "#d8ecff", wash: "#9cc4f8", text: "#e4f2ff" }
  },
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
    errorWash: "#ff8888", pathFoundWash: "#8bd49a", worldLightPressed: "#cfe0ed",
    worldLightWireOffers: "#046aac", worldLightWireUses: "#008e60", worldDarkWireOffers: "#7cd9ff", worldDarkWireUses: "#46fdb6"
  }
};

/**
 * Aurora night (a trial of 2026-12-02 for the owner's eye, not the default): the whole palette chosen together, as an
 * IDE theme is, with the connection's two roles let go of blue and green. A plum-indigo night ground with every
 * neutral tinted toward it; violet offering and mint using wires; aqua implementation spheres; pale-ice tests and
 * test-backed ring; orchid-pink documents and documented edge; deep-blue assets; copper directories; solar gold
 * changes; a coral cue; lavender-white words and a lavender-silver selection. Type badges and the light World's doors
 * follow its own roles. Its first drawing had ice implementation and aqua tests; the two were exchanged the same day,
 * because ice spheres made its 3D picture Moonlit ink's again and an aqua ring beside a pink edge shouted over the wires.
 */
export const AURORA_NIGHT: Palette = {
  ground: {
    page: "#0d0b15", deep: "#0f0d17", surface: "#1a1826", raised: "#1d1b28", card: "#252234", cardHover: "#2f2c40",
    control: "#322f40", glass: "#211f2c", shade: "#000000", sheen: "#ffffff"
  },
  line: { border: "#2f2c3f", interactive: "#403d51", hover: "#7a778c", membrane: "#3e3b4f", flow: "#ffffff" },
  text: {
    strong: "#ffffff", normal: "#e6e5ee", secondary: "#ceccd9", muted: "#9896a7", subtle: "#8f8c9f", disabled: "#666375",
    panelMuted: "#a6a3bb", panelSubtle: "#8f8ca2", cardFileName: "#f4f1fc", cardSymbolName: "#e8e4f6", cardProse: "#b6b0cc",
    cardUnconnected: "#9896a8", onSelected: "#12101a"
  },
  state: { selected: "#e3e0f0", selectedHover: "#c7c4d8" },
  role: { offers: "#a37ef9", uses: "#78f7ab" },
  kind: {
    implementation: "#03c8c8", test: "#b7d1ff", asset: "#3164f6", document: "#dc5fa5", directory: "#cc6400", other: "#7a7888",
    oneGrey: "#bebbce", oneGreyRim: "#e8e6f1"
  },
  hasTests: { mark: "#b7d1ff", text: "#eef3ff", textMuted: "#d0dcf8", label: "#b4c8f0" },
  hasDocs: { mark: "#dc5fa5", text: "#ffe7f2", textMuted: "#f3c5db", label: "#eea3c9" },
  history: { changed: "#ffe638" },
  doorway: {
    sun: { beam: "#ffd682", wash: "#e5a844", text: "#ffefc8" },
    moon: { beam: "#dce6ff", wash: "#9ab4f5", text: "#e6eeff" }
  },
  signal: { cue: "#fe966b", cueText: "#fecfbc", error: "#ff6b6b", pathFound: "#8bd49a" },
  link: { file: "#7ad1f7", fileHover: "#b9eafe", prose: "#92daf3", symbol: "#feb0ce", code: "#e2baeb" },
  typeRef: {
    returnsText: "#c3afff", takesText: "#90f4b5", extends: "#666378", extendsText: "#b6b3c6", implements: "#666378",
    implementsText: "#b6b3c6", plain: "#666378", plainText: "#b6b3c6"
  },
  internals: { ground: "#2b283a", line: "#69657f", text: "#e8e6f3", pin: "#55516a", pinLine: "#7d7994" },
  scene: {
    ground: "#0a0813", ambientLight: "#cccccc", directionalLight: "#ffffff", wire: "#ffffff", citedBy: "#fcc5e0",
    unmatchedWire: "#a8a4bb", skin: "#aba8bd", skinShine: "#5e5b6e", cloud: "#9e9bb0", hoverRim: "#e9e7f6",
    keySample: "#b4b2c3", labelGround: "#080711", labelLine: "#4d4a5f", labelText: "#ffffff", chipText: "#eeeeee",
    chipLine: "#585664", directoryLabel: "#f4b98d", directoryLabelLine: "#6f4c34", travellingName: "#16151d"
  },
  world: {
    light: { ...TODAY.world.light, offers: "#6a3db5", uses: "#118659" },
    dark: {
      ...TODAY.world.dark, page: "#0c0b14", board: "#16141f", panel: "#1a1826", line: "#302d40", text: "#e9e8f1",
      muted: "#a09db3", faint: "#6c687f", offers: "#a37ef9", uses: "#78f7ab", warm: "#fe966b",
      faceLight: "#6c6882", faceDark: "#383449", faceEdge: "#79758e", drumEdge: "#79758e", sealedLight: "#171b22", sealedDark: "#050608"
    }
  },
  secondValues: {
    offersPin: "#a37ef9", usesPin: "#78f7ab", selectedRing: "#e3e0f0", sourcesHover: "#c7c4d8",
    testLabel: "#b7d1ff", implementationLabelTint: "#03c8c8", testLabelTint: "#b7d1ff", assetLabelTint: "#3164f6",
    errorWash: "#ff6b6b", pathFoundWash: "#8bd49a", worldLightPressed: "#e0d9ee",
    worldLightWireOffers: "#6a3db5", worldLightWireUses: "#118659", worldDarkWireOffers: "#a37ef9", worldDarkWireUses: "#78f7ab"
  }
};

/**
 * Rosewood jade (a trial of 2026-12-02 for the owner's eye, not the default): the whole palette chosen together, as an
 * IDE theme is, with the connection's two roles let go of blue and green. A warm rosewood-brown ground with every
 * neutral warm and slightly rosy, never yellow; fuchsia offering and pale-aqua using wires; jade implementation
 * spheres; lavender tests and test-backed ring; azure documents and documented edge; cream assets; copper directories;
 * solar gold changes; a coral cue; warm-white words and a warm-ivory selection. Type badges and the light World's doors
 * follow its own roles.
 */
export const ROSEWOOD_JADE: Palette = {
  ground: {
    page: "#100d0b", deep: "#120f0d", surface: "#211c19", raised: "#251e1b", card: "#2a2420", cardHover: "#342d28",
    control: "#38302c", glass: "#261f1c", shade: "#000000", sheen: "#ffffff"
  },
  line: { border: "#362d29", interactive: "#483d39", hover: "#837873", membrane: "#463b37", flow: "#ffffff" },
  text: {
    strong: "#ffffff", normal: "#eae5e3", secondary: "#d3ccca", muted: "#9f9693", subtle: "#968d89", disabled: "#6d6460",
    panelMuted: "#b0a39e", panelSubtle: "#988c88", cardFileName: "#fbf3ea", cardSymbolName: "#f0e6da", cardProse: "#c1b0a7",
    cardUnconnected: "#a09692", onSelected: "#15100e"
  },
  state: { selected: "#f2e6d6", selectedHover: "#d3c5b8" },
  role: { offers: "#d364b9", uses: "#79e6f5" },
  kind: {
    implementation: "#46b98d", test: "#bcadfd", asset: "#fff3e1", document: "#0a98e2", directory: "#c0733d", other: "#817875",
    oneGrey: "#c9bab5", oneGreyRim: "#eee6e3"
  },
  hasTests: { mark: "#bcadfd", text: "#eeecfe", textMuted: "#d4cef9", label: "#bbb0f0" },
  hasDocs: { mark: "#0a98e2", text: "#e0f1fe", textMuted: "#b5daf6", label: "#85c2ef" },
  history: { changed: "#ffe638" },
  doorway: {
    sun: { beam: "#ffda8a", wash: "#e8ae4c", text: "#fff2d2" },
    moon: { beam: "#dde8ff", wash: "#9abcf0", text: "#e6f0ff" }
  },
  signal: { cue: "#fea385", cueText: "#fccfc0", error: "#ff5f56", pathFound: "#8bd49a" },
  link: { file: "#7dbdfa", fileHover: "#b9d7fd", prose: "#96c5fa", symbol: "#fbb8cb", code: "#e6b2cf" },
  typeRef: {
    returnsText: "#ec96d6", takesText: "#8ce9f6", extends: "#6e635f", extendsText: "#bdb3b0", implements: "#6e635f",
    implementsText: "#bdb3b0", plain: "#6e635f", plainText: "#bdb3b0"
  },
  internals: { ground: "#322926", line: "#736661", text: "#ede6e4", pin: "#5f524d", pinLine: "#877a75" },
  scene: {
    ground: "#0d0908", ambientLight: "#cccccc", directionalLight: "#ffffff", wire: "#ffffff", citedBy: "#b5ddfc",
    unmatchedWire: "#b2a4a0", skin: "#b5a7a3", skinShine: "#675b57", cloud: "#a89b97", hoverRim: "#efe8e5",
    keySample: "#bbb2af", labelGround: "#0c0706", labelLine: "#554a46", labelText: "#ffffff", chipText: "#eeeeee",
    chipLine: "#5d5654", directoryLabel: "#f1ba96", directoryLabelLine: "#6f4c34", travellingName: "#191513"
  },
  world: {
    light: { ...TODAY.world.light, offers: "#881b72", uses: "#218695" },
    dark: {
      ...TODAY.world.dark, page: "#100b09", board: "#1a1412", panel: "#1f1816", line: "#372e2a", text: "#ede8e6",
      muted: "#a99d99", faint: "#746965", offers: "#d364b9", uses: "#79e6f5", warm: "#fea385",
      faceLight: "#746762", faceDark: "#3d3430", faceEdge: "#827671", drumEdge: "#827671", sealedLight: "#171b22", sealedDark: "#050608"
    }
  },
  secondValues: {
    offersPin: "#d364b9", usesPin: "#79e6f5", selectedRing: "#f2e6d6", sourcesHover: "#d3c5b8",
    testLabel: "#bcadfd", implementationLabelTint: "#46b98d", testLabelTint: "#bcadfd", assetLabelTint: "#fff3e1",
    errorWash: "#ff5f56", pathFoundWash: "#8bd49a", worldLightPressed: "#e4d4e3",
    worldLightWireOffers: "#881b72", worldLightWireUses: "#218695", worldDarkWireOffers: "#d364b9", worldDarkWireUses: "#79e6f5"
  }
};

/**
 * Paper (a trial of 2026-12-02 for the owner's eye, not the default): the first palette in another key, ink on paper
 * rather than light on night, after the owner found all six before it "cool/cyber/synthwave". A warm paper page, white
 * cards lying on it, every word and line in ink; colour as flat marks, as on a printed atlas plate, never as light. The
 * two roles keep their meanings in print: an azure blue for what offers, a deeper forest green for what uses. Kinds by
 * what a colour already means: the bulk, implementation, in blue-black ink; tests violet; documents rose-magenta;
 * assets a photograph's sepia; directories a pencil slate, told by their line rather than a hue; changes a dark gold,
 * a rust cue, a red-pen error. The shadow is warm ink, and the wash a hover or a nesting depth lays down is ink too.
 * Its light World is its own paper board; its dark World is Today's with its roles lightened to stand there.
 */
export const PAPER: Palette = {
  ground: {
    page: "#f4f1ea", deep: "#e3ded3", surface: "#ece8df", raised: "#efebe3", card: "#fffefb", cardHover: "#f6f3ec",
    control: "#e4dfd4", glass: "#f7f5ef", shade: "#5c5446", sheen: "#1d1b18"
  },
  line: { border: "#cfc8ba", interactive: "#b5ad9d", hover: "#7d766a", membrane: "#bdb5a6", flow: "#ffffff" },
  text: {
    strong: "#12110f", normal: "#2a2824", secondary: "#4e4a43", muted: "#625d54", subtle: "#68625a", disabled: "#a39d92",
    panelMuted: "#5e5950", panelSubtle: "#68635a", cardFileName: "#151412", cardSymbolName: "#23211d", cardProse: "#5a554c",
    cardUnconnected: "#6a645b", onSelected: "#f7f4ee"
  },
  state: { selected: "#1d1b18", selectedHover: "#3a3731" },
  role: { offers: "#0066af", uses: "#026325" },
  kind: {
    implementation: "#0b2b59", test: "#672f82", asset: "#5b2800", document: "#b32a6c", directory: "#798694", other: "#8a857c",
    oneGrey: "#8c877d", oneGreyRim: "#5e594f"
  },
  hasTests: { mark: "#672f82", text: "#4a2160", textMuted: "#5a3470", label: "#653e7c" },
  hasDocs: { mark: "#b32a6c", text: "#7a1544", textMuted: "#882a55", label: "#8f3560" },
  history: { changed: "#b97600" },
  doorway: {
    sun: { beam: "#c97c00", wash: "#ffd043", text: "#6e4100" },
    moon: { beam: "#3b699e", wash: "#9ec2f2", text: "#1e4370" }
  },
  signal: { cue: "#893402", cueText: "#6e2a02", error: "#c21f1f", pathFound: "#2c7a3e" },
  link: { file: "#3c349a", fileHover: "#2a2475", prose: "#4a40a8", symbol: "#8a1f7a", code: "#6e2a86" },
  typeRef: {
    returnsText: "#00528f", takesText: "#014f1d", extends: "#b5ad9d", extendsText: "#3e3a34", implements: "#b5ad9d",
    implementsText: "#3e3a34", plain: "#b5ad9d", plainText: "#3e3a34"
  },
  internals: { ground: "#efebe3", line: "#9a9385", text: "#2a2824", pin: "#b5ad9d", pinLine: "#8a8376" },
  scene: {
    ground: "#ede9e0", ambientLight: "#ebe5d8", directionalLight: "#fffbf2", wire: "#2a2824", citedBy: "#9c4a76",
    unmatchedWire: "#8a857c", skin: "#beb7a8", skinShine: "#7b7467", cloud: "#b9b3a6", hoverRim: "#1d1b18",
    keySample: "#8a857c", labelGround: "#fffefb", labelLine: "#b5ad9d", labelText: "#1d1b18", chipText: "#2a2824",
    chipLine: "#b5ad9d", directoryLabel: "#4e5866", directoryLabelLine: "#9aa3ad", travellingName: "#fffefb"
  },
  world: {
    light: {
      page: "#ece8df", board: "#fbf9f4", panel: "#fffefb", line: "#cfc8ba", text: "#1d1b18", muted: "#4e4a43", faint: "#7d766a",
      offers: "#0066af", uses: "#026325", warm: "#5e2500", flow: "#ffffff", shade: "#1d1b18",
      faceLight: "#fffefb", faceDark: "#b8b0a1", faceEdge: "#5e584e", drumEdge: "#5e584e", sealedLight: "#3b424d", sealedDark: "#14171c",
      tints: { blue: "#d3dee9", orange: "#ecdcca", green: "#cee3d4", grey: "#e0dcd7", violet: "#e4dcea", rose: "#edd9de" }
    },
    dark: { ...TODAY.world.dark, offers: "#4fb0ec", uses: "#3aa860", warm: "#f7c27a" }
  },
  secondValues: {
    offersPin: "#0066af", usesPin: "#026325", selectedRing: "#1d1b18", sourcesHover: "#3a3731",
    testLabel: "#672f82", implementationLabelTint: "#0b2b59", testLabelTint: "#672f82", assetLabelTint: "#5b2800",
    errorWash: "#c21f1f", pathFoundWash: "#2c7a3e", worldLightPressed: "#d3e1e9",
    worldLightWireOffers: "#0066af", worldLightWireUses: "#026325", worldDarkWireOffers: "#4fb0ec", worldDarkWireUses: "#3aa860"
  }
};

/** The board of the one scene by day or by night; `root` is midway between its two colours for a connector. */
interface SceneBoard { page: Colour; rim: Colour; face: Colour; edge: Colour; sealed: Colour; sealedEdge: Colour; shade: number; shadow: Colour; indoors: number; road: Colour; uses: Colour; root: Colour; tints: Record<string, Colour>; /** A place where a building may stand. */ plot: { edge: Colour; spot: Colour; ball: Colour } }
/** The signs on the ground beside a building, by day and by night: named and not there, unanswered or read in part, of a kind not read. */
export const SCENE_MARKS = { missing: ["#c2303a", "#ff6b70"], doubt: ["#9a6200", "#ffb547"], unknown: ["#56616f", "#93a0b2"] } as const;
/** The colours of the one scene, from the World Map down to a file, out of the chosen palette: the board has those of the World Map, and a file has its kind's. */
export interface SceneColours { kinds: Record<string, Colour>; offers: Colour; uses: Colour; changed: Colour; /** What is drawn in the plane while a room turns into the 2D map. */ plane: { card: Colour; cardEdge: Colour; folder: Colour; words: Colour; hole: Colour; rootEdge: Colour; lit: Colour; unlit: Colour }; boards: { day: SceneBoard; night: SceneBoard } }
/** The scene's colours in this palette. */
export function sceneOf({ kind, role, history, ground, line, text, world: { light, dark } }: Palette): SceneColours {
  const between = (a: Colour, b: Colour, t: number): Colour => `#${channels(a).map((v, i) => Math.round(v + (channels(b)[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
  const board = (form: WorldForm, shade: number, indoors: number, shadow: Colour, face: Colour, sealedEdge: Colour): SceneBoard => ({ page: form.page, rim: form.board, face, edge: form.faceEdge, sealed: form.sealedLight, sealedEdge, shade, shadow, indoors, road: form.offers, uses: form.uses, root: between(form.offers, form.uses, 0.5), tints: { ...form.tints }, plot: { edge: form.offers, spot: form.offers, ball: form === light ? form.faceDark : form.faceLight } });
  return {
    kinds: { implementation: kind.implementation, test: kind.test, document: kind.document, asset: kind.asset, unsupported: kind.other }, offers: role.offers, uses: role.uses, changed: history.changed,
    plane: { card: ground.card, cardEdge: line.interactive, folder: line.hover, words: text.cardFileName, hole: ground.page, rootEdge: between(dark.faceEdge, dark.page, 0.5), lit: MASK_KEEP, unlit: ground.shade },
    boards: { day: board(light, 0.28, 0.33, light.faceEdge, between(light.faceLight, light.faceDark, 0.11), light.sealedDark), night: board(dark, 0.42, 0.17, dark.shade, between(dark.faceLight, dark.faceDark, 0.1), between(dark.sealedLight, dark.faceEdge, 0.25)) }
  };
}

/** The palettes a viewer may choose, by name. */
export const PALETTES = {
  graphiteVivid: GRAPHITE_VIVID,
  moonlitInk: MOONLIT_INK,
  slateStructure: SLATE_STRUCTURE,
  today: TODAY,
  auroraNight: AURORA_NIGHT,
  rosewoodJade: ROSEWOOD_JADE,
  paper: PAPER
} as const satisfies Record<string, Palette>;

/** A palette's name. */
export type PaletteName = keyof typeof PALETTES;

/** The palette drawn when none is chosen. */
export const DEFAULT_PALETTE: PaletteName = "graphiteVivid";

/** Whether a saved name is a palette's. */
export const isPaletteName = (name: unknown): name is PaletteName => typeof name === "string" && Object.hasOwn(PALETTES, name);

/** Normalises a saved or linked palette name, accepting `"legacy"` as an alias for `"today"`. */
export const readPaletteName = (name: unknown): PaletteName | undefined =>
  name === "legacy" ? "today" : isPaletteName(name) ? name : undefined;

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
export const paletteNamed = (name: unknown): Palette => PALETTES[readPaletteName(name) ?? DEFAULT_PALETTE];

const listeners = new Set<(palette: Palette) => void>();

/**
 * Calls `listener` each time another palette is put in force or the marbles are turned on or off, so that what a script
 * drew is drawn again as it now should be; returns the unsubscription.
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

/**
 * Whether a palette's page is light or dark (Paper, 2026-12-02): read from its colours, never declared and never named,
 * so that the few things drawn as light on a dark ground (a pin's translucent fill and its glow) are drawn as flat ink
 * on a light one. Light where the page's relative luminance is over a half, as paper's is and no night's comes near.
 */
export function groundKey(palette: Palette): "light" | "dark" {
  const [r, g, b] = channels(palette.ground.page).map(value => value / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5 ? "light" : "dark";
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
