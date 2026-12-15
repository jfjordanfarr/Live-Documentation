"""Check the exported pages independently of the browser's SVG and render the pages for inspection."""
from itertools import combinations
import json
from pathlib import Path

import pymupdf as pdf


def measure(page):
    spans = [
        span for block in page.get_text("dict")["blocks"] if "lines" in block
        for line in block["lines"] for span in line["spans"] if span["text"].strip()
    ]
    words = page.get_text("words")
    rects = [pdf.Rect(word[:4]) for word in words]
    overlaps = []
    for i, j in combinations(range(len(words)), 2):
        area = rects[i] & rects[j]
        if area.width > 1 and area.height > 2:
            overlaps.append([words[i][4], words[j][4], round(area.width, 2), round(area.height, 2)])
    return dict(width=round(page.rect.width), height=round(page.rect.height), words=len(words),
                smallest_pt=round(min((span["size"] for span in spans), default=0), 2),
                embedded_images=len(page.get_images()), overlaps=overlaps,
                words_beyond_page=[word[4] for word, box in zip(words, rects) if not page.rect.contains(box)])


root = Path("dist/Print")
for folder, scale in [(root, 1.55), (root / "Boards", .95), (Path("dist/Journey/print"), 1.55)]:
    if not folder.exists():
        continue
    results = {}
    for path in sorted(folder.glob("*.pdf")):
        with pdf.open(path) as document:
            pages = []
            for i, page in enumerate(document):
                name = path.stem if folder == root else f"{path.stem}-{i+1}"
                page.get_pixmap(matrix=pdf.Matrix(scale, scale)).save(folder / (name + ".png"))
                pages.append(measure(page))
            results[path.stem] = pages
            print(path.stem, len(pages), "sheets", min(p["smallest_pt"] for p in pages), "pt",
                  sum(len(p["overlaps"]) for p in pages), "intersections")
    (folder / "audit.json").write_text(json.dumps(results, indent=2) + "\n")
