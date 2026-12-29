import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { isBridgeOpen } from '../repairs/repairPieces'
import { VILLAGE_NPC } from '../village/villageNpcs'
import { queueLetter, UNLOCK } from './letters'

/** In `story.seen` from the day she writes: a letter read is kept nowhere else. */
const WROTE = 'ana:carta-do-brejo'

/**
 * Ana hints at the way to the Brejo do Sapo once the bridge to the river is mended, at whatever Nível (Lucas
 * 2026-12-29). `since`: when it was mended, or now for a bridge mended before she had this to tell.
 */
export function queueBrejoLetter(doc: PlayerDoc, since: EpochMs): void {
  if (!isBridgeOpen(doc.repairs) || doc.story.seen.includes(WROTE)) return
  doc.story.seen.push(WROTE)
  queueLetter(doc, VILLAGE_NPC.ana, UNLOCK.brejo, since)
}
