# One value, followed by its name

December 28, 2026. The fifth item of [what the owner chose on December 26](../../../../../../Memory/direction.md#chosen-on-december-26). Its root is [November 17, 2025](../../../../../2025/11/2025-11-17/2025-11-17.md#L493): to start from a value on a page and "locate _its original true plain string value_". "We will know that our tool has succeded when we can pull off that important trick."

![The field amount of the payment page pressed and all its places shown, joined by a dotted thread: the portal's model, the contract, the entity and the table's column, the argument and the procedure's parameter](amount.jpg)

**How it goes.** On the card of the page `Default.aspx`, open `paymentForm` and press `amount`. The panel lists six places of the same name, each under the one it was come to from: the portal's model, the contract, the entity and its column, the argument and the procedure's parameter. **Show all** brings them out, with a dotted thread from one to the next, and steps back until all of them are seen beside the panel. **Hide** puts everything back. Or press them one after another. `inspect --follow Portal/Pages/Default.aspx#paymentForm/amount` prints the same.

**Why a likeness.** The code that passes a value on says so inside a method, and no reader of ours reads that for certain. What is certain is that the same name stands in files that use one another. So it is dotted, stands in no count and on no path, and the words say "of the same name".

**The rule.** `AccountNumber`, `account_number` and `@AccountNumber` are one name. From each place it goes on along the uses between files, either way, through at most two files that do not have the name, and never through a document or a test.

## On public projects

About 150 names from each, taken evenly from the whole scan.

| Project | Files | Names that lead nowhere | Half lead to at most | Most |
| --- | --- | --- | --- | --- |
| BugNET | 2,700 | 29 of 152 | 6 places | 446 |
| mojoPortal | 7,904 | 50 of 151 | 3 | 892 |
| Subtext | 2,717 | 117 of 151 | none | 113 |
| eShop | 1,298 | 18 of 151 | 170 | 860 |

- A name that is everywhere, such as `ProjectId` in BugNET, really does go everywhere. The panel says the nearest twelve and counts the rest; **Show** brings out eight.
- eShop's long lists come from JSON files whose keys are `description` and `type`.
- To pass by files that very many others use changed almost nothing, and cost some of the ways that cross from C# into SQL. So there is no such rule.
- An answer took under a tenth of a second, and once 0.85 s on the largest. It is worked out when a name is pressed.

## Left

- **The page's own field was the last piece.** Until that night the scan kept a form's id and none of its fields, so the way began at the portal's model. A form with an id now has the values it sends as its parts. In BlogEngine 19 of 22 forms with named fields have an id, in DNN 3 of 80. Not read: a form without an id, and the server controls of a Web Forms page, whose names (`txtAmount`) seldom are the value's own.
- The function in `portal.js` that takes `amount` is not among the places: the scan does not keep what an inner function takes.
- A setting's way from `Web.config` to a script is read as real use already, and is not part of this.
- Whether **Show all** should also be told as a story, step by step.
