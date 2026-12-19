"""Measure specific claims in the archived Chromium PDFs without reading the Explorer source."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import json
import pymupdf as pdf

here = Path(__file__).resolve().parent
probes = here.parents[1] / "Probes"
flow = probes / "flow-on-paper"
dist = here.parents[6] / "dist" / "VisualUnification"


def open_job(path):
    print(f"\n{path.name}  {sha256(path.read_bytes()).hexdigest()}")
    return pdf.open(path)


def payment_page(path):
    """These jobs draw each route as one stroke, with a cubic between two line segments."""
    doc = open_job(path)
    assert len(doc) == 1
    page = doc[0]
    words = [w[:5] for w in page.get_text("words") if 100 < w[1] < 535]
    routes = [d["items"] for d in page.get_drawings() if d["type"] == "s"
              and any(i[0] == "c" for i in d["items"])]
    assert all("".join(i[0] for i in r) in ("lcl", "lclcl") for r in routes)
    # Four possible explicit model/action pairs. File-level Internals is outside this key.
    # The fixture's signatures name three pairs and omit the fourth.
    boxes = [d["rect"] for d in page.get_drawings()
             if d["type"] == "fs" and d["rect"].width > 100 and d["rect"].height > 50]
    assert len(boxes) == 5

    def within(point, label):
        [(x, y, right, bottom, _)] = [w for w in words if w[4] == label]
        [card] = [b for b in boxes if pdf.Rect(x, y, right, bottom) in b]
        return point in card and y <= point.y <= bottom

    assert not within(pdf.Point(0, next(w[1] for w in words if w[4] == "GetPaymentAsync")),
                      "GetPaymentAsync")
    pairs = set()
    for action in ("Get", "Post"):
        for model in ("Request", "Result"):
            for r in routes:
                if (within(r[0][1], f"Payment{model}Model")
                        and within(r[-1][-1], action+"PaymentAsync")):
                    pairs.add((action, model))
    truth = {("Get", "Result"), ("Post", "Request"), ("Post", "Result")}
    print(len(words), "body words,", len(routes), "curved routes.")
    print("Model to action by card and endpoint height:", sorted(pairs))
    print(len(pairs & truth), "of 3 expected and", len(pairs-truth), "of 1 unexpected.")
    return words, pairs


def owner_sheets(path, expected):
    """Record content by page, including missing text and ambiguous multiplicity."""
    doc = open_job(path)
    pages = {}
    for n, page in enumerate(doc, 1):
        lines = [text.strip() for text in page.get_text().splitlines() if text.strip()]
        # A repeated subject above the key must never count as a file card.
        key = [i for i, t in enumerate(lines) if t in ("Uses", "Offers")]
        assert len(key) == 2 and max(key) < 10, (n, lines[:10])
        pages[n] = Counter(lines[max(key)+1:])
    def seen(text):
        return [n for n, counts in pages.items() for _ in range(counts[text])]
    same = Counter()
    split = unresolved = 0
    total = Counter(expected.values())
    for row, file in expected.items():
        sheets, names = seen(row), seen(file)
        if len(names) != 1 or len(sheets) != 1:
            unresolved += 1
            print("Unresolved", row, sheets, file, names)
        elif sheets == names:
            same[file] += 1
        else:
            split += 1
            print(f"  {row} on {sheets[0]}, {file} on {names[0]}")
    print(f"Of {len(expected)} named rows, {sum(same.values())} same sheet as title, {split} separate, {unresolved} unresolved.")
    for file, count in total.items():
        print(f"  {file} {same[file]}/{count}")


if __name__ == "__main__":
    print("PyMuPDF", pdf.VersionBind)
    mirror, positive = payment_page(here / "Mirror-Letter.pdf")
    quiet, blank = payment_page(here / "Quiet-Letter.pdf")
    assert sorted(mirror) == sorted(quiet) and len(mirror) == 50
    assert len(positive) == 3 and not blank
    print("All 50 body words and coordinates match between Mirror and Quiet.")
    for day in ("Dec15", "Dec19"):
        _, found = payment_page(flow / (day + "-Letter.pdf"))
        assert found == positive
    groups = json.loads((probes / "printing/shown.json").read_text())
    items = [(row, f) for f, *rows in groups for row in rows if row != "Internals"]
    assert len(dict(items)) == len(items) == 60
    assert all(sum(g[0] == file for g in groups) == 1 for _, file in items)
    for file in ("Dec19-Print/pins.pdf", "Dec19-Print/poster.pdf",
                 "Dec19-Flow/Flow-Arch-E.pdf", "Dec19-Flow/Flow-A0-portrait.pdf"):
        owner_sheets(dist / file, dict(items))
