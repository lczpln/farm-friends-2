import { THEFT } from '../constants/theft'
import { addItem } from '../inventory/inventory'
import { fitsInBagAtAnyQuality } from '../inventory/bag'
import { cropById } from '../items/catalogue'
import { checkRipe, FARM_REFUSAL, rollRipeQuality, unitsLeft, type FarmContext } from '../farming/plots'
import { tileKey, type CropState, type DailyCount, type EpochMs, type PlayerDoc } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'

/**
 * Crop theft between friends (#191). A visiting friend takes THEFT.units from a ripe plot: the owner always keeps at
 * least one unit, each ripening can be robbed once, and both sides have daily caps (Brasília days). Newcomers are
 * protected for their first days (`steal.protectedUntil`). The unit keeps the stars its owner would get harvesting it
 * then (Lucas 2026-12-15). The server checks everything; the room runs `robPlot` on the owner's doc as a server command
 * and `receiveStolen` on the thief's.
 */

/** Why a theft cannot happen: farm refusals, since the owner's side runs as a farm command. */
export const THEFT_REFUSAL = {
  notRipe: FARM_REFUSAL.notRipe,
  nothingToSpare: FARM_REFUSAL.theftNothingToSpare,
  newcomer: FARM_REFUSAL.theftNewcomer,
  victimLimit: FARM_REFUSAL.theftVictimLimit,
  thiefLimit: FARM_REFUSAL.theftThiefLimit,
  busy: FARM_REFUSAL.theftBusy,
  /** The thief's Bolsa has no room for the unit (#410): the owner's plot is not touched. */
  bagFull: FARM_REFUSAL.bagFull,
} as const
export type TheftRefusal = (typeof THEFT_REFUSAL)[keyof typeof THEFT_REFUSAL]

/** What a theft took: one unit of the crop at the stars its owner would have got. */
export interface StolenUnit {
  itemId: string
  qty: number
  quality: number
}

/** A daily count as it stands today (0 when it was last counted on another day). */
export function countToday(count: DailyCount, now: EpochMs): number {
  return count.day === brazilDay(now) ? count.count : 0
}

/** Counts one more for today (starting again on a new Brasília day). */
export function countOne(count: DailyCount, now: EpochMs): void {
  const day = brazilDay(now)
  if (count.day !== day) {
    count.day = day
    count.count = 0
  }
  count.count += 1
}

/** Why nobody may rob this player now (newcomer, or robbed enough today), or null when they may be. */
export function victimRefusal(owner: PlayerDoc, now: EpochMs): TheftRefusal | null {
  if (now < owner.steal.protectedUntil) return THEFT_REFUSAL.newcomer
  if (countToday(owner.steal.lostToday, now) >= THEFT.perVictimDay) return THEFT_REFUSAL.victimLimit
  return null
}

/** Thefts this player may still do today. */
export function theftsLeft(thief: PlayerDoc, now: EpochMs): number {
  return Math.max(0, THEFT.perThiefDay - countToday(thief.steal.takenToday, now))
}

/** Whether a crop can spare a unit: robbed no time this ripening and with more units than a theft takes. */
export function canSpare(crop: CropState): boolean {
  const sheet = cropById(crop.cropId)
  return sheet !== undefined && (crop.stolen ?? 0) === 0 && unitsLeft(crop, sheet) > THEFT.units
}

/** Why `thief` may not take from the owner's plot (u, v) now, or null when they may. */
export function checkTheft(owner: FarmContext, thief: PlayerDoc, u: number, v: number): TheftRefusal | null {
  if (checkRipe(owner, u, v)) return THEFT_REFUSAL.notRipe
  if (!canSpare(owner.doc.tiles[tileKey(u, v)]!.crop!)) return THEFT_REFUSAL.nothingToSpare
  if (theftsLeft(thief, owner.now) === 0) return THEFT_REFUSAL.thiefLimit
  if (!thiefHasRoom(owner, thief, u, v)) return THEFT_REFUSAL.bagFull
  return victimRefusal(owner.doc, owner.now)
}

/** Whether the unit of the owner's ripe plot (u, v) fits the thief's Bolsa, whatever its stars. */
export function thiefHasRoom(owner: FarmContext, thief: PlayerDoc, u: number, v: number): boolean {
  const crop = owner.doc.tiles[tileKey(u, v)]?.crop
  return crop !== null && crop !== undefined && fitsInBagAtAnyQuality(thief, crop.cropId, THEFT.units)
}

/**
 * The owner's side of a theft (a server command, so the owner's screen replays it): the plot's crop gives a unit less,
 * the day's count of thefts suffered goes up, and while the owner is away Danilo's note learns who took what.
 */
export function robPlot(
  owner: FarmContext,
  u: number,
  v: number,
  thiefName: string,
  ownerAway: boolean,
): StolenUnit | TheftRefusal {
  if (checkRipe(owner, u, v)) return THEFT_REFUSAL.notRipe
  const tile = owner.doc.tiles[tileKey(u, v)]!
  const crop = tile.crop!
  if (!canSpare(crop)) return THEFT_REFUSAL.nothingToSpare
  const refusal = victimRefusal(owner.doc, owner.now)
  if (refusal) return refusal
  const sheet = cropById(crop.cropId)!
  const quality = rollRipeQuality(owner, tile, sheet)
  crop.stolen = (crop.stolen ?? 0) + THEFT.units
  countOne(owner.doc.steal.lostToday, owner.now)
  if (ownerAway) noteTheft(owner.doc, thiefName, sheet.id)
  return { itemId: sheet.id, qty: THEFT.units, quality }
}

/** The thief's side: the unit lands in their bag and counts towards their day. */
export function receiveStolen(thief: PlayerDoc, unit: StolenUnit, now: EpochMs): void {
  addItem(thief.inventory, unit.itemId, unit.qty, unit.quality)
  countOne(thief.steal.takenToday, now)
}

/** Danilo's note was read: its theft lines are gone. */
export function readTheftNote(doc: PlayerDoc): void {
  doc.steal.robbed = []
}

/** One line per thief and crop: a second theft of the same adds to its count. */
function noteTheft(doc: PlayerDoc, name: string, itemId: string): void {
  const line = doc.steal.robbed.find((note) => note.name === name && note.itemId === itemId)
  if (line) line.qty += THEFT.units
  else doc.steal.robbed.push({ name, itemId, qty: THEFT.units })
}
