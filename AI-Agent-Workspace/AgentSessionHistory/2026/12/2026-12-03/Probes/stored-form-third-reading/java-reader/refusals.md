# What the program refuses

Each line is one kind of file or text the program refuses, with the section that requires it. Every refusal is printed as one line, `refused: <reason>`, and the reason names the section.

## Binary files (`read` and `graph`)

### The signature and frames
- A file that does not begin with the eight bytes `89 46 50 4B 0D 0A 1A 0A`, including an empty file or one shorter than eight bytes. (3.1)
- An unfinished file: one that stops before an end frame, including a file of the signature alone. (3.3)
- An unfinished file: a frame header cut short before its 45 bytes. (3.5)
- An unfinished file: a frame whose `storedLength` runs past the file's end. (3.5)
- A frame whose kind is not 1 to 6. (3.2)
- Any byte after the end frame. (3.3)

### Limits, checked from the headers before anything is inflated
- A frame whose `rawLength` is above 67,108,864 (MAX_SECTION). (3.5)
- A frame whose `rawLength` is above `1032 × storedLength + 1024`. (3.5)
- Frames whose `rawLength`s together pass `64 × file length + 1,048,576`. (3.5)
- A frame whose `count` its `rawLength` cannot hold: strings 1 byte each, records 7, paths 2, wires 1. (2.1)

### The order of frames
- A first frame that is not the head. (3.3)
- A head whose `count` is not 0. (3.3)
- A strings frame not immediately before a records frame. (3.3)
- A strings frame that holds no string. (3.3)
- A records frame of fewer than 1 or more than 256 files. (3.3)
- A records frame other than the last that holds fewer than 256 files. (3.3)
- Frames out of the order `head (strings? records)* paths wires end`: a second head, or the paths, the wires or the end missing, misplaced or repeated. (3.3)
- A paths frame whose `count` is not the number of files the records hold. (3.3)
- A wires frame whose `count` is not the number of files the records hold. (3.3)
- An end frame whose `count` is not the number of frames before it. (3.3)
- An end frame whose `rawLength` is not 32. (3.3)

### The end and the content's name
- An end frame whose header `hash` is not the SHA-256 of the content's name computed from the headers' hashes. (3.4)
- An end whose 32 bytes are not the content's name. (3.4)

### Deflate and hashes, for every section
- Stored bytes that this reader's inflater (the JDK's zlib) refuses. This includes reserved block type 3, reserved distance codes 30 and 31, bad stored-block lengths, invalid Huffman codes, and a zlib or gzip wrapper. (3.2)
- Stored bytes that end before the deflate stream ends. (3.2)
- A whole byte after the deflate stream's end. (3.2)
- A section that inflates past its `rawLength`. Inflation stops at one byte past. (3.2, 3.5)
- A section that inflates to fewer bytes than its `rawLength`. (3.2)
- A section whose uncompressed bytes do not match its SHA-256 `hash`. (3.2)

### Grammar and numbers, in every section
- A section with a byte after its last item. (3.2)
- A section that ends in the middle of an item, a varint or a text. (3.2, 2.1)
- A varint not in its shortest form: a last byte of 0 after an earlier byte. (2.1)
- A varint above 2³²−1. (2.1)
- A varint of a sixth byte. (2.1)
- A count larger than the bytes left in its section. (2.1)
- A mark with a bit its layout does not define: file mark bits above 3, entry mark above 3, symbol mark above 1, type mark bits 1, 2 or above 4, documentation-reference and dependency marks bits 1, 2 or above 3, re-export mark above 1. (2.1, 4.3)

### The head
- A version other than 1. (4.1)
- A text in the head (root, baseLayer, extension, scanner, a left-out reason or detail) that is not well-formed UTF-8. (2.2)
- A root or baseLayer that is not empty and not a path, by any rule under *Paths and folders* below. (2.4, 4.1)
- An extension holding `/`, `\`, `:`, U+0000 or a bidirectional control. (4.1)
- A root, baseLayer and extension all empty. (4.1)

### Strings
- A string that is not well-formed UTF-8 (2.2). This covers:
  - an overlong form;
  - an encoded surrogate;
  - a code point above U+10FFFF;
  - a byte that cannot begin or continue a sequence;
  - a sequence cut short.
- A string that appears twice in the string table. (4.2)
- A string set down in a strings section that its records do not meet. (4.2)
- A sid that is neither already met nor exactly the next string not yet met. (4.2)
- A sid naming a string not yet set down: new strings with no strings frame before their records. (3.3, 4.2)

### Paths and folders (wherever a path is kept, and root and baseLayer when not empty)
- A path that is empty. (2.4)
- A path that begins with `/`. (2.4)
- A path that holds `\`. (2.4)
- A path that begins with an ASCII letter and `:` (a drive). (2.4)
- A path that begins with `file:` in any ASCII case. (2.4)
- A path that holds U+0000 or a bidirectional control: U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069. (2.4)
- A path with a segment that is empty, `.` or `..`. This includes a trailing `/` and `//`. (2.4)

