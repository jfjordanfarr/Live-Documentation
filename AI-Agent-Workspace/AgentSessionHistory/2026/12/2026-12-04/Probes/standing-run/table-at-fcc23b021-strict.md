# Proven on real repositories: the table

Run from 2026-12-04T22:56:24.763Z to 2026-12-04T23:17:08.979Z, by this repository at `fcc23b021e4667f2b56cfb91cb02f4ec1d1e8bd3`.
On linux x64, 20 processors, 64,238 MiB of memory, Node v26.13.1, git version 2.56.1.
Each scan was held to 8,192 MiB of resident memory, 2,048 MiB of heap and 1,800 seconds.

For every corpus, as a stranger types them, with nothing written into the corpus:

```
npm run live-docs:leave-out -- --workspace <corpus> --use-gitignore --write <run>/leave-out.txt --json
npm run live-docs:generate -- --workspace <corpus> --leave-out <run>/leave-out.txt --stored-form <run>/scan.fpk --stored-form-only
```

No score is given and none is implied: these are what the tool did and said. MiB is 1,048,576 bytes; memory is the largest process's peak, which is the scan's.

| Corpus | Ended | Seconds | Peak MiB | Kept | Left out | Mapped | Not mapped | Unsupported | Lines not read |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| dbatools | finished | 27.2 | 607 | 1,996 | 6 | 1,973 | 0 | 118 | 46 |
| azurestack-tools | finished | 3.7 | 559 | 314 | 0 | 274 | 0 | 73 | 9 |
| al-go | finished | 8.1 | 572 | 508 | 0 | 380 | 0 | 130 | 30 |
| tsqlt | finished | 3.4 | 557 | 471 | 0 | 465 | 0 | 109 | 3 |
| dnn-platform | finished | 76.6 | 1,210 | 10,914 | 26 | 10,750 | 0 | 1,632 | 20 |
| mojoportal | finished | 55.1 | 776 | 7,943 | 21 | 7,890 | 0 | 2,736 | 0 |
| utplsql | finished | 2.1 | 207 | 613 | 0 | 589 | 0 | 478 | 0 |
| bugnet | finished | 16.7 | 459 | 2,702 | 4 | 2,691 | 0 | 950 | 0 |
| appleseed | finished | 41.3 | 959 | 6,667 | 26 | 6,612 | 0 | 1,148 | 1 |
| subtext | finished | 12.8 | 353 | 2,739 | 155 | 2,716 | 0 | 210 | 0 |
| websitepanel-trunk | finished | 44.2 | 805 | 3,965 | 0 | 3,965 | 0 | 675 | 0 |
| websitepanel-svn | finished | 523.1 | 2,040 | 45,252 | 0 | 45,247 | 0 | 7,766 | 0 |
| news-articles | finished | 2.7 | 231 | 774 | 0 | 772 | 0 | 512 | 0 |
| eshop-modernizing | finished | 12.0 | 630 | 1,299 | 0 | 1,291 | 0 | 266 | 3 |
| blogengine | finished | 15.0 | 393 | 2,256 | 0 | 2,245 | 0 | 199 | 0 |
| lazywinadmin-powershell | finished | 2.9 | 553 | 178 | 0 | 167 | 0 | 7 | 8 |
| bitwarden-sql | finished | 2.6 | 245 | 787 | 0 | 786 | 0 | 2 | 0 |
| bitwarden-whole | finished | 183.0 | 957 | 8,906 | 3 | 8,715 | 0 | 417 | 9 |
| wcf-samples | finished | 17.0 | 320 | 4,206 | 0 | 4,206 | 0 | 1,001 | 0 |
| websitepanel-branches | finished | 132.0 | 1,344 | 12,194 | 0 | 12,194 | 0 | 2,109 | 0 |

*Kept* and *left out* are the leave-out preview's counts. Of the kept files the scan gives no doc to documents (Markdown, a readme, a licence) and lock files, which it reads as documentation, so *mapped*, what the stored form holds, is smaller by those and by the files it could not map. *Not mapped* is what the tool named as not mapped or not read; *unsupported* is its own count of the files whose docs say no reader read them, pictures, fonts and recordings apart. *Lines not read* counts the files whose docs say their reader could not read some of their lines.

## dbatools

Windows PowerShell 5.1: a module of about 840 function files and 770 Pester tests that talks to SQL Server. <https://github.com/dataplat/dbatools> at `067b215bf843ec3573a79226ac9d2b871d1440cb`; MIT, in license.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 27.2 s, 607 MiB at the peak, the machine's load average 2.7 when it began and 2.2 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 1,996 kept, 6 left out (version control: 0 files and 1 folder; the list's lines: 6 files and 1 folder), 1 folder not looked inside; 1.5 s.
- The scan took up 1,973 files and its stored form holds 1,973.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 54 .xml, 27 .yml, 22 .sh, 4 .txt, 3 Dockerfile, 2 .ps1xml, 1 .csv, 1 .example, 1 .gitattributes, 1 .gitignore, 1 .yaml, 1 CODEOWNERS.
- Read by a rule other than UTF-8: 8 as UTF-16, 13 as Windows-1252; not text: none.
- Left undrawn, as the readers say: loads whose path the text fixes but no file of the workspace holds, left unlinked: 4; dot-sources and imports whose path the text does not fix, left unlinked: 22; names several scripts create, left unlinked: 5.
- Held to 5 lines read by hand in the source: 1 true lines drawn, 0 false lines still drawn, 2 false lines no longer drawn, 2 expected lines still not drawn (known misses), no true line lost.

| File with lines its reader could not read | Lines |
| --- | --- |
| `.github/runners/controller/Modules/FleetCore/FleetCore.psm1` | 24-25 |
| `.github/runners/debug.ps1` | 52-102 |
| `.github/runners/reconcile-runner-fleet.ps1` | 16-17, 45 |
| `private/functions/Get-SqlDefaultPaths.ps1` | 28 |
| `private/functions/New-DbaLogShippingPrimaryDatabase.ps1` | 209 |
| `private/functions/New-DbaLogShippingSecondaryDatabase.ps1` | 173 |
| `private/functions/New-DbaLogShippingSecondaryPrimary.ps1` | 240 |
| `public/Add-DbaExtendedProperty.ps1` | 174-175 |
| `public/Backup-DbaDatabase.ps1` | 993-994 |
| `public/Connect-DbaInstance.ps1` | 1194, 1201, 1205 |
| `public/ConvertTo-DbaTimeline.ps1` | 186 |
| `public/Export-DbaReplServerSetting.ps1` | 133, 137 |
| `public/Find-DbaInstance.ps1` | 1-1144 (the whole file) |
| `public/Get-DbaAgentServer.ps1` | 131 |
| `public/Get-DbaClientProtocol.ps1` | 106 |
| `public/Get-DbaDatabase.ps1` | 411, 417, 540 |
| `public/Get-DbaDbMailProfile.ps1` | 139-140 |
| `public/Get-DbaExtendedProperty.ps1` | 155-156 |
| `public/Get-DbaExtendedProtection.ps1` | 135 |
| `public/Get-DbaNetworkActivity.ps1` | 105 |
| and 26 more, in the JSON | |

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .ps1 | 1,790 | 968 | 7,422 | 6,626 | 45 |
| .xml | 54 | 0 | 0 | 0 | 0 |
| .json | 31 | 16 | 0 | 0 | 0 |
| .yml | 27 | 0 | 0 | 0 | 0 |
| .sql | 25 | 10 | 160 | 11 | 0 |
| .sh | 22 | 0 | 0 | 0 | 0 |
| .psd1 | 4 | 1 | 2 | 1 | 0 |
| .txt | 4 | 0 | 0 | 0 | 0 |
| .psm1 | 3 | 3 | 903 | 902 | 1 |
| dockerfile | 3 | 0 | 0 | 0 | 0 |
| .png | 2 | 0 | 0 | 0 | 0 |
| .ps1xml | 2 | 0 | 0 | 0 | 0 |
| .csv | 1 | 0 | 0 | 0 | 0 |
| .example | 1 | 0 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 | 0 |
| .yaml | 1 | 0 | 0 | 0 | 0 |
| codeowners | 1 | 0 | 0 | 0 | 0 |

## azurestack-tools

Windows PowerShell 5.1: operators' scripts and modules for a Windows server product. <https://github.com/Azure/AzureStack-Tools> at `0e4a9f32c4677e2ee3b687032e0472b890a772b6`; MIT, in LICENSE.txt.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 3.7 s, 559 MiB at the peak, the machine's load average 2.2 when it began and 2.2 when it ended.
- The leave-out preview, seeded from the corpus's 0 ignore files: 314 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 1.3 s.
- The scan took up 274 files and its stored form holds 274.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 53 .xml, 8 .sh, 3 .conf, 3 .txt, 2 .service, 1 .dockerignore, 1 .list, 1 .yaml, 1 Dockerfile.
- Read by a rule other than UTF-8: 3 as UTF-16, 0 as Windows-1252; not text: none.
- Left undrawn, as the readers say: loads whose path the text fixes but no file of the workspace holds, left unlinked: 1; dot-sources and imports whose path the text does not fix, left unlinked: 1.

| File with lines its reader could not read | Lines |
| --- | --- |
| `Connect/AzureStack.Connect.psm1` | 36 |
| `DatacenterIntegration/Identity/setupadfs.psm1` | 67, 70, 78, 81 |
| `Deployment/asdk-installer.ps1` | 1553, 1830, 1832, 2205, 2212, 2215-2216, 2218, 2224, 2229, 2232 |
| `Deployment/asdk-prechecker.ps1` | 26, 33, 38, 44, 51, 57-68, 116-120, 123, 128, 134-138, 140, 145, 151, 158, 163, 169, 177-179, 188-199, 203, 208, 216, 219, 224, 231-233, 236, 241, 248-253, 256, 261, 268, 283, 288, 296-306, 316, 340, 348-388 |
| `Identity/AzureStack.Identity.psm1` | 134-142, 304-323 |
| `Identity/GraphAPI/GraphAPI.psm1` | 1273 |
| `InfrastructureBackupValidator/IBCAdapterClientPkg/InternalBackupUtils.psm1` | 458 |
| `Support/AzS_PoSh/AzS-PoSh-Environment.ps1` | 49-506 |
| `Support/scripts/Get-AzsSSLEndPoints.ps1` | 229 |

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .dll | 133 | 0 | 0 | 0 | 0 |
| .xml | 53 | 0 | 0 | 0 | 0 |
| .ps1 | 19 | 10 | 12 | 5 | 4 |
| .psm1 | 18 | 18 | 35 | 24 | 5 |
| .config | 8 | 0 | 0 | 0 | 0 |
| .json | 8 | 6 | 0 | 0 | 0 |
| .sh | 8 | 0 | 0 | 0 | 0 |
| .gif | 5 | 0 | 0 | 0 | 0 |
| .psd1 | 5 | 4 | 4 | 4 | 0 |
| .conf | 3 | 0 | 0 | 0 | 0 |
| .txt | 3 | 0 | 0 | 0 | 0 |
| .png | 2 | 0 | 0 | 0 | 0 |
| .service | 2 | 0 | 0 | 0 | 0 |
| .xlsx | 2 | 0 | 0 | 0 | 0 |
| .dockerignore | 1 | 0 | 0 | 0 | 0 |
| .list | 1 | 0 | 0 | 0 | 0 |
| .mp4 | 1 | 0 | 0 | 0 | 0 |
| .yaml | 1 | 0 | 0 | 0 | 0 |
| dockerfile | 1 | 0 | 0 | 0 | 0 |

## al-go

PowerShell: scripts dot-sourcing helpers and importing modules, run as build actions. <https://github.com/microsoft/AL-Go> at `403f36ab563291207687c513c8dedd93f683f8ce`; MIT, in LICENSE.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 8.1 s, 572 MiB at the peak, the machine's load average 2.2 when it began and 2.2 when it ended.
- The leave-out preview, seeded from the corpus's 3 ignore files: 508 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 1.4 s.
- The scan took up 380 files and its stored form holds 380.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 93 .yaml, 11 .yml, 7 .al, 4 .txt, 4 .xml, 4 CODEOWNERS, 3 .gitignore, 2 .code-workspace, 1 .gitattributes, 1 .proj.
- Left undrawn, as the readers say: dot-sources and imports whose path the text does not fix, left unlinked: 74; loads whose path the text fixes but no file of the workspace holds, left unlinked: 2.

