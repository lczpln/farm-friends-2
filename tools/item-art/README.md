# Item art generators

Sources of the crop pieces (`art/pieces/<crop>.json`, PR "crops, fish, recipes and item icons") and the inventory
icons (`art/icons/*.json`) drawn for them. The JSON files are the art; these scripts only write them, so a small fix can
be made in the JSON by hand, but a redraw is easier here and keeps every file in one hand.

- `painter.py`: a tiny canvas. `stamp()` lays a shape with automatic light (lit top-left rim, dark bottom-right, contact
  shadow); `rows()` returns the drawing rows and their palette legend.
- `build.py <module>`: writes crop pieces from a module's `CROPS` (`lote1`..`lote4`), in milho.json's format (param
  "fase", presets, drawn parts with `"shade": 0.2`, outline outside, seed mound shared by every crop).
- `icons_build.py <module>`: writes 16 px icons from a module's `ICONS` (and `TOOLS`, whose tiers become linked
  variants that swap the metal). Icons use `"outline": {"place": "outside"}` (atelier round 46) and stay within 14 px.
- Look: `node iconview.mjs <asset-atelier dir> <art dir> out.png 'peixe-*' 6` renders icons on wood slots, or
  `python3 ../bench-horta.py <mlab.mjs> art out.png crop,crop --zoom 2`; `horta_casa.py <mlab.mjs> art out.png` plants
  the ripe stages in front of casa-pedra.

Run from this folder: `python3 build.py lote1 lote2 lote3 lote4` and
`python3 icons_build.py icones_colheita icones_semente icones_peixe icones_receita icones_extra`, then `mlab check art`.
