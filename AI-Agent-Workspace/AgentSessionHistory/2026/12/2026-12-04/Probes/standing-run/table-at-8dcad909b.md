# Proven on real repositories: the table

Run from 2026-12-04T09:02:38.194Z to 2026-12-04T09:25:20.880Z, by this repository at `8dcad909bec1fa037f330e7bb4ed5f9fe02f7d87`.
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
| dbatools | finished | 42.9 | 574 | 1,996 | 6 | 1,973 | 0 | 118 |
| azurestack-tools | finished | 6.2 | 564 | 314 | 0 | 274 | 0 | 208 |
| al-go | finished | 14.4 | 554 | 508 | 0 | 380 | 0 | 130 |
| tsqlt | finished | 6.2 | 548 | 471 | 0 | 465 | 0 | 119 |
| dnn-platform | finished | 136.8 | 1,395 | 10,914 | 26 | 10,750 | 0 | 1,624 |
| mojoportal | finished | 91.7 | 977 | 7,943 | 21 | 7,890 | 0 | 525 |
| utplsql | finished | 3.4 | 220 | 613 | 0 | 589 | 0 | 477 |
| bugnet | finished | 23.9 | 490 | 2,702 | 4 | 2,691 | 0 | 951 |
| appleseed | finished | 90.1 | 1,023 | 6,667 | 26 | 6,612 | 0 | 1,414 |
| subtext | finished | 28.8 | 344 | 2,739 | 155 | 2,716 | 0 | 400 |
| websitepanel-trunk | finished | 57.2 | 913 | 3,965 | 0 | 3,965 | 0 | 719 |
| websitepanel-svn | ran out of heap | 696.9 | 2,468 | 45,252 | 0 |  |  |  |
| news-articles | finished | 3.7 | 224 | 774 | 0 | 772 | 0 | 539 |
| eshop-modernizing | finished | 18.1 | 618 | 1,299 | 0 | 1,291 | 0 | 273 |
| blogengine | finished | 21.7 | 452 | 2,256 | 0 | 2,245 | 0 | 217 |
| lazywinadmin-powershell | finished | 4.1 | 542 | 178 | 0 | 167 | 0 | 8 |
| bitwarden-sql | finished | 3.3 | 240 | 787 | 0 | 786 | 0 | 2 |

*Kept* and *left out* are the leave-out preview's counts. Of the kept files the scan gives no doc to documents (Markdown, a readme, a licence) and lock files, which it reads as documentation, so *mapped*, what the stored form holds, is smaller by those and by the files it could not map. *Not mapped* is what the tool named as not mapped or not read; *no reader* is its own count of files no reader reads, pictures, fonts and recordings apart.

## dbatools

Windows PowerShell 5.1: a module of about 840 function files and 770 Pester tests that talks to SQL Server. <https://github.com/dataplat/dbatools> at `067b215bf843ec3573a79226ac9d2b871d1440cb`; MIT, in license.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 42.9 s, 574 MiB at the peak, the machine's load average 7.7 when it began and 7.5 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 1,996 kept, 6 left out (version control: 0 files and 1 folder; the list's lines: 6 files and 1 folder), 1 folder not looked inside; 2.8 s.
- The scan took up 1,973 files and its stored form holds 1,973.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 54 .xml, 27 .yml, 22 .sh, 4 .txt, 3 Dockerfile, 2 .ps1xml, 1 .csv, 1 .example, 1 .gitattributes, 1 .gitignore, 1 .yaml, 1 CODEOWNERS.
- Read by a rule other than UTF-8: 8 as UTF-16, 13 as Windows-1252; not text: none.
- Left undrawn, as the readers say: loads whose path the text fixes but no file of the workspace holds, left unlinked: 4; dot-sources and imports whose path the text does not fix, left unlinked: 22; names several scripts create, left unlinked: 5.
- Held to 5 lines read by hand in the source: 1 true lines drawn, 0 false lines still drawn, 2 false lines no longer drawn, 2 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .ps1 | 1,790 | 968 | 7,422 | 6,626 |
| .xml | 54 | 0 | 0 | 0 |
| .json | 31 | 16 | 0 | 0 |
| .yml | 27 | 0 | 0 | 0 |
| .sql | 25 | 10 | 160 | 11 |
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
- Time and memory: 6.2 s, 564 MiB at the peak, the machine's load average 7.4 when it began and 7.6 when it ended.
- The leave-out preview, seeded from the corpus's 0 ignore files: 314 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 2.4 s.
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
- Time and memory: 14.4 s, 554 MiB at the peak, the machine's load average 7.6 when it began and 7.8 when it ended.
- The leave-out preview, seeded from the corpus's 3 ignore files: 508 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 2.4 s.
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
- Time and memory: 6.2 s, 548 MiB at the peak, the machine's load average 7.8 when it began and 7.7 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 471 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 2.8 s.
- The scan took up 465 files and its stored form holds 465.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 37 .sqlpromptsnippet, 11 .txt, 10 .XXXX, 10 .yml, 9 .sqlproj, 4 .bat, 4 .bicep, 4 .cab, 4 .ssmssqlproj, 3 .pfx, 2 .sh, 2 .xslt, 1 .code-workspace, 1 .crt, 1 .doc, 1 .docx, 1 .editorconfig, 1 .gitignore, 1 .key, 1 .mssql2012, 1 .mssql2014, 1 .mssql2016, 1 .mssql2017, 1 .mssql2019, 1 .ssmssln, 1 .tdf, 1 .xlsx, 1 .XML, 1 CNAME, 1 CODEOWNERS, 1 Dockerfile.
- Left undrawn, as the readers say: dot-sources and imports whose path the text does not fix, left unlinked: 3; names several scripts create, left unlinked: 77; loads whose path the text fixes but no file of the workspace holds, left unlinked: 2.
- Held to 11 lines read by hand in the source: 2 true lines drawn, 0 false lines still drawn, 5 false lines no longer drawn, 4 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .sql | 281 | 229 | 864 | 762 |
| .ps1 | 38 | 8 | 71 | 61 |
| .sqlpromptsnippet | 37 | 0 | 0 | 0 |
| .cs | 17 | 17 | 25 | 15 |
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
- Time and memory: 136.8 s, 1,395 MiB at the peak, the machine's load average 7.9 when it began and 7.3 when it ended.
- The leave-out preview, seeded from the corpus's 26 ignore files: 10,914 kept, 26 left out (version control: 0 files and 1 folder; the list's lines: 26 files and 2 folders), 1 folder not looked inside; 3.9 s.
- The scan took up 10,750 files and its stored form holds 10,750.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 305 .less, 299 .SqlDataProvider, 200 .resx, 157 .txt, 99 .scss, 94 .csv, 92 .xml, 87 .vb, 66 .resources, 59 .dnn, 41 .build, 26 .gitignore, 18 .yml, 7 .editorconfig, 7 .props, 6 .browser, 6 .template, 5 .targets, 5 .xslt, 4 .DotSettings, 3 .bat, 3 .map, 2 .cur, 2 .dnndb, 2 .esproj, 2 .gitattributes, 2 .mdf, 2 .npmignore, 2 .nuspec, 2 .zip, 1 .bmp, 1 .browserslistrc, 1 .bundle, 1 .cd, 1 .cmd, 1 .dat, 1 .dll, 1 .gitkeep, 1 .hintrc, 1 .node-version, 1 .npmrc, 1 .pdb, 1 .prettierrc, 1 .sh, 1 .slnf, 1 .snap, 1 .xsl, 1 .xsx, 1 .yarnclean.
- Read by a rule other than UTF-8: 0 as UTF-16, 3 as Windows-1252; not text: none.
- Left undrawn, as the readers say: connections to files the scan left out, counted and not named: 4; imports of a path where the scan finds no file, left unread and labelled as written: 479; type names declared only outside the project's reach, left unlinked: 1; paths no file in the workspace holds, left unlinked: 7; re-exports of everything a path offers where the scan finds no file, their names unknown: 2.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .cs | 3,973 | 3,891 | 23,812 | 21,988 |
| .js | 1,330 | 504 | 1,032 | 692 |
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
- Time and memory: 91.7 s, 977 MiB at the peak, the machine's load average 7.2 when it began and 7.3 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 7,943 kept, 21 left out (version control: 0 files and 1 folder; the list's lines: 21 files and 2 folders), 1 folder not looked inside; 2.8 s.
- The scan took up 7,890 files and its stored form holds 7,890.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 230 .dll, 105 .less, 57 .resx, 45 .xml, 15 .txt, 11 .sfMarkup, 10 .sfFields, 6 .targets, 5 .ai, 5 .xsl, 4 .pubxml, 3 .browser, 2 .bmp, 2 .db, 2 .map, 2 .mds, 2 .php, 2 .sfHelp, 2 .skin, 2 .webmanifest, 1 .def, 1 .editorconfig, 1 .exe, 1 .gitignore, 1 .gz, 1 .manifest, 1 .patch, 1 .proj, 1 .props, 1 .sample, 1 .swf, 1 .tasks, 1 .yml.
- Read by a rule other than UTF-8: 2 as UTF-16, 29 as Windows-1252; not text: `Web/Data/sqlitedb/mojo-seed.db.config` (it holds zero bytes, as no text in UTF-8 or Windows-1252 does, and is not UTF-16 that can be told without a byte-order mark).
- Left undrawn, as the readers say: type names several projects in reach declare, left unlinked: 874; type names declared only outside the project's reach, left unlinked: 19; paths several projects hold, left unlinked: 149; paths from the site's root, left unlinked: 6; paths no file in the workspace holds, left unlinked: 5; connections to files the scan left out, counted and not named: 6; names several scripts create, left unlinked: 190.
- Held to 13 lines read by hand in the source: 0 true lines drawn, 0 false lines still drawn, 6 false lines no longer drawn, 7 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .config | 2,427 | 5 | 96 | 0 |
| .cs | 1,900 | 1,864 | 11,243 | 10,244 |
| .js | 1,136 | 70 | 7 | 0 |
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
| .sql | 46 | 32 | 25 | 0 |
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
- Time and memory: 3.4 s, 220 MiB at the peak, the machine's load average 7.3 when it began and 7.2 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 613 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 2.6 s.
- The scan took up 589 files and its stored form holds 589.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 138 .tps, 94 .pks, 92 .pkb, 87 .tpb, 24 .sh, 17 .syn, 10 .yml, 3 .pck, 2 .pkg, 1 .br, 1 .env, 1 .gitattributes, 1 .gitignore, 1 .gitmodules, 1 .jar, 1 .properties, 1 .trg, 1 BUILD\_NO, 1 VERSION.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .tps | 138 | 0 | 0 | 0 |
| .pks | 94 | 0 | 0 | 0 |
| .pkb | 92 | 0 | 0 | 0 |
| .tpb | 87 | 0 | 0 | 0 |
| .sql | 78 | 23 | 112 | 9 |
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

