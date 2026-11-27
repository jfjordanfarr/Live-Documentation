# Proven on real repositories: the table

Run from 2026-11-27T15:25:23.374Z to 2026-11-27T15:26:57.651Z, by this repository at `79f52ee1268d35e09078ec8572739d0f6146eeca`.
On linux x64, 20 processors, 64,238 MiB of memory, Node v26.13.1, git version 2.56.1.
Each scan was held to 8,192 MiB of resident memory, 2,048 MiB of heap and 1,800 seconds.

For every corpus, as a stranger types them, with nothing written into the corpus:

```
npm run live-docs:leave-out -- --workspace <corpus> --use-gitignore --write <run>/leave-out.txt --json
npm run live-docs:generate -- --workspace <corpus> --leave-out <run>/leave-out.txt --stored-form <run>/scan.fpk --stored-form-only
```

No score is given and none is implied: these are what the tool did and said. MiB is 1,048,576 bytes; memory is the largest process's peak, which is the scan's.

| Corpus | Ended | Seconds | Peak MiB | Kept | Left out | Mapped | Not mapped | No reader |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| dbatools | finished | 14.0 | 560 | 1,996 | 6 | 1,973 | 0 | 118 |
| azurestack-tools | finished | 2.0 | 572 | 314 | 0 | 274 | 0 | 208 |
| al-go | finished | 3.9 | 583 | 508 | 0 | 380 | 0 | 130 |
| tsqlt | finished | 1.9 | 561 | 471 | 0 | 465 | 0 | 119 |
| dnn-platform | finished | 36.5 | 1,373 | 10,914 | 26 | 10,750 | 0 | 1,631 |
| mojoportal | finished | 26.0 | 924 | 7,943 | 21 | 7,890 | 0 | 574 |
| utplsql | finished | 1.5 | 221 | 613 | 0 | 589 | 0 | 479 |

*Kept* and *left out* are the leave-out preview's counts. Of the kept files the scan gives no doc to documents (Markdown, a readme, a licence) and lock files, which it reads as documentation, so *mapped*, what the stored form holds, is smaller by those and by the files it could not map. *Not mapped* is what the tool named as not mapped or not read; *no reader* is its own count of files no reader reads, pictures, fonts and recordings apart.

## dbatools

Windows PowerShell 5.1: a module of about 840 function files and 770 Pester tests that talks to SQL Server. <https://github.com/dataplat/dbatools> at `067b215bf843ec3573a79226ac9d2b871d1440cb`; MIT, in license.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 14.0 s, 560 MiB at the peak, the machine's load average 0.9 when it began and 1.0 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 1,996 kept, 6 left out (version control: 0 files and 1 folder; the list's lines: 6 files and 1 folder), 1 folder not looked inside; 1.0 s.
- The scan took up 1,973 files and its stored form holds 1,973.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 54 .xml, 27 .yml, 22 .sh, 4 .txt, 3 Dockerfile, 2 .ps1xml, 1 .csv, 1 .example, 1 .gitattributes, 1 .gitignore, 1 .yaml, 1 CODEOWNERS.
- Read by a rule other than UTF-8: 8 as UTF-16, 13 as Windows-1252; not text: none.
- Left undrawn, as the readers say: loads whose path the text fixes but no file of the workspace holds, left unlinked: 4; dot-sources and imports whose path the text does not fix, left unlinked: 22.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .ps1 | 1,790 | 968 | 7,416 | 6,622 |
| .xml | 54 | 0 | 0 | 0 |
| .json | 31 | 16 | 0 | 0 |
| .yml | 27 | 0 | 0 | 0 |
| .sql | 25 | 10 | 199 | 50 |
| .sh | 22 | 0 | 0 | 0 |
| .psd1 | 4 | 1 | 2 | 1 |
| .txt | 4 | 0 | 0 | 0 |
| .psm1 | 3 | 3 | 903 | 902 |
| dockerfile | 3 | 0 | 0 | 0 |
| .png | 2 | 0 | 0 | 0 |
| .ps1xml | 2 | 0 | 0 | 0 |
| .csv | 1 | 0 | 0 | 0 |
| .example | 1 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 |
| .yaml | 1 | 0 | 0 | 0 |
| codeowners | 1 | 0 | 0 | 0 |

## azurestack-tools

