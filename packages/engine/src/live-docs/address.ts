/**
 * The one spelling of a thing a person can hold: a file, a folder, a row of a file, or a thing a World Map board
 * names. The same text is copied from a map, typed at the command line, written in a board and kept in a link, and
 * {@link resolveAddress} is the one place that says what an address means in a scan.
 *
 * ```text
 * Gateway/Controllers/PaymentsController.cs          a file
 * Gateway/Controllers/                               a folder; "." is the scanned folder itself
 * …/PaymentsController.cs#Post                       a row, by the name its author gave it
 * …/Orders.cs#Order.OrderId                          one of several rows named OrderId, by the type that holds it
 * …/PaymentsController.cs#Post(PaymentRequest)       one of several rows named Post, by its parameter types
 * internals:Gateway/Controllers/PaymentsController.cs   what the file does that none of its rows names
 * system:gateway   door:gateway.POST api/payments   region:…   token:…   crossing:…     as a board names them
 * ```
 *
 * A row's name is compared with its case. Rows of one file that share a name add, in this fixed order, each of the
 * following that is not the same for all of them, until the row stands alone: its kind (`#Post~method`), the type
 * that holds it (`#Order.OrderId`), the opening it serves (`#Post@POST api/payments`) and its reduced parameter list
 * (`#Get<T>(string)`). Rows still together have no address of their own: the bare name is the group, and a caller
 * offers the candidates and waits. No address holds a position, so adding an overload above a held one or reordering
 * two cannot make an address mean another row (the owner's contract for Wave 2, 2026-12-16; measured the same day on
 * 26 fresh scans: of 227,843 rows, 21,206 share a name, and all but 505 have an address here. The adapters'
 * specification says what the 505 are).
 *
 * The text escapes `%` as `%25`, `'` as `%27` and, in a path, `#` as `%23`, so that an address survives single quotes
 * in bash and in Windows PowerShell 5.1; control and direction-override characters are written as the `%XX` of their
 * UTF-8 bytes and refused raw. A path that begins with one of our six words and a colon writes that colon as `%3A`.
 * Nothing here reads a file's contents or builds anything from them.
 *
 * @module address
 */
import type { GraphSymbol } from "@live-documentation/stored-form";

import { symbolName } from "./document";

// ============================================================================
// The type
// ============================================================================

/** The things a World Map board names, each by the board's own spelling after the word and its colon. */
export const BOARD_KINDS = ["system", "door", "region", "token", "crossing"] as const;

/** One kind of thing a World Map board names. */
export type BoardKind = typeof BOARD_KINDS[number];

/**
 * A thing a person can hold. A file's address means the whole file. A folder's `path` is empty for the scanned folder
 * itself. A row's `row` is the spelling after the `#`: a name, with whatever of kind, holder, opening and parameters
 * tells it from another row of that name. A file's internals are what it does that none of its rows names: where a
 * reference that starts at no row starts. Most do (measured on this repository on 2026-12-16: 11,641 of 12,742), so
 * it is a thing a person holds and reads, and it is neither a row nor the whole file.
 */
export type Address =
  | { kind: "file"; path: string }
  | { kind: "folder"; path: string }
  | { kind: "row"; path: string; row: string }
  | { kind: "internals"; path: string }
  | { kind: BoardKind; name: string };

/** The word a file's internals are addressed by: `internals:` and the file's path. */
export const INTERNALS_WORD = "internals";

/** An answer, or a refusal that says why in one line. */
export type Parsed<T> = { ok: true; value: T } | { ok: false; reason: string };

/** The longest address text taken: beyond it the text is refused before anything is made of it. */
export const MAX_ADDRESS_LENGTH = 4096;

/**
 * The characters an address never holds raw: the C0 and C1 controls, DEL, the line and paragraph separators, and the
 * twelve direction controls the stored form refuses in a path. Written, they are the `%XX` of their UTF-8 bytes.
 */
