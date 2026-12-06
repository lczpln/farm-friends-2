# Mature crops planted in an iso garden in front of casa-pedra, at game scale (zoom 1), to judge them beside the house.
import sys, subprocess, re, os, tempfile
from PIL import Image, ImageDraw
mlab, proj, out = sys.argv[1:4]
Z = 1; S = 4 * Z; tmp = tempfile.mkdtemp()
def render(piece, preset=None):
    path = os.path.join(tmp, f'{piece}-{preset}.png')
    cmd = ['node', mlab, 'piece', proj, piece, '--zoom', str(Z), '--out', path] + (['--preset', preset] if preset else [])
    r = subprocess.run(cmd, capture_output=True, text=True)
    m = re.search(r'pivot (-?\d+),(-?\d+)', r.stdout); im = Image.open(path).convert('RGBA')
    art = im.width / int(re.search(r'(\d+)x(\d+) art pixels', r.stdout).group(1))
    return im, (round(int(m.group(1)) * art), round(int(m.group(2)) * art))
crops = [('rabanete','Maduro'),('alface','Maduro'),('feijao','Maduro'),('couve','Maduro'),('melancia','Maduro'),('cenoura','Maduro'),
         ('amendoim','Maduro'),('girassol','Maduro'),('abobora','Maduro'),('batata','Maduro'),('morango','Maduro'),('batata-doce','Maduro'),
         ('mandioca','Madura'),('cana','Madura'),('cafe','Maduro'),('milho','Maduro'),('tomate','Maduro'),('girassol','Botão')]
W, H = 1400, 900; sheet = Image.new('RGBA', (W, H), (150, 164, 84, 255)); d = ImageDraw.Draw(sheet)
house, hp = render('casa-pedra'); sheet.paste(house, (360 - hp[0], 470 - hp[1]), house)
TW, TH = 32 * S, 16 * S; ox, oy = 800, 330
cells = []
for i, c in enumerate(crops):
    col, row = i % 6, i // 6
    cx = ox + (col - row) * TW // 2; cy = oy + (col + row) * TH // 2
    d.polygon([(cx, cy - TH // 2), (cx + TW // 2, cy), (cx, cy + TH // 2), (cx - TW // 2, cy)], fill=(104, 73, 54, 255), outline=(84, 56, 40, 255))
    cells.append((cy, cx, c))
for cy, cx, (p, pre) in sorted(cells):
    im, (px, py) = render(p, pre); sheet.paste(im, (cx - px, cy - py), im)
barril, bp = render('barril'); sheet.paste(barril, (560 - bp[0], 560 - bp[1]), barril)
sheet.save(out); print(out)
