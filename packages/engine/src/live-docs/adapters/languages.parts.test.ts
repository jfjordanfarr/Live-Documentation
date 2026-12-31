/**
 * What Java, Go, Python, Rust, PowerShell, C, C++ and Ruby say their symbols are made of, each on one small shop
 * written the way that language writes one. C#, TypeScript, JSON and SQL have files of their own.
 */
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { SymbolPart } from "../coreTypes";
import { cAdapter } from "./c";
import { goAdapter } from "./go";
import type { LanguageAdapter } from "./index";
import { javaAdapter } from "./java";
import { powershellAdapter } from "./powershell";
import { pythonAdapter } from "./python";
import { rubyAdapter } from "./ruby";
import { rustAdapter } from "./rust";

let workspaceRoot: string;
beforeEach(async () => {
  workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "language-parts-"));
});
afterEach(async () => {
  await fs.rm(workspaceRoot, { recursive: true, force: true });
});

/** A part as one line: `=> name` for each type of the workspace it leads to, `#` where the part is a symbol too. */
function lines(parts: readonly SymbolPart[] | undefined, indent = ""): string[] {
  return (parts ?? []).flatMap((part) => {
    const leads = (part.references ?? []).map((reference) => (reference.binding?.kind === "import" ? `${reference.binding.specifier}:${reference.binding.exportedName}` : reference.name));
    return [
      `${indent}${part.role ? `${part.role} ` : ""}${part.name}${part.optional ? "?" : ""}${part.type === undefined ? "" : `: ${part.type}`}${part.many ? " many" : ""}${leads.length ? ` => ${leads.join(" ")}` : ""}${part.symbol ? " #" : ""}${part.summary ? ` "${part.summary}"` : ""}`,
      ...lines(part.parts, `${indent}  `)
    ];
  });
}

async function partsOf(adapter: LanguageAdapter, files: Record<string, string>): Promise<Record<string, string[]>> {
  for (const [name, source] of Object.entries(files)) {
    await fs.mkdir(path.dirname(path.join(workspaceRoot, name)), { recursive: true });
    await fs.writeFile(path.join(workspaceRoot, name), source);
  }
  const result = await adapter.analyze({ absolutePath: path.join(workspaceRoot, Object.keys(files)[0]), workspaceRoot, fileIndex: new Set(Object.keys(files)) });
  return Object.fromEntries((result?.symbols ?? []).filter((symbol) => symbol.parts?.length).map((symbol) => [`${symbol.kind} ${symbol.name}`, lines(symbol.parts)]));
}