## bugnet

.NET Framework 4.5 Web Forms with a SQL Server database project: one procedure a .sql file, called by constants through the data provider's own helper. <https://github.com/rhessinger/bugnet> at `cfab4aeacc7224425db86f0e1f94cf24e22acf2a`; MS-PL, in README.md.

- Fetch: fetched in 3.0 s.
- Ended: finished, with exit code 0.
- Time and memory: 23.9 s, 490 MiB at the peak, the machine's load average 7.1 when it began and 5.9 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 2,702 kept, 4 left out (version control: 0 files and 1 folder; the list's lines: 4 files), 1 folder not looked inside; 2.0 s.
- The scan took up 2,691 files and its stored form holds 2,691.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 803 .resx, 106 .xslt, 10 .txt, 7 .map, 4 .xml, 2 .disco, 2 .settings, 2 .wsdl, 1 .ai, 1 .bat, 1 .build, 1 .dgml, 1 .dll, 1 .gitattributes, 1 .gitignore, 1 .LDF, 1 .otf, 1 .proj, 1 .props, 1 .sitemap, 1 .sqlproj, 1 .targets, 1 .yml.
- Read by a rule other than UTF-8: 0 as UTF-16, 3 as Windows-1252; not text: none.
- Left undrawn, as the readers say: type names declared only outside the project's reach, left unlinked: 35; names several scripts create, left unlinked: 590.
- Held to its oracle of 60 places where C# names a stored procedure, each read by hand: 0 joined to the file that creates the procedure, 1 rightly joined to nothing, 59 known misses, none broken. The known misses: the by-name rule (the csharp-to-procedures record, section 12) joins the file that holds the name as a string constant's whole value: SqlDataProviderConstants.cs, which this call's file reaches by a C\# line (the partial class's peer); the call's own file holds only the constant's name, so the line stands one step away and this place is not joined from its file.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .cs | 810 | 747 | 3,394 | 3,251 |
| .resx | 803 | 0 | 0 | 0 |
| .sql | 278 | 252 | 718 | 524 |
| .js | 226 | 15 | 0 | 0 |
| .gif | 112 | 0 | 0 | 0 |
| .xslt | 106 | 0 | 0 | 0 |
| .png | 85 | 0 | 0 | 0 |
| .ascx | 62 | 61 | 105 | 105 |
| .css | 45 | 0 | 126 | 121 |
| .aspx | 39 | 37 | 105 | 105 |
| .config | 36 | 10 | 75 | 0 |
| .csproj | 23 | 23 | 322 | 56 |
| .txt | 10 | 0 | 0 | 0 |
| .map | 7 | 0 | 0 | 0 |
| .html | 4 | 2 | 0 | 0 |
| .svg | 4 | 0 | 0 | 0 |
| .xml | 4 | 0 | 0 | 0 |
| .disco | 2 | 0 | 0 | 0 |
| .eot | 2 | 0 | 0 | 0 |
| .htm | 2 | 0 | 0 | 0 |
| .settings | 2 | 0 | 0 | 0 |
| .ttf | 2 | 0 | 0 | 0 |
| .woff | 2 | 0 | 0 | 0 |
| .woff2 | 2 | 0 | 0 | 0 |
| .wsdl | 2 | 0 | 0 | 0 |
| .ai | 1 | 0 | 0 | 0 |
| .asax | 1 | 0 | 1 | 1 |
| .asmx | 1 | 0 | 1 | 1 |
| .bat | 1 | 0 | 0 | 0 |
| .build | 1 | 0 | 0 | 0 |
| .dgml | 1 | 0 | 0 | 0 |
| .dll | 1 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 |
| .ico | 1 | 0 | 0 | 0 |
| .jpg | 1 | 0 | 0 | 0 |
| .ldf | 1 | 0 | 0 | 0 |
| .master | 1 | 1 | 2 | 2 |
| .otf | 1 | 0 | 0 | 0 |
| .proj | 1 | 0 | 0 | 0 |
| .props | 1 | 0 | 0 | 0 |
| .sitemap | 1 | 0 | 0 | 0 |
| .sln | 1 | 0 | 20 | 20 |
| .sqlproj | 1 | 0 | 0 | 0 |
| .targets | 1 | 0 | 0 | 0 |
| .yml | 1 | 0 | 0 | 0 |

