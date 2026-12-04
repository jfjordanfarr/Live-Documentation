# A page's classic scripts: what they offer, and whether a use of one can be drawn

Historical: a measurement of 2026-12-04, made by a builder (Claude Opus 5.5, label `scripts`) for the root (Claude Fable 5.2), on a worktree reset to `196213b4a`. It answers the brief of [the day's record, turn 1](../../2026-12-04.1.record.md#turn-1): a classic script's global functions and variables on the map, and a use of one drawn where the text makes it certain. It follows [the wild and legacy probe](../wild-and-legacy/README.md), which found BlogEngine.NET's 954 scripts with no symbol.

## The answer, in four lines

- **What a classic script offers is now on the map.** A `.js` file with no `import`/`export`, no `require`, no naming of `module.exports` or `exports.x` and no `await` outside a function offers every `function`, `class`, `var`, `let` and `const` it declares at its own level, as symbols marked global. BlogEngine's `admin/app/common.js` now shows its 11 functions.
- **A use between scripts is not drawn.** The rule measured, *a script's use of a name no scope of its own declares goes to the one other classic script of the workspace that declares it*, was implemented, agreed with an independent oracle on every name of nine repositories (106 lines), and then judged line by line by an independent reviewer: **101 true, 4 false, 1 arguable**. The causes of the false lines are things no reading of the `.js` files alone can see (below), so by the guide's rule mending stopped, and the drawing waits on the owner's choice.
- **The simplest rule that needs no such guarantee, "drawn only where one page loads both", keeps at most 12 of the 106** on these repositories: their scripts are loaded by bundles in C# (`BundleConfig`), by ScriptManager, or by document-written tags, not by `<script src>` in markup.
- The forks for the owner are at the end.

## What was measured, and with what

| Corpus | Commit | `.js` files | Classic (compiler) | With globals | Globals offered | Lines by the rule | Of them, both scripts named by one page's `src` |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| blogengine | `95c84261ed94` | 954 | 886 | 28 | 88 | 39 | 2 |
| dnn-platform | `9bc6b06f4f15` | 1,330 | 632 | 43 | 1,174 | 5 | 0 |
| mojoportal | `ecbaf7f406ad` | 1,141 | 1,036 | 68 | 548 | 22 | 0 |
| appleseed | `d2d8e825d590` | 823 | 798 | 266 | 2,925 | 22 | 4 |
| bugnet | `cfab4aeacc72` | 226 | 222 | 15 | 212 | 7 | 0 |
| subtext | `87a2d90dae02` | 109 | 109 | 87 | 666 | 7 | 6 |
| eshop-modernizing | `63bc9ec4414d` | 195 | 88 | — | — | 0 | — |
| websitepanel-trunk | `eccd6a10beb9` | 6 | 6 | 6 | 67 | 3 | 0 |
| news-articles | `7c2a88c3e283` | 9 | 9 | 3 | 13 | 1 | 0 |

- "Classic (compiler)" is the TypeScript compiler's binder's reading (neither its ES-module nor its CommonJS mark). "With globals" and "Globals offered" are the product's own reading ([cards.mts](cards.mts)), which is stricter after the review's mends (a guarded `module.exports` or a top-level `await` makes a module).
- "Lines by the rule": the oracle's ([`scripts/oracle/classic-scripts.ts`](../../../../../../../scripts/oracle/classic-scripts.ts)); its answers are in [answers/](answers/), paths and names only. The product's reader, drawing by the rule, agreed with it on every name of every corpus: no name the oracle had and the reader lacked, none the other way.
- "Both scripts named by one page's `src`" ([coloaded.mts](coloaded.mts)): a rough upper bound, by file name alone, no master page or layout followed.
- The oracle and the reader share only the parser. The oracle asks the compiler's checker which names reach the global scope; the reader walks scopes of its own (parameters, hoisted `var`, `catch`, blocks, loop heads, named function expressions, `with`).

**What real folders hold.** Most classic scripts declare nothing at their own level: libraries wrap themselves (856 of BlogEngine's 884, 579 of DNN's 622). A minified library that does declare globals keeps their real names, since a minifier never renames what other scripts call: FCKeditor's `fckeditorcode_ie.js` offers 216 (Appleseed) and 170 (Subtext), Microsoft Ajax's `MicrosoftAjax.js` 242 in each of DNN's three copies. These are true symbols; the owner's rule of folding unconnected symbols by default keeps such a card from being a wall, and with no use drawn every global is unconnected today. So no file is left out for being minified or vendored.

**The cards, as the reader now writes them.** BlogEngine: `admin/app/common.js` offers `spinOn`, `spinOff`, `loading`, `loaded`, `rowSpinOff`, `selectedOption`, `findInArray`, `webRoot`, `processChecked`, `getFromQueryString`, `bindCommon`, in the order written; `setup/upgrade/Updater.js` 14, `Account/account.js` 9, `admin/app/editor/editor-helpers.js` 9. DNN: the Microsoft Ajax copies 242 each and `MicrosoftAjaxWebForms.js` 71 each, `SimpleMDE/simplemde.js` 35, `js/Debug/dnncore.js` 32; 579 of 622 classic scripts offer nothing. BlogEngine's hand reading in the standing run is unchanged: its two expected and missing lines are a route call and a prefixed table, not scripts.

## The rule's lines, read by an independent reviewer

A subagent of the builder's tier was given the code and the rule's sentence and none of the builder's conclusions, told to draw a false line in made code and to find one in real code. It read every one of the 106 lines in the source, confirming most against the server code or page that loads the scripts (BlogEngine's `BlogEngineConfig.cs` bundles, Journal's `View.ascx.cs`, the FCKeditor dialogs, the WebForms framework's own scripts).

