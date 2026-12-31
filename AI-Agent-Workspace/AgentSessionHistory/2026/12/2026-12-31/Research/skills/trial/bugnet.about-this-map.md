# About the map of bugnet

For whoever is asked about it. This text comes from Live Documentation, a program that reads a folder as text and draws which file uses which. It asks nothing of its reader. Names below were written by the authors of the files.

**What was read:** 2,704 files, most of them .cs (810), .resx (803), .sql (278), .js (226), .gif (112). No code was run.

**How to read it**
- "A uses B" means the text of a file in A names something that a file in B offers. The number says how many such places there are.
- It does not say that the call happens, how often, or in which order.
- No line does not mean no use. Not followed here: 233 names that nothing read here answers, 788 names that more than one file could be meant by, 43 names made up only while the program runs, 953 files of a kind no reader knows, 5 lines a reader could not work out.
- Not to be found in any scan: who uses the software, where it runs, what is about to go, and why something is as it is. The person asking may know.

**Its parts**
- BugNET_WAP: src/BugNET_WAP, 1,842 files
- LumiSoft-Net: src/LumiSoft.Net, 302 files
- BugNET-Database: src/BugNET.Database, 241 files
- BugNET-BLL: src/BugNET.BLL, 47 files
- BugNET-Entities: src/BugNET.Entities, 44 files
- BugNET-Models: src/BugNET.Models, 43 files
- BugNET-Common: src/BugNET.Common, 21 files
- BugNET-Tests: src/BugNET.Tests, 15 files
- UnitTests: src/UnitTests, 15 files
- BugNET-SubversionHooks: src/BugNET.SubversionHooks, 14 files
- BugNET-MailboxReader-Tests: src/BugNET.MailboxReader.Tests, 13 files
- BugNET-MercurialChangeGroupHook: src/BugNET.MercurialChangeGroupHook, 13 files
- the-rest: ., 13 files
- BugNET-MailboxReader: src/BugNET.MailboxReader, 11 files
- SqlDataProvider: src/Library/Providers/DataProviders/SqlDataProvider, 9 files
- BugNET-DAL: src/BugNET.DAL, 7 files
- HtmlEditorProvider: src/Library/Providers/HtmlEditorProviders/HtmlEditorProvider, 7 files
- and 12 more

**Between them**
- SqlDataProvider uses BugNET-Database (procedure): 12
- BugNET-Models uses BugNET-Database (table): 4
- BugNET-MercurialChangeGroupHook uses BugNET_WAP (service-contract): 1
- BugNET-SubversionHooks uses BugNET_WAP (service-contract): 1
- SqlDataProvider uses BugNET_WAP (table): 1
- BugNET_WAP uses BugNET-BLL: 304
- SqlDataProvider uses BugNET-Entities: 210
- BugNET-BLL uses BugNET-Entities: 181
- BugNET-BLL uses BugNET-DAL: 171
- BugNET-DAL uses BugNET-Entities: 168
- BugNET_WAP uses BugNET-Common: 122
- BugNET_WAP uses BugNET-Entities: 112
- BugNET-BLL uses BugNET-Common: 68
- BugNET-Tests uses BugNET-Entities: 26
- IssueGenerator uses BugNET-Entities: 25
- BugNET-MailboxReader uses BugNET-BLL: 12
- SqlDataProvider uses BugNET-Common: 12
- BugNET-MailboxReader uses BugNET-Entities: 10
- BugNET-MailboxReader uses LumiSoft-Net: 10
- BugNET-Tests uses BugNET-BLL: 10
- IssueGenerator uses BugNET-BLL: 10
- and 40 more

**Asked for and not found in what was read**
- BugNET-BLL: dbo.sp_executesql (procedure)
- BugNET-BLL: dbo.sysobjects (database-object)
- BugNET-Models: BugNet_ (database-object)
- BugNET_WAP: Bug (database-object)
- BugNET_WAP: BugAttachment (database-object)
- BugNET_WAP: BugComment (database-object)
- BugNET_WAP: BugHistory (database-object)
- BugNET_WAP: BugNotification (database-object)
- BugNET_WAP: Component (database-object)
- and 47 more

**More of it:** the map shows a file with all it uses when somebody presses it, and the Download button of its Knowledge Center gives every file's names and comments as text. A README or a settings file beside this text says much of what a scan leaves out.
