# The documents that are not Markdown

Found on January 1, 2027 by the [reading of what we leave out](../negative-space/README.md): Requests, libuv and BEDTools have manuals in reStructuredText, and our maps of them showed none of it. No sign said so. A subagent built the readers in a worktree of its own.

| | Files | Documents | Links from the new documents |
| --- | --- | --- | --- |
| Requests | 109 → 129 | 13 → 33 | 25, of them 9 to Python code |
| libuv | 453 → 499 | 7 → 53 | 83, of them 35 to code |
| BEDTools | 585 → 642 | 7 → 64 | 118, and three pictures named that are not there |
| SAMtools | 706 → 718 | 15 → 27 | 0 |

Twenty links drawn at random were looked up by hand, and all are in the text.

**Held to others.** reStructuredText to docutils with Sphinx: no difference on Requests, libuv, BEDTools, Flask and the documents of CPython and docutils; one on Sphinx's own, five in Sphinx's test projects, each explained. AsciiDoc to Asciidoctor, on the 920 files of Git: all links agree, the titles of four documents differ. `npm run oracle:documents` runs them; the tests use recorded answers and need neither Python nor Ruby. Not held to anything: `automodule`, since Sphinx would have to run the code, and Antora.

**Hostile text.** 200,000 characters take about a second or less. The worst found was 2.7 seconds, for a table of 350,000.

**Not read yet:** `:ref:` labels, `:class:` and `c:function`, `autosummary`, directives that a project defines itself, reStructuredText in `.txt` files as Django has it, and the names `NEWS`, `INSTALL`, `COPYING.LESSER` and `LICENSE.MIT`.

**Seen on the way and not mended:** the scanning page counts lock files as "will be read" before a scan; a `node_modules` folder that no rule names is skipped and counted nowhere; the reader's button says "Download Markdown" for every format, which is true of what it gives and sounds odd beside a document in another; Markdown reports `guide.html` as missing where `guide.md` lies beside it.

**Addresses.** A copy made with `pack --workspace` carries the text of its documents, and so now that of `AUTHORS`, which often has names with e-mail addresses. They are public in these repositories. Our published examples leave that text out all the same (`bundleExclude`).
