import { brazilClock } from '../time/brazilTime'
import { VILLAGE_CLOSE_MINUTE, VILLAGE_NPCS, VILLAGE_OPEN_MINUTE, type VillageNpcId } from './villageNpcs'

/** Where an NPC means to be: inside their home (night), at their post, or out on their daily walk. */
export type NpcPlan = 'inside' | 'post' | 'stroll'

/** Minute of the Brasília day (0..1439). */
export function brazilMinuteOfDay(epochMs: number): number {
  const clock = brazilClock(epochMs)
  return clock.hour * 60 + clock.minute
}

/** Whether the village's people are out (5h to 19h). */
export function isVillageOpen(minuteOfDay: number): boolean {
  return minuteOfDay >= VILLAGE_OPEN_MINUTE && minuteOfDay < VILLAGE_CLOSE_MINUTE
}

/**
 * What an NPC means to do at a minute of the day. The walk starts at their stroll minute and lasts as long as the
 * loop takes; the room starts it and brings them back, so only its start is a plan here.
 */
export function npcPlanAt(npc: VillageNpcId, minuteOfDay: number): NpcPlan {
  if (!isVillageOpen(minuteOfDay)) return 'inside'
  return minuteOfDay === VILLAGE_NPCS[npc].strollMinute ? 'stroll' : 'post'
}
