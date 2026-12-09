import type { Biome } from '../account/biomes'
import {
  BIG_FISH_CM,
  BIG_FISH_FACTOR,
  FISH,
  NO_BAIT,
  PERFECT_CATCH_STEPS,
  PUBLIC_SPOT,
  QUALITY_CUTS,
  SIZE_BONUS_PER_PESCA,
  rodRank,
  type Bait,
  type Fish,
  type RodId,
  type SpotId,
} from './catalogue'

/**
 * A farm's own water fishes its biome's home spot (Lucas, 2026-12-09): rio the yard river, serra the corredeira (opens
 * at pesca 3), mata the lagoa (pesca 5). Campo farms have no water; they fish at the public river once it exists.
 */
export const HOME_SPOT_BY_BIOME: Readonly<Record<Biome, SpotId | null>> = {
  rio: 'rio',
  serra: 'corredeira',
  mata: 'lagoa',
  campo: null,
}

/** The weight of one fish's bites at a spot (0 = never bites there then). */
export function biteWeight(f: Fish, spot: SpotId, rod: RodId, night: boolean, pesca: number, bait: Bait): number {
  const w = f.spots[spot]
  if (!w || rodRank(f.rod) > rodRank(rod)) return 0
  if (spot === PUBLIC_SPOT && pesca < f.publicPesca) return 0
  const big = f.size[1] >= BIG_FISH_CM ? BIG_FISH_FACTOR[rod] : 1
  return w[night ? 1 : 0] * (bait.attracts[f.id] ?? 1) * big
}

/** Fish that bite at a spot, as [fish, share of bites], in catalogue order. */
export function bitePool(
  spot: SpotId,
  rod: RodId,
  night = false,
  pesca = 10,
  bait: Bait = NO_BAIT,
  fishList: readonly Fish[] = FISH,
): [Fish, number][] {
  const weighted = fishList.map((f): [Fish, number] => [f, biteWeight(f, spot, rod, night, pesca, bait)])
  const total = weighted.reduce((s, [, w]) => s + w, 0)
  return total ? weighted.filter(([, w]) => w).map(([f, w]) => [f, w / total]) : []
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

/** The size bonus a fisher brings: the pesca craft's +3 % per level, plus the bait's. */
export function sizeBonus(pesca: number, bait: Bait = NO_BAIT): number {
  return SIZE_BONUS_PER_PESCA * (pesca - 1) + bait.sizeBonus
}

/**
 * Where a landed fish falls in its species' size range, 0-1, from a uniform roll: u = r^(1 / (1 + bonus)), so a bonus
 * pushes it up (fishing-balance.md "Quality = size").
 */
export function sizeShare(roll: number, bonus: number): number {
  return roll ** (1 / (1 + bonus))
}

/** A fish's length in whole centimetres at a share of its range. */
export function sizeCm(f: Fish, share: number): number {
  return Math.round(f.size[0] + (f.size[1] - f.size[0]) * share)
}

/** The quality a size share gives (0 Comum - 3 Perfeito); a perfect catch lands one quality higher. */
export function sizeQuality(share: number, perfect: boolean): number {
  let quality = 0
  for (const cut of QUALITY_CUTS) if (share >= cut) quality += 1
  return Math.min(QUALITY_CUTS.length, quality + (perfect ? PERFECT_CATCH_STEPS : 0))
}
