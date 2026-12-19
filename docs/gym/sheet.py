from PIL import Image
V=("ready","lift","rest","done","scold","hurt","progress")
for w in ("390","375"):
    ims=[Image.open(f"docs/gym/shots/{w}-{v}.png") for v in V]
    o=Image.new("RGB",(sum(i.width+30 for i in ims),ims[0].height),(70,70,70));x=0
    for i in ims:o.paste(i,(x,0));x+=i.width+30
    o.resize((o.width//2,o.height//2)).save(f"docs/gym/shots/{w}-all.png")
