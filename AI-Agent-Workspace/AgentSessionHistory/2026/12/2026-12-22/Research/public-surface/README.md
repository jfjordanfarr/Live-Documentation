# What the scan calls the public surface, tested by prediction

_December 22, 2026. The owner asked how well the root understood how the public surface is detected and why the map stops at that level. The root wrote down [what it expected](prediction.md), then scanned [a small billing system](billing/), then compared. [count.mts](count.mts) does the counting in the tables below._

## The prediction against the scan

There are twelve files, not eleven, and nine setting keys, not eight: both were miscounted. Of the rest:

| Predicted | Found |
| --- | --- |
| Every row offered, and every private member absent | Right in all twelve files |
| No values from the settings file, the password above all | Right: the password is nowhere in the scan |
| Browser page → `POST /api/invoices` → controller → service → stored procedure → table | Right, across three languages and with no import between them |
| `Total` has no type, `Lines` is not called a list, TypeScript fields are missing | Right |
| The service reads `ConnectionStrings:Main` | **Wrong.** `GetConnectionString("Main")` is not recognised, only `config["Billing:Currency"]` |
| Not predicted | `sendInvoice` returns a promise of `InvoiceView`, and the scan gives it no return type at all |
| Not predicted | The controller calls `Save`, but the connection ends at the class `InvoiceService` |

## Where the walk stops early

[Three small files](shapes/) offer the same thing in different shapes.

| In the code | In the scan |
| --- | --- |
| C#: one `Line`, a list, an array, a task, a task of a list | All five say "Returns `Line`" |
| TypeScript `Line[]` | A list of `Line` |
| TypeScript `Array<Line>`, `Promise<Line>`, `Promise<Line[]>`, `Map<string, Line>` | Nothing |
| JSON `orders`, a list of objects with `lines` inside | `orders`, and nothing inside it |

The promise case is a fault in our code. `symbolExtraction.ts` has a branch that reads what a promise holds, but `Promise` is on the list of names skipped just before it, so the branch never runs. This repository's own scan has no promise in it.

## In real code

Scans saved between December 17 and 19. "Used" means the scan saw another file use the row.

| | Rows | Used | JSON keys | Keys used |
| --- | ---: | ---: | ---: | ---: |
| This repository | 9,406 | 4,483 | 1,886 | 4 |
| Subtext | 11,305 | 965 | 0 | 0 |
| DNN Platform | 43,476 | 4,740 | 321 | 0 |
| BlogEngine | 5,854 | 409 | 118 | 0 |
| mojoPortal | 36,705 | 4,191 | 1,135 | 0 |
| eShop Modernizing | 30,407 | 235 | 27,683 | 0 |
| Bitwarden | 53,362 | 5,042 | 4,912 | 1 |

"Not used" is not "unused". In the six C# codebases, 68,026 of 75,928 connections between C# files (90%) end at a type and not at the member called. Only 3,305 (4%) say which member of the calling file they start from. [Reads of static properties](../../../../../../../docs/architecture/polyglot-adapters.md#which-c-method-reads-a-setting) are the documented exception. So pinning a C# method will usually light nothing, even when it is called.

[December 13](../../../2026-12-13/Research/csharp-members/README.md) had already measured one part of this, reads of properties, against the C# compiler: the link named the property in none of 479 reads. That is what the documented exception repaired.

No ruling on any of these stops was found in Memory or the design documents. The archive was searched by keyword for them, not read whole.
