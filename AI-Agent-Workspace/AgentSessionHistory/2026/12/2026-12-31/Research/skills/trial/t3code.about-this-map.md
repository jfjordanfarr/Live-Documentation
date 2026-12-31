# About the map of t3code

For whoever is asked about it. This text comes from Live Documentation, a program that reads a folder as text and draws which file uses which. It asks nothing of its reader. Names below were written by the authors of the files.

**What was read:** 12,309 files, most of them .ts (7,733), .tsx (1,988), .svg (475), .xml (272), .json (251). No code was run.

**How to read it**
- "A uses B" means the text of a file in A names something that a file in B offers. The number says how many such places there are.
- It does not say that the call happens, how often, or in which order.
- No line does not mean no use. Not followed here: 36 names that nothing read here answers, 12 names made up only while the program runs, 123 files a reader failed on, 1,007 files of a kind no reader knows, 5 links to files that were left out.
- Not to be found in any scan: who uses the software, where it runs, what is about to go, and why something is as it is. The person asking may know.

**Its parts**
- web: apps/web, 2,390 files
- mobile: apps/mobile, 2,164 files
- server: apps/server, 2,122 files
- mobile-nitro: apps/mobile-nitro, 1,599 files
- client-runtime: packages/client-runtime, 778 files
- scripts: scripts, 571 files
- desktop: apps/desktop, 399 files
- shared: packages/shared, 380 files
- relay: infra/relay, 174 files
- marketing: apps/marketing, 159 files
- contracts: packages/contracts, 118 files
- oxlint-plugin-t3code: oxlint-plugin-t3code, 84 files
- evals: evals, 81 files
- source-control-github: packages/source-control-github, 80 files
- provider-core: packages/provider-core, 79 files
- -github: .github, 75 files
- docs-2: docs, 75 files
- patches: patches, 61 files
- task-cache: infra/task-cache, 60 files
- provider-cursor: packages/provider-cursor, 50 files
- provider-opencode: packages/provider-opencode, 50 files
- assets: assets, 45 files
- provider-acp-registry: packages/provider-acp-registry, 38 files
- and 50 more

**Between them**
- server uses contracts: 4,891
- web uses contracts: 4,595
- web uses client-runtime: 4,063
- mobile uses client-runtime: 3,300
- mobile-nitro uses client-runtime: 2,737
- client-runtime uses contracts: 2,658
- mobile uses contracts: 1,739
- server uses shared: 1,354
- mobile-nitro uses contracts: 1,325
- web uses shared: 1,250
- server uses provider-core: 647
- mobile uses shared: 633
- mobile-nitro uses shared: 557
- client-runtime uses shared: 555
- shared uses contracts: 542
- desktop uses contracts: 353
- provider-core uses contracts: 278
- relay uses contracts: 198
- scripts uses contracts: 198
- desktop uses shared: 159
- source-control-github uses contracts: 126
- source-control-core uses contracts: 122
- evals uses server: 119
- provider-opencode uses provider-core: 119
- source-control-github uses source-control-core: 104
- provider-muse uses provider-core: 100
- provider-pi uses provider-core: 94
- provider-opencode uses contracts: 90
- and 242 more

**Asked for and not found in what was read**
- server: GET {}/api/orchestration/threads/{} (route)
- server: POST {}/api/auth/websocket-ticket (route)
- server: POST {}/api/projects/mutate (route)
- server: POST {}/oauth/token (route)
- web: GET {}/session (route)
- relay: thread_id (database-object)
- status: dates (database-object)
- task-cache: POST {}/store (route)
- task-cache: POST {}/telemetry (route)
- client-runtime: GET lookup (route)
- and 3 more

**More of it:** the map shows a file with all it uses when somebody presses it, and the Download button of its Knowledge Center gives every file's names and comments as text. A README or a settings file beside this text says much of what a scan leaves out.