## appleseed

.NET Framework 4.6 Web Forms portal: SqlCommand with CommandType.StoredProcedure written out by hand, procedures in install and upgrade .sql scripts. <https://github.com/Appleseed/portal> at `d2d8e825d590b9aac19b32ab7fee390c338b3737`; Apache 2.0, in LICENSE.

- Fetch: fetched in 7.8 s.
- Ended: finished, with exit code 0.
- Time and memory: 90.1 s, 1,023 MiB at the peak, the machine's load average 6.1 when it began and 5.2 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 6,667 kept, 26 left out (version control: 0 files and 1 folder; the list's lines: 26 files and 2 folders), 1 folder not looked inside; 2.7 s.
- The scan took up 6,612 files and its stored form holds 6,612.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 545 .xml, 266 .\_, 195 .dll, 63 .txt, 57 .resx, 40 .less, 32 .nupkg, 26 .pdb, 24 .php, 23 .cfm, 16 .xslt, 14 .asp, 9 .bat, 9 .lasso, 8 .pl, 7 .cgi, 6 .afp, 6 .cd, 6 .htc, 6 .map, 6 .xsl, 5 .swf, 4 .xdt, 3 .browser, 3 .cfc, 3 .otf, 3 .settings, 2 .Admin, 2 .standard, 2 .zip, 2 css, 1 .afpa, 1 .bmp, 1 .bundle, 1 .code, 1 .cshtml1, 1 .exe, 1 .feature, 1 .fla, 1 .gitignore, 1 .layout, 1 .ndproj, 1 .nuspec, 1 .pfx, 1 .pubxml, 1 .StyleCop, 1 .transform, 1 .xls, 1 .xsc, 1 .xss, 1 .xsx, 1 css(1).
- Read by a rule other than UTF-8: 18 as UTF-16, 204 as Windows-1252; not text: none.
- Left undrawn, as the readers say: type names several projects in reach declare, left unlinked: 118; type names declared only outside the project's reach, left unlinked: 22; service contracts no file of the scan declares, left unlinked: 1; names several scripts create, left unlinked: 206; paths from the site's root, left unlinked: 48; paths no file in the workspace holds, left unlinked: 2.
- Held to its oracle of 72 places where C# names a stored procedure, each read by hand: 17 joined to the file that creates the procedure, 17 rightly joined to nothing, 8 known misses, 30 broken. The known misses: no rule follows a wrapper since root's ruling of 2026-12-03 after the review; and beyond that, hasPermissions changes the name it is given before it runs it (procedureName = procedureName + "Recycler" when the module is in the recycler, Security.cs:1053 and Security - No Corta Sesion.cs:149), so the call names one of two procedures at run time and the wrapper rule, which follows a parameter only unchanged, rightly leaves it; found in building the rule, the truth of these two places corrected on 2026-12-03; no rule follows a wrapper since root's ruling of 2026-12-03 after the review; and beyond that, GetPermissions and getPermissions are methods of PortalSecurity, which Security.cs and "Security - No Corta Sesion.cs" both declare, not partial, in one project; the project's .csproj compiles Security.cs alone, but the reader reads no Compile list and, as it does for a type name, leaves a call it cannot tell between two declarations unresolved; the by-name rule (the csharp-to-procedures record, section 12) joins a call's file when the name stands there as a plain string where a command's text is set, and the name here is chosen by a conditional (\`useRecycler ? "A" : "B"\`), which it does not read.

