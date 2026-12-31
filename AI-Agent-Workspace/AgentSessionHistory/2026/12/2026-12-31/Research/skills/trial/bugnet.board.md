# Unofficial map of BugNET

## Metadata
- Layer: 3

## Authored
### Purpose
How a bug gets from whoever met it to whoever mends it, and what of that this website does.

### Notes
Written on December 31, 2026 from the repository's files and its changes in git, by an AI agent. Nobody who works on BugNET has read it. The project says of itself that it is no longer worked on.

Lines drawn by hand, each with the file it was read from: mail in (`src/BugNET.MailboxReader/MailboxReader.cs`, POP3), mail out (`src/BugNET.BLL/Notifications/SmtpMailDeliveryService.cs`), the two hooks being called by a repository (`post-commit.bat`, the Mercurial hook's `README.txt`), signing in with an account from elsewhere (`src/BugNET_WAP/App_Start/AuthConfig.cs`), and the rules reaching the database code (`src/BugNET_WAP/Web.config` names it, so no file does).

Not confirmed: which of the two sets of SQL a new installation gets, the upgrade scripts inside `web` or the project `database`. Whether anybody still uses `ef-models`, which nothing here uses.

## Declared

### Things

#### `PEOPLE`
- Kind: people
- Holds: `team`, `mail`, `accounts`

#### `BUGNET`
- Kind: bugnet
- Holds: `web`, `rules`, `modules`, `mailbox-reader`, `entities`, `data-access`, `editors`, `common`

#### `WHERE-CODE-IS-KEPT`
- Kind: code-elsewhere
- Holds: `repositories`, `svn-hook`, `hg-hook`

#### `KEPT`
- Kind: kept
- Holds: `sql-provider`, `database`

#### `AROUND-IT`
- Kind: around-it
- Holds: `tests`, `mail-library`, `ef-models`, `workshop`

#### `team`
- Kind: person
- About: Whoever meets a bug, and whoever mends it.

#### `mail`
- Kind: outside
- About: A mail server. Bugs come in through it, and news of them goes out.

#### `accounts`
- Kind: outside
- About: Google, Facebook or Twitter, where somebody would rather sign in with one of those.

#### `web`
- Kind: web
- About: The pages: projects, bugs, searches, settings.
- From: `src/BugNET_WAP`

#### `rules`
- Kind: library
- About: What may be done with a bug, and what happens when it changes.
- From: `src/BugNET.BLL`

#### `modules`
- Kind: library
- About: What runs along with the site: signing in, the language, and looking for mail every two minutes.
- From: `src/Library`

#### `mailbox-reader`
- Kind: library
- About: Turns a mail into a new bug or into a comment on one.
- From: `src/BugNET.MailboxReader`

#### `entities`
- Kind: library
- About: What a bug, a project, a milestone is made of.
- From: `src/BugNET.Entities`

#### `data-access`
- Kind: library
- About: What a database has to be able to do for BugNET, without saying which.
- From: `src/BugNET.DAL`

#### `editors`
- Kind: library
- About: The boxes one writes in, with bold type or without.
- From: `src/Library/Providers/HtmlEditorProviders`

#### `common`
- Kind: library
- About: Small things all the others need.
- From: `src/BugNET.Common`

#### `repositories`
- Kind: outside
- About: Where the team keeps its own code, in Subversion or Mercurial.

#### `svn-hook`
- Kind: program
- About: Runs when somebody commits to Subversion, and tells the bug.
- From: `src/BugNET.SubversionHooks`

#### `hg-hook`
- Kind: program
- About: The same for Mercurial.
- From: `src/BugNET.MercurialChangeGroupHook`

#### `sql-provider`
- Kind: library
- About: The one answer to that so far: SQL Server.
- From: `src/Library/Providers/DataProviders`

#### `database`
- Kind: database
- About: The tables and procedures, one file each.
- From: `src/BugNET.Database`

#### `tests`
- Kind: tests
- From: `src/BugNET.Tests`

#### `mail-library`
- Kind: copy
- About: Somebody else's library for mail, 302 files, kept here as source.
- From: `src/LumiSoft.Net`

#### `ef-models`
- Kind: library
- About: The tables once more, for another way of reaching them. Begun in May 2015.
- From: `src/BugNET.Models`

#### `workshop`
- Kind: tools
- About: How it is built, and the other tests.
- From: `.`

### Connections
- `team` to `web` over `browser`
- `mail` to `mailbox-reader` over `POP3`
- `rules` to `mail` over `SMTP`
- `web` to `accounts` over `OAuth`
- `repositories` to `svn-hook` over `post-commit`
- `repositories` to `hg-hook` over `changegroup`
- `data-access` to `sql-provider` over `named in Web.config`

## Legend
- `outside` as cube
- `tests` as cube
- `copy` as cube
- `tools` as cube
- `people` as violet
- `bugnet` as orange
- `code-elsewhere` as violet
- `kept` as blue
- `around-it` as grey

## Layout
- `team` at 2, 2
- `mail` at 6.2, 2
- `accounts` at 10.4, 2
- `web` at 2, 8.5
- `rules` at 6.2, 8.5
- `modules` at 10.4, 8.5
- `mailbox-reader` at 14.6, 8.5
- `entities` at 2, 13.9
- `data-access` at 6.2, 13.9
- `editors` at 10.4, 13.9
- `common` at 14.6, 13.9
- `repositories` at 21, 2
- `svn-hook` at 21, 7.4
- `hg-hook` at 25.2, 7.4
- `sql-provider` at 2, 20.4
- `database` at 6.2, 20.4
- `tests` at 21, 14
- `mail-library` at 25.2, 14
- `ef-models` at 21, 19.4
- `workshop` at 25.2, 19.4

## Stories

### A bug, from the first word to the mended line

1. `team`: Somebody's report prints the wrong year. They open the site and write it down.
2. `src/BugNET_WAP/Issues/CreateIssue.aspx.cs`: The page collects it: which project, how bad, whose work it might be.
3. `src/BugNET.BLL/IssueManager.cs`: Every change to a bug goes through this file, wherever it began. It notes what is different from before.
4. `src/BugNET.DAL/DataProviderManager.cs`: Which database keeps it is not decided in the code. This file reads it from the settings.
5. `src/Library/Providers/DataProviders/SqlDataProvider/SqlDataProvider.cs`: Here the bug is written into SQL Server.
6. `src/BugNET.BLL/IssueNotificationManager.cs`: Whoever wants to know of this bug is told by mail.
7. `src/BugNET.MailboxReader/MailboxReader.cs`: Somebody answers that mail instead of opening the site. The answer is fetched here and becomes a comment.
8. `svn-hook`: The mended line is committed. Whoever wrote it put the number of the bug into the message, and this program tells the site.
9. `src/BugNET_WAP/Webservices/BugNetServices.asmx.cs`: The site takes it down, so the bug knows which change mended it.

### How it came to be

#### September 24, 2011

1. `web`: The history here begins with a first commit of 1,203 files. The program is older: its SQL scripts go back to version 0.62.

#### October 1, 2012

2. `hg-hook`: Mercurial can tell of its changes too.

#### June 29, 2013

3. `database`: The tables and procedures get a project of their own, one file each.

#### May 3, 2015

4. `ef-models`: Another way to the database is begun. It ends unfinished.

#### May 8, 2019

5. `workshop`: The last change. It says that nobody works on this any more.
