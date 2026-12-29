import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account/characterLook'
import { HORSE_ID, HORSES } from '../constants/horses'
import { WALK_SPEED_TILES_PER_SECOND } from '../constants/movement'
import { REPUTATION_MAX } from '../constants/player'
import { createPlayerDoc } from '../player/createPlayerDoc'
import type { HorsePlace } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'
import {
  buyHorse,
  dismountHorse,
  HORSE_REFUSAL,
  horseSheet,
  mountHorse,
  moveSpeedOn,
  riddenHorse,
  takeHorse,
  waitingPlace,
} from './horses'

const brazilAt = (hour: number) => Date.UTC(2026, 11, 29, hour + 3)
const NOON = brazilAt(12)
const STABLE: HorsePlace = { mapId: 'vila', x: 10.5, y: 20.5, facing: 'down', owner: 'Bento' }
const AT_THE_RIVER: HorsePlace = { mapId: 'rio-estrada', x: 3.5, y: 4.5, facing: 'left', owner: 'Bento' }
const { pony, colt, quarterHorse } = HORSE_ID

function farmer(level: number, reis = 1_000_000) {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'vila', x: 1, y: 1 },
    now: NOON,
  })
  doc.progress.level = level
  doc.wallet.reis = reis
  return doc
}

/** Somebody with the pony and the colt, on foot, with the colt waiting before the stable. */
function owner() {
  const doc = farmer(21)
  expect(buyHorse(doc, pony, NOON, true, STABLE)).toBeNull()
  expect(buyHorse(doc, colt, NOON, true, STABLE)).toBeNull()
  return doc
}

describe('horses (#888)', () => {
  it('each horse unlocks later, costs more and runs faster than the one before', () => {
    for (const [index, horse] of HORSES.entries()) {
      const before = HORSES[index - 1] ?? { nivel: 1, reis: 0, speed: 1 }
      expect(horse.nivel).toBeGreaterThan(before.nivel)
      expect(horse.reis).toBeGreaterThan(before.reis)
      expect(horse.speed).toBeGreaterThan(before.speed)
    }
  })

  it('rides at the speed of the horse, and walks on none', () => {
    expect(moveSpeedOn(quarterHorse)).toBe(2 * WALK_SPEED_TILES_PER_SECOND)
    expect(moveSpeedOn('')).toBe(WALK_SPEED_TILES_PER_SECOND)
  })

  it('sells a horse once, by its Nível and price, while Guilherme is at his post', () => {
    const { nivel, reis } = horseSheet(pony)
    expect(buyHorse(farmer(nivel - 1), pony, NOON, true, STABLE)).toBe(HORSE_REFUSAL.locked)
    expect(buyHorse(farmer(nivel, reis - 1), pony, NOON, true, STABLE)).toBe(HORSE_REFUSAL.notEnoughMoney)
    expect(buyHorse(farmer(nivel), pony, NOON, false, STABLE)).toBe(HORSE_REFUSAL.stallClosed)
    expect(buyHorse(farmer(nivel), pony, brazilAt(22), true, STABLE)).toBe(HORSE_REFUSAL.stallClosed)

    const doc = farmer(nivel, reis)
    expect(buyHorse(doc, pony, NOON, true, STABLE)).toBeNull()
    expect(doc.wallet.reis).toBe(0)
    expect(waitingPlace(doc)).toEqual(STABLE)
    expect(buyHorse(doc, pony, NOON, true, STABLE)).toBe(HORSE_REFUSAL.horseOwned)
  })

  it('takes the Gente Boa discount, as every shop does', () => {
    const { nivel, reis } = horseSheet(pony)
    const doc = farmer(nivel, reis)
    doc.reputation = REPUTATION_MAX
    doc.reputationDay = brazilDay(NOON)
    expect(buyHorse(doc, pony, NOON, true, STABLE)).toBeNull()
    expect(doc.wallet.reis).toBeGreaterThan(0)
  })

  it('gets on, rides, and leaves the horse where the player got off', () => {
    const doc = owner()
    expect(dismountHorse(doc, AT_THE_RIVER)).toBe(HORSE_REFUSAL.notRiding)
    expect(mountHorse(doc)).toBeNull()
    expect(riddenHorse(doc)).toBe(colt)
    expect(waitingPlace(doc)).toBeUndefined()
    expect(mountHorse(doc)).toBe(HORSE_REFUSAL.alreadyRiding)
    expect(dismountHorse(doc, AT_THE_RIVER)).toBeNull()
    expect(riddenHorse(doc)).toBeUndefined()
    expect(waitingPlace(doc)).toEqual(AT_THE_RIVER)
  })

  it('swaps for another one owned, and brings back the one left far away', () => {
    const doc = owner()
    mountHorse(doc)
    dismountHorse(doc, AT_THE_RIVER)
    // The one at the river comes when called, and goes back to the stable when another is taken.
    expect(takeHorse(doc, colt, NOON, true, STABLE)).toBeNull()
    expect(doc.horses.out).toEqual({ horse: colt, at: STABLE })
    expect(takeHorse(doc, pony, NOON, true, STABLE)).toBeNull()
    expect(doc.horses).toEqual({ owned: [pony, colt], out: { horse: pony, at: STABLE } })
    expect(takeHorse(doc, quarterHorse, NOON, true, STABLE)).toBe(HORSE_REFUSAL.horseNotOwned)
    expect(takeHorse(doc, colt, brazilAt(22), true, STABLE)).toBe(HORSE_REFUSAL.stallClosed)
  })

  it('has nothing to get on while every horse is in the stable', () => {
    expect(mountHorse(farmer(30))).toBe(HORSE_REFUSAL.noHorse)
  })
})
