import { DONATION_AMOUNTS, VILLAGE_GOALS, type DonationAmount, type VillageGoalId } from '../constants/donation'
import { createDocUpgrader } from '../docs/upgradeDoc'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import type { PlayerDoc } from '../player/PlayerDoc'
import type { GoldenBookEntry } from './goldenBook'

/** The world doc key of the village everyone shares (GameStore world docs, saved in `world_docs`). */
export const VILLAGE_DOC_KEY = 'vila'
export const VILLAGE_DOC_VERSION = 3

/** What the whole village shares: the réis every player gave at the chapel's box, all time (#174), and its book (#175). */
export interface VillageDoc {
  v: typeof VILLAGE_DOC_VERSION
  donated: number
  /** The Golden Book: one line per player whose own total reached a tier (version 2). */
  goldenBook: GoldenBookEntry[]
  /** Number of milestones already unveiled across all rooms. Older villages have none. */
  unveiled: number
}

export function emptyVillageDoc(): VillageDoc {
  return { v: VILLAGE_DOC_VERSION, donated: 0, goldenBook: [], unveiled: 0 }
}

/** Reads a stored village doc of any known version (one step per old version, as for the player doc). */
export const upgradeVillageDoc = createDocUpgrader<VillageDoc>({
  kind: 'village doc',
  currentVersion: VILLAGE_DOC_VERSION,
  migrations: {
    // 1 -> 2: the Golden Book (#175). Donors before it are written on their next gift (their tier comes from the total).
    1: (doc) => ({ ...doc, goldenBook: [] }),
    2: (doc) => ({ ...doc, unveiled: 0 }),
  },
})

export function isDonationAmount(value: unknown): value is DonationAmount {
  return DONATION_AMOUNTS.includes(value as DonationAmount)
}

/** Why a donation is refused: the purse is short (the place is the room's check). */
export function checkDonation(doc: PlayerDoc, amount: DonationAmount): FarmRefusal | null {
  return doc.wallet.reis < amount ? FARM_REFUSAL.notEnoughMoney : null
}

/** Gives `amount` réis at the chapel's box: out of the purse, into the player's total and the village's. */
export function donate(doc: PlayerDoc, village: VillageDoc, amount: DonationAmount): FarmRefusal | null {
  const refusal = checkDonation(doc, amount)
  if (refusal) return refusal
  doc.wallet.reis -= amount
  doc.donated += amount
  village.donated += amount
  return null
}

/** Where the village stands on its goals: the one being filled and how far, or null once all are done. */
export interface VillageGoalProgress {
  goal: VillageGoalId
  /** Réis given towards this goal (after the ones before it). */
  given: number
  /** Réis this goal asks. */
  needed: number
}

/** The goal the village's total is filling now (each starts where the one before ends); null once all are done. */
export function villageGoalProgress(donated: number): VillageGoalProgress | null {
  let before = 0
  for (const goal of VILLAGE_GOALS) {
    if (donated < before + goal.reis) return { goal: goal.id, given: donated - before, needed: goal.reis }
    before += goal.reis
  }
  return null
}

/** One snapshot on arrival, or when this player completes a goal at the box. */
export interface VillageRestorations {
  restored: VillageGoalId[]
  announce: VillageGoalId[]
  unveil: VillageGoalId[]
}

export function restoredCount(donated: number): number {
  const next = villageGoalProgress(donated)
  return next ? VILLAGE_GOALS.findIndex((g) => g.id === next.goal) : VILLAGE_GOALS.length
}

/** Called synchronously on the shared documents so a second village room cannot claim the same ceremony. */
export function claimRestorations(village: VillageDoc, player: PlayerDoc): VillageRestorations {
  const restored = VILLAGE_GOALS.slice(0, restoredCount(village.donated)).map((g) => g.id)
  const announce = restored.slice(player.villageRestorationsSeen)
  const unveil = restored.slice(village.unveiled)
  if (announce.length) player.villageRestorationsSeen = restored.length
  if (unveil.length) village.unveiled = restored.length
  return { restored, announce, unveil }
}
