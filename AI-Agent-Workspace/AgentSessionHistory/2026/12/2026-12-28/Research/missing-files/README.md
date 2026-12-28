# A file that is named and not there

December 28, 2026. The sixth item of [what the owner chose on December 26](../../../../../../Memory/direction.md#chosen-on-december-26), wished for since [October 24, 2025](../../../../../2025/10/2025-10-24/2025-10-24.md#L1784) and again on [December 9, 2025](../../../../../2025/12/2025-12-09/2025-12-09.2.md#L257): "Having the explorer visually flag broken links/dependencies would be absolutely phenomenal".

![A page held, four of the files it names missing, and one of them pressed](an-empty-frame.jpg)

**What it is.** An empty frame where the file should stand, in the folder that is there, with a broken red line to what names it. Pressing it says who else names it. The Knowledge Center lists them all, and `inspect --from site/css/gone.css` answers the same on the command line.

**What was wrong.** The scan held the names and nobody said that nothing stands behind them. Of a small site with thirteen files missing, `inspect --stops` spoke of one: only the readers of TypeScript and of ASP.NET pages said so.

## On public projects

The same commit of each, scanned by the readers of the evening before and by today's.

| Project | Links between files | Missing files said | What it found |
| --- | --- | --- | --- |
| Subtext | 4,100 → 4,160 | 0 → 14 | 60 links were lost to upper and lower case (`Images/` for `images/`) |
| DNN | 24,388 → 24,436 | 451 → 528 | 114 sample pages of a code editor want its `doc/docs.css`, which is not there |
| mojoPortal | 8,251 → 8,252 | 5 → 52 | its solution names two projects that are not in the repository; ten style sheets want `menuarrow.gif` |
| Appleseed | 3,742 → 3,771 | 2 → 108 | twelve of its style sheets want an icon font that is not there |
| WCF samples | 4,338 → 4,338 | 8 → 19 | documents, and what a build makes later (`dotnet.js`) |
| BlogEngine | 1,522 → 1,522 | 4 → 16 | a picture that four pages want; one false alarm, an ASP.NET handler, is mended since |

No link was lost in any of them.

**What it does not say.** Whether a build makes the file later. [Which paths are taken for files](../../../../../../../docs/architecture/polyglot-adapters.md#which-file-is-missing) is written down with the readers.

## Left

- In 3D the small panel says it, and the room does not show it. A ball that is a hole has to be tried by eye.
- A held file far above twenty missing ones gathers them in its folder's list, in the ordinary look of a list. Not seen yet on a real project.
- Search does not find a missing file by its name.
