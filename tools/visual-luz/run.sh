#!/usr/bin/env bash
# The soft-light experiment, end to end, on copies of art/ (the project's style is never changed here).
# usage: tools/visual-luz/run.sh [../asset-atelier] [out dir]   (asset-atelier needs op "patches", round 49)
# Writes <out>/atual.png (the engine today), b.png (+ ground patches and soft light), c.png/.gif (+ water shader model),
# d.png/.gif (+ cool shadow ramps measured from the reference: a style decision).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); root=$(cd "$here/../.." && pwd)
atelier=$(cd "${1:-$root/../asset-atelier}" && pwd); out=${2:-/tmp/visual-luz}; M="node $atelier/mlab.mjs"
mkdir -p "$out"; tmp=$(mktemp -d)
variant() { rm -rf "$tmp/$1"; cp -r "$root/art" "$tmp/$1"; rm -rf "$tmp/$1/_try"; cp "$here/chao-rio.json" "$tmp/$1/tilesets/"; }
render() { node "$here/cena-rio.mjs" "$atelier" "$tmp/$1" "$out/$2.png" --layers "$out/$2"; }

variant atual; render atual atual
variant luz
$M style "$tmp/luz" piece.shadeBands=6 piece.ambient=0.32 'piece.lighting={"simplify":4,"bounce":1,"rim":1}' \
  'piece.dither={"bands":1,"gradient":true,"pattern":"ordered","shadow":3}' >/dev/null
python3 - "$tmp/luz" <<'PY'
import json, sys
d = sys.argv[1]; p = f'{d}/materials/grama-chao.json'; m = json.load(open(p))
m['ops'][1:1] = [{"op": "patches", "colors": ["@palha"], "share": 0.22, "scale": 26, "ragged": 0.5, "lift": 0.05},
                 {"op": "patches", "colors": ["@folha"], "share": 0.14, "scale": 14, "ragged": 0.5, "lift": -0.05, "seed": 3}]
json.dump(m, open(p, 'w'), indent=1)
p = f'{d}/tilesets/chao-rio.json'; t = json.load(open(p)); t['period'] = 8; json.dump(t, open(p, 'w'), indent=1)
PY
render luz b
python3 "$here/agua-shader.py" "$out/b" "$out/c" --haze
cp -r "$tmp/luz" "$tmp/frio"
$M style "$tmp/frio" 'ramp.colors.folha={"shadowHue":190,"lightHue":115,"shadowChroma":0.7,"lightChroma":1.1}' \
  'ramp.colors.pinho={"shadowHue":215,"lightHue":150,"shadowChroma":0.6,"lightChroma":1}' \
  'ramp.colors.pedra={"shadowHue":300,"lightHue":75,"shadowChroma":0.7,"lightChroma":0.8}' \
  'ramp.colors.grama={"shadowHue":150,"lightHue":95,"shadowChroma":0.8,"lightChroma":1.1}' >/dev/null
render frio d0
python3 "$here/agua-shader.py" "$out/d0" "$out/d" --haze
python3 "$root/tools/bench-casa.py" "$atelier/mlab.mjs" "$tmp/frio" "$out/banco-frio.png" --zoom 1
echo "done: $out"
