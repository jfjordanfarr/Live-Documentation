# classic-scripts

Current: a made site of a browser's classic scripts, the `.js` files a page loads with `<script src>` and no `type="module"`, which share the page's one global scope and name each other's functions and variables with no import. It holds the traps of scope a reader must not fall into when it draws a script's use of a name to the script that declares it. The reader offers each classic script's globals as its symbols; it draws none of the uses, which wait on the owner's choice of rule, and the test holds the rule's lines as its known misses. The rule was measured on 2026-12-04 ([the probe](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/classic-scripts/README.md)); `expected/oracle.json` is what `scripts/oracle/classic-scripts.ts` draws here from the TypeScript compiler's binder, and `classic-scripts-oracle.test.ts` holds the reader, the oracle and the hand reading to each other.

| Shape | Where | By the measured rule |
| --- | --- | --- |
| Functions, a class, `var`, `let`, `const` and a destructured `var` at a script's own level | `site/js/common.js` | its symbols |
| A call, a `new`, a read, a shorthand property and a default's value naming them | `site/js/page.js` | to `common.js`, by those names |
| A parameter, a hoisted `var`, a `catch` parameter, a block's `let`, a loop's `let`, a named function expression's own name, each shadowing a global | `site/js/page.js` | nothing |
| A name in a comment, a string, a property after a dot, an object literal's key | `site/js/page.js` | nothing |
| `window.formatDate(…)`: a global named as the global object's property | `site/js/page.js` | nothing; a near miss |
| A name inside a `with` statement's body, which may be its object's property | `site/js/page.js` (`greeting`) | nothing |
| A name two scripts declare | `site/js/log-console.js`, `site/js/log-silent.js` (`log`); `common.js` and `own-copy.js` (`formatDate`) | nothing |
| A script's use of a name it declares itself | `site/js/own-copy.js` (`formatDate`) | nothing |
| An ES module's export and its own function | `site/js/module.js` | nothing: not globals |
| CommonJS | `site/js/node-style.js` | nothing: not a global |
| A library inside its own wrapper, handing the page a name by assignment | `site/vendor/wrapped.js` | nothing: no declaration |
| A shim that declares a name the browser gives every script | `site/vendor/json2.js` (`JSON`) | its symbol; no use drawn to it |
| A name no script declares | `site/js/page.js` (`onlyHere`) | nothing |
