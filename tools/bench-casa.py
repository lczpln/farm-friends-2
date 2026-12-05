# Fixed benchmark in the house's style (Lucas's target: a farm game in the casa-pedra house's pixel style).
# usage: python3 bench-casa.py <mlab.mjs> <project dir> <out.png> [--zoom 2] [--suffix s]
# Row 1: the reference house (scaled to the project's art pixel), casa-pedra and casa as the engine draws them now.
# Row 2: the same 7 farm props every round, at true relative size, standing on one ground line, so the set can be
# judged against the house: barril, caixote, poco, cerca, arvore, pinheiro, arbusto. --suffix s renders <id>-s if present.
import sys, subprocess, os, tempfile
from PIL import Image, ImageDraw
a = sys.argv[1:]; Z = 2; suf = None
if '--zoom' in a: i = a.index('--zoom'); Z = int(a[i + 1]); del a[i:i + 2]
if '--suffix' in a: i = a.index('--suffix'); suf = a[i + 1]; del a[i:i + 2]
mlab, proj, out = a
here = os.path.dirname(os.path.abspath(__file__)); tmp = tempfile.mkdtemp()
def render(pid):
    if suf and os.path.exists(os.path.join(proj, 'pieces', f'{pid}-{suf}.json')): pid = f'{pid}-{suf}'
    p = os.path.join(tmp, pid + '.png')
    r = subprocess.run(["node", mlab, "piece", proj, pid, "--zoom", str(Z), "--out", p], capture_output=True, text=True)
    if r.returncode or not os.path.exists(p): print('fail', pid, r.stdout[-300:], r.stderr[-300:]); return None
    return Image.open(p).convert('RGBA')
# the reference house: 2.87 screen px per art px; the project draws 4 px per art px at zoom 1
ref = Image.open(os.path.join(here, '..', 'ref', 'casa.png')).convert('RGBA').crop((480, 160, 900, 612))
k = 4 * Z / 2.87; ref = ref.resize((round(ref.width * k), round(ref.height * k)), Image.NEAREST)
BG = (236, 232, 222, 255)
def strip(cells, gap=24):
    h = max(p.height for _, p in cells) + 22; w = sum(p.width for _, p in cells) + gap * (len(cells) + 1)
    im = Image.new('RGBA', (w, h), BG); d = ImageDraw.Draw(im); x = gap
    for lab, p in cells: im.paste(p, (x, h - p.height - 2), p); d.text((x, 2), lab, fill=(60, 40, 30, 255)); x += p.width + gap
    return im
row1 = strip([('ref (casa)', ref), ('casa-pedra', render('casa-pedra')), ('casa', render('casa'))])
props = ['barril', 'caixote', 'poco', 'cerca', 'arvore', 'pinheiro', 'arbusto']
row2 = strip([(n, im) for n in props if (im := render(n)) is not None])
S = Image.new('RGBA', (max(row1.width, row2.width), row1.height + row2.height), BG); S.paste(row1, (0, 0)); S.paste(row2, (0, row1.height))
S.save(out); print(out, S.size)
