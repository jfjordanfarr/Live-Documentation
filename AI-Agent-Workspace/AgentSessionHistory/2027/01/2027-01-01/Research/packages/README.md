# Do packages that use one another have a line between their files?

Found by accident on January 1, 2027. The new way to ask a saved map from the command line was tried on ripgrep, with the question how its program reaches its matcher. The answer was "No path found, either way", and below it "Nothing reported unread on the 38 files a path could pass through". Both are wrong: ripgrep's own library `grep` joins the two.

That library is six lines like `pub extern crate grep_matcher as matcher;`. The Rust reader knew `use` and did not know `extern crate`, and a reader says nothing of a construct it does not know.

## The check

A package's manifest says which other packages of the repository it uses. The readers of the code find the same uses by themselves. So the two check each other: [ask.mts](ask.mts) takes each use between two manifests of a scan and looks for at least one line from a file of the one package to a file of the other.

`npx tsx --tsconfig tsconfig.base.json ask.mts <scan.fpk>…`

| | Uses between packages | No file behind them, before | After |
| --- | ---: | ---: | ---: |
| ripgrep | 18 | 6 | 0 |
| Prometheus | 5 | 5 | 1 |
| BugNET | 56 | 17 | 8 |
| T3 Code | 212 | 4 | 4 |
| This repository | 13 | 1 | 0 |
| Json.NET, Brain Simulator, Online Boutique | 6 | 0 | 0 |

The other nine examples have no package that uses another.

## What was missing

- **Rust: `extern crate a as b`.** It is now a use of the crate, and a path through `b` is followed into it, also where the whole crate knows `b` because its root names it.
- **Go: an import from another module of the repository.** Prometheus keeps an example with a `go.mod` of its own and `replace github.com/prometheus/prometheus => ../../..`. Only the file's own module was looked in. Now a required module is, where a `replace` says or under the path its own `go.mod` gives. Our own fixture for manifests had the gap since November, in the part the test did not look at.
- **JavaScript: a package whose file only a build writes.** Prometheus builds `codemirror-promql` twice, into `dist/esm` and `dist/cjs`, and the way back from there to `src` was not known. `lezer-promql` is generated from a grammar and has no source to lead to; an import of it now leads to its `package.json`, where the name it uses is declared.
- **.NET: the classes a configuration file names.** `<add name="SqlDataProvider" type="BugNET.Providers.DataProviders.SqlDataProvider, …">` is how ASP.NET is told which class to make for a provider, a module, a handler or a section. Nothing read those names. In BugNET they are the only connection between the site and seven of its projects.

## What is left, looked at by hand

- Prometheus: the one left is the generated parser. Its line goes to the manifest, which the script leaves out.
- BugNET: two modules are commented out in `Web.config`, and the other six are references no file uses.
- T3 Code: two of the four are only an order to build in, and two are native modules found by their folder.

So a use that no file stands behind is now a fact about the repository, in the repositories looked at. It could be shown as one. Nobody has asked for that.

## And the time a scan takes

Timing these scans showed that T3 Code (12,309 files) took three and a half minutes, the same with everything cached as with nothing. Half of it went into one check: whether a cached fact names a file that was left out of the scan. It compiled each pattern of the configuration anew for each of half a million paths, and asked git's list about each of a path's folders each time. Both are now kept, and a clean path is looked up without normalising it first. A second scan takes about a minute, and the result is the same to the byte.
