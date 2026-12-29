import { HORSE_GOES_HOME_DAYS, HORSES, type HorseId, type HorseSheet } from '../constants/horses'
import { DAY_MS } from '../constants/time'
import { WALK_SPEED_TILES_PER_SECOND } from '../constants/movement'
import { FARM_REFUSAL } from '../farming/plots'
import type { EpochMs, HorsePlace, PlayerDoc } from '../player/PlayerDoc'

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
  /** Every horse of theirs is with Guilherme: he is who brings one. */
  horseInStable: 'horse-in-stable',
  /** No horse comes to where they are. */
  noHorsesHere: 'no-horses-here',
  noWhistle: 'no-whistle',
  whistleOwned: 'whistle-owned',
  /** The horseshoe is only for whoever has a horse of his, so many each. */
  needsHorse: 'needs-horse',
  horseshoeMost: 'horseshoe-most',
  notEnoughCarrots: 'not-enough-carrots',
  bagFull: FARM_REFUSAL.bagFull,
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

/** Where a horse that somebody called comes to wait. */
export function callHorse(doc: PlayerDoc, horse: HorseId, to: HorsePlace, now: EpochMs): void {
  const fromStable = doc.horses.out?.horse !== horse
  doc.horses.out = { horse, at: { ...to, came: { at: now, fromStable } } }
}

/** Whether the horse has waited so long for an owner who does not come in that it goes back to the stable by itself. */
export function goesHomeAlone(doc: Pick<PlayerDoc, 'horses' | 'progress'>, now: EpochMs): boolean {
  const away = now - (doc.progress.seenAt ?? now)
  return waitingPlace(doc) !== undefined && away >= HORSE_GOES_HOME_DAYS * DAY_MS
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
