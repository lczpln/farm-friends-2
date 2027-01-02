# farm-friends-2: agent notes

A farm game in the pixel style of the `casa-pedra` house (art/pieces/casa-pedra.json, reference ref/casa.png):
isometric 2:1, tone-coloured outline, light from the upper left, at art density 2 (below). Every asset must look like
it was drawn by the same artist as that house.

## The engine lives in its own repository

- Art is made with asset-atelier (`mlab`), used from https://github.com/lczpln/asset-atelier, never copied or
  vendored into this repository. Clone it beside this one (`git clone https://github.com/lczpln/asset-atelier
  ../asset-atelier`) or attach it to the session, then pull before starting work so you use its latest main.
- Read `../asset-atelier/SKILL.md` and its `docs/` before making art. `MLAB` = `node ../asset-atelier/mlab.mjs`.
- Engine changes (new keys, kit fixes, tests) go to the asset-atelier repository on a branch, with a check in its
  `test/`, never patched here. This repository only holds the game and its art project.

## Art density 2 (Lucas, 2026-12-06)

- The game and all its art are at density 2: interface 960x540, 2 screen px per art px, tile 64x32, icons 32 px
  (`art/projeto.json` settings.density 2). ALL new art is drawn at 2x. Older drawings (icons, crop stages, house
  details, faces, the pixel fonts) are blown up 2x2 until their redraw batch; `MLAB check art` lists them.
- Code: `ART_DENSITY` and `atDensity(px)` in `packages/shared/src/constants/world.ts`. Sizes designed at density 1
  (UI layout, bubbles, tap travel, shadow, tile size) are written `atDensity(n)` in one constant, never as a bare
  doubled number. Speeds and reaches in tiles need nothing. Tools read the density and screen px per art px from
  `art/projeto.json` (`tools/lib/paths.ts` ART_DENSITY, ART_PIXEL).
- Fonts are drawn at density 2: the 5x7 faces (`art/fonts/*.json`) at twice their size with atelier's `"smooth": true`
  (Lucas, option A), so `FONT_DRAWN_DENSITY` (client `constants/ui.ts`) is 2 and the game no longer blows them up.

## The art project (art/)

- `art/projeto.json` is the locked style: palette, light, camera (iso), outline, 2 screen px per art px at density 2. Do not change the style to
  fit one asset; fit the asset to the style.
- Materials first: reuse the project's materials (tabuas, telha, pedra-base, aduelas, *-kit surfaces). Create a
  missing one before building the asset that needs it.
- Volume first: build assets as solids or kits so the iso camera, light and outline apply. Props beside a building
  are built about 1.3x true scale so details reach 2 art px (at density 1: barrel 16x20, crate 16x14, well ring 36; double them at 2x).
- Foliage beside buildings: kit tree `crownRound: 1` (bush `depth` about 1.6), `scaleDome` 2, no `facing`, and
  `"polish": {"holes": true}`. See art/pieces/arvore.json, pinheiro.json, arbusto.json for tuned values.
- After every asset change: `MLAB check art`, render the asset, and run `pnpm exec tsx tools/bench-casa.ts
  ../asset-atelier/mlab.mjs art /tmp/banco.png --zoom 1` to judge it beside the house by eye (silhouette,
  readability, material, consistency with the set). Report concrete fixes, and engine ideas for asset-atelier.

## Audio (audio/)

- Sounds and music are code: chirp `.cx.js` files in `audio/` (entry `audio/jogo.cx.js`, shared timbres in
  `audio/kit.cx.js`), made with the `game-audio` skill (chirp, `~/.claude/skills/game-audio`, never vendored here).
  The sound map and mix targets are in `docs/audio/sound-map.md`; keep it in step when adding a sound.
- `pnpm audio:export` builds everything (needs ffmpeg) and writes `.ogg` + `.m4a` (sfx), `.m4a` only (music) and `manifest.json` to
  `apps/client/public/assets/audio/`; never hand-edit those files. Set levels with `norm` (target peak dBFS) per
  sound, music with `vol` + a limiter. To listen: `node ~/.claude/skills/game-audio/bin/chirp.js serve audio/jogo.cx.js`.
- Engine changes (new waves, flags) go to the chirp checkout on a branch with a test in its `test/`.

## Working rules

- The plan is docs/plan/roadmap.md; work one issue at a time and close it from the PR.
- Never push to main without the owner's explicit ok; work on a branch. Commit messages in English.
- Reply to the owner in Portuguese, terse. Model-facing text (docs, prompts, this file) in English.
- Every text a player reads (game, letters, notifications, wiki) must sound like a Brazilian saying it aloud, natural and flowing, never a
  clipped line that reads as written by an AI (Lucas 2026-12-30: "O dessa semana é tilápia", never "Agora é tilápia"). Read each line aloud
  with its neighbours before keeping it; when it does not fit its paper, find another natural sentence, never cut words out of it.
- Third-party references are for style only; the owner's own art may be followed closely.

## Code rules

- Componentize: small, focused modules and classes with one job each (scenes, entities, systems, UI widgets).
  Reuse a component instead of copying code; extract one when the same logic appears twice.
- Constants, not magic values: game rules, tuning numbers, sizes, timings, colours, keys and asset ids live in named
  constants (`packages/shared/src/constants/` for rules shared with the server, the client's `constants/` for
  rendering and feel). Never scatter literals through the code.
- Write for the next reader: clear names, short functions, explicit types, no clever tricks. A comment says why,
  not what. Prefer the simplest code that keeps the performance budget.
- Tools are TypeScript, never Python (Lucas, 2026-12-06): balance sims, art generators and benches live in `tools/`,
  run with `pnpm exec tsx tools/<path>.ts`, and their balance checks are Vitest tests (`tools/**/*.test.ts`). Shared
  helpers are in `tools/lib/` (PNG pictures, atelier rendering, Python-compatible random and rounding that keep the
  numbers in docs/design). Ask the owner before adding a new script, tool, language or dependency.

## The game (apps/, packages/, maps/)

- pnpm monorepo: `packages/shared` (pure TS rules, no Phaser: iso math, collision, movement, pathfinding, Tiled map
  loader, the versioned `PlayerDoc`; later items, energy, actions) and `apps/client` (Phaser 4 + Vite). `apps/server`
  (Node, Fastify, Better Auth Google-only, Drizzle/Postgres, in-memory GameStore flushed every 5 s) is M3 groundwork:
  docs/plan/database.md. One deploy: Fastify also serves the site at `/` and the game at `/jogar/`
  (`pnpm build:deploy`, `pnpm start`). Colyseus rooms come in M3.
- Commands: `pnpm dev` (client + the game server on an in-memory PGlite with dev login + the site on 5174 for the wiki in the game; the game is online only),
  `pnpm test` (Vitest), `pnpm e2e` (Playwright smoke, desktop + phone), `pnpm perf` (scripted
  perf walk), `pnpm lint` / `pnpm lint:fix`, `pnpm typecheck`, `pnpm check:maps`. CI runs all of them.
- Art reaches the game only through `pnpm art:export` (runs atelier's export, copies `export/phaser/` to
  `apps/client/public/assets/atelier/`). Never hand-edit those files. Exported files keep fixed names, so every file a
  loader queues gets its content hash in the url (`?v=<hash>`: `apps/client/vite/assetVersions.ts` hashes `public/` and
  `maps/` at build, `scenes/AssetVersionPlugin` rewrites each url): a cache can never mix an old atlas png with a new json.
- Export cache (Lucas 2026-12-16): atelier's `art/.cache/export` + `blobs` live on the orphan branch `art-cache`, never on
  main, no LFS. `pnpm art:export` restores it first (shallow fetch), so a fresh container draws only what changed. After an
  export of art that is on main, `pnpm art:export --publish-cache` force-pushes it as one commit: the union of the restored cache and this run, never pruned, and refused (`ArtCacheShrinkError`) if it holds >10% fewer jobs than the restored head (tools/lib/artCache.ts).
  Skip the restore with `--no-cache-restore`. Add to `.gitignore` nothing: `art/.cache/` stays ignored.
  One art export at a time (the coordinator hands out the slot). The publish is a force-with-lease on the head the restore
  fetched: if another agent published meanwhile it restores their cache and exports again, never overwriting it.
- Pieces are tile objects of atelier's Tiled pieces tileset (`maps/tilesets/atelier/pecas.tsj`, copied by
  `pnpm art:export`), embedded in each map: the tile names the atlas `frame` and carries the footprint that blocks
  the ground around the foot. The `collision` layer holds only extra blockers.
- Maps are Tiled iso `.tmj` in `maps/` (layers `ground`, `pieces`, `collision`, `spawns`, `zones`, `doors`; names in
  `packages/shared/src/maps/mapSchema.ts`). Scenes read the `GameMap` model from `loadTiledMap`, never raw Tiled.