| File with lines its reader could not read | Lines |
| --- | --- |
| `Actions/AL-Go-Helper.ps1` | 1175 |
| `Actions/AnalyzeTests/TestResultAnalyzer.ps1` | 68, 232, 482, 579 |
| `Actions/BuildPowerPlatform/BuildPowerPlatform.ps1` | 38, 42, 246 |
| `Actions/CreateReleaseNotes/CreateReleaseNotes.ps1` | 48 |
| `Actions/DeployPowerPlatform/DeterminePowerPlatformSolutionFolder.ps1` | 11 |
| `Actions/DetermineProjectsToBuild/DetermineProjectsToBuild.Action.ps1` | 80 |
| `Actions/DetermineProjectsToBuild/DetermineProjectsToBuild.psm1` | 505 |
| `Actions/GetWorkflowMultiRunBranches/GetWorkflowMultiRunBranches.ps1` | 39 |
| `Actions/Invoke-AlGoAction.ps1` | 9 |
| `Actions/MarkDownHelper.psm1` | 28 |
| `Actions/ReviewAgent/ReviewAgent.ps1` | 256 |
| `Actions/ReviewAgent/scripts/CommentPublishing.ps1` | 6, 178, 184, 212, 234, 355, 396, 405-407, 432, 476, 710 |
| `Actions/ReviewAgent/scripts/FindingDeduplication.ps1` | 17 |
| `Actions/ReviewAgent/scripts/GitHub.ps1` | 90 |
| `Actions/ReviewAgent/scripts/Invoke-CopilotPRReview.psm1` | 108-111, 119, 133, 137-140, 144, 149-152, 156, 160, 165, 167-168, 174-191, 199, 278, 669, 680-699 |
| `Actions/ReviewAgent/scripts/LoggingAndValidation.ps1` | 9 |
| `Actions/ReviewAgent/scripts/ReportParsing.ps1` | 45, 423 |
| `Actions/ReviewAgent/scripts/ReviewExecution.ps1` | 126 |
| `Actions/TelemetryHelper.psm1` | 104, 183, 215, 252, 287, 323 |
| `Actions/WorkflowPostProcess/WorkflowPostProcess.ps1` | 59 |
| and 10 more, in the JSON | |

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .ps1 | 172 | 74 | 990 | 979 | 25 |
| .yaml | 93 | 0 | 0 | 0 | 0 |
| .json | 49 | 42 | 2 | 1 | 0 |
| .psm1 | 26 | 26 | 142 | 141 | 5 |
| .yml | 11 | 0 | 0 | 0 | 0 |
| .al | 7 | 0 | 0 | 0 | 0 |
| .txt | 4 | 0 | 0 | 0 | 0 |
| .xml | 4 | 0 | 0 | 0 | 0 |
| codeowners | 4 | 0 | 0 | 0 | 0 |
| .gitignore | 3 | 0 | 0 | 0 | 0 |
| .code-workspace | 2 | 0 | 0 | 0 | 0 |
| .png | 2 | 0 | 0 | 0 | 0 |
| .config | 1 | 0 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 | 0 |
| .proj | 1 | 0 | 0 | 0 | 0 |

## tsqlt

SQL Server scripts: one object per file, procedures calling procedures; with PowerShell build scripts and a little C\#. <https://github.com/tSQLt-org/tSQLt> at `4a921d0dacfb1d66b3db124c58158c80e5e910e6`; Apache 2.0, in Build/License.txt.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 3.4 s, 557 MiB at the peak, the machine's load average 2.2 when it began and 2.1 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 471 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 1.3 s.
- The scan took up 465 files and its stored form holds 465.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 37 .sqlpromptsnippet, 11 .txt, 10 .XXXX, 10 .yml, 9 .sqlproj, 4 .bat, 4 .bicep, 4 .ssmssqlproj, 2 .sh, 2 .xslt, 1 .code-workspace, 1 .crt, 1 .editorconfig, 1 .gitignore, 1 .key, 1 .mssql2012, 1 .mssql2014, 1 .mssql2016, 1 .mssql2017, 1 .mssql2019, 1 .ssmssln, 1 .tdf, 1 .XML, 1 CNAME, 1 CODEOWNERS, 1 Dockerfile.
- Left undrawn, as the readers say: dot-sources and imports whose path the text does not fix, left unlinked: 3; names several scripts create, left unlinked: 78; loads whose path the text fixes but no file of the workspace holds, left unlinked: 1.
- Held to 11 lines read by hand in the source: 2 true lines drawn, 0 false lines still drawn, 5 false lines no longer drawn, 4 expected lines still not drawn (known misses), no true line lost.

| File with lines its reader could not read | Lines |
| --- | --- |
| `Build/SQLServerConnection.ps1` | 68 |
| `CI/AKS/docker/start.ps1` | 31, 37 |
| `tSQLtCLR/OfficialSigningKey/CreateBase64KeyFile.ps1` | 1 (the whole file) |

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .sql | 281 | 229 | 864 | 762 | 0 |
| .ps1 | 38 | 8 | 71 | 61 | 3 |
| .sqlpromptsnippet | 37 | 0 | 0 | 0 | 0 |
| .cs | 17 | 17 | 25 | 15 | 0 |
| .txt | 11 | 0 | 0 | 0 | 0 |
| .xxxx | 10 | 0 | 0 | 0 | 0 |
| .yml | 10 | 0 | 0 | 0 | 0 |
| .sqlproj | 9 | 0 | 0 | 0 | 0 |
| .bat | 4 | 0 | 0 | 0 | 0 |
| .bicep | 4 | 0 | 0 | 0 | 0 |
| .cab | 4 | 0 | 0 | 0 | 0 |
| .csproj | 4 | 4 | 3 | 0 | 0 |
| .ssmssqlproj | 4 | 0 | 0 | 0 | 0 |
| .pfx | 3 | 0 | 0 | 0 | 0 |
| .json | 2 | 2 | 0 | 0 | 0 |
| .sh | 2 | 0 | 0 | 0 | 0 |
| .xslt | 2 | 0 | 0 | 0 | 0 |
| .code-workspace | 1 | 0 | 0 | 0 | 0 |
| .crt | 1 | 0 | 0 | 0 | 0 |
| .doc | 1 | 0 | 0 | 0 | 0 |
| .docx | 1 | 0 | 0 | 0 | 0 |
| .editorconfig | 1 | 0 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 | 0 |
| .jpg | 1 | 0 | 0 | 0 | 0 |
| .key | 1 | 0 | 0 | 0 | 0 |
| .mssql2012 | 1 | 0 | 0 | 0 | 0 |
| .mssql2014 | 1 | 0 | 0 | 0 | 0 |
| .mssql2016 | 1 | 0 | 0 | 0 | 0 |
| .mssql2017 | 1 | 0 | 0 | 0 | 0 |
| .mssql2019 | 1 | 0 | 0 | 0 | 0 |
| .png | 1 | 0 | 0 | 0 | 0 |
| .psm1 | 1 | 1 | 2 | 2 | 0 |
| .sln | 1 | 0 | 4 | 4 | 0 |
| .ssmssln | 1 | 0 | 0 | 0 | 0 |
| .tdf | 1 | 0 | 0 | 0 | 0 |
| .xlsx | 1 | 0 | 0 | 0 | 0 |
| .xml | 1 | 0 | 0 | 0 | 0 |
| cname | 1 | 0 | 0 | 0 | 0 |
| codeowners | 1 | 0 | 0 | 0 | 0 |
| dockerfile | 1 | 0 | 0 | 0 | 0 |

## dnn-platform

.NET Framework 4.8 Web Forms: solutions, classic and SDK-style projects, web.config, pages and user controls with code-behind, and SQL Server scripts in provider form. <https://github.com/dnnsoftware/Dnn.Platform> at `9bc6b06f4f15d11f6e52446505ec3117a7c84200`; MIT, in LICENSE.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 76.6 s, 1,210 MiB at the peak, the machine's load average 2.1 when it began and 1.6 when it ended.
- The leave-out preview, seeded from the corpus's 26 ignore files: 10,914 kept, 26 left out (version control: 0 files and 1 folder; the list's lines: 26 files and 2 folders), 1 folder not looked inside; 2.4 s.
- The scan took up 10,750 files and its stored form holds 10,750.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 305 .less, 299 .SqlDataProvider, 200 .resx, 157 .txt, 99 .scss, 94 .csv, 92 .xml, 87 .vb, 64 .resources, 59 .dnn, 41 .build, 26 .gitignore, 18 .yml, 15 .config, 7 .editorconfig, 7 .props, 7 .xsd, 6 .browser, 6 .template, 5 .targets, 5 .xslt, 4 .DotSettings, 3 .bat, 3 .map, 2 .esproj, 2 .gitattributes, 2 .npmignore, 2 .nuspec, 1 .browserslistrc, 1 .bundle, 1 .cd, 1 .cmd, 1 .gitkeep, 1 .hintrc, 1 .node-version, 1 .npmrc, 1 .prettierrc, 1 .sh, 1 .slnf, 1 .snap, 1 .xsl, 1 .xsx, 1 .yarnclean.
- Read by a rule other than UTF-8: 0 as UTF-16, 3 as Windows-1252; not text: none.
- Left undrawn, as the readers say: type names declared only outside the project's reach, left unlinked: 8; connections to files the scan left out, counted and not named: 5; imports of a path where the scan finds no file, left unread and labelled as written: 479; names that may be the file's variable or a type, left unlinked: 75; paths no file in the workspace holds, left unlinked: 7; re-exports of everything a path offers where the scan finds no file, their names unknown: 2.
- Held to 4 lines read by hand in the source: 0 true lines drawn, 0 false lines still drawn, 0 false lines no longer drawn, 4 expected lines still not drawn (known misses), no true line lost.

