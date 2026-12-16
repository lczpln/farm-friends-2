import { MINE_ORE } from './constants'
import type { MineRock } from './mineRocks'

/**
 * Placeholder rocks of the simple test map `mina` (#179): one of each ore a few tiles from the way in. The real floors
 * draw their rocks from the ore odds (#181); until then every floor shows these.
 */
export const MINE_TEST_ROCKS: readonly MineRock[] = [
  { id: 1, ore: MINE_ORE.stone, x: 8, y: 7 },
  { id: 2, ore: MINE_ORE.copper, x: 11, y: 7 },
  { id: 3, ore: MINE_ORE.silver, x: 8, y: 11 },
  { id: 4, ore: MINE_ORE.gold, x: 11, y: 11 },
]
