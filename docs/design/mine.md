# A Lavra, the shared mine

Status: **numbers approved by the owner, 2026-12-15** (issue #178). The code reads them from
`packages/shared/src/mine/constants.ts`; this page and that file say the same thing, and a test checks the odds.

## The mine

- **15 floors** in 3 bands of 5. The cart stops at floors **1, 6 and 11**.
- Opens at **Nível 4**, with a letter from Dona Cida.
- **10 rocks per floor**: 7 small (stone, copper) and 3 big (silver, gold). Farm rocks stay stone only.
- Rocks are drawn again at **05:00 Brasília**, with the village bell.
- A room holds up to **30 players per floor**; a second copy opens when it is full.
- **Passage rock**: 10 hits in total from everyone, 1 energy per hit.

## Rocks and tools

| | Hits | Yield | Pickaxe |
|---|---|---|---|
| Stone (small) | 2 | 1 to 3 | iron |
| Copper (small) | 2 | 1 to 2 | iron |
| Silver (big) | 4 | 1 to 2 | bronze (Nível 10) |
| Gold (big) | 4 | 1 | silver (Nível 15) |

- **2 energy per hit**; walking in the mine is free.
- XP per hit follows the game's side-work rule (`sideWorkXp`), as trees and farm rocks do: a big rock (4 hits) gives
  twice a small one and the XP grows with the Nível. There is no XP table.
- Ore does not sell at Danilo in the beta: it is only smelted into bars (#173).

## Ore odds by floor f (percent of the floor's rocks)

- copper = f ≤ 7 ? 20 + (f − 1) × 2.5 : 35 − (f − 7)
- silver = f < 4 ? 0 : f ≤ 5 ? 3 × (f − 3) : 6 + (f − 5) × 1.9
- gold = f < 9 ? 0 : 2 + (f − 9) × 1.67
- stone gets the rest

| Floor | 1 | 4 | 5 | 7 | 9 | 11 | 15 |
|---|---|---|---|---|---|---|---|
| Copper | 20 | 27.5 | 30 | 35 | 33 | 31 | 27 |
| Silver | 0 | 3 | 6 | 9.8 | 13.6 | 17.4 | 25 |
| Gold | 0 | 0 | 0 | 0 | 2 | 5.34 | 12.02 |

## In the code (issue #179)

- Map id `mina` (`maps/mina.tmj`, a small test floor: the real floors come with #180). Its door `para-vila` leads to the
  village spawn `da-mina`. No door of the farm or village leads to the mine yet, and the client has no mine scene, so
  nobody arrives there until #180 and #184.
- `MineRoom` (server): one room per floor copy, 30 players, rocks from `MINE_TEST_ROCKS` until #181. The blow is
  `mine-hit { seq, rockId }`: the server checks Nível, reach, pickaxe tier and energy (`hitMineRock`, shared), spends
  the hitter's energy, gives XP and puts the ore in the hitter's own doc, then answers `mine-hit-applied` or the farm's
  `refused` with the whole doc.
- Ores are items `minerio-cobre/prata/ouro` (kind `ore`, not sellable in the beta); stone is the farm's `pedra`.
- Not in #179: the daily draw of rocks (05:00), the passage rock, floors and the cart.
