import { HORSE_WHISTLE } from '../constants/horses'
import { countOf } from '../inventory/inventory'
import type { EpochMs, HorsePlace, PlayerDoc } from '../player/PlayerDoc'
import { canHorseEnter } from './horsePlaces'
import { callHorse, HORSE_REFUSAL, type HorseRefusal } from './horses'

/**
 * Why blowing the whistle would bring no horse (#888), for the Bolsa's plank and the server alike. `area`: the map or
 * building the player is in; `isVisit`: on a friend's farm. Where a horse may come is the one rule riding follows too.
 */
export function whistleBlock(doc: PlayerDoc, area: string, isVisit = false): HorseRefusal | null {
  if (countOf(doc.inventory, HORSE_WHISTLE.itemId) === 0) return HORSE_REFUSAL.noWhistle
  if (!canHorseEnter(area, isVisit)) return HORSE_REFUSAL.noHorsesHere
  const { owned, out } = doc.horses
  if (owned.length === 0) return HORSE_REFUSAL.noHorse
  if (!out) return HORSE_REFUSAL.horseInStable
  return out.at ? null : HORSE_REFUSAL.alreadyRiding
}

/** The horse that waits somewhere comes running to `beside`, near whoever whistled. */
export function blowWhistle(
  doc: PlayerDoc,
  now: EpochMs,
  area: string,
  beside: () => HorsePlace,
  isVisit = false,
): HorseRefusal | null {
  const block = whistleBlock(doc, area, isVisit)
  if (block) return block
  callHorse(doc, doc.horses.out!.horse, beside(), now)
  return null
}
