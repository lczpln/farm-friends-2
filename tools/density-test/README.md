# Double-density test (experiment, not the game's scale)

Lucas asked (2026-12-06) whether the assets lack detail because of the pixel density. This folder builds a copy of
`art/` at twice the art pixels (game 960x540, ground tile 64x32 art px, icons 32 px, the same size on the screen) and
lays it beside the current art. Nothing here changes `art/` or the game.

- `build-2x.sh <asset-atelier> <out>`: atelier's `mlab redensity` (round 48) + the item generators at
  `ITEM_ART_SCALE=2 ITEM_ART_DETAIL=1` + a few hand redraws (`../item-art/amostras2x.py`, `materiais2x.py`).
- `shots.mjs` renders assets at their screen size; `pair.py` lays "atual" over "2x".
- Results and the cost note: /mnt/project-files/densidade-2x/ (project files).
