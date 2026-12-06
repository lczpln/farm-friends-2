#!/usr/bin/env bash
# Double-density test (thread "Testar assets em resolução dobrada", 2026-12-06): builds a copy of art/ at twice the art
# pixels (960x540, tile 64x32 art px, icons 32 px) without touching art/ or the game.
# usage: tools/density-test/build-2x.sh <asset-atelier dir> <out dir>    (needs atelier's `redensity`, round 48)
set -euo pipefail
ATELIER=$1; OUT=$2; HERE=$(cd "$(dirname "$0")" && pwd); ART="$HERE/../../art"
node "$ATELIER/mlab.mjs" redensity "$ART" "$OUT" --by 2
cd "$HERE/../item-art"
# crops and icons drawn again by their generators on the finer grid, the extra pixels spent on light
export ITEM_ART_SCALE=2 ITEM_ART_DETAIL=1 ITEM_ART_PROJ="$OUT"
python3 build.py lote1 lote2 lote3 lote4 >/dev/null
python3 icons_build.py icones_colheita icones_semente icones_peixe icones_receita icones_extra >/dev/null
# fruit on the fruit trees from the generator at 2x (the kit sizes come from redensity)
TMP=$(mktemp -d); mkdir -p "$TMP/pieces"
ITEM_ART_PROJ="$TMP" python3 -c "import arvores_frutas as a; a.build()" >/dev/null
python3 - "$TMP" "$OUT" <<'PY'
import json, sys
tmp, out = sys.argv[1:]
for t in ['laranjeira', 'mangueira', 'jabuticabeira', 'parreira']:
    g = json.load(open(f'{tmp}/pieces/{t}.json')); d = json.load(open(f'{out}/pieces/{t}.json'))
    gp = {p['id']: p for p in g['addParts']}
    for p in d['addParts']:
        if p['id'] in gp and 'pixels' in p: p['pixels']['rows'] = gp[p['id']]['pixels']['rows']; p['pixels']['legend'] = gp[p['id']]['pixels']['legend']
    json.dump(d, open(f'{out}/pieces/{t}.json', 'w'), indent=1, ensure_ascii=False)
PY
# samples redrawn by hand at 2x: three icons and the house's stone, shingle and plank materials
ITEM_ART_SCALE=1 ITEM_ART_DETAIL=0 python3 icons_build.py amostras2x >/dev/null
python3 "$HERE/materiais2x.py" "$OUT" >/dev/null
echo "built $OUT: node $ATELIER/mlab.mjs check $OUT; compare with shots.mjs + pair.py"
