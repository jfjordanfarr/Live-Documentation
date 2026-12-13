# Can we look up yesterday’s payment?

[December 13](../../2026-12-13.1.record.md#turn-1) · Open `dist/Lookup/Start.html` or unpack `dist/Lookup.zip`. The first link gives the assignment. The second reopens the view a reader chose to send back. Both open the ordinary Explorer from disk, with a single read-only scan of the [public Payments example](../../../../../../../tests/integration/programs/csharp/estate/README.md). No product changes.

> Support is writing a notice for when Portal pauses payments. What can we tell people about looking up a payment they made yesterday?
>
> Send back a view showing what you found and say what you’d still need to check.

## What the reader could establish

One fresh agent got [the first view](first.jpg) at 1366 × 640, a mouse and screenshots. No search, typing, DOM, source or answer. The reader could choose a picture number to send. Root retrieved the address recorded at that point. The reader distinguished looking up an existing payment by ID from submitting one and left open whether the pause blocks lookup. The map supports that caution.

The [reply](sent.jpg) has three pins. Look for the named setting on Web.config, the property on Globals and Get on the controller. The wires meet **Internals**. They show a dependency without identifying the method that checks the switch. This is one of the [distinctions the owner has asked the team to recover](../../Research/repeated-questions/README.md#where-looking-back-pays).

The [action log](actions.tsv) starts after the assignment link. Both operations are on screen at the start. The first pin on Get is at picture 10 after six clicks. The three chosen pins first occur together at 37. The reader chose 38, after 24 clicks, four scrolls, three drags and six hovers, and continued to 41, 26 clicks in all. These count the investigation and preparation of a reply together. We did not ask when the reader drew a conclusion. No preference or typical cost can be inferred from one run.

## What the source adds

The [sample setting](../../../../../../../tests/integration/programs/csharp/estate/Portal/Web.config#L5) is true. Consider switching it off. [Globals](../../../../../../../tests/integration/programs/csharp/estate/Portal/App_Code/Globals.cs#L15) reads the value. [Page load](../../../../../../../tests/integration/programs/csharp/estate/Portal/Pages/Default.aspx.cs#L14) hands it to the [browser](../../../../../../../tests/integration/programs/csharp/estate/Portal/Scripts/portal.js#L26), which hides the payment form. In [Portal’s controller](../../../../../../../tests/integration/programs/csharp/estate/Portal/Controllers/PaymentsController.cs#L18), Post rejects payments. Get forwards the ID [to the gateway](../../../../../../../tests/integration/programs/csharp/estate/Portal/Services/GatewayClient.cs#L31) without checking the flag. [The sample page](../../../../../../../tests/integration/programs/csharp/estate/Portal/Pages/Default.aspx) offers a Pay form. A lookup function in the script does not establish that customers have a lookup control or that a deployed gateway would return a payment. No sample code ran.

On the same scan, ask `inspect` from each of `Post` and `Get` to `Globals.cs#PaymentsEnabled`. Both queries exit 1 with `found: false` and the same one-hop file route to the **class** Globals. Both endpoints are unproved. The scan cannot distinguish the actual check from the control. If pursuing member references, keep both cases and test an independent compiler against real inputs before changing the reader.

## What survived reopening

The [replay](framing.cjs) checks each resulting selection through **Share**. All three symbols survived. An early check of the URL after pasting failed because a [read-only copy deliberately leaves its address unchanged](../../../../../../../packages/explorer/src/client/index.ts#L1280). The address still described the starting question while the page showed the reply.

At 1366 × 640 the reader had made a comparison. Opening the reply directly first showed the controller, with the two settings offscreen. At about 2.1 seconds the left setting was still outside the map area in the four runs and their [repeat](repeat.tsv). By five seconds [all three were visible](fresh-1.jpg). Each label’s bounding box was only eight pixels high. At 1440 × 900 that was ten pixels. At [390 × 844](width-390.jpg) it was four. I can find the three outlined rows on the phone picture. I cannot read the two names on the left at that size.

Pasting the same code into the first view gives a better comparison with navigation open. [All three labels fit at 13 pixels high](paste.jpg). [Collapse navigation and immediately open Share](paste-collapsed.jpg) and only Get remains in view at five seconds. In a [separate control](delay.tsv) I let 1.5 seconds pass after the same collapse, then opened Share. [All three fit](paste-wait.jpg). The same delay with navigation left open made no difference. Closing navigation **after** opening the reply directly kept all three visible. The repeat reproduced both results for immediate paste. This points to timing around the change of available space. It does not establish the cause. This raises a narrower question than whether to copy the entire camera. Can the recipient see the comparisons the sender picked at a size they can read, and tell what fell outside?

[Measurements](rows.tsv) give the visit, elapsed ms after the first visible card or paste, then the left, top, width and height of Get, PaymentsEnabled and Portal.PaymentsEnabled in CSS pixels, rounded. These are label bounds, not font sizes. Times are observations on one machine. The selection check comes after each last measurement. The initial visitor saw stills after actions. The replay measured the change with time separately.

## Repeat

Run from the repository root. The [template](Start.html.in) holds the original question and reply addresses. The generated HTML holds the scan. Keep the sample outside ignored folders and leave out its expected answers. The original scan mapped 38 files and skipped none. The commands below build the copy and then take the browser lane.

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes/lookup
out=$(mktemp -d AI-Agent-Workspace/tmp/lookup-XXXXXX)
sample=$(node --import tsx -e "console.log(require('./scripts/oracle/fixture.ts').copyFixture('tests/integration/programs/csharp/estate','lookup-'))")
npm run -s live-documentation:generate -- --workspace "$sample" --stored-form "$out/estate.fpk" --no-cache
scan=(--workspace "$sample" --from-stored-form "$out/estate.fpk")
npm run -s live-documentation:visualize -- "${scan[@]}" --single-file "$out/Payments.html" --read-only --history none --board board.md
cp "$study/Start.html.in" "$out/Start.html"
node scripts/browser-lane.mjs --label lookup --max-seconds 155 -- node "$study/framing.cjs" "$out" "$out"
node scripts/browser-lane.mjs --label lookup-delay --max-seconds 95 -- node "$study/framing.cjs" "$out" "$out" --delay
controller=Portal/Controllers/PaymentsController.cs
globals=Portal/App_Code/Globals.cs
npm run -s live-documentation:link -- "${scan[@]}" --pin "$controller" --to "$globals" --show-symbols all "$controller" --show-symbols all "$globals" --without-tuning --json
for method in Post Get; do
  npm run -s live-documentation:inspect -- "${scan[@]}" --from "$controller#$method" --to "$globals#PaymentsEnabled" --json
done
```
