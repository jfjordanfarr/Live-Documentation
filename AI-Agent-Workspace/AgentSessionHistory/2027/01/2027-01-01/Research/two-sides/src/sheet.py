"""Puts several screenshots on one sheet to look at together."""
import sys; from PIL import Image
out, cols, *f = sys.argv[1:]; I = [Image.open(x).convert("RGB") for x in f]; c = int(cols); w = 1000; h = int(w * I[0].height / I[0].width); S = Image.new("RGB", (w * c, h * ((len(I) + c - 1) // c)), "white")
for i, x in enumerate(I): S.paste(x.resize((w, h), Image.LANCZOS), (w * (i % c), h * (i // c)))
S.save(out, quality=88)