Windows PowerShell 5.1: operators' scripts and modules for a Windows server product. <https://github.com/Azure/AzureStack-Tools> at `0e4a9f32c4677e2ee3b687032e0472b890a772b6`; MIT, in LICENSE.txt.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 2.0 s, 572 MiB at the peak, the machine's load average 1.0 when it began and 1.0 when it ended.
- The leave-out preview, seeded from the corpus's 0 ignore files: 314 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 0.9 s.
- The scan took up 274 files and its stored form holds 274.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 133 .dll, 53 .xml, 8 .sh, 3 .conf, 3 .txt, 2 .service, 2 .xlsx, 1 .dockerignore, 1 .list, 1 .yaml, 1 Dockerfile.
- Read by a rule other than UTF-8: 3 as UTF-16, 0 as Windows-1252; not text: none.
- Left undrawn, as the readers say: loads whose path the text fixes but no file of the workspace holds, left unlinked: 1; dot-sources and imports whose path the text does not fix, left unlinked: 1.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .dll | 133 | 0 | 0 | 0 |
| .xml | 53 | 0 | 0 | 0 |
| .ps1 | 19 | 10 | 12 | 5 |
| .psm1 | 18 | 18 | 35 | 24 |
| .config | 8 | 0 | 0 | 0 |
| .json | 8 | 6 | 0 | 0 |
| .sh | 8 | 0 | 0 | 0 |
| .gif | 5 | 0 | 0 | 0 |
| .psd1 | 5 | 4 | 4 | 4 |
| .conf | 3 | 0 | 0 | 0 |
| .txt | 3 | 0 | 0 | 0 |
| .png | 2 | 0 | 0 | 0 |
| .service | 2 | 0 | 0 | 0 |
| .xlsx | 2 | 0 | 0 | 0 |
| .dockerignore | 1 | 0 | 0 | 0 |
| .list | 1 | 0 | 0 | 0 |
| .mp4 | 1 | 0 | 0 | 0 |
| .yaml | 1 | 0 | 0 | 0 |
| dockerfile | 1 | 0 | 0 | 0 |

## al-go

PowerShell: scripts dot-sourcing helpers and importing modules, run as build actions. <https://github.com/microsoft/AL-Go> at `403f36ab563291207687c513c8dedd93f683f8ce`; MIT, in LICENSE.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 3.9 s, 583 MiB at the peak, the machine's load average 1.0 when it began and 1.0 when it ended.
- The leave-out preview, seeded from the corpus's 3 ignore files: 508 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 0.9 s.
- The scan took up 380 files and its stored form holds 380.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 93 .yaml, 11 .yml, 7 .al, 4 .txt, 4 .xml, 4 CODEOWNERS, 3 .gitignore, 2 .code-workspace, 1 .gitattributes, 1 .proj.
- Left undrawn, as the readers say: dot-sources and imports whose path the text does not fix, left unlinked: 74; loads whose path the text fixes but no file of the workspace holds, left unlinked: 2.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .ps1 | 172 | 74 | 990 | 979 |
| .yaml | 93 | 0 | 0 | 0 |
| .json | 49 | 42 | 2 | 1 |
| .psm1 | 26 | 26 | 142 | 141 |
| .yml | 11 | 0 | 0 | 0 |
| .al | 7 | 0 | 0 | 0 |
| .txt | 4 | 0 | 0 | 0 |
| .xml | 4 | 0 | 0 | 0 |
| codeowners | 4 | 0 | 0 | 0 |
| .gitignore | 3 | 0 | 0 | 0 |
| .code-workspace | 2 | 0 | 0 | 0 |
| .png | 2 | 0 | 0 | 0 |
| .config | 1 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 |
| .proj | 1 | 0 | 0 | 0 |

## tsqlt