### Links (symbolLink, declarerLink, sourcePath, a type's, a documentation reference's and a dependency's link, the cited-by link, fromLink)
- A link that is empty. (2.4)
- A link that holds U+0000 or a bidirectional control. (2.4)
- A link that begins with `/` or `\`. (2.4)
- A link that begins with a URI scheme or drive, `[A-Za-z][A-Za-z0-9+.-]*:`. (2.4)

### The paths section
- A path in the paths section that is not well-formed UTF-8. (2.2, 4.4)
- Paths not in strict path order, a repeated path included. (2.3, 4.4)
- A first path whose `shared` is not 0. (4.4)
- A `shared` longer than the path before it. (4.4)
- A `shared` that is not the longest shared beginning. (4.4)
- A path's rest that runs past the section's end. (4.4)
- Paths whose bytes together pass the strings frames' `rawLength`s. (4.4)

### Records
- A record whose path is not the paths section's path at the same place. (4.3, 4.4)
- An entry's reason above 5. (4.3)
- An entry's mark with bit 1 but not bit 0. (4.3)
- A reference's role above 4. (4.3)

### Wires
- A file with more wires than there are other files. (4.5)
- A wire that names no file of the scan, its number at or past the number of files. (4.5)
- A file wired to itself. (4.5)
- A file whose wires are not the files its dependencies' and types' links name by the link rule. (4.5, 5)

### Output past its bound (the file is valid; only the output is refused)
- `read`: a text that would be longer than `64 × file length + 1,048,576` bytes. (3.5)
- `graph`: a printed graph that would be longer than the same bound (my choice; questions.md, question 1). (3.5, 6)

## Text forms (`name`)

### Bytes and lines
- A text that begins with a byte-order mark `EF BB BF`. (8)
- A text that is not well-formed UTF-8. (8, 2.2)
- A text that holds a CR anywhere. (8)
- An empty text. (8)
- A text whose last line does not end with LF. (8)
- An empty line. (8)

### JSON and its one form
- A line that is not one JSON value, or holds anything after it. (8)
- A line with whitespace outside a string. (8.1)
- `NaN`, `Infinity`, `True` or any other non-JSON word. (8)
- A raw control character in a string. (8)
- An unknown escape. (8)
- An unpaired surrogate escape. (8)
- A line nested more than 32 deep. (8)
- A value not in its one form. (8.1) This covers:
  - a `\u` escape of a character written as itself, or of a pair for a code point above U+FFFF;
  - `\/`;
  - uppercase hexadecimal in an escape;
  - a `\u` escape where a short escape exists.
- A number other than decimal digits with no sign, no leading zero, no point and no exponent: `4.0`, `4e0`, `04`, `-1` or `-0`. (8.1)
- A number above 2³²−1. (8.1, 2.1)

### Lines and their order
- A first line that is not exactly `[null,"format","fact-pack",1]`. Another name or version is refused. (8)
- A missing or misplaced location line. (8)
- A missing or misplaced scanner line. (8)
- A head line or end line whose first element is not `null`. (8)
- A left-out line after a file's lines. (8)
- A line that is not an array, an array of the wrong length, or a line of a kind the text does not have. (8)
- A file's first line not its `file` line. (8)
- A `file` line not followed by its `authored` line. (8)
- A file's lines out of their order: entries, symbols, dependencies, `cited-by`, `re-exports`. (8)
- `authored`, `cited-by` or `re-exports` twice. (8)
- A line carrying a path other than its file's. (8)
- Files not in strict path order, a repeated path included. (2.3, 8)
- A missing end line. (8)
- An end number other than the count of files. (8)
- Any line after the end line. (8)

### Members of objects
- Members out of their one order. (8)
- A member twice. (8)
- A member the object does not have, such as `target`. (8)
- A required member missing. (8)
- A value of the wrong type: a string where a number goes, a number in `flags`, `false` for an archetype. (8)
- `false`, `null` or any value other than `true` for an absent `array` or `promise`. (8)
- `null` for an absent `link` or other marked member. (8)
- An entry's reason other than `program`, `command`, `module`, `opening`, `tooling` or `declared`. (4.3, 8)
- A role other than `Returns`, `Extends`, `Implements`, `Constraints` or `Parameters`, in that case. (4.3, 8)
- A `Parameters` reference with `types`, or another role with `parameters`. (8)

### Facts
- A path that breaks any rule under *Paths and folders* above. (2.4)
- A link that breaks any rule under *Links* above, in any of the link fields. (2.4)
- A location whose root or baseLayer is not a folder, whose extension holds `/`, `\`, `:`, U+0000 or a bidirectional control, or which is all empty. (2.4, 4.1)
- Facts that would need any section longer than MAX_SECTION: a strings section, a records section, the paths, the wires, or the head (questions.md, question 11). (3.5, 8)

## Either mode
- A command other than `read`, `name` or `graph`, or the wrong number of arguments. (Not in the specification.)
- A file that cannot be read or is not a regular file. (Not in the specification.)
- A file longer than 2 GiB − 16 bytes, a limit of this reader (questions.md, question 15). (Not in the specification.)