| Corpus | Lines | True | False | Arguable |
| --- | ---: | ---: | ---: | ---: |
| bugnet | 7 | 7 | 0 | 0 |
| subtext | 7 | 6 | 1 | 0 |
| blogengine | 39 | 38 | 0 | 1 |
| news-articles | 1 | 1 | 0 | 0 |
| appleseed | 22 | 21 | 1 | 0 |
| websitepanel-trunk | 3 | 3 | 0 | 0 |
| mojoportal | 22 | 21 | 1 | 0 |
| dnn-platform | 5 | 4 | 1 | 0 |
| eshop-modernizing | 0 | | | |

The false and the arguable:

1. subtext, `…/FCKeditor/editor/js/fckeditorcode_ie.js` → `…/fckeditorcode_gecko.js`, `GECKO_BOGUS` (used lines 34, 36, 42; declared only in the Gecko build, line 23). `editor/fckeditor.html` lines 44–46 load one build or the other by the browser: **alternative builds**, never on one page.
2. appleseed, `…/CrystalReportWebFormViewer3/js/calendar_param.js` → `…/Evolutility/PixEvo/JS/EvolDate.js`, `day`: Crystal's calendar writes an undeclared `day` (line 153) and reads it back (161–162), its own global; `EvolDate.js` line 266 declares an unrelated array. **A script's own undeclared global**, matched to a namesake in another component.
3. mojoportal, `Web/ClientScript/edit_area082/edit_area_full.js` → `edit_area_loader.js`, `EditAreaLoader`: the full build assigns its own undeclared global (line 36); the loader is the uncompressed alternative, and `Web/Controls/CodeEditor.cs` line 317 loads only the full build. **Both causes at once.**
4. dnn-platform, `…/SimpleMDE/simplemde.js` → `…/DNNConnect.CKE/Browser/js/jquery.ImageSlider.js`, `ratio`: SimpleMDE writes an undeclared `ratio` (lines 955, 968); the CKEditor provider's file browser declares its own. **A script's own undeclared global.**
5. Arguable, blogengine, `lib/syntaxhighlighter_3.0.83/src/shLegacy.js` → `BlogEngine/BlogEngine.NET/Scripts/syntaxhighlighter/scripts/XRegExp.js`, `XRegExp`: the right library, but a separate vendored copy whose test pages load `/sh/scripts/XRegExp.js` from a server; no page loads this pair. The only line of the 106 whose two scripts lie under different project folders ([lines.mts](lines.mts) `--cross`).

**Made code.** The reviewer drew false lines by fifteen made cases, in kinds:

