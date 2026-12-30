# Item art generators

Sources of the crop pieces (`art/pieces/<crop>.json`, PR "crops, fish, recipes and item icons") and the inventory
icons (`art/icons/*.json`) drawn for them. The JSON files are the art; these scripts only write them, so a small fix can
be made in the JSON by hand, but a redraw is easier here and keeps every file in one hand.

- `painter.ts`: a tiny canvas. `stamp()` lays a shape with automatic light (lit top-left rim, dark bottom-right, contact
  shadow); `rows()` returns the drawing rows and their palette legend.
- `build.ts fases`: writes the crop pieces from `fases.ts` (param "fase", presets, one drawn part per stage with
  `"shade": 0.2`, outline outside; `crop-piece.ts`). Stages are drawn in art px (density 2) with the icon kit:
  `fases-kit.ts` (soil mound, seed stage, sprout, stalk, `fan` of leaves by angle, `bush`, `trifoliate`, flowers),
  `fases-folhas.ts` (low leafy crops), `fases-ramas.ts` (vines along the soil), `fases-altas.ts` (tall crops).
  The crops up to Nível 66 (#324) are drawn by family, each other `fases-*.ts` with its own `CROPS` list, which
  `fases.ts` joins; `broad-leaf.ts` draws a big leaf from a profile (heart, lance, egg), `grass-kit.ts` tufts and reeds.
  `crop-accept.ts` holds the style measures the crops stray from on purpose.
  Keep each crop's stage count and labels: the game names frames `<crop>_<stage>`.
- A ripe root crop sits in the soil as the real plant does (Lucas 2026-12-27): what grows under the ground stays there,
  and `heaved-soil.ts` says "ready" with a raised, cracked mound under yellow, fallen leaves (potato, sweet potato,
  peanut): a layer of its own behind the plant (`buriedStage`), with no outline, so it reads as soil and not as a stone.
  Only what stands out of the soil in real life is seen: the carrot's shoulder, half the radish, the onion.
- `icons-build.ts <module>`: writes the 32 px icons (density 2) from a module's `ICONS` (and `TOOLS`, whose tiers
  become linked variants that swap the `ferro` metal). Icons use `"outline": {"place": "outside"}` (atelier round 46)
  and stay within 30 px. Modules: `icones-colheita` (crops, fruit; the families' own icons in
  `colheita-*.ts`), `icones-semente` (seed packets: the crop's own icon shrunk onto
  the label, or its picture in `rotulos.ts`, drawn at the label's size when the icon is too busy to shrink),
  `icones-peixe` (one fish builder, baits), `icones-receita` (every dish: its first ones, and
  those of `pratos-tigelas`, `pratos-mesa` and `pratos-forno`, served in the bowls, plates, tins and jars of `louca.ts`;
  `<dish>-na-mao` is the same dish with nothing beside it, held at half the size while it is eaten),
  `icones-extra` (goods, materials, tools), `icones-interface` (actions, menus, biomes),
  `reacoes` (the animated stickers of the reactions and their icons).
- `icon-kit.ts`: the shapes every icon is drawn with, one canvas px = one art px: `ball`/`tiltedBall` (lumps lit as
  domes), `tube` (roots, handles, stalks lit as cylinders), `leaf`, `box`, `polygonRows`, `emboss`, `castShadow`,
  `half` (a drawing at half size). The light (upper left) and the dithered tone bands live in `toneOf`.
- `arvores.ts`: writes the fruit trees of `arvores-frutas.ts` (`fruit-tree.ts`).
- Look: `node tools/item-art/iconview.mjs <asset-atelier dir> <art dir> out.png 'peixe-*' 6` renders icons on wood
  slots, or `pnpm exec tsx tools/bench-horta.ts <mlab.mjs> art out.png crop,crop --zoom 2`;
  `pnpm exec tsx tools/item-art/horta-casa.ts <mlab.mjs> art out.png` plants the ripe stages in front of casa-pedra
  (a 4th argument `crop,crop` picks them).

Run from the repository root: `pnpm exec tsx tools/item-art/build.ts fases`,
`pnpm exec tsx tools/item-art/icons-build.ts icones-colheita icones-semente icones-peixe icones-receita icones-extra icones-interface reacoes`
and `pnpm exec tsx tools/item-art/arvores.ts`, then `mlab check art`.
