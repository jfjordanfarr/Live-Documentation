# Large-Folder Memory Warning Banner (Option B) — Screenshots

_Captured on 2026-12-05 from the live single-file scanning page (`dist/scanner/live-documentation-scanner.html`, opened directly from disk over `file://`) in Playwright Chromium at 1280×800._

| Screenshot | State Shown | What It Verifies |
| --- | --- | --- |
| [01-multi-copy-before.jpg](01-multi-copy-before.jpg) | `websitepanel-svn` (45,252 files, 32,123 readable) on standard Chromium | Full-width amber-bordered Option B banner on one clean line (`roughly 1.6 GB of this tab's 3.5 GB limit`, zero self-contradiction) paired with `Keep one copy: WebsitePanel/Trunk`. |
| [02-multi-copy-after.jpg](02-multi-copy-after.jpg) | `websitepanel-svn` immediately after clicking `Keep one copy: WebsitePanel/Trunk` | Warning banner disappears cleanly; 10 duplicate branch/release folders appear transparently in **Your List** (`### Other copies of WebsitePanel/Trunk`, Undo enabled) and **Left Out** (with readable wrapping, badges, counts, and remove buttons); readable count drops from 32,123 to 3,897. |
| [03-large-single-copy.jpg](03-large-single-copy.jpg) | `ContosoMonolith` (14,000 unique `.cs` files, no duplicate branches) | Option B banner warns calmly (`roughly 749 MB of this tab's 3.5 GB limit`) and advises leaving out unneeded folders, with no spurious `Keep one copy` button. |
| [04-non-chromium-fallback.jpg](04-non-chromium-fallback.jpg) | `websitepanel-svn` with `performance.memory` removed (non-Chromium browsers) | Never invents a browser RAM limit; states only what the page knows (`32,123 files to read (45,252 kept, 273 MB of text), with 10 other copies of WebsitePanel/Trunk`) alongside `Keep one copy: WebsitePanel/Trunk`. |
| [05-ordinary-repo-no-banner.jpg](05-ordinary-repo-no-banner.jpg) | `dnn-platform` (10,940 files, 6,804 readable) | Zero false banner on a large ordinary repository; shows only its normal `.gitignore` discovery banner. |
| [06-high-risk-weak-tab.jpg](06-high-risk-weak-tab.jpg) | `websitepanel-svn` on a simulated 2.0 GB tab heap ceiling | Elevates phrasing honestly to `May run out of memory in this tab: 32,123 files to read (roughly 1.6 GB against this tab's 2.0 GB limit)` because estimated working memory reaches ~80% of the tab limit. |
