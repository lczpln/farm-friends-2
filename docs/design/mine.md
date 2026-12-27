# A Lavra, the shared mine

Status: **numbers approved by the owner, 2026-12-15** (issue #178). The code reads them from
`packages/shared/src/mine/constants.ts`; this page and that file say the same thing, and a test checks the odds.

## The mine

- **30 floors** in 6 bands of 5 (Lucas 2026-12-26; 15 before). The cart stops at floors **1, 6, 11, 16, 21 and 26**.
- Opens at **Nível 4**, with a letter from Dona Cida.
- **10 rocks per floor**, each drawing its ore from the floor's odds below and, apart from it, its size: 4 in 10 are big,
  whatever they hold (Lucas 2026-12-26; before, the size followed the ore). Farm rocks stay stone only.
- Rocks are drawn again at **05:00 Brasília**, with the village bell.
- A room holds up to **30 players per floor**; a second copy opens when it is full.
- **Passage rock**: 10 hits in total from everyone, 1 energy per hit.

## Rocks and tools

A small rock (Lucas 2026-12-26: the harder the ore the more hits, and a better pickaxe needs fewer):

| | ferro | bronze | prata | ouro | diamante | Yield | Pickaxe |
|---|---|---|---|---|---|---|---|
| Stone | 2 | 1 | 1 | 1 | 1 | 1 to 3 | ferro |
| Copper | 3 | 2 | 1 | 1 | 1 | 1 to 2 | ferro |
| Silver | - | 4 | 3 | 2 | 1 | 1 to 2 | bronze (Nível 10) |
| Gold | - | - | 5 | 4 | 3 | 1 | prata (Nível 22) |
| Amethyst | - | - | 6 | 5 | 4 | 1 | prata (Nível 22) |
| Imperial topaz | - | - | - | 7 | 6 | 1 | ouro (Nível 41) |
| Diamond | - | - | - | 12 | 11 | 1 | ouro (Nível 41) |

- `hitsToBreak`: the ore's hits (`MINE_ORE_HITS`) less one per pickaxe tier above the weakest that breaks it, never
  below 1. A **big rock** always adds 2 hits and gives 1 unit more (`MINE_BIG_ROCK_ADDS`).
- A rock a player broke is kept as `BROKEN_ROCK_HITS`, not as its blows, so a pickaxe forged the same day never turns a
  cracked rock into a broken one that gave nothing: its next blow breaks it.

- **2 energy per hit**; walking in the mine is free.
- XP per hit follows the game's side-work rule (`sideWorkXp`), as trees and farm rocks do: more hits give
  more XP and the XP grows with the Nível. There is no XP table.
- **Every ore and bar sells** (Lucas 2026-12-27), to Danilo and at the gate's stall; Tia Lurdinha buys only what is
  planted or picked (`lurdinhaBuys`). Dona Cida asks ore on the village's order board (`oreWanted`), inside the board's daily budget.

  | | Ore | 2 ores + Dona Cida's fee (`SMELT_FEE`) | Bar |
  |---|---|---|---|
  | Copper | 15 | 30 + 20 = 50 | 55 |
  | Silver | 50 | 100 + 100 = 200 | 220 |
  | Gold | 2,000 | 4,000 + 500 = 4,500 | 4,700 |

  Copper must beat plain stone per energy with every pickaxe (over 13.4 réis). Silver is held by the third-of-a-day rule below:
  at Nível 22 gold and gems already take 31 % of a casual day. The best band cleared alone gives, sold as ore / as bars: Nível 10
  34 / 41 %, Nível 16 8 / 9 %, Nível 22 33 / 35 %, Nível 30 17 / 18 %, Nível 41 20 / 20 %.
- **Gold ore sells** since the beta (owner
  2026-12-17, #181): it opens at Nível 22 with the prata pickaxe and nothing spends gold before the gold tools at
  Nível 35, so `minerio-ouro` sells for `GOLD_ORE_SELL_PRICE` (2,000 réis). Rule: from Nível 22 to 35 the
  best mine trip for gold (only big gold rocks, 7 blows of 2 energy for 2 ores = 286 réis per energy; 333 with the ouro pickaxe) pays less per energy
  than a plain harvest of the newest seed (`newestSeedReisPerEnergy`: Nível 22 tomate 457, 26 morango 547,
  30 milho-pipoca 590, 35 cebola 613). `orePrice.test.ts` checks it.
- **Diamonds forge the diamond tools** (Lucas 2026-12-27: 5 each, economy-balance.md); the pickaxe, Nível 50, opens no new
  ore. **All gems sell, amethyst and topaz only that for now** (Lucas 2026-12-26): amethyst 2,400, imperial topaz 3,600, diamond 8,000
  (`GEM_SELL_PRICE`). The same rule holds for the best rock of each (a big diamond with the ouro pickaxe: 28 energy for
  16,000 = 571 per energy, against 637 for the garden at Nível 41), and clearing a band alone pays at most a third of a
  casual day: floors 26-30 take 117 energy for 18,800 réis at Nível 22 (30 % of the day) and 158 for 38,100 at Nível 41
  (19 %). `bandIncome` works it out; the same test checks it.

## Ore odds by floor f (percent of the floor's rocks)

- copper = f ≤ 7 ? 20 + (f − 1) × 2.5 : 35 − (f − 7)
- silver = f < 4 ? 0 : f ≤ 5 ? 3 × (f − 3) : 6 + (f − 5) × 1.9
- gold = f < 9 ? 0 : 2 + (f − 9) × 1.67
- from floor 16 on, each share goes evenly from its first floor to floor 30 (`DEEP_ODDS`): copper 26 to 18, silver 25,
  gold 10 to 5, amethyst 3 to 7, topaz (from 21) 2 to 5, diamond (from 26) 1 to 2
- stone gets the rest

| Floor | 1 | 4 | 5 | 7 | 9 | 11 | 15 | 16 | 21 | 26 | 30 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Copper | 20 | 27.5 | 30 | 35 | 33 | 31 | 27 | 26 | 23.1 | 20.3 | 18 |
| Silver | 0 | 3 | 6 | 9.8 | 13.6 | 17.4 | 25 | 25 | 25 | 25 | 25 |
| Gold | 0 | 0 | 0 | 0 | 2 | 5.34 | 12.02 | 10 | 8.2 | 6.4 | 5 |
| Amethyst | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 4.4 | 5.9 | 7 |
| Topaz | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 3.7 | 5 |
| Diamond | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 2 |

## In the code (issue #179)

- Map id `mina`, played on one Tiled map per band of five floors (#180): `maps/mina-1.tmj` (floors 1-5),
  `mina-2.tmj` (6-10) and so on to `mina-6.tmj` (26-30), written by `pnpm map:mine` (tools/make-mine-map.ts) on the dark
  `pedra-mina` stone. Each is a cave block: slate walls along the back edges, the bank under the front edges, outcrops
  that differ by band, zones `rochas` (where the day's rocks may stand, #181) and `escada` (where the stair may open,
  #183, never sharing a cell with a rock zone; `pnpm check:maps` checks both are free and walkable), standing torches
  (`tocha`), and a three-tile stone ledge beyond the front bank. Its door `para-morro` leads back to the Morro's spawn
  `da-mina`. Only floor 1 keeps the ledge and the door (Lucas 2026-12-27): on every other floor shared `withoutWayOut`
  takes them off the band's map and closes the bank, and one goes back up by the cart, which stands on every floor.
  Arrivals through the mouth or a stair stand just inside the front edge. Cart stops retain their own spawn.
  The slate and stalagmites have no footprint: the back wall band and a blocker under each outcrop stop movement.
  Brown stone is what breaks, blue-grey stone is the cave: no brown boulder may stand there as scenery.
  Tall stalagmites block, low ones do not. The deep bands' crystals (`zona-mina-ametista|topazio|diamante`) grow only at
  the foot of the wall and glow (`PIECE_LIGHTS`); on the open floor they would read as gems to break. A tap rings one (Lucas 2026-12-26):
  a note of its own and a glint, from anywhere, no bubbles, nothing gained; the others on the floor hear it (`mine-ring`). The cart and track share
  `mina-cacamba.glb`, with the wheels drawn over static two-tile rail sections running towards the wall along -u.
  Shared `mineMapFileOfFloor` picks the file. Dev-login builds can enter with `?debug&mina=<floor>`.
- Light (Lucas 2026-12-17): no day and night underground. Each floor has one fixed light (client `constants/mine.ts`
  `mineLightOfFloor`): always fairly dark with the torches lit, darker by band; only the first floor gets a little
  daylight around the ledge. The HUD clock still shows the Brasília hour.
- The day's rocks (#181, shared `mine/rockDraw.ts`): `drawMineRocks(floor, mineDay, mineRockCells(map))` shuffles the
  cells of the `rochas` zones with a dice seeded by the mine day and the floor (`mineDrawSeed`), so every copy of a floor
  and every restart draws the same rocks; each rock rolls its ore by `oreOdds` and takes the first cell keeping
  `MINE_ROCK_SPACING` from the others (2.2 tiles next to a big rock). Rocks block no walking.
- `MineRoom` (server): one room per floor copy, 30 players; draws the day's rocks on creating and again when the mine
  day turns (checked every minute and on every blow). The room state
  holds only what is the same for everyone (players, each rock's ore and place). The blow is `mine-hit { seq, rockId }`
  (seq as on the farm: a repeat is ignored, a gap sends the doc): the server checks Nível, whether this player already
  broke the rock today, reach, pickaxe tier and energy (`hitMineRock`, shared), spends the hitter's energy, gives XP
  and puts the ore in the hitter's own doc, then answers `mine-hit-applied` or the farm's `refused` with the whole doc.
- Each player's day is in their doc (`PlayerDoc.mine`, version 7): the mine day (`mineDay`, a Brasília day turning at
  05:00) and their blows per rock (`mineRockKey(floor, rockId)`). A rock at its hits to break is gravel for that
  player only; leaving, coming back or another copy of the floor gives no fresh rocks.
- Ores are items `minerio-cobre/prata/ouro` (kind `ore`); stone is the farm's `pedra`.
- Client (#181): `mine/MineRocks` stands the room's rocks (crack from half the blows, gravel once this player broke
  one, the farm's RockMarks), `mine/MineMining` sends the farmer with the farm's WildWork and lands each blow as
  `mine-hit` (energy and the blow mirrored in the doc until the answer, never the ore), each blow looks like the
  farm's (WildEffects.rockHit: squash, camera knock, hit-stop; Lucas 2026-12-18: the same on farm and mine),
  `mine/MineRockFeel` adds the weak-pickaxe glance and the ore lump hopping out with "+2 cobre" before it flies to the Bolsa;
  the farm's FarmFeel shows "-2", the Bolsa and the Nível.
- Passage rock and stair (#183, shared `mine/passage.ts`): every floor but the deepest draws one spot a mine day in its
  `escada` zones (`drawPassageSpot`, seeded by day and floor apart from the rocks' draw; stair and rock zones never
  share a cell, so the stair never opens under an ore rock). Its blows are everyone's: the world doc `mina`
  (`MineDoc.passages` by floor: day + hits, `mineDocOf` on the server) sums them over every copy of the floor and
  survives a restart; `mine-passage-hit { seq }` (the rocks' seq) spends 1 energy, gives side-work XP and no ore
  (`hitPassageRock`); PASSAGE_ROCK.hits of them open the stair for the whole floor until the 05:00 draw. The room
  state `passage` (`here`, spot, `hits`, `open`, `hitters` struck in the last 3 s of this copy) is read again every
  250 ms. `mine-descend` by the open stair (`checkDescend`) sets `PlayerDoc.mine.floor` (the floor the seat route
  uses) to the next floor and the player at its `da-vila` spawn, answered as TRAVEL_MSG.traveled with door
  `escada-abaixo`. Client `mine/MinePassage`: the `pedra-passagem` piece with its crack light (PIECE_LIGHTS
  `passageCrack`), `mine/PassageBar` (the theft bar's paper, blue fill, "3 batendo"), the break played in code
  (`PASSAGE_BREAK_FEEL`: strain, flash, chips and dust, pieces sinking, 2 px camera shake for 200 ms, `pedra_quebra`,
  "A passagem abriu!"), then `pedra-passagem_quebrada` popping up with "Descer".
- Not in #179/#180/#181/#183: the mine mouth and the cart (#184).
- The mouth (#184) stands on the Morro de todos, in a clearing past the bridge (Lucas 2026-12-26; it was at the end of
  the serra lane in Vila do Sino): one more reason to go there, and the hill was cut to feed this mine (`game-design.md`
  section 7). `maps/morro.tmj` is edited by hand: door `para-mina`, spawn `da-mina`. Five of its 200 trees moved to make room and
  kept their ids; trees players had planted there move to the nearest free grass (`ForestHill.makeWayForTheMap`).
