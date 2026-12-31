<h1 align="center">Live Documentation</h1>

<p align="center"><b>Walk through your software.</b><br>Point it at a folder. Go in through a wall, down to a single function, and out again.</p>

<p align="center"><a href="https://jfjordanfarr.github.io/Live-Documentation/?scene"><img src="docs/films/enter.webp" width="100%" alt="From above, a white building stands on a blue field among black ones. The picture goes in through its wall, into a room full of glowing bodies, into one of them, and ends on a card with the functions of one file and the lines that join it to its neighbours. Then it goes all the way out again."></a></p>

**[Walk through this repository](https://jfjordanfarr.github.io/Live-Documentation/?scene)** · **[Scan a folder of yours](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html)**, in Chrome or Edge, with nothing to install. Your files are read on your machine and are sent nowhere.

> I just want to be able to show non-software people what I do and they can _see it_ the way I understand it.

## See who uses what

<a href="https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IGcDGBDAdlE0BGATAZtkgIxIjwoIDWUoCArtgFYCmSALpgA4pJUoBzFggD0LNAICWaFiIQAnJCIA2ksCwC0uAPZJRCFAFsWAOSMsAdOwTkQACxbLcUANogefQcLETpshUqq6lq6+uZmxlY2ALoAvvAI7CjynJCgXJIc9PIsmKjyuDaxsUA"><img src="docs/films/touches.webp" width="100%" alt="A card for the file sameName.ts in the middle, the files it uses on its left and the files that use it on its right, joined name by name. The pointer rests on one after another, and the rest steps back."></a>

On the left is what a file uses. On the right is who uses it, name by name. [Open this one](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IGcDGBDAdlE0BGATAZtkgIxIjwoIDWUoCArtgFYCmSALpgA4pJUoBzFggD0LNAICWaFiIQAnJCIA2ksCwC0uAPZJRCFAFsWAOSMsAdOwTkQACxbLcUANogefQcLETpshUqq6lq6+uZmxlY2ALoAvvAI7CjynJCgXJIc9PIsmKjyuDaxsUA).

## Ask how one thing reaches another

<a href="https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIShATgJYAOxSA9ADbVj4C0AJgPaGYBbfADtiCYtR7DGAcxH5K4-ADoGIeAAt8zLlADa5KnQYs2nXvyGjxk6XOEKlqpCAC68YjzK0EhFAjkmERlqB0YkSkJTdm4+JhlFWg1nEABfeCQxSlJIUFpqEkxKfDJCBEouF3hyxWE5XUgQADNmHgB3NNSgA"><img src="docs/films/path.webp" width="100%" alt="Somebody types graph.ts into Path to. Five cards line up from left to right, and a line runs through all of them."></a>

[Open this path](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIShATgJYAOxSA9ADbVj4C0AJgPaGYBbfADtiCYtR7DGAcxH5K4-ADoGIeAAt8zLlADa5KnQYs2nXvyGjxk6XOEKlqpCAC68YjzK0EhFAjkmERlqB0YkSkJTdm4+JhlFWg1nEABfeCQxSlJIUFpqEkxKfDJCBEouF3hyxWE5XUgQADNmHgB3NNSgA).

## Walk from system to system

<img src="docs/films/payment.webp" width="100%" alt="Six buildings on two fields, the cloud and a company's own machines. A small card tells a payment's way, and with each press the picture goes into the next building, down to the file that does the work, and out along the wire to the next.">

One small text file names your systems. The wires between them are found in the code. A story leads somebody through, at their own pace.

## Put your own beside it

<a href="https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html"><img src="docs/films/plant.webp" width="100%" alt="A white building called Portal stands alone. The pointer rests on the ground beside it and four spots light up. Clear glass rises there, a folder is chosen, and the glass becomes a second building, Gateway. A dashed line joins the two."></a>

Press a free spot, choose a folder, and it stands there, with the calls between the two found. [Try it with a folder of yours](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html).

## Watch it grow, and hear it

<a href="https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2025-10-16"><img src="docs/films/grow.webp" width="100%" alt="An empty room fills with small glowing balls that gather into bodies, day by day, and light up where something changed."></a>

This repository from October 2025 to today, about 2,000 changes. Every file has a note of its own. [Press play and turn the sound on](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2025-10-16), or press **How it came to be** and be told in ten steps.

## Ask at the command line

The same facts, for scripts and coding agents.

```console
$ live-documentation inspect --from scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/graph.ts
Path from scripts/live-documentation/generate.ts to packages/engine/src/live-docs/graph.ts, 4 hop(s): each file uses the next.
  1. scripts/live-documentation/generate.ts uses packages/generator/src/generator.ts: LiveDocGeneratorResult, generateLiveDocs
  2. packages/generator/src/generator.ts uses packages/engine/src/live-docs/core.ts: analyzeSourceFile
  …
```

There is no npm release yet. With Node.js 26, build it from source, then make a map of any project in one file that you can hand to somebody:

```bash
git clone https://github.com/jfjordanfarr/Live-Documentation.git && cd Live-Documentation
npm ci --ignore-scripts && npm run build
node dist/cli/live-documentation.cjs scan --workspace ../my-project --stored-form ../project.fpk
node dist/cli/live-documentation.cjs pack --from-stored-form ../project.fpk --single-file ../map.html --read-only
```

The whole scan travels in that file, also what the picture does not show. [What you share](SECURITY.md#local-scans-and-sharing).

## What you can rely on

- **Your code is read as text.** It is never built or run, nothing is sent anywhere, and no model writes any of the facts. [Check it yourself](SECURITY.md).
- **What it reads is measured against each language's own compiler,** and every known miss is written down.
- **Where it cannot know, it says so.** [What went unread here](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKwC+8kBcECcd0QAHASwGMcBXfAUyhAroDsc78QMMg).

TypeScript, JavaScript, C#, Python, Java, Go, Rust, C, C++, Ruby, PowerShell, SQL, ASP.NET, HTML and CSS: [each with a live example](docs/guides/languages.md). [What you can rely on, and what is still rough](docs/guides/what-you-can-rely-on.md).

## Read on

[Getting started](docs/guides/getting-started.md) · [The Explorer's views](docs/guides/visualizing-codebase.md) · [What a change will touch](docs/guides/tracing-impact.md) · [Every command](docs/guides/cli-reference.md) · [Where it is going](docs/vision.md)

Built by one person working with AI coding agents. [The whole record of that work](AI-Agent-Workspace/README.md) is in here too. Not open to contributions yet. MIT licensed.
