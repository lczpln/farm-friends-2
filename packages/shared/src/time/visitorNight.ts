import { brazilClock, brazilDayFrom } from './brazilTime'
import { moonAt } from './moon'
import { seededRandom } from '../fishing/rhythm'

const ARRIVES_AT = 19
const LEAVES_AT = 5
export const NIGHT_VISITOR_CHANCE = 0.05
const DISTANT_HOWL_CHANCE = 0.35

/** The evening's date survives midnight. Visitors have shorter hours than the global night. */
export function visitorNight(now: number): number | undefined {
  const { hour } = brazilClock(now)
  if (hour >= LEAVES_AT && hour < ARRIVES_AT) return
  return brazilDayFrom(ARRIVES_AT, now)
}

export function werewolfNight(now: number): number | undefined {
  const night = visitorNight(now)
  if (night !== undefined && moonAt(now).phase === 'cheia') return night
}

/** A single draw keyed by farm and evening. Re-entry reproduces it even after a room restart. */
export function werewolfDraw(owner: string, night: number) {
  let seed = 0x4c4f424f ^ night
  for (let i = 0; i < owner.length; i++) seed = Math.imul(seed ^ owner.charCodeAt(i), 16777619)
  const random = seededRandom(seed)
  const appears = random() < NIGHT_VISITOR_CHANCE
  const howls = random() < DISTANT_HOWL_CHANCE || appears
  return { appears, howls, random }
}