SQL Server scripts: one object per file, procedures calling procedures; with PowerShell build scripts and a little C\#. <https://github.com/tSQLt-org/tSQLt> at `4a921d0dacfb1d66b3db124c58158c80e5e910e6`; Apache 2.0, in Build/License.txt.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 1.9 s, 561 MiB at the peak, the machine's load average 1.0 when it began and 1.0 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 471 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 0.9 s.
- The scan took up 465 files and its stored form holds 465.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 37 .sqlpromptsnippet, 11 .txt, 10 .XXXX, 10 .yml, 9 .sqlproj, 4 .bat, 4 .bicep, 4 .cab, 4 .ssmssqlproj, 3 .pfx, 2 .sh, 2 .xslt, 1 .code-workspace, 1 .crt, 1 .doc, 1 .docx, 1 .editorconfig, 1 .gitignore, 1 .key, 1 .mssql2012, 1 .mssql2014, 1 .mssql2016, 1 .mssql2017, 1 .mssql2019, 1 .ssmssln, 1 .tdf, 1 .xlsx, 1 .XML, 1 CNAME, 1 CODEOWNERS, 1 Dockerfile.
- Left undrawn, as the readers say: dot-sources and imports whose path the text does not fix, left unlinked: 3; loads whose path the text fixes but no file of the workspace holds, left unlinked: 2.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .sql | 281 | 228 | 1,023 | 921 |
| .ps1 | 38 | 8 | 57 | 47 |
| .sqlpromptsnippet | 37 | 0 | 0 | 0 |
| .cs | 17 | 17 | 23 | 13 |
| .txt | 11 | 0 | 0 | 0 |
| .xxxx | 10 | 0 | 0 | 0 |
| .yml | 10 | 0 | 0 | 0 |
| .sqlproj | 9 | 0 | 0 | 0 |
| .bat | 4 | 0 | 0 | 0 |
| .bicep | 4 | 0 | 0 | 0 |
| .cab | 4 | 0 | 0 | 0 |
| .csproj | 4 | 4 | 3 | 0 |
| .ssmssqlproj | 4 | 0 | 0 | 0 |
| .pfx | 3 | 0 | 0 | 0 |
| .json | 2 | 2 | 0 | 0 |
| .sh | 2 | 0 | 0 | 0 |
| .xslt | 2 | 0 | 0 | 0 |
| .code-workspace | 1 | 0 | 0 | 0 |
| .crt | 1 | 0 | 0 | 0 |
| .doc | 1 | 0 | 0 | 0 |
| .docx | 1 | 0 | 0 | 0 |
| .editorconfig | 1 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 |
| .jpg | 1 | 0 | 0 | 0 |
| .key | 1 | 0 | 0 | 0 |
| .mssql2012 | 1 | 0 | 0 | 0 |
| .mssql2014 | 1 | 0 | 0 | 0 |
| .mssql2016 | 1 | 0 | 0 | 0 |
| .mssql2017 | 1 | 0 | 0 | 0 |
| .mssql2019 | 1 | 0 | 0 | 0 |
| .png | 1 | 0 | 0 | 0 |
| .psm1 | 1 | 1 | 2 | 2 |
| .sln | 1 | 0 | 4 | 4 |
| .ssmssln | 1 | 0 | 0 | 0 |
| .tdf | 1 | 0 | 0 | 0 |
| .xlsx | 1 | 0 | 0 | 0 |
| .xml | 1 | 0 | 0 | 0 |
| cname | 1 | 0 | 0 | 0 |
| codeowners | 1 | 0 | 0 | 0 |
| dockerfile | 1 | 0 | 0 | 0 |

## dnn-platform

