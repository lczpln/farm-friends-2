# Bench for crops: every growth stage of each crop on a plot tile, in a row per crop, at true relative size.
# usage: python3 bench-horta.py <mlab.mjs> <project dir> <out.png> <crop,crop,...> [--zoom 2] [--wet]
# Each stage stands with its pivot on the middle of an iso plot tile (32x16 art px), the way the game places it.
# The barrel (16x20 art px) heads the first row as a size reference beside the house's props.
import sys, subprocess, os, re, json, tempfile
from PIL import Image, ImageDraw, ImageFont

TILE_W, TILE_H = 32, 16
PLOT_DRY, PLOT_WET = (104, 73, 54, 255), (70, 48, 36, 255)
PLOT_RIM = (84, 56, 40, 255)
BG = (150, 164, 84, 255)
INK = (40, 24, 16, 255)
FONT_PATH = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'  # the default bitmap font has no accents (Feijão)
FONT = ImageFont.truetype(FONT_PATH, 11) if os.path.exists(FONT_PATH) else ImageFont.load_default()

args = sys.argv[1:]
zoom = 2
wet = '--wet' in args
if wet: args.remove('--wet')
if '--zoom' in args:
    i = args.index('--zoom'); zoom = int(args[i + 1]); del args[i:i + 2]
mlab, proj, out, crops = args[0], args[1], args[2], [c for c in args[3].split(',') if c]
tmp = tempfile.mkdtemp()
SCALE = 4 * zoom  # screen px per art px in the bench


def render(piece, preset=None):
    """Render a piece preset; returns (image, pivot in bench px)."""
    path = os.path.join(tmp, f'{piece}-{preset or "base"}.png')
    cmd = ['node', mlab, 'piece', proj, piece, '--zoom', str(zoom), '--out', path]
    if preset: cmd += ['--preset', preset]
    r = subprocess.run(cmd, capture_output=True, text=True)
    m = re.search(r'pivot (-?\d+),(-?\d+)', r.stdout)
    if r.returncode or not m or not os.path.exists(path):
        print('fail', piece, preset, r.stdout[-300:], r.stderr[-300:]); return None, None
    im = Image.open(path).convert('RGBA')
    art = im.width / int(re.search(r'(\d+)x(\d+) art pixels', r.stdout).group(1))
    return im, (round(int(m.group(1)) * art), round(int(m.group(2)) * art))


def plot(draw, cx, cy):
    hw, hh = TILE_W * SCALE // 2, TILE_H * SCALE // 2
    pts = [(cx, cy - hh), (cx + hw, cy), (cx, cy + hh), (cx - hw, cy)]
    draw.polygon(pts, fill=PLOT_WET if wet else PLOT_DRY, outline=PLOT_RIM)


rows = []
for crop in crops:
    data = json.load(open(os.path.join(proj, 'pieces', crop + '.json')))
    cells = [(name, *render(crop, name)) for name in data.get('presets', {})]
    if crop == crops[0]: cells = [('barril', *render('barril'))] + cells
    cells = [c for c in cells if c[1] is not None]
    up = max(p[1] for _, _, p in cells) + 18
    down = max(TILE_H * SCALE // 2, max(im.height - p[1] for _, im, p in cells)) + 6
    step = TILE_W * SCALE + 12
    im_row = Image.new('RGBA', (step * len(cells) + 12, up + down), BG)
    d = ImageDraw.Draw(im_row)
    for i, (name, im, (px, py)) in enumerate(cells):
        cx, cy = 6 + step * i + step // 2, up
        if name != 'barril': plot(d, cx, cy)
        im_row.paste(im, (int(cx - px), int(cy - py)), im)
        d.text((cx - step // 2 + 4, 2), f'{data["label"] if name != "barril" else ""} {name}', fill=INK, font=FONT)
    rows.append(im_row)

W = max(r.width for r in rows); H = sum(r.height for r in rows)
sheet = Image.new('RGBA', (W, H), BG); y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height
sheet.save(out); print(out, sheet.size)