| File with lines its reader could not read | Lines |
| --- | --- |
| `DNN Platform/DotNetNuke.Instrumentation/DnnLogger.cs` | 49 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Appender/SmtpAppender.cs` | 396-398, 400, 402-403, 405, 407-410, 412-414, 416-425, 427-436, 438-441, 443-446, 448, 450, 452, 454-456, 458-461, 540 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Appender/SmtpPickupDirAppender.cs` | 144 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Appender/TelnetAppender.cs` | 384 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Config/XmlConfigurator.cs` | 632-633, 705-706, 708-711, 713, 715, 717-718, 721-723 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Core/LogException.cs` | 42 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Core/LoggingEvent.cs` | 732-734, 834-835, 895-896, 1034 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Layout/XMLLayoutBase.cs` | 176-182 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Log4netAssemblyInfo.cs` | 89 |
| `DNN Platform/DotNetNuke.Log4net/log4net/ObjectRenderer/RendererMap.cs` | 208 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Repository/Hierarchy/XmlHierarchyConfigurator.cs` | 829-830 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Util/CyclicBuffer.cs` | 305-309 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Util/LogicalThreadContextStack.cs` | 72 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Util/OptionConverter.cs` | 275, 296, 466, 588, 590-594, 596, 598-603, 605-622 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Util/PropertiesDictionary.cs` | 38 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Util/ReadOnlyPropertiesDictionary.cs` | 45 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Util/SystemInfo.cs` | 125, 127, 437, 439, 467, 515, 1029, 1031 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Util/TextWriterAdapter.cs` | 126 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Util/TypeConverters/ConversionNotSupportedException.cs` | 44 |
| `DNN Platform/DotNetNuke.Log4net/log4net/Util/TypeConverters/ConverterRegistry.cs` | 210 |

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .cs | 3,973 | 3,899 | 23,834 | 22,011 | 20 |
| .js | 1,330 | 504 | 1,031 | 692 | 0 |
| .png | 1,324 | 0 | 0 | 0 | 0 |
| .gif | 671 | 0 | 0 | 0 | 0 |
| .jsx | 482 | 462 | 3,104 | 1,004 | 0 |
| .less | 305 | 0 | 0 | 0 | 0 |
| .sqldataprovider | 299 | 0 | 0 | 0 | 0 |
| .svg | 281 | 0 | 0 | 0 | 0 |
| .resx | 200 | 0 | 0 | 0 | 0 |
| .css | 196 | 0 | 295 | 223 | 0 |
| .html | 175 | 156 | 1,270 | 732 | 0 |
| .ascx | 161 | 141 | 224 | 217 | 0 |
| .txt | 157 | 0 | 0 | 0 | 0 |
| .scss | 99 | 0 | 0 | 0 | 0 |
| .csv | 94 | 0 | 0 | 0 | 0 |
| .xml | 92 | 0 | 0 | 0 | 0 |
| .ts | 89 | 78 | 259 | 93 | 0 |
| .vb | 87 | 0 | 0 | 0 | 0 |
| .csproj | 82 | 82 | 1,027 | 361 | 0 |
| .json | 74 | 69 | 579 | 25 | 0 |
| .tsx | 71 | 70 | 286 | 174 | 0 |
| .resources | 66 | 0 | 0 | 0 | 0 |
| .dnn | 59 | 0 | 0 | 0 | 0 |
| .config | 51 | 3 | 0 | 0 | 0 |
| .build | 41 | 0 | 0 | 0 | 0 |
| .cshtml | 30 | 9 | 0 | 0 | 0 |
| .gitignore | 26 | 0 | 0 | 0 | 0 |
| .jpg | 21 | 0 | 0 | 0 | 0 |
| .mjs | 20 | 20 | 61 | 0 | 0 |
| .yml | 18 | 0 | 0 | 0 | 0 |
| .htm | 15 | 4 | 14 | 0 | 0 |
| .aspx | 13 | 6 | 28 | 28 | 0 |
| .sql | 12 | 4 | 29 | 19 | 0 |
| .woff | 11 | 0 | 0 | 0 | 0 |
| .ttf | 9 | 0 | 0 | 0 | 0 |
| .woff2 | 8 | 0 | 0 | 0 | 0 |
| .editorconfig | 7 | 0 | 0 | 0 | 0 |
| .props | 7 | 0 | 0 | 0 | 0 |
| .xsd | 7 | 0 | 0 | 0 | 0 |
| .browser | 6 | 0 | 0 | 0 | 0 |
| .template | 6 | 0 | 0 | 0 | 0 |
| .sln | 5 | 0 | 89 | 89 | 0 |
| .targets | 5 | 0 | 0 | 0 | 0 |
| .xslt | 5 | 0 | 0 | 0 | 0 |
| .dotsettings | 4 | 0 | 0 | 0 | 0 |
| .ps1 | 4 | 0 | 0 | 0 | 0 |
| .ashx | 3 | 0 | 3 | 3 | 0 |
| .bat | 3 | 0 | 0 | 0 | 0 |
| .eot | 3 | 0 | 0 | 0 | 0 |
| .map | 3 | 0 | 0 | 0 | 0 |
| .cur | 2 | 0 | 0 | 0 | 0 |
| .dnndb | 2 | 0 | 0 | 0 | 0 |
| .esproj | 2 | 0 | 0 | 0 | 0 |
| .gitattributes | 2 | 0 | 0 | 0 | 0 |
| .ico | 2 | 0 | 0 | 0 | 0 |
| .mdf | 2 | 0 | 0 | 0 | 0 |
| .npmignore | 2 | 0 | 0 | 0 | 0 |
| .nuspec | 2 | 0 | 0 | 0 | 0 |
| .vbproj | 2 | 2 | 12 | 7 | 0 |
| .zip | 2 | 0 | 0 | 0 | 0 |
| .asax | 1 | 0 | 0 | 0 | 0 |
| .bmp | 1 | 0 | 0 | 0 | 0 |
| .browserslistrc | 1 | 0 | 0 | 0 | 0 |
| .bundle | 1 | 0 | 0 | 0 | 0 |
| .cd | 1 | 0 | 0 | 0 | 0 |
| .cmd | 1 | 0 | 0 | 0 | 0 |
| .dat | 1 | 0 | 0 | 0 | 0 |
| .dll | 1 | 0 | 0 | 0 | 0 |
| .gitkeep | 1 | 0 | 0 | 0 | 0 |
| .hintrc | 1 | 0 | 0 | 0 | 0 |
| .node-version | 1 | 0 | 0 | 0 | 0 |
| .npmrc | 1 | 0 | 0 | 0 | 0 |
| .pdb | 1 | 0 | 0 | 0 | 0 |
| .prettierrc | 1 | 0 | 0 | 0 | 0 |
| .sh | 1 | 0 | 0 | 0 | 0 |
| .slnf | 1 | 0 | 0 | 0 | 0 |
| .snap | 1 | 0 | 0 | 0 | 0 |
| .xsl | 1 | 0 | 0 | 0 | 0 |
| .xsx | 1 | 0 | 0 | 0 | 0 |
| .yarnclean | 1 | 0 | 0 | 0 | 0 |

## mojoportal

.NET Framework Web Forms in a second house style: pages, user controls, master pages and handlers; procedures called by name; SQL Server scripts kept as .config files. <https://github.com/i7MEDIA/mojoportal> at `ecbaf7f406ad656ed13b7fb3390ffc881a79f9a3`; Eclipse Public License 1.0, in LICENSE.md and licenses/license-epl.txt.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 55.1 s, 776 MiB at the peak, the machine's load average 1.5 when it began and 1.2 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 7,943 kept, 21 left out (version control: 0 files and 1 folder; the list's lines: 21 files and 2 folders), 1 folder not looked inside; 1.8 s.
- The scan took up 7,890 files and its stored form holds 7,890.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 2,399 .config, 105 .less, 57 .resx, 49 .xsd, 45 .xml, 15 .txt, 11 .sfMarkup, 10 .sfFields, 6 .targets, 5 .ai, 5 .xsl, 4 .pubxml, 3 .browser, 2 .map, 2 .mds, 2 .php, 2 .sfHelp, 2 .skin, 2 .webmanifest, 1 .def, 1 .editorconfig, 1 .gitignore, 1 .manifest, 1 .patch, 1 .proj, 1 .props, 1 .sample, 1 .tasks, 1 .yml.
- Read by a rule other than UTF-8: 2 as UTF-16, 29 as Windows-1252; not text: `Web/Data/sqlitedb/mojo-seed.db.config` (it holds zero bytes, as no text in UTF-8 or Windows-1252 does, and is not UTF-16 that can be told without a byte-order mark).
- Left undrawn, as the readers say: type names several projects in reach declare, left unlinked: 874; type names declared only outside the project's reach, left unlinked: 19; names several scripts create, left unlinked: 529; paths several projects hold, left unlinked: 149; names that may be the file's variable or a type, left unlinked: 31; paths from the site's root, left unlinked: 6; paths no file in the workspace holds, left unlinked: 5; connections to files the scan left out, counted and not named: 6.
- Held to 18 lines read by hand in the source: 0 true lines drawn, 0 false lines still drawn, 9 false lines no longer drawn, 9 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .config | 2,427 | 5 | 96 | 0 | 0 |
| .cs | 1,900 | 1,864 | 11,237 | 10,235 | 0 |
| .js | 1,136 | 70 | 5 | 0 | 0 |
| .png | 528 | 0 | 0 | 0 | 0 |
| .gif | 387 | 0 | 0 | 0 | 0 |
| .css | 317 | 0 | 539 | 498 | 0 |
| .dll | 230 | 0 | 0 | 0 | 0 |
| .aspx | 192 | 176 | 372 | 227 | 0 |
| .ascx | 125 | 118 | 143 | 142 | 0 |
| .less | 105 | 0 | 0 | 0 | 0 |
| .html | 62 | 47 | 175 | 153 | 0 |
| .resx | 57 | 0 | 0 | 0 | 0 |
| .xsd | 49 | 0 | 0 | 0 | 0 |
| .sql | 46 | 32 | 25 | 0 | 0 |
| .xml | 45 | 0 | 0 | 0 | 0 |
| .cshtml | 40 | 11 | 10 | 3 | 0 |
| .ashx | 32 | 0 | 30 | 28 | 0 |
| .svg | 26 | 0 | 0 | 0 | 0 |
| .csproj | 25 | 25 | 565 | 69 | 0 |
| .jpg | 25 | 0 | 0 | 0 | 0 |
| .json | 20 | 18 | 1 | 1 | 0 |
| .txt | 15 | 0 | 0 | 0 | 0 |
| .sfmarkup | 11 | 0 | 0 | 0 | 0 |
| .sffields | 10 | 0 | 0 | 0 | 0 |
| .master | 6 | 6 | 12 | 1 | 0 |
| .targets | 6 | 0 | 0 | 0 | 0 |
| .ai | 5 | 0 | 0 | 0 | 0 |
| .ttf | 5 | 0 | 0 | 0 | 0 |
| .xsl | 5 | 0 | 0 | 0 | 0 |
| .pubxml | 4 | 0 | 0 | 0 | 0 |
| .woff2 | 4 | 0 | 0 | 0 | 0 |
| .browser | 3 | 0 | 0 | 0 | 0 |
| .bmp | 2 | 0 | 0 | 0 | 0 |
| .db | 2 | 0 | 0 | 0 | 0 |
| .htm | 2 | 0 | 1 | 0 | 0 |
| .ico | 2 | 0 | 0 | 0 | 0 |
| .map | 2 | 0 | 0 | 0 | 0 |
| .mds | 2 | 0 | 0 | 0 | 0 |
| .php | 2 | 0 | 0 | 0 | 0 |
| .sfhelp | 2 | 0 | 0 | 0 | 0 |
| .skin | 2 | 0 | 0 | 0 | 0 |
| .sln | 2 | 0 | 38 | 35 | 0 |
| .svc | 2 | 0 | 0 | 0 | 0 |
| .webmanifest | 2 | 0 | 0 | 0 | 0 |
| .asax | 1 | 0 | 1 | 1 | 0 |
| .asmx | 1 | 0 | 1 | 1 | 0 |
| .def | 1 | 0 | 0 | 0 | 0 |
| .editorconfig | 1 | 0 | 0 | 0 | 0 |
| .eot | 1 | 0 | 0 | 0 | 0 |
| .exe | 1 | 0 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 | 0 |
| .gz | 1 | 0 | 0 | 0 | 0 |
| .manifest | 1 | 0 | 0 | 0 | 0 |
| .patch | 1 | 0 | 0 | 0 | 0 |
| .proj | 1 | 0 | 0 | 0 | 0 |
| .props | 1 | 0 | 0 | 0 | 0 |
| .sample | 1 | 0 | 0 | 0 | 0 |
| .swf | 1 | 0 | 0 | 0 | 0 |
| .tasks | 1 | 0 | 0 | 0 | 0 |
| .ts | 1 | 1 | 0 | 0 | 0 |
| .woff | 1 | 0 | 0 | 0 | 0 |
| .yml | 1 | 0 | 0 | 0 | 0 |

## utplsql

Oracle PL/SQL: package specs and bodies in separate files, packages calling packages, SQL\*Plus install scripts. <https://github.com/utPLSQL/utPLSQL> at `01a89eae1b359b858a41224327670e9b4d32bdc9`; Apache 2.0, in LICENSE.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 2.1 s, 207 MiB at the peak, the machine's load average 1.2 when it began and 1.1 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 613 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 1.3 s.
- The scan took up 589 files and its stored form holds 589.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 138 .tps, 94 .pks, 92 .pkb, 87 .tpb, 24 .sh, 17 .syn, 10 .yml, 3 .pck, 2 .pkg, 2 .xsd, 1 .br, 1 .env, 1 .gitattributes, 1 .gitignore, 1 .gitmodules, 1 .properties, 1 .trg, 1 BUILD\_NO, 1 VERSION.

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .tps | 138 | 0 | 0 | 0 | 0 |
| .pks | 94 | 0 | 0 | 0 | 0 |
| .pkb | 92 | 0 | 0 | 0 | 0 |
| .tpb | 87 | 0 | 0 | 0 | 0 |
| .sql | 78 | 23 | 111 | 9 | 0 |
| .png | 27 | 0 | 0 | 0 | 0 |
| .sh | 24 | 0 | 0 | 0 | 0 |
| .syn | 17 | 0 | 0 | 0 | 0 |
| .yml | 10 | 0 | 0 | 0 | 0 |
| .gif | 3 | 0 | 0 | 0 | 0 |
| .pck | 3 | 0 | 0 | 0 | 0 |
| .pkg | 2 | 0 | 0 | 0 | 0 |
| .xsd | 2 | 0 | 0 | 0 | 0 |
| .br | 1 | 0 | 0 | 0 | 0 |
| .css | 1 | 0 | 0 | 0 | 0 |
| .env | 1 | 0 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 | 0 |
| .gitmodules | 1 | 0 | 0 | 0 | 0 |
| .html | 1 | 0 | 0 | 0 | 0 |
| .jar | 1 | 0 | 0 | 0 | 0 |
| .properties | 1 | 0 | 0 | 0 | 0 |
| .trg | 1 | 0 | 0 | 0 | 0 |
| build\_no | 1 | 0 | 0 | 0 | 0 |
| version | 1 | 0 | 0 | 0 | 0 |

## bugnet

.NET Framework 4.5 Web Forms with a SQL Server database project: one procedure a .sql file, called by constants through the data provider's own helper. <https://github.com/rhessinger/bugnet> at `cfab4aeacc7224425db86f0e1f94cf24e22acf2a`; MS-PL, in README.md.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 16.7 s, 459 MiB at the peak, the machine's load average 1.1 when it began and 1.2 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 2,702 kept, 4 left out (version control: 0 files and 1 folder; the list's lines: 4 files), 1 folder not looked inside; 1.4 s.
- The scan took up 2,691 files and its stored form holds 2,691.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 803 .resx, 106 .xslt, 10 .txt, 7 .map, 4 .xml, 2 .config, 2 .disco, 2 .settings, 2 .wsdl, 1 .ai, 1 .bat, 1 .build, 1 .dgml, 1 .gitattributes, 1 .gitignore, 1 .proj, 1 .props, 1 .sitemap, 1 .sqlproj, 1 .targets, 1 .yml.
- Read by a rule other than UTF-8: 0 as UTF-16, 3 as Windows-1252; not text: none.
- Left undrawn, as the readers say: names several scripts create, left unlinked: 788; type names declared only outside the project's reach, left unlinked: 35; names that may be the file's variable or a type, left unlinked: 5.
- Held to its oracle of 60 places where C# names a stored procedure, each read by hand: 0 joined to the file that creates the procedure, 1 rightly joined to nothing, 59 known misses, none broken. The known misses: the by-name rule (the csharp-to-procedures record, section 12) joins the file that holds the name as a string constant's whole value: SqlDataProviderConstants.cs, which this call's file reaches by a C\# line (the partial class's peer); the call's own file holds only the constant's name, so the line stands one step away and this place is not joined from its file.
- Held to 13 lines read by hand in the source: 5 true lines drawn, 0 false lines still drawn, 0 false lines no longer drawn, 8 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .cs | 810 | 747 | 3,394 | 3,251 | 0 |
| .resx | 803 | 0 | 0 | 0 | 0 |
| .sql | 278 | 252 | 724 | 530 | 0 |
| .js | 226 | 15 | 0 | 0 | 0 |
| .gif | 112 | 0 | 0 | 0 | 0 |
| .xslt | 106 | 0 | 0 | 0 | 0 |
| .png | 85 | 0 | 0 | 0 | 0 |
| .ascx | 62 | 61 | 107 | 107 | 0 |
| .css | 45 | 0 | 126 | 121 | 0 |
| .aspx | 39 | 37 | 108 | 108 | 0 |
| .config | 36 | 10 | 75 | 0 | 0 |
| .csproj | 23 | 23 | 322 | 56 | 0 |
| .txt | 10 | 0 | 0 | 0 | 0 |
| .map | 7 | 0 | 0 | 0 | 0 |
| .html | 4 | 2 | 0 | 0 | 0 |
| .svg | 4 | 0 | 0 | 0 | 0 |
| .xml | 4 | 0 | 0 | 0 | 0 |
| .disco | 2 | 0 | 0 | 0 | 0 |
| .eot | 2 | 0 | 0 | 0 | 0 |
| .htm | 2 | 0 | 0 | 0 | 0 |
| .settings | 2 | 0 | 0 | 0 | 0 |
| .ttf | 2 | 0 | 0 | 0 | 0 |
| .woff | 2 | 0 | 0 | 0 | 0 |
| .woff2 | 2 | 0 | 0 | 0 | 0 |
| .wsdl | 2 | 0 | 0 | 0 | 0 |
| .ai | 1 | 0 | 0 | 0 | 0 |
| .asax | 1 | 0 | 1 | 1 | 0 |
| .asmx | 1 | 0 | 1 | 1 | 0 |
| .bat | 1 | 0 | 0 | 0 | 0 |
| .build | 1 | 0 | 0 | 0 | 0 |
| .dgml | 1 | 0 | 0 | 0 | 0 |
| .dll | 1 | 0 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 | 0 |
| .ico | 1 | 0 | 0 | 0 | 0 |
| .jpg | 1 | 0 | 0 | 0 | 0 |
| .ldf | 1 | 0 | 0 | 0 | 0 |
| .master | 1 | 1 | 6 | 6 | 0 |
| .otf | 1 | 0 | 0 | 0 | 0 |
| .proj | 1 | 0 | 0 | 0 | 0 |
| .props | 1 | 0 | 0 | 0 | 0 |
| .sitemap | 1 | 0 | 0 | 0 | 0 |
| .sln | 1 | 0 | 20 | 20 | 0 |
| .sqlproj | 1 | 0 | 0 | 0 | 0 |
| .targets | 1 | 0 | 0 | 0 | 0 |
| .yml | 1 | 0 | 0 | 0 | 0 |

## appleseed

.NET Framework 4.6 Web Forms portal: SqlCommand with CommandType.StoredProcedure written out by hand, procedures in install and upgrade .sql scripts. <https://github.com/Appleseed/portal> at `d2d8e825d590b9aac19b32ab7fee390c338b3737`; Apache 2.0, in LICENSE.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 41.3 s, 959 MiB at the peak, the machine's load average 1.2 when it began and 1.6 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 6,667 kept, 26 left out (version control: 0 files and 1 folder; the list's lines: 26 files and 2 folders), 1 folder not looked inside; 2.1 s.
- The scan took up 6,612 files and its stored form holds 6,612.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 545 .xml, 266 .\_, 63 .txt, 57 .resx, 40 .less, 24 .php, 23 .cfm, 16 .xslt, 14 .asp, 9 .bat, 9 .lasso, 8 .pl, 7 .cgi, 6 .afp, 6 .cd, 6 .htc, 6 .map, 6 .xsl, 4 .xdt, 3 .browser, 3 .cfc, 3 .settings, 2 .Admin, 2 .standard, 2 css, 1 .afpa, 1 .bundle, 1 .code, 1 .config, 1 .cshtml1, 1 .feature, 1 .gitignore, 1 .layout, 1 .ndproj, 1 .nuspec, 1 .otf, 1 .pubxml, 1 .StyleCop, 1 .transform, 1 .xsc, 1 .xss, 1 .xsx, 1 css(1).
- Read by a rule other than UTF-8: 18 as UTF-16, 204 as Windows-1252; not text: none.
- Left undrawn, as the readers say: names several scripts create, left unlinked: 347; names that may be the file's variable or a type, left unlinked: 351; type names several projects in reach declare, left unlinked: 118; type names declared only outside the project's reach, left unlinked: 20; paths from the site's root, left unlinked: 48; paths no file in the workspace holds, left unlinked: 2.
- Held to its oracle of 72 places where C# names a stored procedure, each read by hand: 17 joined to the file that creates the procedure, 17 rightly joined to nothing, 38 known misses, none broken. The known misses: no rule follows a wrapper since root's ruling of 2026-12-03 after the review; and beyond that, hasPermissions changes the name it is given before it runs it (procedureName = procedureName + "Recycler" when the module is in the recycler, Security.cs:1053 and Security - No Corta Sesion.cs:149), so the call names one of two procedures at run time and the wrapper rule, which follows a parameter only unchanged, rightly leaves it; found in building the rule, the truth of these two places corrected on 2026-12-03; no rule follows a wrapper since root's ruling of 2026-12-03 after the review; and beyond that, GetPermissions and getPermissions are methods of PortalSecurity, which Security.cs and "Security - No Corta Sesion.cs" both declare, not partial, in one project; the project's .csproj compiles Security.cs alone, but the reader reads no Compile list and, as it does for a type name, leaves a call it cannot tell between two declarations unresolved; the by-name rule (the csharp-to-procedures record, section 12) joins a call's file when the name stands there as a plain string where a command's text is set, and the name here is chosen by a conditional (\`useRecycler ? "A" : "B"\`), which it does not read; several scripts of one database's history (the install and its versioned upgrades in Setup/Scripts, and a module's install.sql) create this procedure, and nothing in the text says they are one database, so it is joined to none: root's ruling of 2026-12-04, the owner's to reverse (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-database-bounds/README.md, "Callers outside SQL"); each line it leaves undrawn is true by this oracle.
- Held to 15 lines read by hand in the source: 8 true lines drawn, 0 false lines still drawn, 0 false lines no longer drawn, 7 expected lines still not drawn (known misses), no true line lost.

| File with lines its reader could not read | Lines |
| --- | --- |
| `Master/Appleseed/packages/Newtonsoft.Json.9.0.1/tools/install.ps1` | 17-20, 47, 50, 64 |

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .gif | 1,245 | 0 | 0 | 0 | 0 |
| .png | 1,236 | 0 | 0 | 0 | 0 |
| .cs | 845 | 757 | 3,026 | 2,780 | 0 |
| .js | 823 | 266 | 36 | 31 | 0 |
| .xml | 545 | 0 | 0 | 0 | 0 |
| .\_ | 266 | 0 | 0 | 0 | 0 |
| .css | 246 | 0 | 830 | 654 | 0 |
| .sql | 219 | 109 | 733 | 488 | 0 |
| .dll | 195 | 0 | 0 | 0 | 0 |
| .html | 123 | 87 | 416 | 311 | 0 |
| .ascx | 107 | 91 | 76 | 63 | 0 |
| .aspx | 73 | 69 | 138 | 113 | 0 |
| .txt | 63 | 0 | 0 | 0 | 0 |
| .config | 57 | 27 | 83 | 4 | 0 |
| .jpg | 57 | 0 | 0 | 0 | 0 |
| .resx | 57 | 0 | 0 | 0 | 0 |
| .less | 40 | 0 | 0 | 0 | 0 |
| .csproj | 32 | 32 | 672 | 79 | 0 |
| .nupkg | 32 | 0 | 0 | 0 | 0 |
| .cshtml | 31 | 17 | 19 | 10 | 0 |
| .pdb | 26 | 0 | 0 | 0 | 0 |
| .php | 24 | 0 | 0 | 0 | 0 |
| .cfm | 23 | 0 | 0 | 0 | 0 |
| .master | 18 | 18 | 43 | 40 | 0 |
| .xslt | 16 | 0 | 0 | 0 | 0 |
| .asp | 14 | 0 | 0 | 0 | 0 |
| .woff | 13 | 0 | 0 | 0 | 0 |
| .py | 12 | 12 | 71 | 47 | 0 |
| .svg | 11 | 0 | 0 | 0 | 0 |
| .bat | 9 | 0 | 0 | 0 | 0 |
| .eot | 9 | 0 | 0 | 0 | 0 |
| .lasso | 9 | 0 | 0 | 0 | 0 |
| .ttf | 9 | 0 | 0 | 0 | 0 |
| .pl | 8 | 0 | 0 | 0 | 0 |
| .cgi | 7 | 0 | 0 | 0 | 0 |
| .afp | 6 | 0 | 0 | 0 | 0 |
| .cd | 6 | 0 | 0 | 0 | 0 |
| .htc | 6 | 0 | 0 | 0 | 0 |
| .map | 6 | 0 | 0 | 0 | 0 |
| .xsl | 6 | 0 | 0 | 0 | 0 |
| .swf | 5 | 0 | 0 | 0 | 0 |
| .woff2 | 5 | 0 | 0 | 0 | 0 |
| .htm | 4 | 2 | 28 | 23 | 0 |
| .json | 4 | 1 | 0 | 0 | 0 |
| .xdt | 4 | 0 | 0 | 0 | 0 |
| .asmx | 3 | 0 | 3 | 3 | 0 |
| .browser | 3 | 0 | 0 | 0 | 0 |
| .cfc | 3 | 0 | 0 | 0 | 0 |
| .edmx | 3 | 3 | 66 | 35 | 0 |
| .otf | 3 | 0 | 0 | 0 | 0 |
| .settings | 3 | 0 | 0 | 0 | 0 |
| .sln | 3 | 0 | 28 | 24 | 0 |
| .admin | 2 | 0 | 0 | 0 | 0 |
| .asax | 2 | 0 | 2 | 2 | 0 |
| .ashx | 2 | 0 | 0 | 0 | 0 |
| .ico | 2 | 0 | 0 | 0 | 0 |
| .standard | 2 | 0 | 0 | 0 | 0 |
| .zip | 2 | 0 | 0 | 0 | 0 |
| css | 2 | 0 | 0 | 0 | 0 |
| .afpa | 1 | 0 | 0 | 0 | 0 |
| .bmp | 1 | 0 | 0 | 0 | 0 |
| .bundle | 1 | 0 | 0 | 0 | 0 |
| .code | 1 | 0 | 0 | 0 | 0 |
| .cshtml1 | 1 | 0 | 0 | 0 | 0 |
| .dbml | 1 | 1 | 8 | 8 | 0 |
| .exe | 1 | 0 | 0 | 0 | 0 |
| .feature | 1 | 0 | 0 | 0 | 0 |
| .fla | 1 | 0 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 | 0 |
| .layout | 1 | 0 | 0 | 0 | 0 |
| .ndproj | 1 | 0 | 0 | 0 | 0 |
| .nuspec | 1 | 0 | 0 | 0 | 0 |
| .pfx | 1 | 0 | 0 | 0 | 0 |
| .ps1 | 1 | 0 | 0 | 0 | 1 |
| .pubxml | 1 | 0 | 0 | 0 | 0 |
| .stylecop | 1 | 0 | 0 | 0 | 0 |
| .svc | 1 | 0 | 1 | 1 | 0 |
| .transform | 1 | 0 | 0 | 0 | 0 |
| .xls | 1 | 0 | 0 | 0 | 0 |
| .xsc | 1 | 0 | 0 | 0 | 0 |
| .xsd | 1 | 1 | 0 | 0 | 0 |
| .xss | 1 | 0 | 0 | 0 | 0 |
| .xsx | 1 | 0 | 0 | 0 | 0 |
| css(1) | 1 | 0 | 0 | 0 | 0 |

## subtext

.NET Framework 4.0 Web Forms: procedures called by name through the project's own wrappers, created in .sql scripts whose schema is a Management Studio template parameter. <https://github.com/haacked/Subtext> at `87a2d90dae02022471cd52aa5f3004f778cc4c0b`; MIT, in LICENSE.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 12.8 s, 353 MiB at the peak, the machine's load average 1.6 when it began and 1.6 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 2,739 kept, 155 left out (version control: 0 files and 1 folder; the list's lines: 155 files and 1 folder), 1 folder not looked inside; 1.5 s.
- The scan took up 2,716 files and its stored form holds 2,716.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 65 .xml, 54 .resx, 18 .config, 17 .nuspec, 16 .txt, 5 .xsl, 4 .cmd, 4 .htc, 3 .settings, 3 .tt, 2 .bat, 2 .build, 1 .cfm, 1 .disco, 1 .FxCop, 1 .gitattributes, 1 .gitignore, 1 .manifest, 1 .map, 1 .patch, 1 .php, 1 .pl, 1 .pp, 1 .rtf, 1 .tdnet, 1 .template, 1 .transform, 1 .wsdl, 1 .xsd.
- Read by a rule other than UTF-8: 0 as UTF-16, 8 as Windows-1252; not text: none.
- Left undrawn, as the readers say: names that may be the file's variable or a type, left unlinked: 170; type names declared only outside the project's reach, left unlinked: 31.
- Held to its oracle of 60 places where C# names a stored procedure, each read by hand: 0 joined to the file that creates the procedure, 0 rightly joined to nothing, 60 known misses, none broken. The known misses: every call goes through GetReader, NonQueryBool or NonQueryInt, whose name reaches SqlHelper only through a lambda that ExecuteQueryAndLogError invokes, and every procedure's schema is written as Management Studio's template parameter \[\<dbUser,varchar,dbo\>\], to which a one-part name does not bind; following a delegate's flow and reading a template parameter are both held as designs (the record of 2026-12-03).

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .cs | 871 | 856 | 4,135 | 3,682 | 0 |
| .ascx | 544 | 541 | 363 | 363 | 0 |
| .gif | 275 | 0 | 0 | 0 | 0 |
| .dll | 168 | 0 | 0 | 0 | 0 |
| .png | 151 | 0 | 0 | 0 | 0 |
| .js | 109 | 87 | 28 | 28 | 0 |
| .css | 89 | 0 | 270 | 192 | 0 |
| .jpg | 88 | 0 | 0 | 0 | 0 |
| .xml | 65 | 0 | 0 | 0 | 0 |
| .aspx | 57 | 53 | 75 | 75 | 0 |
| .resx | 54 | 0 | 0 | 0 | 0 |
| .html | 48 | 37 | 75 | 75 | 0 |
| .config | 42 | 7 | 28 | 0 | 0 |
| .nupkg | 26 | 0 | 0 | 0 | 0 |
| .nuspec | 17 | 0 | 0 | 0 | 0 |
| .txt | 16 | 0 | 0 | 0 | 0 |
| .sql | 14 | 7 | 91 | 60 | 0 |
| .csproj | 11 | 11 | 164 | 14 | 0 |
| .master | 8 | 8 | 10 | 10 | 0 |
| .xsl | 5 | 0 | 0 | 0 | 0 |
| .cmd | 4 | 0 | 0 | 0 | 0 |
| .htc | 4 | 0 | 0 | 0 | 0 |
| .chm | 3 | 0 | 0 | 0 | 0 |
| .doc | 3 | 0 | 0 | 0 | 0 |
| .htm | 3 | 0 | 5 | 0 | 0 |
| .settings | 3 | 0 | 0 | 0 | 0 |
| .tt | 3 | 0 | 0 | 0 | 0 |
| .bat | 2 | 0 | 0 | 0 | 0 |
| .bin | 2 | 0 | 0 | 0 | 0 |
| .bmp | 2 | 0 | 0 | 0 | 0 |
| .build | 2 | 0 | 0 | 0 | 0 |
| .ico | 2 | 0 | 0 | 0 | 0 |
| .rtf | 2 | 0 | 0 | 0 | 0 |
| .asax | 1 | 0 | 1 | 1 | 0 |
| .ashx | 1 | 0 | 1 | 1 | 0 |
| .cfm | 1 | 0 | 0 | 0 | 0 |
| .disco | 1 | 0 | 0 | 0 | 0 |
| .fxcop | 1 | 0 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 | 0 |
| .manifest | 1 | 0 | 0 | 0 | 0 |
| .map | 1 | 0 | 0 | 0 | 0 |
| .mdf | 1 | 0 | 0 | 0 | 0 |
| .patch | 1 | 0 | 0 | 0 | 0 |
| .pdf | 1 | 0 | 0 | 0 | 0 |
| .php | 1 | 0 | 0 | 0 | 0 |
| .pl | 1 | 0 | 0 | 0 | 0 |
| .pp | 1 | 0 | 0 | 0 | 0 |
| .sln | 1 | 0 | 9 | 9 | 0 |
| .swf | 1 | 0 | 0 | 0 | 0 |
| .tdnet | 1 | 0 | 0 | 0 | 0 |
| .template | 1 | 0 | 0 | 0 | 0 |
| .transform | 1 | 0 | 0 | 0 | 0 |
| .wsdl | 1 | 0 | 0 | 0 | 0 |
| .xsd | 1 | 0 | 0 | 0 | 0 |
| .zip | 1 | 0 | 0 | 0 | 0 |

## websitepanel-trunk

.NET Framework 3.5 to 4 of 2011, exported from Subversion: a Web Forms portal calling ASMX services through generated SOAP proxies, projects joined by assembly references to a shared Bin folder, procedures named with a prefix in one 728 KB install script, VB.NET providers, batch files and committed DLLs. <https://github.com/ShaneMcC/websitepanel> at `eccd6a10beb988b6fec884e8e8ef1b078c15a516`, the folder `WebsitePanel/Trunk`; BSD 3-Clause, in each source file's header and NOTICE.rtf.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 44.2 s, 805 MiB at the peak, the machine's load average 1.6 when it began and 1.6 when it ended.
- The leave-out preview, seeded from the corpus's 0 ignore files: 3,965 kept, 0 left out, 0 folders not looked inside; 1.7 s.
- The scan took up 3,965 files and its stored form holds 3,965.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 563 .resx, 49 .vb, 14 .config, 10 .settings, 8 .myapp, 6 .txt, 5 .bat, 5 .skin, 4 .xml, 3 .rdlc, 2 .build, 2 .xsc, 2 .xss, 1 .browser, 1 .vdproj.
- Read by a rule other than UTF-8: 0 as UTF-16, 3 as Windows-1252; not text: none.
- Left undrawn, as the readers say: type names declared only outside the project's reach, left unlinked: 321; names that may be the file's variable or a type, left unlinked: 58.
- Held to 63 lines read by hand in the source: 50 true lines drawn, 0 false lines still drawn, 11 false lines no longer drawn, 2 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .cs | 2,040 | 1,978 | 12,404 | 12,066 | 0 |
| .ascx | 572 | 556 | 1,609 | 1,609 | 0 |
| .resx | 563 | 0 | 0 | 0 | 0 |
| .png | 314 | 0 | 0 | 0 | 0 |
| .gif | 101 | 0 | 0 | 0 | 0 |
| .csproj | 61 | 61 | 471 | 111 | 0 |
| .asmx | 53 | 0 | 53 | 53 | 0 |
| .vb | 49 | 0 | 0 | 0 | 0 |
| .dll | 33 | 0 | 0 | 0 | 0 |
| .config | 25 | 8 | 0 | 0 | 0 |
| .css | 19 | 0 | 49 | 21 | 0 |
| .bmp | 16 | 0 | 0 | 0 | 0 |
| .ico | 12 | 0 | 0 | 0 | 0 |
| .settings | 10 | 0 | 0 | 0 | 0 |
| .sln | 10 | 0 | 70 | 70 | 0 |
| .aspx | 8 | 6 | 10 | 10 | 0 |
| .myapp | 8 | 0 | 0 | 0 | 0 |
| .vbproj | 8 | 8 | 42 | 18 | 0 |
| .js | 6 | 6 | 0 | 0 | 0 |
| .txt | 6 | 0 | 0 | 0 | 0 |
| .ashx | 5 | 0 | 3 | 3 | 0 |
| .bat | 5 | 0 | 0 | 0 | 0 |
| .skin | 5 | 0 | 0 | 0 | 0 |
| .sql | 5 | 1 | 17 | 6 | 0 |
| .snk | 4 | 0 | 0 | 0 | 0 |
| .xml | 4 | 0 | 0 | 0 | 0 |
| .asax | 3 | 0 | 3 | 3 | 0 |
| .rdlc | 3 | 0 | 0 | 0 | 0 |
| .build | 2 | 0 | 0 | 0 | 0 |
| .exe | 2 | 0 | 0 | 0 | 0 |
| .htm | 2 | 0 | 0 | 0 | 0 |
| .xsc | 2 | 0 | 0 | 0 | 0 |
| .xsd | 2 | 2 | 0 | 0 | 0 |
| .xss | 2 | 0 | 0 | 0 | 0 |
| .browser | 1 | 0 | 0 | 0 | 0 |
| .cab | 1 | 0 | 0 | 0 | 0 |
| .docx | 1 | 0 | 0 | 0 | 0 |
| .vdproj | 1 | 0 | 0 | 0 | 0 |
| .vsd | 1 | 0 | 0 | 0 | 0 |

## websitepanel-svn

the same Subversion export whole, its Trunk, Branches and Releases side by side: 45,252 files, the scale of a legacy checkout taken without choosing a branch. <https://github.com/ShaneMcC/websitepanel> at `eccd6a10beb988b6fec884e8e8ef1b078c15a516`; BSD 3-Clause, in each source file's header and NOTICE.rtf.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 523.1 s, 2,040 MiB at the peak, the machine's load average 1.6 when it began and 1.3 when it ended.
- The leave-out preview, seeded from the corpus's 0 ignore files: 45,252 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 3.0 s.
- The scan took up 45,247 files and its stored form holds 45,247.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 6,408 .resx, 539 .vb, 154 .config, 115 .settings, 88 .myapp, 66 .txt, 61 .bat, 55 .skin, 54 .xml, 33 .rdlc, 22 .build, 22 .xsc, 22 .xsd, 22 .xss, 17 .vdproj, 17 .wsdl, 14 .disco, 12 .map, 12 .url, 11 .browser, 7 .rtf, 6 .svcinfo, 5 .user, 3 .svcmap, 1 .datasource.
- Read by a rule other than UTF-8: 0 as UTF-16, 35 as Windows-1252; not text: none.
- Left undrawn, as the readers say: type names several projects in reach declare, left unlinked: 119; names several scripts create, left unlinked: 2,355; type names declared only outside the project's reach, left unlinked: 3,838; assembly references whose HintPath names no one project's build, of an assembly a project of the scan builds, left unlinked: 15; names that may be the file's variable or a type, left unlinked: 620; paths several projects hold, left unlinked: 649; paths from the site's root, left unlinked: 4; paths no file in the workspace holds, left unlinked: 3.
- Held to 9 lines read by hand in the source: 1 true lines drawn, 0 false lines still drawn, 6 false lines no longer drawn, 2 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .cs | 23,446 | 22,727 | 138,907 | 135,005 | 0 |
| .resx | 6,408 | 0 | 0 | 0 | 0 |
| .ascx | 6,312 | 6,135 | 17,865 | 17,211 | 0 |
| .png | 3,483 | 0 | 0 | 0 | 0 |
| .gif | 1,125 | 0 | 0 | 0 | 0 |
| .csproj | 699 | 699 | 5,469 | 1,225 | 0 |
| .asmx | 584 | 0 | 584 | 584 | 0 |
| .vb | 539 | 0 | 0 | 0 | 0 |
| .dll | 405 | 0 | 0 | 0 | 0 |
| .config | 287 | 80 | 0 | 0 | 0 |
| .ico | 228 | 0 | 0 | 0 | 0 |
| .css | 211 | 0 | 560 | 246 | 0 |
| .bmp | 182 | 0 | 0 | 0 | 0 |
| .sln | 116 | 0 | 804 | 804 | 0 |
| .settings | 115 | 0 | 0 | 0 | 0 |
| .aspx | 95 | 72 | 129 | 127 | 0 |
| .myapp | 88 | 0 | 0 | 0 | 0 |
| .vbproj | 88 | 88 | 462 | 198 | 0 |
| .js | 70 | 66 | 0 | 0 | 0 |
| .txt | 66 | 0 | 0 | 0 | 0 |
| .bat | 61 | 0 | 0 | 0 | 0 |
| .ashx | 57 | 0 | 35 | 35 | 0 |
| .skin | 55 | 0 | 0 | 0 | 0 |
| .xml | 54 | 0 | 0 | 0 | 0 |
| .sql | 52 | 14 | 126 | 0 | 0 |
| .snk | 44 | 0 | 0 | 0 | 0 |
| .xsd | 44 | 22 | 0 | 0 | 0 |
| .asax | 33 | 0 | 33 | 33 | 0 |
| .rdlc | 33 | 0 | 0 | 0 | 0 |
| .exe | 32 | 0 | 0 | 0 | 0 |
| .htm | 28 | 0 | 0 | 0 | 0 |
| .build | 22 | 0 | 0 | 0 | 0 |
| .xsc | 22 | 0 | 0 | 0 | 0 |
| .xss | 22 | 0 | 0 | 0 | 0 |
| .vdproj | 17 | 0 | 0 | 0 | 0 |
| .wsdl | 17 | 0 | 0 | 0 | 0 |
| .disco | 14 | 0 | 0 | 0 | 0 |
| .cab | 12 | 0 | 0 | 0 | 0 |
| .map | 12 | 0 | 0 | 0 | 0 |
| .url | 12 | 0 | 0 | 0 | 0 |
| .browser | 11 | 0 | 0 | 0 | 0 |
| .docx | 11 | 0 | 0 | 0 | 0 |
| .vsd | 11 | 0 | 0 | 0 | 0 |
| .rtf | 7 | 0 | 0 | 0 | 0 |
| .svcinfo | 6 | 0 | 0 | 0 | 0 |
| .user | 5 | 0 | 0 | 0 | 0 |
| .svcmap | 3 | 0 | 0 | 0 | 0 |
| .datasource | 1 | 0 | 0 | 0 | 0 |
| .jpg | 1 | 0 | 0 | 0 | 0 |
| .master | 1 | 1 | 2 | 2 | 0 |

## news-articles

VB.NET Web Forms: a DotNetNuke module whose controls' code-behind is all VB, with web references, committed DLLs and solution user files, and SQL Server scripts in provider form. <https://github.com/ventrian/News-Articles> at `7c2a88c3e28313eb03e08f2079df9ca8a5b9967c`; MIT, in LICENSE.md.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 2.7 s, 231 MiB at the peak, the machine's load average 1.4 when it began and 1.4 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 774 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 1.4 s.
- The scan took up 772 files and its stored form holds 772.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 229 .SqlDataProvider, 217 .vb, 49 .resx, 7 .xml, 1 .disco, 1 .dnn, 1 .gitignore, 1 .manifest, 1 .map, 1 .myapp, 1 .settings, 1 .sps, 1 .wsdl, 1 .xsd.
- Read by a rule other than UTF-8: 0 as UTF-16, 2 as Windows-1252; not text: none.
- Left undrawn, as the readers say: paths no file in the workspace holds, left unlinked: 52.
- Held to 23 lines read by hand in the source: 20 true lines drawn, 0 false lines still drawn, 0 false lines no longer drawn, 3 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .sqldataprovider | 229 | 0 | 0 | 0 | 0 |
| .vb | 217 | 0 | 0 | 0 | 0 |
| .html | 87 | 9 | 94 | 8 | 0 |
| .gif | 57 | 0 | 0 | 0 | 0 |
| .resx | 49 | 0 | 0 | 0 | 0 |
| .ascx | 46 | 46 | 136 | 86 | 0 |
| .zip | 18 | 0 | 0 | 0 | 0 |
| .png | 14 | 0 | 0 | 0 | 0 |
| .js | 9 | 3 | 0 | 0 | 0 |
| .xml | 7 | 0 | 0 | 0 | 0 |
| .css | 5 | 0 | 31 | 7 | 0 |
| .dll | 5 | 0 | 0 | 0 | 0 |
| .ashx | 4 | 0 | 4 | 3 | 0 |
| .aspx | 4 | 1 | 4 | 3 | 0 |
| .suo | 3 | 0 | 0 | 0 | 0 |
| .sln | 2 | 0 | 3 | 3 | 0 |
| .vbproj | 2 | 2 | 34 | 1 | 0 |
| .config | 1 | 0 | 0 | 0 | 0 |
| .disco | 1 | 0 | 0 | 0 | 0 |
| .dnn | 1 | 0 | 0 | 0 | 0 |
| .ds\_store | 1 | 0 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 | 0 |
| .jpg | 1 | 0 | 0 | 0 | 0 |
| .manifest | 1 | 0 | 0 | 0 | 0 |
| .map | 1 | 0 | 0 | 0 | 0 |
| .myapp | 1 | 0 | 0 | 0 | 0 |
| .settings | 1 | 0 | 0 | 0 | 0 |
| .sps | 1 | 0 | 0 | 0 | 0 |
| .swf | 1 | 0 | 0 | 0 | 0 |
| .wsdl | 1 | 0 | 0 | 0 | 0 |
| .xsd | 1 | 0 | 0 | 0 | 0 |

## eshop-modernizing

.NET Framework 4.7 Web Forms and MVC with Entity Framework 6, and a WinForms client calling a WCF service through a generated service reference; Bootstrap and jQuery scripts as such templates ship them. <https://github.com/dotnet-architecture/eShopModernizing> at `63bc9ec4414d7e281dc9f9d7bdcf70030950457d`; MIT, in LICENSE.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 12.0 s, 630 MiB at the peak, the machine's load average 1.4 when it began and 1.3 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 1,299 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 1.5 s.
- The scan took up 1,291 files and its stored form holds 1,291.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 120 .map, 31 .xml, 31 .yml, 12 .csv, 10 .datasource, 6 .config, 4 .dcproj, 4 .env, 4 .resx, 4 .xsd, 3 .dockerignore, 3 .pubxml, 3 .sfproj, 3 Dockerfile, 2 .manifest, 2 .settings, 2 .sh, 2 .svcinfo, 2 schema484738234, 2 schema537093963, 1 .cmd, 1 .disco, 1 .gitattributes, 1 .gitignore, 1 .svcmap, 1 .txt, 1 .vsconfig, 1 .wsdl, 1 .xsl, 1 .yaml, 1 schema096766578, 1 schema346534634, 1 schema362694666, 1 schema684334110, 1 schema694673094, 1 schema743382747.
- Left undrawn, as the readers say: paths several projects hold, left unlinked: 14; names that may be the file's variable or a type, left unlinked: 22.
- Held to 26 lines read by hand in the source: 22 true lines drawn, 0 false lines still drawn, 2 false lines no longer drawn, 2 expected lines still not drawn (known misses), no true line lost.

| File with lines its reader could not read | Lines |
| --- | --- |
| `ServiceFabric/eShopModernizedMVC-ServiceFabricApp/Scripts/Deploy-FabricApplication.ps1` | 146 |
| `ServiceFabric/eShopModernizedSQL_ServiceFabricApp/Scripts/Deploy-FabricApplication.ps1` | 146 |
| `ServiceFabric/eShopModernizedWebForms-ServiceApp/Scripts/Deploy-FabricApplication.ps1` | 146 |

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .png | 329 | 0 | 0 | 0 | 0 |
| .cs | 214 | 205 | 669 | 529 | 0 |
| .js | 195 | 72 | 2 | 1 | 0 |
| .map | 120 | 0 | 0 | 0 | 0 |
| .css | 45 | 0 | 45 | 42 | 0 |
| .config | 40 | 11 | 393 | 4 | 0 |
| .xml | 31 | 0 | 0 | 0 | 0 |
| .yml | 31 | 0 | 0 | 0 | 0 |
| .cshtml | 28 | 3 | 0 | 0 | 0 |
| .json | 26 | 26 | 0 | 0 | 0 |
| .ttf | 18 | 0 | 0 | 0 | 0 |
| .aspx | 12 | 12 | 24 | 12 | 0 |
| .csv | 12 | 0 | 0 | 0 | 0 |
| .sql | 12 | 12 | 0 | 0 | 0 |
| .csproj | 11 | 11 | 568 | 2 | 0 |
| .datasource | 10 | 0 | 0 | 0 | 0 |
| .eot | 10 | 0 | 0 | 0 | 0 |
| .ps1 | 10 | 7 | 3 | 0 | 3 |
| .svg | 10 | 0 | 0 | 0 | 0 |
| .woff | 10 | 0 | 0 | 0 | 0 |
| .woff2 | 10 | 0 | 0 | 0 | 0 |
| .sln | 7 | 0 | 16 | 16 | 0 |
| .zip | 7 | 0 | 0 | 0 | 0 |
| .ico | 5 | 0 | 0 | 0 | 0 |
| .pdf | 5 | 0 | 0 | 0 | 0 |
| .ts | 5 | 5 | 0 | 0 | 0 |
| .asax | 4 | 0 | 4 | 4 | 0 |
| .dcproj | 4 | 0 | 0 | 0 | 0 |
| .env | 4 | 0 | 0 | 0 | 0 |
| .master | 4 | 4 | 6 | 4 | 0 |
| .resx | 4 | 0 | 0 | 0 | 0 |
| .xsd | 4 | 0 | 0 | 0 | 0 |
| .dockerignore | 3 | 0 | 0 | 0 | 0 |
| .pubxml | 3 | 0 | 0 | 0 | 0 |
| .sfproj | 3 | 0 | 0 | 0 | 0 |
| dockerfile | 3 | 0 | 0 | 0 | 0 |
| .ascx | 2 | 2 | 2 | 2 | 0 |
| .epub | 2 | 0 | 0 | 0 | 0 |
| .jpg | 2 | 0 | 0 | 0 | 0 |
| .manifest | 2 | 0 | 0 | 0 | 0 |
| .mobi | 2 | 0 | 0 | 0 | 0 |
| .rb | 2 | 2 | 2 | 0 | 0 |
| .settings | 2 | 0 | 0 | 0 | 0 |
| .sh | 2 | 0 | 0 | 0 | 0 |
| .svc | 2 | 0 | 2 | 2 | 0 |
| .svcinfo | 2 | 0 | 0 | 0 | 0 |
| schema484738234 | 2 | 0 | 0 | 0 | 0 |
| schema537093963 | 2 | 0 | 0 | 0 | 0 |
| .asmx | 1 | 0 | 1 | 1 | 0 |
| .cmd | 1 | 0 | 0 | 0 | 0 |
| .disco | 1 | 0 | 0 | 0 | 0 |
| .exe | 1 | 0 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 | 0 |
| .svcmap | 1 | 0 | 0 | 0 | 0 |
| .txt | 1 | 0 | 0 | 0 | 0 |
| .vsconfig | 1 | 0 | 0 | 0 | 0 |
| .wsdl | 1 | 0 | 0 | 0 | 0 |
| .xsl | 1 | 0 | 0 | 0 | 0 |
| .yaml | 1 | 0 | 0 | 0 | 0 |
| schema096766578 | 1 | 0 | 0 | 0 | 0 |
| schema346534634 | 1 | 0 | 0 | 0 | 0 |
| schema362694666 | 1 | 0 | 0 | 0 | 0 |
| schema684334110 | 1 | 0 | 0 | 0 | 0 |
| schema694673094 | 1 | 0 | 0 | 0 | 0 |
| schema743382747 | 1 | 0 | 0 | 0 | 0 |

## blogengine

.NET Framework 4.5 Web Forms with Web API 2 controllers called from the page's own scripts, ADO.NET with table names behind a prefix, and setup and upgrade SQL scripts for three engines and every past version, some saved as UTF-16. <https://github.com/BlogEngine/BlogEngine.NET> at `95c84261ed94402f45094c1fda85afbbf6f4d833`; MS-RL, as the project states it in README.md.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 15.0 s, 393 MiB at the peak, the machine's load average 1.3 when it began and 1.3 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 2,256 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 1.5 s.
- The scan took up 2,245 files and its stored form holds 2,245.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 74 .scss, 50 .xml, 37 .resx, 16 .txt, 14 .map, 2 .sh, 1 .datasvcmap, 1 .gitignore, 1 .less, 1 .rvmrc, 1 .sitemap, 1 .version.
- Read by a rule other than UTF-8: 14 as UTF-16, 4 as Windows-1252; not text: none.
- Left undrawn, as the readers say: names several scripts create, left unlinked: 92; names that may be the file's variable or a type, left unlinked: 83; paths no file in the workspace holds, left unlinked: 4; ASMX services whose .asmx names no code-behind file of the scan (none written, one not found, or the class written in the .asmx itself), left without a door: 1.
- Held to 28 lines read by hand in the source: 7 true lines drawn, 0 false lines still drawn, 17 false lines no longer drawn, 4 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .js | 954 | 28 | 15 | 2 | 0 |
| .cs | 422 | 383 | 1,511 | 1,464 | 0 |
| .png | 299 | 0 | 0 | 0 | 0 |
| .scss | 74 | 0 | 0 | 0 | 0 |
| .css | 69 | 0 | 83 | 76 | 0 |
| .sql | 51 | 44 | 10 | 0 | 0 |
| .xml | 50 | 0 | 0 | 0 | 0 |
| .html | 49 | 44 | 129 | 8 | 0 |
| .cshtml | 37 | 22 | 12 | 9 | 0 |
| .resx | 37 | 0 | 0 | 0 | 0 |
| .gif | 32 | 0 | 0 | 0 | 0 |
| .ascx | 26 | 25 | 4 | 4 | 0 |
| .aspx | 16 | 16 | 26 | 26 | 0 |
| .config | 16 | 6 | 34 | 0 | 0 |
| .txt | 16 | 0 | 0 | 0 | 0 |
| .map | 14 | 0 | 0 | 0 | 0 |
| .svg | 11 | 0 | 0 | 0 | 0 |
| .dll | 7 | 0 | 0 | 0 | 0 |
| .eot | 7 | 0 | 0 | 0 | 0 |
| .ttf | 7 | 0 | 0 | 0 | 0 |
| .woff | 7 | 0 | 0 | 0 | 0 |
| .master | 6 | 6 | 6 | 5 | 0 |
| .woff2 | 4 | 0 | 0 | 0 | 0 |
| .csproj | 3 | 3 | 76 | 3 | 0 |
| .otf | 3 | 0 | 0 | 0 | 0 |
| .flv | 2 | 0 | 0 | 0 | 0 |
| .jpg | 2 | 0 | 0 | 0 | 0 |
| .json | 2 | 2 | 0 | 0 | 0 |
| .rb | 2 | 0 | 2 | 0 | 0 |
| .sh | 2 | 0 | 0 | 0 | 0 |
| .swf | 2 | 0 | 0 | 0 | 0 |
| .asax | 1 | 0 | 0 | 0 | 0 |
| .asmx | 1 | 0 | 1 | 0 | 0 |
| .datasvcmap | 1 | 0 | 0 | 0 | 0 |
| .edmx | 1 | 0 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 | 0 |
| .htm | 1 | 1 | 6 | 2 | 0 |
| .ico | 1 | 0 | 0 | 0 | 0 |
| .less | 1 | 0 | 0 | 0 | 0 |
| .rvmrc | 1 | 0 | 0 | 0 | 0 |
| .s3db | 1 | 0 | 0 | 0 | 0 |
| .sdf | 1 | 0 | 0 | 0 | 0 |
| .sitemap | 1 | 0 | 0 | 0 | 0 |
| .sln | 1 | 0 | 3 | 3 | 0 |
| .snk | 1 | 0 | 0 | 0 | 0 |
| .version | 1 | 0 | 0 | 0 | 0 |
| .xap | 1 | 0 | 0 | 0 | 0 |

## lazywinadmin-powershell

a compendium of standalone Windows PowerShell scripts, one folder each, helpers copied into each script, and a profile that dot-sources its functions by a path it builds. <https://github.com/lazywinadmin/PowerShell> at `521a4e94bec4f4fd0757f162fde104c25fc45eaf`; MIT, in LICENSE.md.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 2.9 s, 553 MiB at the peak, the machine's load average 1.3 when it began and 1.4 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 178 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 1.3 s.
- The scan took up 167 files and its stored form holds 167.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 3 .preset, 2 .csv, 1 .gitattributes, 1 .gitignore.
- Left undrawn, as the readers say: type names several projects in reach declare, left unlinked: 19; dot-sources and imports whose path the text does not fix, left unlinked: 13; loads whose path the text fixes but no file of the workspace holds, left unlinked: 1.
- Held to 2 lines read by hand in the source: 0 true lines drawn, 0 false lines still drawn, 0 false lines no longer drawn, 2 expected lines still not drawn (known misses), no true line lost.

| File with lines its reader could not read | Lines |
| --- | --- |
| `AD-COMPUTER-Get-DomainComputer/Get-DomainComputer.ps1` | 158 |
| `AD-GROUP-Monitor_MemberShip/AD-GROUP-Monitor_MemberShip.ps1` | 601-701 |
| `AD-USER-Report_Expiring_users/AD-USER-Report_Expiring_users.ps1` | 192 |
| `AZURE-APIM-Publish_API_Definitions_Swagger/AZURE-APIM-Publish_API_Definitions_Swagger.ps1` | 48 |
| `AZURE-Get-PolicyComplianceData/Get-PolicyComplianceData.ps1` | 76 |
| `SCSM-Get-SCSMIncidentRequestComment/Get-SCSMIncidentRequestComment.ps1` | 51 |
| `SCSM-Get-SCSMServiceRequestComment/Get-SCSMServiceRequestComment.ps1` | 47 |
| `TOOL-Clean-MacAddress/Clean-MacAddress.ps1` | 60-61 |

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .ps1 | 142 | 129 | 26 | 0 | 8 |
| .png | 11 | 0 | 0 | 0 | 0 |
| .jpg | 3 | 0 | 0 | 0 | 0 |
| .preset | 3 | 0 | 0 | 0 | 0 |
| .cs | 2 | 2 | 0 | 0 | 0 |
| .csv | 2 | 0 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 | 0 |
| .json | 1 | 1 | 0 | 0 | 0 |
| .xlsx | 1 | 0 | 0 | 0 | 0 |

## bitwarden-sql

a SQL Server database project kept as scripts and never built here: one table, view, function, procedure or table type a file, schemas as folders. <https://github.com/bitwarden/server> at `72b095edc6e012c1d1ff8da1341430603ef7c57c`, the folder `src/Sql`; AGPL 3.0 and the Bitwarden License, in LICENSE\_AGPL.txt and LICENSE\_BITWARDEN.txt.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 2.6 s, 245 MiB at the peak, the machine's load average 1.4 when it began and 1.4 when it ended.
- The leave-out preview, seeded from the corpus's 0 ignore files: 787 kept, 0 left out, 0 folders not looked inside; 1.4 s.
- The scan took up 786 files and its stored form holds 786.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 1 .gitkeep, 1 .sqlproj.
- Held to 21 lines read by hand in the source: 21 true lines drawn, 0 false lines still drawn, 0 false lines no longer drawn, 0 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .sql | 784 | 784 | 1,542 | 1,539 | 0 |
| .gitkeep | 1 | 0 | 0 | 0 | 0 |
| .sqlproj | 1 | 0 | 0 | 0 | 0 |

## bitwarden-whole

the same repository whole: C\# repositories that call procedures by name through Dapper, the SQL Server database project that creates them as they now stand, the Migrator's dated scripts that are their history, and Entity Framework migrations for MySQL, PostgreSQL and SQLite. <https://github.com/bitwarden/server> at `72b095edc6e012c1d1ff8da1341430603ef7c57c`; AGPL 3.0 and the Bitwarden License, in LICENSE\_AGPL.txt and LICENSE\_BITWARDEN.txt.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 183.0 s, 957 MiB at the peak, the machine's load average 1.4 when it began and 1.3 when it ended.
- The leave-out preview, seeded from the corpus's 3 ignore files: 8,906 kept, 3 left out (version control: 0 files and 1 folder; the list's lines: 3 files), 1 folder not looked inside; 2.0 s.
- The scan took up 8,715 files and its stored form holds 8,715.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 211 .hbs, 40 .sh, 36 .mjml, 27 .yml, 20 Dockerfile, 17 .txt, 13 .psql, 7 .dockerignore, 5 .example, 5 .pdf, 4 .conf, 4 .xml, 3 .gitignore, 3 .gitkeep, 3 .scss, 2 .list, 2 .proj, 2 .props, 1 .allium, 1 .dat, 1 .editorconfig, 1 .git-blame-ignore-revs, 1 .gitattributes, 1 .json5, 1 .mjmlconfig, 1 .resx, 1 .sqlproj, 1 .toml, 1 .types, 1 CODEOWNERS, 1 pre-commit.
- Left undrawn, as the readers say: paths no file in the workspace holds, left unlinked: 2; type names declared only outside the project's reach, left unlinked: 23,513; names that may be the file's variable or a type, left unlinked: 38; names several scripts create, left unlinked: 2,759.
- Held to 21 lines read by hand in the source: 0 true lines drawn, 0 false lines still drawn, 2 false lines no longer drawn, 19 expected lines still not drawn (known misses), no true line lost.

| File with lines its reader could not read | Lines |
| --- | --- |
| `src/Api/AdminConsole/Public/Controllers/MembersController.cs` | 224, 226-227, 229-231, 233-235, 238-239 |
| `src/Api/Billing/Controllers/VNext/ProviderBillingVNextController.cs` | 90, 92-93 |
| `src/Core/Dirt/Reports/ReportFeatures/DropPasswordHealthReportApplicationCommand.cs` | 26, 28 |
| `src/Core/Dirt/Reports/ReportFeatures/GetOrganizationReportSummaryDataByDateRangeQuery.cs` | 52 |
| `src/Core/Dirt/Reports/ReportFeatures/GetPasskeyDirectoryQuery.cs` | 30 |
| `src/Core/Dirt/Services/Implementations/EventIntegrationHandler.cs` | 96, 119, 145, 160 |
| `src/Core/Platform/Push/Engines/MultiServicePushNotificationService.cs` | 52, 56 |
| `src/Core/Vault/Models/Data/PartialCipherData.cs` | 67 |
| `src/Infrastructure.EntityFramework/EntityFrameworkCache.cs` | 272 |

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .cs | 6,527 | 6,512 | 44,283 | 35,623 | 9 |
| .sql | 1,377 | 1,295 | 1,661 | 1,552 | 0 |
| .hbs | 211 | 0 | 0 | 0 | 0 |
| .json | 169 | 166 | 102 | 77 | 0 |
| .csproj | 89 | 89 | 543 | 212 | 0 |
| .cshtml | 66 | 27 | 2 | 0 | 0 |
| .sh | 40 | 0 | 0 | 0 | 0 |
| .mjml | 36 | 0 | 0 | 0 | 0 |
| .yml | 27 | 0 | 0 | 0 | 0 |
| .woff | 20 | 0 | 0 | 0 | 0 |
| dockerfile | 20 | 0 | 0 | 0 | 0 |
| .js | 17 | 5 | 14 | 4 | 0 |
| .txt | 17 | 0 | 0 | 0 | 0 |
| .ps1 | 16 | 2 | 0 | 0 | 0 |
| .psql | 13 | 0 | 0 | 0 | 0 |
| .rs | 8 | 7 | 41 | 23 | 0 |
| .dockerignore | 7 | 0 | 0 | 0 | 0 |
| .example | 5 | 0 | 0 | 0 | 0 |
| .pdf | 5 | 0 | 0 | 0 | 0 |
| .conf | 4 | 0 | 0 | 0 | 0 |
| .xml | 4 | 0 | 0 | 0 | 0 |
| .gitignore | 3 | 0 | 0 | 0 | 0 |
| .gitkeep | 3 | 0 | 0 | 0 | 0 |
| .ico | 3 | 0 | 0 | 0 | 0 |
| .scss | 3 | 0 | 0 | 0 | 0 |
| .cer | 2 | 0 | 0 | 0 | 0 |
| .list | 2 | 0 | 0 | 0 | 0 |
| .proj | 2 | 0 | 0 | 0 | 0 |
| .props | 2 | 0 | 0 | 0 | 0 |
| .toml | 2 | 1 | 6 | 0 | 0 |
| .allium | 1 | 0 | 0 | 0 | 0 |
| .css | 1 | 0 | 10 | 10 | 0 |
| .dat | 1 | 0 | 0 | 0 | 0 |
| .db | 1 | 0 | 0 | 0 | 0 |
| .editorconfig | 1 | 0 | 0 | 0 | 0 |
| .git-blame-ignore-revs | 1 | 0 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 | 0 |
| .json5 | 1 | 0 | 0 | 0 | 0 |
| .mjmlconfig | 1 | 0 | 0 | 0 | 0 |
| .resx | 1 | 0 | 0 | 0 | 0 |
| .slnx | 1 | 0 | 90 | 90 | 0 |
| .sqlproj | 1 | 0 | 0 | 0 | 0 |
| .types | 1 | 0 | 0 | 0 | 0 |
| codeowners | 1 | 0 | 0 | 0 | 0 |
| pre-commit | 1 | 0 | 0 | 0 | 0 |

## wcf-samples

Microsoft's WCF samples, each a solution of a client and its service side by side, many declaring the same contract: generated service references, svcutil output, ASMX interop, routing. <https://github.com/dotnet/samples> at `3810558800760fc39282cc939bac645735514209`, the folder `framework/wcf`; MIT for the code, in LICENSE-CODE (CC BY 4.0 for the documentation, in LICENSE).

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 17.0 s, 320 MiB at the peak, the machine's load average 1.3 when it began and 1.2 when it ended.
- The leave-out preview, seeded from the corpus's 0 ignore files: 4,206 kept, 0 left out, 0 folders not looked inside; 1.8 s.
- The scan took up 4,206 files and its stored form holds 4,206.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 364 .vb, 191 .resx, 178 .settings, 155 .bat, 28 .vbs, 18 .cmd, 12 .xsd, 9 .txt, 8 .svcinfo, 8 .wsdl, 6 .myapp, 4 .disco, 4 .svcmap, 4 .xml, 3 .inc, 2 .datasource, 2 .xaml, 1 .cd, 1 .mof, 1 .tt, 1 .xsc, 1 .xss.
- Left undrawn, as the readers say: paths no file in the workspace holds, left unlinked: 2; type names several projects in reach declare, left unlinked: 43; type names declared only outside the project's reach, left unlinked: 104; service contracts two or more files of the scan declare, left unlinked: 2; names that may be the file's variable or a type, left unlinked: 7.
- Held to 12 lines read by hand in the source: 6 true lines drawn, 0 false lines still drawn, 6 false lines no longer drawn, 0 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .cs | 1,652 | 1,265 | 1,451 | 1,440 | 0 |
| .config | 425 | 172 | 611 | 478 | 0 |
| .csproj | 397 | 397 | 2,189 | 81 | 0 |
| .vb | 364 | 0 | 0 | 0 | 0 |
| .sln | 242 | 0 | 516 | 515 | 0 |
| .json | 200 | 200 | 0 | 0 | 0 |
| .resx | 191 | 0 | 0 | 0 | 0 |
| .settings | 178 | 0 | 0 | 0 | 0 |
| .bat | 155 | 0 | 0 | 0 | 0 |
| .svc | 130 | 0 | 12 | 12 | 0 |
| .vbproj | 119 | 119 | 652 | 16 | 0 |
| .vbs | 28 | 0 | 0 | 0 | 0 |
| .cmd | 18 | 0 | 0 | 0 | 0 |
| .xsd | 13 | 0 | 0 | 0 | 0 |
| .aspx | 12 | 11 | 10 | 9 | 0 |
| .txt | 9 | 0 | 0 | 0 | 0 |
| .svcinfo | 8 | 0 | 0 | 0 | 0 |
| .wsdl | 8 | 0 | 0 | 0 | 0 |
| .myapp | 6 | 0 | 0 | 0 | 0 |
| .ldf | 5 | 0 | 0 | 0 | 0 |
| .mdf | 5 | 0 | 0 | 0 | 0 |
| .asax | 4 | 0 | 2 | 1 | 0 |
| .disco | 4 | 0 | 0 | 0 | 0 |
| .js | 4 | 4 | 0 | 0 | 0 |
| .svcmap | 4 | 0 | 0 | 0 | 0 |
| .xml | 4 | 0 | 0 | 0 | 0 |
| .inc | 3 | 0 | 0 | 0 | 0 |
| .jpg | 3 | 0 | 0 | 0 | 0 |
| .snk | 3 | 0 | 0 | 0 | 0 |
| .datasource | 2 | 0 | 0 | 0 | 0 |
| .htm | 2 | 2 | 0 | 0 | 0 |
| .xaml | 2 | 0 | 0 | 0 | 0 |
| .asmx | 1 | 0 | 1 | 1 | 0 |
| .cd | 1 | 0 | 0 | 0 | 0 |
| .mof | 1 | 0 | 0 | 0 | 0 |
| .tt | 1 | 0 | 0 | 0 | 0 |
| .xsc | 1 | 0 | 0 | 0 | 0 |
| .xss | 1 | 0 | 0 | 0 | 0 |

## websitepanel-branches

the Subversion export's branches side by side, each a copy of the same ASMX services and their generated proxies: copies of one system in one scan, small enough to finish where the whole export runs out of heap. <https://github.com/ShaneMcC/websitepanel> at `eccd6a10beb988b6fec884e8e8ef1b078c15a516`, the folder `WebsitePanel/Branches`; BSD 3-Clause, in each source file's header and NOTICE.rtf.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 132.0 s, 1,344 MiB at the peak, the machine's load average 1.2 when it began and 1.1 when it ended.
- The leave-out preview, seeded from the corpus's 0 ignore files: 12,194 kept, 0 left out, 0 folders not looked inside; 1.7 s.
- The scan took up 12,194 files and its stored form holds 12,194.
- Left in the corpus by the run: nothing.
- Unsupported, as the tool says: 1,733 .resx, 147 .vb, 42 .config, 30 .settings, 24 .myapp, 22 .xsd, 18 .txt, 16 .bat, 15 .skin, 12 .xml, 9 .rdlc, 6 .build, 6 .svcinfo, 6 .xsc, 6 .xss, 5 .wsdl, 3 .browser, 3 .svcmap, 3 .vdproj, 2 .disco, 1 .datasource.
- Read by a rule other than UTF-8: 0 as UTF-16, 9 as Windows-1252; not text: none.
- Left undrawn, as the readers say: names several scripts create, left unlinked: 660; type names declared only outside the project's reach, left unlinked: 1,085; names that may be the file's variable or a type, left unlinked: 174; paths several projects hold, left unlinked: 177; assembly references whose HintPath names no one project's build, of an assembly a project of the scan builds, left unlinked: 1; type names several projects in reach declare, left unlinked: 114; paths from the site's root, left unlinked: 4; paths no file in the workspace holds, left unlinked: 3.
- Held to 7 lines read by hand in the source: 4 true lines drawn, 0 false lines still drawn, 3 false lines no longer drawn, 0 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |
| --- | ---: | ---: | ---: | ---: | ---: |
| .cs | 6,247 | 6,060 | 38,034 | 37,006 | 0 |
| .ascx | 1,761 | 1,713 | 5,074 | 4,892 | 0 |
| .resx | 1,733 | 0 | 0 | 0 | 0 |
| .png | 967 | 0 | 0 | 0 | 0 |
| .gif | 304 | 0 | 0 | 0 | 0 |
| .csproj | 184 | 184 | 1,458 | 334 | 0 |
| .asmx | 161 | 0 | 161 | 161 | 0 |
| .vb | 147 | 0 | 0 | 0 | 0 |
| .dll | 100 | 0 | 0 | 0 | 0 |
| .config | 77 | 23 | 0 | 0 | 0 |
| .css | 58 | 0 | 164 | 78 | 0 |
| .bmp | 48 | 0 | 0 | 0 | 0 |
| .ico | 36 | 0 | 0 | 0 | 0 |
| .settings | 30 | 0 | 0 | 0 | 0 |
| .sln | 30 | 0 | 211 | 211 | 0 |
| .xsd | 28 | 6 | 0 | 0 | 0 |
| .aspx | 27 | 21 | 39 | 37 | 0 |
| .myapp | 24 | 0 | 0 | 0 | 0 |
| .vbproj | 24 | 24 | 126 | 54 | 0 |
| .js | 22 | 18 | 0 | 0 | 0 |
| .txt | 18 | 0 | 0 | 0 | 0 |
| .ashx | 17 | 0 | 11 | 11 | 0 |
| .bat | 16 | 0 | 0 | 0 | 0 |
| .skin | 15 | 0 | 0 | 0 | 0 |
| .sql | 15 | 5 | 35 | 0 | 0 |
| .snk | 12 | 0 | 0 | 0 | 0 |
| .xml | 12 | 0 | 0 | 0 | 0 |
| .asax | 9 | 0 | 9 | 9 | 0 |
| .rdlc | 9 | 0 | 0 | 0 | 0 |
| .build | 6 | 0 | 0 | 0 | 0 |
| .exe | 6 | 0 | 0 | 0 | 0 |
| .htm | 6 | 0 | 0 | 0 | 0 |
| .svcinfo | 6 | 0 | 0 | 0 | 0 |
| .xsc | 6 | 0 | 0 | 0 | 0 |
| .xss | 6 | 0 | 0 | 0 | 0 |
| .wsdl | 5 | 0 | 0 | 0 | 0 |
| .cab | 4 | 0 | 0 | 0 | 0 |
| .browser | 3 | 0 | 0 | 0 | 0 |
| .docx | 3 | 0 | 0 | 0 | 0 |
| .svcmap | 3 | 0 | 0 | 0 | 0 |
| .vdproj | 3 | 0 | 0 | 0 | 0 |
| .vsd | 3 | 0 | 0 | 0 | 0 |
| .disco | 2 | 0 | 0 | 0 | 0 |
| .datasource | 1 | 0 | 0 | 0 | 0 |