const NEVER_RAW = /[\p{Cc}\u2028\u2029\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
const NEVER_RAW_EACH = new RegExp(NEVER_RAW.source, "gu");

const BOARD_WORD = new RegExp(`^(${BOARD_KINDS.join("|")}):`, "u");
/** Every word of ours that can begin an address. A path that begins with one writes its colon as `%3A`. */
const OUR_WORD = new RegExp(`^(${[...BOARD_KINDS, INTERNALS_WORD].join("|")}):`, "u");

function refused<T>(reason: string): Parsed<T> {
  return { ok: false, reason };
}

/** The `%XX` of each UTF-8 byte of a character. */
function percent(character: string): string {
  return Array.from(new TextEncoder().encode(character), (byte) => `%${byte.toString(16).toUpperCase().padStart(2, "0")}`).join("");
}

/**
 * Writes one part of an address. Always escaped: `%`, `'`, the characters never written raw, and a `>` that follows a
 * `-`, so that no address holds the arrow a reference is written with. `#` is escaped in a path only, where the first
 * `#` of the text must be the one that begins the row.
 */
function escapePart(text: string, inPath: boolean): string {
  let out = text.replace(/%/gu, "%25").replace(/'/gu, "%27").replace(/->/gu, "-%3E").replace(NEVER_RAW_EACH, percent);
  if (inPath) {
    out = out.replace(/#/gu, "%23");
    // A path that begins with one of our words would read as a thing of the board or a file's internals: its colon is escaped.
    if (OUR_WORD.test(out)) out = out.replace(":", "%3A");
  }
  return out;
}

/**
 * Reads the `%XX` escapes of a part of an address back; a `%` that begins no escape, or escapes that are not UTF-8,
 * is refused. Exported for the command line, which takes a typed path by its own conveniences (another case, a
 * backslash) before it reads the rest as an address.
 */
export function unescapePart(text: string): Parsed<string> {
  if (!text.includes("%")) return { ok: true, value: text };
  const bytes: number[] = [];
  const encoder = new TextEncoder();
  for (let at = 0; at < text.length;) {
    if (text[at] === "%") {
      const pair = text.slice(at + 1, at + 3);
      if (!/^[0-9A-Fa-f]{2}$/u.test(pair)) return refused(`a % that begins no escape (write a literal % as %25)`);
      bytes.push(Number.parseInt(pair, 16));
      at += 3;
    } else {
      const point = String.fromCodePoint(text.codePointAt(at)!);
      bytes.push(...encoder.encode(point));
      at += point.length;
    }
  }
  try {
    return { ok: true, value: new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bytes)) };
  } catch {
    return refused(`escapes that are not UTF-8`);
  }
}

/** Whether a path is one the stored form can hold: no empty, `.` or `..` segment, no backslash, not absolute. */
function isScanPath(path: string): boolean {
  return path !== "" && !path.startsWith("/") && !path.includes("\\") && path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");
}

/**
 * Reads an address from its text. Strict, and refused whole: a raw control or direction character, an over-long text,
 * a `%` that begins no escape, a path the stored form cannot hold, a folder with a row, or an empty name.
 */
export function parseAddress(text: string): Parsed<Address> {
  if (text.length > MAX_ADDRESS_LENGTH) return refused(`an address longer than ${MAX_ADDRESS_LENGTH} characters`);
  if (text === "") return refused(`an empty address`);
  if (NEVER_RAW.test(text)) return refused(`a control or direction character written raw (write it as the %XX of its UTF-8 bytes)`);
  const word = BOARD_WORD.exec(text);
  if (word) {
    const name = unescapePart(text.slice(word[0].length));
    if (!name.ok) return name;
    if (name.value === "") return refused(`${word[1]}: with no name after it`);
    return { ok: true, value: { kind: word[1] as BoardKind, name: name.value } };
  }
  if (text.startsWith(`${INTERNALS_WORD}:`)) {
    const written = text.slice(INTERNALS_WORD.length + 1);
    if (written.includes("#")) return refused(`a file's internals are not one of its rows (write a # in its path as %23)`);
    const file = unescapePart(written);
    if (!file.ok) return file;
    if (!isScanPath(file.value) || file.value.endsWith("/")) return refused(`${JSON.stringify(written)} is not a file inside a scanned folder`);
    return { ok: true, value: { kind: "internals", path: file.value } };
  }
  const hash = text.indexOf("#");
  const pathText = hash === -1 ? text : text.slice(0, hash);
  const path = unescapePart(pathText);
  if (!path.ok) return path;
  if (hash === -1 && (path.value === "." || path.value === "./")) return { ok: true, value: { kind: "folder", path: "" } };
  const folder = path.value.endsWith("/");
  const bare = folder ? path.value.slice(0, -1) : path.value;
  if (!isScanPath(bare)) return refused(`${JSON.stringify(pathText)} is not a path inside a scanned folder`);
  if (hash === -1) return { ok: true, value: folder ? { kind: "folder", path: bare } : { kind: "file", path: bare } };
  if (folder) return refused(`a folder has no rows`);
  const row = unescapePart(text.slice(hash + 1));
  if (!row.ok) return row;
  if (row.value === "") return refused(`a # with no row after it`);
  return { ok: true, value: { kind: "row", path: bare, row: row.value } };
}

/** Writes an address as its one text: what {@link parseAddress} reads back to the same address. */
export function formatAddress(address: Address): string {
  switch (address.kind) {
    case "file": return escapePart(address.path, true);
    case "folder": return address.path === "" ? "." : `${escapePart(address.path, true)}/`;
    case "row": return `${escapePart(address.path, true)}#${escapePart(address.row, false)}`;
    case "internals": return `${INTERNALS_WORD}:${escapePart(address.path, true)}`;
    default: return `${address.kind}:${escapePart(address.name, false)}`;
  }
}

// ============================================================================
// A reference
// ============================================================================

/**
 * A reference: two addresses and, where several join the same two, its kind (one of the graph's edge kinds) and the
 * name as written. Its text is `from -> to` or `from -> to -> kind label`. The arrow never occurs inside an address
 * ({@link formatAddress} escapes it), so a file named `How to build.md`, or one named `a -> b.md`, cannot be taken
 * for the join between two ends, as the words ` to ` and ` as ` could be.
 */
export interface Reference {
  from: Address;
  to: Address;
  kind?: string;
  label?: string;
}

const ARROW = " -> ";
const REFERENCE_KIND = /^[a-z][a-z-]*$/u;

/** Writes a reference as its one text. A label is written only with a kind. */
export function formatReference(reference: Reference): string {
  const ends = `${formatAddress(reference.from)}${ARROW}${formatAddress(reference.to)}`;
  if (reference.kind === undefined) return ends;
  if (!REFERENCE_KIND.test(reference.kind)) throw new Error(`cannot write the reference kind ${JSON.stringify(reference.kind)}`);
  return `${ends}${ARROW}${reference.kind}${reference.label ? ` ${escapePart(reference.label, false)}` : ""}`;
}

/** Reads a reference from its text; refused whole when either end is, or when the kind is no word. */
export function parseReference(text: string): Parsed<Reference> {
  if (text.length > 2 * MAX_ADDRESS_LENGTH + 256) return refused(`a reference longer than two addresses and a label`);
  if (NEVER_RAW.test(text)) return refused(`a control or direction character written raw`);
  const first = text.indexOf(ARROW);
  if (first === -1) return refused(`a reference is written "from -> to"`);
  const second = text.indexOf(ARROW, first + ARROW.length);
  const from = parseAddress(text.slice(0, first));
  if (!from.ok) return from;
  const to = parseAddress(second === -1 ? text.slice(first + ARROW.length) : text.slice(first + ARROW.length, second));
  if (!to.ok) return to;
  if (second === -1) return { ok: true, value: { from: from.value, to: to.value } };
  const how = text.slice(second + ARROW.length);
  const space = how.indexOf(" ");
  const kind = space === -1 ? how : how.slice(0, space);
  if (!REFERENCE_KIND.test(kind)) return refused(`${JSON.stringify(kind)} is not a kind of reference`);
  const label = space === -1 ? { ok: true as const, value: "" } : unescapePart(how.slice(space + 1));
  if (!label.ok) return label;
  return { ok: true, value: { from: from.value, to: to.value, kind, ...(label.value ? { label: label.value } : {}) } };
}

// ============================================================================
// Reduced parameters
// ============================================================================

/** The longest reduced parameter list kept. A longer one is not kept at all, and never told apart by a hash. */
export const MAX_REDUCED_PARAMETERS = 160;

/** The mark a reader writes for a parameter whose type it does not spell: one with no declared type, or a type the reduced form has no words for. */
export const UNSPELLED_TYPE = "_";

/**
 * What a reduced parameter list may hold: the letters, digits and marks of type names, and the punctuation of their
 * shape. No quote, no slash, no colon, no `=`, no `#`, no `@`: so no literal value, no module path, no default and no
 * attribute can pass, whatever a reader hands on. A dot stands only in the three dots of a variable tail (Java's
 * `String...`, C's `...`), checked apart ({@link QUALIFIED}).
 */
const REDUCED = /^[\p{ID_Continue}$<>,[\]()?*&|.{} ]*$/u;

/**
 * A dot that is not one of three. A qualified name (`com.acme.zzleftout.Canary`) spells a folder with other
 * separators, and no reader may hand one on: each keeps the last name alone. This holds the rule for every reader at
 * once (the security review's amendment of 2026-12-16).
 */
const QUALIFIED = /\./u;

/**
 * A row's reduced parameter list, or undefined where there is none to keep: the type parameters' names and, for a
 * thing that takes parameters, the type of each, with no parameter name and nothing else of the source. Each type is
 * given already reduced by its reader's rule: names and shape only (array, generic arguments, optional), the last
 * segment of a qualified name, a literal as its base type, an inline object as `{}`, and {@link UNSPELLED_TYPE} where
 * the reader spells none.
 *
 * It is the final guard for every reader (the security review of 2026-12-16, section 4): a list that holds anything
 * but names and shape, or is longer than {@link MAX_REDUCED_PARAMETERS}, gives undefined, so its row falls back to the
 * group of its name. It never shortens, and never hashes.
 *
 * @param types - Each parameter's reduced type, in order; undefined for a thing that takes no parameter list (a type).
 * @param typeParameters - The names of the thing's own type parameters, in order.
 */
export function reducedParameterList(types: readonly string[] | undefined, typeParameters: readonly string[] = []): string | undefined {
  if (types === undefined && typeParameters.length === 0) return undefined;
  const text = `${typeParameters.length > 0 ? `<${typeParameters.join(",")}>` : ""}${types === undefined ? "" : `(${types.join(",")})`}`;
  return isReducedParameterList(text) ? text : undefined;
}

/** Whether a text is a reduced parameter list this module would keep: names and shape only, within the length kept. */
export function isReducedParameterList(text: string): boolean {
  return text.length > 0 && text.length <= MAX_REDUCED_PARAMETERS && REDUCED.test(text) && !/[\u200c\u200d]/u.test(text)
    && !QUALIFIED.test(text.replace(/\.\.\./gu, ""));
}

// ============================================================================
// The rows of a file
// ============================================================================

/** A row as an address needs it: its heading and anchor, and the facts that can tell it from another of its name. */
export type AddressRow = Pick<GraphSymbol, "name" | "slug" | "kind" | "openings" | "owner" | "reducedParameters">;

/** What can tell a row from another of its name, in the order tried. */
const QUALIFIERS = ["kind", "owner", "opening", "parameters"] as const;
type Qualifier = typeof QUALIFIERS[number];

function qualifierOf(row: AddressRow, qualifier: Qualifier): string | undefined {
  switch (qualifier) {
    case "kind": return row.kind;
    case "owner": return row.owner;
    case "opening": return row.openings?.length ? row.openings.map((opening) => opening.name).sort().join(", ") : undefined;
    case "parameters": return row.reducedParameters;
  }
}

/**
 * A row's spelling with some of its qualifiers written: `Owner.Name~kind<T>(types)@opening`. A qualifier the row has
 * no value for is written as its empty form (a leading `.` for no holder, `<>` for no parameter list, a trailing `@`
 * for no opening), so that the bare name stays the whole group's and the one row without a value can still be told
 * from the others: `Store<>` beside `Store<T>`.
 */
function spell(row: AddressRow, written: ReadonlySet<Qualifier>): string {
  const owner = written.has("owner") ? `${row.owner ?? ""}.` : "";
  const kind = written.has("kind") ? `~${row.kind}` : "";
  const parameters = written.has("parameters") ? row.reducedParameters ?? "<>" : "";
  const opening = written.has("opening") ? `@${qualifierOf(row, "opening") ?? ""}` : "";
  return `${owner}${symbolName(row)}${kind}${parameters}${opening}`;
}

/** Every way of writing some of a row's qualifiers: sixteen spellings, the bare name among them. */
function spellings(row: AddressRow): string[] {
  const all: string[] = [];
  for (let mask = 0; mask < 1 << QUALIFIERS.length; mask++) {
    all.push(spell(row, new Set(QUALIFIERS.filter((_, bit) => mask & (1 << bit)))));
  }
  return all;
}

/** What a file's rows are called: each row's own spelling where it has one, and every spelling that names any row. */
export interface RowAddresses<R extends AddressRow = AddressRow> {
  /** The spelling that names this row and no other, or undefined for a row nothing separates from another of its name. */
  own: ReadonlyMap<R, string | undefined>;
  /** Every accepted spelling, with the rows it names: one row, or several where the spelling does not separate them. */
  named: ReadonlyMap<string, readonly R[]>;
}

/**
 * The addresses of a file's rows.
 *
 * A row's own spelling is found by narrowing: among the rows that share its name, each qualifier in turn is written
 * when those rows do not all have the same value for it, and the rows with another value fall away, until the row is
 * alone. A row that is never alone has no spelling of its own. A spelling is trusted only when no other row can be
 * written the same way, whatever qualifiers are written for it; where one can, the row writes more of its own.
 */
export function rowAddresses<R extends AddressRow>(rows: readonly R[]): RowAddresses<R> {
  const named = new Map<string, R[]>();
  const byName = new Map<string, R[]>();
  for (const row of rows) {
    byName.set(symbolName(row), [...(byName.get(symbolName(row)) ?? []), row]);
    for (const spelling of new Set(spellings(row))) named.set(spelling, [...(named.get(spelling) ?? []), row]);
  }
  const own = new Map<R, string | undefined>();
  for (const row of rows) {
    let together = byName.get(symbolName(row))!;
    const written = new Set<Qualifier>();
    for (const qualifier of QUALIFIERS) {
      if (together.length === 1) break;
      const value = qualifierOf(row, qualifier);
      if (together.every((other) => qualifierOf(other, qualifier) === value)) continue;
      written.add(qualifier);
      together = together.filter((other) => qualifierOf(other, qualifier) === value);
    }
    let spelling = together.length === 1 ? spell(row, written) : undefined;
    // A name may itself read as another row's qualified spelling (a row named `Order.Get` beside a `Get` that `Order`
    // holds). The row then writes more of its own qualifiers, in the same order, until no other row reads the same.
    for (const qualifier of QUALIFIERS) {
      if (spelling === undefined || named.get(spelling)?.length === 1) break;
      if (written.has(qualifier)) continue;
      written.add(qualifier);
      spelling = spell(row, written);
    }
    own.set(row, spelling !== undefined && named.get(spelling)?.length === 1 ? spelling : undefined);
  }
  return { own, named };
}

/** A file as an address needs it: its path and its rows. A scan's file is one; so is a file's rows at a past moment. */
export interface AddressFile<R extends AddressRow = GraphSymbol> {
  codePath: string;
  symbols: readonly R[];
}

const addressesOfFile = new WeakMap<object, RowAddresses>();

function addressesIn<R extends AddressRow>(file: Pick<AddressFile<R>, "symbols">): RowAddresses<R> {
  let made = addressesOfFile.get(file) as RowAddresses<R> | undefined;
  if (!made) {
    made = rowAddresses(file.symbols);
    addressesOfFile.set(file, made);
  }
  return made;
}

/** A row's address in its file, or undefined where the row has none of its own and only its group can be named. */
export function addressOfRow<R extends AddressRow>(file: AddressFile<R>, row: R): Address | undefined {
  const spelling = addressesIn(file).own.get(row);
  return spelling === undefined ? undefined : { kind: "row", path: file.codePath, row: spelling };
}

/** The rows of a file that have no address of their own, in the file's order: each can be named only with its group. */
export function rowsWithoutAddress<R extends AddressRow>(file: Pick<AddressFile<R>, "symbols">): R[] {
  const { own } = addressesIn(file);
  return file.symbols.filter((row) => own.get(row) === undefined);
}

// ============================================================================
// Resolving
// ============================================================================

/**
 * What an address is asked of: a scan's files, or a picture that knows only which files stood (a past moment). The
 * rows are a scan's own, or any rows that keep a name and a kind: a history's rows at a commit resolve by the same
 * function, at the precision they keep.
 */
export interface AddressGround<R extends AddressRow = GraphSymbol> {
  /** The scan's files by path. */
  files?: Readonly<Record<string, AddressFile<R>>>;
  /** The paths of a picture that keeps no rows; used when `files` is absent. */
  paths?: ReadonlySet<string>;
  /** The names a board gives, by kind, where there is a board. */
  board?: Partial<Record<BoardKind, ReadonlySet<string>>>;
}

/** One thing an address resolved to. A row carries its file and the address that names it alone, where it has one. */
export type AddressedThing<R extends AddressRow = GraphSymbol> =
  | { kind: "file"; path: string }
  | { kind: "folder"; path: string; files: string[] }
  | { kind: "row"; path: string; row: R; address?: Address }
  | { kind: "internals"; path: string }
  | { kind: BoardKind; name: string };

/**
 * What an address means in a scan. Four outcomes and no others: one thing; several candidates, among which a caller
 * offers a choice and waits; not in this scan; or not known at this precision, for a row or a file's internals asked
 * of a picture that kept only files. Never "the first".
 */
export type Resolution<R extends AddressRow = GraphSymbol> =
  | { outcome: "one"; thing: AddressedThing<R> }
  | { outcome: "several"; candidates: AddressedThing<R>[] }
  | { outcome: "not in this scan" }
  | { outcome: "not known at this precision"; path: string };

/**
 * Who is asking. A person typing may name a row by the heading or the anchor this scan gave it. A link may not: both
 * hold a position (`Post (method overload 2)`), and a link that kept one would open another row once an overload is
 * added above it, the fault an address exists to end (the security review of 2026-12-16).
 */
export type Asking = "typed" | "link";

const own = (table: object, key: string): boolean => Object.prototype.hasOwnProperty.call(table, key);

/**
 * Resolves an address against a scan.
 *
 * A row is found by any accepted spelling of {@link rowAddresses}; a spelling that names several rows gives them all
 * as candidates. For a person typing, a row's exact heading or anchor in this scan is taken too, as that scan's own
 * handle for the row: it names one row of this scan and promises nothing of another. A handle is asked only of a text
 * that spells no row, so that the address {@link addressOfRow} gives a row always comes back to that row alone,
 * whatever another row's heading or anchor happens to read. For a link no handle is taken ({@link Asking}), and every
 * comparison is exact, with its case.
 */
export function resolveAddress<R extends AddressRow = GraphSymbol>(ground: AddressGround<R>, address: Address, asking: Asking = "typed"): Resolution<R> {
  switch (address.kind) {
    case "file":
    case "row":
    case "internals": {
      const file = ground.files && own(ground.files, address.path) ? ground.files[address.path] : undefined;
      if (!file) {
        if (!ground.files && ground.paths?.has(address.path)) {
          return address.kind === "file" ? { outcome: "one", thing: { kind: "file", path: address.path } } : { outcome: "not known at this precision", path: address.path };
        }
        return { outcome: "not in this scan" };
      }
      if (address.kind === "file") return { outcome: "one", thing: { kind: "file", path: file.codePath } };
      if (address.kind === "internals") return { outcome: "one", thing: { kind: "internals", path: file.codePath } };
      const handled = asking === "typed" ? file.symbols.filter((row) => row.name === address.row || row.slug === address.row) : [];
      const rows = addressesIn(file).named.get(address.row) ?? handled;
      const things = rows.map((row): AddressedThing<R> => {
        const exact = addressOfRow(file, row);
        return { kind: "row", path: file.codePath, row, ...(exact ? { address: exact } : {}) };
      });
      if (things.length === 0) return { outcome: "not in this scan" };
      return things.length === 1 ? { outcome: "one", thing: things[0] } : { outcome: "several", candidates: things };
    }
    case "folder": {
      const prefix = address.path === "" ? "" : `${address.path}/`;
      const paths = ground.files ? Object.keys(ground.files) : [...(ground.paths ?? [])];
      const files = paths.filter((path) => path.startsWith(prefix)).sort();
      return files.length > 0 ? { outcome: "one", thing: { kind: "folder", path: address.path, files } } : { outcome: "not in this scan" };
    }
    default:
      return ground.board?.[address.kind]?.has(address.name) ? { outcome: "one", thing: { kind: address.kind, name: address.name } } : { outcome: "not in this scan" };
  }
}
