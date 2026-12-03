# Questions about the specification

Each question below is a place where the specification did not tell me enough to write a line of the program, said two different things, or leaned on something outside itself. Each gives the section, what is missing or in conflict, and the choice the program makes.

## 1. Is a printed graph held to the text's bound?

**Section:** 5, 6 and 3.5.

**What is unclear:** `graph` mode prints the whole graph as JSON. Section 5 says printing a whole graph "is not bounded by the file's size". Section 6 says "a consumer printing a stranger's graph owes it the text's bound". The task says to print the graph of every valid file. A 570-byte file can have a printed graph of tens of megabytes (a long label on every edge).

**Choice:** the program applies the text's bound, `64 × file length + 1,048,576` bytes, to the printed graph. It counts first and prints nothing until the count is within the bound. Past the bound it prints one line: `refused: the printed graph is refused, not the file: the file is valid, …`. Within the bound it prints the graph.

## 2. Must a reader refuse a text past its bound, and how does it say so?

**Section:** 3.5.

**What is unclear:** Section 3.5 says a reader *may* refuse to write a text longer than the bound, and that a reader that writes it anyway "is right too". The task says the program must never use more time or memory than the specification allows. The task also says it must print either the text or a single `refused:` line.

**Choice:** the program refuses, so that its time and output stay proportional to the file. It counts the text as it would write it and stops counting at the bound. Only then does it write. The refusal says the text is refused and the file is valid, as section 3.5 requires.

## 3. "As many characters as the extension has": code points or UTF-16 units?

**Section:** 4.3.1, step 9.

**What is unclear:** "Characters" is not defined. Section 2.3 is careful to tell code points from UTF-16 code units, but step 9 does not say which it means. The two counts differ when the extension holds a character above U+FFFF. When the lower-case comparison of step 8 matched only through a change of length (U+0130 `İ` lowers to two code points), each count also strips a different number of characters from the original rest.

**Choice:** code points of the extension as stored, stripped from the end of the rest as it was before lowering. When nothing changed length, both readings give the same answer.

## 4. Which "default full case mapping", and from which Unicode version?

**Section:** 4.3.1, step 8.

**What is unclear:** The step says lower case is "by Unicode's default full case mapping", but does not name a Unicode version. Nor does it say whether the context-dependent Final_Sigma rule (Σ → ς at the end of a word) is part of it. Unicode's default lower-casing does include Final_Sigma. Different platforms carry different Unicode versions. Java's own `String.toLowerCase` decides Final_Sigma with a word break iterator, not by Unicode's definition.

**Choice:** the program does its own mapping:
- it uses the simple lower-case mapping of each code point from Java 21's Unicode data (Unicode 15.0);
- U+0130 becomes U+0069 U+0307, the only unconditional multi-character lower-case mapping;
- U+03A3 becomes U+03C2 under Unicode's Final_Sigma condition, using Unicode's definitions of *cased* and *case-ignorable*, and U+03C3 otherwise.

A character whose case differs between Unicode versions could make two readers disagree on whether a link names a file.

## 5. Caching the link rule "by a document's folder" is wrong for links with an empty path

**Section:** 4.3.1, last paragraph.

**What is in conflict:** The section says "A reader caches the rule by a document's folder and the link". Step 5, though, resolves a link whose path is empty (`#widget`, `?x`) to the document path `d` itself, not to its folder. Two files in one folder share a folder, but the same link `#x` names a different file from each.

**Choice:** the program never caches across files by folder. It caches per link only what does not depend on the file. A link with an empty path names the file that holds it, provided the extension check of step 8 passes in that file's context.

## 6. Following the link rule as written is not linear in the file's size

**Section:** 4.3.1 and 6.

**What is in conflict:** Step 5 builds `folder(d) + "/" + link` and normalizes it. That costs the length of the document path for every link. Section 6 promises a walk linear in what the file inflates to, but `d` can be megabytes long (one long folder name compresses to almost nothing) and can be named by hundreds of thousands of links. The cache of question 5 does not help when the links are distinct. For example, 400,000 distinct links under a 4 MiB folder (a 1.5 MB file) would cost about 1.6 × 10¹² byte operations done as written. The program reads that file in about 1.5 s.

**Choice:** the program computes what step 9 gives without building the resolved path. It works from segment counts, and finds the named path by polynomial hashes (two independent moduli of 2⁶¹−1 with random bases), combined from precomputed prefixes. Every match is confirmed exactly:
- the part taken from the file's own path is confirmed by the longest shared beginnings, which the paths section already gives;
- runs of up to 4,096 bytes are confirmed by byte comparison;
- only longer runs rest on the two hashes.

The rule as written is also in the program (`LinkEngine.naiveName`). It is used for the rare cases the fast form does not cover, and the tests (`tests/LinkTest.java`) check the fast form against it on hundreds of thousands of random links, with and without the hash-only path forced.

## 7. Step 5's "leading /": the joined path, or the link's own path?

**Section:** 4.3.1, step 5.

