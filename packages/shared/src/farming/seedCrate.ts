import { shopPriceFor } from '../social/reputation'
import { CROPS } from '../items/crops'
import { cropOfSeed } from '../items/catalogue'
import { CROP_ROLE, type CropSheet } from '../items/types'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'
import { buySeed, FARM_REFUSAL, type FarmRefusal } from './plots'

/**
 * Tia Lurdinha's seed crate at the farm gate (#135, decided 2026-12-12): sells at any hour, at the village price, the
 * basic seeds without limit and a few seeds of the day, drawn at every Brasília midnight with the server's dice.
 */
export const SEED_CRATE = {
  /** Seeds unlocked at this Nível or below are the basic ones: always in the crate, no limit. */
  basicUpToLevel: 5,
  /** How many of the ladder's seeds the crate holds each day once the player has more to choose from. */
  dailyKinds: 3,
  /** And how many of the seeds with a role (#324), drawn apart so the ladder's keep the odds they always had. */
  dailyRoleKinds: 3,
  /** Units of each seed of the day, per player per day. */
  dailyStock: 20,
} as const

/** Whether a seed is one of the crate's basic ones (always there, no limit). */
export function isBasicCrateSeed(crop: CropSheet): boolean {
  return crop.unlockLevel <= SEED_CRATE.basicUpToLevel
}

/** The basic seeds this Nível may buy, in ladder order. */
export function basicCrateSeeds(level: number): CropSheet[] {
  return CROPS.filter((crop) => isBasicCrateSeed(crop) && crop.unlockLevel <= level)
}

/** Seeds the day's draw picks among: unlocked at this Nível and above the basic ones, in ladder order. */
export function dailyCrateCandidates(level: number): CropSheet[] {
  return CROPS.filter((crop) => !isBasicCrateSeed(crop) && crop.unlockLevel <= level)
}

/**
 * The seeds of the day for a Nível, in the crops' order: `dailyKinds` of the ladder's and `dailyRoleKinds` of the ones
 * with a role, each drawn at random among its own kind, or all of them while there are no more than that.
 */
export function drawDailyCrateSeeds(level: number, random: () => number): string[] {
  const candidates = dailyCrateCandidates(level)
  const isSteady = (crop: CropSheet) => crop.role === CROP_ROLE.steady
  const picked = new Set([
    ...drawKinds(candidates.filter(isSteady), SEED_CRATE.dailyKinds, random),
    ...drawKinds(
      candidates.filter((crop) => !isSteady(crop)),
      SEED_CRATE.dailyRoleKinds,
      random,
    ),
  ])
  return candidates.filter((crop) => picked.has(crop)).map((crop) => crop.seedId)
}

/** `count` different crops of the pool. Rolls the dice only when there is a choice. */
function drawKinds(pool: CropSheet[], count: number, random: () => number): CropSheet[] {
  if (pool.length <= count) return pool
  const picked: CropSheet[] = []
  for (let i = 0; i < count; i++) {
    const index = Math.min(pool.length - 1, Math.floor(random() * pool.length))
    picked.push(...pool.splice(index, 1))
  }
  return picked
}

/**
 * Brings the crate to the Brasília day of `now`: on a new day the seeds of the day are drawn for the player's Nível
 * then, each with a full stock. Returns whether a new day was drawn.
 */
export function settleSeedCrate(doc: PlayerDoc, now: EpochMs, random: () => number): boolean {
  const today = brazilDay(now)
  if (doc.seedCrate.day === today) return false
  const stock: Record<string, number> = {}
  for (const seedId of drawDailyCrateSeeds(doc.progress.level, random)) stock[seedId] = SEED_CRATE.dailyStock
  doc.seedCrate = { day: today, stock }
  return true
}

/** The seeds of the day still drawn for `now`'s day, or none while the crate waits for its midnight draw. */
export function dailyCrateStock(doc: PlayerDoc, now: EpochMs): Readonly<Record<string, number>> {
  return doc.seedCrate.day === brazilDay(now) ? doc.seedCrate.stock : {}
}

export function checkBuyFromCrate(doc: PlayerDoc, seedId: string, qty: number, now: EpochMs): FarmRefusal | null {
  const crop = cropOfSeed(seedId)
  if (!crop) return FARM_REFUSAL.noSeed
  if (!isBasicCrateSeed(crop)) {
    const left = dailyCrateStock(doc, now)[seedId]
    if (left === undefined) return FARM_REFUSAL.notInCrate
    if (left < qty) return FARM_REFUSAL.soldOut
  }
  return null
}

/** What `qty` of a seed cost this player at the crate and at the stall (#646). */
export function seedPriceFor(doc: PlayerDoc, seedId: string, now: EpochMs, qty = 1): number {
  return shopPriceFor(doc, cropOfSeed(seedId)?.seedPrice ?? 0, now, qty)
}

/** Buys `qty` of a seed from the crate at the village price (settles the day first: the draw may be due). */
export function buyFromCrate(
  doc: PlayerDoc,
  seedId: string,
  qty: number,
  now: EpochMs,
  random: () => number,
): FarmRefusal | null {
  settleSeedCrate(doc, now, random)
  const refusal =
    checkBuyFromCrate(doc, seedId, qty, now) ?? buySeed(doc, seedId, qty, seedPriceFor(doc, seedId, now, qty))
  if (refusal) return refusal
  const left = doc.seedCrate.stock[seedId]
  if (left !== undefined) doc.seedCrate.stock[seedId] = left - qty
  return null
}
