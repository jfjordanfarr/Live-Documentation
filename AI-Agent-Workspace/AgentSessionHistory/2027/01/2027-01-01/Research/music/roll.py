import json,sys
from PIL import Image,ImageDraw,ImageFont
import colorsys
F=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",15) if __import__("os").path.exists("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf") else ImageFont.load_default()
names=sys.argv[2:]; W,H=620,900; im=Image.new("RGB",(2*W*len(names)+20,H+40),(14,13,20)); d=ImageDraw.Draw(im)
for c,n in enumerate(names):
    j=json.load(open(f"roll-{n}.json"))
    for k,key in enumerate(("was","now")):
        x0=(2*c+k)*W+10; lo,hi=28,108; px=(W-30)/(hi-lo); py=H/j["span"]
        for m in range(36,hi,12): d.line([(x0+(m-lo)*px,30),(x0+(m-lo)*px,H+30)],fill=(40,38,55)); d.text((x0+(m-lo)*px+2,H+20),f"C{m//12-1}",font=F,fill=(110,110,130))
        d.text((x0,6),f"{n}: {key}",font=F,fill=(230,230,240))
        def box(at,m,col,w=5):
            y=H+30-at*py; x=x0+(m-lo)*px; d.rounded_rectangle([x-w,y-max(5,0.10*py),x+w,y],2,fill=col)
        for o in j[key]:
            h=(o["h"]*0.381)%1; v=.35+.65*min(1,o["loud"]); col=tuple(int(255*q) for q in colorsys.hsv_to_rgb(h,.62 if o.get("sung") is not None else .25,v)); 
            if o.get("again"): box(o["at"]+o["again"],o["m"],tuple(int(q*.35) for q in col),4)
            box(o["at"],o["m"],col)
        groups={}
        for o in j[key]:
            if o.get("sung") is not None: groups.setdefault(o["sung"],[]).append(o)
        for g in groups.values():
            pts=[(x0+(o["m"]-lo)*px,H+30-o["at"]*py-3) for o in sorted(g,key=lambda o:o["at"])]
            if len(pts)>1: d.line(pts,fill=(255,255,255),width=1)
im.save(sys.argv[1])
