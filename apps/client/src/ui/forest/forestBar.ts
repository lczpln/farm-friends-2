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

/** The trees standing on the Morro as the bar shows them, capped at the full forest. */
export function forestBarOf(standing: number): ForestBar {
  const segments = Math.ceil(FOREST_FULL_POOL / FOREST_RANKING_LOOK.treesPerSegment)
  const shown = Math.max(0, Math.min(FOREST_FULL_POOL, standing))
  return { segments, filled: (shown / FOREST_FULL_POOL) * segments, dry: shown < FOREST_FULL_POOL / 2 }
}
