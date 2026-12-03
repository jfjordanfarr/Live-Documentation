`Restore-DbaDatabase` uses `Get-DbaBackupInformation` to find out what's in the backup files, and `Get-DbaBackupInformation` uses `Read-DbaBackupHeader` to read them.

The files:
1. **Restore-DbaDatabase.ps1** (`public/Restore-DbaDatabase.ps1`)
2. **Get-DbaBackupInformation.ps1**
3. **Read-DbaBackupHeader.ps1** (`public/Read-DbaBackupHeader.ps1`)

I got this from the map's path finder, which traced Restore-DbaDatabase.ps1 → uses → Get-DbaBackupInformation.ps1 → uses → Read-DbaBackupHeader.ps1 ("Path found: 3 files"). The map didn't show the folder for Get-DbaBackupInformation.ps1. The other two are in `public/`, so it's probably there as well.
