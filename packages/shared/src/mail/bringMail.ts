import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { deliverLetters } from './letters'
import { deliverParcels } from './parcels'

/**
 * Puts in the mailbox everything due by now; returns how many envelopes came. `holdLetters`: Danilo brings the news
 * himself, on foot.
 */
export function bringMail(doc: PlayerDoc, now: EpochMs, holdLetters = false): number {
  return deliverParcels(doc, now) + (holdLetters ? 0 : deliverLetters(doc, now).length)
}
