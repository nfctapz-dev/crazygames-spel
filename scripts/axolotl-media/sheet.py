#!/usr/bin/env python3
"""Contact sheet of a recorded clip: every Nth frame, small, with its frame number.
Usage: sheet.py <clipDir> <out.png> [every=20] [cols=6] [thumbWidth=320]"""
import sys, glob, os
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]
every = int(sys.argv[3]) if len(sys.argv) > 3 else 20
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 6
tw = int(sys.argv[5]) if len(sys.argv) > 5 else 320
files = sorted(glob.glob(os.path.join(d, 'f*.jpg')))[::every]
ims = []
for f in files:
    im = Image.open(f); th = round(im.height * tw / im.width); ims.append((int(os.path.basename(f)[1:6]), im.resize((tw, th), Image.BILINEAR)))
if not ims: sys.exit('no frames')
th = ims[0][1].height; rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * tw, rows * th), (20, 20, 30)); dr = ImageDraw.Draw(sheet)
for i, (n, im) in enumerate(ims):
    x, y = (i % cols) * tw, (i // cols) * th
    sheet.paste(im, (x, y)); dr.rectangle([x, y, x + 46, y + 14], fill=(0, 0, 0)); dr.text((x + 3, y + 2), str(n), fill=(255, 255, 0))
sheet.save(out); print(out, sheet.size, len(ims), 'frames')