**What is unclear:** Normalizing ends with "put back a leading / if the path began with one". The path normalized is `folder(d) + "/" + link path`. That can never begin with `/`, because `d` never does, so the clause can never apply. If it was meant for the link's own (decoded) path, then a link such as `%2Fsrc/a.ts.md`, which decodes to `/src/a.ts.md`, would resolve to an absolute path and name nothing (step 6). Read as written, it resolves inside the document's folder and may name a file.

**Choice:** as written. The joined path is normalized, so a decoded leading `/` becomes an empty segment and is dropped. The independent Python reference in `tests/graph_ref.py` reads it the same way.

## 8. Step 4's "ASCII letters followed by ://"

**Section:** 4.3.1, step 4, and 2.4.

**What is unclear:** Section 2.4's scheme pattern is `[A-Za-z][A-Za-z0-9+.-]*:`. Step 4 says only "ASCII letters followed by `://`", so a decoded path such as `a1://x` or `svn+ssh://x` would not match it.

**Choice:** as written: one or more ASCII letters, then `://`, with nothing else allowed before the colon. A decoded path such as `a1://x` is then taken as a relative path, which names a file only if a scanned path really is spelt that way under the document's folder.

## 9. Percent-decoding: upper- and lower-case hexadecimal?

**Section:** 4.3.1, step 3.

**What is unclear:** The step says "two hexadecimal digits" without saying whether `a`–`f` and `A`–`F` are both accepted.

**Choice:** both, as RFC 3986 does.

## 10. How deep may a line nest?

**Section:** 8.

**What is in conflict:** The section says "no valid line nests more than seven deep". But a symbol line with a `Parameters` reference nests eight deep, counting each array and object:

```
[ { "references":[ { "parameters":[ { "types":[ { …
```

**Choice:** the parser refuses past 32 levels, which keeps it safe. Validity is then decided by the line's schema, which allows the eight levels the grammar needs.

## 11. Is the head held to MAX_SECTION in a valid text?

**Section:** 8 ("A valid text"), and 3.5.

**What is in conflict:** Section 8 lists which sections a valid text's facts must keep within MAX_SECTION: the strings, the records, the paths and the wires. It leaves the head out. Section 3.5 says *a section's* `rawLength` is at most MAX_SECTION and "a writer refuses facts that would need more". Section 8 also says a valid text is exactly the text a reader writes for some valid file. A head over 64 MiB (a huge `scanner` or left-out detail) can be in no valid file.

**Choice:** `name` refuses a text whose head would be longer than MAX_SECTION.

## 12. "Any absolute path" in section 1 against the strings that are never checked

**Section:** 1 and 2.4.

**What is in conflict:** Section 1 says a scan "never holds … any absolute path". Section 2.4 checks only paths, links and folders, and says that labels, names, authored words, the scanner, and left-out reasons and details are "arbitrary strings … not checked". A left-out detail or a label of `/home/me/secret` is then accepted.

**Choice:** only the fields section 2.4 names are checked. Section 1 is read as a statement about those fields.

## 13. Where the inflater decides

**Section:** 3.2 ("Where two inflaters may differ").

**What is leaned on:** The section leaves some streams to "whatever its inflater refuses". So the answer depends on a library the specification does not name.

**Choice:** the program uses the JDK's `java.util.zip.Inflater` in raw mode (zlib). Measured on this JDK:
- it refuses distance codes 30 and 31 ("invalid distance code"), reserved block type 3, over-subscribed and incomplete codes, and a zlib-wrapped stream;
- it accepts a final byte with its unused high (padding) bits set.

The program also refuses a stream that:
- needs more input;
- has any whole byte after its end;
- inflates to more or fewer bytes than `rawLength`;
- does not match its hash.

## 14. Exit status and usage errors

**Section:** none (the task, not the specification).

**What is missing:** Neither says what exit status to give, or what to print for a missing file, a directory, or an unknown mode.

**Choice:**
- **Exit status:** 0 when the program prints the text, name or graph; 1 when it prints a `refused:` line. A usage error or an unreadable file also prints one `refused:` line and exits 1.
- **Standard output closed early:** the program stops silently (exit 3) and never prints a traceback.

## 15. Files larger than 2 GiB

**Section:** 3 and 3.5 (no limit on the number of frames).

**What is missing:** Nothing in the specification bounds a file's length. A file of many 64 MiB frames could pass 2 GiB and still be valid. Java arrays cannot hold more than 2³¹−1 bytes.

**Choice:** the program refuses a file longer than 2 GiB − 16 bytes, saying it is "larger than this reader can hold". This is a limit of this reader, not a rule of the format.

## 16. The signature, the format's name and the extension are provisional

**Section:** 3.1, 8 and 12.

**What is unclear:** The signature `89 46 50 4B 0D 0A 1A 0A`, the format line `[null,"format","fact-pack",1]` and the `.fpk` extension are all marked provisional and open for the owner.

**Choice:** the program uses them exactly as given, and refuses anything else, as section 3.1 and section 8 require today.
