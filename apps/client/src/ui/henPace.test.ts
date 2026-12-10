import { describe, expect, it } from 'vitest'
import { stepHen, type HenGait } from './henPace'

const GAIT: HenGait = { walkPxPerSecond: 40, catchUpPerSecond: 8, maxHurry: 3, arrivePx: 2 }

describe('stepHen', () => {
  it('walks at her pace when the edge is near', () => {
    expect(stepHen(0, 4, 50, GAIT)).toEqual({ x: 2, walking: true, hurry: 1 })
    expect(stepHen(0, 10, 50, GAIT)).toEqual({ x: 4, walking: true, hurry: 2 })
  })

  it('keeps up with a far edge (a fast load), her cycle capped', () => {
    const pace = stepHen(0, 400, 100, GAIT)
    expect(pace.hurry).toBe(3)
    expect(pace.x).toBeCloseTo(320)
  })

  it('stays with a bar that fills in a second', () => {
    let x = 0
    for (let ms = 16; ms <= 1000; ms += 16) x = stepHen(x, (240 * ms) / 1000, 16, GAIT).x
    expect(240 - x).toBeLessThan(40)
  })

  it('never walks past the edge', () => {
    expect(stepHen(95, 100, 1000, GAIT).x).toBe(100)
  })

  it('pecks once she is close enough', () => {
    expect(stepHen(99, 100, 16, GAIT)).toEqual({ x: 99, walking: false, hurry: 1 })
  })

  it('never walks back when the edge is behind her', () => {
    expect(stepHen(50, 30, 16, GAIT)).toEqual({ x: 50, walking: false, hurry: 1 })
  })
})
