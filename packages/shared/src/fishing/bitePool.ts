import type { Biome } from '../account/biomes'
import { ROD_GROUP_WEIGHT, SIZE_BANDS, FISH, NO_BAIT, type Bait, type Fish, type RodId, type SpotId } from './catalogue'

/**
 * A farm's own water fishes its biome's home spot (Lucas, 2026-12-09): rio the yard river, serra the corredeira (opens
 * at Nível 5), mata the lagoa (Nível 12; spots open by Nível, #404). Campo farms have no water; they fish at the public river once it exists.
 */
export const HOME_SPOT_BY_BIOME: Readonly<Record<Biome, SpotId | null>> = {
  rio: 'rio',
  serra: 'corredeira',
  mata: 'lagoa',
  campo: null,
}

/** The weight of one fish's bites at a spot (0 = never bites there then). */
export function biteWeight(f: Fish, spot: SpotId, rod: RodId, night: boolean, bait: Bait): number {
  const w = f.spots[spot]
  if (!w) return 0
  return w[night ? 1 : 0] * (bait.attracts[f.id] ?? 1) * ROD_GROUP_WEIGHT[rod][f.rod]
}

/** Fish that bite at a spot, as [fish, share of bites], in catalogue order. */
export function bitePool(
  spot: SpotId,
  rod: RodId,
  night = false,
  bait: Bait = NO_BAIT,
  fishList: readonly Fish[] = FISH,
): [Fish, number][] {
  const weighted = fishList.map((f): [Fish, number] => [f, biteWeight(f, spot, rod, night, bait)])
  const total = weighted.reduce((s, [, w]) => s + w, 0)
  return total ? weighted.filter(([, w]) => w).map(([f, w]) => [f, w / total]) : []
}

/** Keep a lure if none of its target fish could bite. */
export function usesBait(bait: Bait, pool: readonly [Fish, number][]): boolean {
  return bait.id === 'minhoca' || pool.some(([fish]) => (bait.attracts[fish.id] ?? 1) > 1)
}

/** Picks the fish that bites from a pool with one roll in [0, 1). */
export function pickFish(pool: readonly [Fish, number][], roll: number): Fish | undefined {
  let left = roll
  for (const [fish, share] of pool) {
    if (left < share) return fish
    left -= share
  }
  return pool.at(-1)?.[0]
}

// Draw the size within the quality band, never the other way round.
export function sizeShare(roll: number, quality: number): number {
  const low = SIZE_BANDS[quality]!
  return low + roll * (SIZE_BANDS[quality + 1]! - low)
}

/** A fish's length in whole centimetres at a share of its range. */
export function sizeCm(f: Fish, share: number): number {
  return Math.round(f.size[0] + (f.size[1] - f.size[0]) * share)
}