| Place | File and line | Wanted | Found |
| --- | --- | --- | --- |
| appleseed-001 | `Master/Appleseed/Projects/Appleseed.Framework.Core/Configuration/Settings/ModuleSettings.cs:312` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-003 | `Master/Appleseed/Projects/Appleseed.Framework.Core/Configuration/Settings/PageSettings.cs:366` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.4.0.1764.sql | not joined |
| appleseed-004 | `Master/Appleseed/Projects/Appleseed.Framework.Core/Configuration/Settings/PageSettings.cs:431` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-005 | `Master/Appleseed/Projects/Appleseed.Framework.Core/Configuration/Settings/PortalSettings.cs:2582` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-007 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/ModulesDB.cs:252` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1613.sql | not joined |
| appleseed-009 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/ModulesDB.cs:729` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111Z.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.4.0.1785.sql | not joined |
| appleseed-010 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/ModulesDB.cs:758` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.4.0.1771.sql | not joined |
| appleseed-011 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/ModulesDB.cs:860` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-012 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/ModulesDB.cs:1235` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/2.0.0.1881.sql | not joined |
| appleseed-013 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/ModulesDB.cs:1374` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-015 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/PagesDB.cs:188` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111Z.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.4.0.1788.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/2.0.0.1881.sql | not joined |
| appleseed-016 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/PagesDB.cs:566` | joined to Master/Appleseed/WebSites/Appleseed/DesktopModules/CoreModules/Pages/install.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111Z.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.4.0.1789.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/2.0.0.1881.sql | not joined |
| appleseed-017 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/PagesDB.cs:617` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/2.0.0.1881.sql | not joined |
| appleseed-018 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/PagesDB.cs:901` | joined to Master/Appleseed/WebSites/Appleseed/DesktopModules/CoreModules/PageFriendlyURL/install.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/2.0.0.1896.sql | not joined |
| appleseed-019 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/PortalsDB.cs:169` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-020 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/PortalsDB.cs:654` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-021 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/RecyclerDB.cs:174` | joined to Master/Appleseed/WebSites/Appleseed/DesktopModules/CoreModules/Recycler/Install.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.4.0.1803.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/2.0.0.1892.sql | not joined |
| appleseed-022 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/WorkFlowDB.cs:66` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-023 | `Master/Appleseed/Projects/Appleseed.Framework.Core/DAL/WorkFlowDB.cs:167` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.1.7.1111.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-025 | `Master/Appleseed/Projects/Appleseed.Framework.Core/Monitoring/Utility.cs:177` | joined to Master/Appleseed/WebSites/Appleseed/DesktopModules/CoreModules/Monitoring/install.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1732.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/2.0.0.1881.sql | not joined |
| appleseed-047 | `Master/Appleseed/Projects/Appleseed.Framework/DAL/Modules/BlacklistDB.cs:75` | joined to Master/Appleseed/WebSites/Appleseed/DesktopModules/CoreModules/Newsletter/Blacklist\_Install.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-056 | `Master/Appleseed/Projects/Appleseed.Framework/DAL/Modules/DiscussionDB.cs:61` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1630.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1706.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1727.sql | not joined |
| appleseed-059 | `Master/Appleseed/Projects/Appleseed.Framework/DAL/Modules/DocumentDB.cs:229` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1604.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1608.sql | not joined |
| appleseed-062 | `Master/Appleseed/Projects/Appleseed.Framework/DAL/Modules/HtmlTextDB.cs:108` | joined to Master/Appleseed/WebSites/Appleseed/DesktopModules/CommunityModules/HTMLDocument/Appleseed.HtmlDoc.Versioning.DBChanges.SQLScript.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/2.0.0.1895.sql | not joined |
| appleseed-063 | `Master/Appleseed/Projects/Appleseed.Framework/DAL/Modules/HtmlTextDB.cs:179` | joined to Master/Appleseed/WebSites/Appleseed/DesktopModules/CommunityModules/HTMLDocument/install.sql, Master/Appleseed/WebSites/Appleseed/DesktopModules/CoreModules/HTMLDocument/install.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-065 | `Master/Appleseed/Projects/Appleseed.Framework/DAL/Modules/LinksDB.cs:218` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1737.sql | not joined |
| appleseed-066 | `Master/Appleseed/Projects/Appleseed.Framework/DAL/Modules/MilestonesDB.cs:160` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1613.sql | not joined |
| appleseed-067 | `Master/Appleseed/Projects/Appleseed.Framework/DAL/Modules/NewsletterHtmlTextDB.cs:28` | joined to Master/Appleseed/WebSites/Appleseed/DesktopModules/CommunityModules/HTMLDocument/install.sql, Master/Appleseed/WebSites/Appleseed/DesktopModules/CoreModules/HTMLDocument/install.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-068 | `Master/Appleseed/Projects/Appleseed.Framework/DAL/Modules/NewsletterHtmlTextDB.cs:97` | joined to Master/Appleseed/WebSites/Appleseed/DesktopModules/CommunityModules/HTMLDocument/install.sql, Master/Appleseed/WebSites/Appleseed/DesktopModules/CoreModules/HTMLDocument/install.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql | not joined |
| appleseed-069 | `Master/Appleseed/Projects/Appleseed.Framework/DAL/Modules/PicturesDB.cs:92` | joined to Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1601\_01\_Procedures.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/1.2.8.1610.sql, Master/Appleseed/WebSites/Appleseed/Setup/Scripts/2.0.0.1888.sql | not joined |

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .gif | 1,245 | 0 | 0 | 0 |
| .png | 1,236 | 0 | 0 | 0 |
| .cs | 845 | 757 | 3,024 | 2,779 |
| .js | 823 | 266 | 37 | 31 |
| .xml | 545 | 0 | 0 | 0 |
| .\_ | 266 | 0 | 0 | 0 |
| .css | 246 | 0 | 830 | 654 |
| .sql | 219 | 109 | 733 | 488 |
| .dll | 195 | 0 | 0 | 0 |
| .html | 123 | 87 | 416 | 311 |
| .ascx | 107 | 91 | 76 | 63 |
| .aspx | 73 | 69 | 138 | 113 |
| .txt | 63 | 0 | 0 | 0 |
| .config | 57 | 27 | 83 | 4 |
| .jpg | 57 | 0 | 0 | 0 |
| .resx | 57 | 0 | 0 | 0 |
| .less | 40 | 0 | 0 | 0 |
| .csproj | 32 | 32 | 672 | 77 |
| .nupkg | 32 | 0 | 0 | 0 |
| .cshtml | 31 | 17 | 19 | 10 |
| .pdb | 26 | 0 | 0 | 0 |
| .php | 24 | 0 | 0 | 0 |
| .cfm | 23 | 0 | 0 | 0 |
| .master | 18 | 18 | 35 | 32 |
| .xslt | 16 | 0 | 0 | 0 |
| .asp | 14 | 0 | 0 | 0 |
| .woff | 13 | 0 | 0 | 0 |
| .py | 12 | 12 | 71 | 47 |
| .svg | 11 | 0 | 0 | 0 |
| .bat | 9 | 0 | 0 | 0 |
| .eot | 9 | 0 | 0 | 0 |
| .lasso | 9 | 0 | 0 | 0 |
| .ttf | 9 | 0 | 0 | 0 |
| .pl | 8 | 0 | 0 | 0 |
| .cgi | 7 | 0 | 0 | 0 |
| .afp | 6 | 0 | 0 | 0 |
| .cd | 6 | 0 | 0 | 0 |
| .htc | 6 | 0 | 0 | 0 |
| .map | 6 | 0 | 0 | 0 |
| .xsl | 6 | 0 | 0 | 0 |
| .swf | 5 | 0 | 0 | 0 |
| .woff2 | 5 | 0 | 0 | 0 |
| .htm | 4 | 2 | 28 | 23 |
| .json | 4 | 1 | 0 | 0 |
| .xdt | 4 | 0 | 0 | 0 |
| .asmx | 3 | 0 | 3 | 3 |
| .browser | 3 | 0 | 0 | 0 |
| .cfc | 3 | 0 | 0 | 0 |
| .edmx | 3 | 3 | 66 | 35 |
| .otf | 3 | 0 | 0 | 0 |
| .settings | 3 | 0 | 0 | 0 |
| .sln | 3 | 0 | 28 | 24 |
| .admin | 2 | 0 | 0 | 0 |
| .asax | 2 | 0 | 2 | 2 |
| .ashx | 2 | 0 | 0 | 0 |
| .ico | 2 | 0 | 0 | 0 |
| .standard | 2 | 0 | 0 | 0 |
| .zip | 2 | 0 | 0 | 0 |
| css | 2 | 0 | 0 | 0 |
| .afpa | 1 | 0 | 0 | 0 |
| .bmp | 1 | 0 | 0 | 0 |
| .bundle | 1 | 0 | 0 | 0 |
| .code | 1 | 0 | 0 | 0 |
| .cshtml1 | 1 | 0 | 0 | 0 |
| .dbml | 1 | 1 | 8 | 8 |
| .exe | 1 | 0 | 0 | 0 |
| .feature | 1 | 0 | 0 | 0 |
| .fla | 1 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 |
| .layout | 1 | 0 | 0 | 0 |
| .ndproj | 1 | 0 | 0 | 0 |
| .nuspec | 1 | 0 | 0 | 0 |
| .pfx | 1 | 0 | 0 | 0 |
| .ps1 | 1 | 0 | 0 | 0 |
| .pubxml | 1 | 0 | 0 | 0 |
| .stylecop | 1 | 0 | 0 | 0 |
| .svc | 1 | 0 | 1 | 1 |
| .transform | 1 | 0 | 0 | 0 |
| .xls | 1 | 0 | 0 | 0 |
| .xsc | 1 | 0 | 0 | 0 |
| .xsd | 1 | 1 | 0 | 0 |
| .xss | 1 | 0 | 0 | 0 |
| .xsx | 1 | 0 | 0 | 0 |
| css(1) | 1 | 0 | 0 | 0 |

