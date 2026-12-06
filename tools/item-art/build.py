"""Write crop pieces (art/pieces/<id>.json) from compact stage drawings, in the format of milho.json."""
import json, sys, os, importlib
from painter import blow

PROJ = os.environ.get('ITEM_ART_PROJ') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art')

# Shared legend entries: letters keep one meaning across every crop.
BASE = {
    'H': '@grama+2', 'L': '@grama+1', 'l': '@grama', 'g': '@grama-1',
    'm': '@folha+1', 'd': '@folha', 'D': '@folha-2',
    't': '@terra-arada+2', 'u': '@terra-arada-2',
}
MOUND = ['.ttutt.', 'uuuuuuu']


def check_rows(cid, sid, rows):
    w = len(rows[0])
    for i, r in enumerate(rows):
        if len(r) != w: raise SystemExit(f'{cid} {sid}: row {i} is {len(r)} wide, expected {w}: {r!r}')


def piece(cid, label, note, stages, shade=0.2):
    """stages: list of (key, label, rows, extra legend, opts)."""
    options, presets, parts = [], {}, []
    for i, st in enumerate(stages):
        key, slabel, rows, legend = st[:4]
        opts = st[4] if len(st) > 4 else {}
        if not opts.get('own'): rows = blow(rows)   # rows typed by hand (the seed mound): drawn at one drawing px each
        wmax = max(len(r) for r in rows); rows = [r.ljust(wmax, '.') for r in rows]
        check_rows(cid, key, rows)
        options.append([str(i), slabel]); presets[slabel] = {'fase': str(i)}
        used = set(''.join(rows)) - {'.'}
        leg = dict(legend) if opts.get('own') else {**BASE, **legend}
        leg = {k: v for k, v in leg.items() if k in used}
        missing = used - set(leg)
        if missing: raise SystemExit(f'{cid} {key}: no legend for {missing}')
        part = {'id': f'{cid}-{i}', 'if': f'$fase == {i}', 'relief': False}
        if opts.get('outline') is False: part['outline'] = False
        part['pixels'] = {'at': [0, 0, 0], 'shade': opts.get('shade', shade), 'legend': leg, 'rows': rows}
        parts.append(part)
    data = {
        'id': cid, 'label': label, 'note': note, 'footprint': False, 'outline': {'place': 'outside'},
        'groups': [{'id': 'fase', 'label': 'Fase', 'params': [
            {'id': 'fase', 'label': 'Fase', 'type': 'select', 'options': options, 'default': str(len(stages) - 1)}]}],
        'defaults': {}, 'presets': presets, 'parts': parts,
    }
    path = os.path.join(PROJ, 'pieces', cid + '.json')
    json.dump(data, open(path, 'w'), indent=1, ensure_ascii=False); open(path, 'a').write('\n')
    print('wrote', path)


def seed_stage():
    return ('semente', 'Semente', MOUND, {}, {'outline': False})


if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(__file__))
    for mod in sys.argv[1:]:
        m = importlib.import_module(mod)
        for c in m.CROPS: piece(*c)
