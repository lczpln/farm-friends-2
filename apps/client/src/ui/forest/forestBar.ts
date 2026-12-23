import { FOREST_FULL_POOL } from '@ff2/shared'
import { FOREST_RANKING_LOOK } from '../../constants/forestRanking'

/** How the forest sign's bar reads: its segments, how many of them the forest fills now, and whether it is dry. */
export interface ForestBar {
  segments: number
  /** Filled segments, fractional: the last one fills part way. */
  filled: number
  /** Below half the full forest the leaves turn a dry brown. */
  dry: boolean
}

/** The pool of #319 as the bar shows it: capped at the full forest, and full when nobody touched the forest yet. */
export function forestBarOf(pool: number, untouched: boolean): ForestBar {
  const segments = Math.ceil(FOREST_FULL_POOL / FOREST_RANKING_LOOK.treesPerSegment)
  const shown = untouched ? FOREST_FULL_POOL : Math.max(0, Math.min(FOREST_FULL_POOL, pool))
  return { segments, filled: (shown / FOREST_FULL_POOL) * segments, dry: shown < FOREST_FULL_POOL / 2 }
}
