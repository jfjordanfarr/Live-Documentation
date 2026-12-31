/**
 * Which file a Ruby file means by a name such as `ActiveRecord::Base`.
 *
 * Ruby code seldom says which file it needs. It writes a constant, and the program loads the file by a convention, by an
 * `autoload`, or has loaded everything at its start. So requires alone leave most files of a Ruby project standing alone: in
 * Rails 2,988 of 3,552 did (2026-12-31). What a constant means follows from the text: Ruby looks it up in the classes and
 * modules it is written in, from the inside out, then in what the innermost of them inherits and mixes in, then at the top.
 *
 * A module that many files open (`module ActiveRecord`) belongs to the file named after it. Where no file is, and more than
 * one gives the name something of its own, none is drawn, and the name is counted.
 */
import type { SyntaxNode } from "./treeSitter";

/** A name as it is written, and the classes and modules it stands in, the innermost first. */
export interface Written { path: string; within: readonly string[]; /** What is asked of it: `Queue.build` asks for `build`. */ asks?: string }
/** What a file says in constants. */
export interface Constants {
  /** What it defines, by the whole name; `opens` where it only opens a module to put others into it. */
  defines: { name: string; opens?: true }[];
  /** What it names. */
  names: Written[];
  /** What a class or a module inherits and mixes in. */
  takes: { by: string; from: Written }[];
  /** What it loads by path when a constant is first asked for: `autoload :Base, "active_record/base"`. */
  loads: string[];
}

const last = (path: string): string => path.slice(path.lastIndexOf(":") + 1);

/** The constants of a file, read from its syntax tree. */
export function constantsOf(root: SyntaxNode): Constants {
  const found: Constants = { defines: [], names: [], takes: [], loads: [] }, seen = new Set<string>();
  const say = (path: string, within: readonly string[], asks?: string): Written => {
    const one: Written = { path, within, ...(asks === undefined ? {} : { asks }) }, key = `${within[0] ?? ""}|${path}|${asks ?? ""}`;
    if (!seen.has(key)) { seen.add(key); found.names.push(one); } return one;
  };
  const full = (path: string, within: readonly string[]): string => (path.startsWith("::") ? path.slice(2) : within.length > 0 ? `${within[0]}::${path}` : path);
  const visit = (node: SyntaxNode, within: readonly string[], inMethod: boolean): void => {
    switch (node.type) {
      case "class":
      case "module": {
        const path = pathOf(node.childForFieldName("name")), body = node.childForFieldName("body"), base = node.childForFieldName("superclass");
        if (path === undefined) break;
        const name = full(path, within);
        found.defines.push({ name, ...(node.type === "module" && opensOnly(body) ? { opens: true as const } : {}) });
        for (const child of base?.namedChildren ?? []) { const from = pathOf(child); if (from === undefined) visit(child, within, inMethod); else found.takes.push({ by: name, from: say(from, within) }); }
        if (body) visit(body, [name, ...within], false);
        return;
      }
      case "method":
      case "singleton_method":
        for (const child of node.namedChildren) visit(child, within, true);
        return;
      case "assignment": {
        const left = node.childForFieldName("left"), path = pathOf(left), right = node.childForFieldName("right");
        if (path === undefined) break;
        if (!inMethod) found.defines.push({ name: full(path, within) });
        if (right) visit(right, within, inMethod);
        return;
      }
      case "call": {
        const method = node.childForFieldName("method")?.text ?? "", receiver = node.childForFieldName("receiver"), given = node.childForFieldName("arguments")?.namedChildren ?? [];
        if (!receiver && /^(?:include|extend|prepend)$/u.test(method) && within.length > 0) for (const one of given) { const from = pathOf(one); if (from !== undefined) found.takes.push({ by: within[0], from: say(from, within) }); }
        if (!receiver && method === "autoload" && given[0]?.type === "simple_symbol") {
          say(given[0].text.slice(1), within); const file = given[1]?.type === "string" ? given[1].namedChildren.map((part) => part.text).join("") : ""; if (file) found.loads.push(file);
        }
        const path = receiver ? pathOf(receiver) : undefined;
        if (path !== undefined) { say(path, within, method); for (const child of node.namedChildren) if (!child.equals(receiver!)) visit(child, within, inMethod); return; }
        break;
      }
      case "constant":
      case "scope_resolution": {
        const path = pathOf(node);
        if (path !== undefined) { say(path, within); return; }
        break;
      }
      case "singleton_class":
        for (const child of node.namedChildren) visit(child, within, inMethod);
        return;
      default:
        break;
    }
    for (const child of node.namedChildren) visit(child, within, inMethod);
  };
  visit(root, [], false);
  return found;
}

