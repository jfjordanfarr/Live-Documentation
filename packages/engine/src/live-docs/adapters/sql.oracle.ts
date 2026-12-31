/**
 * Oracle's packages and object types: what a script creates of them, and which it uses.
 *
 * A package stands in two scripts, what it offers (`create package`) and how it does it (`create package body`), and so does
 * a type with methods. Whoever uses one names it bare, `ut_utils.debug_log(…)` or `ut_run(…)`, with no verb before it by which
 * T-SQL would say what is named. So a script is led to every package and type of the scan whose name stands in its code: to the
 * script that says what it offers, and to the one that does it. A body is led to what it is the body of.
 */
import { SQL_SCRIPT_EXTENSIONS } from "../../config/liveDocumentationConfig";
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText, throwIfMachineFailure } from "../../tooling/sourceText";
import type { DependencyEntry, PublicSymbolEntry } from "../core";
import { isSymbol, isWord, readName, sqlTokens, type SqlToken } from "../sqlTokens";
import type { WorkspaceFileIndex } from "./index";

/** One package or type a script creates. */
interface Created { name: string; line: number; what: "package" | "type"; body: boolean; /** What a package offers: its procedures and functions. */ offers: { name: string; line: number }[] }
interface OracleScript { creates: Created[]; /** Every word of its code, in small letters. */ words: ReadonlySet<string> }
const NOTHING: OracleScript = { creates: [], words: new Set() };

/** What an Oracle script creates and names; nothing for a script that no Oracle tool wrote. */
export function readOracle(text: string): OracleScript {
  const tokens = sqlTokens(text), creates: Created[] = [], words = new Set<string>();
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]; if (token.kind === "word" || token.kind === "name") words.add(token.value.toLowerCase());
    if (!isWord(token, "CREATE")) continue;
    let at = i + 1; if (isWord(tokens[at], "OR") && isWord(tokens[at + 1], "REPLACE")) at += 2;
    while (isWord(tokens[at], "EDITIONABLE", "NONEDITIONABLE")) at += 1;
    if (!isWord(tokens[at], "PACKAGE", "TYPE")) continue;
    const what = isWord(tokens[at], "PACKAGE") ? "package" : "type", body = isWord(tokens[at + 1], "BODY"), named = readName(tokens, body ? at + 2 : at + 1); if (!named) continue;
    creates.push({ name: named.parts.at(-1)!, line: token.line, what, body, offers: what === "package" && !body ? offered(tokens, named.end) : [] });
  }
  return { creates, words };
}

/** The procedures and functions a package's specification lists, up to where it ends. */
function offered(tokens: readonly SqlToken[], start: number): { name: string; line: number }[] {
  const found: { name: string; line: number }[] = [];
  for (let at = start; at < tokens.length; at += 1) {
    if (isWord(tokens[at], "END") && (isSymbol(tokens[at + 1], ";") || isSymbol(tokens[at + 2], ";"))) break;
    if (!isWord(tokens[at], "PROCEDURE", "FUNCTION")) continue;
    const named = readName(tokens as SqlToken[], at + 1); if (named?.parts.length === 1 && !found.some(({ name }) => name === named.parts[0])) found.push({ name: named.parts[0], line: tokens[at].line });
  }
  return found;
}

/** The scan's Oracle packages and types, by name: the scripts that say what each offers, and those that hold its body. */
interface Oracle { scripts: ReadonlyMap<string, OracleScript>; made: ReadonlyMap<string, { said: string[]; done: string[]; name: string }> }
const runs = new WeakMap<WorkspaceFileIndex, Promise<Oracle>>();

function oracleOf(workspaceRoot: string, files: WorkspaceFileIndex): Promise<Oracle> {
  let pending = runs.get(files);
  if (!pending) {
    pending = (async () => {
      const scripts = new Map<string, OracleScript>(), made = new Map<string, { said: string[]; done: string[]; name: string }>();
      for (const file of [...files].filter((one) => SQL_SCRIPT_EXTENSIONS.includes(path.extname(one).toLowerCase())).sort(compareText)) {
        let text: string; try { text = await readSourceText(path.join(workspaceRoot, file), files); } catch (error) { throwIfMachineFailure(error); continue; }
        scripts.set(file, ofOracle(text) ? readOracle(text) : NOTHING);
        for (const { name, body } of scripts.get(file)!.creates) { const key = name.toLowerCase(), one = made.get(key) ?? { said: [], done: [], name }; made.set(key, one); const into = body ? one.done : one.said; if (!into.includes(file)) into.push(file); if (!body) one.name = name; }
      }
      return { scripts, made };
    })();
    runs.set(files, pending);
  }
  return pending;
}
/** Words by which a script is known for Oracle's: a package, a type's body, or `create or replace` with the block that `/` ends. */
const ofOracle = (text: string): boolean => /\bpackage\s+(?:body\s+)?[\w$#".]+|\btype\s+body\b|\bcreate\s+or\s+replace\b[\s\S]*^\/\s*$|\bvarchar2\b/imu.test(text);

/** What the packages and types of the scan add to a script: its own as symbols, and lines to those it names. */
export async function oracleFacts(absolutePath: string, workspaceRoot: string, files: WorkspaceFileIndex | undefined): Promise<{ symbols: PublicSymbolEntry[]; dependencies: DependencyEntry[]; names: ReadonlySet<string> } | undefined> {
  if (!files) return undefined;
  const { scripts, made } = await oracleOf(workspaceRoot, files), file = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath)), script = scripts.get(file);
  if (!script || script === NOTHING || made.size === 0) return undefined;
  const own = new Set(script.creates.map(({ name, body }) => `${name.toLowerCase()}|${body}`)), links = new Map<string, Set<string>>();
  for (const [key, { said, done, name }] of made) {
    if (!script.words.has(key)) continue;
    // Several scripts that each create the whole of it say nothing of which one is meant.
    if (own.has(`${key}|false`)) continue;
    const to = own.has(`${key}|true`) ? said : [...said, ...done];
    if (said.length > 1 || done.length > 1) continue;
    for (const one of to) if (one !== file) { const symbols = links.get(one) ?? new Set<string>(); links.set(one, symbols); symbols.add(name); }
  }
  const symbols = script.creates.filter(({ what }) => what === "package").flatMap(({ name, line, offers }): PublicSymbolEntry[] => [
    { name, kind: "module", location: { line, character: 1 }, parts: offers.map((one) => ({ name: one.name, role: "does" as const, symbol: { name: one.name, line: one.line } })) },
    ...offers.map((one): PublicSymbolEntry => ({ name: one.name, kind: "method", owner: name, qualifiedName: `${name}.${one.name}`, location: { line: one.line, character: 1 } }))
  ]);
  const dependencies = [...links].sort(([left], [right]) => compareText(left, right)).map(([to, names]): DependencyEntry => ({ specifier: to, resolvedPath: to, symbols: [...names].sort(compareText), kind: "import" }));
  return { symbols, dependencies, names: new Set(made.keys()) };
}
