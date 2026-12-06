"""Write icon files (art/icons/<id>.json) from painter canvases."""
import json, os, sys, importlib
from painter import grid, center

PROJ = os.environ.get('ITEM_ART_PROJ') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art')


def write(iid, label, cv, note=None, variants=None):
    rows, legend = grid(center(cv))
    data = {'id': iid, 'label': label, 'outline': {'place': 'outside'}}
    xs = [x for r in rows for x, ch in enumerate(r) if ch != '.']; ys = [y for y, r in enumerate(rows) if r.strip('.')]
    w, h = max(xs) - min(xs) + 1, ys[-1] - ys[0] + 1
    if max(w, h) > cv.W - 2: print(f'  {iid}: drawing {w}x{h} art px, over {cv.W - 2}: the line will be cut at the cell')
    if note: data['note'] = note
    data.update({'size': cv.W, 'pixels': {'shade': False, 'legend': legend, 'rows': rows}})
    if variants: data['variants'] = variants
    path = os.path.join(PROJ, 'icons', iid + '.json')
    with open(path, 'w') as f:
        json.dump(data, f, indent=1, ensure_ascii=False); f.write('\n')
    return path


if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(__file__))
    for mod in sys.argv[1:]:
        m = importlib.import_module(mod)
        for iid, label, fn in m.ICONS: write(iid, label, fn())
        for iid, label, fn, tiers in getattr(m, 'TOOLS', []):
            variants = {k: {'label': f'{label} {suffix}', 'swap': swap} for k, (suffix, swap) in tiers.items() if swap}
            write(iid, label, fn(), note='Tool; the base is the iron tier, the other tiers are linked variants (swap of the metal).', variants=variants)
        print(mod, len(m.ICONS), 'icons')
