# How long the Explorer's address is, and what makes it so

_A record of 2026-11-30, written for the dev day of 2026-11-29: historical, not a current document. It measures the address as the Explorer wrote it at commit `6ddf91f81`; a later payload, a later layout block or later docs will give other numbers. It decides nothing and proposes no product change._

The Explorer keeps its whole state in its address as one compressed token, `?s=…`. The owner asked, on 2026-11-29, to re-measure now and again whether the link model has become simple enough to make some or all of it readable, weighing two values that pull apart: links that do not look malicious, and the most state a link can carry, with the second winning when they conflict. This is the first such measurement. Every number below is printed by [measure.ts](measure.ts); the full output is in [printed.txt](printed.txt), and every state, its payload and its four addresses are in [measurements.json](measurements.json).

## What the numbers say

1. **The layout block is most of a short link.** Every link the link command prints, and every address the page rewrites, carries the whole layout block (`l`, the Tuning panel's 32 settings at their values). In C3, the command's one-pin link to `snapshotOf`, the block is 579 of the payload's 782 bytes, and leaving it out alone takes 542 characters off a 736-character token. The same one pin without the block is a 266-character query (this repository) or 132 (the estate).
2. **The retention order is the biggest field, and it repeats the pins.** Over the 44 built states, the retention order `o` is 37.5% of the payload with the layout block (43.4% without), more than the pins `p` themselves (30.7% / 35.5%). It names every pin and every opened directory a second time, each as a JSON string inside the JSON, with its quotes escaped.
3. **Readable is shorter than today for all twenty-one links of the day and for every built state up to 20 pins.** Writing every field as a plain parameter, with the order of `pin=` and `open=` carrying the retention order, gives 38 to 121 characters for the day's 17 old links where today's tokens are 77 to 179, and 550 to 617 for the four printed links against 665 to 746. Today's token becomes the shorter form from about 210 pins (pins only, this repository, with or without the layout block). It does so from 35 pins when every pin also carries a reading choice, which names each path a further time: at 50 pins with everything, 7,009 today against 7,448 readable. In the estate's 36 files, readable stays the shorter except with everything and no layout block, from 36 pins.
4. **The first hard limit is a server's 8 KB, at about a hundred pins.** With a GitHub Pages site address, today's form passes 8,192 characters of request at 110 pins (pins only, with the block) and at 64 pins with ten opened directories, reading choices, a path end and a commit; readable at 124 and 57; the owner's hybrid at 91 / 46 (each list compressed alone) or 108 / 64 (the lists in one). No browser's own limit is reached even with all 1,421 files of this repository pinned: the longest address made, readable with everything, is 184,214 characters, against Chromium's 2,097,152.

| State | Today | Readable | Hybrid, each list | Hybrid, lists in one |
| --- | ---: | ---: | ---: | ---: |
| L05: a subject, 3D, zero hops | 141 | 76 | 117 | 117 |
| C1: one pin, as the link command prints it | 746 | 617 | 834 | 797 |
| 5 pins, no layout block (this repository) | 705 | 438 | 873 | 761 |
| 5 pins, with the layout block | 1,252 | 917 | 1,431 | 1,319 |
| 20 pins, with the layout block | 2,471 | 1,778 | 2,811 | 2,533 |
| 50 pins, with the layout block | 4,608 | 3,575 | 5,210 | 4,609 |
| 50 pins, 10 dirs, reading, path end, commit, 3D, with the block | 7,009 | 7,448 | 8,626 | 7,025 |

Characters of the query, from its `?`. Add 22 for `http://localhost:8999/`, or 45 for `https://example.github.io/live-documentation/`.

Read plainly: the hybrid as sketched is the longest of the four in almost every state, because each list compressed alone loses what lz-string gains from the lists' shared paths, and the order list still restates the pins. With the lists in one parameter it comes within about 3% of today from 20 pins on. On the shortest states it is up to about a quarter longer: one estate pin without the block is 162 characters against 132. Readable wins wherever lists are short and loses where they are long, which is what compression is for.

## Which fields grow, and which dominate

| Field | What it is | Bounded? | Share of the JSON, built states with `l` | Share of the token when left out alone |
| --- | --- | --- | ---: | ---: |
| `o` | retention order | grows with every pin and opened directory | 37.5% | 29.2% |
| `p` | pins | grows | 30.7% | 23.8% |
| `l` | layout block | bounded: a fixed set of settings, 579 bytes at a fresh page's values | 13.6% | 20.6% |
| `u` | reading choices | grows | 13.4% | 9.4% |
| `d` | opened directories | grows | 2.5% | 1.9% |
| `n`, `x`, `a`, `i`, `g` | subject, path end, Knowledge Sources' walk, reader target, discovery | one path each | 1.0%, 0.3%, -, -, - | 0.8%, 0.3%, -, -, - |
| `h` | history commit | 40 characters | 0.3% | 0.8% |
| `w`, `q`, `y`, `f`, `r`, `j`, `b`, `v` | view, 2D/3D, 3D layout, the Display switches, authors, version | a word or a flag each | under 0.3% each where carried | under 0.5% each |

Compression is not additive by field: a field's saving depends on what else the token holds, and can even be negative (leaving out `j` lengthened one token by 6 characters). Per-state costs are in [printed.txt](printed.txt), under "Each field's cost". The reader target, discovery and the Knowledge Sources' walk occur in none of the measured states: neither the link command nor the day's links write them.

## Where each form meets each limit

The fewest pins at which each form passes each limit. Each cell gives Today / Readable / Hybrid, each list / Hybrid, lists in one, for this repository's graph (1,421 files). The estate sample (36 files) passes none beyond 4,000 characters, even with every file pinned. "-" means the limit is not passed even with every file pinned.

| Limit | Characters | Measured on | Pins only, with `l` | Everything, with `l` | Source |
| --- | ---: | --- | --- | --- | --- |
| Internet Explorer, legacy | 2,083 | address | 15 / 25 / 11 / 15 | 3 / 7 / 1 / 3 | [Microsoft KB 208427](https://support.microsoft.com/kb/208427) |
| Outlook desktop before build 16116, once Safe Links wraps it | 2,084 | address percent-encoded | 15 / 18 / 11 / 14 | 3 / 3 / 1 / 3 | [Microsoft support](https://support.microsoft.com/en-us/office/outlook-error-cannot-send-this-item-when-replying-to-an-email-9346c0cd-06c8-4491-b5bf-0b91909c377d) |
| Slack's recommended message length | 4,000 | address | 43 / 57 / 36 / 42 | 19 / 23 / 14 / 19 | [Slack API](https://docs.slack.dev/reference/methods/chat.postMessage) |
| RFC 9110's floor every server should accept | 8,000 | path and query | 106 / 121 / 88 / 104 | 62 / 55 / 45 / 62 | [RFC 9110 §4.1](https://www.rfc-editor.org/rfc/rfc9110.html#section-4.1) |
| GitHub Pages: 414 URI Too Long (unconfirmed for Pages) | 8,192 | path and query | 110 / 124 / 91 / 108 | 64 / 57 / 46 / 64 | [Fastly's limits](https://docs.fastly.com/en/guides/resource-limits), [nginx](https://nginx.org/en/docs/http/ngx_http_core_module.html#large_client_header_buffers) |
| Outlook desktop from build 16116, Safe Links wrapped | 8,192 | address percent-encoded | 105 / 98 / 88 / 103 | 62 / 45 / 45 / 62 | as above |
| Chromium's address bar shows only this much | 32,768 | address | 632 / 517 / 553 / 627 | 395 / 246 / 319 / 394 | [Chromium URL display guidelines](https://chromium.googlesource.com/chromium/src/+/main/docs/security/url_display_guidelines/url_display_guidelines.md) |
| Slack message, truncated beyond | 40,000 | address | 810 / 632 / 702 / 808 | 509 / 305 / 402 / 508 | [Slack API](https://docs.slack.dev/reference/methods/chat.postMessage) |
| GitHub comment body (unconfirmed) | 65,536 | address | - / 1042 / 1308 / - | 946 / 502 / 756 / 945 | issue reports only |
| Teams message, recommended (80 KB, taken as 81,920) | 81,920 | address | - / 1302 / - / - | 1240 / 630 / 1005 / 1240 | [Teams limits](https://learn.microsoft.com/en-us/microsoftteams/limits-specifications-teams) |
| Firefox's standard URL | 1,048,576 | address | - | - | [Firefox's preferences](https://github.com/mozilla-firefox/firefox/blob/20a1fb35a4d5c2f2ea6c865ecebc8e4bee6f86c9/modules/libpref/init/StaticPrefList.yaml) |
| Chromium and Edge pass an empty URL beyond | 2,097,152 | address | - | - | [Chromium's url.mojom](https://chromium.googlesource.com/chromium/src/+/HEAD/url/mojom/url.mojom) |

"Everything" is ten opened directories, a reading choice on every pin, a path end, a history commit, and the 3D Structure layout with related documents shown. The same tables without the layout block, and the estate's columns, are in [printed.txt](printed.txt): leaving the block out moves each crossing later by a few pins, up to about a dozen.

What the limits mean, as far as the sources go:

- **Browsers.** Chromium and Edge take 2 MB and Firefox 1 MB; WebKit's limit is 64 MiB. No built state comes near any of them. Edge's number is Chromium's by inheritance; Microsoft publishes none of its own (unconfirmed).
- **Static hosts.** GitHub Pages publishes no limit. Both layers that may serve it, Fastly and nginx, refuse a request line over about 8 KB with 414, and one user has reported a 414 from Pages; the exact threshold was not measured. Azure Static Web Apps and Netlify publish none.
- **Where links are pasted.** Outlook desktop truncated a link at 2,084 characters once Safe Links had wrapped it, which percent-encodes the whole address and adds its own text. Builds from 16116 take 8,192. Only the percent-encoded address is counted here, not the wrapper's own text, so the true crossing comes at that many pins or fewer. Teams, Slack, Azure DevOps and GitHub publish only whole-message limits, and none publishes a length at which a link stops being clickable. Teams is reported to show long links cut with an ellipsis (community reports only).
- **Percent-encoding counts against readable.** Each `/`, `:`, `&` and `=` becomes three characters, so readable meets Outlook's wrapped 8,192 sooner than its own length suggests (98 pins, against today's 105).

## Example addresses

Each is the literal text a person would be handed. More, including the estate's and a 20-pin one, are at the end of [printed.txt](printed.txt).

**L05, a subject in 3D at zero hops.** Today, 163 characters:

```text
http://localhost:8999/?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoAGAX0fgEcoRoATEeAOw7FCWANaEA5jhoB6HH3EBLPjmk1s0rGj4oF46QgVgcAETRYArgFs5AF0I2FWgMJad4gHQ26jIA
```

Readable, 98:

```text
http://localhost:8999/?v=3&3d&subject=packages/engine/src/config/liveDocumentationConfig.ts&hops=0
```

Hybrid, 139 (both variants, since L05 has no list):

```text
http://localhost:8999/?v=3&3d&subject=packages/engine/src/config/liveDocumentationConfig.ts&tuning=N4IgZg9gTgxgpgcSgQwA4AsQC5ToqgZ2wAYBfUoA
```

**C1, `palette.ts` pinned in 3D, as the link command printed it.** Today, 768 characters: see [the link command's record](../../Screenshots/link-command/README.md). Readable, 639; most of it is the layout block, one setting after another:

```text
http://localhost:8999/?v=3&3d&subject=packages/explorer/src/client/palette.ts&related-docs=hidden&citing-docs=hidden&pin=packages/explorer/src/client/palette.ts&columnGap=100&itemGap=24&bandGap=28&heightCost=5&widthCost=5&membraneEvenness=2&membraneSimplicity=200&rowLevelness=2&returnCost=1500&linkGap=110&charge=160&collisionGap=8&coupling=1.6&nodeSize=4&symbolScale=1&gravity=0.015&componentSeparation=0.2&chargeRange=0&approximation=0.3&linkStrength=0.3&updateEnergy=1&tether=0.02&settleHold=0.02&citedByPull=1&linkWidth=1.5&nodeZoomResistance=0.3&wireZoomResistance=0.9&nameAt=12&hops=0&revealFrames=60&shellDepth=2&groupWrappers=skin
```

Hybrid, lists in one, 819: the readable head, then two tokens.

```text
http://localhost:8999/?v=3&3d&subject=packages/explorer/src/client/palette.ts&related-docs=hidden&citing-docs=hidden&lists=N4IgDiBcDaoHZXAQwMYGskHMCmBnA9NgB5gA2A9gE7aX66Ur4qkCW2cALvmEqdhx2wA6DrhAAaEGMggAVCAC+AXUnko0ENAA64FnB3idPdFjyESFarXqNmbTt179BI3AZ2ydSkEoVA&tuning=N4IgNg9gxghmCyMAOIBcooTAVwLYDsBxZNARgAZyAaEASwBcBTXYlVAJgBYaAjGfACas07ABw0AFo1oBzCfQDCEAM700AVhoB3WgPoSlqjTVzMeAJ36MAogDdG+fI2XKRJs5acBlWriRhaKAYATxFKGnMILQAZRnswJxc3EHNGemxzfEM1VFJ1SgBfGgAzCHMoRkJLJAk0UAD8AGthXIoaKAkYcxlGMgA2ahBMMADlWggiElRxIYhsf1p8GTIAOj6afAgBRh8AL17UbhBlYNweLC9YMAPSGhlLWxC0chXyPPaIPwmHei9GJC6MHo43wzxW7HanW6jAASvwes8aMgkJEAB6+IEgsEAZhoDUaXnoqSW+hxNHmAiBNic3VCuRoTH0jHMYPIEOOaXo1wAElgBKz2UEmAIAELBAAK2BGZDxi0aAHVdKTcitNCBNtsAFoQT4w5y0VT8CpkkA6VLa3X6w34Y2oF4ATg2MFMAEEcqR2RIIEhXHaInFGHAAGKWUy+gY0ZRSEYAEX+yvZ9zmSHl1SQzN9x0aixABQKQA
```

**Five pins from the estate, no layout block.** Readable, 323 characters; one of its symbols is itself an address:

```text
https://example.github.io/live-documentation/?v=3&subject=Gateway/Wcf/HubProxy.cs&related-docs=hidden&citing-docs=hidden&pin=Hub/Hub.csproj&pin=Contracts/PaymentRequest.cs:AccountNumber&pin=Gateway/Controllers/PaymentsController.cs&pin=Hub/App.config:net.tcp://hub.onprem.example:8731/PaymentHub&pin=Gateway/Wcf/HubProxy.cs
```

Today, 548 characters, for the same state:

```text
https://example.github.io/live-documentation/?s=N4IgbiBcDMA0ICcoDMCGAbAzgU3gKxQx3gHsoBtEcgHRAAcBLAO1tloAkBXAIwHovuAOgDGmOghJ5WtAFS0AuiHg16zaSADCJJgBcEqYTsy8ACqgCeAW2y6AStgCOnbJh0jM6gILDhJTroA5TktubAQFJSpaRhYlWgBxVB1sAHcLXi1dCXR0MOMzKxsjTL0SHLD3dTkQRWVotTiQAV5POjoRbWQGAHN1Jmw3HWE6SF5eAAseQW1xbEtBbAAPVEs6XMgADgB2aABGUwtrXQEIutVYthBE5LTzXgB1YWR+HhMJRfNKxurFeXgmKBXJKpdKPZ4CN4kD7uSJ0CigAGQJo8F5CUTiSSRTCAmQgAC+sARgJK+kM+UORXsThcblEWMB3l8-h0QRCYXxhJAiKBN3SJLKuQQ5MKukw-PKCBh8GxSNxBKJSOarXaviYXW69KR-UGw1GEymMwQcwWy1W622ewOIp0Ag5Cp5ILuYNRkOhdOlOPx8jxQA
```

What the examples plainly show, and what they do not settle: the readable form names what the link opens, in paths a reader can recognise; with the layout block it is mostly settings; and a symbol name can carry spaces (as `%20`), parentheses, or a whole address of its own. Whether any of these looks safe to click is the owner's judgment; this probe did not test it.

## The readable encoding

Each payload field as a plain parameter, named as the link command names its flag where it has one ([link.ts](../../../../../../../scripts/live-docs/link.ts)'s `--help`), so that a link reads like the command that prints it. A symbol follows its file after `:`, which the command also takes in place of `#` (`#` would have to be written `%23`). Values are percent-encoded only where a URL requires it. Every character outside RFC 3986's unreserved set and `/ : @ ! $ ' ( ) * , ;` is encoded, `+` included, since a query reads `+` as a space.

| Payload field | Readable parameter | Link command flag |
| --- | --- | --- |
| `v` version | `v=3` | |
| `w` view | `view=…` | |
| `q` 3D | `3d` (no value) | `--3d` |
| `y` 3D layout | `layout=structure` | `--layout` |
| `n` subject | `subject=<file>` | `--subject` |
| `p` pins, `d` opened directories, `o` their order | `pin=<file>[:Symbol]` and `open=<directory>`, in retention order | `--pin`, `--open` |
| `f` tests, assets | `tests=shown\|hidden&assets=shown\|hidden` | `--tests`, `--assets` |
| `r`, `j` related, citing docs | `related-docs=…`, `citing-docs=…` | `--related-docs`, `--citing-docs` |
| `x` path end | `to=<file>[:Symbol]` or `to-dir=<directory>` | `--to` |
| `l` layout block | each setting by its own name, `hops=0`, `columnGap=100`, … | `--hops` |
| `u` reading choices | `reading=<file>[:Symbol]` (open) or `folded=…` | |
| `h` commit | `commit=<sha>` | |
| `b` authors | `authors=shown` | |
| `a` Knowledge Sources' walk | `reach-from=…` or `reach-from-dir=…` | |
| `i` reader target | `read=…`, `read-doc=…` with `section=…`, or `read-dir=…`, and `read-as=reading` | |
| `g` discovery | `found=…` or `found-dir=…` | |

The hybrid keeps the scalar parameters as above. It writes the lists as lz-string tokens, raw as today's `?s=` is: either `pins=`, `order=`, `opened=` and `choices=`, one each, or all four together in `lists=`. In both variants the layout block, when carried, is `tuning=`. The setting names are unique across the block's two groups (the script checks this). Each setting is read back into its group by the page's own `readLayoutSettings`. A pin's hop index (`h` in a pin) has no readable form here; it occurs in no measured state.

The script reads every address of every form back into a payload and compares it with the payload it was written from. It stops if any differs. The retention order is compared only where the payload carries one.

## Method

- **The day's links.** The 17 links in [links-seen-again](../../Screenshots/links-seen-again/README.md) (L01–L17) and the four in [the link command's record](../../Screenshots/link-command/README.md) (C1–C4) are read from those files' markdown links. A `?s=` link's payload is its token decompressed; the script checks that it compresses back to the same token. The four plain links (L01, L02, L03, L08) are read by the page's own reader of plain links (`parseNavigation`) into a state. Their "Today" is what the page's writer (`compressSnapshot`) makes of that state. On arrival the page rewrites such a link into a longer one carrying the full layout block, about 600 characters (links-seen-again). That rewrite was not reproduced here.
- **Built states** come from the link command's own `snapshotOf` ([address.ts](../../../../../../../scripts/live-docs/link/address.ts)) and the page's `snapshotToPayload` and `compressSnapshot` ([compressed-url-state.ts](https://github.com/jfjordanfarr/Live-Documentation/blob/d3778e8d8/packages/explorer/src/client/persistence/compressed-url-state.ts)). The script checks the probe's "today" against `compressSnapshot` for every state.
  - **Graphs.** One is this repository's Live Docs at `6ddf91f81` (1,421 files). The other is the estate sample, `tests/integration/programs/csharp/estate`, copied to a temporary folder and generated with the shipped default configuration, as `npm run live-docs:visualize:estate` does (36 files). The copy is removed afterwards. The estate's paths are relative to its own root, so they are short (`Gateway/Wcf/HubProxy.cs`). The long C# paths appear in this repository's graph, which holds the estate under `tests/integration/programs/csharp/estate/`.
  - **Pins.** The graph's files, sorted by path, are shuffled by a mulberry32 generator seeded 20261129. Each file in turn becomes one pin: with probability one half, and when the file exposes symbols, one of its symbols chosen by the same generator; otherwise the whole file. A state of k pins takes the first k. The newest pin is the subject, as the command makes it.
  - **Opened directories.** Every parent directory of a file, sorted, is shuffled by the generator seeded 20261130, and the first 0, 3 or 10 are taken. They are opened after the pins, so the newest retained item is a directory.
  - **Reading choices.** One per pin, on the pin's file, or on its symbol when the pin is a symbol: open for the 1st, 3rd, 5th pin and so on, folded for the others. The link command takes no reading choices, so they are set on its state afterwards.
  - **Path end.** The last file of the shuffled order, given to the command as `--to`.
  - **Commit.** `6ddf91f81499305543802cc1483c8d193e7532e2`, set on the state, since the command takes none.
  - **"Everything".** All of the above with 10 directories, plus `--3d --layout structure --related-docs shown`.
  - **With and without `l`.** "With l" is the command's state as it is, carrying the full layout block. "No l" is the same state with the block removed.
- **Lengths** are characters of the query, from `?`. Against the limits, the address is measured with the site `https://example.github.io/live-documentation` (a GitHub Pages project site, its names placeholders). "Path and query" is what a server reads in its request line. "Address percent-encoded" is `encodeURIComponent` of the whole address, the part of a Safe Links wrapper that carries it.
- **Crossings** are searched over the pin prefixes. Every count up to 200 is tried in turn, so a crossing found there is exact. Beyond 200 the search doubles, then halves, and finds a count whose address passes the limit while the count one fewer does not. Compression is not strictly monotonic, so a neighbouring count may cross too.
- **The limits' numbers** come from outside research done for this probe by one general-purpose subagent (Opus 5.5), which read the sources linked above. Unconfirmed in a primary source: the GitHub Pages threshold, Edge's own limit, GitHub's 65,536-character comment limit (seen in error messages in issue reports), and the shortening of long links in Teams. No source was found for any length at which Teams, Slack, Azure DevOps or GitHub stop making a link clickable.

To run it again, from the repository's root (about two and a half minutes; it needs `npm run build -w packages/stored-form` on a fresh checkout):

```bash
npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/Probes/address-anatomy/measure.ts
```

## Not measured

- What a person judges a safe-looking link. The examples are shown, not tested.
- The actual 414 threshold of GitHub Pages. A request test at increasing lengths was refused by the research subagent's sandbox and not worked around.
- The length of the Safe Links wrapper's own text, and how Teams, Slack, Azure DevOps and GitHub turn a long, or parenthesised, readable address into a link.
- The layout block's largest form, with every choice setting at a value other than its default. Only the fresh page's block, which the command writes, was measured.

## Files

- [measure.ts](measure.ts): builds every state, measures it, prints the tables and writes the two files below.
- [encodings.ts](encodings.ts): the readable and hybrid forms, and the reader that checks every form back against its payload.
- [printed.txt](printed.txt): the script's output, every table above among it.
- [measurements.json](measurements.json): every state's payload, its four addresses, its field costs, and every crossing.
