import { vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { LUCK_POWDER } from '../constants/luck'
import { grainAt, powderGrains } from './powderFlight'

const HANDS = vec2(100, 100)
const PLANT = vec2(140, 120)
const STEP_MS = 10

describe('the good luck powder in the air', () => {
  const grains = powderGrains()

  it('goes in a stream: the first grains are on the plant before the last leave the hands', () => {
    const [first, last] = [grains[0]!, grains.at(-1)!]
    expect(first.leavesMs + LUCK_POWDER.flightMs).toBeLessThan(last.leavesMs)
    expect(grainAt(last, HANDS, PLANT, last.leavesMs)).toEqual(HANDS)
  })

  it('keeps low, and every grain comes to rest on the plant until it is gone', () => {
    const { over, lift, fan, flightMs } = LUCK_POWDER
    for (const grain of grains) {
      for (let ms = grain.leavesMs; ms < grain.goneMs; ms += STEP_MS) {
        const at = grainAt(grain, HANDS, PLANT, ms)!
        expect(at.y).toBeGreaterThanOrEqual(HANDS.y - lift - fan)
        if (ms < grain.leavesMs + flightMs) continue
        expect(Math.abs(at.x - PLANT.x)).toBeLessThanOrEqual(over.x)
        expect(Math.abs(at.y - PLANT.y)).toBeLessThanOrEqual(over.y)
      }
      expect(grainAt(grain, HANDS, PLANT, grain.goneMs)).toBeUndefined()
    }
  })
})
