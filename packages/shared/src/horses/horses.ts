import { HORSES, type HorseId, type HorseSheet } from '../constants/horses'
import { WALK_SPEED_TILES_PER_SECOND } from '../constants/movement'
import { FARM_REFUSAL } from '../farming/plots'
import type { EpochMs, HorsePlace, PlayerDoc } from '../player/PlayerDoc'
import { shopPriceFor } from '../social/reputation'
import { isStallOpenAt } from '../village/stall'

/**
 * A player's horses (#888). One is out of Guilherme's stable at a time: ridden, or waiting where the player got off.
 * `out` is always replaced whole, so whoever keeps an old one can tell that it changed.
 */

export const HORSE_REFUSAL = {
  /** No horse of theirs waits on this map. */
  noHorse: 'no-horse',
  horseTooFar: 'horse-too-far',
  alreadyRiding: 'already-riding',
  notRiding: 'not-riding',
  /** What they asked for is done on foot. */
  onHorse: 'on-horse',
  horseOwned: 'horse-owned',
  horseNotOwned: 'horse-not-owned',
  stallClosed: FARM_REFUSAL.stallClosed,
  locked: FARM_REFUSAL.locked,
  notEnoughMoney: FARM_REFUSAL.notEnoughMoney,
} as const
export type HorseRefusal = (typeof HORSE_REFUSAL)[keyof typeof HORSE_REFUSAL]

const SHEET_BY_ID: ReadonlyMap<string, HorseSheet> = new Map(HORSES.map((horse) => [horse.id, horse]))

export function horseSheet(id: HorseId): HorseSheet {
  return SHEET_BY_ID.get(id)!
}

export function isHorseId(value: unknown): value is HorseId {
  return typeof value === 'string' && SHEET_BY_ID.has(value)
}

/** In tiles per second, on this horse; any other text (a farmer riding none has '') is on foot. */
export function moveSpeedOn(riding: string | undefined): number {
  return WALK_SPEED_TILES_PER_SECOND * (SHEET_BY_ID.get(riding ?? '')?.speed ?? 1)
}

/** The horse the player is on; undefined on foot. */
export function riddenHorse({ horses: { out } }: Pick<PlayerDoc, 'horses'>): HorseId | undefined {
  return out && !out.at ? out.horse : undefined
}

/** Where their horse waits; undefined while they ride it or it is in the stable. */
export function waitingPlace({ horses: { out } }: Pick<PlayerDoc, 'horses'>): HorsePlace | undefined {
  return out?.at ?? undefined
}

// --- Guilherme's shop -------------------------------------------------------------------------------------------------

/** Why this horse can't be bought now, for the shop's plank and the server alike. */
export function horseBuyBlock(doc: PlayerDoc, id: HorseId, now: EpochMs): HorseRefusal | null {
  const { nivel, reis } = horseSheet(id)
  if (doc.horses.owned.includes(id)) return HORSE_REFUSAL.horseOwned
  if (doc.progress.level < nivel) return HORSE_REFUSAL.locked
  if (doc.wallet.reis < shopPriceFor(doc, reis, now)) return HORSE_REFUSAL.notEnoughMoney
  return null
}

/** Buys a horse, which comes out to `stable` (the place before Guilherme's) for its new owner to get on. */
export function buyHorse(
  doc: PlayerDoc,
  id: HorseId,
  now: EpochMs,
  atPost: boolean,
  stable: HorsePlace,
): HorseRefusal | null {
  if (!atPost || !isStallOpenAt(now)) return HORSE_REFUSAL.stallClosed
  const block = horseBuyBlock(doc, id, now)
  if (block) return block
  doc.wallet.reis -= shopPriceFor(doc, horseSheet(id).reis, now)
  doc.horses.owned.push(id)
  doc.horses.out = { horse: id, at: { ...stable } }
  return null
}

/**
 * Guilherme brings one of the player's horses to `stable`, from the stable or from wherever it waits. The one that was
 * out, near or far, goes back to the stable by itself.
 */
export function takeHorse(
  doc: PlayerDoc,
  id: HorseId,
  now: EpochMs,
  atPost: boolean,
  stable: HorsePlace,
): HorseRefusal | null {
  if (!atPost || !isStallOpenAt(now)) return HORSE_REFUSAL.stallClosed
  if (!doc.horses.owned.includes(id)) return HORSE_REFUSAL.horseNotOwned
  if (riddenHorse(doc) === id) return HORSE_REFUSAL.alreadyRiding
  doc.horses.out = { horse: id, at: { ...stable } }
  return null
}

/** The horse that is out goes back to Guilherme's stable. */
export function stableHorse(doc: PlayerDoc): void {
  doc.horses.out = null
}

// --- Riding -----------------------------------------------------------------------------------------------------------

/** Gets on the waiting horse. Whether the player stands by it is for the server to say. */
export function mountHorse(doc: PlayerDoc): HorseRefusal | null {
  const { out } = doc.horses
  if (!out) return HORSE_REFUSAL.noHorse
  if (!out.at) return HORSE_REFUSAL.alreadyRiding
  doc.horses.out = { horse: out.horse, at: null }
  return null
}

/** Gets off: the horse waits at `at` until its owner comes back. */
export function dismountHorse(doc: PlayerDoc, at: HorsePlace): HorseRefusal | null {
  const horse = riddenHorse(doc)
  if (!horse) return HORSE_REFUSAL.notRiding
  doc.horses.out = { horse, at: { ...at } }
  return null
}
