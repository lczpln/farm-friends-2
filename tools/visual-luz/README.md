# Soft-light experiment (visual-luz)

An experiment, not game code: what asset-atelier and the game need to reach a richer, softer look (ground colour
patches, soft light, animated water) while keeping the casa-pedra style and one pixel density.

- `run.sh [atelier] [out]`: builds every variant on copies of `art/` (the project's style is never changed) and renders
  them: the engine today, + ground `patches` and soft-light style keys, + the water pass, + cool shadow ramps.
- `cena-rio.mjs`: the test scene (a river, stone banks, trees, grass), laid as the game lays a map (iso corner tiles,
  pieces sorted by foot, the game's shadow alpha), cropped to the phone column; `--layers` writes the art-px layers.
- `chao-rio.json`: the test tileset (water, mud, grass), copied into each variant.
- `agua-shader.py`: a model of the water pass on those layers (every colour a tone of @agua or @algodao).
- `agua.frag`: the same math in GLSL, for wiring into Phaser later (not used yet).

Results and the note: the project folder `visual-luz/`.