/** A name made of constants alone, `A::B` or `::A`; undefined for anything else, as `record.class::LIMIT`. */
function pathOf(node: SyntaxNode | null): string | undefined {
  if (node?.type === "constant") return node.text;
  if (node?.type !== "scope_resolution") return undefined;
  const name = node.childForFieldName("name"), scope = node.childForFieldName("scope");
  if (name?.type !== "constant") return undefined;
  if (!scope) return `::${name.text}`;
  const outer = pathOf(scope); return outer === undefined ? undefined : `${outer}::${name.text}`;
}

/** Whether a module's body holds nothing of its own: only other classes and modules, and what loads them. */
function opensOnly(body: SyntaxNode | null): boolean {
  return (body?.namedChildren ?? []).every((child) => /^(?:class|module|comment)$/u.test(child.type) || (child.type === "call" && !child.childForFieldName("receiver") && /^(?:require|require_relative|private_constant)$/u.test(child.childForFieldName("method")?.text ?? "")));
}

/** Every constant of a scan, and the files that define it. */
export interface ConstantTable {
  files: ReadonlyMap<string, Constants>;
  /** By a whole name, the files that define it, each with whether it gives the name something of its own. */
  defined: ReadonlyMap<string, ReadonlyMap<string, boolean>>;
  takes: ReadonlyMap<string, readonly Written[]>;
  /** The files by their path beneath a `lib` folder. */
  beneathLib: ReadonlyMap<string, readonly string[]>;
  /** What was found once: the names a class goes back to, what a written name means, and where a whole one is at home. */
  known: { back: Map<string, readonly string[]>; meant: Map<string, string | undefined>; home: Map<string, readonly string[]> };
}

/** The constants of all files of a scan as one. */
export function constantTable(files: ReadonlyMap<string, Constants>, all: Iterable<string>): ConstantTable {
  const defined = new Map<string, Map<string, boolean>>(), takes = new Map<string, Written[]>(), beneathLib = new Map<string, string[]>();
  const add = <T>(map: Map<string, T[]>, key: string, one: T): void => { const known = map.get(key); if (known) known.push(one); else map.set(key, [one]); };
  for (const [file, said] of files) {
    for (const { name, opens } of said.defines) { const known = defined.get(name) ?? new Map<string, boolean>(); defined.set(name, known); known.set(file, known.get(file) === true || opens !== true); }
    for (const { by, from } of said.takes) if (!takes.get(by)?.some(({ path, within }) => path === from.path && within[0] === from.within[0])) add(takes, by, from);
  }
  for (const file of all) { const at = `/${file}`.lastIndexOf("/lib/"); if (at >= 0 && file.endsWith(".rb")) add(beneathLib, file.slice(at + 4, -3), file); }
  return { files, defined, takes, beneathLib, known: { back: new Map(), meant: new Map(), home: new Map() } };
}

/** The whole names a class or a module inherits from and mixes in, the nearest first; each looked up only where it is written and at the top. */
function backOf(name: string, table: ConstantTable): readonly string[] {
  const known = table.known.back.get(name); if (known) return known;
  const found: string[] = [], seen = new Set([name]);
  for (let next = [name]; next.length > 0 && found.length < 40;) {
    const further: string[] = [];
    for (const one of next) for (const written of table.takes.get(one) ?? []) { const of = lookedUp(written, table, () => []); if (of !== undefined && !seen.has(of)) { seen.add(of); found.push(of); further.push(of); } }
    next = further;
  }
  table.known.back.set(name, found); return found;
}

function lookedUp({ path, within }: Written, table: ConstantTable, back: (name: string) => readonly string[]): string | undefined {
  const parts = path.replace(/^::/u, "").split("::"), from = path.startsWith("::") ? [] : within, has = (name: string): boolean => table.defined.has(name);
  const inherited = (name: string, part: string): string | undefined => { const holder = back(name).find((one) => has(`${one}::${part}`)); return holder === undefined ? undefined : `${holder}::${part}`; };
  let at = from.map((outer) => `${outer}::${parts[0]}`).find(has) ?? (from.length > 0 ? inherited(from[0], parts[0]) : undefined) ?? (has(parts[0]) ? parts[0] : undefined);
  for (const part of parts.slice(1)) { if (at === undefined) return undefined; const next: string = `${at}::${part}`; at = has(next) ? next : inherited(at, part); }
  return at;
}

/** The whole name that a written one stands for, as Ruby looks it up; undefined where the scan defines none. */
export function meant(written: Written, table: ConstantTable): string | undefined {
  const key = `${written.within[0] ?? ""}|${written.within.length}|${written.path}`, { meant: known } = table.known;
  if (!known.has(key)) known.set(key, lookedUp(written, table, (name) => backOf(name, table)));
  return known.get(key);
}

const plain = (text: string): string => text.replace(/_/gu, "").toLowerCase();
const isTest = (file: string): boolean => /(?:^|\/)(?:test|spec|features)\//u.test(file);
/** The package a file belongs to: the folder above its `lib`, `app`, `test` or `spec`. */
const packageOf = (file: string): string => /^(.*?)(?:^|\/)(?:lib|app|test|spec|bin|exe|config|features|tasks)\//u.exec(file)?.[1] ?? "";