## subtext

.NET Framework 4.0 Web Forms: procedures called by name through the project's own wrappers, created in .sql scripts whose schema is a Management Studio template parameter. <https://github.com/haacked/Subtext> at `87a2d90dae02022471cd52aa5f3004f778cc4c0b`; MIT, in LICENSE.

- Fetch: fetched in 6.4 s.
- Ended: finished, with exit code 0.
- Time and memory: 28.8 s, 344 MiB at the peak, the machine's load average 4.9 when it began and 10.6 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 2,739 kept, 155 left out (version control: 0 files and 1 folder; the list's lines: 155 files and 1 folder), 1 folder not looked inside; 2.6 s.
- The scan took up 2,716 files and its stored form holds 2,716.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 168 .dll, 65 .xml, 54 .resx, 26 .nupkg, 17 .nuspec, 16 .txt, 5 .xsl, 4 .cmd, 4 .htc, 3 .chm, 3 .doc, 3 .settings, 3 .tt, 2 .bat, 2 .bin, 2 .bmp, 2 .build, 2 .rtf, 1 .cfm, 1 .disco, 1 .FxCop, 1 .gitattributes, 1 .gitignore, 1 .manifest, 1 .map, 1 .mdf, 1 .patch, 1 .pdf, 1 .php, 1 .pl, 1 .pp, 1 .swf, 1 .tdnet, 1 .template, 1 .transform, 1 .wsdl, 1 .zip.
- Read by a rule other than UTF-8: 0 as UTF-16, 8 as Windows-1252; not text: none.
- Left undrawn, as the readers say: type names declared only outside the project's reach, left unlinked: 35; service contracts no file of the scan declares, left unlinked: 1.
- Held to its oracle of 60 places where C# names a stored procedure, each read by hand: 0 joined to the file that creates the procedure, 0 rightly joined to nothing, 60 known misses, none broken. The known misses: every call goes through GetReader, NonQueryBool or NonQueryInt, whose name reaches SqlHelper only through a lambda that ExecuteQueryAndLogError invokes, and every procedure's schema is written as Management Studio's template parameter \[\<dbUser,varchar,dbo\>\], to which a one-part name does not bind; following a delegate's flow and reading a template parameter are both held as designs (the record of 2026-12-03).

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .cs | 871 | 856 | 4,185 | 3,734 |
| .ascx | 544 | 541 | 363 | 363 |
| .gif | 275 | 0 | 0 | 0 |
| .dll | 168 | 0 | 0 | 0 |
| .png | 151 | 0 | 0 | 0 |
| .js | 109 | 87 | 28 | 28 |
| .css | 89 | 0 | 270 | 192 |
| .jpg | 88 | 0 | 0 | 0 |
| .xml | 65 | 0 | 0 | 0 |
| .aspx | 57 | 53 | 75 | 75 |
| .resx | 54 | 0 | 0 | 0 |
| .html | 48 | 37 | 75 | 75 |
| .config | 42 | 7 | 28 | 0 |
| .nupkg | 26 | 0 | 0 | 0 |
| .nuspec | 17 | 0 | 0 | 0 |
| .txt | 16 | 0 | 0 | 0 |
| .sql | 14 | 7 | 91 | 60 |
| .csproj | 11 | 11 | 164 | 14 |
| .master | 8 | 8 | 10 | 10 |
| .xsl | 5 | 0 | 0 | 0 |
| .cmd | 4 | 0 | 0 | 0 |
| .htc | 4 | 0 | 0 | 0 |
| .chm | 3 | 0 | 0 | 0 |
| .doc | 3 | 0 | 0 | 0 |
| .htm | 3 | 0 | 5 | 0 |
| .settings | 3 | 0 | 0 | 0 |
| .tt | 3 | 0 | 0 | 0 |
| .bat | 2 | 0 | 0 | 0 |
| .bin | 2 | 0 | 0 | 0 |
| .bmp | 2 | 0 | 0 | 0 |
| .build | 2 | 0 | 0 | 0 |
| .ico | 2 | 0 | 0 | 0 |
| .rtf | 2 | 0 | 0 | 0 |
| .asax | 1 | 0 | 1 | 1 |
| .ashx | 1 | 0 | 1 | 1 |
| .cfm | 1 | 0 | 0 | 0 |
| .disco | 1 | 0 | 0 | 0 |
| .fxcop | 1 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 |
| .manifest | 1 | 0 | 0 | 0 |
| .map | 1 | 0 | 0 | 0 |
| .mdf | 1 | 0 | 0 | 0 |
| .patch | 1 | 0 | 0 | 0 |
| .pdf | 1 | 0 | 0 | 0 |
| .php | 1 | 0 | 0 | 0 |
| .pl | 1 | 0 | 0 | 0 |
| .pp | 1 | 0 | 0 | 0 |
| .sln | 1 | 0 | 9 | 9 |
| .swf | 1 | 0 | 0 | 0 |
| .tdnet | 1 | 0 | 0 | 0 |
| .template | 1 | 0 | 0 | 0 |
| .transform | 1 | 0 | 0 | 0 |
| .wsdl | 1 | 0 | 0 | 0 |
| .xsd | 1 | 0 | 0 | 0 |
| .zip | 1 | 0 | 0 | 0 |

## websitepanel-trunk

.NET Framework 3.5 to 4 of 2011, exported from Subversion: a Web Forms portal calling ASMX services through generated SOAP proxies, projects joined by assembly references to a shared Bin folder, procedures named with a prefix in one 728 KB install script, VB.NET providers, batch files and committed DLLs. <https://github.com/ShaneMcC/websitepanel> at `eccd6a10beb988b6fec884e8e8ef1b078c15a516`, the folder `WebsitePanel/Trunk`; BSD 3-Clause, in each source file's header and NOTICE.rtf.

