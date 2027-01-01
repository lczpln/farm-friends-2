import { BUILD_ID } from '../constants/builds'
import { bicaMorning } from '../farming/bica'
import { queueBrejoLetter } from '../mail/brejoLetter'
import { queueLetter, UNLOCK } from '../mail/letters'
import type { Build, EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { VILLAGE_NPC } from '../village/villageNpcs'
import { settleBuilds } from './builds'

/**
 * Finishes the works whose time has come, with all each one brings besides itself. The one way a work ends, on the farm
 * and in the village alike: Tio takes the next one as soon as he is back, whether the owner went home or not.
 */
export function finishWorks(doc: PlayerDoc, now: EpochMs): Build[] {
  const finished = settleBuilds(doc, now)
  for (const { what, readyAt } of finished) {
    if (what === BUILD_ID.coop4) queueLetter(doc, VILLAGE_NPC.patricia, UNLOCK.galinhas, readyAt)
    if (typeof what === 'string') continue
    if (what.repair === 'ponte') queueBrejoLetter(doc, readyAt)
    if (what.repair === 'bica') {
      // Mended after 05:00, it did not water that morning; the mornings since are still to come.
      const target = what.garden === 'second' ? doc.layout.secondGarden : doc
      if (target) target.bicaWateredAt = Math.max(target.bicaWateredAt ?? 0, bicaMorning(readyAt))
    }
  }
  return finished
}
