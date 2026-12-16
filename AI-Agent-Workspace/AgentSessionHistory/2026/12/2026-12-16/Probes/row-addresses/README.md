# Non-positional row addresses across 26 real scans (227,843 rows)

Measured on 2026-12-16 against stored-form layout 5 (`packages/engine/src/live-docs/address.ts`, `lint.ts`) across 26 fresh uncached scans (`measure.sh`, `rows.mts`, `unaddressed.mts`, raw counts in `lint-counts.txt` and full list in `rows-without-address.txt`). Reduced parameter types store zero qualifiers and cap at 160 characters; holders exclude C# namespaces and Markdown parent headings.

| scan | files | rows | rows sharing a name | rows carrying owner or parameter types | rows with no address (lint) | of which, by kind of file | Markdown rows still without one if headings were held by the headings above |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| repo | 2045 | 8642 | 129 | 92 | 0 | — | 0 |
| estate | 43 | 215 | 4 | 2 | 0 | — | 0 |
| rosetta-typescript | 10 | 21 | 0 | 0 | 0 | — | 0 |
| rosetta-java | 14 | 57 | 10 | 6 | 0 | — | 0 |
| rosetta-csharp | 15 | 94 | 8 | 5 | 0 | — | 0 |
| rosetta-rust | 10 | 41 | 2 | 2 | 0 | — | 0 |
| rosetta-c | 13 | 54 | 0 | 0 | 0 | — | 0 |
| rosetta-cpp | 13 | 57 | 2 | 2 | 0 | — | 0 |
| rosetta-go | 10 | 48 | 2 | 1 | 0 | — | 0 |
| rosetta-python | 9 | 53 | 2 | 2 | 0 | — | 0 |
| rosetta-ruby | 8 | 32 | 2 | 2 | 0 | — | 0 |
| dnn-platform | 10854 | 43476 | 7812 | 6524 | 26 | C# 26 | 0 |
| bitwarden-whole | 8810 | 53362 | 5463 | 3850 | 42 | Markdown 38, C# 4 | 2 |
| mojoportal | 7904 | 36705 | 1838 | 1460 | 8 | C# 6, SQL 2 | 0 |
| subtext | 2717 | 11305 | 1188 | 915 | 11 | C# 11 | 0 |
| blogengine | 2248 | 5854 | 410 | 320 | 0 | — | 0 |
| bugnet | 2700 | 10713 | 1556 | 1182 | 8 | SQL 8 | 0 |
| eshop-modernizing | 1298 | 30407 | 305 | 232 | 0 | — | 0 |
| appleseed | 6625 | 17041 | 2113 | 1704 | 81 | TS/JS 23, Markdown 44, SQL 14 | 0 |
| dbatools | 1995 | 3122 | 97 | 2 | 97 | PowerShell 97 | 0 |
| lazywinadmin-powershell | 178 | 225 | 4 | 4 | 0 | — | 0 |
| al-go | 505 | 2973 | 146 | 0 | 146 | Markdown 143, PowerShell 3 | 4 |
| azurestack-tools | 313 | 528 | 14 | 7 | 7 | Markdown 5, PowerShell 2 | 0 |
| tsqlt | 469 | 1696 | 42 | 13 | 22 | SQL 22 | 0 |
| utplsql | 612 | 338 | 57 | 0 | 57 | Markdown 57 | 52 |
| bitwarden-sql | 786 | 784 | 0 | 0 | 0 | — | 0 |
| **all** | 50204 | 227843 | 21206 | 16327 | 505 | C# 47, Markdown 287, SQL 46, TS/JS 23, PowerShell 102 | 58 |

Markdown rows without an address whose heading level the scratch reading could not find: 0
