import {
  advanceCauso,
  CAUSO_MEMORY,
  HOUR_MS,
  isInteriorMap,
  isThunderstorm,
  MAP_ID,
  settleEnergy,
  type LightningNotice,
  type PlayerDoc,
  type SkyReading,
} from '@ff2/shared'
import { SKY_CHECK_MS } from './skyFeed'

/**
 * The lucky lightning fills the whole energy bar (Lucas 2027-01-01): it is too rare to weigh on the balance.
 * One chance per outdoor weather check during a storm (250 storm minutes on average until the first strike).
 */
export const LIGHTNING_CHANCE = 0.002
export const LIGHTNING_COOLDOWN_MS = HOUR_MS
const CAUSO = 'raio-de-sorte'

// A room change must not buy another roll. Only actual strikes need a save write.
const lastRoll = new WeakMap<PlayerDoc, number>()

export function tryLightning(
  doc: PlayerDoc,
  area: string,
  sky: Pick<SkyReading, 'rainMm' | 'storm'> | undefined,
  now: number,
  random: () => number,
): LightningNotice | undefined {
  if (!sky || !isThunderstorm(sky) || isInteriorMap(area) || area === MAP_ID.mine || doc.energy.sleep) return
  const last = doc.story.lastLightningAt
  if (last !== undefined && now - last < LIGHTNING_COOLDOWN_MS) return
  const roll = lastRoll.get(doc)
  if (roll !== undefined && Math.floor(roll / SKY_CHECK_MS) === Math.floor(now / SKY_CHECK_MS)) return
  lastRoll.set(doc, now)
  if (random() >= LIGHTNING_CHANCE) return

  doc.story.lastLightningAt = now
  advanceCauso(doc, CAUSO, CAUSO_MEMORY[CAUSO])
  const { energy } = doc
  settleEnergy(energy, now)
  const before = Math.floor(energy.current)
  energy.current = energy.max
  return { energy: Math.floor(energy.current) - before }
}
