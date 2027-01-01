# Live Documentation

Live Documentation turns a folder of code into a map you can explore in a browser.

**[Explore Live Documentation itself](https://jfjordanfarr.github.io/Live-Documentation/?scene=/)** · **[Scan your own folder](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html)** · **[Explore other programs](https://jfjordanfarr.github.io/live-documentation-examples/)**

[![The view moves from the whole map into the white building, down to the file dependencies.ts and back out again.](docs/films/enter.webp)](https://jfjordanfarr.github.io/Live-Documentation/?scene=/)

Turn the mouse wheel over the white building to go inside. Each sphere is a file. Keep scrolling over one to see its connections. Turn the wheel the other way to come back out. Right-drag to rotate, or use search to jump to a file.

The white building contains this project's code, tests, sample programs and documents. The scanner found connections by reading those files. The dark shapes, [added by hand](board.md), show how the scanner reaches your browser.

## Which files use the same sorting rule?

Two computers can put the same names in different orders. That could make two copies of the same documentation look different. Live Documentation now has a [common rule for sorting names](packages/engine/src/tooling/compareText.ts).

Here's a line from [`dependencies.ts`, the file in the first film](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IGcDGBDAdlESDMAOAjEtACYBsI8KCA1lKAgK4BGAVgKZIAumADiktRQBzNggD0bNEICWaNmIQAnJGIA20sGwC0xAPZJxxNj0lG0SaaIB0nBBRAALNquJQA2iD4DhoiVNnySirqmjr6hsamkhbWtiAAugC+8AicKIrckKA80lwMimyYqIrEdomJQA).

```ts
import { compareText } from "../tooling/compareText";
```

The word `import` tells you this file gets the sorting rule, `compareText`, from another file. The scanner draws a line between the two.

[![A line from compareText.ts lights up as the pointer moves over the files connected to sameName.ts. Open this card on the map.](docs/films/touches.webp)](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIADgoSggOb5ID0+AdrQJYv6NIBOhjADbsw+ALQATAPaEmSBAFt8AOUX4AdMSQh4AC3yCJUANoUqNek1YcuPfkJHjpsnmtVLN2gLoBfeEmIEXlJIUHJ2EkxefDJCIIltHx8gA)

In the second film, the middle card is a different file, `sameName.ts`. Files it depends on sit to the left. Files that depend on it sit to the right. Look for `compareText` on the left.

Now [open the file that supplies the rule](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IGcDGBDAdlESDMAOAjEtACYBsI8KCA1lKAgK4BGAVgKZIAumADiktRQBzNggD0bNEICWaNmIQAnJGM4B7NQBtZQsUjUBbPorYAVNgA9OAOk4IKIABZtNxKAG0QfAcNESpsvJKKupaOnqGxmaWNnYgALoAvvAInCiK3JCgPNJcDCaYqIrE9omJQA). Can you find both files on the right? If you changed the sorting rule, these are two places to check.

## How far can you follow a connection?

[![Open the path from generate.ts through generator.ts, core.ts and compose.ts to graph.ts.](docs/films/path.webp)](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IGcDGBDAdlESDMAOAjEtACYBsI8KCA1lKAgK4BGAVgKZIAumyATgJYAHTggD0AG35g2AWmIB7JAwC2bNJxSd+8tKIDmatr01sAdCIogAFm3HEoAbURIBwsZOlzFKtRq079Q2NOMwsAXXhOeUxBFCRqFAMxNT1+NDZRBF4kCSlZBSQxPWNBK3MEEABfeAQNXm5IUEF+LgZeNkxUXmIKysqgA)

Click the film to open the path. It runs from `generate.ts`, which starts a scan, to `graph.ts`, which [formats links in the documentation](packages/engine/src/live-docs/graph.ts). Each of the first four files uses something in the next. Choose **Fit current scope** to see all five cards.

To try another pair, pin a file and enter the second name in **Path to**. A path shows references in the files. It can't tell you which steps ran when someone used the program.

If there's no path, check **Knowledge Center**. It lists files the scanner couldn't read or could read only in part.

## Show someone what you found

Choose **Share view**, the up arrow on the top bar. On a published map like this one, copy the link. The other person can open your view and follow a different line.

If you both have a copy of the same map, send the view code. They can paste it into **Share view → Open shared view**. The code can include file names.

To give someone a map you made, choose **More → Save Copy → Lightweight Share**. They can open the HTML file offline. It contains the **whole scan**, including files you've hidden on screen. [Check what you're sending](SECURITY.md#local-scans-and-sharing), including paths, comments, documents, service addresses and any history.

## Map your own files

Open the [scanner](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html) in Chrome or Edge. There's nothing to install. Choose a folder and review which files to include. The scanner reads them as text on your computer. It doesn't upload them, run the program or ask a language model. Scan again when the files change.

If two programs work together, [add a second folder](docs/guides/visualizing-codebase.md#one-scene) to look for connections between them. The roots beneath a building show the packages of code it uses.

## Why did a documentation project delete nearly 2,000 pages?

[![Play through the history of Live Documentation from October 2025. Folders grow and shrink as files appear, light up and disappear.](docs/films/grow.webp)](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2025-10-16)

Live Documentation used to write a page for each file it scanned. Here's [the old page for `dependencies.ts`](https://github.com/jfjordanfarr/Live-Documentation/blob/2b258e2acabb09466892324f798b3ece24c94204/.mdmd/layer-4/packages/engine/src/live-docs/dependencies.ts.mdmd.md). A scan could add thousands of files to the folder you were trying to understand.

When the map has a calendar, compare [December 8](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2026-12-08) and [December 9, 2026](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2026-12-09). Watch the folder called `.mdmd`. [One commit removed 1,978 pages](https://github.com/jfjordanfarr/Live-Documentation/commit/986bff6c93a7ae23ae27417d35a4ed2e4406f971). Today the scanner saves its findings in one file. You can still ask for a page about any file in the scan.

Press **Play**, then **M** to turn on **Sound**. With the starting settings, larger files tend to sound lower and larger changes sound louder. Play the same stretch twice. Can you recognize a change by ear?

## At the command line

With Git and Node.js 26 you can build the tool, repeat the path search, print a page of Markdown and save a read-only map. This checkout omits the `tests` and `docs` folders, so its map has fewer files. Check that `../map.html` is free before you start.

```bash
git clone --filter=blob:none --sparse https://github.com/jfjordanfarr/Live-Documentation.git
cd Live-Documentation
git sparse-checkout add packages scripts
npm ci --ignore-scripts
npm run build
node dist/cli/live-documentation.cjs scan
node dist/cli/live-documentation.cjs inspect --from scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/graph.ts
node dist/cli/live-documentation.cjs export --file packages/engine/src/live-docs/dependencies.ts
node dist/cli/live-documentation.cjs pack --from-stored-form .live-documentation/scan.fpk --single-file ../map.html --read-only
```

[Map another folder](docs/guides/getting-started.md#mapping-another-folder) · [Prepare a history from Git](docs/guides/cli-reference.md#live-documentation-scan-history) · [All commands](docs/guides/cli-reference.md)

## What can the map miss?

The scanner reads TypeScript, JavaScript, C#, Python, Java, Go, Rust, C, C++, Ruby, PowerShell, SQL, ASP.NET, HTML, CSS, Markdown and the manifests of common package managers. [How much it finds differs from language to language](docs/guides/languages.md), and large folders are slow in the browser. The project compares its results with those of compilers, parsers and other tools on 27 sample programs in nine languages. Ruby and Oracle PL/SQL lack that independent check. On one large C# project, DNN Platform, the scanner reported 20,971 connections and the compiler found 24,837. They agreed on 20,392. [See the results and limitations](docs/guides/what-you-can-rely-on.md).

[Getting started](docs/guides/getting-started.md) · [Using the map](docs/guides/visualizing-codebase.md) · [Investigating a change](docs/guides/tracing-impact.md) · [Project history](AI-Agent-Workspace/AgentSessionHistory/README.md)

One person develops Live Documentation with AI coding agents. The project isn't open to contributions yet. [MIT license](LICENSE).