/** What Ruby brings along. A file may open `class String` to add a method, and who writes `String` does not mean that file. */
const OF_RUBY: ReadonlySet<string> = new Set(("ARGF ARGV Array BasicObject Benchmark BigDecimal Binding CGI CSV Class Comparable Complex DATA Data Date DateTime Delegator Digest Dir ENV ERB Encoding Enumerable Enumerator Errno Etc Exception FalseClass Fiber File FileUtils Float Forwardable GC Gem Hash IO IPAddr Integer JSON Kernel Logger Marshal MatchData Math Method Module Monitor Mutex Net NilClass Numeric Object ObjectSpace Observable OpenSSL OpenStruct OptionParser PP Pathname Proc Process Psych Queue Ractor Random Range Rational RbConfig Regexp SecureRandom Set Shellwords Signal SimpleDelegator Singleton Socket StandardError String StringIO StringScanner Struct Symbol Tempfile Thread Time Timeout TracePoint TrueClass URI UnboundMethod WEBrick Warning WeakRef YAML Zlib "
  + "ArgumentError EOFError FrozenError IOError IndexError Interrupt KeyError LoadError LocalJumpError NameError NoMemoryError NoMethodError NotImplementedError RangeError RegexpError RuntimeError ScriptError SecurityError StopIteration SyntaxError SystemCallError SystemExit ThreadError TypeError ZeroDivisionError").split(" "));

/** The one file a whole name belongs to, seen from a file; null where several could be meant, undefined where that file defines it itself or none does. */
export function homeOf(name: string, from: string, table: ConstantTable): string | null | undefined {
  const all = table.defined.get(name); if (!all || all.get(from) === true || OF_RUBY.has(name)) return undefined;
  const test = isTest(from), ofPackage = packageOf(from), key = `${test}|${ofPackage}|${name}`;
  let left = table.known.home.get(key);
  if (!left) {
    let some = [...all].map(([file, own]) => ({ file, own }));
    const only = (keep: (one: { file: string; own: boolean }) => boolean): boolean => { if (some.length > 1) { const kept = some.filter(keep); if (kept.length > 0) some = kept; } return some.length === 1; };
    // Tests define classes of their own under any name; code outside them never means those, and a test means its own package's.
    if (test) only(({ file }) => !isTest(file) || packageOf(file) === ofPackage); else only(({ file }) => !isTest(file));
    const named = `/${plain(name.split("::").join("/"))}.rb`, short = `/${plain(last(name))}.rb`, ends = (ending: string) => ({ file }: { file: string }): boolean => `/${plain(file)}`.endsWith(ending);
    if (!only(ends(named)) && !only(({ own }) => own) && !only(ends(short))) only(({ file }) => packageOf(file) === ofPackage);
    left = some.slice(0, 2).map(({ file }) => file); table.known.home.set(key, left);
  }
  return left.length === 1 ? (left[0] === from ? undefined : left[0]) : null;
}

/** Why a name leads nowhere that more than one file could answer. */
export const SEVERAL_OPEN = "names several Ruby files give something to, left unlinked";

/** The files a file's constants lead to, each with the names it is asked for, and the names that stay open. */
export function constantLinks(file: string, table: ConstantTable, methods: (file: string) => ReadonlySet<string>): { dependencies: Map<string, Set<string>>; open: string[] } {
  const dependencies = new Map<string, Set<string>>(), open = new Set<string>();
  for (const written of table.files.get(file)?.names ?? []) {
    const name = meant(written, table); if (name === undefined) continue;
    const home = homeOf(name, file, table); if (home === null) { open.add(name); continue; } if (home === undefined) continue;
    const symbols = dependencies.get(home) ?? new Set<string>(); dependencies.set(home, symbols); symbols.add(last(name));
    if (written.asks !== undefined && methods(home).has(`self.${written.asks}`)) symbols.add(`self.${written.asks}`);
  }
  return { dependencies, open: [...open].sort() };
}

/** The file that `require "active_record/base"` loads, where the scan holds it: beneath the `lib`, or beside the tests, of a folder above, or else beneath the one `lib` that has it. */
export function requiredFile(asked: string, from: string, table: ConstantTable, holds: (file: string) => boolean): string | undefined {
  const name = asked.replace(/\.rb$/u, "");
  for (let folder = from; folder.includes("/");) { folder = folder.slice(0, folder.lastIndexOf("/")); for (const beneath of ["", "lib/", "test/", "spec/"]) { const file = `${folder}/${beneath}${name}.rb`; if (file !== from && holds(file)) return file; } }
  for (const beneath of ["lib/", "test/", "spec/", ""]) if (`${beneath}${name}.rb` !== from && holds(`${beneath}${name}.rb`)) return `${beneath}${name}.rb`;
  const beneathLib = table.beneathLib.get(name) ?? []; return beneathLib.length === 1 && name.includes("/") ? beneathLib[0] : undefined;
}

