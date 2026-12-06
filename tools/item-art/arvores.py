"""Write the fruit trees of the world (art/pieces/<tree>.json): the project's kit tree, sized by growth stage
("fase" presets set the kit's sizes), with flowers and fruit drawn over the crown (addParts, atelier round 47)."""
import json, os, random

PROJ = os.environ.get('ITEM_ART_PROJ') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art')

# The look of arvore.json (tuned beside the house), shared by every fruit tree.
LOOK = {"flare": 1.5, "roots": 2, "scale": 7, "scaleTall": 1.2, "scaleShape": "1", "scaleRim": 1, "scaleDark": 0.5,
        "scaleLight": 0.25, "scaleSun": 0.08, "scaleTop": 0.6, "scaleCast": 2, "scaleGrade": 0.6, "scaleGlint": 1,
        "barkFlat": 1, "taper": 0.8, "scaleDome": 2, "crownRound": 1}
STAGE_KEYS = ('crownW', 'crownH', 'trunkH', 'trunkW')


def scatter(w, h, n, seed, size=2, rim_only=False, low=0.0, gap=2, reach=0.8):
    """Dots spread over an ellipse w x h (art px): fruit or flowers on a crown, none touching. reach: how far out
    (squared share of the ellipse's radius) a dot may sit."""
    rnd = random.Random(seed); cells = [['.'] * w for _ in range(h)]; placed = []; tries = 0
    while len(placed) < n and tries < 4000:
        tries += 1
        x, y = rnd.randrange(1, w - size), rnd.randrange(1, h - size)
        dx, dy = (x + size / 2 - w / 2) / (w / 2), (y + size / 2 - h / 2) / (h / 2)
        r = dx * dx + dy * dy
        if r > reach or (rim_only and r < 0.35) or (y / h) < low: continue
        if any(abs(x - px) < size + gap and abs(y - py) < size + gap for px, py in placed): continue
        placed.append((x, y))
    return placed


def dots(w, h, placed, motif):
    """Rows of w x h with the motif (list of rows, '.' clear) stamped at each place."""
    cells = [['.'] * w for _ in range(h)]
    for x, y in placed:
        for j, row in enumerate(motif):
            for i, ch in enumerate(row):
                if ch != '.' and 0 <= y + j < h and 0 <= x + i < w: cells[y + j][x + i] = ch
    return [''.join(r) for r in cells]


def tree(tid, label, note, colors, stages, overlays):
    """stages: [(key, label, {crownW, crownH, trunkH, trunkW, ...})]; overlays: [(id, stage index list, pixels)]."""
    presets = {lab: {'fase': i, **vals} for i, (key, lab, vals) in enumerate(stages)}
    adult = stages[-1][2]
    add = []
    for oid, when, px in overlays:
        cond = ' || '.join(f'$fase == {i}' for i in when)
        add.append({"id": oid, "if": cond, "relief": False, "pixels": px})
    piece = {"id": tid, "label": label, "note": note, "kit": "tree", "colors": colors,
             "values": {**LOOK, **{k: adult[k] for k in STAGE_KEYS}},
             "addGroups": [{"id": "crescimento", "label": "Crescimento", "params": [
                 {"id": "fase", "label": "Fase", "type": "select", "default": len(stages) - 1,
                  "options": [[i, lab] for i, (key, lab, vals) in enumerate(stages)]}]}],
             "presets": presets, "addParts": add, "polish": {"holes": True}}
    with open(os.path.join(PROJ, 'pieces', tid + '.json'), 'w') as f: json.dump(piece, f, indent=1, ensure_ascii=False)
    print(tid, len(stages), 'stages')


def crown_at(v, lift=0):
    """Foot of a drawing laid over the crown's front: the crown's bottom, in front of it (screen px via $art)."""
    return [0, f"{v['trunkH'] + lift} * $art", 0]


def on_crown(v, rows, legend, lift=2, line=True):
    """A drawing laid on what the eye sees of the crown (round 24C), its bottom middle at the crown's foot."""
    return {"at": crown_at(v, lift), "on": {"part": "copa", "face": "view", "cell": 1, "line": line},
            "legend": legend, "rows": rows}


if __name__ == '__main__':
    import importlib, sys
    sys.path.insert(0, os.path.dirname(__file__))
    for mod in sys.argv[1:] or ['arvores_frutas']:
        importlib.import_module(mod).build()