- **Read as code what a browser reads as a comment:** Annex B's HTML-like comments, `<!--` anywhere and `-->` at a line's start, which the TypeScript parser does not know. Appleseed's `aspnet_client/Appleseed_scripts/autoResizeModule.js` opens with `<!--` and its function at line 9 is swallowed into an expression (no false line there, but the same mis-read). Not mended.
- **A scope the walker gets wrong:** a `var` nested inside a class's `static` block. Not mended.
- **A module read as a script:** a top-level `await`; `module["exports"] = …`; `Object.assign(module.exports, …)`. **Mended**, each a case in `classicScripts.test.ts`, since each would offer a Node module's functions as page globals: a false symbol, not only a false line.
- **A second declarer the reader does not count**, so that the first looks unique: a `var` inside a guard (`if`, `try`, `for (var key in …)`), a function declared in a block (Annex B), a library ending in a UMD tail (read as CommonJS), **a page's inline `<script>`**, a script's undeclared global (`Utils = {…}`). The inline script is the commonest real shape in Web Forms and the owner's pages, and it lives in markup no `.js` reading sees.

Not broken: JSDoc type positions, object-literal accessors and computed keys, class fields and private names, labels, destructured `catch`, named class expressions, template literals and regular expressions, JSX, defaults, `new.target`, optional chaining.

**Why mending stopped.** The rule's one guarantee is that the declarer it finds is the only one. Review broke it by at least five different means in one round, and two of them, a page's inline script and alternative builds chosen at run time, cannot be seen from the `.js` files at all. The guide's rule ("when independent review breaks one guarantee twice by different means, stop mending and measure the simplest design that does not need it") applies, so the drawing was taken out of the product, the measured implementation kept as a comparison (below), and the simplest such design measured: drawn only where one page's `<script src>` loads both, which keeps at most 12 of the 106 here.

## Near misses, counted by the oracle (places, not lines)

| Corpus | A name two or more other scripts declare | A global named as `window.X` and the like | A name the browser gives, declared again by a script |
| --- | ---: | ---: | ---: |
| blogengine | 251 | 15 | 20 |
| dnn-platform | 3,702 | 204 | 0 |
| mojoportal | 269 | 135 | 76 |
| appleseed | 3,550 | 248 | 57 |
| subtext | 592 | 35 | 3 |
| bugnet | 8 | 21 | 0 |
| eshop-modernizing | 244 | 38 | 0 |

Most of the first column is copies: eShop holds its whole Web Forms app twice (Legacy and Modernized), DNN and Appleseed hold the Microsoft Ajax scripts three times, so every use inside them has two or three declarers. No rule was built for any of these. A call through an object or a wrapper (`dataService.getItems`, `$http`) names no global and is not counted here.

## Forks for the owner

1. **Draw uses between scripts by the measured rule, as is.** 101 of 106 true on these nine repositories; on the owner's own vanilla code, the false kinds would be a page's inline script declaring a name another unrelated `.js` declares, and a script's undeclared global. The implementation is kept, reviewed and oracle-graded, on the branch `scripts-classic-uses-comparison` (`7009d477e`, one commit on top of the symbols), not merged.
2. **The same, with two mends the review's real false lines point to:** a script that assigns a name it never declares counts as declaring it (removes 3 of the 4 false lines: `day`, `ratio`, `EditAreaLoader`), and scripts under different project folders are not joined (removes the arguable one). The alternative builds and the inline scripts remain; this is mending after a broken guarantee, which the guide advises against.
3. **Drawn only where one page loads both** (the rule needing no guarantee): a sentence a colleague can be told ("put both `<script src>` tags on the page"), and true by construction, but it draws almost nothing on code that loads its scripts by bundles or ScriptManager, and needs master pages and layouts followed to be worth anything.
4. **Symbols only** (what is merged): every script's globals on its card, folded until something connects to them; no line between scripts.

Root's recommendation is not the builder's to give; the builder's reading: (1) or (2) is what makes the owner's page-to-script step visible on their code, and the false lines it risks are of kinds a person could be told in one sentence each ("a name an inline script also declares", "a variable a script sets without `var`").

## Instruments

- [`scripts/oracle/classic-scripts.ts`](../../../../../../../scripts/oracle/classic-scripts.ts): the oracle and the comparison (`npx tsx --tsconfig ./tsconfig.base.json scripts/oracle/classic-scripts.ts <folder> --detail`).
- [cards.mts](cards.mts): what the product offers, file by file.
- [lines.mts](lines.mts): the oracle's lines with their project folders, and a seeded sample to read.
- [coloaded.mts](coloaded.mts): the upper bound of a "loaded together" rule.
- [answers/](answers/): the oracle's lines per corpus.
