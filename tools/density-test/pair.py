"""Lay the same assets from two shot folders (shots.mjs) side by side: a row 'atual' and a row '2x', same screen size.
usage: python3 pair.py <dir atual> <dir 2x> <out.png> <name,...|glob> [--zoom 2] [--cols 10] [--title text] [--bg r,g,b]"""
import sys, os, glob
from PIL import Image, ImageDraw, ImageFont

a = sys.argv[1:]
def opt(k, d):
    if k in a: i = a.index(k); v = a[i + 1]; del a[i:i + 2]; return v
    return d
zoom = int(opt('--zoom', '1')); cols = int(opt('--cols', '10')); title = opt('--title', ''); bg = tuple(map(int, opt('--bg', '236,232,222').split(','))) + (255,)
d1, d2, out, sel = a
names = []
for s in sel.split(','):
    names += sorted(os.path.basename(p)[:-4] for p in glob.glob(os.path.join(d1, s + '.png'))) if '*' in s else [s]
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
font = ImageFont.truetype(F, 14) if os.path.exists(F) else ImageFont.load_default()
big = ImageFont.truetype(F, 22) if os.path.exists(F) else font
def load(d, n):
    p = os.path.join(d, n + '.png')
    if not os.path.exists(p): return None
    im = Image.open(p).convert('RGBA')
    return im.resize((im.width * zoom, im.height * zoom), Image.NEAREST) if zoom > 1 else im
pairs = [(n, load(d1, n), load(d2, n)) for n in names]
pairs = [p for p in pairs if p[1] and p[2]]
G = 16; LBL = 18
cw = max(max(p[1].width, p[2].width) for p in pairs) + G
ch = max(p[1].height for p in pairs) + max(p[2].height for p in pairs) + 2 * LBL + G
ncol = min(cols, len(pairs)); nrow = (len(pairs) + ncol - 1) // ncol
top = 40 if title else 8
W, H = ncol * cw + G + 70, nrow * ch + top
S = Image.new('RGBA', (W, H), bg); d = ImageDraw.Draw(S)
dark = sum(bg[:3]) < 384; INK = (235, 225, 210, 255) if dark else (60, 40, 30, 255)
if title: d.text((G, 8), title, fill=INK, font=big)
h1 = max(p[1].height for p in pairs); 
for k, (n, i1, i2) in enumerate(pairs):
    x = 70 + (k % ncol) * cw; y = top + (k // ncol) * ch
    label = n.split('_', 1)[-1]
    d.text((x, y), label[:22], fill=INK, font=font)
    S.paste(i1, (x, y + LBL + h1 - i1.height), i1)
    y2 = y + LBL + h1 + LBL
    S.paste(i2, (x, y2), i2)
    if k % ncol == 0:
        d.text((G, y + LBL + h1 // 2 - 8), 'atual', fill=(230, 140, 110, 255) if dark else (150, 60, 40, 255), font=font)
        d.text((G, y2 + 4), '2x', fill=(150, 220, 130, 255) if dark else (40, 110, 40, 255), font=font)
S.save(out); print(out, S.size)
