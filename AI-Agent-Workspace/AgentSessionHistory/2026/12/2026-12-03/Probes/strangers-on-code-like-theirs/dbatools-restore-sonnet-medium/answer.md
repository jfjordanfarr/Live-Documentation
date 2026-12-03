Restore-DbaDatabase uses Get-DbaBackupInformation to find out what is in the backup files. Get-DbaBackupInformation in turn uses Read-DbaBackupHeader to read them.

The files are:
- `public/Restore-DbaDatabase.ps1`
- `public/Get-DbaBackupInformation.ps1`
- `public/Read-DbaBackupHeader.ps1`

I read this from the dependency graph. I did not open the source code. Both links show in the graph. Restore-DbaDatabase sits next to Get-DbaBackupInformation, and Read-DbaBackupHeader sits one step upstream of Get-DbaBackupInformation. The graph's lines were tangled, so I couldn't trace each link on its own line. Restore-DbaDatabase also uses other commands, such as Select-DbaBackupInformation and Test-DbaBackupInformation, but those aren't the ones that read the backup files.
