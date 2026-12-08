# Partly-Read and Parse-Failed Files as Unsupported

**Status:** Current probe evidence (2026-12-08).  
**Scope:** Visual verification of partly-read C# file `tests/integration/programs/csharp/procedures-review-2/App/Procedures/LineSeparatorDirective.cs` (parse error on line 12) surfaced as `archetype: "unsupported"` across 2D Local Map (Dark and Paper palettes), Detail Panel, comparison against a plain no-reader unsupported file (`.gitattributes`), and 3D Local Map hollow sphere rendering.

![Partly-read unsupported contact sheet](./contact-sheet.jpg)

## What the Contact Sheet Shows

1. **2D Dark (`graphiteVivid`) — `LineSeparatorDirective.cs` + Detail Panel:** Card wears the receding `.local-file-unsupported` visual family with a full-strength (`opacity: 1`) `.local-parse-error` banner (`Parse error · line 12`), keeps its validly parsed symbols (`LineSeparatorDirective`, `Run`) and live wire to `dbo.LineSeparatorRun.sql`, and opens the Detail Panel showing archetype `Unsupported` plus the `UNREAD LINES: 12` callout (`Parse error on line 12: symbols and connections from unread lines may be missing.`).
2. **2D Paper (`paper`) — `LineSeparatorDirective.cs` + Detail Panel:** Same scene on light ground (`data-ground="light"`), styled exclusively through palette cue tokens (`--signal-cue`, `--signal-cue-rgb`, `--signal-cue-text`, `--text-strong`, `--text-normal`) with no hardcoded hues and no emoji.
3. **2D Comparison (Dark):** `.gitattributes` (plain no-reader unsupported: `Not supported yet`) beside `LineSeparatorDirective.cs` (partly-read unsupported: `Parse error · line 12`) and `dbo.LineSeparatorRun.sql` (normal read implementation card).
4. **3D Local Map (Dark):** Both `LineSeparatorDirective.cs` and `.gitattributes` draw as hollow neutral spheres matching `Unsupported` in the 3D legend, while `dbo.LineSeparatorRun.sql` draws as a solid implementation sphere wired to `LineSeparatorDirective.cs`.

## Live Computed WCAG Contrast Ratios

Measured in headless Chromium at `1440×900` (`data-lod="reading"`) against the composited card and Detail Panel backdrops (WCAG AA floor: `4.5:1`):

| Surface element | Dark (`graphiteVivid`) | Paper (`paper`) |
| --- | ---: | ---: |
| 2D card `.local-parse-error` (`Parse error · line 12`) | **8.73 : 1** | **8.85 : 1** |
| Detail panel `.unread-lines-row .path-label` (`Unread lines:`) | **9.25 : 1** | **8.17 : 1** |
| Detail panel `.unread-lines-value` (`12`) | **9.99 : 1** | **11.81 : 1** |
| Detail panel `.unread-lines-detail` (parse-error sentence) | **10.35 : 1** | **11.43 : 1** |
