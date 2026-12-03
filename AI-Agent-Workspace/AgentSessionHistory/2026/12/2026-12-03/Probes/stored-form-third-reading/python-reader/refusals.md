# What reader.py refuses

One kind of input to a line, each with the section that requires the refusal. Each line's message is
the one `reader.py` prints after `refused:`; some are worded more generally. Within a step the order
is the program's, and across steps it follows section 6 (see questions.md, question 16).

## Binary files (`read` and `graph`)

### The signature and the frames (section 6, steps 1 to 3)
- A file shorter than 8 bytes, or whose first 8 bytes are not `89 46 50 4B 0D 0A 1A 0A`: section 3.1.
- A file that stops before an end frame (it ends right after a whole frame, or after the signature): section 3.3 (unfinished).
- A frame header cut short, with fewer than 45 bytes left: section 3.5 (unfinished).
- A frame of a kind other than 1 to 6: section 3.2.
- A section whose `rawLength` is above 67,108,864 (`MAX_SECTION`): section 3.5.
- A section whose `rawLength` is above `1032 × storedLength + 1024`: section 3.5.
- Frames whose `rawLength`s, summed as the headers are hopped (the end's included), pass `64 × file length + 1,048,576`: section 3.5.
- A frame whose `storedLength` runs past the end of the file: section 3.5 (unfinished).
- Any byte after the end frame: section 3.3.
- A first frame that is not the head, or a second head: section 3.3.
- A strings frame that is not followed immediately by a records frame: section 3.3.
- Paths, wires or end out of their places (not paths, then wires, then end, after the last records): section 3.3.
- A head frame whose `count` is not 0: sections 3.2, 3.3.
- A strings frame whose `count` is 0: section 3.3.
- A strings frame whose `count` is larger than its `rawLength`: section 2.1.
- A records frame whose `count` is 0 or above 256: section 3.3.
- A records frame of fewer than 256 files that is followed by another records frame: section 3.3.
- A records frame whose `count × 7` is larger than its `rawLength`: section 2.1.
- A paths or wires frame whose `count` is not the number of files the records frames hold: section 3.3.
- A paths frame whose `count × 2`, or a wires frame whose `count`, is larger than its `rawLength`: section 2.1.
- An end frame whose `count` is not the number of frames before it: section 3.3.
- An end frame whose `rawLength` is not 32: section 3.3.

### Inflating any section (sections 3.2, 3.5)
- Stored bytes the inflater refuses as raw deflate (including a zlib- or gzip-wrapped stream): section 3.2.
- A stream that gives more bytes than `rawLength` (inflation stops at `rawLength + 1`): section 3.5.
- A stream that does not reach its end within the stored bytes: section 3.2.
- A whole byte after the end of the deflate stream: section 3.2.
- A stream that ends having given fewer bytes than `rawLength`: section 3.2.
- Uncompressed bytes whose SHA-256 is not the header's `hash`: section 3.2.

### The end (section 6, step 4)
- An end frame whose header `hash` is not the SHA-256 of the content's name (the SHA-256 of the earlier frames' hashes): section 3.4.
- An end section whose 32 bytes are not the content's name: section 3.4.

