import type { Biome } from '../account/biomes'
import {
  BIG_FISH_CM,
  BIG_FISH_FACTOR,
  FISH,
  NO_BAIT,
  PERFECT_CATCH_STEPS,
  QUALITY_CUTS,
  rodRank,
  type Bait,
  type Fish,
  type RodId,
  type SpotId,
} from './catalogue'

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
  if (!w || rodRank(f.rod) > rodRank(rod)) return 0
  const big = f.size[1] >= BIG_FISH_CM ? BIG_FISH_FACTOR[rod] : 1
  return w[night ? 1 : 0] * (bait.attracts[f.id] ?? 1) * big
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

/** Until every rod hooks every species, keep a lure if none of its target fish could bite. */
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

/** Bait changes the bite pool, never quality. Kept as the balance calculator's input. */
export function sizeBonus(_bait: Bait = NO_BAIT): number {
  return 0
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
