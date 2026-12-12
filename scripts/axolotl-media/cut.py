#!/usr/bin/env python3
"""Cuts a store preview video together from clips recorded with record.js.
The video opens on the cover picture (CrazyGames shows the cover first, so the hand-over is seamless),
fades into the first clip and then hard-cuts from clip to clip. 60 fps, no sound.

Usage: cut.py <out.mp4> <cover.png> <coverFrames> <fadeFrames> <crf> <clipDir:first:last> [<clipDir:first:last> ...]
  coverFrames: how long the cover stands still, fadeFrames: length of the fade into the first clip
  first/last: frame numbers of the clip, both included"""
import os, shutil, subprocess, sys, tempfile
from PIL import Image

out, cover, hold, fade, crf = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
segs = []
for a in sys.argv[6:]:
    d, s, e = a.rsplit(':', 2)
    segs.append((d, int(s), int(e)))
frame = lambda d, n: os.path.join(d, 'f%05d.jpg' % n)

tmp = tempfile.mkdtemp(prefix='cut-')
n = 0
def put_image(im):
    global n
    im.save(os.path.join(tmp, 'o%05d.jpg' % n), quality=96, subsampling=0); n += 1
def put_file(f):
    global n
    os.link(f, os.path.join(tmp, 'o%05d.jpg' % n)) if os.stat(f).st_dev == os.stat(tmp).st_dev else shutil.copy(f, os.path.join(tmp, 'o%05d.jpg' % n)); n += 1

d0, s0, e0 = segs[0]
size = Image.open(frame(d0, s0)).size
cov = Image.open(cover).convert('RGB')
if cov.size != size: sys.exit('cover is %s but the clips are %s' % (cov.size, size))
for _ in range(hold): put_image(cov)
for i in range(fade):
    k = (i + 1) / (fade + 1); k = k * k * (3 - 2 * k)          # smooth start and end
    put_image(Image.blend(cov, Image.open(frame(d0, s0 + i)).convert('RGB'), k))
segs[0] = (d0, s0 + fade, e0)
for d, s, e in segs:
    for i in range(s, e + 1):
        f = frame(d, i)
        if not os.path.exists(f): sys.exit('missing ' + f)
        if Image.open(f).size != size: sys.exit('size differs: ' + f)
        put_file(f)
print('%d frames = %.2f s' % (n, n / 60))
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '60', '-i', os.path.join(tmp, 'o%05d.jpg'),
       '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
       '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-profile:v', 'high', '-level', '4.2', '-g', '60',
       '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
       '-movflags', '+faststart', '-an', out]
subprocess.check_call(cmd)
shutil.rmtree(tmp)
print(out, '%.1f MB' % (os.path.getsize(out) / 1e6))
