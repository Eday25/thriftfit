"""Generate original flat garment illustrations (PNG) for the demo catalogue.
No copyrighted product photos, no people. In live mode the server uploads
these PNGs to Clothsy POST /images and uses the returned garmentImageId.
Sellers replace them with their own garment photos via the Seller panel."""
from PIL import Image, ImageDraw, ImageFont
import os
OUT=os.path.join(os.path.dirname(__file__),"..","public","garments")
ITEMS=[
 ("denim-jacket","Cropped denim jacket",(59,110,165),"jacket"),
 ("batik-shirt","Batik mega mendung shirt",(122,74,33),"shirt"),
 ("linen-dress","Linen summer dress",(201,111,74),"dress"),
 ("cargo-pants","Utility cargo pants",(91,100,72),"pants"),
 ("knit-sweater","Oversized knit sweater",(138,90,125),"sweater"),
 ("kebaya-top","Modern kebaya top",(168,50,79),"kebaya"),
]
def font(s):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf","/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]:
        if os.path.exists(p): return ImageFont.truetype(p,s)
    return ImageFont.load_default()
for slug,title,col,kind in ITEMS:
    im=Image.new("RGB",(720,900),(243,237,228)); d=ImageDraw.Draw(im)
    dark=tuple(max(0,c-45) for c in col); light=tuple(min(255,c+55) for c in col)
    # hanger
    d.line([(360,60),(360,110)],fill=(90,80,70),width=6); d.line([(360,110),(210,190)],fill=(90,80,70),width=6); d.line([(360,110),(510,190)],fill=(90,80,70),width=6)
    if kind in ("jacket","shirt","sweater","kebaya"):
        d.polygon([(240,180),(480,180),(560,300),(500,340),(500,680),(220,680),(220,340),(160,300)],fill=col,outline=dark,width=5)
        d.line([(360,180),(360,680)],fill=dark,width=4)
        for y in range(260,660,80): d.ellipse([350,y,370,y+20],fill=light,outline=dark)
        if kind=="shirt":
            for x in range(250,500,55):
                for y in range(230,650,70): d.arc([x,y,x+44,y+44],0,300,fill=light,width=5)
        if kind=="sweater":
            for y in range(220,680,36): d.line([(225,y),(495,y)],fill=light,width=3)
        if kind=="kebaya":
            d.polygon([(300,180),(420,180),(360,420)],fill=light,outline=dark,width=4)
    elif kind=="dress":
        d.polygon([(300,180),(420,180),(400,380),(540,720),(180,720),(320,380)],fill=col,outline=dark,width=5)
        d.line([(320,380),(400,380)],fill=dark,width=8)
        for x in range(230,520,60): d.line([(360,390),(x,715)],fill=light,width=3)
    else: # pants
        d.polygon([(250,180),(470,180),(500,720),(400,720),(360,380),(320,720),(220,720)],fill=col,outline=dark,width=5)
        d.rectangle([250,180,470,235],fill=dark)
        d.rectangle([255,430,330,540],outline=light,width=5); d.rectangle([395,430,470,540],outline=light,width=5)
    d.rectangle([0,790,720,900],fill=(255,255,255))
    d.text((360,822),title,font=font(30),fill=(34,32,28),anchor="mm")
    d.text((360,862),"Demo garment illustration - seller photo replaces this",font=font(19),fill=(140,60,50),anchor="mm")
    im.save(os.path.join(OUT,slug+".png"),optimize=True)
    print(slug, os.path.getsize(os.path.join(OUT,slug+".png")))
