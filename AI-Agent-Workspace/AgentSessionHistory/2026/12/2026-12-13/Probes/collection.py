# Build the local index and check that every member of the portable collection matches disk.
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from html import escape

root=Path("dist")
dest=root/"Explorer-studies.zip"
panels=[
("Scale/Orbit.html","How many windows does a system need?","Switch from Sized to Radial. Look below to see the same references grouped by file or label.","Scale/Orbit.webm"),
("Scale/Sky.html","What casts that shadow?","Earlier study with terrain. One withheld DNN path was mistakenly counted as a reference.","Scale/Sky.webm"),
("Scale/Start.html","How much space does a system need?","Compare Wide and Tall with 1,632 Bitwarden openings. DNN includes the same extra entry as Sky.","Scale/Explore.webm"),
("Scale/Start.html#calls","Which windows does one file use?","Switch between DataProvider and EcommerceProvider. Select a lit pane to inspect the procedure and its caller.",None),
("Lace/Start.html","Which names refer to one another?","Try Lighting, Projection and Config. Through shows the hidden wires. Edges keeps the middle clear.",None),
("Windows/Follow.html","Which window leads to lookup?","Follow GET into Gateway, then switch to POST on the 2D card.","Windows/Follow.webm"),
("Operations/Start.html","What does a payment pause affect?","Open three questions about the same switch in the offline Explorer.",None),
("Windows/Start.html","How does a room become a card map?","Choose Window. Drag to change the angle, click inside, then choose 2D.","Windows/Explore.webm"),
]
members=["Operations/Payments.html"]
index=[]
for link,heading,note,film in panels:
    if link.split("#")[0] not in members:
        members.append(link.split("#")[0])
    watch=""
    if film:
        members.append(film)
        watch=f'<a class="watch" aria-label="Watch {escape(heading)}" href="{film}">Watch</a>'
    index.append(f'<li><a href="{link}">{escape(heading)}<span>{escape(note)}</span></a>{watch}</li>')
page="""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Explorer studies · Live Documentation</title>
<style>
html{font:16px/1.45 system-ui,sans-serif;color-scheme:dark;background:#15171d;color:#f2f6fc}
main{max-width:45rem;padding:0 14px;margin:clamp(24px,7vh,6rem) auto}
small{color:#a6c7d7;font-size:14px}h1{font-weight:540;letter-spacing:-.03em;font-size:clamp(26px,4vw,36px);margin:.25em 0}
ul{list-style:none;padding:0}li{display:flex;align-items:center;gap:8px;border-top:1px solid #363d46}
a{padding:15px 7px;display:block;flex:1;color:inherit;text-decoration:none;font-weight:550;border-radius:8px}
a:hover,a:focus-visible{background:#293341;text-decoration:underline}
a.watch{flex:0;color:#afdcfa;font-size:15px}
a span{display:block;color:#bcc6d1;font-size:15px;font-weight:400;margin-top:3px}
p{font-size:14px;color:#afbac6}
</style>
<main><small>Live Documentation &nbsp; / &nbsp; 13 December 2026</small>
<h1>Explorer studies</h1>
<ul>"""+''.join(index)+"""</ul>
<p>All pages work offline. The payment views use the repaired Explorer. The other views are design experiments.</p>
</main></html>
"""
(root/"Explore.html").write_text(page)
members.insert(0,"Explore.html")
assert all((root/m).is_file() for m in members)
with ZipFile(dest,'w',compression=ZIP_DEFLATED) as z:
    for f in members:z.write(root/f,arcname=f)
with ZipFile(dest) as z:
    assert z.namelist()==members
    assert all(z.read(f)==(root/f).read_bytes() for f in members)
    print(dest,dest.stat().st_size,len(members))