- Fetch: fetched in 20.5 s.
- Ended: finished, with exit code 0.
- Time and memory: 57.2 s, 913 MiB at the peak, the machine's load average 11.6 when it began and 8.2 when it ended.
- The leave-out preview, seeded from the corpus's 0 ignore files: 3,965 kept, 0 left out, 0 folders not looked inside; 2.6 s.
- The scan took up 3,965 files and its stored form holds 3,965.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 563 .resx, 49 .vb, 33 .dll, 16 .bmp, 10 .settings, 8 .myapp, 6 .txt, 5 .bat, 5 .skin, 4 .snk, 4 .xml, 3 .rdlc, 2 .build, 2 .exe, 2 .xsc, 2 .xss, 1 .browser, 1 .cab, 1 .docx, 1 .vdproj, 1 .vsd.
- Read by a rule other than UTF-8: 0 as UTF-16, 3 as Windows-1252; not text: none.
- Left undrawn, as the readers say: type names declared only outside the project's reach, left unlinked: 3,586; service contracts no file of the scan declares, left unlinked: 32.
- Held to 30 lines read by hand in the source: 26 true lines drawn, 0 false lines still drawn, 0 false lines no longer drawn, 4 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .cs | 2,040 | 1,975 | 10,754 | 10,448 |
| .ascx | 572 | 556 | 1,601 | 1,601 |
| .resx | 563 | 0 | 0 | 0 |
| .png | 314 | 0 | 0 | 0 |
| .gif | 101 | 0 | 0 | 0 |
| .csproj | 61 | 61 | 471 | 91 |
| .asmx | 53 | 0 | 53 | 53 |
| .vb | 49 | 0 | 0 | 0 |
| .dll | 33 | 0 | 0 | 0 |
| .config | 25 | 8 | 0 | 0 |
| .css | 19 | 0 | 49 | 21 |
| .bmp | 16 | 0 | 0 | 0 |
| .ico | 12 | 0 | 0 | 0 |
| .settings | 10 | 0 | 0 | 0 |
| .sln | 10 | 0 | 70 | 70 |
| .aspx | 8 | 6 | 10 | 10 |
| .myapp | 8 | 0 | 0 | 0 |
| .vbproj | 8 | 8 | 42 | 18 |
| .js | 6 | 6 | 0 | 0 |
| .txt | 6 | 0 | 0 | 0 |
| .ashx | 5 | 0 | 3 | 3 |
| .bat | 5 | 0 | 0 | 0 |
| .skin | 5 | 0 | 0 | 0 |
| .sql | 5 | 1 | 17 | 6 |
| .snk | 4 | 0 | 0 | 0 |
| .xml | 4 | 0 | 0 | 0 |
| .asax | 3 | 0 | 3 | 3 |
| .rdlc | 3 | 0 | 0 | 0 |
| .build | 2 | 0 | 0 | 0 |
| .exe | 2 | 0 | 0 | 0 |
| .htm | 2 | 0 | 0 | 0 |
| .xsc | 2 | 0 | 0 | 0 |
| .xsd | 2 | 2 | 0 | 0 |
| .xss | 2 | 0 | 0 | 0 |
| .browser | 1 | 0 | 0 | 0 |
| .cab | 1 | 0 | 0 | 0 |
| .docx | 1 | 0 | 0 | 0 |
| .vdproj | 1 | 0 | 0 | 0 |
| .vsd | 1 | 0 | 0 | 0 |

## websitepanel-svn

the same Subversion export whole, its Trunk, Branches and Releases side by side: 45,252 files, the scale of a legacy checkout taken without choosing a branch. <https://github.com/ShaneMcC/websitepanel> at `eccd6a10beb988b6fec884e8e8ef1b078c15a516`; BSD 3-Clause, in each source file's header and NOTICE.rtf.

- Fetch: fetched in 12.2 s.
- Ended: ran out of heap, with exit code 134. FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
- Time and memory: 696.9 s, 2,468 MiB at the peak, the machine's load average 7.7 when it began and 7.6 when it ended.
- The leave-out preview, seeded from the corpus's 0 ignore files: 45,252 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 3.8 s.
- Left in the corpus by the run: nothing.
- Said on the error stream: \<--- Last few GCs ---\>
- Said on the error stream: \[1095778:0x2ce2d000\]   690988 ms: Mark-Compact 2031.4 (2053.9) -\> 2024.2 (2054.0) MB, pooled: 0.0 MB, 2129.70 / 0.00 ms (average mu = 0.193, current mu = 0.121) allocation failure; scavenge might not succeed
- Said on the error stream: \[1095778:0x2ce2d000\]   695870 ms: Mark-Compact 2031.0 (2056.8) -\> 2014.5 (2050.5) MB, pooled: 4.8 MB, 4822.84 / 0.01 ms (average mu = 0.075, current mu = 0.012) allocation failure; scavenge might not succeed
- Said on the error stream: ----- Native stack trace -----
- Said on the error stream: 1: 0x842e50  \[/usr/local/bin/node\]
- Said on the error stream: 2: 0x8430bd node::OOMErrorHandler(char const\*, v8::OOMDetails const\&) \[/usr/local/bin/node\]
- Said on the error stream: 3: 0xcd716b  \[/usr/local/bin/node\]
- Said on the error stream: 4: 0xf46aa5  \[/usr/local/bin/node\]
- Said on the error stream: 5: 0xf44cac  \[/usr/local/bin/node\]
- Said on the error stream: 6: 0xf37d44  \[/usr/local/bin/node\]
- Said on the error stream: 7: 0xf37b6c  \[/usr/local/bin/node\]
- Said on the error stream: 8: 0xf47cc9  \[/usr/local/bin/node\]
- And 12 more lines on the error stream, not kept here.

## news-articles

VB.NET Web Forms: a DotNetNuke module whose controls' code-behind is all VB, with web references, committed DLLs and solution user files, and SQL Server scripts in provider form. <https://github.com/ventrian/News-Articles> at `7c2a88c3e28313eb03e08f2079df9ca8a5b9967c`; MIT, in LICENSE.md.

