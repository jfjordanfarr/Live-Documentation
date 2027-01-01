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
interface Created { name: string; line: number; what: "package" | "type"; body: boolean; /** What a package offers: its procedures and functions. */ offers: { name: string; line: number }[]; /** The type a type is made under, whose attributes and methods are its own too. */ above?: string }
interface OracleScript { creates: Created[]; /** What it gives a name to for itself: its variables and parameters, its types' attributes, what a loop runs through. */ own: ReadonlySet<string>; /** Every word of its code, in small letters. */ words: ReadonlySet<string> }
const NOTHING: OracleScript = { creates: [], own: new Set(), words: new Set() };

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
    creates.push({ name: named.parts.at(-1)!, line: token.line, what, body, offers: what === "package" && !body ? offered(tokens, named.end) : [], ...(what === "type" && isWord(tokens[named.end], "UNDER") && readName(tokens, named.end + 1) ? { above: readName(tokens, named.end + 1)!.parts.at(-1)! } : {}) });
  }
  return { creates, own: ownNames(tokens), words };
}

/** Words that stand where a declaration's name could, and name nothing. */
const NO_NAME: ReadonlySet<string> = new Set("AND AS AUTHID BEGIN BULK BY CASE CLOSE COMMIT CONSTRUCTOR CONTINUE CREATE CURSOR DECLARE DELETE ELSE ELSIF END EXCEPTION EXECUTE EXIT FETCH FINAL FOR FORALL FROM FUNCTION GOTO GRANT IF IN INSERT INSTANTIABLE INTO IS LOCK LOOP MAP MEMBER MERGE NOT NULL OPEN OR ORDER OVERRIDING PACKAGE PIPE PRAGMA PROCEDURE RAISE RETURN ROLLBACK SAVEPOINT SELECT SELF SET STATIC SUBTYPE THEN TYPE UNION UPDATE USING VALUES WHEN WHERE WHILE WITH".split(" "));
/**
 * What a PL/SQL script gives a name to for itself. Where `name.thing(…)` begins with one of them it is a method or an element of
 * the script's own variable, and nothing of the database. A declaration is a name and its type, after `is`, `as`, `declare`
 * or a `;`; a parameter or an attribute is the same in the parentheses after what it belongs to.
 */
function ownNames(tokens: readonly SqlToken[]): ReadonlySet<string> {
  const own = new Set(["self", "out"]), isName = (token: SqlToken | undefined): token is SqlToken => token?.kind === "name" || token?.kind === "word" && !NO_NAME.has(token.value.toUpperCase());
  const typed = (at: number): boolean => { let type = at + 1; while (isWord(tokens[type], "CONSTANT", "IN", "OUT", "NOCOPY")) type += 1; if (!isName(tokens[type])) return false; const end = readName(tokens as SqlToken[], type)?.end ?? type + 1, next = tokens[end]; return [";", ":", "(", ")", ",", "%", "="].some((mark) => isSymbol(next, mark)) || isWord(next, "NOT", "DEFAULT", "WITH"); };
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (isWord(token, "FOR") && isName(tokens[i + 1]) && isWord(tokens[i + 2], "IN")) own.add(tokens[i + 1].value.toLowerCase());
    if (isWord(token, "CURSOR") && isName(tokens[i + 1])) own.add(tokens[i + 1].value.toLowerCase());
    const opens = isSymbol(token, "(") && (isWord(tokens[i - 1], "OBJECT") || isName(tokens[i - 1]) && isWord(tokens[i - 2], "PROCEDURE", "FUNCTION", "CURSOR", "UNDER") || isSymbol(tokens[i - 2], ".") && isWord(tokens[i - 4], "UNDER", "PROCEDURE", "FUNCTION"));
    if (opens) { let depth = 0; for (let at = i; at < tokens.length; at += 1) { if (isSymbol(tokens[at], "(")) depth += 1; else if (isSymbol(tokens[at], ")") && !(depth -= 1)) break; if (depth === 1 && (at === i || isSymbol(tokens[at], ",")) && isName(tokens[at + 1]) && typed(at + 1)) own.add(tokens[at + 1].value.toLowerCase()); } }
    if ((isWord(token, "IS", "AS", "DECLARE") || isSymbol(token, ";")) && isName(tokens[i + 1]) && typed(i + 1)) own.add(tokens[i + 1].value.toLowerCase());
  }
  return own;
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
export async function oracleFacts(absolutePath: string, workspaceRoot: string, files: WorkspaceFileIndex | undefined): Promise<{ symbols: PublicSymbolEntry[]; dependencies: DependencyEntry[]; names: ReadonlySet<string>; /** What the script, its other half and the types above it give a name to for themselves. */ own: ReadonlySet<string> } | undefined> {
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
  const names = new Set<string>(script.own), seen = new Set([file]), ahead = script.creates.flatMap(({ name, above }) => [name, ...(above ? [above] : [])]);
  for (const name of ahead) { const one = made.get(name.toLowerCase()); if (one) for (const other of [...one.said, ...one.done]) if (!seen.has(other)) { seen.add(other); const { own: theirs, creates } = scripts.get(other)!; for (const each of theirs) names.add(each); ahead.push(...creates.flatMap(({ above }) => above ? [above] : [])); } }
  return { symbols, dependencies, names: new Set(made.keys()), own: names };
}
