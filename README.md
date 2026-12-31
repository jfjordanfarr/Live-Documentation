<h1 align="center">Live Documentation</h1>

<p align="center"><b>A file explorer that shows what the files do.</b></p>

<p align="center"><a href="https://jfjordanfarr.github.io/Live-Documentation/?scene"><img src="docs/films/enter.webp" width="100%" alt="From above, a white building stands on a blue field among black ones. The picture goes in through its wall, into a room full of glowing balls, into one of them, and ends on a card with the functions of one file and the lines that join it to its neighbours. Then it goes all the way out again."></a></p>

For years I've told people that software is just writing: you describe something so precisely that it exists. That's hard to see in a folder window, where every file is an icon with a name under it.

Live Documentation shows what a program's files look like, what they do with one another, and how they change. Above, it is looking at itself, at the more than 2,000 files it is made of. **[Go in](https://jfjordanfarr.github.io/Live-Documentation/?scene)** and open any of them.

Or **[give it a folder of yours](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html)**, in Chrome or Edge. There's nothing to install, and your files are read on your own computer and sent nowhere.

## What a file looks like

<a href="https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIADgoSggOb5ID0+AdrQJYv6NIBOhjADbsw+ALQATAPaEmSBAFt8AOUX4AdMSQh4AC3yCJUANoUqNek1YcuPfkJHjpsnmtVLN2gLoBfeEmIEXlJIUHJ2EkxefDJCIIltHx8gA"><img src="docs/films/touches.webp" width="100%" alt="A card for the file sameName.ts in the middle, the files it uses on its left and the files that use it on its right, joined name by name. The pointer rests on one after another, and the rest steps back."></a>

From outside, a file is a small glowing ball among the others in its folder. Go nearer and it opens into a card like the one in the middle here, with a few words from whoever wrote it and the things in it that other files may use. Left of it stand the files it needs, and right of it the ones that need it.

## What files do

<a href="https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IGcDGBDAdlEATAZkg7CtAEwCmI8KCA1lKAgK4BGAVqUgC6YAOKS1KAOakEAelIAPbgBsA9gCdS80QnlJRSaQEtSaDitRo0SgLS6O8gJ4A6DggogAFqWlYoAbRC9+QkeKlyisqq6po6egboxvJmela29gC68ByyPHwCwmK6glrGKmqi2mCkJliySGIoWCjcHEpiLAiyaNa88nYJIAC+8AgcKB10XlqcDIqYqPJY9t3dQA"><img src="docs/films/path.webp" width="100%" alt="Somebody types the name of a second file into Path to. Five cards line up from left to right, and a line runs through all of them."></a>

Mostly, they use each other. So you can get from one to another, the way a few films will get you from any actor to Kevin Bacon.

Say one of the JSON files in your folder holds a password. Start at `scanner-entry.ts`, the page you'd give the folder to, and ask for the way to `json.parts.ts`, which takes such files apart. Four others line up between them, and the last in the row says what becomes of the password: "A value itself is never kept: it may be a secret, and a scan travels." **[Follow it yourself](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IGcDGBDAdlEATAZkg7CtAEwCmI8KCA1lKAgK4BGAVqUgC6YAOKS1KAOakEAelIAPbgBsA9gCdS80QnlJRSaQEtSaDitRo0SgLS6O8gJ4A6DggogAFqWlYoAbRC9+QkeKlyisqq6po6egboxvJmela29gC68ByyPHwCwmK6glrGKmqi2mCkJliySGIoWCjcHEpiLAiyaNa88nYJIAC+8AgcKB10XlqcDIqYqPJY9t3dQA)**.

## How files change

<a href="https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2025-10-16"><img src="docs/films/grow.webp" width="100%" alt="An empty room fills with small glowing balls that gather into bodies, day by day, and light up where something changed."></a>

This folder held thirty files of plans and no program on its first day, October 16, 2025. **[Press play](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2025-10-16)** and it swells all autumn, until in February whatever can't say why it exists is thrown out, 146 files in two days. Then it lies still for half a year, because the agents that were building it couldn't see what they had built. [The whole story](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IGcDGBDAdlEATAZkg7CtAEwCmI8KCA1lKAgC4D2ATgJ50gMCWDANuUggAEkwDuAAl4TUAW1ITmEgEbl4jUgAcoABgC+e9QxQsGnTdyQMAri0EgxrPlhAGgA) has ten steps.

Turn on the sound as well: every file has its own note, and I recognize a change when I hear it again.

## Ask it why

Every file of the program has to say at its top why it exists, so when you wonder about something it does, the file that decides it can tell you.

