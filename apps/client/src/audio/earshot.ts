import type { Vec2 } from '@ff2/shared'
import { OTHERS_EARSHOT } from '../constants/audio'

/** How loud what somebody else does at `at` (tiles) is for a farmer standing at `ear`: 1 beside them, 0 out of earshot. */
export function loudnessAt(at: Vec2, ear: Vec2): number {
  const { wholeWithinTiles, silentFromTiles } = OTHERS_EARSHOT
  const tiles = Math.hypot(at.x - ear.x, at.y - ear.y)
  return Math.min(1, Math.max(0, (silentFromTiles - tiles) / (silentFromTiles - wholeWithinTiles)))
}
