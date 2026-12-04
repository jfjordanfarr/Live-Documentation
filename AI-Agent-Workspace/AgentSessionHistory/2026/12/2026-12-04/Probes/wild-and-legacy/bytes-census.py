"""How the files of a folder are encoded, read independently of the product's rule (sourceText.ts), for the kinds a
reader reads. Python's own codecs decide; nothing of the product is imported.

    python3 -I bytes-census.py <folder>

Prints, per class, the count and the first paths: a byte-order mark (UTF-8, UTF-16 LE, UTF-16 BE), valid UTF-8 without
a mark, UTF-16 without a mark (every other byte zero), Windows-1252 (not UTF-8, decodes as cp1252 with no control
character but tab, line feed, carriage return, form feed, vertical tab and 0x1A), and anything else.

2026-12-04, builder wild.
"""
import os
import sys
from collections import defaultdict

READ_KINDS = {".cs", ".aspx", ".ascx", ".master", ".ashx", ".asmx", ".asax", ".svc", ".cshtml", ".razor", ".css",
              ".config", ".html", ".htm", ".json", ".ps1", ".psm1", ".psd1", ".csproj", ".vbproj", ".fsproj", ".sln",
              ".sql", ".js", ".ts", ".jsx", ".tsx", ".mjs", ".cjs"}
CONTROLS_ALLOWED = {0x09, 0x0A, 0x0B, 0x0C, 0x0D, 0x1A}


def classify(data: bytes) -> str:
    if data.startswith(b"\xef\xbb\xbf"):
        return "utf-8 with mark"
    if data.startswith(b"\xff\xfe"):
        return "utf-16le with mark"
    if data.startswith(b"\xfe\xff"):
        return "utf-16be with mark"
    if data and len(data) % 2 == 0:
        evens, odds = data[0::2], data[1::2]
        if all(b == 0 for b in odds) and all(b != 0 for b in evens):
            return "utf-16le without mark"
        if all(b == 0 for b in evens) and all(b != 0 for b in odds):
            return "utf-16be without mark"
    if b"\x00" in data:
        return "other: zero bytes"
    try:
        data.decode("utf-8")
        return "utf-8"
    except UnicodeDecodeError:
        pass
    if any(b < 0x20 and b not in CONTROLS_ALLOWED for b in data):
        return "other: control characters"
    try:
        data.decode("cp1252")
        return "windows-1252"
    except UnicodeDecodeError:
        # Five bytes cp1252 leaves undefined (0x81, 0x8D, 0x8F, 0x90, 0x9D); WHATWG's windows-1252 maps them to C1.
        return "windows-1252 (bytes cp1252 leaves undefined)"


def main() -> None:
    root = sys.argv[1]
    classes = defaultdict(list)
    for folder, _, names in os.walk(root):
        for name in names:
            if os.path.splitext(name)[1].lower() not in READ_KINDS:
                continue
            path = os.path.join(folder, name)
            with open(path, "rb") as handle:
                classes[classify(handle.read())].append(os.path.relpath(path, root))
    for kind, paths in sorted(classes.items(), key=lambda item: -len(item[1])):
        shown = "" if kind in ("utf-8", "utf-8 with mark") else "  " + ", ".join(sorted(paths)[:4])
        print(f"{len(paths):6d}  {kind}{shown}")


main()
