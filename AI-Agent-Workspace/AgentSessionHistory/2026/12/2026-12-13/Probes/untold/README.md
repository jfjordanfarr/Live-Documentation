# Where would you start?

A new agent had the [unmarked board](00.jpg), screenshots and mouse actions. Search was disabled, the page offline and the window 1366 × 720. Unlike [the first visit](../through/README.md#no-itinerary), the question gave no name.

> A customer wants to look up a payment they made yesterday. Which code would you inspect to find out how that works? Find where to start, follow it as far as you can and tell me what you are sure of.

[The visitor's account](findings.md) · [Twelve actions](actions.txt)

1. The word **web** and the position at one end suggested [Portal](01.jpg). An existing payment made GET more likely than POST. The second click [showed both files and Gateway’s Get](02.jpg). The visitor used the panel to distinguish the methods. This visit cannot tell us whether seeing inside every piece helped.
2. Clicking [Gateway](03.jpg) lost the chosen route. The visitor could follow configuration through [Hub](05.jpg) but could no longer say where the method went.
3. The visitor tried the database. Compare [opening the mapping file](08.jpg) with [one wheel event later](09.jpg). All four files now fit, but reading the names takes effort. Clicking the service title did little. A small control to the right led to [the service](11.jpg) and the visitor reported seeing [a query by ID](12.jpg). The last click needs a correction. The visitor withheld judgment on date-only lookup, the query itself and the role of Oracle.

## What moved between pictures?

The visitor saw the file open at reading size. The agent took time to examine that picture without moving the mouse. During that time the map eased back to the neighbours. Repeating only the clicks and wheel distances gave a different result.

- At picture 8, Payment.cs was 336 px wide. An immediate 415-pixel wheel movement left it [181 px wide](early-wheel.jpg). Waiting another 3.6 seconds showed it had [already shrunk to 220 px](before-wheel.jpg) before the same wheel movement took it to 118. The latter result matches picture 9 byte for byte. Both wheel events multiply the current scale by about 0.54.
- The visitor thought they had clicked the arrow beside Get. At the coordinates of click 12 (726, 464), [clicking promptly](quick.jpg) opens **Inspect PaymentQuery**. Waiting an extra 3.6 seconds put Payment.cs at those coordinates. This reproduced [picture 12](12.jpg) byte for byte. The map already showed the query. The original recording contains no hit test, so credit the sighting and leave the action unproved.
- [The current reader](attention.cjs), separate from the study, opened the service file unpinned. After 730 ms we took the centre of **Inspect PaymentQuery**. [Pointing there](early.jpg) kept it under the pointer through the next 3.8 s. [Waiting](wait.jpg) left Payment.cs at that spot. See the [measurements](targets.txt). The [existing hold](../../../../../../../packages/explorer/src/client/views/localView/controller.ts#L3318) can tell when the pointer has been brought to the subject. A screenshot reader can be studying it with the cursor still elsewhere.

A screenshot after each click can miss the automatic second move. Before attributing a choice to a visitor, capture what was under the pointer at activation, and show them the view that actually settled. On the product side, try the new zoom gesture with an arrival already moving. The automatic part must never count toward leaving the view.

## What the source adds

The [controller](../../../../../../../tests/integration/programs/csharp/estate/Gateway/Controllers/PaymentsController.cs#L24) puts the ID into the query. The [proxy](../../../../../../../tests/integration/programs/csharp/estate/Gateway/Wcf/HubProxy.cs#L18) calls GetPayment. The [hub](../../../../../../../tests/integration/programs/csharp/estate/Hub/PaymentHub.cs#L21) forwards that operation to Get. The [service](../../../../../../../tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs#L29) looks up the ID through Entity Framework. The stored procedure belongs to posting. The visitor correctly kept these steps distinct from what the board alone could establish.

The next question is whether someone can keep the chosen operation in sight when they move from one piece to the next. A connection between systems can carry both operations.

## Repeat

Build Explore.html as in [Through](../through/README.md#reproduce). The pictures above are the original visit. To replay the same actions to a new directory from the repository root, use the [runner](visit.cjs).

```bash
visit=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes/untold
out=$(mktemp -d AI-Agent-Workspace/tmp/untold-XXXXXX)
for delays in "0 0" "3600 0" "3600 3600"; do
  read -r wheel last <<< "$delays"
  dest="$out/$wheel-$last"
  mkdir -p "$dest"
  node scripts/browser-lane.mjs --label untold --max-seconds 90 -- node "$visit/visit.cjs" "$dest" "$wheel" "$last"
done

# Same embedded scan in the current build, opened on the service file.
j="$visit/../../../2026-12-12/Probes/journeys"
node -e 'const study=require("./"+process.argv[1]+"/build.cjs");require("node:fs").writeFileSync(process.argv[2],study.savedScan("dist/Branches/Estate.html").bytes)' "$j" "$out/estate.fpk"
npm run -s live-documentation:visualize -- --from-stored-form "$out/estate.fpk" --single-file "$out/current.html" --read-only --history none
npm run -s live-documentation:link -- --from-stored-form "$out/estate.fpk" --subject PaymentService/PaymentService.cs --without-tuning > "$out/link.txt"
TSX_TSCONFIG_PATH=./tsconfig.base.json node scripts/browser-lane.mjs --label attention --max-seconds 90 -- node --import tsx "$visit/attention.cjs" "$out/current.html" "$out/link.txt" "$out"
```
