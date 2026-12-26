import { shopPriceFor } from '../social/reputation'
import { CROPS } from '../items/crops'
import { cropOfSeed } from '../items/catalogue'
import type { CropSheet } from '../items/types'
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
  /** How many seeds of the day the crate holds once the player has more to choose from. */
  dailyKinds: 3,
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
 * The seeds of the day for a Nível, in ladder order: every candidate while there are at most `dailyKinds` of them
 * (Nível 6: none, 7-8: cenoura, 9-11: cenoura, amendoim and then girassol), else `dailyKinds` drawn at random. Rolls
 * the dice only when there is a choice.
 */
export function drawDailyCrateSeeds(level: number, random: () => number): string[] {
  const pool = dailyCrateCandidates(level)
  if (pool.length <= SEED_CRATE.dailyKinds) return pool.map((crop) => crop.seedId)
  const picked: CropSheet[] = []
  for (let i = 0; i < SEED_CRATE.dailyKinds; i++) {
    const index = Math.min(pool.length - 1, Math.floor(random() * pool.length))
    picked.push(...pool.splice(index, 1))
  }
  return picked.sort((a, b) => CROPS.indexOf(a) - CROPS.indexOf(b)).map((crop) => crop.seedId)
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