- The farm map `maps/farm.tmj` is written by `pnpm map:farm` (tools/make-farm-map.ts) until it is edited by hand in
  Tiled; then stop regenerating it. One farm map per biome kind (`FARM_MAP_FILE` in shared `maps/mapIds.ts`): rio farms get
  `maps/farm-rio.tmj` with the stream (terrain `agua`, a `zones` zone `agua` per row = fishable water, collision
  over it). Campo uses `farm.tmj`, Serra uses `farm-serra.tmj`, and Mata uses `farm-mata.tmj`. The seat reply names
  the host map (`farmMap`), and the client loads all at boot. Append biome scenery after the common pieces and doors
  so Tiled ids remain stable. Fixed scenery is never harvestable. So it never reads as
  choppable, a farm draws it with its own art (`farmPieceArtFrame`: Mata trees with vines, Serra araucarias #641); the map keeps the original piece. `protectFarmScenery` keeps older layouts clear.
  Water meets grass only (`terrainsMeet`, atelier terrain `meets`), keeping the ground atlas within 4096 px. Paint the ground with the `chao` terrain brush (maps/tilesets/atelier/chao.tsj).
- Only what is in view is drawn (Lucas 2026-12-26), one standard for every map: `createPieceLayer` calls `world/drawInView`, which
  leaves out whatever is of the pieces atlas and lies more than `DRAW_MARGIN_PX` past the screen. It asks as the camera draws, so
  nothing comes in late in a drag, and a piece that moves, grows or falls registers nowhere. A new map gets it by `createPieceLayer`.
  The trail's `ViewCulling` also takes far things off the scene's lists, as it may hold thousands.
- Draw order between pieces (Lucas 2027-01-01): who stands in front is said by where the bases are, never by the middle of each alone,
  which cut a vase beside a fence run. A map piece gets its depth only from `world/StandingPieces` (`standPiece`; `layPiece` for a
  room's boards and walls), on every map and in the rooms; `standingOrder` (pure) works the order out only when a piece came, went, moved
  or showed. So a piece's depth may change at any time: what belongs to it follows by `hangOnPiece` or `keepOver`, or reads it each frame.
  Whoever walks among pieces asks `depthAmong` each frame, never `depthOfFoot`, and what else grows or stands on the ground beside them (a crop) joins by `standBase`.
- Ground: atelier's iso corner tileset `chao` (terrains terra, terra-arada, grama, and the mine's `pedra-mina` that meets no other terrain, #185; states molhada, secando; a tileset that grows shifts every embedded tileset after `chao`, so re-embed it in all maps and move the pieces' gids, never regenerate vila/mina). A plot shows
  `SOIL_WATER` dry, drying (secando: below `REWATER_BELOW_SHARE` of its water, when it may be watered again, #153) or
  wet (`soilWaterOf`; visitors get it as `PlotView.water`); with the can in hand every plot that takes water (shared
`takesWater`: tilled, not still wet) wears a light inside-edge outline that fades in and out over 150 ms
(`farm/WaterOutlines`, `WATER_OUTLINE`, #154); a neighbour plot never takes another's look; drying fades
  in over 250 ms (`world/GroundFade`, Lucas 2026-12-17), watering cuts at once. terra-arada has
  `bed: true` (each full cell a raised bed) and wet soil its own material (`terra-arada-molhada`). The truth is the
  terrain at cell corners (`Ground` in packages/shared/src/ground); the client lays each cell by its corners and its
  place in the 4x4 period block, never the tile Tiled saved. Three terrains never meet in a cell: keep two grass
  cells between a path and tilled soil. Tile ids are image places (row * columns + col), not atelier's `index`.
  Ground tiles overlap by `GROUND_SEAM_OVERLAP_PX` (`world/groundSeams`): tiles that only touch leave black dashes when the scale is not whole (zoomed out).
  The map is a block (Lucas 2026-12-11, "Barranco"): atelier `chao` "sides" exports `tiles/chao_lados` (an earth bank
  per terrain x face x place, period 12, plus a front corner); `world/GroundBanks` hangs one under every cell of the two
  front edges (`groundBankCells`, depth `groundBanks`), its terrain from `Ground.sideTerrain`.
- Wild things (weeds, trees, rocks) stand at the map's own spot unless the doc says otherwise: `WildState.at` (PlayerDoc v5, `null` = the map's spot, else the foot in tiles). Everything that reads where one stands goes through `placedSpot`/`placeOfWild` and `blockFarmGround` (shifts the footprint); the room state's `wilds` carries `stage`, `moved`, `u`, `v` to visitors.
- Wild regrowth (#147 rocks, #148 weeds, Lucas 2026-12-15): broken rocks and cut weeds never come back in place; new ones grow on free grass
  (`wilds/wildGrowth.ts`: every Brasília hour the farm's `tick` draws a Poisson count with the server's dice, hours away
  at once; free grass = `FreeGrass` over `growthGround`). A grown thing has no map piece: its `wilds` key is
  `GROWN_WILD_FIRST_ID`+ (`doc.wildGrowth.nextId`, PlayerDoc v6), stage = frame, footprint from a map piece of that frame
  (`grownPiece`); read any wild thing through `wildSpotOf`. A broken rock, the map's or a grown one, leaves gravel for a day
  (Lucas 2026-12-25; `PlayerDoc.rockMarks`, v38, `wilds/rockMarks.ts`; visitors get it as the room state's `rockMarks`): a picture only, the cell is free grass at once. The tick carries the farmers' feet; the client pops new ones
  (`WILD_APPEAR_FEEL`).
- Biome pace (#361, shared `constants/biomePace.ts` `BIOME_PACE`, read by `doc.farm.biome`): how fast wild things come back is the
  only thing that differs by biome: Serra gets more rocks, Campo more weeds, a stump left on a Mata farm is a tree again sooner;
  Rio keeps `COMMON_PACE` (its edge is fishing at home from day one). Caps, yields, planted seeds and the Morro
  (always `COMMON_PACE`'s stumps) are the same for everyone. A stump keeps the `regrowAt` it was stored with, so nothing migrates.
- Stumps and the tree seed (#149, owner 2026-12-16): a felled tree's stump is the same tree again 4 days later, a big one 6 (Lucas 2026-12-27; a day sooner on Mata, `stumpRegrowMs`), its sapling
  (`toco_muda`) showing for the last 2 (`STUMP_SAPLING_LAST_MS` in wilds/wildSheets.ts; the doc stores `toco`, `wildNow` derives the
  sapling). The map's own stumps (the garden corner's too, owner) count from `doc.createdAt` and grow `arvore_nova`. Felling gives no seed; pulling a stump gives `semente-arvore` (kind `treeSeed`) half
  the time. A frame change by growth pops on screen (`FarmWilds` hook `grew`).
- Planting a tree seed (#150, `wilds/treePlanting.ts`): on the owner's farm select `semente-arvore` in the Bolsa and press Plantar.
  This closes the sheet and puts it in the hand (`HeldTool.holdSeed`, `SoilPainter.hold`), and taps or drags mark grass cells like Plantar
  (`ACTION.plantTree`, the plantar cycle and seed throw, sound `muda_plantar`). `FARM_COMMAND.plantTree {u, v}` needs a
  `FreeGrass` cell (as growth reads it, but weeds, twigs and forage take only their own cell: a tree goes right beside
  them, never beside a rock) with room for the grown tree's footprint and no tree, stump or planted seed side by side
  (`TREE_PLANT_SPACING` 2 steps along the grid: corner to corner is fine, Lucas 2026-12-25); else `no-room-for-tree` (reddish mark
  300 ms, `ui_negado`, toast). Nor may it shut a part of the ground off (`closes-the-way`: `wilds/openWays` finds the cells that are the
  only way). One rule for the farm and the Morro, `wilds/treeRoom.ts` `TreeRoom`: never give one of them its own (Lucas). The seed is a grown-style wild
  thing (`nextId`, `at`) stored as `arvore-cova` with `regrowAt`; `plantedTreeNow` derives the sprout, sapling and tree by the steps of
  its kind (`TREE_SEED_GROWTH`), so every reader of a grown thing passes `now` (`grownSpot(s)`,
  `grownPieces`, `wildSpotOf`). A grown thing's frame change keeps its image (`FarmWilds.changeGrownFrame`).
- Cutting a fruit tree (Lucas 2026-12-28): the axe takes a planted one out by the root and gives its sapling back whole, never a stump; young ones
  (`_muda`, `_jovem`) at one blow with no wood, grown ones as the small tree. Never with ripe fruit on it (`fruitOnTree`). Picking is the
  same `cut` command, so felling says so with `fells`: a late "Catar" must never take a tree out. Its time grown is lost, so "Cortar" asks for a
  second tap (`FELL_FRUIT_TREE_BUBBLES`). Its sheets are in `WILD_SHEETS` by stage; the ripe frame has none.
- Tree names (Lucas 2026-12-27): players read the small tree as aroeira, the big ones as jequitibá and pinheiro, always with "árvore" near the first time, so
  nobody takes them for fruit trees; `arvore` stays only in ids.
- Big tree seed (Lucas 2026-12-27: big trees felled never came back): each tree's stump gives its own seed, with the same odds: `semente-arvore`
  (small), `semente-arvore-grande` (grows into `arvore`) or `semente-pinheiro` (the pine; same times, wood and price as the big one). Tree <-> seed: `treeSeedOf`, `TREE_SEED_GROWTH`. A pine's sapling is a little pine, planted or on its stump: ask `seedSaplingOf`, `stumpSaplingOf`, `isSeedSapling` and `isStumpSapling`, never one frame. A stump looks the same whatever it was: ask `treeOfStump` for its tree and
  `stumpSheetOf` for its sheet. Only a planted big tree is written down (`WildState.tree`, absent = the small one). A stump left alone
  beats planting by 2 days for both kinds (seeds 6 and 8 days, stumps 4 and 6), the same on the Morro. On the Morro birds sow the seed of the tree the map has there, so its big trees come back. Its Plantar
  shows a bubble for each kind held (`treeSeedOptions`); `FOREST_MSG.plant` carries `seedId`.
- One catalogue of items (Lucas 2026-12-30): everything a player can hold is in shared `items/catalogue.ts`, decorations too (`ITEM_KIND.decoration`).
  A name comes only from `itemName(id)`, never from a table of its own: the crystal lantern's letter crashed as decorations were
  apart. `farm/everyItem.test.ts` fails on an item with no name or icon; a new way to get items joins its `GIVEN`.
- Indoor decoration (#282, Lucas 2026-12-23): in the house, coop and barn (never the greenhouse) the owner may stand
  machines and the one-tile pieces of `INDOOR_DECORATIONS` (shared `decoration/catalogue.ts`; no tall trees or scarecrow).
  `roomPlaced` (`layout/interior.ts`) is what stands in a room; `FarmInterior` draws and lights it, and
  `FarmDecorations` animates and plays it (no wind indoors). A tap (`USE_DECORATION`) works on the farmer's own map.
- Gate decorations (Bonfim ribbons, Lucas 2026-12-28; the seasonal ones, 2026-12-29): they are tied to the farm's gate, one on each of its pieces, and go nowhere else (shared
  `isTiedToGate`, refusal `onlyOnGate`), so the game says where: Colocar takes the view to a free gate piece (`freeGateSpot`), the
  item, the toast and the wiki name the gate, and the "Arrumando" board stays off the owner's gate while they are in hand. They draw
  just in front of it, and a tap on them still offers the way out.
  Everything tied to the gate shows on the farm's gate on the trail too, for everyone (Lucas 2026-12-29): shared `gateDecorationsOf`, the room
  state's `gateDecorations` (by farm; `GateNews` keeps every open trail in step), client `trail/GateDecorations`. A new one joins `GATE_DECORATIONS` (`decoration/catalogue.ts`)
  and, if it moves or lights, gets a line in `GATE_LOOKS` (client `constants/gateDecorations.ts`): each step is a preset of its piece
  (`vento-1`.., `noite-0`.. with the lamps lit), so it keeps its own light; `farm/DecorationMotion` plays it on the farm and the trail.
  Each lit bulb needs its own pool in `PIECE_LIGHTS`, or the night darkens it. `farm/GateConfetti` greets who comes by the Carnaval mask.
  What stands on the gate's outer post (`GateLook.onPost`) has drawings of its own for the right side (`direita...`): ask `gateFrame`, never build the name.
  Its icon is drawn from the front, never the leaning piece shrunk, so the ten read as one set (critic).
- Rare gate decorations (Lucas 2026-12-29, shared `constants/rares.ts`, PlayerDoc v46): no shop has them (`Decoration.isRare`, so Tio's shop, his level-up
  badge and the wiki's catalogue leave them out: `isMadeByCedinho`). At most `RARE_MOST` of each, wherever they are: every way of getting one
  asks `mayHaveAnother`, which counts the Bolsa, the Baú, the gate, Danilo's box, what is on order and the mailbox. How each comes:
  - Fishing (sino, carranca): everything a landed fish brings besides itself is one line in `CATCH_PRIZES` (`fishing/catchPrizes.ts`), for
    any prize, never a rule of its own (Lucas: one system). The server's last roll of the cast draws it (`CastLine.prize`), it is lost
    with the fish, goes over the Bolsa's limit when the fish took the last slot, and shows after the fish (`FishingSpot.showPrize`).
  - Dona Cida (lampião): `FORGE_CRAFTS` (`village/forgeCraft.ts`), her Enfeites tab (`village/CidaCrafts`) at the anvil or on the board, `VILLAGE_MSG.forgeCraft`; it comes by mail.
  - Guilherme (ferradura): `HORSESHOE_SWAP`, the stable's action `swapHorseshoe`. It moves no horse, so the sheet stays open.
  - The nest: `decoration/nest.ts`, by the farm's `tick`. `SoilHour.wetDawn` marks each dawn after a rainy day, so an offline farm gets it too;
    only when the gate's right piece is free (its left post is the middle one).
- Calendar (Lucas 2026-12-29: one central system for what is seasonal): every date of the year lives in shared `calendar/gameCalendar.ts`
  (`SEASONS`, `IPE_BLOOM`, `FAIR_ROTATION`; Brasília days, a span may cross the new year). Shop, fair, wiki and what blooms ask it (`isSeasonOn`,
  `isWithin`, `fairTurn`) and write no date or month of their own; the wiki says the dates by `calendarWords.ts`. A new season is one line there. (The
  months each plant likes stay with its climate and fruit tables.)
- Decoration fence (Lucas 2026-12-28, réis only: no wood): `FENCE_ITEM` (a run one tile long and its gate) is a decoration that is
  LAID, never placed (client `isLaid`): it stands on the edge between two cells (`FenceRun {u, v, dir}`, `PlayerDoc.layout.fence`,
  shared `layout/fences.ts`), so runs share posts and straight, corner, T and cross join by themselves. Read it only
  through `layout/`. Commands `cercar {item, runs}` and `guardarCerca {runs}`; one rule for both sides, `layout/fenceRules.ts`: free edges
  only, and it never shuts ground off. Nothing is laid over a run that stands, a gate neither: it goes in the opening, which draws it (`gateEdge`; Lucas); gates always let
  people through and open by nearness, looks only (`farm/fence/FenceGates`). The stack stays in the hand: a drag draws the line
  (`fenceStroke`, pure), letting go lays it, two fingers cancel, the check puts it away. Laid with friends about: whoever stands on
  a run steps off. Trees, wild things and storms keep off it.
- What a blow leaves (Lucas 2026-12-25): the piece's image already shows what stands now, and `farm/WildEffects` plays what stood
  there as a copy. A copy takes the image's tint (a farm's biome tints its own plants, `farmBiome.ts`) or it changes colour at
  the blow, and a falling tree's shadow goes down with it (`world/TippingShadow`, from `GroundShadows.tipping`).
- One axe blow (Lucas 2026-12-25): `farm/TreeChop` is what every chop looks and sounds like, on the farm, for its visitors and on
  the Morro; never play a chop anywhere else. Chips burst at the blade (`entities/axeEdge`, the sheet's point `machado.fio`), the
  last blow is the strongest, a big tree lands with a thud and dust and leaves its logs along the trunk (`farm/logHops`), a too
  weak axe bounces back. Each tier above the weakest that cuts it saves a blow, never the last (`blowsLeft`, Lucas 2026-12-27). One's own blow shows at its hit frame, before the server's yes; only the numbers and the logs wait for it.
  The head stops in the bark from every side: he chops from the places `farm/trunkStands` works out from where the drawn axe bites
  (`machado.fio`, `TRUNK_BITE`, and `LOW_WOOD_BITE` for the top of a stump or a storm's trunk) and how wide the tree's own picture
  is there (`world/trunkSides`), never straight from the front or the back, where a hat or the trunk hides the axe
  (`CHOP_FACINGS`); with no such place free, from the ring round it. Between blows the axe stays in the cut
  (`CYCLE_DRAWING_ORDER`).
  Everyone near sees it too (next bullet).
  The falling copy keeps the window over the farmer (`OcclusionFade.falling`).
- Everyone sees what a player does (Lucas 2026-12-26: "tudo deve aparecer para todos", future maps too), through one path. The room
  calls `MapRoom.showDeed` for each action it takes; it tells everyone else in the same area (`FARM_MSG.deed`, shared `net/deeds.ts`),
  never what the doer got. On screen `RemoteFarmers.deeds` (`farm/OthersDeeds`) listens by itself on every map: the figure swings with
  their own tool (`FarmerState.tools`), and as it bites the deed's sound and chips play. A new action is a line in `DEED` and in
  `DEED_LOOK` (client `constants/deeds.ts`; the types refuse one without the other). A map calls `deeds.shows(action, ...)` only for
  what the action does to its own things, and those keep their old look until the tool lands (`deeds.holds`). Softer the further away
  (`audio/earshot`); only one's own blow shakes the camera. A friend's name keeps off their tool, and few blows are heard at once
  (`OTHERS_AT_WORK`). In the mine each player has their own rocks: a friend's last blow knocks the ore out of it with no burst, as
  one's own stays standing (critic).
  A deed is a blow on a wild thing, work on cells or something done at a thing (`WILD_DEED`, `CELL_DEED`, `THING_DEED`). On the farm the
  server's `farmDeeds.ts` reads it off the owner's command, and a new command fails to compile until it says what the others see or that
  there is nothing to see. `deeds.changes` adds to the plain look instead of replacing it, `begins` runs as they set about it. The deed
  is told as it lands, so the figure is shown that much later until its swing is over (`net/FigureTrack`). What takes a while (milking)
  is told from its start too (`FARM_MSG.setsAbout`, looks only). What visitors draw from the room's state waits for the tool through
  `HeldViews`. What passes between hands and a thing is `picksUp` / `putsIn`; how much it was is never told.
- Seed crate (#135, Lucas 2026-12-12): Tia Lurdinha's `caixote_sementes` by the farm gate is the farm's only seed shop, any
  hour (`FARM_COMMAND.buySeed`, only standing by it). Basic seeds (unlock <= Nível 5) unlimited; seeds of the day
  (`farming/seedCrate.ts`, `PlayerDoc.seedCrate`, v8): 3 of the ladder and 3 with a role (next bullet), drawn apart among
  those unlocked above 5 with the server's dice when the day is first settled (the farm `tick` or a buy), 20 each per day.
  The client's `farm/SeedCrate` has two tabs (Lucas 2026-12-27), 'Hoje' and 'Sempre tem', newest seed first; it opens on 'Hoje', on
  'Sempre tem' when all of today's are sold out, and has only 'Sempre tem' with none drawn. A new day's draw closes an open sheet with a toast.
- Crops with a role (#324, Lucas 2026-12-27, docs/design/crops-future.md): beside the ladder's 17 (`STEADY_CROPS`, `items/crops.ts`), which
  never change, stand fast, réis and XP crops (`CropSheet.role`, `items/roleCrops.ts`), each balanced against the ladder's newest seed of
  its Nível. They must not move the XP curve or the income: whatever measures "the newest seed" or "the last crop" asks
  the ladder (`newestSeedAt`, tools `LADDER_CROPS`), never `CROPS`. `CROPS` is every crop, by Nível, then the quicker first; at most
  three new ones a Nível. Players read three kinds, Equilibrada (steady and fast), Mais réis and Mais XP, one name and
  one colour each everywhere, shared `CROP_ROLE_LOOK` (Lucas 2026-12-28): the slip on the seed's receipt (`ui/bag/roleTag`)
  and on its wiki card. It is one simple choice, balance, réis or XP (Lucas 2026-12-29): the three take the same time (only the
  fast ones less, for about half of both), and a crop's numbers must earn its name with 0 to 3 stars, a harvest and in the same
  time (`crops.test.ts`): as it opens no other open seed gives more réis, or more XP, and the balanced one stands between the
  two. The Níveis stay spread: never move the three to one Nível (Lucas).
  The receipt says the same in the Bolsa, the crate and the stall (`SEED_RECEIPT`): how long the crop grows beside the slip;
  behind the "i" what a harvest gives (`harvestWords`, the Bolsa's own rows too), what the seed asks for and, last, what
  its kind is good for (`SEED_FACT_TEXT.note`), in the wiki's words (`CROP_ROLE_GUIDE`).
- Bolsa limit and Baú (#410, PlayerDoc v21). The Bolsa holds `INVENTORY.bagSlots` stacks of up to `stackMax`. Every
  source checks `fitsInBag` before its work. On `bagFull` the touched thing and the Bolsa button shake, and "Bolsa
  cheia" appears with the bag icon. The Baú (`bau`, `FARM_PIECE.chest`, right of the house door) holds `doc.chest`.
  Standing by it, `guardarNoBau` and `pegarDoBau` take `{index, qty?}` in source stack order. An explicit quantity
  moves in full or leaves both sides unchanged. Omitting it moves as much of the stack as fits. `guardarIguais`
  stores matching items and stars as far as they fit (`inventory/chest.ts`). `farm/FarmChest` opens Bolsa and Baú
  tabs with four rows, Guardar and Retirar actions, and Guardar iguais as a small round icon key on the Bolsa
  tab (`BagView.quick`), there only while something matches. The lid uses `bau_aberto`
  while open and plays `bau_abrir` and `bau_fechar`.
- Bigger Baú (#409, Lucas 2026-12-25, PlayerDoc v37 `chestLevel`): `CHEST_STEPS` (Nível, slots, réis, one DAY each); read the
  slots with `chestSlotsOf(doc)`, never `INVENTORY.chestSlots`. Bought at once, réis only, by a second bubble on the chest on the
  map (`FARM_COMMAND.aumentarBau`, client `farm/ChestGrowth`), never inside the sheet: its footer is for items only (Lucas).
  More slots than a page use the shops' own paging on top (`BagView.slots`): never a new way to page.
- Mine floors (#180): one map per band of five floors (`maps/mina-1..6.tmj`, `pnpm map:mine`, shared
  `mineMapFileOfFloor`, zones `rochas`/`escada`), played by `scenes/MineScene`. No day and night underground
  (Lucas 2026-12-17): a fixed light per floor (`mineLightOfFloor`), torches (`tocha`) always lit, a little daylight on
  floor 1 only. Dev builds: `?debug&mina=<floor>`.
- Mine rocks (#181): every mine day each floor draws 10 rocks in its `rochas` zones (shared `drawMineRocks`, seeded by
  day and floor, ore by `oreOdds`, size by chance; hits by ore, size and pickaxe, `hitsToBreak`; Lucas 2026-12-26); client `mine/MineRocks` + `mine/MineMining`
  (farm WildWork, blows as `mine-hit`, ore hop + "+N cobre"). Every ore sells (`ORE_SELL_PRICE`: more per energy than plain
  stone, kept under the newest seed's, `orePrice.test.ts`), every bar too (`BAR_SELL_PRICE`: its ore + Dona Cida's fee + at most a tenth; Lucas 2026-12-27: at
  Danilo's and the gate's stall; not at Tia Lurdinha's), and so do the gems of floors 16-30 (`GEM_SELL_PRICE`, topaz only for selling; diamonds also forge the diamond tools and amethysts the crystal lantern of the gate, a band alone at most a third of a casual day, Lucas 2026-12-26). A pickaxe too weak for
  the ore (#182, shared `pickaxeForOre`: silver bronze Nível 10, gold and amethyst prata Nível 22, topaz and diamond ouro Nível 41) spends nothing: the pickaxe bounces back
  (`WEAK_PICKAXE_FEEL`, `Player.bounceBack`), the rock jolts, and the feedback event `toolMissing` shows a `ui/kit/PaperNote`
  'Precisa de cobre|prata|ouro' (as the trees, Lucas 2026-12-18) with the pickaxe's icon over the rock, shrinking away.
- Mine wall crystals (Lucas 2026-12-26, shared `mine/crystals.ts`, client `mine/MineCrystals`, floors 16-30): a tap rings one at the finger, from anywhere, with a
  note of its own (`CRYSTAL_NOTES`, pentatonic from left to right) and a glint on its points; no bubbles, nothing gained. `MINE_MSG.ring` only
  tells the others, as the deed `ringCrystal` (`isFromAfar`: their body has no part in it). New crystals go in `crystalOf`.
- Mine, A Lavra (#179, docs/design/mine.md): `MineRoom` per floor copy (`POST /api/rooms/mine`, seated only when the doc
  is on map `mina`), the first shared room that takes commands (`mine-hit {seq, rockId}`, farm-style seq, `refused` with
  the doc). Rocks are the same for everyone, blows and ore each player's own: `PlayerDoc.mine` (v7) keeps the mine day
  (05:00 Brasília) and their hits per rock, so never keep breakable state in the room. Ores: items `minerio-*`, kind `ore`.
- Mine passage rock (#183, `mine/passage.ts`): the one rock shared by everyone on a floor, drawn daily in the `escada`
  zones; its blows live in the world doc `mina` (`MineDoc`, every copy of the floor), 1 energy each, and
  `PASSAGE_ROCK.hits` open the stair for the floor until 05:00. `mine-descend` at the open stair moves the doc to the
  next floor (`PlayerDoc.mine.floor`, which the seat route reads). Client `mine/MinePassage` + `mine/PassageBar`.
- Mine entrance and cart (#184, shared `mine/mineEntrance.ts`, PlayerDoc v27): the mouth `mina-boca` stands in a
  clearing of the Morro past its bridge (Lucas 2026-12-26, before in Vila do Sino; `maps/morro.tmj` is edited by hand: door `para-mina` -> spawn `da-vila` of
  floor 1, coming up lands on `da-mina` before it, and the way out's bubble wears the forest's tree, `FOREST_PIN.icon`, and `village/ForestPin` points at it from the screen's edge. Only floor 1 has a way out, Lucas 2026-12-27: from below one rides the cart, which every floor has and `mine/CartPin` points at; `withoutWayOut` closes the ledge of the band's map there). A tree players planted where a new map stands moves to the nearest free grass (`ForestHill.makeWayForTheMap`), and the hill's 200 trees keep their ids. It stays boarded (`mina-boca_fechada`; travel refused `mine-boarded`, client
  `forest/MineMouth`: its bubble greyed with a padlock, never saying when it opens, Lucas 2026-12-26; a tap gets the soft no, jolt, toast that points to the mailbox while the letter waits) until the player reads
  Dona Cida's mine letter: `readLetter` sets `PlayerDoc.mineOpenedAt`. The farm `tick` queues that letter once at
  `MINE_OPEN_LEVEL` (`queueMineLetter`; Lucas 2026-12-18, the rest of the unlock letters is #290), and the mailbox trim
  never drops it unread. The cart `mina-cacamba` (floors `MINE_CART_STOPS`) offers the stops up to `doc.mine.deepest`
  (`reachFloor` on every arrival); `MINE_MSG.cart {to}` beside it rides there (spawn `da-cacamba`). Its bubbles
  are walk and one cart bubble (no text under it), which turns into a list of rows, one per stop (`ActionBubbles.morph`); a
  tap outside folds the list back into the bubble (`fold`, #649, Lucas 2026-12-23). Client
  `mine/MineCart`: rolls out 400 ms ease-in, the floor loads, rolls in 400 ms ease-out and the farmer hops out.
  A stair or cart ride restarts `MineScene` itself: only the room on screen may restart it when it drops.
- Chapel donation box (#174, Lucas 2026-12-14 economy): piece `caixa-doacao` (`VILLAGE_PIECE.donationBox`) before the chapel door in Vila do Sino, any hour, only standing by it (`isNearPiece`). `VILLAGE_MSG.donate {amount}` takes one of `DONATION_AMOUNTS` (100, 1.000, 10.000) into `PlayerDoc.donated` (v13, the Livro de Ouro reads it, #175) and the server-wide world doc `vila` (`VillageDoc.donated`, `villageDocOf`, registered with `upgradeVillageDoc` in gameServer); every village copy shows the total in its state `donated`. `villageGoalProgress` fills `VILLAGE_GOALS` in order (capela 25k, torre +50k, coreto +100k; the buildings switch in #176). Client: `village/DonationBox` (flow, coins into the slot, the box rattles) + `village/DonationPaper` (CutPaper with the goal bar and the amount buttons). Golden Book (#175): `GOLDEN_BOOK` tiers of the player's own total (`goldenTierStart`/`goldenTierOf`), one line per player in `VillageDoc.goldenBook` (v2) written by the donate command (`DonatedReply.goldenTier`), read with `VILLAGE_MSG.readGoldenBook` (`readGoldenBook`: first lines + the reader's place); client `village/GoldenBookPaper`, opened from the paper's Livro plank (`ui/kit/PlankButton`).
- Tia Lurdinha (Lucas 2026-12-24, shared `village/lurdinhaLines.ts`): Tio Cedinho's wife and Patricia's mother; good food, vitamins, minerals and herbs answer everything, never spells. She is a `Storyteller` (`village/storyteller.ts`, Tio Cedinho too): the tale once, in order, then the chat in turns (`nextInTurn`, also Ana's; markers in `story.seen`), and a line for the moment (`villagerMoments`: frost on the player's farm, rain, low energy, early, noon, closing) at most once a day each. She says nothing while buying or selling (Lucas). The three sleep in `casa-cedinho`; the venda only closes (spawn `npc-lurdinha-loja` holds its "Fechado" plank, no snoring there).
- Tio Cedinho (Lucas 2026-12-24, shared `village/cedinhoLines.ts`): chucro, hardworking, loves looking after the sítio, coffee, and the craft beer he brews himself, only after the work is done. Says uai, sô, ocê, `{sobrinho}`. Asking him about the weather never moves his tale. A new line fits one page of the speech box (about 70 characters).
- Wilso, the clinic's doctor (#880, Lucas 2026-12-28, shared `brejo/wilsoLines.ts`): Chinese medicine and acupuncture are what he loves
  and jokes about; he never promises a cure, and no anime references (Lucas). A `Storyteller` like the others; a line fits three rows of the
  speech box. His session (`brejo/acupuncture.ts`, balance in docs/design/acupuntura.md): once a Brasília day, at any hour, 20 energy (50 for the same price from Nível 15 on, as the kitchen
  gives so much more: `acupunctureEnergy`, Lucas 2027-01-01) for 25 % of what it earns with the newest seed (about a common dish's price for the same energy, Lucas 2026-12-29), so it is worth the same at every Nível; never a fixed price nor a reputation discount. `BREJO_MSG.acupuncture`
  beside the stretcher settles price, energy and the day at once (`PlayerDoc.acupunctureDay`), and the scene only shows it
  (client `world/brejo/AcupunctureShow`: the view comes to 2x by `WorldWalker.closeUp` and goes back in the dark, `stepBack`). The others in
  the room see the needles, never the dark (`WatchedSession`). Numbers and places in `constants/clinic.ts`.
- One base for every NPC (Lucas 2026-12-31: "toda movimentação, fala e etc já vir do mesmo lugar"), on every map; `npcs/everyNpc.test.ts` (client)
  and `rooms/everyNpc.test.ts` (server) fail on one wired by hand. Who they are (name, look, pace) is a line in shared `npcs/npcs.ts` `NPCS`, their
  voice one in client `constants/npcs.ts` `NPC_VOICES`, their lines one in `NPC_LINES` (`nextNpcLine` picks the next). `NpcBody` (shared) walks, stops for
  people and looks at them, whether a room runs it (`NpcActor`, `DaniloVisit`) or the player's own screen does (`Wilso`, `Builder`, Tio leaving
  the village). Client `npcs/NpcFigure` draws them: name on paper (`showName` has the one rule of when it shows, fed by the map's `npcNames()`), taps, players' names kept off them; `follow` for a room's,
  `put` for one's own. They speak by the map's one `speech` (`NpcSpeech`, made by `MapScene`): `say`, or `sayInTurn` to wait for who speaks. Only the
  tour and Ana's lesson open a box of their own (`openNpcBox`), as it steps aside. A new NPC's class says only what is special about them.
- NPCs look at people (Lucas 2026-12-29), one rule for every NPC, in `NpcBody` by `NpcAttention`: at whoever talks to or trades with them for as
  long as the talk holds, else at the nearest player within `NPC_NOTICE_TILES`, else their own way. Never a fixed facing; only who is at work (Tio
  hammering, Danilo at a box, Wilso with a patient) looks at the work.
- Words with a sound (Lucas 2026-12-29): a word in an NPC's line can be heard as a sound instead of the babble (Guilherme's "Iiirrrí!" is the
  horses' neigh, "Atchim!" is Patricia's sneeze). A new one is a line in `SPEECH_SOUNDS` (client `constants/audio.ts`: the word, the sound, how long it is heard, a gain that keeps it
  as loud as the babble, measured in LUFS); every speech box does the rest, and the word is typed for as long as it sounds. The village
  loads these sounds: a map where somebody else says one must load it too.
- Village order board (#194): the village's own `mural` (`orderBoardOf`: the `mural` that is not the forge's board, #171) in Vila do Sino, any hour, deliveries only standing by it. `PlayerDoc.orders` (v17: `day`, `list` of `{npc, itemId, qty, pay, done}`) is drawn with the server's dice on the first `VILLAGE_MSG.readOrders` of the board day (turns at 05:00 Brasília, `ORDERS.dayStartHour`, `settleOrders`): 3 a day (Lucas 2026-12-29), drawn among six villagers, each only for what the player can get now (`wantsOf`; who has nothing to ask is passed over): Tia Lurdinha (any crop), Dona Cida (pedra, lenha, half the time an ore the player can dig, `oreWanted`, never bars; Lucas 2026-12-27), Tio Cedinho (lenha, feijão, milho), Ana (fish of the farm's own spot, milho, tabôa), Guilherme (capim and fodder), Wilso (herbs and roots, a Mata farm's cogumelo, aguapé; `ORDER_CROPS`), the finds of the Brejo only for who picked them there before, never one item twice, items the player can get now (unlocked seeds, fish their rod and spot reach), all orders together at most `ORDERS.dayIncomeShare` of the Nível's casual day income (`dayIncomeAt`, `CASUAL_INCOME_PER_DAY` in shared `constants/economy.ts`, also read by tools/crops), caps per kind (`maxHarvests` x a harvest, `maxFish`, `maxMaterials`), pay = `payFactor` x base price, fixed (shared `village/orders.ts`). Orders for wood, stone, ore or fish (`earnsExtra`) also give one rare seed (`VillageOrder.extra`, one of the ladder's seeds of the day, `rareSeedCrops`, never one with a role, none before Nível 7; #196, no extra réis), flown into the Bolsa after the coins. Every delivery gives `orderXp` (2 % of what the Nível asks, Lucas 2026-12-26), shown on the stub and flown to the medal; a new Nível plays its show over the board. `VILLAGE_MSG.deliverOrder {index}` takes the items fewest stars first and pays (`OrdersReply.delivered` with a line from `ORDER_LINES`, or `ORDER_NOTES` while the NPC sleeps).
  On screen (Lucas 2026-12-24: what is asked and what is paid never mix): `village/OrderPaper`, a wood board under the HUD with the world dimmed, one `village/OrderTicket` per order. Light paper = the ask (head and name, item, bar, held/asked, Entregar or "Faltam 2" with no plank), golden stub past a perforation (`village/OrderStub`) = the pay. `village/OrderBoard` is the flow and `village/deliveryBeats` the timing: items land, Feito stamp and the board's jolt, the stub tears off, coins -> réis, seed -> Bolsa, the stub falls, the NPC's thanks typed on the ticket itself (no speech box). So a new line in `ORDER_LINES`/`ORDER_NOTES` fits two rows and a new item's name the ticket (`ticketText.test.ts`). At rest nothing on it bounces or shines (Lucas). The foot (`village/OrderFoot`) counts down, "Reseta em", a clock, `waitWords`: any wait until something comes back is said this way, as in the theft notice (Lucas). At 05:00 an open board asks for the new day.
- Dona Cida's forge (#170, `village/forge.ts`). Players read tool tier 1 as "cobre", like its ore and bar, Ana's rod too (Lucas
  2026-12-26); `bronze` stays only as an id (items, saves, art): never show it. Her Ferramentas bubble opens `village/CidaForge` on Forja.
  Each `FORGE_TOOLS` slot shows its next tier, with available/required bars (or diamonds) and réis in the receipt. A shortage
  appears in brick red. Forjar sends `VILLAGE_MSG.forgeUpgrade {tool}` by day beside her anvil (`isAtPost('cida')`).
  `upgradeTool` uses shared `FORGE_UPGRADES` for levels and costs: each tier asks réis and one `material` (bars, or 5 diamonds
  for the diamante tier, Lucas 2026-12-27). The new watering can comes full. The payment
  flies to Dona Cida, she hammers three beats and the tool lands in the Bolsa. `ICON_OF_ITEM` maps the linked
  bar variants (`barra-cobre|prata|ouro`, kind `bar`, unsellable) in `iconFrame`.
  The `mural` at her door (`forgeBoardOf`, `FORGE_BOARD_TARGET`) opens Encomenda at any hour (#171, v16).
  Encomendar sends `VILLAGE_MSG.forgeOrder`. `orderTool` checks `isNearForgeBoard` and charges now for one
  open order per tool. It comes in the mailbox (next bullet); the old tool works until then.
  Both routes include Fundir (#173, `village/CidaSmelt`, v18 `forge.smelts` and `smelted`). Choose the bar
  count, initially the maximum made from that ore (`SMELT.oresPerBar`, `BAR_OF_ORE`). `VILLAGE_MSG.forgeSmelt`
  carries `{ore, bars, at: anvil|board}`. The room checks the location and schedule and takes the ore and Dona Cida's
  fee per bar at once (`SMELT_FEE`, `smeltPrice`, Lucas 2026-12-26: small, so she never works for free).
  The bars come in the mailbox. Ores have their own icons (#188).
- Orders come by mail (Lucas 2026-12-27, shared `mail/parcels.ts`): all that is ordered from an NPC and comes later (Ana's rods and
  baits, Dona Cida's tools, bars and crafts) is in the farm's mailbox at 05:00 Brasília, as the village opens (`parcelDay`), in one envelope
  per NPC and day; Danilo's midnight round brings only the NPCs' news. The farm `tick` runs `deliverParcels`; a new kind of order is one more
  queue there, never a way of its own. `claimOrder` takes one thing or all: what the Bolsa has no room for waits in the envelope
  for as long as it takes; a `Parcel` with `tier` is a forged tool, which takes no slot and counts as ordered until taken
  (`openForgeOrder`). Works, animals and what a shop hands over at once are not orders.
- Crop theft between friends (#191, `social/theft.ts`, PlayerDoc v14): a visitor's 'Pegar' on a ripe plot that can spare a unit (`canSpare`: not robbed this ripening, more than `THEFT.units` left) sends `FARM_MSG.steal`; the room's `FarmThefts` (apps/server rooms/farmThefts.ts) fills a `THEFT.takeMs` bar, broken by a step (`THEFT.stillTiles`), leaving or the owner's `catch-thief`; when full the owner's doc runs the server command `robbed` (crop `stolen`, `steal.lostToday`, and `steal.robbed` lines for Danilo's note while the owner is away) and the thief's doc gets the unit at the stars the owner would have rolled (`receiveStolen`, `steal.takenToday`). Caps per Brasília day (#651): `THEFT.perThiefDay` 9 in all, `perThiefFarmDay` 3 on one farm (`steal.takenFrom`), and per victim `victimDayLimit` = a quarter (`victimShare`, rounded down) of `theftCapacity` (garden and estufa cells, hens, milk animals, planted fruit trees; a new stealable source joins that sum and `TheftSource`). The small thief disc under the energy bar (`ui/hud/TheftTag`, Lucas 2026-12-23) counts on a pip what was taken today: from the player's farm at home, by the player on the friend's farm they visit, and away from every farm it is news from home (`FarmHud.updateTheftNews`: hidden until somebody robs the farm, then it pops in; the room resends the away owner's doc). A red padlock means the visitor can take nothing more there, a green one that the own farm can lose nothing more (`theftLimit`); a tap opens `ui/theft/TheftPanel` with the limits; before travelling they show on the friend's line (`Friend.steal`, `theftOutlook`); newcomers protected until `steal.protectedUntil`. Room state `robbable` and `PlotState.spare` gate the bubble. Several may be told in a row (Lucas 2026-12-25): every 'Pegar' and 'Ordenhar' of a visitor is an errand in their queue (`farm/TheftErrands`; see Chores below) and waits for the bar before it. One more than may still be taken there today (`theftOutlookOn`, the one under way counted) is refused at the tap; a refusal that holds for everything there (`holdsForAll`: a limit, a full Bolsa) or being caught empties the queue; the X on the one under way breaks its bar by a step back (`stepBackFrom`). Client: `farm/FarmThefts` (+ `TheftBar`, paper bar in the world) shows `FARM_MSG.theft` to everyone; Danilo's note lists thefts (`readThefts`) inside one of his letters (Lucas 2026-12-26, shared `village/theftLetters.ts`, approved word for word), drawn as it opens: half the time a themed one that is true of these thefts (`fits`), else a general one. What he saw is kept with each theft (`TheftNote.scenes`: night, the sky by `skyScenes`, the dog). A new letter must pass `theftLetterText.test.ts`.
  The same note tells who helped (#359, Lucas 2026-12-29): `LuckLedger.whileAway` (PlayerDoc v48, one line per friend), letters in
  `village/goodLetters.ts` (help alone, or thefts and help on one paper, thefts first), approved word for word too. Each row's verb stands on a tag of its own
  colour, "levou" red and "ajudou" green (`DANILO_NOTE_LOOK.verbTag`), and is never dropped: a long name goes in small capitals.
- Good luck powder between friends (#359, Lucas 2026-12-29, PlayerDoc v47 `luck`; shared `social/luck.ts`, `constants/luck.ts`): free, 3 a day by each friend on
  each farm, 15 a day on a farm, only on a plant still GROWING and once until it is harvested (`CropState.lucky`), which then gives `minStars` at
  least, to its owner or a thief (`rollRipeQuality`). The friend gets +3 of good name for the day's first one and nothing else, no XP (Lucas).
  `FARM_MSG.throwLuck` -> the owner's doc takes the server command `blessed`; the others see the deed `wishLuck`. Client `farm/LuckErrands`
  (a chore of the queue, asked as the powder leaves the hands), `farm/LuckGlints` on lucky plants, `farm/PowderThrow`
  (everybody's powder in the air: a low fan of fine grains, `powderFlight` has the pure paths; it shines over the night, so what passes behind the thrower is hidden, never sorted). The counts under the energy bar are one component, `ui/hud/CountTag` (disc +
  panel, `constants/countDisc.ts`), side by side in `FarmHud.placeDiscs`: thief, clover (visits only), last meal. A new count is one more of them.
  Fruit trees too (Lucas 2027-01-01): `{tree}` takes all the ripe fruit as one theft and the tree stays, growing the next as if its owner had picked
  (`robTree`, `ripeFruitTree` and `takeFruit` are also the owner's own picking); client `farm/treeLoot`, by the tree's reach, not the plot's.
  Whoever picks it, the crown jerks and drops green leaves by one hook (`FarmWilds` `fruitPicked`), on every screen.
- Friends limit (Lucas 2026-12-23): `PLAYER_GROUP_MAX` (30, shared `constants/social.ts`) is both the most players in one copy of a
  shared map and the most friends; check with `friendsAreFull`. `FriendService` refuses a request or an accept while either list is
  full (`FRIEND_REFUSAL.listFull`, `theirListFull` with the other's name), counting accepted friends only; a waiting request stays.
  `FRIEND_ROUTES.unfriend` ends a friendship, quietly. Every page of the menu, the friends sheet too, is one size: the menu's own frame and paper (`CARPENTRY_SCENE`, Lucas 2026-12-24); a list takes the rest of the paper (`friendsListHeight`, `ui/menu/listRows`) and shows whole lines only. What ends something wears the red plate (`ui/kit/RedButton`: Sair da conta, Desfazer). Every friend's head comes from `walkingHead` (`ui/headPortrait`), the gate plaque's.
- Reputation (#646, Lucas 2026-12-23, PlayerDoc v35, shared `social/reputation.ts` + `constants/reputation.ts`): one bar -100 Malandro to +100 Gente Boa. Always read it with `reputationOf(doc, now)`, never `doc.reputation`: the nightly drift is worked out from `reputationDay` on read, no timer. Only the server adds points (`addReputation`, `creditGift`): gift +1 per friend per day, Morro tree planted +2, felled -1, its stump pulled -1 more whoever felled it (Lucas 2026-12-27; the sign counts trees only), build help +2, village order +2, theft -3 charged when the thief leaves (`finishTheftVisit`, `steal.visit.thefts`; a recovered one is not). Perks are linear: `shopPriceFor` on every shop good (never the forge, recipes, repairs, buildings or garden), rounded once on the whole purchase (Lucas 2026-12-26: pass it the quantity, never multiply the price of one), `orderPayFor`, `theftMsOf` (the notice carries `takeMs`), `stallRatioOf` (a sale's bonus is rounded once on the whole sale too, `stallQuote`: Lucas 2026-12-27). A shop quotes through the client's `ui/bag/perkPrice` (`buyDeal`, `saleDeal`), which hangs `perkTag` only when the price really changed (a purchase and a sale read alike: quantity x everyone's price, then the full total struck with the one that counts beside it: Lucas; the letters are never squeezed, `ui/bag/receiptFit` drops the word "Total" by the item's largest trade). The score shows only in the player's own Profile (`ui/menu/ReputationBar`). A tap on it opens the menu page 'Reputação' (#685, Lucas 2026-12-24: little on screen at once): `ui/menu/ReputationPage` shows one side at a time under two tabs, opening on the player's, its list of actions scrolling like the menu's other lists (`ui/kit/RowScroll`: by whole rows, only when they don't fit), with `reputationDetails` reading every number from the rules (now on the player's side, "até" the most elsewhere). A new way to gain or lose points is a row there; its words are whole phrases, said as the wiki says them (Lucas); the nightly drift and the thefts that don't count are told only in the wiki.
- Trail (#337, Lucas 2026-12-18: the farm gate leads to a north-south corridor, Vila do Sino a turn inside it; 4 PRs: rules, server route, corridor map, biome sign). Shared `trail/`: biomes north to south and the oldest farm first in each, by `createdAt` (`sortByTrailOrder`; Lucas 2026-12-23: a gate never moves between other neighbours, so never sort by latitude), biome from the point (`trailBiomeOf`), `BiomeSignGate`. One trail for everyone (#671, Lucas 2026-12-23): `GET TRAIL_ROUTE` (server `social/TrailService`) answers `TrailReply`: every farm's gate, each as it is to the asker (`own`, `friend`, `neighbour`); no block or closed-visits setting exists yet, so every farm counts as open (`PlayerDoc.trail`, v25, is unused since). The corridor map is built at run time from every `TrailFarm` (Lucas 2026-12-18; never a Tiled file): shared `buildTrailMap` (`trail/trailMap.ts`, `planTrail`, sizes in `TRAIL_LAYOUT`) writes a Tiled map with the shared `TiledMapBuilder` (`maps/`, also behind `tools/lib/tiledMapWriter.ts`), so server and client build the same map. Corridor along u, north first, one stretch per biome (`bioma` zones), gates on the -v side in a fence line, the village road on the +v side, first in its biome's stretch. Doors: every farm's gate is `portao:<farm>` (`gateDoorOf`): home for its owner; for a friend the server answers `TravelReply.visit`, the walker stays on the trail at spawn `de:<farm>`; anyone else is refused (`TravelReply.notFriend`) and the client offers only a friend request there (Lucas); and `vila`. Server: `TrailRoom` (shared, up to `PLAYER_GROUP_MAX`, voice on; `seatOnTrail` picks the room where the farmer stands, else the newest one that has the player's gate, else opens one with every farm). A farm made while a trail is open (`GameStore.onPlayerAdded`) has its gate raised live on a lot reserved at the south end of its biome's stretch (`TRAIL_LAYOUT.reservedLots`, `TrailFarm.lot`, `freeLotOf`, `TRAIL_MSG.gate`; client `trail/GateRaising`, `GATE_RAISING`), so nothing else ever moves, and the next trail has it between the same neighbours, as the newest of its biome; with no lot left its owner opens another. A leaving farmer's place is kept as `Location.byGate` (nearest gate + offset), as gates shift between trails. A trail of many farms is long: `world/ViewCulling` lists only what is near the view, and `GroundShadows`/`Atmosphere` cover only the ground round it (`world/viewWindow`). Seat `POST TRAIL_ROOM_JOIN_PATH` (`TrailSeatReply`: seat + gates), map id `trilha`. The farm's `porteira` and the village's `porteira` lead to the trail (spawns `da-fazenda`, `da-vila`); a run-time map has no spawn points on the server, so travel writes `Location.spawn` and `TrailRoom` places the walker by it on arrival. A visitor's Voltar goes out to the trail in front of the friend's gate (`de:<farm>`), never straight home. Client: `scenes/TrailScene` builds the same map from the seat's gates with the cached `chao`/`pecas` tilesets (`TRAIL_TILESETS`), only the player's own gate wears the FAZENDA sign (Lucas 2026-12-18); `trail/GateTags` gives each neighbour's gate a living name tag (`trail/GateTag` moves it, `GATE_TAG`; a tap on it is a tap on its gate, `trail/GateOpening` glides the view there first when the gate or its bubbles don't fit, Lucas 2026-12-25), a wooden plaque (#639, Lucas 2026-12-22, `trail/GatePlaque`, scenes `hud-porteira*` cut to the names by `CutPaper`): the farm's name on dark planks, the owner's on a light plate clipped under them that slides along the plank to point at the gate's mailbox, the farm's biome sprig behind the top right corner, and a medallion on the left end with a friend's own head (`TrailGate.look`, friends only, `trail/gateHead`), any other neighbour's "?" (a letter from the request until the answer, on the bubble too, Lucas 2026-12-25; the farm's own sprig, moved in from the corner, while the player's list of friends is full, `PLAYER_GROUP_MAX`: nobody is suggested then, and the gate offers only walking; `TrailGateWatch.badgeOf`, Lucas 2026-12-23) or a closed gate's padlock (grey wood); a friend playing now (`TrailGate.online`, read from `PlayerNotices` at the seat) has a green dot with a breathing ring. It springs up within `showTiles` 7 of the farmer (#520; gates stand 6 apart) or wherever the camera is on its gate, the farmer near or not (`gateSight.ts`, `GATE_TAG.sight`, Lucas 2026-12-23), and folds when neither holds, bobs by whole pixels (only fades with reduced motion), the one nearest the middle of the view stands higher and takes its place first (a neighbour's never pushes it off the screen, and what would push it under the HUD, as its stall, it stands beside: `trail/tagPlace`), held whole inside the screen, never over another tag, the farmer or the pins on the edge, keeps its size on the screen at any camera zoom (below `oneAtATimeBelowZoom` only the nearest shows); the fence fills each stretch between gates post to post (`addFence`), `trail/HomePin` (the farmer pin's `ui/EdgePin` with a house) points at the own gate while it is off the screen and a tap glides the view there, `trail/VillagePin` does the same with the village's bell tower (icon `vila`) for the end of its road (Lucas 2026-12-26: a tap on a road's pin shows where one goes through, never the sign beside it; `WorldWalker.lookAtRoadEnd`), door bubbles: own gate and road `travel`, a friend's gate `visit` (Visitar), any other `befriend` (Adicionar, the Amigos menu's request); the loading hen stays between farm, trail and village (Lucas). A neighbour who is no friend never visits (Lucas). Biome sign (part 4): walking into another `bioma` stretch (`trailBiomeAt`, `BiomeSignGate`) drops a wooden plank on cords from under the HUD (`trail/BiomeSign`, screen scene `hud-placa-bioma`, corner icons `placa-<biome>`, motion `BIOME_SIGN`/`biomeSignPose`, fade only for reduced motion) with the biome's name and its sky (`weatherLine`: `WEATHER_WORDS` + temperature); the arrival stretch shows none. The sky comes from `TrailRoom`'s `TrailSkyFeed` (`TRAIL_MSG.skies`, one reading per biome at `trailSkyPoint`, hourly; `HourlySkyFeed` is shared with the farm's `SkyFeed`), read by `trail/TrailSkies`; it sounds `BIOME_SIGN_SOUND` as it drops and rises.
- Weather on the trail (Lucas 2026-12-24: the whole weather, changing with the stretch one walks through). Each `bioma`
  stretch has its own sky (`TRAIL_MSG.skies`, told again after a reconnect). Between two stretches everything follows the
  way walked, never the clock: `trail/skyCrossing` (pure, numbers in `TRAIL_SKY`) turns clouds, wind, fog and frost evenly
  over `crossingTiles` round the border, holds rain and storms back (`rainAfter`) and lets the darker side's shade come
  ahead of its rain (`shade`; critic: no step in the light, no rain on ground in full sun), never past the middle of a
  short stretch. `trail/TrailWeather` owns it: one `TrailSky` over the farmer (the clock's icon, `WeatherSounds`) and one
  over the middle of the view (the looks), `TrailRain` (how hard it rains on each tile, so the next stretch's rain is seen
  falling ahead) and `TrailGround` (puddles and rime by patches of the lane, each under its own sky). A storm ahead is
  heard from `thunderTiles` away, nearer at every step (`stormAwayAt`); no strike falls nearer than the storm is. The
  shared `world/Weather` draws every map through the same seams: `DrawnSky` (`SkyWatch` where one sky covers the map) and,
  where a view holds places under several skies, `RainByPlace` and `GroundWeather`. `?tempo=` puts its sky on every stretch.
- Leaving and coming back (Lucas 2026-12-23): one rule for every map and building, future ones too, in
  `apps/server/src/rooms/MapRoom.ts`, which every room extends. The game always opens where the farmer stood (the nearest
  free ground when something stands there now; outside the door of a building that is shut). Whenever a player leaves
  without a door, by closing the game or losing the connection, their farmer stands there for `SEAT_HOLD_SECONDS` (30,
  the one time for everything), and a thief can still be caught then. One farmer per player: a new seat in any room ends
  the others (`PlayerNotices.endSeats`, close code `FARM_CLOSE.replaced`). The place is `doc.location`, or for a visitor
  `steal.visit` (open from coming in until the farm's gate; `area` is the building its `x`, `y` are in). A new room only
  says `arrivalOf`, `collisionOf` and `entranceOf`; a new `MapId` must join the table of the tests 'leaving the game and
  coming back' (`farmRoom.test.ts`), which fails until it follows the rule. On screen a dropped map goes on where it
  was, but the village comes in again (`watchMapRoom` `comesInAgain`): its shops wait for answers that may be lost. A
  correction from the server ends the walk and drops what waited for it (`WorldWalker.putBack`).
- Rio da estrada (#275, shared `river/`): every farm map has the farm's half of the bridge at its top, back-right edge
  (`addBridgeHead`, appended last; piece `ponte_ruina`, zone `ponte` over the deck, door `para-rio`), cut flush by the
  edge; the river map has the other half, `ponte_chegada`, coming in from below over an arm of the river along that
  edge (Lucas 2026-12-23: everyone meets up there, water under the bridge there, none on the farm). The deck is blocked until the `ponte` repair (`isRiverOpen`, travel refused
  `bridge-broken` in `doorRefusal`), and mended all of the bridge offers the trip (`BubbleOffer.bridgeTarget`). Both
  halves draw under everyone (`BRIDGE_PIECES`); walkers rise with the deck's arch (`world/bridgeDeck`, sizes of
  art/models/ponte.py). The door
  leads to `maps/rio-estrada.tmj` (written by `pnpm map:farm` via `tools/lib/riverMap.ts`), one public `RiverRoom` per
  copy (up to `PLAYER_GROUP_MAX`, seat `RIVER_ROOM_JOIN_PATH`, open all hours, no NPCs): only visitor commands
  (`cast`/`reel`) on the player's own doc at spot `estrada` (`FarmContext.spot`, read first by `fishingSpotOf`),
  under one sky for everyone, the world's at `RIVER_POINT` (a stream cell level with the village, Lucas 2026-12-24): its
  rain brings the bite sooner and is drawn and heard there as in the village. Client `scenes/RiverScene` + `net/RiverSession` (the Brejo and the clinic, `scenes/TideScene`, are maps of their own). Dev:
  `?consertos=ponte:1` (`startAs.repairs`). The Morro crosses its stream on another, whole bridge: `ponte_inteira`
  (art/models/ponte-inteira.py, in `FLAT_PIECES`), never the farm's `ponte_restaurada`.
- Others fishing (Lucas 2026-12-26), on every map with fishing water: a line out lies in `FarmerState.cast` (shared `CastView`: float, cast and
  bite times, hooked), so whoever arrives sees it too; the server's `CastLines` writes it, a step clears it, and `FARM_MSG.lineEnd` tells
  the fish and its size (none = got away). `FARM_MSG.hooked` is looks only, believed around the bite; the `reel` still decides. Client
  `fishing/OthersFishing` (cast, hold and haul with their own rod, `OthersCatch` for the fish); the ring and bar are only for who plays.
  A line's drawing is `fishing/FishingLine`, one's own and others'. A new map with fishing needs both, and its figures the fishing cycles.
- Ana's weekly championship (#930, Lucas 2026-12-30): rules in shared `fishing/championship.ts`, one world doc (`campeonato-pesca`) that only the server's
  `social/FishingChampionship` writes. Every Monday 0h Brasília it ends the week and draws a fish among all that bite today (`CHAMPIONSHIP_FISH`); it waits
  for the first bridge mended on the server. A landed fish counts by itself, on every map: a new place to fish calls `countCatch` as the others do. Ties all
  win; a week may have no winner. The prize is one decoration, `CHAMPIONSHIP_TROPHY`, sold only to Danilo (Selling decorations), never given, one per win and no most, only in the winner's
  letter; never a number or words on it (Lucas). Ana's bubble for it wears no caption and opens `village/ChampionshipSheet` (Lucas).
  A fish's size is said with one decimal everywhere (`cmWords`: 14,7 cm; a whole one shows none, 15 cm): never format a size by hand.
- The rod between casts (Lucas 2026-12-30: one system wherever one fishes, "centralizada, para não ser esquecida"): `fishing/RodInHand`. It
  stays in hand after a fish, a tap on the water casts again with no bubbles, one elsewhere puts it away; a rod taken from the Bolsa goes to
  the hand. A new map can't leave it out: `FishingSpot` asks for a rod and drives it, `listenForFishingTaps` is the only way for taps to reach
  either, and `everyFishingMap.test.ts` fails on a map that wires taps or the Bolsa (`equipAtWater`) its own way.
- Rod and bait (Lucas 2026-12-27): changed from the Bolsa on every map, one's own or not; never lock them to a place. Where a
  `FarmSession` plays (any farm, the river) it is the command `equipFishingGear`; elsewhere `MapRoom` answers
  `FARM_MSG.equipFishingGear` and the scene gives its Bolsa `fishing/GearSwitch`.
- Horses (#888, Lucas 2026-12-29, PlayerDoc v45 `horses`; shared `horses/`, numbers in `constants/horses.ts`): bought once from Guilherme, already
  named, one out at a time: ridden (`out.at` null) or waiting where the player got off. `canHorseEnter` is the ONE rule of where a horse goes
  (never the mine, a building, a friend's farm), read by riding and by the whistle: a new `MapId` must say so in `HORSE_ENTERS`. Every
  room gets it all from `MapRoom` (`HORSE_MSG`, `openHorses`, `rooms/RoomHorses`; `ParkedHorses` keeps every copy of a map in step): getting off
  finds the horse a place off gardens and other horses (`horseSpots.ts`), and a door it may not pass leaves it outside by itself. What is
  done on foot (`isDoneOnFoot`: field, tools, fishing) is refused with `on-horse`; the client gets off before it asks (`SceneHorses.onFoot`,
  `offSaddle`), never with a message. Within a map a horse treads only the ground it may wait on (`horseGround`, the scene's `ground`): where feet go further
  (the river's stepping stones) the rider gets off by themselves and their walk goes on, with nothing to add on a new map but that ground. Speed is always `moveSpeedOn(riding)`, on the client and in the server's `StepBudget`. Dev: `?cavalo=ponei`.
  Client `horses/`: every map a horse may enter makes a `SceneHorses`. Horses are characters with 8 directions; a rider sits by the points `sela` and
  `assento`, and what passes in front of them is the cycles `<cycle>-frente` (atelier can't split one drawing in two depths).
  Everybody sees a waiting horse, its owner playing or not, and whose it is (`HorseView.owner`): `HorseNames` shows one's own and the nearest of the
  others', none of theirs beside a villager, any on a tap (critic: names piled up hid the stable). A horse called or bought comes running
  (`HorsePlace.came`, `runs.ts`), seen once by who is there; brought out it stops level with its rider on the screen (`broughtHorseSpot`).
  A waiting horse goes back to the stable by itself once its owner has not come in for `HORSE_GOES_HOME_DAYS` (Lucas: `goesHomeAlone`, looked
  at every minute by `ParkedHorses.sendHome`). Hooves never sound louder than the farmer's own steps, however fast the horse (Lucas, `HOOF_SOUND`).
- Guilherme's stable (`village/GuilhermeStable`, `STABLE_MSG`, lines in `village/guilhermeLines.ts`): Vila do Sino, the corner past the bandstand (keep it
  uncrowded, Lucas). The sheet closes on whatever moves a horse, so it is seen. The whistle `apito` is blown from the Bolsa (`BagWhistle`), which
  closes at once; where no horse comes its plank wears the padlock and says why; like the bamboo rod it is never sold nor given.
- Visiting a friend's farm (#405): a visitor only fishes (and steals, #191), and eats what they carry. `FarmRoom` runs a visitor's `cast`/`reel`/`equipFishingGear`/`comerFornada`
  (shared `isVisitorCommand`) on their own doc with the farm's water (`FarmState.waterBiome` -> `fishingSpotOf`; spots
  open by the visitor's Nível); every other command from a visitor is refused. Client: `VisitorFarmSession` plays its
  own doc through `net/PredictedPlay` (shared with the owner's session) on a ground of its own; clearing bubbles show
  locked (`BUBBLE_LOCKED`, lighter paper, padlock `LOCK_BADGE` drawn in code), a tap shakes and swings the padlock, a soft denied and "Só o dono mexe aqui" once per visit (`WILD_TEXT.ownerOnly`, the one line for every locked bubble, Lucas 2027-01-01).
- Players' names (#692, Lucas 2026-12-25 "nome desvia, ou some se não cabe"; client `names/`): every other player's name is a small dark chip (`placa` capitals; lime with `nome` letters while they speak, a crossed microphone while muted) that never covers a face, another name, a villager's paper tag, a gate's plaque or a theft bar. `nameLayout` (pure) finds the places of who STANDS: over the head, risen on a straight string or under the feet, always with its beak or string on its owner's line, never where it would read as somebody else's; with no such place the name goes. Order: tapped, speaking, then the names already on show, then the nearest: a name on show in a clear place never goes for somebody nearer, only for who is tapped or speaks, or when somebody passes or stops there (critic). Tapped or speaking always shows. `NameMotion` (pure) moves them in time: who walks has their name right over the head or none, never moves a standing name (it fades while they pass behind and waits until they are well past), and names keep their place unless a move is well worth it. A tap on a person shows their name for `NAME_TIMES.tappedShows` and still opens the bubbles. Numbers in `constants/nameTags.ts` (art px on the screen: names keep their size with the camera away). A map with players calls `remote.updateNames()` once a frame after everybody stands where they are drawn; what names must keep off implements `NameNeighbour` and is given to `remote.keepNamesOff`. Letters missing from `art/fonts/placa.json` or `nome.json` would vanish from names (`namePlate.test.ts`).
- Notifications (Lucas 2026-12-27, Web Push with VAPID): one service for every event. A new one is a line in `PUSH_EVENT` and
  `PUSH_SHEETS` (shared `push/pushEvents.ts`: words, icon in `public/pwa/`, how long it keeps, how long the same news stays quiet)
  and a call to `push.tell(playerId, event, about)` (server `push/PushService`), which leaves out who is playing. First event: the
  guard dog's bark as a theft starts, only for a farm with the dog (`hasGuardDog`). Devices are the table `push_devices`, never the
  PlayerDoc; `isPushEndpoint` lists the only hosts the server may send to. No `VAPID_*` keys, no notifications and no question.
  Client `push/PushAlerts`: the title asks (`askAboutAlerts`) at every opening until yes or no, then the switch in Configurações;
  permission is asked straight from the tap. One switch turns every event on or off, never one of them alone (Lucas 2026-12-27).
  An iPhone only gets them from the Home Screen, so its browser shows how.
- Mail on the phone (Lucas 2026-12-27, event `mail`): told as it comes, at any hour, with no quiet hours (Lucas): the NPCs' news at 00:00
  Brasília and orders at 05:00 (`mail/mailRound.ts`), a friend's gift at once.
  One notification says all that waits unseen (`mailWords`), so a newer one takes the older one's place; no reminders. A gift's
  never says what is inside (Lucas), nor the mine letter's that the mine is open: reading it opens it. A farm with nobody on it
  stands still, so shared `mail/waitingMail.ts` works out its mail on a copy (`bringMail`, the tick's own rule) and server
  `push/MailPush` looks every minute. News that comes with the clock is one more `AwayCheck` (`push/awayChecks`), with its words
  given to `push.tell`. Letters say the same on paper and phone: `mail/letterNews.ts`. Faces `public/pwa/<npc>-192.png` are the game's
  baked heads, cut at the shoulders, at 7x; an iPhone shows the game's icon whatever is sent, so the title names who wrote.
- Harvests on the phone (Lucas 2026-12-27, event `harvest`; it is there to stop thefts): told the moment something a friend could take
  is ready, at any hour and to every Nível. `HARVEST_ALERT` (shared `push/awayHarvest.ts`) has the pace: nothing in the first 5 min
  away, 30 min between two, none after 3 with the game not opened; what is ready within 10 min goes along. `awayHarvests` works out
  crops, eggs, milk and ripe fruit on a copy, by the tick's own rules (`farming/settleField`), with the weather rows the server's
  `push/HarvestPush` loads; a new thing that can be stolen joins it. What nobody can steal (press, monjolo, nursery...) never rings, it is
  one line in the words (`push/harvestWords.ts`, no gender needed: "Hora de colher ...").
- Dishes on the phone (Lucas 2026-12-30, event `cooking`): the oven and the stove ring by themselves, at any hour, with none of the harvests'
  pauses: one notice for each place, as the last dish of its queue is ready, so two an absence at most. Each dish rings once and is never a
  line of the harvests' notification (Lucas: no push twice); two ready within 10 min of each other share one. Server `push/CookingPush`, words
  `push/cookingWords.ts` (no gender needed: "Moqueca no ponto!", "3 pratos do fogão"). A new place to cook joins `awayDishes`.
- Tio Cedinho's jobs on the phone (Lucas 2026-12-27, event `build`): a friend's help and a finished job are told at once, at any hour,
  one notification at a time. `push/buildWords.ts` has the words of every building and repair
  level: a new one does not compile, or fails its test, without them. Help is told by the farm room (`onHelpBuild`), a finished job by server
  `push/BuildPush`, which only watches `doc.builds`: ending them is `finishWorks`' own.
- Knocks heard from afar (Lucas 2026-12-28, event `knock`): a visitor's knock on the farmhouse door tells an owner who is away who is
  there: playing on another map, a toast (`SOCIAL_MSG.doorKnock`, client `net/FriendNotices`); out of the game, the phone
  (`push/knockWords.ts`). Once in 10 min for each visitor however much they knock (`quietMs`).
- Good luck powder on the phone (Lucas 2026-12-30, event `luck`, `push/luckWords.ts`): only an owner out of the game is told, once per
  friend per visit however many plants they bless (`TheftVisit.luckTold`, gone with the visit at the gate).
- Good luck powder is told in one place only (Lucas 2026-12-30): an owner out on the farm (`FarmRoom.ownerOutdoors`) gets a notice at once, one per friend per visit
  (`SOCIAL_MSG.luckThrown`, `TheftVisit.luckNoticed`), and no note; anywhere else, inside a building of the farm too, no notice, only Danilo's note. That note
  (thefts too) opens only out on the farm, so as they come back to it or step out of the building.
- Proximity voice (#647, #660). `apps/server/src/voice/VoicePairs` pairs every distinct player in the same room and
  area with voice enabled, even with both microphones closed. `openRoomVoice` belongs in every room where players meet.
  The server checks area changes every `VOICE_PAIRING.checkMs`. `MapRoom` removes dropped and departing seats.
  Clients send `VOICE_MSG.set {on: true, area: true}` when they can detach the microphone beyond hearing distance.
  Older clients stay paired only within range. Keep SDP and ICE in memory only. Never log or store network addresses.
  The server forwards signaling only within a pair. Requests to replace a failed pair (`voice-retry`) and setup share
  the same rate budget, below both `VOICE_SIGNAL_LIMITS.perSecond` and the room's message limit.
  Client `voice/` has one `VoiceChat` for the game. Listening defaults on (#696, Lucas 2026-12-24). Configurações saves
  the opt-out locally in `SoundSettings.voiceOn`. A microphone starts closed and opens only on a tap. Carry a live
  track across interiors and confirmed travel (`TRAVEL_MSG.traveled` with a map or `BREJO_MSG.rescued`), including
  changing rooms. Close the old peers immediately and reuse the track only for the same player's next seat.
  On a confirmed interior door (`TRAVEL_MSG.entered`), silence the old area until the room state catches up.
  Cancel pending permission requests on every crossing, including interior doors. Stop on a failed join, timeout
  (`VOICE_TRAVEL_MAX_MS`), logout, terminal leave (including takeover), drop or backgrounding. Never persist capture
  across logins. `VoicePeer` keeps one audio line both ways, attaching the microphone only inside
  `VOICE_DISTANCE.silentTiles` and detaching it on mute. Recovery runs automatically even for listeners, first
  restarting ICE and then replacing only the failed pair with increasing waits (`VoiceRecovery`). STUN only, no TURN.
  Every scene where players meet makes a `SceneVoice` after the HUD. Keep UI above `SceneVoice.top`. A tap on a name
  chip after the first speech toggles that listener's mute (`PlayerDoc.voiceMutes`, v34, #662). `voiceDistance.ts`
  controls volume, muffling and side. The music dips during nearby speech. While the microphone captures, lower game
  audio separately from voices (Lucas 2026-12-26, `voice/gameUnderMic`, `GAME_UNDER_MIC`) for iPhone call volume.
- Farm animals (#228 coop, #241 barn, #204, PlayerDoc v11): `PlayerDoc.coop` (`size` 0 = not built, `hens` each with one feeder `slot`, a `streak` and a `nest` egg tier, `silo`) and `PlayerDoc.barn` (`size` 0 = not built, `animals`: `vaca`/`cabra`, each with a `stall`, a trough `slot`, a `streak` and waiting `milk` tier). One night meal for every animal (`packages/shared/src/animals/`, `settleAnimals` in the farm `tick`, once per Brasília midnight passed, `PlayerDoc.mealDay`): fed = streak +1 and a product of the streak's tier (`PRODUCT_STREAK_STEPS`) unless the last one still waits; unfed = streak 0; then the silo fills empty slots, coop first, barn by stall. Commands `alimentar {target: {coop}|{barn}}`, `pegarOvo`, `ordenhar`, `guardarNoSilo`. Numbers in `constants/animals.ts`, `coop.ts`, `barn.ts`. Items `racao` (not sold), `ovo`, `leite-vaca`/`leite-cabra`, `queijo`/`queijo-cabra` (cheese = 1.6x its milk; quality tiers, shipped like crops). `grindFeed` is the grinder rule, not a command until the grinder exists (#244). The room state's `hens` and `barnAnimals` show feeders, eggs and milk to visitors.
- Stall at the gate (#756, Lucas 2026-12-25, PlayerDoc v39 `stall`): shared `stall/stall.ts`, numbers in `constants/stall.ts`.
  Four slots, one stack each, the price from 1x to 2x of Danilo's with the stars (`stallPriceBand`). `buyFromStall` changes both docs in one
  step, also while the owner is away, for anyone on the trail; the buyer sends the item, stars and price they saw, and a slot that changed
  refuses (`gone`). The réis wait on the slot (`sold * price`) until `collectSlot`/`collectStall`; taking the last unsold units collects too.
  Caps per Brasília day: `perBuyerDay`, `perBuyerStallDay` (`boughtFrom` counts by the stall's farm name, as the client knows no player ids), and the seller's profit over Danilo's prices (`stallProfitLeft`).
  On the trail (#763, server `rooms/TrailStalls`): `STALL_MSG` put, withdraw, collect, buy, each answered by one `result`, only beside that stall
  (`stallSpotOf`, the map point `banca:<farm>`). The room state's `stalls` lists what is for sale by farm (a farm not listed = FECHADO), never the
  réis that wait; `StallNews` keeps every open trail in step. A buy resends the owner's doc wherever they play.
  On screen (#764-#766, client `trail/`): `GateStalls` keeps every stall in step with the room's `stalls`; `StallFigure` hangs the
  sign (ABERTO while something is for sale, FECHADO at once after the last item, even with réis waiting: Lucas) and each slot's item in
  its crate; `StallDesk` asks, waits for the answer and plays its show. One bubble with a little stall: the owner's sheet on one's own
  (`ownStallViews`), a buyer's elsewhere (`buyerStallView`: the price only in the receipt); a stall with nothing for sale offers only
  "walk". The coin balloon over one's own stall opens the sales slip and pays as Danilo's note does, when it closes. The
  balloon is the only news of a sale: no toast while playing, no paper on coming back (Lucas 2026-12-25). By night a lamp hangs lit on a
  stall with something for sale, and only there (`lampiao-banca`, light pools only).
  Where things are sold (the stall, Danilo's box, Tia Lurdinha, Ana) the whole Bolsa shows (Lucas 2026-12-27): what nobody buys is faded,
  after the rest, its plank locked and its receipt saying what it is for (`farm/bagViews` `saleList`, `constants/saleLock.ts`).
  Papers share `farm/PinnedNote` + `farm/SaleSlip`, their words in `farm/slips.ts`. The gates' plaques keep off the stalls (`GateTags`).
  The shop sheet's parts made for it: `BagView.whole` (the receipt while no cell is picked), `BagAction.price` (a second stepper for the
  price of one), `BagEntry.slot`, `opensTab`, `cellIcon` and `badge`.
- Farm layout (#257, edit mode #209, PlayerDoc v12): `PlayerDoc.layout` (`moved`: foot of each map piece the owner moved, by Tiled id; `placed`: pieces the map lacks, ids from `PLACED_PIECE_FIRST_ID`, footprint from `GameMap.footprints`). Read where a piece stands only through `packages/shared/src/layout/` (`withLayout`, `piecePosition`): the room keeps a laid-out map with its own collision (`blockLaidOutGround`), the client lays the farm out at load (a visitor from the room's `layout` JSON), wild growth takes moved cells (`growthGroundFor`). Movable: `MOVABLE_FRAMES` and every placed piece; the doghouse only once mended (`canMovePiece`), with its dog, whose cell (`guardDogBy`) must be free and stays reserved. The weather station moves once built, never during an upgrade (`isUnderWork`); placing keeps off all its instruments (`stationAsBuilt`), while walking is blocked by the box only. Until it is ordered its place is free ground
  (`isEmptySite`: nothing invisible may refuse a tree, a fence or a decoration); the first one is ordered at the carpentry like a coop (`PlannedBuildId`), and its owner chooses where it goes ("A work's place" below). `mover {piece: {map}|{placed}, position}` snaps by `PLACE_STEP_TILES` (next bullet) and runs `checkPlacement`: `ocupado` (pieces, standing wild things, blockers, water, tilled soil, a garden, off the map), `portao` (2 tiles Chebyshev of the village gate), `caminho` (from the `da-vila` spawn every `usePoints` spot, `PATH_TARGETS` pieces, the house door step `USE_POINT_OFFSET` and the garden gate and sign, must stay within `PIECE_REACH_TILES` of a reachable cell), `frente` (a `USE_SIDES` piece, the mailbox, would lose its last free place in front, its own move or another's; one shut in before never holds other moves back). A farmer on the new footprint steps off.
- Where things fit (Lucas 2027-01-01, "Passo de um quarto de quadrado"): one rule for the farm and its rooms, `layout/takenGround.ts` `refusalOn`. Each thing takes the ground its base covers, in the quarter squares of the collision grid, so
  two vases stand side by side, and things stand against the house's deck or a garden's boards. Nothing keeps an empty ring of its own; a door does keep its step free (`HOUSE_DOORSTEP`, `gardenDoorstep`). A base the tile says wrong is a line in `PIECE_GROUND`
  (`constants/pieceGround.ts`), read as the map loads, so walking, placing and the mark on the ground see one shape. Gardens and what is tied to the gate keep their own steps (`placeStep`); wild things and what grows keep whole squares; a laid fence
  counts by its centre line (`cutsThrough`). What stood before the rule stays where it is until moved. `checkPlacement` has two halves: `checkSpot` (room for it, each step of a drag) and `checkWays` (everything still reached: slow, once the finger
  itself stands still, `FingerRest`); the server always asks both. The marks are the real bases (client `edit/groundMark`), never painted over people (`edit/MoveMarks`); what is refused turns red itself too. A garden that can't grow shows what is in its way (`inNextStepsWay`, `farm/GardenObstacles`).
- A work's place (Lucas 2026-12-31: chosen without leaving the village): "Construir" takes the view to the owner's farm with the work already in hand on free ground (client `edit/PlaceWork`,
  `edit/workInHand`); the check sends `VILLAGE_MSG.orderBuild {what, position}`, which charges and starts it at once (shared `confirmBuild`), and only then does the view come back and Tio set off; the X
  costs nothing. What grows where it stands (`!hasPlaceToChoose`) is ordered with `position: null` right there. `village/WorkOrder` is the flow, for every work: a new one joins `PLACED_BUILDS`. No farm command builds. The village's room tells an open farm (`FarmNews`).
- Seeing a map without the player on it, to choose something there: one module for all of it (Lucas 2026-12-31, "centralizado e organizado"), `mapViewer/openMapViewer`, never a second one nor a copy. The player's own map stays
  under it, unseen, in its room, and holds itself by `isShowing`. One gives it a `ViewedPlace` (how the place is laid and furnished: `farm/FarmPicture` is one's own farm from the doc) and a `MapChoice` (what is chosen there). It asks the server nothing by itself. It shares
  `scenes/base/standMap` (ground, pieces, shadows) and `view/MapCamera` (drag, zoom, frame) with the maps one walks on, and `edit/PieceDrag` with the farm's own Mover. Textures drawn by code are shared by both maps: never remove one that exists (`shapeTexture`).
- Mailbox letters (#289, PlayerDoc v13): an NPC's news waits in `pendingLetters` (`queueLetter`, shared `mail/letters.ts`; which
  unlocks write is #290) until Danilo's next midnight round, which puts one letter per NPC in `mailbox` (the last 20) in the
  farm `tick`, also while the player is away; with the owner on the farm the room holds them (`holdLetters`) and Danilo walks
  on from the box to the mailbox (`DaniloVisit` stops) and delivers there. `readLetter {id}` only standing by the mailbox. The
  text is written by the client from `from` + `unlocks` (`ui/letter/letterText.ts`, provisional until #290); the sender's head
  is cut at run time from their look in the NPC table (`ui/letter/npcHead.ts`). Owner only: flag up + envelope balloon
  (`farm/MailboxSigns`), the Bolsa's envelope pip, "Ler"/"Cartas" bubbles (`farm/FarmMailbox`). Dev: `?carta=<unlock>`.
  Ana's hint of the Brejo (Lucas 2026-12-29, `mail/brejoLetter.ts`) goes by the bridge, not by a Nível: once per player, the first midnight
  after it is mended (`bringMail` dates it from the finished work; the `tick` queues it for bridges mended before). It never names the place nor its hours.
- Trees come in several drawings (Lucas 2026-12-25, `TREE_LOOKS` in client `constants/treeLooks.ts`): five shapes and three greens
  for the small tree a player plants, more shapes for `arvore`, `pinheiro`, the vine trees and the araucarias. Looks only: rules,
  docs and maps keep the piece's name, and `treeLook(frame, id)` (`world/pieceName`) picks the drawing by the tree's id, so every
  image, shadow or falling copy of a tree asks it. A new drawing needs its wind (a stack `art/anims/vento-*` in `PIECE_LOOPS`, or `WIND_BENDS`) and its
  kind's `COVERING_BOXES` widened. Another green is another piece file (`arvore-clara`, `arvore-fria`): a preset can't recolour a `.glb`.
  A leaning or lopsided `.glb` needs `"center": false`, or it stands off its foot; nothing in it may hang below the ground (a vine), or the whole tree is lifted.
- Fences: Tiled cannot turn iso pieces, so each direction is its own frame: `cerca-curta` runs down-right,
  `cerca-lado_desce-esquerda` down-left, `cerca-canto_<fundo|direita|frente|esquerda>` the corners. A run is 52 art
  units = 1.15 tiles (a tile's side is 32 * sqrt 2 art units on the ground).
- Character: atelier's paperdoll (`entities/Paperdoll.ts`): the body and worn items (`constants/character.ts`,
  order from `camadas.json`) are baked once into one texture, so a character is one sprite. Atelier names Aseprite
  frames `<tag> <n>`, so animations are built from frameTags (Phaser's createFromAseprite wants numbered frames).
  Character sheets load on demand (`entities/characterPack.ts` takes them out of the pack, `characterSheets.ts`
  loads the sheets a look wears, `Paperdoll` bakes them and drops the layers): never load every sheet at boot. Looks
  bake one at a time (a layer sheet is ~37 MB decoded; the village dressing its NPCs together killed an iPhone tab,
  Lucas 2026-12-12), and one nobody wants by its turn is skipped (`entities/BakeQueue`): of many colours tapped in a row
  only the last is waited for; the creation screen's dolls also keep their sheets between picks (`keepsSheets`);
  baked textures are ref-counted and freed when no doll wears them, and figures drawn from a room
  (`RemoteFigure`: NPCs, Danilo, other players) bake only idle + walk. The village e2e caps the trip's texture peak
  (`__ff2world.texturePeakMb`). The walk
  plants each foot for half its cycle and slides it back at an even pace; the client plays it at a calm 3 steps a second
  (`WALK_STEPS_PER_SECOND`, constants/character.ts; holding the ground exactly would take ~8.7 and read as frantic);
  footsteps (sound + dust) go off on its `step` events (`WALK_STEP_FRAMES`, entities/WalkSteps.ts). Work
  cycles (`arar`, `regar`, `plantar`, `colher`) carry their tool as a held piece shown only in that cycle; the farm
  rule lands at the cycle's event frame (`WORK_IMPACT_MS`, checked by `work/workTiming.test.ts`) and the matching
  effect (`constants/effects.ts` `WORK_LOOK`, art/effects) plays on the cell. Water and seeds are
  thrown in an arc from a point of the sheet (`meta.points`: `regador.bico`, the `semente-mao` hand) onto the cell
  (`WorkEffects.throwOnto`); the farmer works from the cell's edge (`WORK_REACH_TILES`).
- Heads (Lucas 2026-12-23): face, hair, beards, glasses and hats are modelled in Blender with the body and turned by
  atelier, never drawn per direction. `art/models/cabeca.py` is the head and the marks on it, `cabelos.py` the cuts,
  beards and glasses, `personagem.py` the bodies and clothes (build it, then `martelar.py`; `ana-polir.py` apart). What is
  thinner than about 3 px on the face (a moustache, a goatee, a lens) is modelled in cells, a row of letters per row of
  pixels, and laid on the grid by the character's `glb.snap` (atelier docs/glb-3d.md); check it walking and hoeing in
  three quarters, not only idle. Eyes are 2x3 px, both whole in three quarters; pink blush only on the woman. The creation
  screen offers one pair of glasses (`oculos-grau`); the others in `art/wear` wait for the wardrobe: an item is exported
  only once a character's `wardrobe` lists it.
- Hair under a hat (Lucas 2026-12-25): each cut that stands over some hat has a second item, `<cut>-chapeu`: the same model with its
  top pressed on the skull (`TALL_CUTS`, `pressed` in `cabelos.py`). A look stores only the cut; `layerKeys` lays the `-chapeu` one
  while an item of the slot `hat` is worn. A new cut that is tall needs its `-chapeu` wear file, in the same colours, in both
  wardrobes, and any recipe or spin that names one of the cut's slots must take the `-chapeu` slots too.
- Hats lying down (Lucas 2026-12-25): each hat hangs from its kind's own bone in the head (`HAT_BONES` in `personagem.py`: brimmed, scarf,
  cap), still in every cycle but the lying ones, where it slips so its top is seen (`HAT_IN_HAMMOCK`, `HAT_IN_BED`), some hair under
  it. A new hat goes on one of the three. A cap's dark rim (`*-borda`) is a slot the characters' `tools` show only lying down.
- Sewing (Lucas 2026-12-24): the clothes' detail never changes the frame or the pixel size. `art/models/costura.py` sews it on
  the bodies' clothes: what is thinner than 2 px (a collar, a button, a fold) is a mark, one letter a pixel, laid on the grid by
  the characters' `glb.snap`; what is wider (a cuff, a hem, a stripe, the plaid) is a shape that rides the body. The characters'
  `glb.recipes` give each its tone off the cloth's own colour (`of`, `tone`), so a new colour needs nothing drawn; on the dark
  colours the plaid's threads are lighter than the cloth (`camisa-xadrez.json`). The game draws each garment alone on the bare
  body, so a hip that comes through a shirt is a hole where the trousers show: the shirt's tail (`camisa.fralda`) and the
  trousers' waist (`calca.cintura`) follow the hips to close it. A new garment needs its own; look at it hoeing and picking.
  A mark rides one bone, so what swings (a skirt) has its pleats in its own cloth (`costura.pleats`). Cloth needed only when
  sitting (over the lap or the knees) is a slot of its own, shown by the characters' `tools` in `sentar`, `balançar` and `ordenhar`.
- Dress (Lucas 2026-12-25): it is a top (Camisa tab) that takes the trousers' place too, so a look with one wears nothing there
  (`isCovered`, shared `characterLook.ts`; the server refuses both). Picking trousers or a skirt goes back to a shirt.
- Still provisional: the action bubbles' paper texture and icons and the foot shadow
  (drawn in code until atelier's paper material and the character shadow are exported for the game).
- Screen (Lucas, 2026-12-05): played upright on phones. About 360 art px (180 at density 1) across at a whole device zoom; a wider
  window shows a centred 9:16 column. The camera is not clamped: at the map's edge the player sees black beyond it.
- Interaction (Lucas, 2026-12-05): a tap never walks by itself; it opens paper bubbles where it landed (while he works
  it may speak to his queue instead: Chores below), "walk"
  first (empty ground: "walk" only; a thing with actions: walk + its actions, as an arc). Dragging pans the camera:
  two fingers always, one finger unless the drag starts on a bubble or a tool is in hand (then it paints). On a map an
  object hears `pointerup` only for a tap that began on it, never for a drag let go over it (`input/tapsOnly`, Lucas
  2026-12-25); one that reads its own drags calls `hearDrags`. The camera
  follows the player again on a walk order. While a pan leaves the farmer off the screen, a paper pin with their head
  rides the edge pointing at them (`ui/FarmerPin`, farm and village, clear of the HUD and the Bolsa); a tap on it glides
  the view back (Lucas, 2026-12-10). Pins never cover each other (Lucas 2026-12-25, `ui/pinBeside`, `PINS_BESIDE`): the
  farmer's keeps its place, the home pin stands beside it on the edge and rolls round to the other side as they pass. A new pin for a place is a `trail/PlacePin` given the pins it makes room for: in Vila do Sino `village/ForestPin` (a tree) points at the end of the road to the Morro (Lucas 2026-12-25) and `village/TrailPin` (the travel bubble's map) at the end of the road to the trail (Lucas 2026-12-26); the Morro's way back wears the trail's `VillagePin`, the bell tower, and `forest/MinePin` points at the mine's mouth there (Lucas 2026-12-26). `ACTIONS_BY_TARGET` lists actions. Desktop: WASD/arrows walk, mouse
  works as one finger, E/Space opens the nearest. Way 3 is in: in the plot zone, drag from the Arar/Regar bubble marks
  the cells crossed; a tap on it holds the tool (the tool chip rises with a bounce; its green check, or a tap off the field where the
  tool can never work, puts it away and the chip slides down, Lucas 2026-12-11; what ran out, the last seed, the can
  dry or the last feed, puts itself away once the work is done and the server took it, `farm/heldSpent`, and a dry can greys
  Regar, Lucas 2026-12-25) and taps or one-finger drags mark
  cells; the farmer works marked cells nearest first (`work/WorkQueue.ts`, rules in shared `farming/soil.ts`); marks are
  inset pixel diamonds (`work/WorkMarks.ts`) that never merge, pulse while waiting and swell when done. Still
  M2 (spec in the interface doc): plant with its arc of seeds, energy cost over the finger, double tap to harvest.
- Maps never differ in behaviour (Lucas 2026-12-30: "os mapas não devem mudar comportamento entre si"): what one does on two maps
  goes through one shared component, never a map's own copy, and a test that reads the sources fails when a map leaves it out
  (`chores/everyMapQueue.test.ts`, `fishing/everyFishingMap.test.ts`). Something new that every map must have comes with such a test.
- The base of every map (Lucas 2026-12-30: "isso é base do game"): a map's scene extends client `scenes/base/MapScene`, never
  `Phaser.Scene` (`scenes/base/everyMap.test.ts` fails), and its room extends server `rooms/MapRoom` (`rooms/everyRoom.test.ts`). They set up
  all that the game has everywhere: seat, loading hen and reconnecting, HUD, Bolsa, meals, rod and bait, gifts, friends, voice, the queue
  ("Catar" too), reactions, horses (`canHorseEnter`), fishing (a map with water), pins, names, steps, light, and ONE order for what a tap means and for what
  moves in a frame. A map says only what is its own: `join` and `lay` (its room and ground), `placeName`, `furnish` (what stands on it), `act`
  (what its bubbles do), `works` and `frame` (what moves), `makeAir` with `OpenAir` under the sky. Its room says `prepare`, never `onCreate`.
  What every map should do goes in the base, never in one map; where a map differs on purpose it overrides one small hook, with the reason beside it.
  Everything below that says "a new map makes/gives/calls" for one of these is done by the base already.
- No giant files (Lucas 2026-12-31: "cuidado para a base do mapa não passar a ser o arquivo gigante"): `MapScene.ts` only wires. What every map gets is
  a module of its own (`WalkUp`, the one way to walk up to a thing and use it: `to`, `beside`, `use`; `fixture`, `MapPins`, `OpenAir`...) that the
  base makes in a line or two. A piece of a map with a state of its own is a class that takes `MapParts`, what a map hands to its pieces.
- The base of every window (Lucas 2026-12-31: "base única, montar ao abrir"): menu, shop, letter, note or question extends client
  `ui/window/GameWindow` (the wood and shop frames `WoodSheet` and `BagSheet` do already) and is made by `new OnFirstOpen(() => ...)`, never with
  the map; `everyWindow.test.ts` fails otherwise. A window says only what it draws (`close`, `fitScreen`, `opened()`, `closed()`). The dim (`Backdrop`), the tap
  beside it, the taps kept off the world, Esc (the top one closes) and following the screen's size are rules of the base. The scene's `Windows` knows
  what is open (`isAnyOpen`, `closeAll`): never list windows in a map or the HUD. One reads its data as it opens; news for one not made yet goes to
  `made?`. One the player may not dismiss says `isClosable` false; a new cover that is no window joins the test's list, with its reason.
- The farm is made of sections (`farm/sections/`, Lucas 2026-12-31): `FarmField` (plots, crops), `FarmHand` (tool in hand, touch), `FarmGardens`
  (both fences and signs) with `FarmBica`, `FarmEditing` (move, place, store, the laid fence) with `FarmLayoutSync`, `FarmWorks` (repairs, Tio's site,
  machines), `FarmYard` (Danilo, mailbox, Baú, jar, tour, guests), `FarmVisits` (thefts, luck, the gate). `FarmScene` only answers the base and hands
  on to the section that knows; `FarmSections` makes them anew at each entry, in the order they lean on each other, so nothing is ever cleared by hand
  (#439), and answers what they ask together (`isStopped`, `isScreenHeld`, `isQuietOutside`, `currentArea`). Something new on the farm joins
  a section or is a new one, never a field of the scene. What a tap or a drag means on the farm is `farm/touch/` (`FarmTouch` reads the tap; the tool in
  hand, the drags, the bubbles offered and what they do are a class each), and going into its buildings is `farm/interior/` (`FarmInterior` goes in and
  out; the doors, the knock, the bed, the room drawn and what stands in it are a class each). Something new there joins one of those, never the two files that wire them.
- The base of the farm's rooms (Lucas 2026-12-31): the house, coop, barn and greenhouse extend `farm/rooms/FarmRoom`, and so does a new one. It loads the
  room's map, lays its pieces by a `RoomLook` (`constants/interiors.ts`), and takes them away with it. A room says only what lives
  in it. The farmer keeps his one shadow indoors (`Player.floorDepth`).
- Interiors behave exactly as any map (Lucas 2026-12-31: "os interiores devem se comportar exatamente como mapas comuns"), the clinic too: drawn at full size on
  every screen, the view on the farmer, the same drag and zoom (`MapCamera`, one rule for all). Never give a room a size, a framing or a camera of its own.
- Chores, the queue of what he is told on the farm, a friend's too (thefts), in the mine, on the Morro and in the Brejo (Lucas 2026-12-25;
  client only, the server judges each blow, plot and theft alone): an order given while he is busy waits its turn, it no longer
  calls off the last one. `chores/SceneChores` is the queue of a map, made by its scene; `chores/FarmerChores` in it is the one
  owner of what he does on the ground: who clears (`ChoreClearing`: `FarmClearing`, `MineMining`, `ForestWork`,
  `MarshFinds`, each through `farm/WildWork`; the scene only hands it the bubble's choice, `SceneChores.choose`), the marked plots
  (`WorkQueue`) and whatever he goes to and uses once (`Errand`: the well, a theft) move only when it says so, so a new kind of
  work is a chore too, never a second thing driving him (two at once landed blows from 3 tiles away). Done as told, at most
  `MAX_WAITING_CHORES` (shared) besides the one he is at work on; plots painted in a row are one, nearest first inside it, but
  each tree seed is one of its own (`LONE_PLACE_ACTIONS`): its places stand apart, so one number for two of them misleads
  (critic). Everything joins it by the action in its bubbles, the same with him busy or idle: never a tap that acts by itself for
  some things and not for others (Lucas). What waits, or its number (`chores/ChorePin`, its digit in the very middle), opens
  bubbles with walk and an X (`chores/ChoreTaps`). A number hides nothing one may tap, points at no torch before its rock, comes
  over no theft's bar or mask and is not cut by the screen's edge: it leans aside (`pinPose`), from the bar's edge where the bar
  lies over its thing (`liftOff`), is smaller with the camera away and folds a step before he gets there; "-2" and "+XP" show over
  it (`clearOfTargets`), and not at all while a sheet covers the world (`FarmFeel.isCovered`: the bar and the ring tell). What the
  rules or his energy refuse is refused as it is chosen (`chores/refuseThing`); what cannot be done when its turn comes is passed
  over, the reason said once, and what somebody else cleared leaves the queue at once. Only the mine's passage rock, whose blows
  add up with everyone's, is taken with less energy than it needs (`ClearingQuote.isShared`). Walking, doors, the stair, the
  cart's ride, shops, the chest, the mailbox, fishing, the Brejo's tide and a chase empty it (`FarmerChores.clear`), the Bolsa and panning do not.
  The view stays where the player taps while he is sent to clear things.
- Opening picture (`ui/entrySplash`): `pwa-amanhecer` on a phone, `pwa-amanhecer-largo` from `SPLASH_WIDE_FROM_ASPECT` on; the login keeps it behind its buttons, with no fade between the two; index.html, sw.js and style.css repeat the same choice (docs/design/pwa-502/README.md).
- Walking to use something (Lucas 2026-12-25): the farmer goes to the nearest free place beside it, on whichever side he is, by
  the shortest walk (shared `findPathBeside`, client `WorldWalker.walkBeside`), and stays put when already beside it; there he
  faces it. Never send him to the tapped point: a new action passes the piece (its position and footprint)
  or a person's position with `gap` and `reach`. What looks wrong used from any side lists its sides by frame in `USE_SIDES`
  (shared `constants/useSides.ts`: the boards, the ranking sign, the donation box and the mailbox, front only): he goes to the
  nearest place before the middle of one of them, or to any side while they are shut, so nothing stops working. The server judges
  reach only. Doors, the bed's side, the kitchen's stove and the stalls keep their one spot; "walk" goes where one tapped. Paths keep
  `PATH_CORNER_CLEARANCE_TILES` off corners so he never snags; a blow is only struck within `WILD_REACH_TILES` (`WildWork`
  walks again, then gives up) and stops when the server refuses it.
- Entry flow (before the farm): Boot -> Title (loads the game) -> Login (Google; a dev button only in dev builds) ->
  Character -> Farm creation (Tio Cedinho, the deed, the biome draw) -> Farm. The deed and the draw stand on the menu's
  sheet with a stainless paper (`entry/EntrySheet`, #710, Lucas 2026-12-24). `DeedSheet`: the server takes the name first, then
  `QuillWriting` writes it in the school hand (`penPath`) and `WaxSeal` slams the hand stamp on the melted wax; a tap hurries the
  writing, never the stamp. `RevealSheet`: `biomeDraw` plans the wheel, `BiomeLanding` is its burst. "Assinar" and
  "Começar" stand where Tio Cedinho's speech box was. Loose interface drawings (seal, wax, stamp) are pieces shown by a
  screen scene each (`ENTRY_SCENE.waxSeal`...), so the game loads them as plain pictures. Scenes call `AccountGateway`
  (`apps/client/src/account/`, http only: apps/server's routes). Without the server the title shows "Sem conexão" on paper
  (`ui/ConnectionNotice`) and retries every 5 s or on a tap. Every load looks the same (Lucas, 2026-12-10): the straw bar with the
  loading hen (`ui/LoadingScreen`: follows real progress, never goes back, bar and hen leave together once she reaches
  the end). Map scenes load behind `ui/MapLoading`: the bar where the title has it, over the map being loaded,
  dimmed (a trip shows where it goes, Lucas 2026-12-10; the hour's colour, dark, until it is built; the dim lifts once
  the bar and hen have left); room steps, then the loader's progress on the
  farmer's look; a paper sign (`ui/HangingSign`) hangs under the bar while it retries). `?debug`/`?perf` in a dev-login build skip the entry screens as a fresh dev player
  (`account/devEntry.ts`); `?debug&entrada` shows them.
- Character screen (Lucas 2026-12-23): it shows the farmer exactly as in the game (the game's sheets, blown up 3x: `LAYOUT.previewScale`), in the preview and in every picture; everything to choose is one tap on a live picture or colour, never arrows. A new body, hair or garment turns the farmer once on the spot (`LookTurn`), another colour runs down the part it changes (`LookSweep`); never a hop (Lucas 2026-12-24). A step's
  paper is a panel of `scenes/entry/character/` (body, face, clothes) made of the `ui/picker/` kit: `PickGrid` (close-ups
  five across, scrolling when they outgrow their room: a head for hair, beard, glasses and hats, the garment by itself for clothes), `PickCell`
  and `WearPictures`, which stamps the one standing frame of each layer, a grid row at a time and only for
  cells in view. New hair or clothes in `STARTER_WEAR` show up by themselves; a new wear place is a line in
  `CLOTHES_TABS`. Numbers in `constants/characterPicker.ts`.
  Every garment, boot and hat comes in the same `CLOTHES_COLOURS` (Lucas 2026-12-24: a whole outfit may be one colour), in one
  order on every tab: a new item gets all of them in `art/wear`, and its drawn colour goes in `OWN_COLOUR` (shared
  `characterLook.ts`; `variantOf` names the sheet). A short row of pictures starts at the left like a full one.
- The game paints the farmer (Lucas 2026-12-24): atelier draws the bare body and each hair, garment and tool once (style
  `export.painted`, atelier docs/export.md), as a picture of numbers plus a palette per colour and skin tone in its json, and
  `entities/characterPalette.ts` paints the look asked for as its sheet loads (`entities/characterPack.ts` names each look's
  sheet). A new colour or skin adds a palette, never a picture; only a cloth with another drawing (plaid, stripes, the grained
  white and pink) has a picture of its own. A sheet opened as a file is near black: to look at a look, render it with
  `MLAB paperdoll art homem --wear camisa@azul`.
- Landing site: `apps/site` (static Vite page, `pnpm site`, `pnpm site:build`), pictures copied by `pnpm art:export`
  into `apps/site/public/arte/`; biome texts come from `@ff2/shared` like the game's.
- Game wiki (`apps/site`, `/wiki`, `pnpm site`): shows the game's data straight from `@ff2/shared`. Any PR that changes game data or a game system keeps `/wiki` right: numbers come from the shared modules (never typed in `apps/site`; `wiki.test.ts` fails on a numeric literal outside `src/wiki/constants.ts`), and any wiki text that is not from the code (`apps/site/src/wiki/texts.ts`: intros, villager roles, what a piece does; `guideTexts.ts`: first day, kinds of farm, weather, buildings, friends, places) is updated in the same PR. A new system with an unlock Nível also adds its chips to the level timeline (`model/timeline.ts`). Structure: `model/` pure data from shared (tested), `views/` DOM builders, `page.ts` lists the sections. Tone (Lucas 2026-12-23): talks to "você", short sentences that say what to do, one name per thing (canteiro, caixote, Bolsa), odds and formulas apart under "Para quem gosta de números", nothing a player can't reach yet (`afterBeta`). The search answers questions (Lucas 2026-12-30: "bem inteligente"), all in the page, with no service behind it: `searchIndex.ts` (pure, tested: word roots, typing mistakes, ranking), `searchQuestion.ts` (what a question wants, an hour, a place, a way, and which lines say it), `searchAsks.ts` (questions as players put them beside a piece of the line that answers: add here what somebody asked and did not find, and a few for each new system), `searchWords.ts` (ignored words, short forms as "qto", synonyms: add what players call a new thing), `search.ts` (hides items, best subject and best line first). A question shows its 10 best answers, a name or a "quais" all of them. Rewording a line named in `searchAsks.ts` means changing it there too: `e2e/site.spec.ts` says which ones are gone. A lone paragraph of a `paper` is searched like a list's line. What the phone's notifications tell and how to turn them on is said once, under `ANCHOR.notifications`: other pages link there, and a new event joins its list. A long subject opens with wooden buttons to its parts (`jumps`), never plain chips (critic: they read as labels). An item found by its name (first cell, card or chip) comes first, and the block it is in leads its subject; a column's title alone barely counts, and a table of figures only (`data-numeros`) answers by its own Nível. Every exported picture the site asks for carries its content's `?v=<hash>` (`apps/site/vite/artVersions.ts`; in code go through `artUrl` of `constants.ts`), so a cache never pairs an old icon picture with a new table (Lucas 2026-12-27: wrong icons). A price wears the Reis coin and a material its own icon everywhere. What can have stars shows its price with 0, 1, 2 and 3 of them (Lucas 2026-12-29, `views/starPrices.ts`: the strip of a card, the columns of a table; the search reads "tomate 3 estrelas"). A crop's card compares a harvest with the seeds that open around it, in two bars, réis and XP, never by the hour: that made the XP seed look the richer one (Lucas 2026-12-29). Its money lines go from no star to three (Lucas 2027-01-02: "Lucro 1000 a 3000"), the profit by the hour too, as a line with no bar; whatever needs those numbers reads `profits` and `profitsPerHour` of `cropCards()`. Only Mais réis fills the first and only Mais XP the second. The seed calculator (`model/seedPicker.ts`, `views/seedPickerView.ts`) ranks by one harvest (réis: the usual profit, with the star odds of the player's Nível, `starOdds`, Lucas 2027-01-02) among the seeds ripe when the player is back, never by XP an hour: the 2-minute radish would win at every Nível. Told the temperature on the player's clock, it counts it (`inClimate`: slower, and two stars at most far from a crop's range). The names of Tio Cedinho's works come from shared `constants/workNames.ts`, as the game's do: a name the game and the wiki both say is written once, in shared. What a table or chip names is a link to the place that tells about it (Lucas 2026-12-27, `itemLinks.ts`): name things with `named(icon, name, key)` and give a thing's own row its key by the table's `about` (a card or heading by `itemId`); `navigation.ts` lights it up and keeps the way back, a wooden signpost that hides nothing (`back.css`, Lucas 2026-12-27): on a bar of its own at the thumb on phones, in the place of the link home on wide screens. A tool named without a metal shows its iron icon. Tables turn into stacked rows by the width of their own box (`@container`), never the screen's. Home and wiki share `base.css`/`scene.css`, the hen and the bitmap text.
- Wiki inside the game (Lucas 2026-12-23): the menu's Wiki row opens the same `/wiki/` page in `ui/wiki/WikiDrawer`, a wood drawer that
  rises from the bottom. It is the one part of the game's screen that is web elements over the canvas, because the page is
  one; its title and icons are still painted from the game's own fonts and atlas (`ui/kit/domPictures`). The iframe exists only while it is open. Framed by the
  game, the page wears `no-jogo` (`apps/site/src/wiki/inGame.ts` + `inGame.css`): no header, footer or link that leaves the
  wiki, so a new link out of it must be hidden there too. The two talk by `WIKI_MESSAGE` (shared `constants/wiki.ts`): ready, and
  close when Esc or Android's Back has nothing left to clear. While it is open the game must not take the lost focus
  for a hidden page (`view/awakeBehindPage`).
- Farm loop (M2): rules live in `packages/shared` (`items/` crop ladder, `energy/`, `progress/` Nível, `quality/`,
  `inventory/`, `time/` fixed UTC-3, `farming/plots.ts` check*/action pairs on the `PlayerDoc`). Growth is derived from
  timestamps: a crop grows only while `wetUntil` is ahead (dry pauses), `settleGrowth` before changing water, and the
  farm's `GrowthSpeed` is its biome's seasons (`seasons/`: monthly climate table x each crop's `climate`, summed month
  by month; never slower than 0.75, a third more time at most (Lucas 2027-01-02); growth mostly below 0.875 caps the harvest at ★★). The client keeps the predicted doc in `state/PlayerStore` (nothing
  is saved in the browser); `farm/FarmPlots` runs the rules and keeps ground and
  `farm/CropLayer` in step (crop frames `<crop>_<stage>` from the pieces atlas). Plant = "Plantar" opens a seed arc; with one kind of
  seed in the Bolsa its bubble is that seed already (`onlySeed`, Lucas 2026-12-25), and a number on it is always seeds, never kinds;
  a seed bubble paints like Arar/Regar. The seeds planted last come first (`farm/RecentSeeds`), and with more than `SEED_ARC_PLACES` kinds the last bubble turns the arc like a wheel to the next ones (`seedArcPages`, `ActionBubbles.turn`, Lucas 2026-12-27). Double tap on a ripe plot harvests. Harvest stars come from `quality/harvestQuality.ts` (care = wet share of
  the growing time, tracked as `dryMs` in `settleGrowth`; Nível above the crop's unlock; a roll with a `luckBonus`
  hook). The shipping box (`caixote`, `farming/shipping.ts`) is paid at every Brasília midnight by Danilo
  (`collectShipping` in the `tick` command, run by the room); `farm/bagViews.ts` keeps all item kinds together in the Bolsa.
  In the shipping box choose a quantity on Vender or No caixote, then Enviar or Retirar. No dev cheats (Lucas, 2026-12-07): nothing moves the server's clock or gives
  items from a client; checks that need time to pass run on the server (`apps/server` farmRoom.test.ts fakes its clock).
  One exception (Lucas 2026-12-15), dev-login servers only (`FF2_DEV_LOGIN=1`, which production refuses to start with):
  `POST /api/dev/clock {offsetMs}` shifts the server's game clock (`DEV_CLOCK_PATH`, `ServerClock`; 404 elsewhere) and the
  seat option `startAs` (`?nivel=5&reis=500`) starts the dev player at that Nível and purse. The clock is the whole
  server's, so `e2e/dev-hooks.spec.ts` runs in its own Playwright project after the others and puts it back.
- Wet soil (#302, owner 2026-12-16): a watering (or rain) keeps a plot wet `WET_FLOOR_MS` = 24 h whatever the crop, so one watering always covers a day; the weather only stretches it, never past `WET_MAX_MS` 36 h after the last fill (`FarmTile.filledAt`). Per game hour the farm's cell adds `stretch` = clamp(1 - evaporation demand, 0, 0.5) hours (`evaporationDemand`: temperature, clear sun by day, wind, dry air, x the biome's `SOIL_DRYING`, one `EVAPORATION.scale` tuned against the weather year in `soilWaterYear.test.ts`), scaled by the crop's water need (`STRETCH_BY_WATER_NEED`: high 0.5, medium 1, low 1.5), plus `DEW_BONUS_MS` 2 h on a night's first dew hour; an hour with `RAIN_WETS_FROM_MM` 0.5 mm refills every tilled plot of the cell. It is replayed hour by hour by `settleSoilWater` (shared `farming/soilWater.ts`, pure) from `PlayerDoc.soilHour` (v22: the next weather-history row not felt yet; 0 = never settled, the first settle only starts counting), so a farm nobody opened still got its rain. The server's `rooms/soilFeed.ts` boils the history rows of the farm's cell down to `SoilWeather` and sends it in the farm `tick` (`TickCommand.soil`); the client replays that tick like any applied command, and predicts only `now + 24 h` on watering. A plot may be watered again once under `REWATER_BELOW_SHARE` of the floor (12 h) is left. Row `h` of the history is the weather of the hour that ended as game hour `h` began.
- Crops' pace (Lucas 2026-12-28): what has grown never goes back, only the pace changes from there on. The last row told holds until the next
  (`PlayerDoc.growthHour`); whoever draws, predicts or judges a plot's crop reads its speed with `farmGrowth(doc)`, never `seasonGrowth`, the fallback inside it.
  That weather is the temperature of now and whether it rains now (Lucas 2027-01-02, never again a mean of days): `growthHourOf` of `skyOfHour`, the very
  reading the HUD's clock shows over the farm, so what the player sees is what counts. Frost has no rule of its own: it is too cold for every crop.
- Work areas (#401, owner 2026-12-17): each tier of the hoe and the can opens a bigger area (`WORK_AREA_SHAPES`: one,
  line of 3, cross of 5, 3x3, 5x5 with diamante; `WORK_AREA_ENERGY` in shared `constants/tools.ts`), never an energy cut. `till`/`water`
  commands take an optional `area {shape, axis}` (`farming/workArea.ts`: `planTill`/`planWater`, cost min(table,
  single x plots), nothing worked when the bar can't pay it all, the can centre out); the outcome's `worked` lists the
  plots. Client: the pick per tool lives while the page lives (`farm/ToolAreas`, `TOOL_AREAS`); `farm/AreaControl`
  runs the chip's slot (tap cycles, 400 ms press opens `ui/hud/AreaFan`, wheel steps) and `farm/AreaPreview` (outline +
  cost under the cursor or finger, skipped plots dashed); an area mark is one job with its `cells` (never paid twice
  on a drag, the line follows the drag axis) landed as one swing (`AREA_FEEL`). Dev builds: `?ferramentas=enxada:1`.
- One Nível (#404, Lucas 2026-12-17, PlayerDoc v19): no crafts. Cut, break, mine and cast give `sideWorkXp` (shared
  `progress/sideWork.ts`, `SIDE_XP_SHARE` 0.35 of the newest seed's XP per energy); a landed fish adds `catchXp`
  (difficulty share of the cast, first catch = 10 energy's worth). Fishing spots open by `Spot.level` (`spotLockedUntil`:
  rio 1, estrada 18, barco 30); a locked spot greys the Pescar bubble ("Nível N", refusal
  `spot-locked`). Every command's outcome carries `xpGain`; the client sums side work per moment (`farm/XpTally`: a
  tree or rock falls, a fish flies to the bag) and shows the harvest's "+N XP" (`earned` feedback event).
- Sky (#300, Lucas 2026-12-16): the weather is one physical simulation, never scripted. `packages/shared/src/weather/` holds the pure `stepWeather` (ported from docs/design/prototypes/clima-mapa.html plus the terms of #300; constants in `weatherConstants.ts`, the approved sky of #301), `setTreeCover` (held cells for the Morro), `weatherAt` (bilinear over the 4 nearest cell centres, so close farms share rain), `forecastWeather` and the hourly `WeatherHour` history. Rain falls only when the model steps it: no rain flag, event or setter exists, and trees act only through the model's `tr`, `fl`, ground cooling and `kq` terms. `apps/server/src/weather/WeatherService` steps the one world state once per game hour (checked every minute), keeps it as the world doc `weather` (flushed with the store), writes one `weather_hours` row per hour (60 days) and a forecast each hour; rooms tell players the sky at their point (`FARM_MSG.sky`, `rooms/skyFeed.ts`).
- Weather on screen (#304, effects of #308): `world/SkyWatch` keeps the room's `FARM_MSG.sky` reading (`SkyReading` with `storm`, `dew`, `frost` shares); `world/Weather` (by `scenes/base/OpenAir`, on every map under the sky) turns it into looks only, never rules: cloud light (`WorldLighting.setCloud`, faded out at night), a storm's own light (`STORM_LIGHT`: dark blue, windows lit, faint sun shadows; the darker of storm and hour wins, `stormyColour`), cloud shadows and sway by the wind, `RainDrops` (a pool that fills a box around the view and wraps round it, `rainField`, so no drag or zoom uncovers a dry part; never restart a drop at the top; art `chuva-gota*`, layers `RAIN_LAYERS`, splashes where they land), puddles on paths, rime in patches on grass thickest in the shade (`WeatherGround`, `rimeShareOf`), dew on plots, `FogBands` tiling the view, `Lightning` (each strike has a distance, 0 overhead to 1 far, that sets its light, bolt, thunder and shake: `LIGHTNING`, `BOLT`, `thunderAfterFlash`; rain and wind dip under a thunder). Pure numbers in `world/weatherLook.ts`, constants in client `constants/weather.ts`. A plot wet by rain arrives with the farm `tick`, so `cellsChanged(cells, byWeather)` sweeps the wet look over `WET_SWEEP_MS`. Debug `?tempo=chuva|tempestade|neblina|geada` shows a local sky only: it never sends a command nor wets a plot (Lucas: rain only falls naturally).
- Weather on the HUD (#306): `ui/hud/DayClock` shows the sky of now (`weatherKindOf` -> `WEATHER_ICON`, day/night icons of #308; a new icon takes the old one's place at once and swells, never two blended, critic 2026-12-24); a tap drops `ui/weather/WeatherPanel` hung from it by the menu's strap like the menu from the medal, the clock raised over the dim, the X on the right corner like every sheet (Lucas 2026-12-18; frames `hud-tempo-<n>` per count of two-line rows; a locked row reads one line). One row per instrument (shared `weather/instruments.ts`: `WEATHER_INSTRUMENTS`, `INSTRUMENT_NIVEL`, `farmInstruments(doc)` = thermometer only until #307 places the galo and the station); lines from `ui/weather/weatherLines.ts`, a missing instrument is a faint row with a padlock and its Nível. Sky readings (temperature, wind, humidity) come from `SkyWatch`; the station's gauges (shared `readGauges`: barometer = forecast `rainChance`, rain gauge = today/7 days from the farm cell's rows, hygrometer = how long a watering lasts if the next day is like the last) are of the player's own farm wherever they are (Lucas 2027-01-02): `MapRoom.sendGauges` tells them on every map (`FARM_MSG.gauges`, server `rooms/gaugesFeed.ts`), on joining, at every new sky hour and as the station is finished.
- After a storm (#305, shared `wilds/storm.ts`, `STORM_DROPS`): the weather history keeps each cell's wind (`windU`/`windV`, 0 on older rows) and `soilHourOf` marks the hour a storm over the farm ended (`SoilHour.stormPassed`); the farm `tick` reads them (`stormsPassed`, none on the first settle) and runs `settleStorms` with the server's dice, so an offline farm finds it done. Each storm drops 3-6 `gravetos` as grown things (more under trees, 1-2 around each planted tree, `twigsCap`) and in 1 of 3 storms blows down one big broadleaf map tree (`isStormFelledTree`: no pines, never a planted or grown tree, none under a farmer) the way closest downwind whose whole lying footprint is free grass (tufts and flowers allowed: the client hides that dressing under the trunk, Lucas). The trunk is the stage `arvore-caida_desce-direita|esquerda` (`wilds/fallenTrees.ts`: fall way and foot from the root; `standingPieceOf` blocks its footprint), sheet `FALLEN_TREE` (axe, 5 hits of 1 energy, 16-24 lenha, leaves the stump at the root); it is worked from its root (`wildWorkFootOf`, server `checkPlace` and client order). The outcome's `fell` lists it; `FarmWilds` hook `fell` plays the 1.2 s tip (`STORM_FALL_FEEL`: a copy of the tree turns about its foot, sliding onto the trunk's base and shortening so its crown lands on the trunk's (`FALLEN_TRUNK_POINTS`), cross-fade, 1 px knock, dust and leaves along the trunk, 150 ms shake; sounds `WEATHER_SOUND.treeCracks` as it tips and `trunkLands` on landing); a lying trunk casts its own silhouette as shadow (`LYING_SHADOW`, its drawn mask hides under it). Rain: the room sets a cast's `rain` (client input dropped) from `skyFeed.isRaining`, and the bite wait is x `RAIN_BITE_WAIT_SHARE` 0.8. Fallen fruit (`wilds/fallenFruit.ts`) is gone after the Brasília midnight; no tree bears fruit yet (`FRUIT_OF_TREE` empty).
- Weather on the Morro (Lucas 2026-12-24): one sky for the whole hill and everyone on it, the world's at `MORRO_POINT` (a hill cell level with the village), told by `ForestRoom`'s `SkyFeed` and drawn and heard by `ForestScene` as in the village. Looks and sounds only: no ambient life or bending grass there, and rain changes no rule of the trees.
- Forest count (#319, `packages/shared/src/forest/forestPool.ts`): `pool = treesStandingOnHill + Σ clamp(farmTreeBalance, ±FARM_POOL_CAP 10)`; `share = clamp(pool / FOREST_FULL_POOL 200, 0, 1)`; every `isHill` cell of the world map is held at `hillCover(f0, share)` = `BARE_HILL_COVER` 0.03 + (f0 − 0.03) × share, and the weather model does the rest (no rain rule). A farm's balance is read from its doc, never kept as a counter: the trees standing now (map trees, planted seeds from the day they go in, stumps that grew back) minus the map's starting trees (`startingTrees`: 13 on `farm.tmj`, 14 on `farm-rio.tmj`), so a restart or a stump growing while the owner is away needs nothing to keep in step. `apps/server/src/weather/forestFeed.ts` sums the farms and `WeatherService` (option `forestShare`) holds the hill's cover at every hourly step; the Morro's own tree count (#320) plugs in as `ForestFeed`'s `hillStanding` (200, the untouched hill, until then). No on-screen indicator of a tree counted (Lucas 2026-12-18).
- Planting on the Morro (#320, Lucas 2026-12-25: "em qualquer grama livre também"): the seed comes out of the Bolsa into the hand as on the
  farm (client `forest/ForestPlanting`: SoilPainter, WorkQueue, ToolChip), and every cell with room is outlined, as the forest is
  dense. Where a seed goes is one rule for server and client, shared `ForestGround.room` (`forest/forestPlanting.ts`): the
  farm's own rule (`TreeRoom`), plus the 200 places of the map whose tree is gone. `FOREST_MSG.plant {seq, u, v}`. A tree on open grass is kept in
  `ForestDoc.planted` (v2, ids from `GROWN_WILD_FIRST_ID`, its place in the room state's `u`, `v`) and is gone for good once its stump
  is pulled, so the hill may hold more than 200; a place it crowds takes no bird's seed meanwhile. The marks lie over the
  crowns and the night (`DEPTH.forestPlaces`) but never over the farmer (`keepOffFarmer`), and a crown over a seed being thrown
  clears for a while (`OcclusionFade.reveal`).
- Forest ranking (#321, shared `forest/forestRanking.ts`): the sign `placa-mata` stands on the hill's arrival bank (`maps/morro.tmj`); its "Ver" walks there and asks `FOREST_MSG.readRanking`, and the sheet (`forest/ForestSign`, `ui/forest/ForestRankingSheet`) opens on the answer and never updates while open. Counts are all-time per player since 2026-12-25, in the world doc `mata-ranking` (v2 started again from zero; v1's totals, farm trees mixed in, are kept unseen in `mixedBefore`; `apps/server/src/rooms/forestRanking.ts` `tallyTree`): a tree seed planted or a tree felled on the Morro counts; nothing done on a farm does, on either tab nor in the sheet's bar (`standing`: the hill's own trees; Lucas 2026-12-25), though farms still count for the rain (#319). Stumps and weeds don't. The name is the one at the player's last tree; farm and look are read live. 20 rows a tab, ties to whoever got there first, the reader's own row pinned when lower.
- Build clock (#242, PlayerDoc v23 `builds`, shared `builds/` + `constants/builds.ts`): Tio Cedinho does one job at a time (`startBuild` refuses `workBusy`), its hours (`BUILD_HOURS`: coop 6/12/18, silo 4, bancada 4, barn 12/18/24) count only while the village is open, 05:00 to 19:00 Brasília (`addWorkingTime`, `workingTimeBetween`: a 6 h job from 15:00 is ready 07:00 next day). A job is done when the server's time reaches `readyAt`: `finishWorks` applies the effect once (coop/barn size, silo) with what it brings (letters, the bica's morning). It is the one way a job ends, run by the farm `tick` (which answers `built`) and by the village for who is there, so Tio takes the next job with no trip home. A visitor helps once per job (`helpBuild`: `JOB_HELP_MINUTES` 10 of working time off, never finishing it on the spot, refused at night). Not built yet: the order commands per build (#229, #243, #244), the room wiring of the visitor's help, the work site, scaffold, Tio and celebration (art issues). Repairs (#271) will share this clock.
- Repairs (#271, PlayerDoc v24 `repairs`): the table is shared `REPAIRS` (`constants/repairs.ts`: Nível, réis, wood, stone, hours, copper bars per level; `REPAIRS_SOON` = no behaviour yet). `orderRepair` (`repairs/repairs.ts`, only `atCarpentry`) pays and starts a build job `what: {repair, level}` on the build clock; `finishWorks` sets `doc.repairs[id]` to the level.
- Carpentry (#273, #446, #280). Tio Cedinho's Consertos bubble (`ACTION.repairs`) opens `village/TioCarpentry`.
  While a player has a job running (`isTioOnJob`, nights too) he is not in their village, only in the others' (Lucas 2026-12-29): no
  decorations, talk or forecast until it is done; the server's `isTioAtPost` and `talk` follow it, no notice says where he is (Lucas), and order-board deliveries get his note.
  `CarpentrySheet.repairView` builds the Consertos tab from `carpentryRows`. The receipt shows requirements
  or work time left. `VILLAGE_MSG.orderRepair {repair}` goes to the room, which checks `isAtPost('cedinho')`
  and replies with `repairResult`. Paid materials fly into the selected cell. Tio says his `CARPENTRY_LINES`
  line and walks off (`VillageNpcFigures.sendAway`).
  `DecorationGrid.decorationView` builds the Decoração tab by family. `isDecorationAtCarpentry` filters out fair-only
  and out-of-season pieces. `VILLAGE_MSG.buyDecoration {id, qty?}` defaults to one piece. The room checks the post,
  season, Nível, whole price and space via `decoration/purchase.ts` and sends `decorationResult`. A purchase takes
  no work slot. Each decoration id uses at most one stack per container, including transfers. Owned pieces stay
  in the mixed Bolsa outside their season. They are placed (#282), never
  gifted (Lucas 2026-12-26): the gift tab shows them faded and says why (`giftLock`).
- Selling decorations (Lucas 2026-12-31, `constants/decorationSale.ts`, `decorationSellPrice`): only Danilo buys them, in the shipping box, for half of
  the réis they cost (the fence and the crystal lantern too); what was won or found, the trophy too, is a small fixed price. Never on the
  gate's stall (`canGoOnStall`, client `stallLock`): a trophy on a farm means a win.
  Dev-login `?bolsa=lenha:30,pedra:10` starts the Bolsa with those (`startAs.items`). Map pieces (#272) and the work site (#274) come later. tools/crops reads the same table (`REPAIR_STEPS`), never its own numbers.
- Farmhouse renovations (#201, Lucas 2026-12-27; docs/design/cozinha.md): the house's tier is `doc.repairs.casa` (`houseTierOf`,
  shared `repairs/houseWork.ts`), so price, order, clock and dev `?consertos=casa:1` are the repairs' own. The carpentry's tab Casa
  (`CarpentrySheet.houseView`) shows the next room only, and nothing hints at one that is not decided. Its model of the house
  stands on the sheet's paper by `BagView.stage` (`village/HouseModel`). Each tier has a room map (`houseFileOf`, written by
  `tools/make-farm-map.ts --house-only`); a house only grows to +u, as any other way moves the door or shifts every place saved in
  it.
  The work site is worked out from where the house stands (`houseWorkSite`: a scaffold at its right wall, else Tio alone, else the
  gate). It is a picture: it blocks nothing and never refuses an order; what must not move meanwhile asks `isUnderWork`.
  Whatever Tio finishes (`farm/Builder`): the view leaves and the bubbles close, his last blow raises dust, the new thing shows
  behind it with the flash (`revealOf`), then the seal (`farm/WorkFinish`, the one show of a finished work). He says one line at a time, over his own
  head (`speak`). Already at work on the next job, he is not in that show, as he can't be in two places (Lucas 2027-01-01): it plays by itself, only the
  helpers are thanked, and both jobs have their scaffold up until it (`WorkSite.sites`).
  A building whose next size is already ordered stands finished for the show, then `NextScaffold`: dust hides all of it as the scaffold goes up.
- Machines that turn one thing into another (#955, Lucas 2027-01-01: one base): a line in shared `PROCESSORS` (`constants/processors.ts`: hours, what
  goes in, what comes out) and its `PROCESSOR_LOOK` (client `constants/processors.ts`), with `commands/processing.ts` the one rule (`porNaMaquina`,
  `pegarDaMaquina`, `PlacedPiece.batch`) and client `farm/Processors` the one show. One unit at a time, the stars of what went in, day and night, the
  game closed too; what is ready waits, nobody can steal it, and only an empty one goes back to the Bolsa. The press and the mayonnaise machine are
  there; a new one of the kind joins them, never a command of its own. (The monjolo, the nursery and the grinder work by other rules.)
- What waits ready in a place that made it shows in the one thought balloon, `world/ItemBalloon` (oven, stove, nursery, monjolo, workbench), never as a loose icon; a
  tap on the balloon fetches it with no bubbles. It shows to the farm's owner only (Lucas 2027-01-01): a visitor sees the place at work and its bar.
- Cooking (#263, #803, Lucas 2026-12-27 and 29; docs/design/cozinha.md, forno-a-lenha.md): the yard's oven and the kitchen's stove follow
  one rule, shared `commands/cooking.ts`, with one shape of recipe (`constants/recipe.ts`, up to three ingredients). A dish burns one lenha
  (each recipe's own `lenha`, 1 unless its line says otherwise, Lucas 2026-12-29; 0 = the fire stays out, only the sashimi, kept cheap as
  nothing else holds it back)
  and never energy, takes the cheapest units first, of any stars, has the stars of the worst, and gives XP as it is taken out
  (`cookingXp`: the dish's `work` x the XP per energy of the newest seed, no rested bonus). `COMMON_FISH` is any common fish; a rarer one goes in by its own name, only in the oven. Prices and `work` were approved as a
  table: a dish always sells for about 20 % over its ingredients sold apart (`recipe.test.ts`), so change them only with
  `tools/crops/oven-sim.ts` and the owner. On screen both are one component each, `farm/CookingPlace` (what flies in and out, balloon,
  caption), `farm/CookingFire` and `ui/RecipeBook`; `Oven` and `Stove` say only what differs (`COOKING_PLACE`). A new place to cook is
  another entry there. Ingredients with stars are named under the plank's label (`BagAction.note`, two lines), never by squeezing letters.
- Recipe books (Lucas 2027-01-02: the workbench like the oven and the stove): one look, `ui/bookView`; a place that makes things from recipes gives it its rows
  (`ui/RecipeBook` for dishes, `ui/MachineBook` for the bench), never a paper of its own. What goes in flies there by `farm/flyLoad`. The bench makes one machine at a time and
  shows a recipe not bought yet too, saying who has it.
- Satiety (Lucas 2027-01-01, it replaces the four hours between meals): the belly goes from 0 to 100 %. A dish fills 15 % plus 1 % for each point of its
  energy, 100 % empties in four hours, and one eats whenever the dish fits (`SATIETY`, shared `commands/meals.ts`: `satietyOf`, `satietyAt`, `msUntilDishFits`).
  The fixed 15 % keeps the better dish the better meal. The doc keeps only `satisfiedUntil`, when the belly is empty: read it through these. The sashimi is what the most is
  gained with: check any new dish or number against it (docs/design/cozinha.md).
- Queue of dishes (Lucas 2026-12-30, PlayerDoc v49 `cooking.stove|oven` `{level, dishes}`, shared `commands/cookingQueue.ts`): each place holds 1 dish,
  then 3 and 5 (`COOKING_STEPS`: réis only, bought in that place's sheet, there at once). One cooks at a time and the next starts by itself; a dish's
  `startedAt` and `readyAt` are settled as it goes in, so nothing has to run while the player is away. A finished one keeps its place until
  taken; ingredients and lenha are paid as it goes in. The balloon and the "Retirar" bubble take all that is ready and fits; one alone is
  taken in the sheet's Fila tab (`ui/QueuePage` says what each line is and does, `farm/QueueList` draws them). Lines instead of cells are the
  sheet's `SheetStage.rows`. With a dish on the fire the sheet stays open for the next one; only the first closes it for the show.
- Reactions (Lucas 2026-12-30: stickers only, never an animation of the farmer; in the seeds' arc): a tap on one's own farmer opens the five of
  `REACTIONS` (shared `constants/reactions.ts`), and the one picked shows over them for 2 s to everyone in the area. Free, on every map, nothing gained, and
  nothing they are at stops for it. Where the tap already had bubbles (a plot, a horse) those stay and "Reagir" joins them. `FARM_MSG.react` ->
  `BODY_DEED.react`, looks only; the server drops an unknown one or one sooner than `REACTION_MS`, the client's `ReactionPace` makes the next pick wait.
  Client `reactions/`: a new map makes a `SceneReactions` and asks its `choose` first of all. `Stickers` draws them over the light map, so
  never dark, and names keep off them. The arc and the rim follow a farmer who walks (`ActionBubbles.followFarmer`). The art is one sheet, `personagem_reacoes`, written by
  `tools/item-art/reacoes.ts`, with an icon each: a new sticker is one more there, a line in `REACTIONS` and a sound of its
  own that keeps its beat (`REACTION_SOUND`, `reacao_*`); everybody near hears it.
- Eating (Lucas 2026-12-29): "Comer" closes the Bolsa at once and the farmer tosses the dish up, catches it, takes one bite and it is gone
  (`farm/MealTime` is the flow, `farm/EatenDish` the dish, cycle `comer`, numbers in `constants/meals.ts`); whoever is near sees it too
  (`BODY_DEED.eat`, `farm/othersMeals`). It works on every map, friends' farms and the mine too (Lucas: no restriction of place): where a
  `FarmSession` plays it is the command `comerFornada`, elsewhere `MapRoom` answers `FARM_MSG.eat`; a new map makes `farm/mapMeals` and
  gives its Bolsa `eat`. The map waits meanwhile and what they were at goes on. Out of a bowl, a plate or a jar only the food goes up into the
  mouth and the dish stays whole, then goes at once in two small puffs: nobody bites the china, nor does it shrink (critic). The bite is heard
  by everyone near, `morder` from the hand and `saborear` out of dishware (`biteSoundOf`). A new dish is
  served unless it joins `EATEN_FROM_HAND` or `IN_JAR`. Its icon comes from `tools/item-art` (`pratos-*`, dishware in `louca.ts`). It is held at
  16 px, where whatever stands beside the dish sticks to it: such a dish gets a second icon without that, `<id>-na-mao` (`inHandIcon`).
- Online only (Lucas, 2026-12-07): no mode without the server, the farm included; a PWA may cache assets, nothing
  more. Online farm (M3): the server decides everything (Lucas, 2026-12-07, always): the client only sends intents
  (`PlayerCommand` in shared `commands/`), the server checks where the farmer stands (`checkPlace`: field, reach,
  well, box; `StepBudget` for walking speed and collisions) and runs the same rules on the GameStore doc. One Colyseus
  room per farm (`apps/server/src/rooms/`), on Fastify's server and port: seats come from `POST /api/rooms/farm`
  (session cookie), the WebSocket is under `/rooms`. The room state is render data only (farmers, plots); the owner
  gets `doc` on joining and then every `applied` command (time + dice rolls) or a `refused` one with the whole doc.
  The client plays through a `farm/FarmSession` (`net/OwnerFarmSession` predicts with
  shared `PredictedFarm` and rebuilds from every answer; `VisitorFarmSession` only walks, its HUD shows the
  visitor's own doc, which the server sends them on joining). A dropped connection keeps its seat for
  `SEAT_HOLD_SECONDS` (server `onDrop`); Colyseus reconnects on its own, the server sends the doc again
  with `answeredSeq` and the owner sends again only the commands after it (the server ignores a seq it already took;
  the client queues nothing while down). The scene stays; `net/ConnectionWatch` shows "Reconectando...". Only a
  lost seat reloads the farm. A second owner seat ends the first with `FARM_CLOSE.replaced` (no reconnect).
  `pnpm perf` walks alone and with 4 visitor bots (`apps/server/src/testing/visitorBots.ts`). A visit needs an accepted friendship with the
  owner (the seat route answers 403 `nao-e-amigo` otherwise, #167) and comes in at the farm's entrance, the `da-vila` spawn (Lucas 2026-12-16); dev builds may visit any farm (`?debug&visitar=<farm name>`). Every e2e plays online: `pnpm e2e:server` (real server on PGlite,
  Lucas 2026-12-07) + a dev-login preview of the client (`playwright.config.ts`).
- UI (Lucas, 2026-12-06): Phaser only, no web framework. Follow `docs/ui/ui-architecture.md`: one store watched by
  value (`store.watch`), feedback events for motion (`state/GameFeedback` -> `farm/FarmFeel`), and the small kit in
  `ui/kit/` (WoodSheet, CutPaper, Toast, FlyingIcons, feel). New screens are views fed to existing components.
- Audio: `audio/GameAudio` loads the farm's sounds in the background from the export's manifest (variants picked at
  random, ±1 semitone; plot work in a row climbs a pentatonic scale, `playInRow` + `SOUND_STREAK`); `audio/PlaceSoundscape` picks day/night music and the biome ambience by Brasília hour, `farm/FarmerSteps` the steps on every map. `playJingle` dips the music under a jingle.
- Light (Lucas, 2026-12-09, beauty pass step 1): atelier paints the sun into the art; at runtime `world/WorldLighting`
  multiplies the world by a screen light map (depth `LIGHT_MAP_DEPTH`, under names, bubbles and HUD): the Brasília
  hour's colour from `DAYLIGHT_KEYS` (`constants/lighting.ts`, golden morning, neutral midday, orange late afternoon,
  blue night) plus banded, dithered warm pools for the lights in `PIECE_LIGHTS` (art px from a piece's pivot; add a
  piece's windows, lamps or forge there when its art lands), and the hour's `glow` (how much brighter it makes each
  channel). The map is written at half strength and doubled by its blend (`world/lightBlend`), so a lamp or a low sun
  can pass the art's own brightness. Never add light over the world: added light greys the shadows and stops at the
  map's edge, which cut the crowns past it in two colours. Hidden at plain midday; redrawn only when the light or the view changes (flames step every 90 ms).
  What is lit asks `lighting.hour.lamps` (up in a storm by day too), never `hour.lights`, which is only the night's.
  Buildings Tio puts up (coop, barn) are lit by `farm/BuildingLights`, once finished: never while the scaffold stands.
  A house's light (`HOUSE_LIGHTS`) keeps off the pieces in front of it (`WorldLighting.coverWith`): a window's glow shrinks to clear them, and what is behind one is out.
  Debug builds: `?hora=21:30` shows that hour's light; `__ff2world.lighting()` reads it.
- Graphics levels (Lucas 2027-01-01: "baixo, médio, alto e ultra", internal, by themselves): how much is drawn is one line a level in `GRAPHICS_LOOK`
  (client `constants/graphics.ts`), and whatever can be drawn lighter or fuller reads `graphics.look` (`graphics/Graphics`) as it draws, never a rule or a
  device check of its own. Looks only: nothing a player must see to play may depend on it. What weighs on a phone is the size of the canvas
  (`canvasFit`), so that goes first: at normal zoom medium and low draw at the art's own size, which looks the same; from away every level has a canvas px to each art px,
  or eyes and outlines melt (critic). `GraphicsJudge` picks the level from the frames alone (`GRAPHICS_RULES`): under 24 fps it goes down at once, between
  24 and 45 it tries the lighter one once the player is free, and it goes up only as a map opens. What a level leaves out fades, never pops. Kept on the device, no setting for
  the player. Dev builds: `?grafico=low|medium|high|ultra`; scripted builds stay on high.
- Draw only what shows (2027-01-01): a picture as large as the screen costs a weak phone as much as the ground does. One that is mostly empty is drawn by the parts
  with something in them: `FilledBlocks` says which, `drawFilled` draws them (shadows, vignette, water). Nothing waits idle on the display list (`RainDrops` makes
  a drop as it rains), and `tools/pack-lit-pieces.ts` trims the empty rims of the `_sombra` frames.
- Moon (Lucas 2026-12-26: "luminosidade variada a noite"): the real moon of the date, worked out, never stored (shared `time/moon.ts`:
  `moonAt`, eight `MOON_PHASES`, lit on the left while it waxes, as seen from Brazil). A night key of `DAYLIGHT_KEYS` goes from
  `DARK_NIGHT` to `MOONLIT_NIGHT` (`moonlit`) by `moonlightOf(lit, cover)`: clouds and rain hide the moon under every phase
  (Lucas), a storm wholly, never below `DIMMEST_MOONLIGHT`. It also sets the night's shadows (`MOON_SHADOW`) and glints on water; rooms and the mine keep one night
  (`ROOM_MOONLIGHT`). Looks only. The clock's clear and few-clouds icons show the phase (`ui/hud/skyIcon`), the other night icons draw no moon. Debug `?lua=<phase>`,
  with `?tempo=limpo|nublado` for a sky that does not depend on the server's.
- Wind and life by day (Lucas, 2026-12-24): crops lean in waves that follow the wind (`world/plantWind`, `PLANT_SWAY`). Their
  quad is sheared as it is drawn, by whole art px (`world/leaningImage`), so it costs no draw and no art; what lies over
  a crop (tap outline, ice) leans with it by `leanWith`. `world/ChimneySmoke` puts smoke on the pieces in `CHIMNEYS` (add
  a new house's chimney there; none in a storm), `world/Butterflies` at most three over the flowers in view.
  Fireflies (looks only, not the porch jar's) shelter from the rain: fewer in a drizzle, none from medium rain on (`firefliesOutIn`).
- Every plant moves in the wind (Lucas 2026-12-29), on every map: a new plant or tree frame goes in `PIECE_LOOPS` (its sway drawn by atelier)
  or in `WIND_BENDS` (no art: `stillTo` is the pot or trunk that stands still, `give` how far
  and how fast the rest goes: the bigger the plant, the less and the slower, `GIVE`), and `plantsInWind.test.ts`
  fails without it. Bent ones are drawn in bands of rows moved by whole art px (`world/windBend`), by the wind of the scene as they are
  drawn (`windOver(scene)`, `world/SceneWind`), so what grows, is planted or moved registers nowhere. `PieceLayer` gives it to every
  piece; an image made elsewhere calls `bendInWind`, what lies over one `bendWith`, and a room's pieces `shelterFromWind`. A
  decoration's loop the wind drives goes in `WIND_DRIVEN`. What only partly sways (a flag, flowers in a planter, streamers) has a stack
  `art/anims/vento-*`: `move` or `shear` the drawn part where that leaves no hole, which never changes a colour; else draw it again
  (`set` of its `brisa`), with a `move` "parado" for the pivot and the retouches `art/anims/retoques/vento-*` that hold every hard
  pixel at one colour (critic: no grain on what stands still). Redo those retouches when the piece changes.
- Pieces lit by normal maps (Lucas, 2026-12-10, "cor com normal map" all day): atelier `export.delit` exports the
  pieces atlas as de-lit colour + normal map (`pecas_luz`, loaded under `pecas` by `world/litPiecesPack`). Every
  pieces-atlas object is lit (`world/PieceLighting`, owned by WorldLighting): our own `applyLighting`
  (`world/pieceLightShader`, swapped into Phaser's quad batch) adds a directional sun (`pieceSun`: the painted light
  at noon and all night, lower, turned and warmer towards the golden hours) to Phaser's lamps (lanterns and forge,
  `LAMP_LIGHTS`, colour through the night tint), takes it as a share of the painted light (`PAINTED_LIGHT`, must
  match the export), bands it in eighths and caps it. At the painted light a piece is its painted picture; black
  normals (glass, `@janela`) stay unlit. Foliage (a colour leading with green, `FOLIAGE`) takes only the sun's value,
  not its warm tint, and caps at 1.05, so leaves never turn pink or cream (critic). Copies of a piece that must stay flat (the tap rim) call `setLighting(false)`.
  A shader that reads `gl_FragCoord` gets the sharp canvas's own px (`view/hiDpiCanvas`), Phaser's lights and `uResolution` are art px:
  scale it by `artPxPerPixel` (the lamps slid over the walls with the camera from #642 until 2026-12-24).
- Painted water (Lucas 2026-12-24, "Pintura em tudo", client `world/water/`): a shader paints every stream (`PaintedWater`: farm,
  Rio da estrada, Morro) and the village fountain (`FountainWater`) over atelier's water tiles, looks only (the terrain still
  decides fishing and walking). `waterMap` reads the tiles once into one picture: distance to the shore, height of the bank above
  and what is mirrored there. `WaterPicture` paints at ART size, at most 12 times a second and one frame in three
  (`WATER_PICTURE.framesApart`: a slow device keeps its frames for the game) or when the view leaves the picture, and shows that
  picture in between: never work it out per screen px every frame (docs/perf/baseline.md). Only the strips with water are painted
  and shown (`WaterStrips`: water is about a quarter of the view), and `GroundLayer.leaveOut` stops drawing the tiles hidden
  under them. In the shader, an `if` costs a slow GPU both sides: end a loop with `break` when there is nothing left. The mirror follows the banks:
  every 400 ms `StandingMirror` looks over the named pieces-atlas images that stand (a flat piece is not mirrored; a bridge is
  listed in `MIRRORED_FLAT_PIECES` with its `MIRROR_FOOT_LINE`) and redoes only what changed; `MirroredPeople` stamps whoever
  walks by; flames of `PIECE_LIGHTS` near water get a column of light (`WATER_LAMP_LIGHT_OF` for coloured paper). A new map with
  water calls `PaintedWater.over` and its `update` after the light. The Morro's stream is polluted (`WATER_KINDS.foul`, Lucas
  2026-12-25): the water itself says why nobody fishes there, never a text; its sludge, foam and oil are a program of their own, so
  the clean waters pay nothing for them. Its little litter (`MORRO_LITTER`, piece `lixo`, `WaterLitter`) is looks only, never in the map nor
  tappable, and foam and oil go round it. Tones, bands and rings in `constants/water.ts`.
- Loop feedback (audit 01 P1): every answer to a touch starts at `aboveTouch` (`ui/kit/touchPoint.ts`); plot work
  shows its energy as a rising "-2" (`FloatingLabels`); a harvest's stars, XP (flies into the Nível) and a new Nível
  show on the server's answer, never from the prediction. A new Nível is a show (`ui/levelUp/LevelUpCelebration`, Lucas
  2026-12-11 "girassol"): once the "+XP" lands, the medal flies to the middle over sunflower rays (`SunRays`, painted in
  art px, dithered soft edges), its number rolls, the unlocks (shared `levelUnlocks`) pop out and fly to the Bolsa or the
  energy bar, the farmer hops; a tap hurries it. A thirsty crop (shared
  `isThirsty`: dry plot, not ripe) shows the `sede` drop over it and a drier tint (`farm/ThirstSigns`).
  The can's water shows as drops on the tool chip; it says "Regador vazio" when it runs dry, marks
  past its water are refused at once with a toast pointing to the well (`farm/workBudget.ts`), and drawing water
  squashes the well, splashes and says "Regador cheio".
- HUD (critique 04, Lucas 2026-12-10): no text where a picture says it. Top left the Nível medal with a gold XP ring
  (`levelShare`; the ring advances when the "+XP" lands; rested XP is a lime stretch after the gold, see the porch jar)
  and the energy bar in segments of 10 (number only on a tap or below 20 %, then it blinks amber); top right the réis pill and the sun/moon clock (Brasília hour); bottom centre
  the tool chip (tool in a niche, the can's drops or a seed's count, green check puts the tool down). `ui/FarmHud.ts`
  + `ui/hud/`, sizes in `constants/hud.ts`; frames are atelier `hud-*` screen scenes (tools/entry-ui.ts).
- Porch jar (#206, Lucas 2026-12-24, PlayerDoc v36): the hours away wait in `progress.jar` (shared `progress/rested.ts`:
  4 % of the level each, up to one level) as a butterfly each by day, a firefly by night, in the jar on the farmhouse porch.
  The hours in bed count too, the game open or not (Lucas 2026-12-25): `deitar` starts the time away and `acordar` ends
  it. It opens by itself when somebody waits in it, the owner is in the yard and nothing holds the screen
  (`FarmSections.isScreenHeld`; the tour waits for it, `takesStage`): `FARM_COMMAND.openJar` pours it into `restedXp` at once
  and `hud.holdRest` keeps the lime back until each of them lands at its end (`hud.limeEnd`). Under 5 % of the level
  nothing waits in the jar, the hours go straight to the pool; a harvest pours a closed jar first. Besides the bed, only a
  seat opening, held or closing with the farmer awake (`rooms/presence.ts`) moves `progress.seenAt`: the farm's `tick`
  runs with nobody home too, so it never does. Only harvests double (Lucas). The paper that says so shows at the first
  opening ever (`jar.told`), later only a tap on the jar explains. A doubled harvest shows the plant's own "+73 XP", then
  one of them touches it and brings "x2", or "+37" when the bonus ends in it (`FarmFeel`, `ui/kit/LabelFlight`). One sits
  by the ring where the lime ends for as long as it lasts (`RingSitter`). A visitor sees the jar empty. Client `jar/`:
  `PorchJar` decides when, `JarOpening` is the show, `JarGuests` those who wait, `jarFlight` the pure paths, numbers and
  words in `constants/porchJar.ts`. What belongs to a building hangs on it (`world/hangOnPiece`), so it moves along.
- The Bolsa button at bottom right hops and shows a green pip on arrival. `ui/BagPanel` hosts the mixed inventory
  and the farm and village shops (#280). `BagView.shop` uses the wood frame and paper of `CARPENTRY_SCENE` through
  `ui/bag/BagSheet`. Five columns fit three rows per page, four for the Bolsa and Baú. `shopModel.shopPages` keeps
  families together. Arrows and horizontal swipes visit the same pages. Selecting a cell updates the receipt.
  `ShopControls` draws the selected icon, name, optional description, unit and total or custom `detailsOf`,
  quantity selector and the single `actionOf` plank. The owner can choose Plantar for crop and tree seeds.
  `ShopInput` fires the action on a matching release. Only the minus and plus controls step on press and repeat
  while held. Tap the count to toggle one and maximum. Purchases start at one. Sales, transfers and smelting start
  at the available maximum. Moving off a control, losing focus or cancelling a pointer stops the repeat. Esc closes.
- A seed's "i" (Lucas 2026-12-26; Bolsa, crate and stall alike): `ui/bag/seedCard` tears the receipt off its facts, right to
  left. `TornPaper` moves the front, `tearPose` (pure) says where it is and what is left to do, `seedFacts` paints the sheet
  underneath into one picture, numbers in `constants/seedTear.ts`, art in the one scene `hud-ficha-rasgo` (pieces `rasgo-*`). How
  far it is torn (`TearState`) belongs to `ShopControls`: a purchase redraws the receipt and the tear goes on, a
  new quantity closes it so the total is seen (Lucas), a tap in the middle turns it back from there, another seed starts whole. A map that opens the Bolsa loads `SOUND.paperTears`
  and `SOUND.paperCloses`.
- `farm/SeedCrate` and `village/LurdinhaStall` share `farm/shopActions.buyAction` with the carpenter. The selector
  respects stock, stack limit, balance and free room. Tia's Sementes and Vender tabs send `stallBuy` and `stallSell`.
  Her seeds go from the newest one may buy to the oldest, then the silhouettes, the next to unlock first (`village/stallSeeds`, Lucas 2026-12-27).
  She buys only what is planted or picked (Lucas 2026-12-27) and Ana only fish (Lucas 2026-12-31, the third tab of her shop); all the rest that sells goes to Danilo or
  the gate's stall. Who buys on the spot is one line in shared `SPOT_BUYERS` (`village/stall.ts`): price, Malandro's bonus, hours, the sale itself
  (`stallSell {to}`) and the tab (`StallTrade.saleView`) are one for all, never a buyer's own.
  `stallUnitPrice` is everyone's price of one, rounded at the selected quality; `stallQuote` pays the sale.
- Trades (Lucas 2026-12-25, "na hora e somando"): one show for every place that sells or buys, future ones too; never a second one
  or a sheet held while things fly. The press calls `bag.awaitTrade()` (the plank stays held down), a refusal `bag.tradeRefused()`,
  and a yes `farm/shopFeedback`: `BagPanel.tradeDone` moves the sheet on at once (the other stacks close up, `ui/bag/closeUp`),
  the plank shows a check and is ready again after `TRADE_FEEL` (a double tap trades once; a stack that took the sold one's
  place is seen before it can be sold), and `ui/kit/ShopExchange` flies over it: a sale's item turns into coins in its cell, a
  purchase sends coins there and the item to the Bolsa. Trades in a row on one open sheet add up in one signed amount
  (`bag.tradeRow`, `ui/kit/changeRow`). Where the pay goes to a person or a board (forge, repairs, Ana's orders, recipes, order
  board) the coins fly there by `MONEY_FLIGHT` with the same plank; what is still being made says so on it
  (`bag.tradeGoesOn`). Reduced motion keeps the amount, the check and the sound.
- Money (Lucas 2026-12-24): every réis that comes in or goes out shows the same signed amount under the balance. A trade
  in a sheet uses `shopFeedback` (above); anything else (garden, repairs, forge, donation, orders, Danilo)
  calls `hud.showChange(±réis)`, with coins flying from or to `hud.coinCentre()`: a payment as the first coin leaves
  (balance, amount and coin at once), income as the first one lands. It shows on the server's yes, even if the sheet closed meanwhile. Never a floating text of its own.
- A tap on the Nível medal drops the menu (`ui/menu/GameMenu`, Lucas 2026-12-11) from it: the player's card (name,
  farm, Nível, XP), then a row each for Amigos, Ferramentas, Álbum de pesca, Wiki and Configurações: the sound (speaker on/off, Música/Ambiente/Efeitos/Voz volumes in 5 segments), the voice chat and "Sair da conta". Both sheets share
  `ui/kit/WoodSheet`. Sound settings (`state/SoundPrefs`, `audio/soundSettings`) are the one choice of the player's kept in the browser
  (localStorage, Lucas 2026-12-11); GameAudio.busVolume applies them, also to loops already playing.
- Garden growing (`farm/GardenGate` + `farm/GardenFence`, `GARDEN_GATE`): once paid, the view glides to the side that grows, the
  sign leads and the boards follow in one wave, the corner closes with the last landing (flash + title centred on the screen),
  then the view goes back to the farmer unless the player dragged it. Whoever stands where the fence lands hops out
  (`fenceHop`); with the map's edge or something solid there, server and client both use `clearFenceLanding` (nearest free
  spot outside with a way to the gate), so a garden against the front edge can still grow.
  A tap or key ends the show only once the fence closed. The server stands a hopped farmer at the landing at once, so until
  they land (`GardenGate.movesFarmer`) the client neither reports the position nor obeys corrections: else they teleport.
- Bubbles (Lucas, 2026-12-10): they spring up in place one after another, the chosen one bursts into paper specks,
  the rest shrink away (`BUBBLE_FEEL`); what was tapped is outlined while they are open (`interaction/TapOutline`:
  a rim around a piece's or crop's sprite, a diamond on a cell). A tap beside open bubbles only closes them.
- The phone's screen stays on while the game is in view, everywhere in it (Lucas 2026-12-31): `view/screenAwake`, the browser's Screen Wake Lock.
  What a phone suspends comes back by one path, `view/resumeOnInteraction` (every touch, and the page seen again): never listen for it apart.
- Client errors (Lucas, 2026-12-12): `debug/ErrorReporter` sends uncaught errors and rejections (max 10 a page) to
  `POST /api/client-errors`; servers that are not production log them as `[client-error]` (a phone's console is out of
  reach, and an error inside a frame stops Phaser's loop for good). Stacks are minified: map them with a sourcemap build
  of the same commit.
- Debug: `?debug` shows collision (F2 toggles) and exposes `window.__ff2` (used by e2e); `?perf` adds the perf probe.
  Dev-login builds take `?inicio=<u>,<v>`: the server starts the owner on that free ground point (`startAt` in the seat
  request, refused on blocked ground; never in production), so an e2e starts where it plays (`startingAt` in e2e/game.ts).
- E2e waits (Lucas, 2026-12-11): a slow runner must make a test longer, never red. Wait for state, never for ms: a walk
  by its progress (`walkTo` fails only when the farmer stands still while walking), the camera by frames
  (`cameraSettled`), a command by its answer (`pendingCommands`). No per-wait timeouts; the config's
  `TEST_HANG_GUARD_MS` is the one clock, a guard against hangs. Fixed waits only where the rule is a time (Colyseus'
  reconnect uptime, a held key). Check with `CI=1 taskset -c 0 pnpm e2e` (one core, slower than CI).
- Every rule or gameplay change gets a Vitest test. Record perf before and after optimizing (`docs/perf/baseline.md`).
- Test policy (Lucas, 2026-12-10): no redundant tests. A test must catch a breakage no other test catches. Rules,
  numbers and pure logic are Vitest tests. An e2e proves a player flow end to end (input -> scene -> server -> screen)
  that Vitest cannot: before adding one, find the spec that already walks that flow and extend it (one flow, one
  test). E2e runs on the desktop project; tag a test `PHONE_TAG` (`@phone`) only for touch or the upright layout.
