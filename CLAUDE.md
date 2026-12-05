# farm-friends-2: agent notes

A farm game in the pixel style of the `casa-pedra` house (art/pieces/casa-pedra.json, reference ref/casa.png):
isometric 2:1, 4 screen px per art px, tone-coloured outline, light from the upper left. Every asset must look like
it was drawn by the same artist as that house.

## The engine lives in its own repository

- Art is made with asset-atelier (`mlab`), used from https://github.com/lczpln/asset-atelier, never copied or
  vendored into this repository. Clone it beside this one (`git clone https://github.com/lczpln/asset-atelier
  ../asset-atelier`) or attach it to the session, then pull before starting work so you use its latest main.
- Read `../asset-atelier/SKILL.md` and its `docs/` before making art. `MLAB` = `node ../asset-atelier/mlab.mjs`.
- Engine changes (new keys, kit fixes, tests) go to the asset-atelier repository on a branch, with a check in its
  `test/`, never patched here. This repository only holds the game and its art project.

## The art project (art/)

- `art/projeto.json` is the locked style: palette, light, camera (iso), outline, pixel 4. Do not change the style to
  fit one asset; fit the asset to the style.
- Materials first: reuse the project's materials (tabuas, telha, pedra-base, aduelas, *-kit surfaces). Create a
  missing one before building the asset that needs it.
- Volume first: build assets as solids or kits so the iso camera, light and outline apply. Props beside a building
  are built about 1.3x true scale so details reach 2 art px (barrel 16x20, crate 16x14, well ring 36).
- Foliage beside buildings: kit tree `crownRound: 1` (bush `depth` about 1.6), `scaleDome` 2, no `facing`, and
  `"polish": {"holes": true}`. See art/pieces/arvore.json, pinheiro.json, arbusto.json for tuned values.
- After every asset change: `MLAB check art`, render the asset, and run `python3 tools/bench-casa.py
  ../asset-atelier/mlab.mjs art /tmp/banco.png --zoom 1` to judge it beside the house by eye (silhouette,
  readability, material, consistency with the set). Report concrete fixes, and engine ideas for asset-atelier.

## Working rules

- Never push to main without the owner's explicit ok; work on a branch. Commit messages in English.
- Reply to the owner in Portuguese, terse. Model-facing text (docs, prompts, this file) in English.
- Third-party references are for style only; the owner's own art may be followed closely.

## Code rules

- Componentize: small, focused modules and classes with one job each (scenes, entities, systems, UI widgets).
  Reuse a component instead of copying code; extract one when the same logic appears twice.
- Constants, not magic values: game rules, tuning numbers, sizes, timings, colours, keys and asset ids live in named
  constants (`packages/shared/src/constants/` for rules shared with the server, the client's `constants/` for
  rendering and feel). Never scatter literals through the code.
- Write for the next reader: clear names, short functions, explicit types, no clever tricks. A comment says why,
  not what. Prefer the simplest code that keeps the performance budget.
