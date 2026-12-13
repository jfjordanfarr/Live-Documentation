"""Build the offline index using three saved view addresses made with the CLI."""
from html import escape
from pathlib import Path

source = Path(__file__).parent
dest = Path("dist/Operations")
links = [
    ("absent", "Can I look up yesterday’s payment?", "Get"),
    ("full", "Can I post a new payment?", "Post"),
    ("page", "What happens when the page loads?", "Page_Load"),
]
items = []
for name, question, label in links:
    address = (source / (name + ".link")).read_text().strip()
    assert address.startswith("/?s=") and (dest / "Payments.html").is_file()
    items.append(f'<li><a href="Payments.html{escape(address[1:])}">{question}<span>{label} → PaymentsEnabled</span></a></li>')
page = """<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none';form-action 'none'">
<title>Portal · Payment pause</title>
<style>
html{color-scheme:dark;background:#151517;color:#efeff0;font:105%/1.45 system-ui,sans-serif}
main{max-width:38rem;margin:clamp(2rem,9vh,7rem) auto;padding:0 1rem}
h1{font-size:clamp(1.5rem,4.5vw,2.4rem);line-height:1.12;letter-spacing:-.035em;margin:.4em 0}
p,small{color:#c9c9cf}ul{list-style:none;padding:0;margin:1.6rem 0}
li{border-top:1px solid #49494d}li:last-child{border-bottom:1px solid #49494d}
a{display:block;padding:1em .5em;color:inherit;text-decoration:none;font-weight:600}
a:focus-visible,a:hover{background:#27282b;text-decoration:underline}
span{display:block;color:#b6cdd8;font-weight:400;font-size:.87em;margin-top:.3em;overflow-wrap:anywhere}
</style>
<main><small>Live Documentation &nbsp; / &nbsp; Portal</small>
<h1>Payments are paused</h1>
<p>Which parts of Portal read the switch? Follow the line to see which action the scan can connect to it.</p>
<ul>""" + "\n".join(items) + """</ul>
<p>These views show references in the sample code. A live payment can also depend on configuration and service availability.</p>
</main></html>
"""
(dest / "Start.html").write_text(page)
