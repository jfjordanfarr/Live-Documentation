`Invoke-Rollout.ps1` loads `modules/Rollout.Steps/Rollout.Steps.psd1`, the module manifest. The plan function, `Get-RolloutPlan`, is written in `modules/Rollout.Steps/Rollout.Steps.psm1`.

I got this from the Local Map for `Invoke-Rollout.ps1`. The map shows the script connected to the `.psd1`, and that manifest's "Internals" link leads on to the `.psm1`. The `.psm1` lists `Get-RolloutPlan` along with `Select-Pending…`, `Invoke-RolloutStep` and `Format-R…`. The map truncates the last two names, so I couldn't read them in full.

I didn't open the files themselves, so the "loads" part rests on the map's links, not on the script's own text.
