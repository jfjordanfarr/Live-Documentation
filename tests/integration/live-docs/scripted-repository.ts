/**
 * A small git repository built from a script of seven commits, the subject
 * of the history command's integration test and of the Explorer's history
 * specs: files added, a directory renamed whole, a file renamed above the
 * similarity threshold and one rewritten below it, a file deleted, a symbol
 * added, a content change that moves no symbol. Source file top-level
 * descriptions link documents: a link to a document written later, which
 * counts from the commit that writes it; a link dropped from a file; and a
 * link that leaves with its file. The repository's git is isolated from the
 * person's configuration, and its authors and dates are fixed, so that the
 * sequence it yields is the same on every machine.
 *
 * Shared by `history.test.ts` and `scripts/live-documentation/visualize-history-sample.ts`,
 * which builds the bundle the Playwright specs scrub (2026-10-18).
 */
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

import { emptyGitConfigFile } from "../../../packages/engine/src/live-docs/history/git";

/** The configuration the fixture commits, and the lens its history is read under. */
export const SCRIPTED_CONFIG = { root: ".mdmd", entryPoints: ["src/app/main.ts"] };

/** The lens of the second script, whose user file is its entry. */
export const COLLISION_CONFIG = { root: ".mdmd", entryPoints: ["src/user.ts"] };

/** The independent growth sample begins with its first root-level file. */
export const GROWTH_CONFIG = { root: ".mdmd", entryPoints: ["part00.ts"] };

/** The sample of packages: its one entry is the program that uses them. */
export const PACKAGES_CONFIG = { root: ".mdmd", entryPoints: ["app/main.ts"] };

/** The veiling sample's lens: its one entry stands apart from the trees it veils. */
export const VEIL_CONFIG = { root: ".mdmd", entryPoints: ["src/main.ts"] };

/** The fixture's git is isolated from the person's configuration, and its authors and dates are fixed. */
export const FIXTURE_GIT_ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: emptyGitConfigFile(),
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Ada Fixture",
  GIT_AUTHOR_EMAIL: "ada@example.invalid",
  GIT_COMMITTER_NAME: "Ada Fixture",
  GIT_COMMITTER_EMAIL: "ada@example.invalid"
};

const VIEW = (heading: string): string => `import { type Model } from "../core/model";

/** ${heading} */
export function render(model: Model): string {
  const label = model.name.trim();
  const size = String(model.size).padStart(3, " ");
  return \`\${label} (\${size})\`;
}

/** Writes several models, one to a line. */
export function renderAll(models: Model[]): string {
  return models.map((model) => render(model)).join("\\n");
}
`;

// The view renamed to a screen with two of its lines rewritten: git scores the rename 75%, found at 50% and not at 90%.
const SCREEN = `import { type Model } from "../engine/model";

/** Writes a model to the screen, its name in capitals. */
export function render(model: Model): string {
  const label = model.name.trim().toUpperCase();
  const size = String(model.size).padStart(3, " ");
  return \`\${label} (\${size})\`;
}

/** Writes several models, one to a line. */
export function renderAll(models: Model[]): string {
  return models.map((model) => render(model)).join("\\n");
}
`;

const MAIN = (imports: string[], body: string, design = true): string => `/**
 * Runs the app${design ? ", as [the design](../../docs/design.md) lays out" : ""}.
 *
 * Its later form is in [the plan](../../docs/later.md).
 */
${imports.join("\n")}

/** Runs the app. */
export function main(): string {
  return ${body};
}
`;

const UTIL = (smooth: boolean): string => `/** Keeps a value between two others. */
export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** The value a fraction of the way from one to another. */
export function lerp(from: number, to: number, fraction: number): number {
  return from + (to - from) * fraction;
}
${smooth ? `
/** A smooth step between two edges. */
export function smoothstep(low: number, high: number, value: number): number {
  const t = clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
}
` : ""}`;

