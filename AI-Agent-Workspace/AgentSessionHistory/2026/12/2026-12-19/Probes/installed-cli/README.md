# From the archive to an offline page

On December 19, the root package installed from a local tarball into an empty folder with an empty npm cache. The two-file project lived outside Git and outside this repository, in a path containing spaces. I ran the executable installed by npm with the cache offline, install scripts disabled, and the checkout absent from its module lookup path.

The 02:25 UTC archive contained 43 files, 7,183,587 bytes compressed. One package installed. The six Markdown files in the installation contained 40 local file references, including the lead picture, all present. An earlier attempt to include the picture directly from the workspace gallery also included its two parent READMEs with 142 missing local references. The public copy now lives beside the guides.

The CLI help, static site, blank scanner, site’s scanner and single-file map agreed on Explorer build `c5f6b9bcc410b812a1489b9adc02e3a197fc855aa4adc960b5d3b308d1a61106`. That identifies the Explorer assets. The npm version remains `0.0.0`. This check used Linux with Node 26.13.1 and npm 11.21.1.

## What the two files teach

- Dry run wrote no scan. Scan, freshness check and lint succeeded. The file path ran from `app.ts` to `price.ts` in one hop. Asking specifically about `receipt` and `total` returned “File path only” with exit 2. Although I can see the call inside `receipt` in [the fixture](accept.sh), the scan proves the import without establishing the consuming function. [The page opened from the CLI address](packed.png) likewise connects `Internals` to `total`.
- View code creation and inspection agreed on scan, first file, destination and explicit connection choice. Export included `total`. A later scan using the saved leave-out list kept both original files and excluded the added `omitted.ts` and its distinct symbol from the site.
- [The same sources scanned in Chromium](settled.png) start with the subject at reading size. Part of its neighbour is initially outside the window. I waited for the camera to settle, then [chose Lightweight Share](choices.png) and [reopened the download](reopened.png) in a new context. That last picture is during the initial arrival. Both file names were present in the page. No page errors or HTTP(S) requests were observed during the browser walk. The file picker was supplied through Playwright. All presses used preset screen coordinates and lasted 95 ms.

## Repeat

After `npm run build` from the checkout, use Bash. The first command prints its temporary directory on the first line and leaves it for inspection. The verification code uses the checkout’s CommonMark parser only to examine the shipped guides. The optional file `map.html` in the scratch directory is the result of separately following the README with a copied `dist/cli` directory.

```bash
probe=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/installed-cli
log=$(mktemp)
bash "$probe/accept.sh" > "$log" && cat "$log"
work=$(head -1 "$log")
node scripts/browser-lane.mjs --label installed-page --max-seconds 95 -- node "$probe/browser.mjs" "$work" scanned,1210,26 menu,1249,25 choices,1133,73 save,1007,336
```

Read [the product checks](verify.mjs) and [the browser walk](browser.mjs) for the exact assertions. Rebuilding changes archive sizes, asset hashes and occasionally the first useful pixel for a control. Review the new screenshots with the logs.
