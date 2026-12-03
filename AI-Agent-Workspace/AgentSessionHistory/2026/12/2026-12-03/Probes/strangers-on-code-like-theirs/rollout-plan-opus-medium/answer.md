`Invoke-Rollout.ps1` loads `modules/Rollout.Steps/Rollout.Steps.psd1`. The function that builds the plan, `Get-RolloutPlan`, is written in a different file: `modules/Rollout.Steps/Rollout.Steps.psm1`.

On the map, the script's connection goes into the `.psd1` file, and the `.psd1` links on to the `.psm1`. In PowerShell terms, the `.psd1` is the module manifest that gets loaded, and it points to the `.psm1` where the code lives. `Get-RolloutPlan` is listed in the `.psm1`, described as "Plans a rollout: a copy, a restart and a verification for each target."