.NET Framework 4.8 Web Forms: solutions, classic and SDK-style projects, web.config, pages and user controls with code-behind, and SQL Server scripts in provider form. <https://github.com/dnnsoftware/Dnn.Platform> at `9bc6b06f4f15d11f6e52446505ec3117a7c84200`; MIT, in LICENSE.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 36.5 s, 1,373 MiB at the peak, the machine's load average 1.0 when it began and 1.2 when it ended.
- The leave-out preview, seeded from the corpus's 26 ignore files: 10,914 kept, 26 left out (version control: 0 files and 1 folder; the list's lines: 26 files and 2 folders), 1 folder not looked inside; 1.4 s.
- The scan took up 10,750 files and its stored form holds 10,750.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 305 .less, 299 .SqlDataProvider, 200 .resx, 157 .txt, 99 .scss, 94 .csv, 92 .xml, 87 .vb, 66 .resources, 59 .dnn, 41 .build, 26 .gitignore, 18 .yml, 7 .editorconfig, 7 .props, 7 .xsd, 6 .browser, 6 .template, 5 .targets, 5 .xslt, 4 .DotSettings, 3 .bat, 3 .map, 2 .cur, 2 .dnndb, 2 .esproj, 2 .gitattributes, 2 .mdf, 2 .npmignore, 2 .nuspec, 2 .zip, 1 .bmp, 1 .browserslistrc, 1 .bundle, 1 .cd, 1 .cmd, 1 .dat, 1 .dll, 1 .gitkeep, 1 .hintrc, 1 .node-version, 1 .npmrc, 1 .pdb, 1 .prettierrc, 1 .sh, 1 .slnf, 1 .snap, 1 .xsl, 1 .xsx, 1 .yarnclean.
- Read by a rule other than UTF-8: 0 as UTF-16, 3 as Windows-1252; not text: none.
- Left undrawn, as the readers say: imports of a path the scan left out, left unread and marked (left out): 4; imports of a path where the scan finds no file, left unread and labelled as written: 479; type names declared only outside the project's reach, left unlinked: 1; paths no file in the workspace holds, left unlinked: 7; re-exports of everything a path offers where the scan finds no file, their names unknown: 2.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .cs | 3,973 | 3,891 | 23,889 | 21,986 |
| .js | 1,330 | 461 | 1,032 | 692 |
| .png | 1,324 | 0 | 0 | 0 |
| .gif | 671 | 0 | 0 | 0 |
| .jsx | 482 | 462 | 3,104 | 1,004 |
| .less | 305 | 0 | 0 | 0 |
| .sqldataprovider | 299 | 0 | 0 | 0 |
| .svg | 281 | 0 | 0 | 0 |
| .resx | 200 | 0 | 0 | 0 |
| .css | 196 | 0 | 295 | 223 |
| .html | 175 | 156 | 1,270 | 732 |
| .ascx | 161 | 141 | 224 | 217 |
| .txt | 157 | 0 | 0 | 0 |
| .scss | 99 | 0 | 0 | 0 |
| .csv | 94 | 0 | 0 | 0 |
| .xml | 92 | 0 | 0 | 0 |
| .ts | 89 | 78 | 259 | 93 |
| .vb | 87 | 0 | 0 | 0 |
| .csproj | 82 | 82 | 1,026 | 358 |
| .json | 74 | 69 | 579 | 25 |
| .tsx | 71 | 70 | 286 | 174 |
| .resources | 66 | 0 | 0 | 0 |
| .dnn | 59 | 0 | 0 | 0 |
| .config | 51 | 3 | 0 | 0 |
| .build | 41 | 0 | 0 | 0 |
| .cshtml | 30 | 9 | 0 | 0 |
| .gitignore | 26 | 0 | 0 | 0 |
| .jpg | 21 | 0 | 0 | 0 |
| .mjs | 20 | 20 | 61 | 0 |
| .yml | 18 | 0 | 0 | 0 |
| .htm | 15 | 4 | 14 | 0 |
| .aspx | 13 | 6 | 28 | 28 |
| .sql | 12 | 4 | 29 | 19 |
| .woff | 11 | 0 | 0 | 0 |
| .ttf | 9 | 0 | 0 | 0 |
| .woff2 | 8 | 0 | 0 | 0 |
| .editorconfig | 7 | 0 | 0 | 0 |
| .props | 7 | 0 | 0 | 0 |
| .xsd | 7 | 0 | 0 | 0 |
| .browser | 6 | 0 | 0 | 0 |
| .template | 6 | 0 | 0 | 0 |
| .sln | 5 | 0 | 89 | 89 |
| .targets | 5 | 0 | 0 | 0 |
| .xslt | 5 | 0 | 0 | 0 |
| .dotsettings | 4 | 0 | 0 | 0 |
| .ps1 | 4 | 0 | 0 | 0 |
| .ashx | 3 | 0 | 3 | 3 |
| .bat | 3 | 0 | 0 | 0 |
| .eot | 3 | 0 | 0 | 0 |
| .map | 3 | 0 | 0 | 0 |
| .cur | 2 | 0 | 0 | 0 |
| .dnndb | 2 | 0 | 0 | 0 |
| .esproj | 2 | 0 | 0 | 0 |
| .gitattributes | 2 | 0 | 0 | 0 |
| .ico | 2 | 0 | 0 | 0 |
| .mdf | 2 | 0 | 0 | 0 |
| .npmignore | 2 | 0 | 0 | 0 |
| .nuspec | 2 | 0 | 0 | 0 |
| .vbproj | 2 | 2 | 12 | 7 |
| .zip | 2 | 0 | 0 | 0 |
| .asax | 1 | 0 | 0 | 0 |
| .bmp | 1 | 0 | 0 | 0 |
| .browserslistrc | 1 | 0 | 0 | 0 |
| .bundle | 1 | 0 | 0 | 0 |
| .cd | 1 | 0 | 0 | 0 |
| .cmd | 1 | 0 | 0 | 0 |
| .dat | 1 | 0 | 0 | 0 |
| .dll | 1 | 0 | 0 | 0 |
| .gitkeep | 1 | 0 | 0 | 0 |
| .hintrc | 1 | 0 | 0 | 0 |
| .node-version | 1 | 0 | 0 | 0 |
| .npmrc | 1 | 0 | 0 | 0 |
| .pdb | 1 | 0 | 0 | 0 |
| .prettierrc | 1 | 0 | 0 | 0 |
| .sh | 1 | 0 | 0 | 0 |
| .slnf | 1 | 0 | 0 | 0 |
| .snap | 1 | 0 | 0 | 0 |
| .xsl | 1 | 0 | 0 | 0 |
| .xsx | 1 | 0 | 0 | 0 |
| .yarnclean | 1 | 0 | 0 | 0 |