- Fetch: fetched in 2.1 s.
- Ended: finished, with exit code 0.
- Time and memory: 3.7 s, 224 MiB at the peak, the machine's load average 7.9 when it began and 7.6 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 774 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 1.9 s.
- The scan took up 772 files and its stored form holds 772.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 229 .SqlDataProvider, 217 .vb, 49 .resx, 18 .zip, 7 .xml, 5 .dll, 3 .suo, 1 .disco, 1 .dnn, 1 .DS\_Store, 1 .gitignore, 1 .manifest, 1 .map, 1 .myapp, 1 .settings, 1 .sps, 1 .swf, 1 .wsdl.
- Read by a rule other than UTF-8: 0 as UTF-16, 2 as Windows-1252; not text: none.
- Left undrawn, as the readers say: paths no file in the workspace holds, left unlinked: 52.
- Held to 23 lines read by hand in the source: 20 true lines drawn, 0 false lines still drawn, 0 false lines no longer drawn, 3 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .sqldataprovider | 229 | 0 | 0 | 0 |
| .vb | 217 | 0 | 0 | 0 |
| .html | 87 | 9 | 94 | 8 |
| .gif | 57 | 0 | 0 | 0 |
| .resx | 49 | 0 | 0 | 0 |
| .ascx | 46 | 46 | 136 | 86 |
| .zip | 18 | 0 | 0 | 0 |
| .png | 14 | 0 | 0 | 0 |
| .js | 9 | 3 | 0 | 0 |
| .xml | 7 | 0 | 0 | 0 |
| .css | 5 | 0 | 31 | 7 |
| .dll | 5 | 0 | 0 | 0 |
| .ashx | 4 | 0 | 4 | 3 |
| .aspx | 4 | 1 | 4 | 3 |
| .suo | 3 | 0 | 0 | 0 |
| .sln | 2 | 0 | 3 | 3 |
| .vbproj | 2 | 2 | 34 | 1 |
| .config | 1 | 0 | 0 | 0 |
| .disco | 1 | 0 | 0 | 0 |
| .dnn | 1 | 0 | 0 | 0 |
| .ds\_store | 1 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 |
| .jpg | 1 | 0 | 0 | 0 |
| .manifest | 1 | 0 | 0 | 0 |
| .map | 1 | 0 | 0 | 0 |
| .myapp | 1 | 0 | 0 | 0 |
| .settings | 1 | 0 | 0 | 0 |
| .sps | 1 | 0 | 0 | 0 |
| .swf | 1 | 0 | 0 | 0 |
| .wsdl | 1 | 0 | 0 | 0 |
| .xsd | 1 | 0 | 0 | 0 |

## eshop-modernizing

.NET Framework 4.7 Web Forms and MVC with Entity Framework 6, and a WinForms client calling a WCF service through a generated service reference; Bootstrap and jQuery scripts as such templates ship them. <https://github.com/dotnet-architecture/eShopModernizing> at `63bc9ec4414d7e281dc9f9d7bdcf70030950457d`; MIT, in LICENSE.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 18.1 s, 618 MiB at the peak, the machine's load average 7.6 when it began and 7.3 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 1,299 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 2.2 s.
- The scan took up 1,291 files and its stored form holds 1,291.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 120 .map, 31 .xml, 31 .yml, 12 .csv, 10 .datasource, 7 .zip, 5 .pdf, 4 .dcproj, 4 .env, 4 .resx, 3 .dockerignore, 3 .pubxml, 3 .sfproj, 3 Dockerfile, 2 .epub, 2 .manifest, 2 .mobi, 2 .settings, 2 .sh, 2 .svcinfo, 2 schema484738234, 2 schema537093963, 1 .cmd, 1 .disco, 1 .exe, 1 .gitattributes, 1 .gitignore, 1 .svcmap, 1 .txt, 1 .vsconfig, 1 .wsdl, 1 .xsl, 1 .yaml, 1 schema096766578, 1 schema346534634, 1 schema362694666, 1 schema684334110, 1 schema694673094, 1 schema743382747.
- Left undrawn, as the readers say: service contracts two or more files of the scan declare, left unlinked: 2; paths several projects hold, left unlinked: 14.
- Held to 24 lines read by hand in the source: 20 true lines drawn, 0 false lines still drawn, 0 false lines no longer drawn, 4 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .png | 329 | 0 | 0 | 0 |
| .cs | 214 | 205 | 677 | 537 |
| .js | 195 | 72 | 2 | 1 |
| .map | 120 | 0 | 0 | 0 |
| .css | 45 | 0 | 45 | 42 |
| .config | 40 | 11 | 397 | 8 |
| .xml | 31 | 0 | 0 | 0 |
| .yml | 31 | 0 | 0 | 0 |
| .cshtml | 28 | 3 | 0 | 0 |
| .json | 26 | 26 | 0 | 0 |
| .ttf | 18 | 0 | 0 | 0 |
| .aspx | 12 | 12 | 24 | 12 |
| .csv | 12 | 0 | 0 | 0 |
| .sql | 12 | 12 | 0 | 0 |
| .csproj | 11 | 11 | 568 | 2 |
| .datasource | 10 | 0 | 0 | 0 |
| .eot | 10 | 0 | 0 | 0 |
| .ps1 | 10 | 7 | 3 | 0 |
| .svg | 10 | 0 | 0 | 0 |
| .woff | 10 | 0 | 0 | 0 |
| .woff2 | 10 | 0 | 0 | 0 |
| .sln | 7 | 0 | 16 | 16 |
| .zip | 7 | 0 | 0 | 0 |
| .ico | 5 | 0 | 0 | 0 |
| .pdf | 5 | 0 | 0 | 0 |
| .ts | 5 | 5 | 0 | 0 |
| .asax | 4 | 0 | 4 | 4 |
| .dcproj | 4 | 0 | 0 | 0 |
| .env | 4 | 0 | 0 | 0 |
| .master | 4 | 4 | 6 | 4 |
| .resx | 4 | 0 | 0 | 0 |
| .xsd | 4 | 0 | 0 | 0 |
| .dockerignore | 3 | 0 | 0 | 0 |
| .pubxml | 3 | 0 | 0 | 0 |
| .sfproj | 3 | 0 | 0 | 0 |
| dockerfile | 3 | 0 | 0 | 0 |
| .ascx | 2 | 2 | 2 | 2 |
| .epub | 2 | 0 | 0 | 0 |
| .jpg | 2 | 0 | 0 | 0 |
| .manifest | 2 | 0 | 0 | 0 |
| .mobi | 2 | 0 | 0 | 0 |
| .rb | 2 | 2 | 2 | 0 |
| .settings | 2 | 0 | 0 | 0 |
| .sh | 2 | 0 | 0 | 0 |
| .svc | 2 | 0 | 2 | 2 |
| .svcinfo | 2 | 0 | 0 | 0 |
| schema484738234 | 2 | 0 | 0 | 0 |
| schema537093963 | 2 | 0 | 0 | 0 |
| .asmx | 1 | 0 | 1 | 1 |
| .cmd | 1 | 0 | 0 | 0 |
| .disco | 1 | 0 | 0 | 0 |
| .exe | 1 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 |
| .svcmap | 1 | 0 | 0 | 0 |
| .txt | 1 | 0 | 0 | 0 |
| .vsconfig | 1 | 0 | 0 | 0 |
| .wsdl | 1 | 0 | 0 | 0 |
| .xsl | 1 | 0 | 0 | 0 |
| .yaml | 1 | 0 | 0 | 0 |
| schema096766578 | 1 | 0 | 0 | 0 |
| schema346534634 | 1 | 0 | 0 | 0 |
| schema362694666 | 1 | 0 | 0 | 0 |
| schema684334110 | 1 | 0 | 0 | 0 |
| schema694673094 | 1 | 0 | 0 | 0 |
| schema743382747 | 1 | 0 | 0 | 0 |

## blogengine

.NET Framework 4.5 Web Forms with Web API 2 controllers called from the page's own scripts, ADO.NET with table names behind a prefix, and setup and upgrade SQL scripts for three engines and every past version, some saved as UTF-16. <https://github.com/BlogEngine/BlogEngine.NET> at `95c84261ed94402f45094c1fda85afbbf6f4d833`; MS-RL, as the project states it in README.md.

