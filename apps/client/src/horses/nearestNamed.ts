import { HORSE_NAME_NEAR_TILES, HORSE_NAME_STAYS_TILES } from '../constants/horses'

/**
 * Whose waiting horse shows its name of all those near: the nearest one only, as several names over a stable hide it.
 * The one on show (`shown`) stays until another is well nearer, so two side by side never take turns.
 */
export function nearestNamed(tilesAway: ReadonlyMap<string, number>, shown: string | undefined): string | undefined {
  let best: string | undefined
  let least = HORSE_NAME_NEAR_TILES
  for (const [owner, tiles] of tilesAway) {
    if (tiles > HORSE_NAME_NEAR_TILES) continue
    const counts = owner === shown ? tiles - HORSE_NAME_STAYS_TILES : tiles
    if (counts > least) continue
    best = owner
    least = counts
  }
  return best
}
