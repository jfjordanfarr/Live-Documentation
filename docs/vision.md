# Live Documentation

**Live Documentation puts the explorer back in file explorer.** Point it at a folder and see how the files work together. Follow a connection until you understand it. Give someone else a view that lets them see what you saw.

Software can grow faster than anyone can keep it in their head. A hand-drawn diagram starts going stale the day someone draws it. A scan can keep up with the files. A person can explain why pieces of the business belong together, including the ones whose files we will never have. We need both.

## Who looks at it

A colleague wants to see where a payment goes. A developer needs to know which callers a change could break. Someone returning to a large project wants to recognize its shape again. An agent or a pipeline needs to ask the same questions from the command line. None should need to set up a project, run its code or annotate its files before getting a useful answer.

## One model at every scale

A thing offers something, another uses it, and the connection has a reason we can show. A file offers a function. A service offers an endpoint. A connection between two folders can be opened to see the files behind it. A network zone can group systems without claiming that they communicate.

Try the [payments estate](../tests/integration/programs/csharp/estate/board.md). The gateway and the hub sit in different places on the board. The client in [Web.config](../tests/integration/programs/csharp/estate/Gateway/Web.config) names an address that the service in [App.config](../tests/integration/programs/csharp/estate/Hub/App.config) offers. A person placed the two systems and declared a tunnel between their networks. The scanner matched the addresses. Neither source tells us that a payment travelled through the tunnel.

That distinction should survive every step of the journey, all the way to the command line.

## Moving through the map

**Open a folder.** The Local Map starts with the files as it finds them. In [3D](architecture/explorer-3d-local-map.md) Structure shows what contains what and Flow shows how things connect. You can turn a cluster to see what lies behind it, look inside a folder and recognize larger patterns. In [2D](architecture/explorer-2d-local-map.md) what you pin is what you see. You can read file cards, open a name into what it is made of, down to its last plain types, and follow a wire to the exact row at the other end when the scan identifies it. Fade unrelated detail. Show where more is hidden.

**Make or open a board.** The [World Map](architecture/world-map.md) shows an estate from the outside. Its author chooses the systems, names, regions, positions and connections that matter to the story. The [board](architecture/boards.md) can include a database outside our reach or a service that is still a proposal. Wherever it points into a scan, the files supply evidence that can change as the software changes. The author should be able to keep the arrangement and revisit what needs confirming.

**Follow something through.** Opening a file asks about its neighbourhood. Following a particular connection asks about both ends and what joins them. The test of the [Explorer](architecture/explorer-shell.md) is whether you can go from that gateway crossing to its evidence, switch perspective, and come back to the same crossing without searching again. Layouts can move to make room. Keep what the reader is following recognizable in motion. A turn of the wheel to read a name should never change perspective by surprise.

**Check the limits.** The Knowledge Center lets you account for what was scanned, inspect entry points, see what they can reach, find disconnected groups and check what the readers could not understand. Unreached from these entries is different from unused. An unread file still belongs on the map.

## Where edges come from

- **Observed in files.** Imports, references, markup, configuration and SQL give us evidence of dependencies. Some connections identify both symbols. Others identify only files. A file-level reference alone cannot tell us which function, setting or heading made it.
- **Matched across systems.** An offered [opening](architecture/openings.md) can match a client by contract or configuration. Keep the basis of the match and the files behind it. A call with no known provider is worth seeing too.
- **Declared by a person.** A board can say what the sources cannot. Keep authorship visible. A suggestion needs confirmation. A disagreement with a later scan is a reason to look again.

These are claims about the evidence available. A build dependency, an address in configuration and traffic observed in a running system answer different questions. Live Documentation reads files as text and never builds or executes the software it maps.

## Delivery

[One analysis engine](architecture/engine-and-hosts.md) runs locally in the browser and in Node.js. No model, account or remote analysis service is required. It should work on a modest laptop, including in a place where the source must stay on that machine.

- Open the single scanning page from disk. Pick or drop folders, review what to leave out before any file contents are read, and explore. Save a portable copy to pass on or a blank page for the next scan.
- Use the [CLI](guides/cli-reference.md) to scan, inspect, check, compare, create a link or build a static Explorer site. A multi-file site needs only a static HTTP host. An editor can host the same Explorer.
- Each scan has one [stored form](architecture/stored-form.md), `scan.fpk`. It carries the observed facts, including descriptions read from the files themselves. Markdown is an export. The board adds the author's choices. The browser and the CLI should be able to answer from the same evidence, with [gaps in parity](parity.md) made explicit.

## Snapshots

Give a colleague a link or view code when they have the same map. Give them a filled, read-only copy when they need to take the map with them. A view tells the Explorer where to look. A snapshot carries the data to look at. Each copy should keep its own place, even when several are open side by side.

An optional [history](architecture/change-over-time.md) companion, `history.fpk`, lets a reader move through the changes in a scanned repository. We can ask when a service began offering a route. Knowing who used it then would require evidence from the other side at that time. Today's board cannot supply yesterday's answer.

## Where this stands

The scanning page, CLI, boards, static snapshots and Local Map history are available today. The [language readers](architecture/polyglot-adapters.md) cover TypeScript and JavaScript, C#, Python, Java, Go, Rust, C and C++, Ruby, PowerShell and SQL, along with markup, configuration, manifests and documents. Coverage varies within a language. A dependency we cannot resolve locally can still be named. A use a reader missed leaves no wire at all.

Independent navigation across local tabs, the provenance of detached scans on a combined board, and how a person records a confirmation for a particular date are still [open work](../AI-Agent-Workspace/Memory/direction.md#next).

## Correctness

Check the readers against independent tools such as compilers, parsers and indexers, and against hand-verified examples where needed. Keep known disagreements visible and investigate when they change. Check the picture as well. If a line seems to join the wrong two things, the reader has learned something false even when the stored facts are right.

The [design philosophy](design-philosophy.md) explains the trade-offs. [Internal tooling](internal-tooling.md) describes how to check them. The [project history](../AI-Agent-Workspace/Memory/narrative.md) tells how we got here.