| You may wonder | The file says |
| --- | --- |
| Why does a ball stand where it does? | [`grow.ts`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IGcDGBDAdlEATAZkg7CtAEwCmI8KCA1lKAgK4BGAVqUgC6YAOKS1KAOakEAelIAPbgBsA9gCdS80QnlJRSaQEtSaDiqS7SolPPnphowfNkB3AHQcEFEAAtS0rFADaIXvyERcSk5RWVVdU0dPQMjEzMLY2s7R2cAXQBfeAQOUy5IUG4tTgZFTFR5LGcMjKA): "what uses one another draws near, the nearer the more it is used; what does not keeps its distance" |
| Can a stranger's folder do something to my computer? | [`gitRunner.ts`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IGcDGBDAdlEATAZkg7CtAEwCmI8KCA1lKAgK4BGAVqUgC6YAOKS1KAOakEAelJpBASzSlRCAE5JRHAPaqANjMGjpHAEoM0shQDoOCCiAAWpDVigBtEL35CR4yTLmLlazdq6UgZGJuaWALoAvvAIHCgKXJCg3FKcDArkkCCoCliWUVFAA) is there "so that a scanned folder can never make git start a program of the folder's own choosing, reach a network, or write into the folder" |
| Does no line mean there's no connection? | [`pathfind.ts`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IGcDGBDAdlEATAZkg7CtAEwCmI8KCA1lKAgK4BGAVqUgC6YAOKS1KAOakEAelJpBASzSlRCAE5JRAGylhSAWiwB7JGN4cAFjhlYAdBwQUQR0iqxQA2iF78hI8ZJlzFytRraegYoxqZoFlYgALoAvvAIHCgKXJCg3FKcDArkkCCoCljWsbFAA) also names [what couldn't be read](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKwC+8kBcECcd0QAHASwGMcBXfAUyhAroDsc78QMMg), "so that "no path found" is never read as "no connection"" |
| Who wrote the music? | [`tune.ts`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IGcDGBDAdlEATAZkg7CtAEwCmI8KCA1lKAgK4BGAVqUgC6YAOKS1KAOakEAelIAPbgBsA9gCdS80QnlJRSaQEtSaDiqS7SK2QzRZRHM6QB0HBBRAALUtKxQA2iF78hI8VJyisqq6po6egZGJmYWVmi29iAAugC+8AgcKPJckKDcWpwMipio8lgOqalAA): "nobody writes a scale or a tune, several things that are measured pull at once and what gives up least is what one hears" |

And [the conversations it all came out of](AI-Agent-Workspace/AgentSessionHistory/README.md) are in this repository too, from the first day on.

## If you write software

Then you carry a picture like this in your head already, up to the size where it stops fitting. Here nobody has to draw it. The lines are found in TypeScript, JavaScript, C#, Python, Java, Go, Rust, C, C++, Ruby, PowerShell, SQL, ASP.NET, HTML and CSS, and between two programs when you put the second folder down beside the first.

<a href="https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html"><img src="docs/films/plant.webp" width="100%" alt="A white building called Portal stands alone. The pointer rests on the ground beside it and four spots light up. Clear glass rises there, a folder is chosen, and the glass becomes a second building, Gateway. A dashed line joins the two."></a>

No language model has a say in that. In nine languages the lines are checked against what a compiler or parser finds in the same sample programs, and [every difference is on a list](docs/guides/what-you-can-rely-on.md). Where the text doesn't settle a connection, none is drawn.

Most of the newer tools that map code are there to save an AI agent some reading. An agent can use this one too, at the command line, but I'm making it for whoever has to understand the software.

There's no npm package yet, but with Git and Node.js 26 you can build it. As cloned here it leaves out almost 2 GB of pictures from the record of how it was made:

```bash
git clone --filter=blob:none --sparse https://github.com/jfjordanfarr/Live-Documentation.git
cd Live-Documentation && git sparse-checkout add packages scripts
npm ci --ignore-scripts && npm run build
```

Then read a folder of yours and make its map, or ask this one for the way you followed above:

```console
$ node dist/cli/live-documentation.cjs scan --workspace ../my-project --stored-form ../project.fpk
$ node dist/cli/live-documentation.cjs pack --from-stored-form ../project.fpk --single-file ../map.html --read-only

$ node dist/cli/live-documentation.cjs scan
$ node dist/cli/live-documentation.cjs inspect --from packages/explorer/src/client/scanner-entry.ts --to packages/engine/src/live-docs/adapters/json.parts.ts
Path from packages/explorer/src/client/scanner-entry.ts to packages/engine/src/live-docs/adapters/json.parts.ts, 5 hop(s): each file uses the next.
  1. packages/explorer/src/client/scanner-entry.ts uses packages/explorer/src/client/scanner-ui.ts: OpenExplorerPayload, LiveDocsScannerHandle, ScannerController, createScannerController
  …
```

## Give it to somebody

Save the map as one HTML file, and a double-click opens it for somebody who would never scan a folder but has to decide something about the program in it. It holds the names, comments and connections of everything you scanned, so [look through it](SECURITY.md#local-scans-and-sharing) before you send it.

## What's still rough

The buttons are still being moved about, so a film here may be some days behind them. Ruby and SQL are read less well than TypeScript or C#, a very large folder takes its time in the browser, and several programs on one map is the youngest part of it all. [There's more](docs/guides/what-you-can-rely-on.md#what-is-still-rough).

[Getting started](docs/guides/getting-started.md) · [Everything the map can do](docs/guides/visualizing-codebase.md) · [What a change will touch](docs/guides/tracing-impact.md) · [Every command](docs/guides/cli-reference.md) · [Maps of other people's software](https://jfjordanfarr.github.io/live-documentation-examples/) · [Where it is going](docs/vision.md)

I build this alone, with AI coding agents, and it isn't open to contributions yet. MIT licensed.
