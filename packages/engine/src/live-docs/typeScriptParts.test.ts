/**
 * What a TypeScript symbol is said to be made of. The checker's own word on the same question, over this repository's
 * whole source, is in `tests/integration/live-docs/parts.oracle.test.ts`; here are the shapes one by one.
 */
import ts from "typescript";
import { describe, expect, it } from "vitest";

import { collectExportedSymbols } from "./core";
import type { SymbolPart } from "./coreTypes";

/** A part as one line, with its own parts indented under it. */
function lines(parts: readonly SymbolPart[] | undefined, indent = ""): string[] {
  return (parts ?? []).flatMap((part) => [
    `${indent}${part.role ? `${part.role} ` : ""}${part.name}${part.optional ? "?" : ""}${part.type === undefined ? "" : `: ${part.type}`}${part.many ? " many" : ""}${part.references ? ` -> ${part.references.map((reference) => reference.name).join(" ")}` : ""}${part.summary ? ` "${part.summary}"` : ""}`,
    ...lines(part.parts, `${indent}  `)
  ]);
}

function partsOf(source: string, name?: string): string[] {
  const symbols = collectExportedSymbols(ts.createSourceFile("/w/a.ts", source, ts.ScriptTarget.Latest, true));
  return lines((name ? symbols.find((symbol) => symbol.name === name) : symbols[0])?.parts);
}

describe("what a TypeScript symbol is made of", () => {
  it("lists an interface's fields in the order written, with their types, their author's words, and what may be left out", () => {
    expect(partsOf(`export interface Order {
      /** The order's number,
       *  as printed.
       *
       *  Never shown again. */
      id: string;
      total?: number | null;
      lines: readonly Line[];
      byCode: Map<string, Line>;
      ship(to: Address, by?: Date): Promise<Receipt>;
      readonly [key: string]: unknown;
    }`)).toEqual([
      "id: string \"The order's number, as printed.\"",
      "total?: number",
      "lines: Line[] many -> Line",
      "byCode: Map<string,Line> many -> Line",
      "does ship",
      "  takes to: Address -> Address",
      "  takes by?: Date",
      "  gives : Promise<Receipt> -> Receipt",
      "[key]: unknown many"
    ]);
  });

  it("lists what a user of a class can name: no private member, a constructor's fields, an accessor once, an overload by its signatures", () => {
    expect(partsOf(`export class Ledger {
      private secret = 1; #hidden = 2; protected kept = 3;
      static readonly empty = new Ledger("");
      count = 0;
      entries = new Map<string, Entry>();
      constructor(readonly path: string, private log: Log, plain: number) {}
      get size(): number { return 1; } set size(to: number) {}
      add(entry: Entry): void;
      add(entry: Entry, at: number): void;
      add(entry: Entry, at?: number): void { }
    }`)).toEqual([
      "empty: Ledger -> Ledger",
      "count: number",
      "entries: Map<string,Entry> many -> Entry",
      "path: string",
      "size: number",
      "does add",
      "  takes entry: Entry -> Entry",
      "does add",
      "  takes entry: Entry -> Entry",
      "  takes at: number"
    ]);
  });

  it("names the choices of a union of words and of an enumeration, and keeps no other text of the source", () => {
    expect(partsOf(`export type State = "paid" | "refused" | -1 | true | Pending | undefined;`)).toEqual(["choice paid", "choice refused", "choice -1", "choice true", "choice : Pending -> Pending"]);
    expect(partsOf(`export enum Colour {\n/** Stop. */\nRed = "#f00", Green = 3 }`)).toEqual(["choice Red \"Stop.\"", "choice Green"]);
    const secret = partsOf(`export const SETTINGS = { key: "hunter2", port: 8080, hosts: ["a.example"], nested: { on: true }, make: (n: number) => n, ...DEFAULTS } as const;`);
    expect(secret).toEqual(["key: string", "port: number", "hosts: string[] many", "nested: {}", "  on: boolean", "does make", "  takes n: number", "...DEFAULTS"]);
    expect(secret.join("\n")).not.toMatch(/hunter2|8080|example/u);
  });

  it("opens a type written on the spot, and follows a list, a promise and a wrapper to what they hold", () => {
    expect(partsOf(`export type Reply = { ok: boolean; rows: { id: string; tags?: string[] }[]; at: Readonly<Partial<Place>> } & Base;`)).toEqual([
      "ok: boolean",
      "rows: {}[] many",
      "  id: string",
      "  tags?: string[] many",
      "at: Readonly<Partial<Place>> -> Place",
      ": Base -> Base"
    ]);
    expect(partsOf(`export type Pair = [from: Point, to?: Point];`)).toEqual(["from: Point -> Point", "to?: Point -> Point"]);
  });

  it("says what a function takes and gives, with the author's words on each, and nothing where it gives nothing", () => {
    expect(partsOf(`/**
     * Sends it.
     * @param options - How to send it.
     * @returns The receipt.
     */
    export function send({ to, cc }: Mail, options: { retry?: number } = {}, ...rest: string[]): Receipt { return null!; }`)).toEqual([
      "takes { to, cc }: Mail -> Mail",
      "takes options?: {} \"How to send it.\"",
      "  retry?: number",
      "takes rest: string[] many",
      "gives : Receipt -> Receipt \"The receipt.\""
    ]);
    expect(partsOf(`export async function log(line: string): Promise<void> {}`)).toEqual(["takes line: string"]);
    expect(partsOf(`export const twice = (n: number): number => n * 2;`)).toEqual(["takes n: number", "gives : number"]);
  });

  it("takes a file's own type under a collection's name for that type", () => {
    expect(partsOf(`interface Set<T> { only: T } export interface Holder { one: Set<string>; }`, "Holder")).toEqual(["one: Set<string> -> Set"]);
  });

  it("gives a list of objects the keys any of them has", () => {
    expect(partsOf(`export const ROWS = [{ id: 1, name: "a" }, { id: 2 }];`)).toEqual([": {}[] many", "  id: number", "  name?: string"]);
  });
});