describe("what a symbol is made of", () => {
  it("in Java", async () => {
    const parts = await partsOf(javaAdapter, {
      "src/shop/Order.java": `package shop;
import java.util.*;
/** What a customer asked for. */
public class Order {
  /** The things in it. */
  private List<Line> hidden;
  public final Map<String, Line> lines = new HashMap<>(), extra[] = null;
  protected Optional<Money> total;
  public State state = State.OPEN;
  public enum State { /** Not paid yet. */ OPEN, PAID }
  public record Line(String product, Money price) {}
  /** Adds one.
   * @param product what it is
   * @return the lines there are */
  public List<Line> add(String product, final int[] counts, Line... more) { return null; }
  public void clear() {}
}
`,
      "src/shop/Money.java": `package shop;
public interface Money { java.math.BigDecimal amount(); String CURRENCY = "secret"; }
`
    });
    expect(parts).toMatchInlineSnapshot(`
      {
        "class Order": [
          "lines: Map<String,Line> many => Map Line #",
          "extra: Map<String,Line>[] many => Map Line #",
          "total?: Money => Money #",
          "state: State => State #",
          "State #",
          "Line #",
          "does add # "Adds one."",
          "does clear #",
        ],
        "enum State": [
          "choice OPEN # "Not paid yet."",
          "choice PAID #",
        ],
        "method add": [
          "takes product: String "what it is"",
          "takes counts: int[] many",
          "takes more: Line... many => Line",
          "gives : List<Line> many => List Line "the lines there are"",
        ],
        "record Line": [
          "product: String #",
          "price: Money => Money #",
        ],
      }
    `);
    expect(JSON.stringify(parts)).not.toMatch(/secret/u);
  });

  it("in Go", async () => {
    const parts = await partsOf(goAdapter, {
      "go/shop/order.go": `package shop

// Order is what a customer asked for.
type Order struct {
	Base
	// ID is its number.
	ID    int \`json:"id,omitempty"\`
	Lines []*Line
	By    map[string][]Line
	At    struct{ City, Street string }
	hidden int
	Each  func(line Line) error
}
type Line struct { Product string; Price Money }
type Money float64
type Priced interface { Price(at string) (amount Money, err error) }
// Add puts a line in.
func (o *Order) Add(line Line, more ...Line) (int, error) { return 0, nil }
func New(id, count int) *Order { return nil }
var Default Order
const Limit = 5
`,
      "go/go.mod": `module example.com/shop
`,
      "go/shop/base.go": `package shop
type Base struct { Kind string }
`
    });
    expect(parts).toMatchInlineSnapshot(`
      {
        "function New": [
          "takes id: int",
          "takes count: int",
          "gives : *Order => Order",
        ],
        "interface Priced": [
          "does Price #",
        ],
        "method Add": [
          "takes line: Line => Line",
          "takes more: ...Line many => Line",
          "gives : int",
          "gives : error",
        ],
        "method Price": [
          "takes at: string",
          "gives amount: Money => Money",
          "gives err: error",
        ],
        "struct Line": [
          "Product: string #",
          "Price: Money => Money #",
        ],
        "struct Order": [
          "ID: int # "ID is its number."",
          "Lines: []*Line many => Line #",
          "By: map[string][]Line many => Line #",
          "At: {} #",
          "  City: string",
          "  Street: string",
          "Each: function #",
          "  takes line: Line => Line",
          "  gives : error",
          "does Add # "Add puts a line in."",
        ],
        "type Money": [
          ": float64",
        ],
        "variable Default": [
          ": Order => Order",
        ],
      }
    `);
    expect(JSON.stringify(parts)).not.toMatch(/secret/u);
  });

  it("in Python", async () => {
    const parts = await partsOf(pythonAdapter, {
      "src/shop/order.py": `from dataclasses import dataclass
from enum import Enum
from typing import Optional, Literal, Union
from .money import Money

class State(Enum):
    OPEN = "open-secret"
    PAID = 2

@dataclass
class Line:
    product: str
    price: "Money"
    note: Optional[str] = None

class Order(object):
    """What a customer asked for."""
    lines: list[Line]
    by: dict[str, Line] = {}
    state: State | None = None
    way: Literal["card", "cash"] = "card"
    either: Union[int, str]

    def __init__(self, number: int, currency="USD", *rest: str, **more):
        self.number = number

    @property
    def total(self) -> Money: ...

    def add(self, line: Line, count: int = 1) -> list[Line]:
        """Adds one.

        Args:
            line: the thing to add
        """

def make(at) -> None: ...
limit: int = 5
`,
      "src/shop/money.py": `class Money:
    amount: float
`
    });
    expect(parts).toMatchInlineSnapshot(`
      {
        "class Line": [
          "product: str #",
          "price: Money => Money #",
          "note?: str #",
        ],
        "class Order": [
          "takes number: int",
          "takes currency?",
          "takes rest: str many",
          "takes more many",
          "lines: list[Line] many => Line #",
          "by: dict[str,Line] many => Line #",
          "state?: State => State #",
          "way: str #",
          "  choice card",
          "  choice cash",
          "either: int|str #",
          "  choice : int",
          "  choice : str",
          "total: Money => Money #",
          "does add # "Adds one."",
        ],
        "class State": [
          "choice OPEN #",
          "choice PAID #",
        ],
        "function make": [
          "takes at",
        ],
        "method add": [
          "takes line: Line => Line "the thing to add"",
          "takes count?: int",
          "gives : list[Line] many => Line",
        ],
        "variable limit": [
          ": int",
        ],
      }
    `);
    expect(JSON.stringify(parts)).not.toMatch(/secret/u);
  });

  it("in Rust", async () => {
    const parts = await partsOf(rustAdapter, {
      "rs/src/lib.rs": `pub mod money;
use money::Money;
/// What a customer asked for.
pub struct Order<'a, T> { /// Its number.
  pub id: u32, pub lines: Option<Vec<Line>>, pub by: std::collections::HashMap<String, Line>, hidden: i32, pub pair: (i32, Money), pub t: Box<T>, pub name: &'a str, pub f: Box<dyn Fn(i32) -> i32> }
pub struct Line(pub Money, u8, pub String);
pub enum State { Open, Paid(Money), Sent { at: String, by: Line } }
pub trait Priced { fn price(&self, at: &str) -> Result<Money, String>; }
impl<'a, T> Order<'a, T> { /// Adds one.
  pub fn add(&mut self, line: Line, (a, b): (i32, i32)) -> &Line { todo!() } fn hid(&self) {} }
pub type Lines = Vec<Line>;
pub const LIMIT: usize = 5;
pub fn go() {}
`,
      "rs/Cargo.toml": `[package]
name = "shop"
version = "0.1.0"
`,
      "rs/src/money.rs": `pub struct Money { pub amount: f64 }
`
    });
    expect(parts).toMatchInlineSnapshot(`
      {
        "constant LIMIT": [
          ": usize",
        ],
        "enum State": [
          "choice Open #",
          "choice Paid #",
          "choice Sent #",
        ],
        "method add": [
          "takes line: Line => Line",
          "takes : (i32,i32)",
          "  : i32",
          "  : i32",
          "gives : &Line => Line",
        ],
        "method price": [
          "takes at: &str",
          "gives : Result<Money,String> => Money",
        ],
        "struct Line": [
          "0: Money => Money",
          "2: String",
        ],
        "struct Order": [
          "id: u32 # "Its number."",
          "lines?: Vec<Line> many => Line #",
          "by: HashMap<String,Line> many => HashMap Line #",
          "pair: (i32,Money) #",
          "  : i32",
          "  : Money => Money",
          "t: Box<T> #",
          "name: &str #",
          "f: Box<function> => Fn #",
          "does add # "Adds one."",
        ],
        "trait Priced": [
          "does price #",
        ],
        "type Lines": [
          ": Vec<Line> many => Line",
        ],
        "variant Paid": [
          "0: Money => Money",
        ],
        "variant Sent": [
          "at: String",
          "by: Line => Line",
        ],
      }
    `);
    expect(JSON.stringify(parts)).not.toMatch(/secret/u);
  });

  it("in PowerShell", async () => {
    const parts = await partsOf(powershellAdapter, {
      "ps/Pay.ps1": `enum State { Open; Paid = 2 }
class Line { [string]$Product; [Money[]]$Prices; hidden [string]$Secret = 'x'; static [int]$Count; [void] Clear() { } [Line] With([string]$name, [int]$n) { return $this } }
class Money : System.IComparable { [decimal]$Amount }
<#
.SYNOPSIS
Sends a payment.
.PARAMETER Amount
How much.
#>
function Send-Payment {
  [CmdletBinding()]
  [OutputType([Money])]
  param(
    [Parameter(Mandatory = $true)][ValidateNotNull()][Money]$Amount,
    [ValidateSet('card', 'cash')][string]$Way = 'card',
    [System.Collections.Generic.List[string]]$Names,
    [Parameter(Mandatory)] [hashtable] $More,
    [switch]$Force, $Plain, [string[]]$To
  )
}
function Get-It($a, [int]$b = 3) { }
`
    });
    expect(parts).toMatchInlineSnapshot(`
      {
        "class Line": [
          "Product: string",
          "Prices: Money[] many => Money",
          "Count: int",
          "does Clear",
          "does With",
          "  takes name: string",
          "  takes n: int",
          "  gives : Line => Line",
        ],
        "class Money": [
          "Amount: decimal",
        ],
        "enum State": [
          "choice Open",
          "choice Paid",
        ],
        "function Get-It": [
          "takes a?",
          "takes b?: int",
        ],
        "function Send-Payment": [
          "takes Amount: Money => Money",
          "takes Way?: string",
          "  choice card",
          "  choice cash",
          "takes Names?: List<string> many",
          "takes More: hashtable",
          "takes Force?: switch",
          "takes Plain?",
          "takes To?: string[] many",
          "gives : Money => Money",
        ],
      }
    `);
    expect(JSON.stringify(parts)).not.toMatch(/secret/u);
  });

  it("in C and C++", async () => {
    const parts = await partsOf(cAdapter, {
      "c/shop.cpp": `#include "pay.h"
namespace shop { int Shop::count = 0; }
struct Basket { Money total; Order *order; private: int no; };
Money pay(Basket &basket, State state) { return basket.total; }
auto later(int a) -> Money;
`,
      "c/pay.h": `#pragma once
#include <string>
#define LIMIT 5
/** A payment. */
struct Money { long amount; char code[4]; };
typedef struct { struct Money *lines; int count, *next; unsigned int flags : 3; union { int a; float b; } either; } Order;
enum State { OPEN, PAID = 2 };
enum class Way : int { Card, Cash };
typedef int (*Callback)(int a);
int add(struct Order *order, const char *name, int counts[], int (*done)(int), ...);
void clear(void);
extern Order current;
namespace shop {
class Shop : public Base {
  int hidden;
public:
  /** Its name. */
  std::string name = "x";
  std::vector<Money> prices;
  std::map<std::string, std::vector<Money>> by;
  std::unique_ptr<Money> one; std::optional<int> maybe;
  enum Kind { Big, Small };
  Shop(int a);
  const Money &find(const std::string &name, int at = 3) const;
  static int count;
};
using Lines = std::vector<Money>;
}
`
    });
    expect(parts).toMatchInlineSnapshot(`
      {
        "function later": [
          "takes a: int",
          "gives : Money => pay.h:Money",
        ],
        "function pay": [
          "takes basket: Basket& => Basket",
          "takes state: State => pay.h:State",
          "gives : Money => pay.h:Money",
        ],
        "struct Basket": [
          "total: Money => pay.h:Money #",
          "order: Order* => pay.h:Order #",
        ],
        "variable count": [
          ": int",
        ],
      }
    `);
    expect(JSON.stringify(parts)).not.toMatch(/secret/u);
  });

  it("in a C header", async () => {
    const parts = await partsOf(cAdapter, {
      "c/pay.h": `#pragma once
#include <string>
#define LIMIT 5
/** A payment. */
struct Money { long amount; char code[4]; };
typedef struct { struct Money *lines; int count, *next; unsigned int flags : 3; union { int a; float b; } either; } Order;
enum State { OPEN, PAID = 2 };
enum class Way : int { Card, Cash };
typedef int (*Callback)(int a);
int add(struct Order *order, const char *name, int counts[], int (*done)(int), ...);
void clear(void);
extern Order current;
namespace shop {
class Shop : public Base {
  int hidden;
public:
  /** Its name. */
  std::string name = "x";
  std::vector<Money> prices;
  std::map<std::string, std::vector<Money>> by;
  std::unique_ptr<Money> one; std::optional<int> maybe;
  enum Kind { Big, Small };
  Shop(int a);
  const Money &find(const std::string &name, int at = 3) const;
  static int count;
};
using Lines = std::vector<Money>;
}
`
    });
    expect(parts).toMatchInlineSnapshot(`
      {
        "class Shop": [
          "name: string # "Its name."",
          "prices: vector<Money> many => Money #",
          "by: map<string,vector<Money>> many => Money #",
          "one: unique_ptr<Money> => Money #",
          "maybe?: int #",
          "Kind #",
          "does Shop #",
          "does find #",
          "count: int #",
        ],
        "constructor Shop": [
          "takes a: int",
        ],
        "enum Kind": [
          "choice Big",
          "choice Small",
        ],
        "enum State": [
          "choice OPEN",
          "choice PAID",
        ],
        "enum Way": [
          "choice Card",
          "choice Cash",
        ],
        "function add": [
          "takes order: Order* => Order",
          "takes name: const char*",
          "takes counts: int[] many",
          "takes done: function",
          "  takes : int",
          "  gives : int",
          "gives : int",
        ],
        "method find": [
          "takes name: const string&",
          "takes at?: int",
          "gives : const Money& => Money",
        ],
        "struct Money": [
          "amount: long",
          "code: char[] many",
        ],
        "struct Order": [
          "lines: Money* => Money",
          "count: int",
          "next: int*",
          "flags: unsigned int",
          "either",
          "  a: int",
          "  b: float",
        ],
        "type Callback": [
          ": function",
          "  takes a: int",
          "  gives : int",
        ],
        "type Lines": [
          ": vector<Money> many => Money",
        ],
        "variable current": [
          ": Order => Order",
        ],
      }
    `);
  });

  it("in Ruby", async () => {
    const parts = await partsOf(rubyAdapter, {
      "src/pay.rb": `module Shop
  # A payment.
  class Payment < Base
    # Who pays.
    attr_accessor :payer, :amount
    KINDS = [1]
    Line = Struct.new(:product, :price, keyword_init: true)
    def initialize(payer, amount = 5, *rest, way:, note: nil, **more, &block)
    end
    def self.find(id)
    end
    def total; end
  end
end
def loose((a, b), c) end
`
    });
    expect(parts).toMatchInlineSnapshot(`
      {
        "class Payment": [
          "amount # "Who pays."",
          "payer # "Who pays."",
          "KINDS #",
          "Line #",
          "does initialize #",
          "does self.find #",
          "does total #",
        ],
        "const Line": [
          "product",
          "price",
        ],
        "method initialize": [
          "takes payer",
          "takes amount?",
          "takes rest many",
          "takes way",
          "takes note?",
          "takes more many",
          "takes block?",
        ],
        "method loose": [
          "takes ",
          "  a",
          "  b",
          "takes c",
        ],
        "method self.find": [
          "takes id",
        ],
        "module Shop": [
          "Payment # "A payment."",
        ],
      }
    `);
    expect(JSON.stringify(parts)).not.toMatch(/secret/u);
  });
});
