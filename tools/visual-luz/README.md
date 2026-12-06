# Soft-light experiment (visual-luz)

An experiment, not game code: what asset-atelier and the game need to reach a richer, softer look (ground colour
patches, soft light, animated water) while keeping the casa-pedra style and one pixel density.

- `cena-rio.mjs <atelier> <art dir> <out.png> [--layers dir]`: the test scene (a river, stone banks, trees, grass),
  laid as the game lays a map (iso corner tiles, pieces sorted by foot, the game's shadow alpha), cropped to the phone
  column. Run it on a copy of `art/` with `chao-rio.json` in its `tilesets/`; never on `art/` itself.
- `chao-rio.json`: the test tileset (water, mud, grass).
- `agua.frag`: a water pass sketch in GLSL (flow, sky reflection, bank foam, glints; every colour a tone of @agua or
  @algodao), for wiring into Phaser later. Not used yet.

Results and the note: the project folder `visual-luz/`.
