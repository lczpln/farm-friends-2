import { brazilDayFrom } from '../time/brazilTime'
import { VILLAGE_OPEN_MINUTE } from '../village/villageNpcs'

/**
 * The day of what is ordered from an NPC: it turns when the village opens (05:00 Brasília, Lucas 2026-12-27), and with
 * it every order placed before comes in the mailbox (`deliverParcels`). One left before 05:00 comes that same morning.
 */
export function parcelDay(now: number): number {
  return brazilDayFrom(VILLAGE_OPEN_MINUTE / 60, now)
}