- Fetch: already in the cache, unchanged.
- Ended: finished, with exit code 0.
- Time and memory: 21.7 s, 452 MiB at the peak, the machine's load average 7.3 when it began and 7.3 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 2,256 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 2.0 s.
- The scan took up 2,245 files and its stored form holds 2,245.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 74 .scss, 50 .xml, 37 .resx, 16 .txt, 14 .map, 7 .dll, 3 .otf, 2 .flv, 2 .sh, 2 .swf, 1 .datasvcmap, 1 .gitignore, 1 .less, 1 .rvmrc, 1 .s3db, 1 .sdf, 1 .sitemap, 1 .snk, 1 .version, 1 .xap.
- Read by a rule other than UTF-8: 14 as UTF-16, 4 as Windows-1252; not text: none.
- Left undrawn, as the readers say: type names declared only outside the project's reach, left unlinked: 356; paths no file in the workspace holds, left unlinked: 4; names several scripts create, left unlinked: 89.
- Held to 28 lines read by hand in the source: 7 true lines drawn, 0 false lines still drawn, 17 false lines no longer drawn, 4 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .js | 954 | 28 | 15 | 2 |
| .cs | 422 | 383 | 1,550 | 1,503 |
| .png | 299 | 0 | 0 | 0 |
| .scss | 74 | 0 | 0 | 0 |
| .css | 69 | 0 | 83 | 76 |
| .sql | 51 | 44 | 10 | 0 |
| .xml | 50 | 0 | 0 | 0 |
| .html | 49 | 44 | 129 | 8 |
| .cshtml | 37 | 22 | 12 | 9 |
| .resx | 37 | 0 | 0 | 0 |
| .gif | 32 | 0 | 0 | 0 |
| .ascx | 26 | 25 | 4 | 4 |
| .aspx | 16 | 16 | 26 | 26 |
| .config | 16 | 6 | 34 | 0 |
| .txt | 16 | 0 | 0 | 0 |
| .map | 14 | 0 | 0 | 0 |
| .svg | 11 | 0 | 0 | 0 |
| .dll | 7 | 0 | 0 | 0 |
| .eot | 7 | 0 | 0 | 0 |
| .ttf | 7 | 0 | 0 | 0 |
| .woff | 7 | 0 | 0 | 0 |
| .master | 6 | 6 | 6 | 5 |
| .woff2 | 4 | 0 | 0 | 0 |
| .csproj | 3 | 3 | 76 | 3 |
| .otf | 3 | 0 | 0 | 0 |
| .flv | 2 | 0 | 0 | 0 |
| .jpg | 2 | 0 | 0 | 0 |
| .json | 2 | 2 | 0 | 0 |
| .rb | 2 | 0 | 2 | 0 |
| .sh | 2 | 0 | 0 | 0 |
| .swf | 2 | 0 | 0 | 0 |
| .asax | 1 | 0 | 0 | 0 |
| .asmx | 1 | 0 | 0 | 0 |
| .datasvcmap | 1 | 0 | 0 | 0 |
| .edmx | 1 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 |
| .htm | 1 | 1 | 6 | 2 |
| .ico | 1 | 0 | 0 | 0 |
| .less | 1 | 0 | 0 | 0 |
| .rvmrc | 1 | 0 | 0 | 0 |
| .s3db | 1 | 0 | 0 | 0 |
| .sdf | 1 | 0 | 0 | 0 |
| .sitemap | 1 | 0 | 0 | 0 |
| .sln | 1 | 0 | 3 | 3 |
| .snk | 1 | 0 | 0 | 0 |
| .version | 1 | 0 | 0 | 0 |
| .xap | 1 | 0 | 0 | 0 |

## lazywinadmin-powershell

a compendium of standalone Windows PowerShell scripts, one folder each, helpers copied into each script, and a profile that dot-sources its functions by a path it builds. <https://github.com/lazywinadmin/PowerShell> at `521a4e94bec4f4fd0757f162fde104c25fc45eaf`; MIT, in LICENSE.md.

- Fetch: fetched in 0.7 s.
- Ended: finished, with exit code 0.
- Time and memory: 4.1 s, 542 MiB at the peak, the machine's load average 7.3 when it began and 7.3 when it ended.
- The leave-out preview, seeded from the corpus's 1 ignore file: 178 kept, 0 left out (version control: 0 files and 1 folder), 1 folder not looked inside; 2.0 s.
- The scan took up 167 files and its stored form holds 167.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 3 .preset, 2 .csv, 1 .gitattributes, 1 .gitignore, 1 .xlsx.
- Left undrawn, as the readers say: type names several projects in reach declare, left unlinked: 19; dot-sources and imports whose path the text does not fix, left unlinked: 13; loads whose path the text fixes but no file of the workspace holds, left unlinked: 1.
- Held to 2 lines read by hand in the source: 0 true lines drawn, 0 false lines still drawn, 0 false lines no longer drawn, 2 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .ps1 | 142 | 129 | 26 | 0 |
| .png | 11 | 0 | 0 | 0 |
| .jpg | 3 | 0 | 0 | 0 |
| .preset | 3 | 0 | 0 | 0 |
| .cs | 2 | 2 | 0 | 0 |
| .csv | 2 | 0 | 0 | 0 |
| .gitattributes | 1 | 0 | 0 | 0 |
| .gitignore | 1 | 0 | 0 | 0 |
| .json | 1 | 1 | 0 | 0 |
| .xlsx | 1 | 0 | 0 | 0 |

## bitwarden-sql

a SQL Server database project kept as scripts and never built here: one table, view, function, procedure or table type a file, schemas as folders. <https://github.com/bitwarden/server> at `72b095edc6e012c1d1ff8da1341430603ef7c57c`, the folder `src/Sql`; AGPL 3.0 and the Bitwarden License, in LICENSE\_AGPL.txt and LICENSE\_BITWARDEN.txt.

- Fetch: fetched in 5.3 s.
- Ended: finished, with exit code 0.
- Time and memory: 3.3 s, 240 MiB at the peak, the machine's load average 6.9 when it began and 6.9 when it ended.
- The leave-out preview, seeded from the corpus's 0 ignore files: 787 kept, 0 left out, 0 folders not looked inside; 1.8 s.
- The scan took up 786 files and its stored form holds 786.
- Left in the corpus by the run: nothing.
- No reader reads, as the tool says: 1 .gitkeep, 1 .sqlproj.
- Held to 21 lines read by hand in the source: 21 true lines drawn, 0 false lines still drawn, 0 false lines no longer drawn, 0 expected lines still not drawn (known misses), no true line lost.

| Kind | Files | With symbols | Dependency lines | Linked to a file |
| --- | ---: | ---: | ---: | ---: |
| .sql | 784 | 784 | 1,542 | 1,539 |
| .gitkeep | 1 | 0 | 0 | 0 |
| .sqlproj | 1 | 0 | 0 | 0 |