/** The model, with the factor its size grows by: the same symbols whatever the factor or body padding, so a change of it moves nothing in the shape while changing `fileBytes`. */
export const MODEL = (factor: number, padded = false): string => `/** A thing the app keeps. */
export interface Model {
  name: string;
  size: number;
}

/** Makes a model. */
export function makeModel(name: string): Model {${padded ? `\n  // Byte-only expansion keeping identical symbols and edges to exercise truthful 3D fileBytes sizing.\n  const note = ${JSON.stringify("padded-model-body-".repeat(250))};\n  const extra = note.length - note.length;` : ""}
  return { name, size: name.length * ${factor}${padded ? " + extra" : ""} };
}
`;

const BIG = `/** Counts to a big number, one step at a time. */
export function big(): number {
  let total = 0;
  for (let step = 0; step < 10; step += 1) {
    total += step;
  }
  for (let step = 10; step > 0; step -= 1) {
    total -= step / 2;
  }
  return total;
}
`;

const HUGE = `export const HUGE = 1_000_000;

/** A huge constant, halved. */
export function huge(): number {
  return HUGE / 2;
}
`;

/** One commit of the script: its message, its date, and what it does to the tree. */
export interface ScriptedCommit {
  message: string;
  date: string;
  write?: Record<string, string>;
  move?: Array<[string, string]>;
  remove?: string[];
  /** Files written that an ignore file names, added all the same, as `git add --force` adds them: tracked, and ignored. */
  forceAdd?: string[];
  /**
   * Files put in the commit by the index alone, never on the disk, as a name the disk cannot hold must be (one of 300
   * characters, say); a commit that does not name one again drops it.
   */
  indexOnly?: Record<string, string>;
}

/** The seven commits, oldest first. */
export const SCRIPT: ScriptedCommit[] = [
  {
    message: "Begin with a core, an app and two helpers",
    date: "2026-01-05T10:00:00+00:00",
    write: {
      ".live-documentation.config.json": `${JSON.stringify(SCRIPTED_CONFIG, null, 2)}\n`,
      "src/core/model.ts": MODEL(1),
      "src/core/util.ts": UTIL(false),
      "src/app/view.ts": VIEW("Writes a model out."),
      "src/app/main.ts": MAIN(
        [
          `import { makeModel } from "../core/model";`,
          `import { clamp } from "../core/util";`,
          `import { render } from "./view";`,
          `import { old } from "../../lib/legacy";`,
          `import { big } from "../../lib/big";`
        ],
        "render(makeModel(old())) + clamp(big(), 0, 10)"
      ),
      "lib/legacy.ts": `/**\n * What the app used to say, as [the old notes](../docs/old-notes.md) record.\n */\n\n/** What the app used to say. */\nexport function old(): string {\n  return "legacy";\n}\n`,
      "lib/big.ts": BIG,
      "tests/main.test.ts": `import { main } from "../src/app/main";\n\nmain();\n`,
      "docs/design.md": "# Design\n\nHow the app is put together.\n",
      "docs/old-notes.md": "# Old notes\n\nWhat the legacy helper said, and why.\n"
    }
  },
  {
    message: "Rename the core to the engine",
    date: "2026-01-06T10:00:00+00:00",
    move: [["src/core", "src/engine"]],
    write: {
      "src/app/view.ts": VIEW("Writes a model out.").replace("../core/model", "../engine/model"),
      "src/app/main.ts": MAIN(
        [
          `import { makeModel } from "../engine/model";`,
          `import { clamp } from "../engine/util";`,
          `import { render } from "./view";`,
          `import { old } from "../../lib/legacy";`,
          `import { big } from "../../lib/big";`
        ],
        "render(makeModel(old())) + clamp(big(), 0, 10)"
      )
    }
  },
  {
    message: "Call the view a screen",
    date: "2026-01-07T10:00:00+00:00",
    move: [["src/app/view.ts", "src/app/screen.ts"]],
    write: {
      "src/app/screen.ts": SCREEN,
      "src/app/main.ts": MAIN(
        [
          `import { makeModel } from "../engine/model";`,
          `import { clamp } from "../engine/util";`,
          `import { render } from "./screen";`,
          `import { old } from "../../lib/legacy";`,
          `import { big } from "../../lib/big";`
        ],
        "render(makeModel(old())) + clamp(big(), 0, 10)"
      )
    }
  },
  {
    message: "Rewrite the big helper as a huge one",
    date: "2026-01-08T10:00:00+00:00",
    move: [["lib/big.ts", "lib/huge.ts"]],
    write: {
      "lib/huge.ts": HUGE,
      // The plan the main file's words have linked from the first commit is written now, and only now counts.
      "docs/later.md": "# Later\n\nWhat the app becomes.\n",
      "src/app/main.ts": MAIN(
        [
          `import { makeModel } from "../engine/model";`,
          `import { clamp } from "../engine/util";`,
          `import { render } from "./screen";`,
          `import { old } from "../../lib/legacy";`,
          `import { huge } from "../../lib/huge";`
        ],
        "render(makeModel(old())) + clamp(huge(), 0, 10)"
      )
    }
  },
  {
    message: "Retire the legacy helper",
    date: "2026-01-09T10:00:00+00:00",
    // Retired with its notes; the main file drops the design link.
    remove: ["lib/legacy.ts", "docs/old-notes.md"],
    write: {
      "src/app/main.ts": MAIN(
        [
          `import { makeModel } from "../engine/model";`,
          `import { clamp } from "../engine/util";`,
          `import { render } from "./screen";`,
          `import { huge } from "../../lib/huge";`
        ],
        `render(makeModel("new")) + clamp(huge(), 0, 10)`,
        false
      )
    }
  },
  {
    message: "Teach the engine to smooth",
    date: "2026-01-10T10:00:00+00:00",
    write: { "src/engine/util.ts": UTIL(true) }
  },
  {
    message: "Make models a little larger",
    date: "2026-01-11T10:00:00+00:00",
    write: { "src/engine/model.ts": MODEL(2, true) }
  }
];

/** Runs git in the fixture, isolated from the person's configuration. */
export function git(cwd: string, args: string[], extraEnv: Record<string, string> = {}): string {
  return execFileSync("git", args, { cwd, env: { ...FIXTURE_GIT_ENV, ...extraEnv }, encoding: "utf8" });
}

/** Builds the repository commit by commit at `root` and returns the commits' ids, oldest first. */
/**
 * A second script, of four commits: a helper, its user, a file soon to die and a user of that file; the file dies;
 * the helper is moved onto the dead file's path, a rename git sees whole, which the second user's unchanged import
 * then finds; and the first user is touched while the second drops its import. Made 2026-10-18 for the Explorer's
 * history, whose caches had kept the dead file's object and let the renamed helper collide with it, so that the
 * lines resolved to the dropped object led nowhere after a play through this repository's history.
 */
export const COLLISION_SCRIPT: ScriptedCommit[] = [
  {
    message: "Begin with a helper, its user and a file soon to die",
    date: "2026-02-02T10:00:00+00:00",
    write: {
      ".live-documentation.config.json": `${JSON.stringify(COLLISION_CONFIG, null, 2)}\n`,
      "src/helper.ts": `/** Adds two numbers. */\nexport function add(a: number, b: number): number {\n  return a + b;\n}\n`,
      "src/user.ts": `import { add } from "./helper";\n\n/** Uses the helper. */\nexport function use(): number {\n  return add(1, 2);\n}\n`,
      "src/old.ts": `/** Soon gone. */\nexport function old(): string {\n  return "old";\n}\n`,
      // A user of the old file whose import never changes: unresolved while the file is dead, it finds the helper once the helper stands at that path.
      "src/x.ts": `import { old } from "./old";\n\n/** Uses whatever stands at the old path. */\nexport function x(): unknown {\n  return old;\n}\n`
    }
  },
  { message: "Retire the old file", date: "2026-02-03T10:00:00+00:00", remove: ["src/old.ts"] },
  {
    message: "Move the helper onto the old file's path",
    date: "2026-02-04T10:00:00+00:00",
    move: [["src/helper.ts", "src/old.ts"]],
    write: { "src/user.ts": `import { add } from "./old";\n\n/** Uses the helper. */\nexport function use(): number {\n  return add(1, 2);\n}\n` }
  },
  {
    message: "Touch the user and free the second one of its import",
    date: "2026-02-05T10:00:00+00:00",
    write: {
      "src/user.ts": `import { add } from "./old";\n\n/** Uses the helper, still. */\nexport function use(): number {\n  return add(1, 2);\n}\n`,
      // Today the second user imports nothing, so a walk back from today makes its link to the old path afresh, and that link alone stands for the path at the rename step.
      "src/x.ts": `/** Uses nothing now. */\nexport function x(): unknown {\n  return null;\n}\n`
    }
  }
];

/** A separate fixed history grows one root file into a 64-file import chain, to exercise overview reframing. */
const packageJson = (dependencies: Record<string, string>): string => `${JSON.stringify({ name: "app", version: "1.0.0", dependencies }, null, 2)}\n`;
/** npm's lock file for one folder: each package as `name@version` with the names it asks for. */
const packageLock = (dependencies: Record<string, string>, packages: Record<string, readonly string[]>): string => `${JSON.stringify({ name: "app", lockfileVersion: 3, packages: { "": { name: "app", dependencies }, ...Object.fromEntries(Object.entries(packages).map(([key, asks]) => { const at = key.lastIndexOf("@"); return [`node_modules/${key.slice(0, at)}`, { version: key.slice(at + 1), ...(asks.length ? { dependencies: Object.fromEntries(asks.map((name) => [name, "*"])) } : {}) }]; })) } }, null, 2)}\n`;
/**
 * A program whose packages come and go: it begins with `web`, which brings `small`; then `web` is another version and brings
 * more, and `tool` comes; then `tool` is no longer asked for.
 */
export const PACKAGES_SCRIPT: ScriptedCommit[] = [
  { message: "Begin with one package", date: "2026-03-02T10:00:00+00:00", write: {
    ".live-documentation.config.json": `${JSON.stringify(PACKAGES_CONFIG, null, 2)}\n`,
    "app/package.json": packageJson({ web: "^1.0.0" }), "app/package-lock.json": packageLock({ web: "^1.0.0" }, { "web@1.0.0": ["small"], "small@1.0.0": [] }),
    "app/main.ts": "/** Starts the program. */\nimport { serve } from \"web\";\n\nimport { page } from \"./page\";\n\nserve(page());\n", "app/page.ts": "/** The one page there is. */\nexport function page(): string { return \"hello\"; }\n"
  } },
  { message: "Measure how long a page takes", date: "2026-03-05T10:00:00+00:00", write: {
    "app/package.json": packageJson({ web: "^2.0.0", tool: "1.0.0" }), "app/package-lock.json": packageLock({ web: "^2.0.0", tool: "1.0.0" }, { "web@2.1.0": ["small", "deep"], "small@1.0.0": [], "deep@3.0.0": ["deeper"], "deeper@3.0.0": [], "tool@1.0.0": [] }),
    "app/page.ts": "/** The one page there is. */\nimport { clock } from \"tool/clock\";\nimport { html } from \"web/html\";\n\nexport function page(): string { return html(clock()); }\n"
  } },
  { message: "Stop measuring", date: "2026-03-09T10:00:00+00:00", write: {
    "app/package.json": packageJson({ web: "^2.0.0" }), "app/package-lock.json": packageLock({ web: "^2.0.0" }, { "web@2.1.0": ["small", "deep"], "small@1.0.0": [], "deep@3.0.0": ["deeper"], "deeper@3.0.0": [] }),
    "app/page.ts": "/** The one page there is. */\nimport { html } from \"web/html\";\n\nexport function page(): string { return html(\"hello\"); }\n"
  } }
];

export const GROWTH_SCRIPT: ScriptedCommit[] = [
  {
    message: "Begin the chain with one file",
    date: "2026-01-01T10:00:00+00:00",
    write: {
      ".live-documentation.config.json": `${JSON.stringify(GROWTH_CONFIG, null, 2)}\n`,
      "part00.ts": "/** Begins the chain. */\nexport function value00(): number { return 0; }\n"
    }
  },
  {
    message: "Grow the sixty-four-module import chain across every stage of the pipeline to exercise overview reframing and compact step dialogs",
    date: "2026-12-01T10:00:00+00:00",
    write: {
      "part00.ts": "/** Begins the chain. */\nexport function value00(): number { return 0; }\n\n/** Reports the chain origin. */\nexport function origin00(): string { return \"part00\"; }\n",
      ...Object.fromEntries(Array.from({ length: 63 }, (_, index) => {
        const name = String(index + 1).padStart(2, "0"), previous = String(index).padStart(2, "0");
        return [`part${name}.ts`, `import { value${previous} } from "./part${previous}";\n\n/** Continues the chain. */\nexport function value${name}(): number { return value${previous}() + 1; }\n`];
      }))
    }
  }
];

/** A file of the veiling sample: one function, named by its path, and what is added to it. */
const VEIL_FILE = (path: string, added = ""): string => `/** ${path}. */\nexport function ${path.replace(/\W/g, "_")}(): number { return 1; }\n${added}`;
const VEIL_ADDED = "/** Added. */\nexport function more(): number { return 2; }\n";
/** The big tree's shape: directories of five directories of ten files. */
const VEIL_INNER = 5, VEIL_LEAVES = 10;

/**
 * Where the veiling sample veils, for a picture that draws at most `limit` files within its skins: the big tree's
 * directories, the three innermost directories that stay veiled once the small tree is gone, and the files its steps
 * touch and delete. The tree is sized from the limit and never from a number written here (2026-11-22): written for a
 * limit of 1,024 as 1,050 files, it veiled nothing once the product drew 2,048, and the cases over it failed on a
 * premise that no longer held.
 *
 * A skin opens its innermost directories ten files at a time while the files shown stay within the limit, so
 * `floor(limit / 10)` of them open; the tree holds three more than that, which stay veiled. The directories are five
 * to a directory, and the one that is short of five, when the count does not divide, is the first: a skin opens the
 * smaller directory first, so the three left veiled are always the last three of the last directory, side by side.
 */
export function veilShape(limit: number): { directories: number; short: number; corner: [string, string, string]; touchedWhole: string; touchedCorner: string; deleted: string } {
  const innermost = Math.floor(limit / VEIL_LEAVES) + 3, short = innermost % VEIL_INNER, directories = Math.ceil(innermost / VEIL_INNER);
  if (directories < 9) throw new Error("The veiling sample needs a limit of some hundreds of files.");
  const last = `big/d${String(directories - 1).padStart(2, "0")}`;
  return { directories, short, corner: [`${last}/e2`, `${last}/e3`, `${last}/e4`], touchedWhole: "big/d07/e1/f03.ts", touchedCorner: `${last}/e3/f04.ts`, deleted: `${last}/e2/f05.ts` };
}

/** The big tree for a limit: every directory of five of ten files, the first short when the count does not divide. */
function veilBig(limit: number): Record<string, string> {
  const { directories, short } = veilShape(limit);
  const files: Array<[string, string]> = [];
  for (let d = 0; d < directories; d++) {
    for (let e = 0; e < (d === 0 && short ? short : VEIL_INNER); e++) {
      for (let f = 0; f < VEIL_LEAVES; f++) {
        const path = `big/d${String(d).padStart(2, "0")}/e${e}/f${String(f).padStart(2, "0")}.ts`;
        files.push([path, VEIL_FILE(path)]);
      }
    }
  }
  return Object.fromEntries(files);
}
/** A small second tree, which brings the picture past the limit while it stands. */
const VEIL_WIDE = Object.fromEntries(Array.from({ length: 10 }, (_, index) => {
  const path = `wide/h${String(index).padStart(2, "0")}.ts`;
  return [path, VEIL_FILE(path)];
}));

/**
 * A separate history large enough that the 3D Structure picture veils what it cannot draw (2026-11-11), so that the
 * history's emphasis can be checked inside veils, for a picture that draws at most `limit` files within its skins
 * (`veilShape`). While `wide` stands, the picture's files pass the limit and the `big` bubble is veiled whole; once
 * `wide` is gone, `big` is open and the last three innermost directories of its last directory are veiled bubbles
 * within it. Each step touches one file of a veiled part, and the last deletes one.
 */
export function veilScript(limit: number): ScriptedCommit[] {
  const shape = veilShape(limit);
  return [
    {
      message: "Begin with a big tree, a small one and an entry",
      date: "2026-02-01T10:00:00+00:00",
      write: { ".live-documentation.config.json": `${JSON.stringify(VEIL_CONFIG, null, 2)}\n`, "src/main.ts": VEIL_FILE("src/main.ts"), ...veilBig(limit), ...VEIL_WIDE }
    },
    { message: "Touch a corner of the big tree", date: "2026-02-02T10:00:00+00:00", write: { [shape.touchedWhole]: VEIL_FILE(shape.touchedWhole, VEIL_ADDED) } },
    {
      message: "Retire the small tree and touch a veiled corner",
      date: "2026-02-03T10:00:00+00:00",
      remove: Object.keys(VEIL_WIDE),
      write: { [shape.touchedCorner]: VEIL_FILE(shape.touchedCorner, VEIL_ADDED) }
    },
    { message: "Delete a file in the veiled corner", date: "2026-02-04T10:00:00+00:00", remove: [shape.deleted] }
  ];
}

/** The lens of the checked sample, whose main file is its entry. */
export const CHECKED_CONFIG = { root: ".mdmd", entryPoints: ["src/main.ts"] };

const SELECT = (more: boolean): string =>
  `/** Selects one. */\nexport function $(query: string): string {\n  return query;\n}\n\n/** Selects all. */\nexport function $$(query: string): string[] {\n  return [query];\n}\n${more ? "\n/** Selects the first of many. */\nexport function first(queries: string[]): string {\n  return queries[0];\n}\n" : ""}`;

/**
 * A third script, of two commits, for what the history must read of any repository and hold itself to (2026-11-19):
 * a file git tracks although an ignore file names it, which a summary must keep as a checkout does; a module exporting
 * `$` and `$$`, names of punctuation only, which must be summarized; and a commit that adds a symbol. The test generates
 * `<root>/scan.fpk` at the head, so that the history's last step can be held to it.
 */
export const CHECKED_SCRIPT: ScriptedCommit[] = [
  {
    message: "Begin with a selector, a generated table git ignores but tracks, and their user",
    date: "2026-03-02T10:00:00+00:00",
    write: {
      ".live-documentation.config.json": `${JSON.stringify(CHECKED_CONFIG, null, 2)}\n`,
      ".gitignore": "# The table is generated, and kept in the repository all the same.\nsrc/table.ts\n",
      "src/table.ts": "/** The table the build generates. */\nexport const TABLE = [1, 2, 3];\n",
      "src/select.ts": SELECT(false),
      "src/main.ts": `import { $, $$ } from "./select";\nimport { TABLE } from "./table";\n\n/** Runs the app. */\nexport function main(): string {\n  return $("a") + $$("b").join("") + String(TABLE.length);\n}\n`
    },
    forceAdd: ["src/table.ts"]
  },
  { message: "Select the first of many", date: "2026-03-03T10:00:00+00:00", write: { "src/select.ts": SELECT(true) } }
];

export function buildRepository(root: string, script: ScriptedCommit[] = SCRIPT): string[] {
  git(root, ["init", "--quiet", "-b", "main"]);
  // `FIXTURE_GIT_ENV` sets `GIT_CONFIG_NOSYSTEM=1`, which hides Windows' system `core.longpaths=true`.
  if (process.platform === "win32") git(root, ["config", "core.longpaths", "true"]);
  const ids: string[] = [];
  for (const commit of script) {
    for (const [from, to] of commit.move ?? []) {
      fs.mkdirSync(path.dirname(path.join(root, to)), { recursive: true });
      git(root, ["mv", from, to]);
    }
    for (const file of commit.remove ?? []) {
      git(root, ["rm", "--quiet", file]);
    }
    for (const [file, content] of Object.entries(commit.write ?? {})) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), content, "utf8");
    }
    git(root, ["add", "--all"]);
    if (commit.forceAdd) git(root, ["add", "--force", ...commit.forceAdd]);
    for (const [file, text] of Object.entries(commit.indexOnly ?? {})) {
      const blob = execFileSync("git", ["hash-object", "-w", "--stdin"], { cwd: root, env: FIXTURE_GIT_ENV, input: text, encoding: "utf8" }).trim();
      git(root, ["update-index", "--add", "--cacheinfo", `100644,${blob},${file}`]);
    }
    git(root, ["commit", "--quiet", "-m", commit.message], { GIT_AUTHOR_DATE: commit.date, GIT_COMMITTER_DATE: commit.date });
    ids.push(git(root, ["rev-parse", "HEAD"]).trim());
  }
  return ids;
}
