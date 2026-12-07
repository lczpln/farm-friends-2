# Item art generators

Sources of the crop pieces (`art/pieces/<crop>.json`, PR "crops, fish, recipes and item icons") and the inventory
icons (`art/icons/*.json`) drawn for them. The JSON files are the art; these scripts only write them, so a small fix can
be made in the JSON by hand, but a redraw is easier here and keeps every file in one hand.

- `painter.ts`: a tiny canvas. `stamp()` lays a shape with automatic light (lit top-left rim, dark bottom-right, contact
  shadow); `rows()` returns the drawing rows and their palette legend.
- `build.ts <module>`: writes crop pieces from a module's `CROPS` (`lote1`..`lote4`), in milho.json's format (param
  "fase", presets, drawn parts with `"shade": 0.2`, outline outside, seed mound shared by every crop; `crop-piece.ts`).
- `icons-build.ts <module>`: writes the 32 px icons (density 2) from a module's `ICONS` (and `TOOLS`, whose tiers
  become linked variants that swap the `ferro` metal). Icons use `"outline": {"place": "outside"}` (atelier round 46)
  and stay within 30 px. Modules: `icones-colheita` (crops, fruit), `icones-semente` (seed packets: the crop's own
  icon shrunk onto the label), `icones-peixe` (one fish builder, baits), `icones-receita` (bowls, pans, plates),
  `icones-extra` (goods, materials, tools), `icones-interface` (actions, menus, biomes).
- `icon-kit.ts`: the shapes every icon is drawn with, one canvas px = one art px: `ball`/`tiltedBall` (lumps lit as
  domes), `tube` (roots, handles, stalks lit as cylinders), `leaf`, `box`, `polygonRows`, `emboss`, `castShadow`,
  `half` (a drawing at half size). The light (upper left) and the dithered tone bands live in `toneOf`.
- `arvores.ts`: writes the fruit trees of `arvores-frutas.ts` (`fruit-tree.ts`).
- Look: `node tools/item-art/iconview.mjs <asset-atelier dir> <art dir> out.png 'peixe-*' 6` renders icons on wood
  slots, or `pnpm exec tsx tools/bench-horta.ts <mlab.mjs> art out.png crop,crop --zoom 2`;
  `pnpm exec tsx tools/item-art/horta-casa.ts <mlab.mjs> art out.png` plants the ripe stages in front of casa-pedra.

Run from the repository root: `pnpm exec tsx tools/item-art/build.ts lote1 lote2 lote3 lote4`,
`pnpm exec tsx tools/item-art/icons-build.ts icones-colheita icones-semente icones-peixe icones-receita icones-extra icones-interface`
and `pnpm exec tsx tools/item-art/arvores.ts`, then `mlab check art`.