## mojoportal

.NET Framework Web Forms in a second house style: pages, user controls, master pages and handlers; procedures called by name; SQL Server scripts kept as .config files. <https://github.com/i7MEDIA/mojoportal> at `ecbaf7f406ad656ed13b7fb3390ffc881a79f9a3`; Eclipse Public License 1.0, in LICENSE.md and licenses/license-epl.txt.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 26.0 s, 924 MiB at the peak, the machine's load average 1.2 when it began and 1.4 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 7,943 kept, 21 left out (version control: 0 files and 1 folder; the list's lines: 21 files and 2 folders), 1 folder not looked inside; 1.1 s.
- The scan took up 7,890 files and its stored form holds 7,890.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 230 .dll, 105 .less, 57 .resx, 49 .xsd, 45 .xml, 15 .txt, 11 .sfMarkup, 10 .sfFields, 6 .targets, 5 .ai, 5 .xsl, 4 .pubxml, 3 .browser, 2 .bmp, 2 .db, 2 .map, 2 .mds, 2 .php, 2 .sfHelp, 2 .skin, 2 .webmanifest, 1 .def, 1 .editorconfig, 1 .exe, 1 .gitignore, 1 .gz, 1 .manifest, 1 .patch, 1 .proj, 1 .props, 1 .sample, 1 .swf, 1 .tasks, 1 .yml.
- Read by a rule other than UTF-8: 2 as UTF-16, 29 as Windows-1252; not text: `Web/Data/sqlitedb/mojo-seed.db.config` (it holds zero bytes, as no text in UTF-8 or Windows-1252 does, and is not UTF-16 that can be told without a byte-order mark).
- Left undrawn, as the readers say: type names several projects in reach declare, left unlinked: 874; type names declared only outside the project's reach, left unlinked: 19; paths several projects hold, left unlinked: 149; paths from the site's root, left unlinked: 6; paths no file in the workspace holds, left unlinked: 11.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .config | 2,427 | 5 | 96 | 0 |
| .cs | 1,900 | 1,864 | 12,744 | 11,750 |
| .js | 1,136 | 3 | 7 | 0 |
| .png | 528 | 0 | 0 | 0 |
| .gif | 387 | 0 | 0 | 0 |
| .css | 317 | 0 | 539 | 498 |
| .dll | 230 | 0 | 0 | 0 |
| .aspx | 192 | 176 | 372 | 227 |
| .ascx | 125 | 118 | 143 | 142 |
| .less | 105 | 0 | 0 | 0 |
| .html | 62 | 47 | 175 | 153 |
| .resx | 57 | 0 | 0 | 0 |
| .xsd | 49 | 0 | 0 | 0 |
| .sql | 46 | 32 | 870 | 845 |
| .xml | 45 | 0 | 0 | 0 |
| .cshtml | 40 | 11 | 10 | 3 |
| .ashx | 32 | 0 | 30 | 28 |
| .svg | 26 | 0 | 0 | 0 |
| .csproj | 25 | 25 | 565 | 69 |
| .jpg | 25 | 0 | 0 | 0 |
| .json | 20 | 18 | 1 | 1 |
| .txt | 15 | 0 | 0 | 0 |
| .sfmarkup | 11 | 0 | 0 | 0 |
| .sffields | 10 | 0 | 0 | 0 |
| .master | 6 | 6 | 12 | 1 |
| .targets | 6 | 0 | 0 | 0 |
| .ai | 5 | 0 | 0 | 0 |
| .ttf | 5 | 0 | 0 | 0 |
| .xsl | 5 | 0 | 0 | 0 |
| .pubxml | 4 | 0 | 0 | 0 |
| .woff2 | 4 | 0 | 0 | 0 |
| .browser | 3 | 0 | 0 | 0 |
| .bmp | 2 | 0 | 0 | 0 |
| .db | 2 | 0 | 0 | 0 |
| .htm | 2 | 0 | 1 | 0 |
| .ico | 2 | 0 | 0 | 0 |
| .map | 2 | 0 | 0 | 0 |
| .mds | 2 | 0 | 0 | 0 |
| .php | 2 | 0 | 0 | 0 |
| .sfhelp | 2 | 0 | 0 | 0 |
| .skin | 2 | 0 | 0 | 0 |
| .sln | 2 | 0 | 38 | 35 |
| .svc | 2 | 0 | 0 | 0 |
| .webmanifest | 2 | 0 | 0 | 0 |
| .asax | 1 | 0 | 1 | 1 |
| .asmx | 1 | 0 | 1 | 1 |
| .def | 1 | 0 | 0 | 0 |
| .editorconfig | 1 | 0 | 0 | 0 |
| .eot | 1 | 0 | 0 | 0 |
| .exe | 1 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 |
| .gz | 1 | 0 | 0 | 0 |
| .manifest | 1 | 0 | 0 | 0 |
| .patch | 1 | 0 | 0 | 0 |
| .proj | 1 | 0 | 0 | 0 |
| .props | 1 | 0 | 0 | 0 |
| .sample | 1 | 0 | 0 | 0 |
| .swf | 1 | 0 | 0 | 0 |
| .tasks | 1 | 0 | 0 | 0 |
| .ts | 1 | 1 | 0 | 0 |
| .woff | 1 | 0 | 0 | 0 |
| .yml | 1 | 0 | 0 | 0 |

