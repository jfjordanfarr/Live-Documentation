# Boundaries: what is refused, where it is held, where it is only a habit

Read whole: SECURITY.md, what-you-can-rely-on.md. Searched: no-network, hostile-link, scanner-block-integrity, sandbox-preview, one-scene-3d specs; scannerBuilder.ts; publishedCopy.ts; board.ts.

| Boundary | Enforced by | Tested | Gap |
| --- | --- | --- | --- |
| The page asks no other site | CSP: `connect-src 'none'` in one file (scannerBuilder.ts:141), `'self'` on a site (template.html:21) | no-network.spec.ts, every older view | **The spec never opens the scene**, on which README, this site and all 17 examples open. The CSP covers it; a try that is refused would go unseen. Strangers saw no request on January 1, by hand |
| Code is read, never run; git asked ten forms only | gitRunner.ts | gitRunner.test.ts, scan-stays-in-its-folder.test.ts | no limit of time for one file (said) |
| No link followed out of the folder | discovery, publishedCopy.ts | yes | |
| Text in a scan cannot become markup | reader, `textContent` in the scene's cards | hostile texts tried in the reader, in links and in a history | not in the scene's names and cards |
| Links of a board only http(s), no password in them | board.ts:210 | yes | |
| A value in a settings file is never kept | json.parts.ts:3 | unit tests | rests on each reader: no test looks through a whole scan for a planted secret. Comments and documents are carried whole (said) |
| What a saved copy holds is said before saving | scanner-ui.ts:465: files, symbols, comments, service addresses, documents, board, commits, authors | yes | says "commits", not that their **messages** go along |
| Names of authors | `--no-authors`, kept to by the examples | yes | **Names inside messages stay**: NVDA's page has 9 mail addresses and about 54 thanks or "patch by" in messages, Requests 16 @names, T3 Code 20 and a mail address (`people.mts`). The option's text says "Leave the authors' names out of the sequence" |
| A song | nothing | - | The MP3's tags carry title, dates, and the name of every chapter's buildings; SECURITY.md does not name songs. Small, and worth a line |

A careful person reads in SECURITY.md and the guide that a copy holds everything, that hiding is no redaction, that messages and private package names go along, and that one should look first. That is more than most tools say. What they are not told: that `--no-authors` leaves names in messages, and that a song names systems.

## Tried: 28 planted secrets (`peekscan.mts`)

JSON and XML settings, `.env`, YAML, constants and default values in Python, TypeScript and C#, a SQL login and a default, addresses with a password in them, a comment, a Markdown file. What reached the scan:

- what somebody wrote as prose: the comment and the Markdown line (said in SECURITY.md);
- a literal type in TypeScript (`type T = "..."`), which is the type's own name;
- **the address of a WCF client in Web.config, whole: `https://u:<password>@hub.example.test/Hub.svc?code=<key>`.** A board's own links are refused for this (board.ts:228); an address that is read is not trimmed.

All the rest stayed out. The sentence "A value itself is never kept" holds for the settings files that were tried, but for that address.
