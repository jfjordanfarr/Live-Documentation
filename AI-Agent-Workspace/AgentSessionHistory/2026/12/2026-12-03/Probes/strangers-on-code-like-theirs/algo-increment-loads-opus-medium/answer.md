I got the first level complete, but only part of the second. My time in the browser ran out before I could open the dependency list for `IncrementVersionNumber.psm1`, so I don't know what that file loads.

One caveat: the map builds its dependency lists from which functions a file calls in other files. It doesn't record the actual `Import-Module` or dot-source lines, so these lists are a close stand-in for what gets loaded, not proof of it.

**Level 1: what `Actions/IncrementVersionNumber/IncrementVersionNumber.ps1` uses**
1. `Actions/.Modules/ReadSettings.psm1`
2. `Actions/AL-Go-Helper.ps1`
3. `Actions/IncrementVersionNumber/IncrementVersionNumber.psm1`

**Level 2: what those files use**
- **`ReadSettings.psm1`**
  - `Actions/.Modules/DebugLogHelper.psm1`
- **`AL-Go-Helper.ps1`**
  - `Actions/.Modules/DebugLogHelper.psm1`
  - `Actions/.Modules/ReadSettings.psm1` (also loaded directly at level 1)
  - `Actions/Github-Helper.psm1`
  - `Actions/TelemetryHelper.psm1`
- **`IncrementVersionNumber.psm1`**
  - Not checked. Its card on the map will show its dependencies.

Not counting `IncrementVersionNumber.psm1`'s own dependencies, six distinct files are involved: ReadSettings, AL-Go-Helper, IncrementVersionNumber.psm1, DebugLogHelper, Github-Helper and TelemetryHelper.