### Numbers and strings anywhere in a section (sections 2.1, 2.2, 3.2)
- A varint whose last byte is 0 after an earlier byte (not the shortest form): section 2.1.
- A varint whose value is above 2^32 − 1: section 2.1.
- A varint of six or more bytes: section 2.1.
- A varint, or a string's bytes, running past the end of its section: sections 2.1, 2.2.
- A count larger than the bytes left in its section (or than they can hold at its item's least size): section 2.1.
- A string that is not well-formed UTF-8 (overlong form, encoded surrogate, code point above U+10FFFF, a byte that cannot begin or continue a sequence, a sequence cut short): section 2.2.
- A mark with a bit set that the layout does not define for that mark: sections 2.1, 4.3.
- Any byte after a section's last item (head, strings, records, paths or wires): section 3.2.

### The head (section 4.1)
- An empty head, or a head whose version is not 1: section 4.1.
- A left-out count larger than the bytes left can hold at 3 bytes an entry: section 2.1.
- A `root` or `baseLayer` that is not empty and not a path (see paths below): sections 2.4, 4.1.
- An `extension` holding `/`, `\`, `:`, U+0000 or a Unicode bidirectional control: section 4.1.
- `root`, `baseLayer` and `extension` all empty: section 4.1.

### The paths section (section 4.4)
- A first path whose `shared` is not 0: section 4.4.
- A `shared` larger than the previous path's byte length: section 4.4.
- A `shared` that is not the longest shared beginning (the rest's first byte equals the previous path's byte at `shared`): section 4.4.
- Paths whose bytes, added up as they are read, pass the sum of the strings frames' `rawLength`: section 4.4.
- Paths not in strict path order (out of order, or repeated): sections 2.3, 4.3, 4.4.
- A path that is not well-formed UTF-8: section 2.2.
- A path that is empty: section 2.4.
- A path that begins with `/`: section 2.4.
- A path holding `\` anywhere: section 2.4.
- A path beginning with an ASCII letter and `:` (a drive): section 2.4.
- A path beginning with `file:` in any mix of ASCII case: section 2.4.
- A path holding U+0000 or one of the twelve Unicode bidirectional controls: section 2.4.
- A path with an empty, `.` or `..` segment (including a trailing `/`): section 2.4.

### The wires section (section 4.5)
- A wire naming a file number at or past the number of files: section 4.5.
- A file wired to itself: section 4.5.
- A file whose wires are not exactly what its records give by the link rule (one missing, one extra, one different): sections 4.5, 5.

### The strings sections (section 4.2)
- A string that appears twice in the string table: section 4.2.
- A strings section whose `count` strings do not end exactly at its end: sections 3.2, 4.2.

### The records sections (sections 4.2, 4.3)
- A sid that is neither already met nor exactly the next number not yet met: section 4.2.
- A sid naming a string not yet set down, including a new string in a records frame with no strings frame before it: sections 3.3, 4.2.
- A records section after which a string set down is still not met (a strings section holding strings its records do not first meet): section 4.2.
- A record whose path is not the paths section's path at its place: section 4.4.
- An entry's reason above 5: section 4.3.
- An entry whose mark has the symbol-link bit without the symbol-name bit: section 4.3.
- A reference's role above 4: section 4.3.
- A link (an entry's symbol link or declarer link, a source path, a type's, documentation reference's or dependency's link, a cited-by link, a re-export's origin link) that is empty: section 2.4.
- A link holding U+0000 or a Unicode bidirectional control: section 2.4.
- A link beginning with `/` or `\`: section 2.4.
- A link beginning with a URI scheme or drive, `[A-Za-z][A-Za-z0-9+.-]*:`: section 2.4.
- Records that do not hold the number of files counted: section 3.3.

### Valid files whose output is refused, not the file (section 3.5)
- `read` of a valid file whose text would be longer than `64 × file length + 1,048,576` bytes: section 3.5 (the message says the file is valid).
- `graph` of a valid file whose printed graph would be longer than that same bound: sections 5, 6 (the message says the file is valid).

## Text forms (`name`)

### The text as a whole (section 8)
- A text beginning with a byte-order mark `EF BB BF`: section 8.
- A text that is not well-formed UTF-8: sections 8, 2.2.
- A text holding a CR anywhere: section 8.
- An empty text, or one whose last line does not end with LF: section 8.
- A first line other than exactly `[null,"format","fact-pack",1]` (another format name or version): section 8.
- A text that ends before its `location` or `scanner` line, or whose second or third line is not that line: section 8.
- A text with no `end` line: section 8.
- Any line after the `end` line: section 8.
- An `end` count that is not the number of files: section 8.

### Each line (sections 8, 8.1)
- A line that is not one JSON value (an empty line, trailing data, a leading zero, a raw control character in a string): sections 8, 8.1.
- A line holding `NaN`, `Infinity` or `-Infinity`: section 8.
- A line nesting too deeply for the parser: section 8.
- An object with a member written twice: section 8.
- A line that is not an array of at least two elements, or whose first element is neither `null` nor a string: section 8.
- A head or end line (`null` first) of any other kind or size, or a `left-out` line after the first file: section 8.
- A line of a kind the text form does not have, such as `target`: section 8.
- A file's line whose path is not the path of the `file` line before it: section 8.
- A `file` line without five elements, or another file line without three: section 8.
- A file with no `authored` line: section 8.
- A member that must be present and is not (a symbol without `flags`, a `Parameters` reference without `parameters`, an entry's symbol without `name`): section 8.
- A value of the wrong JSON type (a number written as a string, `true` for a number): section 8.
- A number that is not a whole number from 0 to 2^32 − 1 (`4.0`, `4e0`, `-4`, `4294967296`): sections 8, 8.1, 2.1.
- An entry reason or reference role that is not one of section 4.3's words: sections 4.3, 8.
- Any line not written in the one form, found by laying the facts out, reading them back and comparing the text written again byte for byte: sections 8, 8.1. Among them:
  - a space or other whitespace outside a string;
  - members in another order, or a member the line does not have (such as `target`);
  - `false`, or `null`, for an absent member;
  - lines of a file in another order (an entry after a symbol, `re-exports` before `cited-by`), or a line written twice;
  - `-0`;
  - a `\u` escape of a printable character, `\/`, uppercase hexadecimal, `\u0009` for `\t`;
  - a pair of surrogate escapes for a code point above U+FFFF.
- A string holding an unpaired surrogate (from a `\u` escape): sections 2.2, 8.

### The facts (section 8, "A valid text ... whose facts a writer can store")
- Every path, link and folder refusal of section 2.4 listed above for binary files: section 2.4.
- An `extension` holding `/`, `\`, `:`, U+0000 or a bidirectional control, or `root`, `baseLayer` and `extension` all empty: section 4.1.
- Files not in strict path order, or a path repeated: sections 2.3, 4.3.
- Facts that would need a section (head, a group's strings, a group's records, paths or wires) above 67,108,864 bytes: sections 3.5, 8 (and questions.md, question 7).

## Either mode
- A file that cannot be opened, or a wrong command line: not in the specification (questions.md, question 13).