## utplsql

Oracle PL/SQL: package specs and bodies in separate files, packages calling packages, SQL\*Plus install scripts. <https://github.com/utPLSQL/utPLSQL> at `01a89eae1b359b858a41224327670e9b4d32bdc9`; Apache 2.0, in LICENSE.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 1.5 s, 221 MiB at the peak, the machine's load average 1.4 when it began and 1.8 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 613 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 1.0 s.
- The scan took up 589 files and its stored form holds 589.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 138 .tps, 94 .pks, 92 .pkb, 87 .tpb, 24 .sh, 17 .syn, 10 .yml, 3 .pck, 2 .pkg, 2 .xsd, 1 .br, 1 .env, 1 .gitattributes, 1 .gitignore, 1 .gitmodules, 1 .jar, 1 .properties, 1 .trg, 1 BUILD\_NO, 1 VERSION.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .tps | 138 | 0 | 0 | 0 |
| .pks | 94 | 0 | 0 | 0 |
| .pkb | 92 | 0 | 0 | 0 |
| .tpb | 87 | 0 | 0 | 0 |
| .sql | 78 | 18 | 112 | 9 |
| .png | 27 | 0 | 0 | 0 |
| .sh | 24 | 0 | 0 | 0 |
| .syn | 17 | 0 | 0 | 0 |
| .yml | 10 | 0 | 0 | 0 |
| .gif | 3 | 0 | 0 | 0 |
| .pck | 3 | 0 | 0 | 0 |
| .pkg | 2 | 0 | 0 | 0 |
| .xsd | 2 | 0 | 0 | 0 |
| .br | 1 | 0 | 0 | 0 |
| .css | 1 | 0 | 0 | 0 |
| .env | 1 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 |
| .gitmodules | 1 | 0 | 0 | 0 |
| .html | 1 | 0 | 0 | 0 |
| .jar | 1 | 0 | 0 | 0 |
| .properties | 1 | 0 | 0 | 0 |
| .trg | 1 | 0 | 0 | 0 |
| build\_no | 1 | 0 | 0 | 0 |
| version | 1 | 0 | 0 | 0 |
