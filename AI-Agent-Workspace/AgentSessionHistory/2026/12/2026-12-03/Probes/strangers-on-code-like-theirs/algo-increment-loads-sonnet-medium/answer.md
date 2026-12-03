Here is what the map shows, with one gap: I didn't see the very top of the AL-Go-Helper.ps1 dependency list, so its first entries may be missing. I ran out of time before scrolling back up.

**Level 1: what `IncrementVersionNumber.ps1` loads**
- `Actions/.Modules/ReadSettings.psm1`
- `Actions/AL-Go-Helper.ps1`
- `Actions/IncrementVersionNumber/IncrementVersionNumber.psm1`

**Level 2: what those load in turn**
- **`ReadSettings.psm1`** loads `Actions/.Modules/DebugLogHelper.psm1`.
- **`IncrementVersionNumber.psm1`** loads `Actions/Github-Helper.psm1`.
- **`AL-Go-Helper.ps1`** loads these (the first few entries were cut off):
  - `Actions/.Modules/DebugLogHelper.psm1`
  - `Actions/.Modules/ReadSettings.psm1`
  - `Actions/Github-Helper.psm1`
  - `Actions/TelemetryHelper.psm1`

For level 1, the map's dependency list for `IncrementVersionNumber.ps1` was fully visible. The map calls these dependencies, and I treated them as the files the script loads. It lists the functions used from each file, not whether the file is imported or dot-sourced.

I didn't look at anything deeper than two levels. Nothing was copied to the clipboard.
