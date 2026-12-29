import { BUILD_ID } from '../constants/builds'
import type { Build, EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { VILLAGE_NPC } from '../village/villageNpcs'
import { queueBrejoLetter } from './brejoLetter'
import { deliverLetters, queueLetter, UNLOCK } from './letters'
import { deliverParcels } from './parcels'

/**
 * Puts in the mailbox everything due by now; returns how many envelopes came. `finished`: the works done since the last
 * time. `holdLetters`: Danilo brings the news himself, on foot.
 */
export function bringMail(doc: PlayerDoc, finished: readonly Build[], now: EpochMs, holdLetters = false): number {
  // Even if the farm wakes up days later, the next round after completion should have Patricia’s invitation.
  const firstCoop = finished.find((build) => build.what === BUILD_ID.coop4)
  if (firstCoop) queueLetter(doc, VILLAGE_NPC.patricia, UNLOCK.galinhas, firstCoop.readyAt)
  const bridge = finished.find(({ what }) => typeof what !== 'string' && what.repair === 'ponte')
  if (bridge) queueBrejoLetter(doc, bridge.readyAt)
  return deliverParcels(doc, now) + (holdLetters ? 0 : deliverLetters(doc, now).length)
}
