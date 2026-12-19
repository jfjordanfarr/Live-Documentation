# Returning from the browser’s print preview

On December 15, opening real print preview [moved all five file cards 212 px](../../../../2026-12-15/Screenshots/print/README.md#cancel-and-continue) when the sidebar folded. Generating a PDF headlessly had missed that. The sidebar has since gone away.

On December 19 I opened [the client folder](../../../Screenshots/follow-a-file/start.txt) in a regular, resizable Chromium 149.0.7827.55 window at 1366 × 768. After Fit at (446,728), [Export to PDF](before.jpg) at (1298,24) offered [four landscape sheets](controls.jpg). I pressed Enter, saw [four pages in Chromium’s Save as PDF preview](preview.jpg), then sent Escape to the virtual desktop.

[Back on the map](after.jpg), focus returned to Export to PDF. The [recorded rectangles](cancel.json) of all 27 file cards matched exactly. The address, title and viewport stayed the same. Both print events fired, the temporary print drawing was removed and no page errors occurred. Each file measurement is the path, left, top, width and height in CSS pixels. The count of eight SVGs at `beforeprint` includes one inner drawing in each of four sheets.

This run observed no window resize event. It tests cancellation on this browser and screen, with the default paper setting and monochrome ink. It does not establish behavior on a browser that resizes during preview, after saving a PDF or when printing on paper.

## Replay

Serve the repository’s Explorer locally first. The [probe](dialog.mjs) uses Xvfb, ImageMagick’s `import` and Python with `python-xlib`. The outer desktop is 1480 × 960 to accommodate the browser’s own controls. The black border is outside the application. The script takes the same view code directly from this archive.

```sh
d=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/printing/cancel
out=$(mktemp -d)
node scripts/browser-lane.mjs --label cancel --max-seconds 45 -- node "$d/dialog.mjs" http://127.0.0.1:18782 "$out"
```

The 2,104-file working copy served at 02:52 UTC included uncommitted changes. Its SHA-256 was `64a1108eaeca1e6c1fd939874f1c2fc2da4ebef39d620942755cf3dabfbbb21b` for `static/index.js` and `cd83709cfa077c5f05fdb3e3d7092064b78693fc690a169be5e48d48615c21e7` for `explorer-data.json`.
